# NexCut.io — Viral Reel Cutter & Animated Caption Studio

A dynamic, liquid-gradient Progressive Web App (PWA) for **Android** and **Windows** that slices long videos into vertical `9:16` / `4:5` / `1:1` / `16:9` reels with animated burned-in captions, audio waveforms, reframing, and instant browser-side export.

## Features
- **Universal Import**: Drag & drop local videos (`MP4`, `WebM`, `MOV`, `MKV`) OR paste YouTube, Shorts, Vimeo, TikTok, Instagram, Twitch, Loom, or direct `.mp4`/`.webm` links.
- **Smart Energy Peak Slicer**: Decodes real audio waveforms via Web Audio API to rank viral clips (`Viral Score`, `Hook Score`, `Pacing Score`).
- **10 Signature Caption Styles**: Hormozi Punch, Aurora Liquid, Neon Cyber, Glass Pill, Marker Box, Comic Pop, Solar Fire, Outline Echo, Editorial, Terminal.
- **8 Caption Animations**: Pop Bounce, Karaoke Fill, Kinetic Slide, Zoom Slam, Wave Dance, Typewriter, Glow Pulse, Focus Fade.
- **Creator Pro Tools**: Auto-Emoji injection, word-level editor, bulk script re-timer, SRT/VTT import & export, live microphone transcription (Chrome/Edge), Opening Hook Banner, Retention Progress Bar, Audio Visualizer Bars, Color Grading, Social Safe-Zone Guides, Focal-Point Drag Reframing, Split Reaction Layout, Brand Kit (`localStorage`), Viral Hashtag/Description Pack.
- **Real Video Export**: Renders playable vertical videos directly in the browser via HTML5 Canvas + `MediaRecorder` with batch queue support.
- **Cross-Platform (Android & Windows)**: Responsive desktop 3-pane studio with keyboard shortcuts (`Space`, `J`/`L`, `S`, `[`/`]`, `M`, `E`) + Android touch bottom navigation dock + installable PWA (`manifest.webmanifest` + `sw.js`).
- **Optional Local Companion Server**: Run `npm run server` if you have `yt-dlp` and `ffmpeg` installed for direct local YouTube downloading.

## Quick Start
```bash
npm install
npm run dev
```
Open `http://localhost:5173` on Windows, or your local network IP on Android to test & install as an app.
