"""Runs MAGI-1 inference as a subprocess (one clean process per video) and streams its log.

A fresh process per job keeps GPU memory and torch.distributed state from leaking
between generations, and uses MAGI-1's own entry point unchanged.
"""

import json
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from models import COMMON_WEIGHTS, MODELS

STUDIO_DIR = Path(__file__).resolve().parent
MAGI_ROOT = Path(os.environ.get("MAGI_ROOT", STUDIO_DIR / "MAGI-1")).resolve()
WEIGHTS_DIR = Path(os.environ.get("MAGI_WEIGHTS", STUDIO_DIR / "weights")).resolve()
OUTPUT_DIR = Path(os.environ.get("MAGI_OUTPUTS", STUDIO_DIR / "outputs")).resolve()
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
# Python interpreter that has MAGI-1's dependencies (torch, flash-attn...). May differ from the UI's.
MAGI_PYTHON = os.environ.get("MAGI_PYTHON", sys.executable)


def gpu_info():
    """Return (name, memory_gb, (major, minor)) of GPU 0, or None. Uses nvidia-smi, so torch is optional."""
    try:
        out = subprocess.run(
            ["nvidia-smi", "--query-gpu=name,memory.total,compute_cap", "--format=csv,noheader,nounits"],
            capture_output=True, text=True, timeout=10, check=True,
        ).stdout.strip().splitlines()[0]
        name, mem, cap = [x.strip() for x in out.split(",")]
        major, minor = cap.split(".")
        return name, float(mem) / 1024, (int(major), int(minor))
    except Exception:
        return None


def gpu_capability():
    info = gpu_info()
    return info[2] if info else None


def weights_ready(model_key):
    paths = [WEIGHTS_DIR / MODELS[model_key]["weights"]] + [WEIGHTS_DIR / p for p in COMMON_WEIGHTS.values()]
    return all(p.is_dir() and any(p.iterdir()) for p in paths)


def real_backend_available(model_key):
    """Return (ok, reason)."""
    if not (MAGI_ROOT / "inference" / "pipeline" / "entry.py").exists():
        return False, f"MAGI-1 source not found at {MAGI_ROOT} (run setup.sh)"
    if gpu_capability() is None:
        return False, "no CUDA GPU detected"
    if not weights_ready(model_key):
        return False, f"weights for {model_key} not downloaded (run: python download_weights.py --model {model_key})"
    return True, ""


def build_config(model_key, *, seed, num_frames, height, width, fps, low_vram):
    spec = MODELS[model_key]
    with open(MAGI_ROOT / spec["config"]) as f:
        cfg = json.load(f)
    rt = cfg["runtime_config"]
    rt.update(
        seed=int(seed),
        num_frames=int(num_frames),
        video_size_h=int(height),
        video_size_w=int(width),
        fps=int(fps),
        load=str(WEIGHTS_DIR / spec["weights"]),
        t5_pretrained=str(WEIGHTS_DIR / COMMON_WEIGHTS["t5"]),
        vae_pretrained=str(WEIGHTS_DIR / COMMON_WEIGHTS["vae"]),
        t5_device="cpu",
    )
    if low_vram:
        rt["window_size"] = 1  # upstream tip: lets 4.5B fp8 run on ~12 GB
    fd, path = tempfile.mkstemp(prefix="magi_cfg_", suffix=".json")
    with os.fdopen(fd, "w") as f:
        json.dump(cfg, f, indent=2)
    return path


