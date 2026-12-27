/**
 * Optional local companion server for NexCut.io power users on Windows/Mac/Linux.
 * If you have `yt-dlp` and `ffmpeg` installed, run `npm run server` to download
 * YouTube/TikTok/Vimeo links locally and stream the MP4 directly into NexCut.io!
 */
import http from 'node:http';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 8787;
const TMP_DIR = path.join(os.tmpdir(), 'nexcut-downloads');
fs.mkdirSync(TMP_DIR, { recursive: true });

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const reqUrl = new URL(req.url || '/', `http://localhost:${PORT}`);

  if (reqUrl.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, service: 'nexcut-companion' }));
    return;
  }

  if (reqUrl.pathname === '/download' && req.method === 'GET') {
    const target = reqUrl.searchParams.get('url');
    if (!target) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Missing url parameter' }));
      return;
    }

    const outFile = path.join(TMP_DIR, `nexcut-${Date.now()}.mp4`);
    const proc = spawn('yt-dlp', [
      '-f',
      'bestvideo[ext=mp4][height<=1080]+bestaudio[ext=m4a]/best[ext=mp4]/best',
      '--merge-output-format',
      'mp4',
      '-o',
      outFile,
      target,
    ]);

    let stderr = '';
    proc.stderr.on('data', (d) => (stderr += d.toString()));
    proc.on('error', () => {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'yt-dlp is not installed on PATH.' }));
    });
    proc.on('close', (code) => {
      if (code !== 0 || !fs.existsSync(outFile)) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: stderr || 'Download failed' }));
        return;
      }
      const stat = fs.statSync(outFile);
      res.writeHead(200, {
        'Content-Type': 'video/mp4',
        'Content-Length': stat.size,
      });
      const stream = fs.createReadStream(outFile);
      stream.pipe(res);
      stream.on('close', () => fs.unlink(outFile, () => {}));
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(PORT, () => {
  console.log(`NexCut.io Companion Server listening on http://localhost:${PORT}`);
});
