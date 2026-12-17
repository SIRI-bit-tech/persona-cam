"""
Real-Time Face Swap Pipeline (InsightFace + ONNX Runtime CUDA/TensorRT)
-----------------------------------------------------------------------
- Loads 30 library face embeddings into volatile RAM on demand.
- Supports ephemeral custom uploaded faces sent over LiveKit DataChannel:
  decodes image in memory, extracts face embedding, and discards raw bytes.
- Never writes user frames or uploaded images to disk.
"""

import logging
import os
from typing import Dict, Optional

import cv2
import numpy as np

logger = logging.getLogger("personacam.face_swap")


class FaceSwapPipeline:
    def __init__(self, models_dir: str = "/models", assets_dir: str = "/models/assets") -> None:
        self.models_dir = models_dir
        self.assets_dir = assets_dir
        self.use_cuda = os.environ.get("USE_CUDA", "1") == "1"
        self.face_analyzer = None
        self.face_swapper = None
        self._source_face_cache: Dict[str, object] = {}
        self._custom_face_embedding: Optional[object] = None
        self._custom_face_id: Optional[str] = None

    def load(self) -> bool:
        try:
            import insightface
            from insightface.app import FaceAnalysis

            providers = (
                ["CUDAExecutionProvider", "CPUExecutionProvider"]
                if self.use_cuda
                else ["CPUExecutionProvider"]
            )
            self.face_analyzer = FaceAnalysis(name="buffalo_l", providers=providers)
            self.face_analyzer.prepare(
                ctx_id=0 if self.use_cuda else -1,
                det_size=(640, 640),
            )

            swapper_path = os.environ.get(
                "INSWAPPER_MODEL_PATH",
                os.path.join(self.models_dir, "inswapper_128.onnx"),
            )
            if os.path.exists(swapper_path):
                self.face_swapper = insightface.model_zoo.get_model(
                    swapper_path, providers=providers
                )
                logger.info("Loaded InsightFace swapper from %s", swapper_path)
                return True

            logger.warning("inswapper_128.onnx not found at %s; passthrough active", swapper_path)
            return False
        except Exception as exc:
            logger.warning("FaceSwapPipeline running in fallback mode: %s", exc)
            return False

    def set_custom_face_bytes(self, custom_id: str, image_bytes: bytes) -> bool:
        """
        Extracts a face embedding from an uploaded JPEG/PNG in RAM.
        Raw bytes are discarded as soon as the function returns.
        """
        if not self.face_analyzer:
            self._custom_face_id = custom_id
            return False

        arr = np.frombuffer(image_bytes, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None:
            return False

        faces = self.face_analyzer.get(img)
        if not faces:
            logger.warning("No face detected in custom upload %s", custom_id)
            return False

        # Pick the largest detected face
        primary = max(faces, key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1]))
        self._custom_face_embedding = primary
        self._custom_face_id = custom_id
        logger.info("Cached ephemeral custom face embedding in RAM: %s", custom_id)
        return True

    def clear_custom_face(self) -> None:
        self._custom_face_embedding = None
        self._custom_face_id = None

    def _get_library_face(self, worker_preset_key: str) -> Optional[object]:
        if worker_preset_key in self._source_face_cache:
            return self._source_face_cache[worker_preset_key]

        if not self.face_analyzer:
            return None

        asset_path = os.path.join(self.assets_dir, worker_preset_key)
        if not os.path.exists(asset_path):
            return None

        img = cv2.imread(asset_path)
        if img is None:
            return None

        faces = self.face_analyzer.get(img)
        if not faces:
            return None

        primary = max(faces, key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1]))
        self._source_face_cache[worker_preset_key] = primary
        return primary

    def process(self, bgr_frame: np.ndarray, preset_id: str, worker_preset_key: str) -> np.ndarray:
        if not self.face_analyzer or not self.face_swapper:
            return bgr_frame

        source_face = (
            self._custom_face_embedding
            if preset_id.startswith("custom-") and self._custom_face_id == preset_id
            else self._get_library_face(worker_preset_key)
        )
        if source_face is None:
            return bgr_frame

        target_faces = self.face_analyzer.get(bgr_frame)
        if not target_faces:
            return bgr_frame

        # Swap primary foreground face
        target_face = max(
            target_faces,
            key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1]),
        )
        try:
            swapped = self.face_swapper.get(
                bgr_frame, target_face, source_face, paste_back=True
            )
            return swapped
        except Exception as exc:
            logger.debug("Frame swap skipped: %s", exc)
            return bgr_frame
