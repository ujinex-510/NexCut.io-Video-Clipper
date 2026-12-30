#!/usr/bin/env bash
set -euo pipefail

# One-command AWS EC2 (Ubuntu 22.04 / 24.04) installer for NexCut.io Backend
# Installs Docker + Compose, detects public IP, enables automatic HTTPS via Caddy + sslip.io,
# and starts the yt-dlp + FFmpeg (H.264/AAC) server.

echo "==> Installing Docker & Git..."
sudo apt-get update -y
sudo apt-get install -y --no-install-recommends ca-certificates curl git

if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER" || true
fi

APP_DIR="$HOME/nexcut"
if [ ! -d "$APP_DIR/.git" ]; then
  echo "==> Cloning NexCut.io repository..."
  git clone https://github.com/ujinex-510/NexCut.io-Video-Clipper.git "$APP_DIR"
else
  echo "==> Pulling latest NexCut.io code..."
  git -C "$APP_DIR" pull --ff-only origin main
fi

cd "$APP_DIR/deploy/aws"

# Detect EC2 public IP via IMDSv2 (fallback to checkip.amazonaws.com)
TOKEN=$(curl -fsSL -X PUT "http://169.254.169.254/latest/api/token" -H "X-aws-ec2-metadata-token-ttl-seconds: 21600" 2>/dev/null || true)
PUBLIC_IP=""
if [ -n "$TOKEN" ]; then
  PUBLIC_IP=$(curl -fsSL -H "X-aws-ec2-metadata-token: $TOKEN" "http://169.254.169.254/latest/meta-data/public-ipv4" 2>/dev/null || true)
fi
if [ -z "$PUBLIC_IP" ]; then
  PUBLIC_IP=$(curl -fsSL https://checkip.amazonaws.com | tr -d '[:space:]')
fi

DEFAULT_HOST="${PUBLIC_IP}.sslip.io"

if [ ! -f .env ]; then
  cat > .env <<EOF
NEXCUT_HOST=${NEXCUT_HOST:-$DEFAULT_HOST}
GROQ_API_KEY=${GROQ_API_KEY:-}
YTDLP_PROXY=${YTDLP_PROXY:-}
YTDLP_COOKIES_B64=${YTDLP_COOKIES_B64:-}
EOF
  echo "==> Created deploy/aws/.env (you can add GROQ_API_KEY / YTDLP_PROXY / YTDLP_COOKIES_B64 later)."
else
  if ! grep -q '^NEXCUT_HOST=' .env; then
    echo "NEXCUT_HOST=${NEXCUT_HOST:-$DEFAULT_HOST}" >> .env
  fi
fi

# Read configured host
HOST=$(grep '^NEXCUT_HOST=' .env | cut -d'=' -f2- | tr -d '[:space:]')
export NEXCUT_HOST="$HOST"

echo "==> Building & starting NexCut.io Docker stack (FFmpeg + yt-dlp + Caddy HTTPS)..."
sudo docker compose --env-file .env up -d --build

echo ""
echo "========================================================="
echo "NexCut.io AWS Backend is LIVE!"
echo "Server URL:   https://${HOST}"
echo "Health check: https://${HOST}/health"
echo "Paste this URL into NexCut.io -> Server Settings -> Connect"
echo "========================================================="
