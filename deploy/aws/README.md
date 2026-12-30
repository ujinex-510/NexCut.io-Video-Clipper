# NexCut.io AWS EC2 Deployment (Auto-HTTPS)

Run the NexCut.io backend (`yt-dlp` + `FFmpeg` H.264/AAC + `/api/process` + `/api/upload` + `/api/download/:filename`) 24/7 on AWS EC2 with automatic HTTPS via Caddy + `sslip.io` (no domain purchase required).

## 1. Launch an EC2 Instance
1. AWS Console → **EC2 → Launch Instance**
2. **AMI**: Ubuntu Server 24.04 LTS (64-bit x86)
3. **Instance type**: `t3.small` (recommended for smooth FFmpeg encoding) or `t2.micro` (Free Tier)
4. **Storage**: `20 GB` gp3
5. **Security Group (Inbound Rules)** — allow:
   - `SSH (22)` from My IP
   - `HTTP (80)` from `0.0.0.0/0` (for Let's Encrypt TLS)
   - `HTTPS (443)` from `0.0.0.0/0`

## 2. SSH In & Run One Command
```bash
curl -fsSL https://raw.githubusercontent.com/ujinex-510/NexCut.io-Video-Clipper/main/deploy/aws/setup-ec2.sh | bash
```
At the end it prints your live HTTPS URL (for example `https://13.232.10.20.sslip.io`).

## 3. Connect NexCut.io
1. Open your site → Footer → **Server Settings**
2. Paste `https://<YOUR_IP>.sslip.io` → click **Connect**

## Optional: YouTube Bot-Check / AI Captions
Edit `~/nexcut/deploy/aws/.env`, add any optional values, and restart:
```bash
nano ~/nexcut/deploy/aws/.env
cd ~/nexcut/deploy/aws && sudo docker compose --env-file .env up -d
```
- `GROQ_API_KEY`: Enables Whisper transcription & AI viral moment curation
- `YTDLP_PROXY`: Residential proxy URL if YouTube rate-limits the EC2 IP
- `YTDLP_COOKIES_B64`: Base64-encoded Netscape `cookies.txt` for yt-dlp

> Note: Direct MP4 upload (`POST /api/upload` → FFmpeg → `/api/download/:filename`) always works on AWS EC2 even without proxies or cookies.
