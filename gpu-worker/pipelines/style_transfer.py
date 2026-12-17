"""
Real-Time Full-Frame Style Transfer Pipeline (6 Styles via StreamDiffusion)
---------------------------------------------------------------------------
Styles: Anime, Pixel Art, Clay, Watercolor, Ink Comic, Neon Cyber.
Redraws the entire frame in real time using SD-Turbo / StreamDiffusion on GPU,
with fast OpenCV stylistic fallbacks when running without GPU weights.
"""

import logging
import os
from typing import Dict, Optional

import cv2
import numpy as np
from PIL import Image

logger = logging.getLogger("personacam.style_transfer")

STYLE_PROMPTS: Dict[str, Dict[str, object]] = {
    "style-anime": {
        "prompt": "high quality cel-shaded anime character portrait, vibrant studio lighting, crisp lineart, clean background, masterpiece",
        "negative_prompt": "blurry, deformed, low quality, photorealistic, text, watermark",
        "strength": 0.48,
    },
    "style-pixel": {
        "prompt": "16-bit retro pixel art portrait, crisp pixel grid, vibrant arcade palette, detailed sprite shading",
        "negative_prompt": "blurry, smooth gradients, photorealistic, text",
        "strength": 0.55,
    },
    "style-clay": {
        "prompt": "stop-motion claymation character, handcrafted polymer clay texture, soft studio rim light, miniature film look",
        "negative_prompt": "flat, 2d, blurry, noisy, text",
        "strength": 0.52,
    },
    "style-watercolor": {
        "prompt": "hand-painted watercolor illustration, fluid pigment washes, textured cold-press paper, soft luminous edges",
        "negative_prompt": "harsh neon, digital plastic, blurry, text",
        "strength": 0.50,
    },
    "style-ink": {
        "prompt": "bold graphic novel ink comic art, high contrast black ink linework, halftone screen shading, dramatic lighting",
        "negative_prompt": "blurry, soft pastel, photorealistic, text",
        "strength": 0.54,
    },
    "style-neon": {
        "prompt": "cyberpunk neon portrait, electric magenta and cyan rim lighting, futuristic dark studio, glowing reflections",
        "negative_prompt": "washed out, daylight, blurry, low contrast, text",
        "strength": 0.50,
    },
}


class StyleTransferPipeline:
    def __init__(self, models_dir: str = "/models") -> None:
        self.models_dir = models_dir
        self.use_cuda = os.environ.get("USE_CUDA", "1") == "1"
        self.pipe = None
        self._active_style_id: Optional[str] = None

    def load(self) -> bool:
        if not self.use_cuda:
            logger.info("StyleTransferPipeline: CUDA disabled, using OpenCV fallback")
            return False

        try:
            import torch
            from diffusers import AutoPipelineForImage2Image

            model_id = os.environ.get("SD_TURBO_MODEL", "stabilityai/sd-turbo")
            self.pipe = AutoPipelineForImage2Image.from_pretrained(
                model_id,
                torch_dtype=torch.float16,
                variant="fp16",
                cache_dir=self.models_dir,
            ).to("cuda")
            self.pipe.set_progress_bar_config(disable=True)
            logger.info("Loaded SD-Turbo real-time style pipeline: %s", model_id)
            return True
        except Exception as exc:
            logger.warning("StyleTransferPipeline running in OpenCV fallback: %s", exc)
            return False

    def _fallback_stylize(self, bgr: np.ndarray, style_id: str) -> np.ndarray:
        if style_id == "style-pixel":
            h, w = bgr.shape[:2]
            small = cv2.resize(bgr, (max(1, w // 10), max(1, h // 10)), interpolation=cv2.INTER_LINEAR)
            return cv2.resize(small, (w, h), interpolation=cv2.INTER_NEAREST)

        if style_id == "style-ink":
            gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
            edges = cv2.adaptiveThreshold(
                cv2.medianBlur(gray, 5), 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY, 9, 9
            )
            return cv2.cvtColor(edges, cv2.COLOR_GRAY2BGR)

        if style_id == "style-anime":
            smooth = cv2.bilateralFilter(bgr, 9, 75, 75)
            gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
            edges = cv2.adaptiveThreshold(
                cv2.medianBlur(gray, 5), 255, cv2.ADAPTIVE_THRESH_MEAN_C, cv2.THRESH_BINARY, 9, 7
            )
            return cv2.bitwise_and(smooth, smooth, mask=edges)

        if style_id == "style-watercolor":
            return cv2.stylization(bgr, sigma_s=60, sigma_r=0.45)

        if style_id == "style-neon":
            hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
            hsv[:, :, 0] = (hsv[:, :, 0].astype(np.int32) + 125) % 180
            hsv[:, :, 1] = np.clip(hsv[:, :, 1].astype(np.int32) * 1.6, 0, 255).astype(np.uint8)
            return cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)

        # style-clay default
        return cv2.edgePreservingFilter(bgr, flags=1, sigma_s=60, sigma_r=0.4)

    def process(self, bgr_frame: np.ndarray, style_id: str) -> np.ndarray:
        if self.pipe is None:
            return self._fallback_stylize(bgr_frame, style_id)

        cfg = STYLE_PROMPTS.get(style_id, STYLE_PROMPTS["style-anime"])
        h, w = bgr_frame.shape[:2]

        try:
            rgb = cv2.cvtColor(bgr_frame, cv2.COLOR_BGR2RGB)
            pil_in = Image.fromarray(rgb).resize((512, 512), Image.Resampling.BILINEAR)
            out = self.pipe(
                prompt=str(cfg["prompt"]),
                negative_prompt=str(cfg["negative_prompt"]),
                image=pil_in,
                num_inference_steps=2,
                strength=float(cfg["strength"]),
                guidance_scale=0.0,
            ).images[0]
            out_rgb = np.array(out.resize((w, h), Image.Resampling.BILINEAR))
            return cv2.cvtColor(out_rgb, cv2.COLOR_RGB2BGR)
        except Exception as exc:
            logger.debug("GPU style frame skipped: %s", exc)
            return self._fallback_stylize(bgr_frame, style_id)
