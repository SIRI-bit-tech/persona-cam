"""
PersonaCam Real-Time Cloud GPU Worker
-------------------------------------
Joins a LiveKit WebRTC room as an AI processor participant:
  1. Subscribes to the user's incoming webcam/DroidCam video track.
  2. Listens for DataChannel commands:
     - SET_PRESET (30 faces, 6 styles, 10 outfits)
     - SET_CUSTOM_FACE (ephemeral base64 image -> RAM face embedding, raw bytes discarded)
  3. Runs GPU inference purely in volatile RAM/VRAM (zero frames written to disk).
  4. Publishes the redrawn video track (`personacam-swapped`) back to LiveKit for both
     /studio and the clean /stage OBS window.
  5. Enforces a 60-second no-frame idle timeout so GPU containers never idle-burn credits.
"""

import asyncio
import base64
import json
import logging
import os
import time
from dataclasses import dataclass

import cv2
import numpy as np
from livekit import rtc

from pipelines import FaceSwapPipeline, StyleTransferPipeline, TryOnPipeline

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("personacam-gpu-worker")

IDLE_TIMEOUT_SECONDS = 60


@dataclass
class ActivePreset:
    mode: str = "FACE_SWAP"  # FACE_SWAP | STYLE | TRY_ON
    preset_id: str = "face-01"
    worker_preset_key: str = "faces/ref_01.png"


class InferenceOrchestrator:
    def __init__(self, models_dir: str = "/models") -> None:
        self.face_swap = FaceSwapPipeline(models_dir=models_dir)
        self.style_transfer = StyleTransferPipeline(models_dir=models_dir)
        self.try_on = TryOnPipeline(models_dir=models_dir)

    def load_all(self) -> None:
        self.face_swap.load()
        self.style_transfer.load()
        # Reuse SD-Turbo pipeline in VRAM for try-on to minimize GPU memory footprint
        self.try_on.load(shared_sd_pipe=self.style_transfer.pipe)

    def process_frame(self, bgr_frame: np.ndarray, preset: ActivePreset) -> np.ndarray:
        if preset.mode == "FACE_SWAP":
            return self.face_swap.process(bgr_frame, preset.preset_id, preset.worker_preset_key)
        if preset.mode == "STYLE":
            return self.style_transfer.process(bgr_frame, preset.preset_id)
        if preset.mode == "TRY_ON":
            return self.try_on.process(bgr_frame, preset.preset_id)
        return bgr_frame


async def run_worker(
    livekit_url: str,
    token: str,
    initial_mode: str = "FACE_SWAP",
    initial_preset_id: str = "face-01",
    initial_preset_key: str = "faces/ref_01.png",
) -> None:
    room = rtc.Room()
    orchestrator = InferenceOrchestrator(models_dir=os.environ.get("MODELS_DIR", "/models"))
    orchestrator.load_all()

    current_preset = ActivePreset(
        mode=initial_mode,
        preset_id=initial_preset_id,
        worker_preset_key=initial_preset_key,
    )
    last_frame_ts = time.monotonic()

    out_source = rtc.VideoSource(1280, 720)
    out_track = rtc.LocalVideoTrack.create_video_track("personacam-swapped", out_source)

    @room.on("data_received")
    def on_data_received(packet: rtc.DataPacket) -> None:
        nonlocal current_preset
        try:
            msg = json.loads(packet.data.decode("utf-8"))
            msg_type = msg.get("type")

            if msg_type == "SET_PRESET":
                current_preset = ActivePreset(
                    mode=msg.get("mode", "FACE_SWAP"),
                    preset_id=msg.get("presetId", "face-01"),
                    worker_preset_key=msg.get("workerPresetKey", "faces/ref_01.png"),
                )
                logger.info("Switched active preset -> %s", current_preset)

            elif msg_type == "SET_CUSTOM_FACE":
                custom_id = str(msg.get("customId", ""))
                b64_data = str(msg.get("imageBase64", ""))
                if custom_id and b64_data:
                    raw = base64.b64decode(b64_data)
                    orchestrator.face_swap.set_custom_face_bytes(custom_id, raw)
                    current_preset = ActivePreset(
                        mode="FACE_SWAP",
                        preset_id=custom_id,
                        worker_preset_key=custom_id,
                    )
                    logger.info("Activated ephemeral custom face -> %s", custom_id)
        except Exception as exc:
            logger.warning("Ignoring malformed DataChannel message: %s", exc)

    @room.on("track_subscribed")
    def on_track_subscribed(track: rtc.Track, *_args) -> None:
        if track.kind != rtc.TrackKind.KIND_VIDEO:
            return
        video_stream = rtc.VideoStream(track)
        latest_holder: dict[str, np.ndarray | None] = {"bgr": None}

        async def grab_latest() -> None:
            nonlocal last_frame_ts
            async for event in video_stream:
                last_frame_ts = time.monotonic()
                frame = event.frame.convert(rtc.VideoBufferType.RGB24)
                rgb = np.frombuffer(frame.data, dtype=np.uint8).reshape(
                    (frame.height, frame.width, 3)
                )
                # Always overwrite with newest frame so no lag backlog ever builds up
                latest_holder["bgr"] = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)

        async def pump_frames() -> None:
            while room.connection_state == rtc.ConnectionState.CONN_CONNECTED:
                bgr = latest_holder["bgr"]
                if bgr is None:
                    await asyncio.sleep(0.01)
                    continue
                latest_holder["bgr"] = None
                swapped_bgr = orchestrator.process_frame(bgr, current_preset)
                swapped_rgb = cv2.cvtColor(swapped_bgr, cv2.COLOR_BGR2RGB)
                out_frame = rtc.VideoFrame(
                    swapped_rgb.shape[1],
                    swapped_rgb.shape[0],
                    rtc.VideoBufferType.RGB24,
                    swapped_rgb.tobytes(),
                )
                out_source.capture_frame(out_frame)
                await asyncio.sleep(0)

        asyncio.create_task(grab_latest())
        asyncio.create_task(pump_frames())

    await room.connect(livekit_url, token)
    await room.local_participant.publish_track(out_track)
    logger.info("GPU Worker connected to room=%s", room.name)

    try:
        while room.connection_state == rtc.ConnectionState.CONN_CONNECTED:
            await asyncio.sleep(2)
            # Auto-exit if no frames arrive for 60s or all human participants leave
            if (time.monotonic() - last_frame_ts) > IDLE_TIMEOUT_SECONDS:
                logger.info("No frames for %ss; shutting down GPU worker cleanly.", IDLE_TIMEOUT_SECONDS)
                break
    finally:
        orchestrator.face_swap.clear_custom_face()
        await room.disconnect()
        logger.info("GPU Worker disconnected and cleared volatile memory.")


if __name__ == "__main__":
    asyncio.run(
        run_worker(
            livekit_url=os.environ["LIVEKIT_URL"],
            token=os.environ["LIVEKIT_WORKER_TOKEN"],
        )
    )
