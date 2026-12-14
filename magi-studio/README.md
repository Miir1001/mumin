# MAGI Studio

A free, self-hosted web app for making videos with **[MAGI-1](https://github.com/SandAI-org/MAGI-1)**, Sand AI's open-source (Apache-2.0) video model. It calls MAGI-1's own inference code; this folder only adds the web UI, the setup and the deployment scripts.

- **Text to Video**, **Image to Video** (animate a still) and **Extend a Video** (continue a clip)
- Model, resolution (square, 16:9, 9:16), length, FPS and seed controls, plus a low-VRAM switch
- Live generation log and a gallery of your past videos (saved in `outputs/`)
- Picks the fastest model your GPU supports
- **Preview mode:** with no GPU it still runs and makes placeholder clips, so you can try the UI on any laptop

## 100% free option (no card): Google Colab

MAGI-1 can't run on free GPUs, so `free_colab.ipynb` runs a lighter open-source model, [CogVideoX-2B](https://huggingface.co/THUDM/CogVideoX-2b), on Google Colab's free T4 GPU. It is text-to-video only and lower quality than MAGI-1, but costs nothing.

**[Open in Colab](https://colab.research.google.com/github/miir1001/mumin/blob/claude/eager-ptolemy-vcls9d/magi-studio/free_colab.ipynb)**, choose **Runtime → Change runtime type → T4 GPU**, then **Runtime → Run all**. The last cell prints a `gradio.live` link that works while the Colab tab runs.

## What hardware you need

MAGI-1 is a large model. Real generation needs an **NVIDIA GPU with CUDA**:

| GPU | Model to use | Notes |
|---|---|---|
| RTX 4070 Ti / 4080 / 4090, L4, L40S, H100 | `4.5B-distill-fp8` (default) | FP8 needs an Ada or Hopper GPU. Tick *Low VRAM* on 12–16 GB cards. |
| RTX 3090, A10G, A100 (24 GB+) | `4.5B-distill` | Ampere cards can't run FP8. |
| Google Colab free T4, Kaggle T4/P100, Mac, AMD | ✗ | Not supported by MAGI-1: these lack bf16 and flash-attention support. Preview mode only. |

The 24B models need 4–8 datacenter GPUs. They are not in the UI; use MAGI-1's `example/24B/run.sh` for them.

The default download is roughly 25–30 GB (T5 text encoder, VAE and one 4.5B model).

## Option 1: Run locally (free, Linux + NVIDIA GPU)

Needs Python 3.10, recent NVIDIA drivers (CUDA 12.x) and ffmpeg.

```bash
cd magi-studio
```

```bash
bash setup.sh
```

```bash
python app.py
```

Open http://localhost:7860. On an RTX 30xx or A100, run `MODEL=4.5B-distill bash setup.sh` instead.

Add `--share` to get a temporary public `*.gradio.live` link so you can use it from your phone:

```bash
python app.py --share
```

On Windows, use WSL2 with an Ubuntu distro and follow the same steps, or use Docker.

### With Docker

```bash
docker build -t magi-studio .
```

```bash
docker run --gpus all -p 7860:7860 -v "$PWD/weights:/studio/weights" -v "$PWD/outputs:/studio/outputs" magi-studio
```

The first start downloads the weights into `./weights`.

## Option 2: Run online without your own GPU

No cloud gives free GPUs that can run MAGI-1 with no limits. These are the cheapest workable routes:

**Modal (free monthly credits, best fit).** Modal requires a payment card on the account before it runs GPUs. New accounts get free monthly credit, which covers many hours on an L4 GPU. You pay only while a video is being generated; the server shuts itself down after 5 idle minutes.

```bash
pip install modal
```

```bash
modal setup
```

```bash
modal run modal_app.py::download
```

```bash
modal deploy modal_app.py
```

Modal prints a permanent URL for your studio. Check Modal's pricing page for the current credit amount.

**Lightning AI Studios, RunPod, Vast.ai and similar.** Start a Linux machine with an L4, RTX 4090 or A100, then follow Option 1 and run `python app.py --share`. Lightning AI gives some free credits each month; RunPod and Vast.ai are pay-as-you-go, often under $0.50 an hour for an RTX 4090.

## Tips

- MAGI-1 works in 24-frame chunks, so the length is rounded to whole chunks.
- Lower resolution (480p) and shorter clips are much faster. Start there, then raise them once you like a prompt and seed.
- Keep the same seed to iterate on a prompt; click 🎲 for a new variation.
- Describe the subject, the action and the camera: "a red fox walks through snow, camera slowly follows, soft morning light".

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `MAGI_ROOT` | `./MAGI-1` | MAGI-1 source checkout |
| `MAGI_WEIGHTS` | `./weights` | Where weights are downloaded |
| `MAGI_OUTPUTS` | `./outputs` | Where videos are saved |
| `PORT` / `HOST` | `7860` / `0.0.0.0` | Web server address |

## Files

| File | Purpose |
|---|---|
| `app.py` | Gradio web UI |
| `runner.py` | Builds a MAGI-1 config per job, runs MAGI-1 in a subprocess, streams the log; also the preview renderer |
| `models.py` | Model list, Hugging Face folders and GPU requirements |
| `download_weights.py` | Fetches weights from `sand-ai/MAGI-1` on Hugging Face |
| `setup.sh` | Local install |
| `Dockerfile` | GPU container built on `sandai/magi` |
| `modal_app.py` | Cloud deployment on Modal |

MAGI-1 and its weights are © Sand AI under the Apache License 2.0. MAGI Studio is an independent front end and is not affiliated with Sand AI.
