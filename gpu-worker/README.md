# PersonaCam Cloud GPU Worker

Real-time WebRTC video worker that joins a LiveKit room, processes incoming webcam/DroidCam frames on a cloud GPU (Modal L40S / A10G or RunPod), and streams the redrawn video back to the browser and OBS `/stage` window.

## Privacy Guarantee
- Frames are processed strictly in volatile GPU/CPU memory.
- Zero video frames or recordings are written to disk.

## Deploy on Modal
```bash
pip install modal
modal setup
modal deploy modal_app.py
```

Mount your InsightFace (`inswapper_128.onnx`), StreamDiffusion style LoRAs (6 styles), and try-on weights (10 outfits) into the `personacam-models` Modal volume.
