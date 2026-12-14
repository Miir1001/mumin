#!/usr/bin/env bash
# One-shot local setup for MAGI Studio on a Linux machine with an NVIDIA GPU.
#   bash setup.sh                     # 4.5B distill+fp8 (RTX 40xx / L4 / H100)
#   MODEL=4.5B-distill bash setup.sh  # bf16 model for RTX 30xx / A10G / A100
set -euo pipefail
cd "$(dirname "$0")"
MODEL="${MODEL:-4.5B-distill-fp8}"

if [ ! -d MAGI-1 ]; then
  git clone --depth 1 https://github.com/SandAI-org/MAGI-1.git
fi

if [ "${SKIP_MAGI_DEPS:-0}" != "1" ]; then
  # Versions pinned by MAGI-1 upstream. Needs CUDA 12.x drivers and Python 3.10.
  pip install torch==2.4.0 torchvision==0.19.0 --index-url https://download.pytorch.org/whl/cu124
  pip install -r MAGI-1/requirements.txt
fi
pip install -r requirements.txt
command -v ffmpeg >/dev/null || echo "WARNING: install ffmpeg (e.g. sudo apt install ffmpeg)"

python download_weights.py --model "$MODEL"
echo
echo "Setup complete. Start the app with:  python app.py   (add --share for a public link)"
