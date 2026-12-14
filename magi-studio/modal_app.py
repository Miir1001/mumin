"""Run MAGI Studio in the cloud on Modal (new accounts get free monthly credits).

    pip install modal && modal setup
    modal run modal_app.py::download      # one-time: fetch weights into a Modal volume
    modal serve modal_app.py              # temporary URL while the command runs
    modal deploy modal_app.py             # permanent URL; GPU only bills while someone is generating

Uses an NVIDIA L4 (24 GB, supports FP8). Each container shuts down after 5 idle minutes.
"""

import subprocess

import modal

image = (
    modal.Image.from_registry("sandai/magi:latest", add_python="3.12")
    .run_commands("git clone --depth 1 https://github.com/SandAI-org/MAGI-1.git /studio/MAGI-1")
    # The base image's pip.conf points at a mirror Modal can't reach; ignore it so installs don't stall.
    .env({"PIP_CONFIG_FILE": "/dev/null"})
    .pip_install("gradio==5.50.0", "huggingface_hub>=0.24,<2", "imageio[ffmpeg]", "pillow")
    # The UI runs on Modal's Python 3.12; MAGI-1 itself runs on the image's Python 3.10 with its torch build.
    .env({"MAGI_PYTHON": "/usr/bin/python3.10", "MAGI_ROOT": "/studio/MAGI-1", "MAGI_WEIGHTS": "/weights", "MAGI_OUTPUTS": "/weights/outputs"})
    .add_local_dir(".", "/studio/app", ignore=["MAGI-1", "weights", "outputs", "__pycache__"])
)
weights = modal.Volume.from_name("magi-weights", create_if_missing=True)
app = modal.App("magi-studio", image=image)


@app.function(volumes={"/weights": weights}, timeout=3600)
def download(model: str = "4.5B-distill-fp8"):
    subprocess.run(["python", "download_weights.py", "--model", model, "--dest", "/weights"],
                   check=True, cwd="/studio/app")
    weights.commit()


@app.function(gpu="L4", volumes={"/weights": weights}, timeout=3600, scaledown_window=300, max_containers=1)
@modal.concurrent(max_inputs=50)
@modal.web_server(7860, startup_timeout=300)
def ui():
    subprocess.Popen(["python", "/studio/app/app.py", "--port", "7860"], cwd="/studio/app")
