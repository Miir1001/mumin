"""MAGI Studio - a free, self-hosted web UI for the open-source MAGI-1 video model.

    python app.py              # http://localhost:7860
    python app.py --share      # also prints a public *.gradio.live link
"""

import argparse
import os
from pathlib import Path

import gradio as gr

import runner
from models import MODELS, best_model_for_gpu

RESOLUTIONS = {
    "Square 720x720": (720, 720),
    "Landscape 1024x576 (16:9)": (576, 1024),
    "Portrait 576x1024 (9:16)": (1024, 576),
    "Small 480x480 (fast)": (480, 480),
    "Small 832x480 (16:9, fast)": (480, 832),
}
MODEL_CHOICES = [(spec["label"], key) for key, spec in MODELS.items()]


def generate(mode, prompt, image, video, model_key, resolution, seconds, fps, seed, low_vram, force_preview):
    if not prompt or not prompt.strip():
        raise gr.Error("Write a prompt first.")
    if mode == "i2v" and not image:
        raise gr.Error("Upload a start image.")
    if mode == "v2v" and not video:
        raise gr.Error("Upload a video to continue.")

    h, w = RESOLUTIONS[resolution]
    # MAGI-1 works in 24-frame chunks: round the length to whole chunks.
    num_frames = max(24, round(seconds * fps / 24) * 24)
    settings = dict(seed=seed, num_frames=num_frames, height=h, width=w, fps=fps)

    ok, reason = runner.real_backend_available(model_key)
    if force_preview or not ok:
        header = f"[MAGI Studio] Preview mode: {reason or 'requested'}\n"
        for log, path in runner.run_preview(mode, prompt, image_path=image, **settings):
            yield header + log, path, gallery()
        return

    header = f"[MAGI Studio] {MODELS[model_key]['label']} | {w}x{h} | {num_frames} frames @ {fps} fps | seed {seed}\n"
    for log, path in runner.run_magi(mode, prompt, model_key, image_path=image, video_path=video,
                                     low_vram=low_vram, **settings):
        yield header + log, path, gallery() if path else gr.skip()


def gallery():
    files = sorted(runner.OUTPUT_DIR.glob("*.mp4"), key=os.path.getmtime, reverse=True)
    return [str(f) for f in files[:24]]


def status_text():
    cap = runner.gpu_capability()
    lines = []
    if cap is None:
        lines.append("**GPU:** none detected - the app runs in *preview mode* (placeholder clips).")
    else:
        import torch
        name = torch.cuda.get_device_name(0)
        mem = torch.cuda.get_device_properties(0).total_memory / 1024**3
        lines.append(f"**GPU:** {name} ({mem:.0f} GB, sm{cap[0]}{cap[1]})")
    lines.append(f"**MAGI-1 source:** {'found' if (runner.MAGI_ROOT / 'inference').exists() else 'missing - run setup.sh'}")
    ready = [k for k in MODELS if runner.weights_ready(k)]
    lines.append(f"**Downloaded models:** {', '.join(ready) if ready else 'none - run download_weights.py'}")
    return "  \n".join(lines)


def build_ui():
    default_model = best_model_for_gpu(runner.gpu_capability())
    with gr.Blocks(title="MAGI Studio", theme=gr.themes.Soft(primary_hue="amber")) as demo:
        gr.Markdown("# MAGI Studio\nText, image and video to video with the open-source **MAGI-1** model, on your own hardware.")
        gr.Markdown(status_text())
        mode = gr.State("t2v")
        with gr.Row():
            with gr.Column(scale=5):
                with gr.Tabs() as tabs:
                    with gr.Tab("Text to Video", id="t2v") as t_t2v:
                        gr.Markdown("Describe the scene, the subject, the motion and the camera.")
                    with gr.Tab("Image to Video", id="i2v") as t_i2v:
                        image = gr.Image(label="Start frame", type="filepath")
                    with gr.Tab("Extend a Video", id="v2v") as t_v2v:
                        video = gr.Video(label="Video to continue")
                prompt = gr.Textbox(label="Prompt", lines=4, placeholder="A golden retriever runs through shallow surf at sunset, slow-motion, low tracking shot, warm film grain")
                gr.Examples(
                    [["A red fox walks through fresh snow in a pine forest, soft morning light, camera slowly follows"],
                     ["Ocean waves crash against black volcanic rocks, aerial drone shot, cinematic"],
                     ["A paper boat floats down a rain-filled street gutter, close-up, shallow depth of field"]],
                    inputs=[prompt],
                )
                with gr.Accordion("Settings", open=True):
                    model = gr.Dropdown(MODEL_CHOICES, value=default_model, label="Model")
                    resolution = gr.Dropdown(list(RESOLUTIONS), value="Square 720x720", label="Resolution")
                    with gr.Row():
                        seconds = gr.Slider(1, 10, value=4, step=1, label="Length (seconds)")
                        fps = gr.Slider(12, 24, value=24, step=12, label="FPS")
                    with gr.Row():
                        seed = gr.Number(1234, precision=0, label="Seed")
                        rand = gr.Button("🎲", scale=0)
                    low_vram = gr.Checkbox(False, label="Low VRAM (~12 GB, slower)")
                    force_preview = gr.Checkbox(False, label="Preview mode (no GPU, placeholder clip)")
                go = gr.Button("Generate", variant="primary", size="lg")
            with gr.Column(scale=6):
                out_video = gr.Video(label="Result", autoplay=True)
                log = gr.Textbox(label="Log", lines=12, max_lines=12, autoscroll=True)
                history = gr.Gallery(value=gallery, label="Your videos", columns=3, height=300, allow_preview=True)

        for tab, m in ((t_t2v, "t2v"), (t_i2v, "i2v"), (t_v2v, "v2v")):
            tab.select(lambda m=m: m, outputs=mode)
        rand.click(lambda: __import__("random").randint(0, 2**31 - 1), outputs=seed)
        go.click(generate,
                 inputs=[mode, prompt, image, video, model, resolution, seconds, fps, seed, low_vram, force_preview],
                 outputs=[log, out_video, history], concurrency_limit=1)
    return demo


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--host", default=os.environ.get("HOST", "0.0.0.0"))
    p.add_argument("--port", type=int, default=int(os.environ.get("PORT", 7860)))
    p.add_argument("--share", action="store_true", help="create a temporary public gradio.live link")
    a = p.parse_args()
    build_ui().queue(max_size=20).launch(server_name=a.host, server_port=a.port, share=a.share,
                                         allowed_paths=[str(runner.OUTPUT_DIR)])
