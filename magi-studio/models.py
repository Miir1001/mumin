"""Model catalogue: maps UI choices to MAGI-1 configs and Hugging Face weight folders."""

HF_REPO = "sand-ai/MAGI-1"

# Shared weights every model needs.
COMMON_WEIGHTS = {"t5": "ckpt/t5", "vae": "ckpt/vae"}

MODELS = {
    "4.5B-distill-fp8": {
        "label": "MAGI-1 4.5B distill + FP8  (fastest, 12-24 GB, RTX 40xx / L4 / H100)",
        "config": "example/4.5B/4.5B_distill_quant_config.json",
        "weights": "ckpt/magi/4.5B_distill_quant",
        "min_capability": (8, 9),  # FP8 kernels need Ada (sm89) or Hopper (sm90)
    },
    "4.5B-distill": {
        "label": "MAGI-1 4.5B distill  (fast, 24 GB, RTX 3090/4090 / A10G / A100)",
        "config": "example/4.5B/4.5B_distill_config.json",
        "weights": "ckpt/magi/4.5B_distill",
        "min_capability": (8, 0),
    },
    "4.5B-base": {
        "label": "MAGI-1 4.5B base  (best 4.5B quality, slowest, 24 GB)",
        "config": "example/4.5B/4.5B_base_config.json",
        "weights": "ckpt/magi/4.5B_base",
        "min_capability": (8, 0),
    },
}

DEFAULT_MODEL = "4.5B-distill-fp8"


def best_model_for_gpu(capability):
    """Pick the fastest model the GPU supports. capability is (major, minor) or None."""
    if capability is None:
        return DEFAULT_MODEL
    for key in ("4.5B-distill-fp8", "4.5B-distill"):
        if capability >= MODELS[key]["min_capability"]:
            return key
    return "4.5B-distill"
