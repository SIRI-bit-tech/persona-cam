"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Room, RoomEvent, Track } from "livekit-client";

function StageCanvas() {
  const params = useSearchParams();
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const roomRef = useRef<Room | null>(null);

  const [deviceId, setDeviceId] = useState(params.get("deviceId") || "");
  const [resolution, setResolution] = useState<"720p" | "1080p">(
    params.get("resolution") === "1080p" ? "1080p" : "720p"
  );
  const [mirrored, setMirrored] = useState(params.get("mirrored") !== "0");
  const [chromaKey, setChromaKey] = useState(params.get("chromaKey") === "1");
  const [filter, setFilter] = useState("none");
  const [presetName, setPresetName] = useState(params.get("preset") || "Live Feed");

  // LiveKit Cloud GPU stream credentials (received from /studio BroadcastChannel or OBS Browser Source URL)
  const [livekitUrl, setLivekitUrl] = useState(params.get("lkUrl") || "");
  const [stageToken, setStageToken] = useState(params.get("lkToken") || "");
  const [cloudActive, setCloudActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = "PersonaCam OBS Stage";
    const channel = new BroadcastChannel("personacam-stage");
    channel.onmessage = (ev) => {
      if (ev.data?.type === "STAGE_SYNC") {
        if (typeof ev.data.mirrored === "boolean") setMirrored(ev.data.mirrored);
        if (typeof ev.data.chromaKey === "boolean") setChromaKey(ev.data.chromaKey);
        if (typeof ev.data.filter === "string") setFilter(ev.data.filter);
        if (typeof ev.data.presetName === "string") setPresetName(ev.data.presetName);
        if (typeof ev.data.deviceId === "string" && ev.data.deviceId) {
          setDeviceId(ev.data.deviceId);
        }
        if (ev.data.resolution === "720p" || ev.data.resolution === "1080p") {
          setResolution(ev.data.resolution);
        }
        if (typeof ev.data.livekitUrl === "string") setLivekitUrl(ev.data.livekitUrl);
        if (typeof ev.data.stageToken === "string") setStageToken(ev.data.stageToken);
      }
    };
    channel.postMessage({ type: "STAGE_REQUEST_SYNC" });
    return () => channel.close();
  }, []);

  // Mode A: Connect to LiveKit as subscribe-only viewer for the Cloud GPU swapped video track
  useEffect(() => {
    if (!livekitUrl || !stageToken) {
      setCloudActive(false);
      return;
    }

    let cancelled = false;
    const room = new Room({ adaptiveStream: true });
    roomRef.current = room;

    room.on(RoomEvent.TrackSubscribed, (track, publication) => {
      if (track.kind !== Track.Kind.Video || !remoteVideoRef.current) return;
      // Prefer the GPU worker's swapped track (`personacam-swapped`)
      if (
        publication.trackName === "personacam-swapped" ||
        !remoteVideoRef.current.srcObject
      ) {
        track.attach(remoteVideoRef.current);
        setCloudActive(true);
        setError(null);
      }
    });

    room.on(RoomEvent.Disconnected, () => {
      if (!cancelled) setCloudActive(false);
    });

    room.connect(livekitUrl, stageToken).catch(() => {
      if (!cancelled) {
        setCloudActive(false);
      }
    });

    return () => {
      cancelled = true;
      room.disconnect();
      roomRef.current = null;
    };
  }, [livekitUrl, stageToken]);

  // Mode B: Local preview fallback when no LiveKit cloud GPU stream is attached
  useEffect(() => {
    if (cloudActive) return;

    let active = true;
    let stream: MediaStream | null = null;

    async function start() {
      try {
        setError(null);
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            deviceId: deviceId ? { exact: deviceId } : undefined,
            width: { ideal: resolution === "1080p" ? 1920 : 1280 },
            height: { ideal: resolution === "1080p" ? 1080 : 720 },
            frameRate: { ideal: 30 },
          },
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
          await localVideoRef.current.play().catch(() => {});
        }
      } catch {
        setError("Camera unavailable in OBS Stage window. Check permissions or DroidCam.");
      }
    }

    start();
    return () => {
      active = false;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [cloudActive, deviceId, resolution]);

  return (
    <div
      className="group relative flex h-screen w-screen items-center justify-center overflow-hidden"
      style={{ backgroundColor: chromaKey ? "#00b140" : "#000000" }}
    >
      <video
        ref={localVideoRef}
        autoPlay
        playsInline
        muted
        className={`h-full w-full object-cover ${cloudActive ? "hidden" : "block"}`}
        style={{
          transform: mirrored ? "scaleX(-1)" : "none",
          filter,
        }}
      />

      <video
        ref={remoteVideoRef}
        autoPlay
        playsInline
        muted
        className={`h-full w-full object-cover ${cloudActive ? "block" : "hidden"}`}
        style={{
          transform: mirrored ? "scaleX(-1)" : "none",
        }}
      />

      {error && !cloudActive && (
        <div className="absolute rounded-xl border border-red-500/40 bg-black/85 px-4 py-3 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Hover-only status pill so OBS capture stays 100% clean */}
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-md bg-black/70 px-2.5 py-1 font-mono text-[11px] text-zinc-200 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
        {cloudActive ? "OBS CLOUD GPU STAGE" : "OBS CLEAN STAGE"} · {presetName}
      </div>
    </div>
  );
}

export default function StagePage() {
  return (
    <Suspense fallback={<div className="h-screen w-screen bg-black" />}>
      <StageCanvas />
    </Suspense>
  );
}
