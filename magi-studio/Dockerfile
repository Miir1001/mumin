# GPU image built on MAGI-1's official runtime image (CUDA, PyTorch, flash-attn, ffmpeg).
#   docker build -t magi-studio .
#   docker run --gpus all -p 7860:7860 -v $PWD/weights:/studio/weights -v $PWD/outputs:/studio/outputs magi-studio
FROM sandai/magi:latest
WORKDIR /studio
RUN git clone --depth 1 https://github.com/SandAI-org/MAGI-1.git /studio/MAGI-1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY *.py ./
ENV MODEL=4.5B-distill-fp8
EXPOSE 7860
# Downloads weights into the mounted volume on first start, then serves the UI.
CMD ["sh", "-c", "python download_weights.py --model $MODEL && python app.py --port 7860"]
