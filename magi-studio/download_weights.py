"""Download MAGI-1 weights (T5 text encoder, VAE and one DiT model) from Hugging Face."""

import argparse
import os

from huggingface_hub import snapshot_download

from models import COMMON_WEIGHTS, DEFAULT_MODEL, HF_REPO, MODELS

p = argparse.ArgumentParser()
p.add_argument("--model", choices=list(MODELS), nargs="+", default=[DEFAULT_MODEL], dest="models",
               help="model(s) to download (default: %(default)s)")
p.add_argument("--dest", default=os.environ.get("MAGI_WEIGHTS", os.path.join(os.path.dirname(__file__), "weights")))
a = p.parse_args()
models = a.models

folders = list(COMMON_WEIGHTS.values()) + [MODELS[m]["weights"] for m in models]
print(f"Downloading {', '.join(folders)} from {HF_REPO} into {a.dest} ...")
snapshot_download(HF_REPO, local_dir=a.dest, allow_patterns=[f"{f}/*" for f in folders])
print("Done.")
