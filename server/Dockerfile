FROM node:22-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    python3 \
    python3-pip \
    ca-certificates \
    fonts-dejavu-core \
  && python3 -m pip install --no-cache-dir --break-system-packages -U yt-dlp \
  && python3 -m yt_dlp --version \
  && ffmpeg -version | head -n 1 \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY server.mjs ./server.mjs

ENV PORT=8787
EXPOSE 8787

CMD ["node", "server.mjs"]
