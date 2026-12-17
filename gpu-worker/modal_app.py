"""
Modal Serverless GPU Deployment for PersonaCam Worker
-----------------------------------------------------
1. Deploy:
     modal deploy modal_app.py
2. Pre-warm model weights into the Modal Volume once:
     modal run modal_app.py::download_models
3. Copy the printed `dispatch_worker` HTTPS URL into web/.env as MODAL_DISPATCH_URL
   and set WORKER_DISPATCH_SECRET in both Modal Secrets and web/.env.
"""

import os
import modal
from fastapi import Header, HTTPException
from pydantic import BaseModel

app = modal.App("personacam-gpu-worker")

image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("libgl1", "libglib2.0-0", "ffmpeg")
    .pip_install_from_requirements("requirements.txt")
    .add_local_python_source("worker", "pipelines")
)

models_volume = modal.Volume.from_name("personacam-models", create_if_missing=True)


class DispatchRequest(BaseModel):
    livekit_url: str
    worker_token: str
    mode: str = "FACE_SWAP"
    preset_id: str = "face-01"
    preset_key: str = "faces/ref_01.png"


@app.function(
    image=image,
    gpu="L40S",
    timeout=3600,
    volumes={"/models": models_volume},
    scaledown_window=120,
)
async def spawn_room_worker(
    livekit_url: str,
    worker_token: str,
    mode: str = "FACE_SWAP",
    preset_id: str = "face-01",
    preset_key: str = "faces/ref_01.png",
) -> None:
    from worker import run_worker

    await run_worker(
        livekit_url=livekit_url,
        token=worker_token,
        initial_mode=mode,
        initial_preset_id=preset_id,
        initial_preset_key=preset_key,
    )


@app.function(image=image, secrets=[modal.Secret.from_name("personacam-dispatch", required_keys=[])])
@modal.fastapi_endpoint(method="POST")
def dispatch_worker(
    body: DispatchRequest,
    x_worker_secret: str | None = Header(default=None),
):
    expected = os.environ.get("WORKER_DISPATCH_SECRET")
    if expected and x_worker_secret != expected:
        raise HTTPException(status_code=401, detail="Invalid worker dispatch secret")

    call = spawn_room_worker.spawn(
        body.livekit_url,
        body.worker_token,
        body.mode,
        body.preset_id,
        body.preset_key,
    )
    return {"dispatched": True, "call_id": call.object_id}


@app.function(image=image, gpu="T4", volumes={"/models": models_volume}, timeout=1200)
def download_models():
    """Pre-downloads InsightFace buffalo_l and SD-Turbo weights into the Modal volume."""
    from diffusers import AutoPipelineForImage2Image
    from insightface.app import FaceAnalysis
    import torch

    FaceAnalysis(name="buffalo_l").prepare(ctx_id=0, det_size=(640, 640))
    AutoPipelineForImage2Image.from_pretrained(
        "stabilityai/sd-turbo",
        torch_dtype=torch.float16,
        variant="fp16",
        cache_dir="/models",
    )
    models_volume.commit()
    return {"status": "models_ready", "volume": "personacam-models"}