def run_magi(mode, prompt, model_key, *, image_path=None, video_path=None, **settings):
    """Generator yielding (log_text, output_path_or_None)."""
    out = OUTPUT_DIR / f"{time.strftime('%Y%m%d_%H%M%S')}_{mode}.mp4"
    cfg_path = build_config(model_key, **settings)
    cmd = [
        MAGI_PYTHON, "inference/pipeline/entry.py",
        "--config_file", cfg_path, "--mode", mode, "--prompt", prompt, "--output_path", str(out),
    ]
    if mode == "i2v":
        cmd += ["--image_path", image_path]
    elif mode == "v2v":
        cmd += ["--prefix_video_path", video_path]

    env = dict(os.environ)
    env.update(
        MASTER_ADDR="localhost", MASTER_PORT=env.get("MAGI_MASTER_PORT", "6009"), GPUS_PER_NODE="1",
        NNODES="1", WORLD_SIZE="1", PAD_HQ="1", PAD_DURATION="1",
        PYTORCH_CUDA_ALLOC_CONF="expandable_segments:True",
        OFFLOAD_T5_CACHE="true", OFFLOAD_VAE_CACHE="true",
        PYTHONPATH=f"{MAGI_ROOT}{os.pathsep}{env.get('PYTHONPATH', '')}",
    )
    env.setdefault("CUDA_VISIBLE_DEVICES", "0")

    log = []
    proc = subprocess.Popen(cmd, cwd=MAGI_ROOT, env=env, stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT, text=True, bufsize=1)
    try:
        for line in proc.stdout:
            log.append(line.rstrip())
            yield "\n".join(log[-200:]), None
        proc.wait()
    finally:
        if proc.poll() is None:
            proc.kill()
        os.remove(cfg_path)
    if proc.returncode != 0 or not out.exists():
        log.append(f"\n[MAGI Studio] Generation failed (exit code {proc.returncode}).")
        yield "\n".join(log[-200:]), None
        return
    log.append(f"\n[MAGI Studio] Saved {out}")
    yield "\n".join(log[-200:]), str(out)


def run_preview(mode, prompt, *, seed, num_frames, height, width, fps, image_path=None, **_):
    """No-GPU preview: renders a placeholder clip so the UI can be tried anywhere."""
    import imageio.v2 as imageio
    import numpy as np
    from PIL import Image, ImageDraw

    scale = min(1.0, 480 / max(height, width))
    h, w = int(height * scale) // 16 * 16, int(width * scale) // 16 * 16
    rng = np.random.default_rng(int(seed))
    base = rng.uniform(0, 1, 3)
    src = None
    if image_path:
        src = np.asarray(Image.open(image_path).convert("RGB").resize((w, h)), dtype=np.float32)

    out = OUTPUT_DIR / f"{time.strftime('%Y%m%d_%H%M%S')}_{mode}_preview.mp4"
    yy, xx = np.mgrid[0:h, 0:w]
    writer = imageio.get_writer(out, fps=int(fps), codec="libx264", pixelformat="yuv420p", macro_block_size=16)
    n = int(num_frames)
    for i in range(n):
        t = i / max(n - 1, 1)
        if src is not None:
            zoom = 1 + 0.15 * t  # slow push-in on the input image
            ys = ((yy - h / 2) / zoom + h / 2).astype(int).clip(0, h - 1)
            xs = ((xx - w / 2) / zoom + w / 2).astype(int).clip(0, w - 1)
            frame = src[ys, xs]
        else:
            phase = 2 * np.pi * t
            frame = np.stack([
                127 + 127 * np.sin(xx / w * 6 + phase + base[c] * 6 + yy / h * 3 * (c + 1) / 3)
                for c in range(3)
            ], axis=-1)
        img = Image.fromarray(frame.clip(0, 255).astype(np.uint8))
        d = ImageDraw.Draw(img)
        d.rectangle([0, h - 44, w, h], fill=(0, 0, 0))
        d.text((10, h - 38), "PREVIEW MODE - no GPU/weights, not a MAGI-1 render", fill=(255, 200, 0))
        d.text((10, h - 20), prompt[:90], fill=(255, 255, 255))
        writer.append_data(np.asarray(img))
        if i % 24 == 0:
            yield f"[preview] rendering frame {i + 1}/{n}", None
    writer.close()
    yield f"[preview] Saved {out}\nThis is a placeholder clip. Real generation needs a CUDA GPU and downloaded weights.", str(out)
