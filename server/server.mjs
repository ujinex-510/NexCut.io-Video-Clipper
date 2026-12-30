/**
 * NexCut.io Cloud & Local Link Engine (pure Node built-ins + yt-dlp + ffmpeg)
 *
 * Endpoints:
 *   GET  /health   -> check if yt-dlp & ffmpeg are installed
 *   POST /analyze              -> fetch metadata + REAL synced captions + AI viral clip cuts
 *   POST /api/process          -> fetch video with yt-dlp, re-encode H.264/AAC MP4 via FFmpeg, persist & return play/download URLs
 *   POST /api/upload           -> upload raw MP4 file, run same FFmpeg H.264/AAC pipeline, persist & return play/download URLs
 *   GET  /api/download/:file   -> download finished MP4 with Content-Type: video/mp4 & Content-Disposition: attachment; filename="clip.mp4"
 *   GET  /api/stream/:file     -> stream finished MP4 inline with HTTP Byte-Range (206) support for mobile <video controls playsinline>
 *   POST /render               -> burn synced ASS captions + hook into final H.264/AAC MP4 (JSON URLs if ?format=json, or binary download)
 *   GET  /clip                 -> stream ONLY the requested [start, end] clip segment cropped to 9:16 MP4 with audible audio
 *
 * Run locally:   npm run server
 * Deploy free:   Use server/Dockerfile on Render, Hugging Face Spaces, or Railway
 */
import http from 'node:http';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = Number(process.env.PORT || 8787);
const TMP_DIR = path.join(os.tmpdir(), 'nexcut-engine');
const DOWNLOADS_DIR = path.resolve(process.cwd(), 'downloads');
const PROCESSED_DIR = DOWNLOADS_DIR;
fs.mkdirSync(TMP_DIR, { recursive: true });
fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });

const PROCESSED_TTL_MS = 2 * 60 * 60 * 1000; // keep finished clips 2h so replay & mobile downloads never 404
function cleanupOldProcessedFiles() {
  try {
    const now = Date.now();
    for (const f of fs.readdirSync(PROCESSED_DIR)) {
      const full = path.join(PROCESSED_DIR, f);
      try {
        const st = fs.statSync(full);
        if (st.isFile() && now - st.mtimeMs > PROCESSED_TTL_MS) {
          fs.unlinkSync(full);
        }
      } catch {
        // ignore individual file errors
      }
    }
  } catch {
    // ignore cleanup errors
  }
}
setInterval(cleanupOldProcessedFiles, 20 * 60 * 1000).unref?.();

function isSafeMp4Filename(name) {
  return typeof name === 'string' && /^[A-Za-z0-9._-]+\.mp4$/.test(name) && !name.includes('..');
}

function serveMp4WithRanges(req, res, filePath, downloadAsAttachment = true, downloadName = 'clip.mp4') {
  const stat = fs.statSync(filePath);
  const total = stat.size;
  const safeDlName = String(downloadName || 'clip.mp4').replace(/[^A-Za-z0-9._-]/g, '_');
  const disposition = downloadAsAttachment
    ? `attachment; filename="${safeDlName}"`
    : `inline; filename="${safeDlName}"`;

  const rangeHeader = req.headers.range;
  if (rangeHeader && !downloadAsAttachment) {
    const m = rangeHeader.match(/bytes=(\d*)-(\d*)/);
    if (m) {
      const start = m[1] ? Number(m[1]) : 0;
      const end = m[2] ? Math.min(total - 1, Number(m[2])) : total - 1;
      if (start >= 0 && end >= start && end < total) {
        res.writeHead(206, {
          'Content-Type': 'video/mp4',
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': end - start + 1,
          'Content-Disposition': disposition,
          'Cache-Control': 'public, max-age=3600',
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }
  }

  res.writeHead(200, {
    'Content-Type': 'video/mp4',
    'Content-Length': total,
    'Accept-Ranges': 'bytes',
    'Content-Disposition': disposition,
    'Cache-Control': 'public, max-age=3600',
  });
  fs.createReadStream(filePath).pipe(res);
}

function saveRawUploadToFile(req, destFile, maxBytes = 500 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const ws = fs.createWriteStream(destFile);
    let failed = false;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        failed = true;
        ws.destroy();
        cleanupFile(destFile);
        reject(new Error('Uploaded video exceeds 500 MB limit.'));
        req.destroy();
        return;
      }
      if (!ws.write(chunk)) {
        req.pause();
        ws.once('drain', () => req.resume());
      }
    });
    req.on('end', () => {
      if (failed) return;
      ws.end(() => resolve(total));
    });
    req.on('error', (err) => {
      failed = true;
      ws.destroy();
      cleanupFile(destFile);
      reject(err);
    });
    ws.on('error', (err) => {
      failed = true;
      cleanupFile(destFile);
      reject(err);
    });
  });
}

// Lightweight .env loader (zero external deps, strictly gitignored local secrets!)
for (const envCandidate of [
  path.resolve(process.cwd(), '.env'),
  path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../.env'),
]) {
  try {
    if (fs.existsSync(envCandidate)) {
      const lines = fs.readFileSync(envCandidate, 'utf8').split(/\r?\n/);
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eq = trimmed.indexOf('=');
        if (eq <= 0) continue;
        const k = trimmed.slice(0, eq).trim();
        const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
        if (!process.env[k] && v) process.env[k] = v;
      }
      break;
    }
  } catch {
    // ignore missing .env
  }
}

// Cached startup probe so /health replies in <1ms on low-CPU free tiers
let cachedHealth = {
  ok: true,
  service: 'nexcut-link-engine',
  ytdlp: false,
  ytdlpVersion: null,
  ytdlpCmd: ['yt-dlp'],
  ffmpeg: false,
  serverWhisper: Boolean(process.env.GROQ_API_KEY),
};

// Optional cookies file decoded from YTDLP_COOKIES_B64 env var to bypass YouTube datacenter bot checks
const COOKIES_PATH = path.join(TMP_DIR, 'cookies.txt');
if (process.env.YTDLP_COOKIES_B64) {
  try {
    fs.writeFileSync(COOKIES_PATH, Buffer.from(process.env.YTDLP_COOKIES_B64, 'base64'));
  } catch {
    // ignore invalid cookies env
  }
}

function getCommonYtDlpArgs() {
  const args = [
    '--no-playlist',
    '--no-check-certificates',
    '--geo-bypass',
    '--js-runtimes', 'node',
  ];
  if (fs.existsSync(COOKIES_PATH)) {
    args.push('--cookies', COOKIES_PATH);
  }
  // Rotating residential proxy support for scaling (e.g. Webshare / PacketStream / IPRoyal)
  if (process.env.YTDLP_PROXY) {
    args.push('--proxy', process.env.YTDLP_PROXY);
  }
  return args;
}

// In-memory async OpusClip-style job queue (ready for Redis/BullMQ swap at scale)
const jobsMap = new Map();
function createJob(url) {
  const id = `job-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const job = {
    id,
    url,
    status: 'queued',
    stage: 'Queued',
    progress: 5,
    createdAt: new Date().toISOString(),
    result: null,
    error: null,
  };
  jobsMap.set(id, job);
  // Keep latest 50 jobs in memory
  if (jobsMap.size > 50) {
    const firstKey = jobsMap.keys().next().value;
    if (firstKey) jobsMap.delete(firstKey);
  }
  return job;
}

async function curateClipsWithGroqLLM(allWords, title, duration, groqKey, maxClips = 5) {
  if (!groqKey || !Array.isArray(allWords) || allWords.length < 18) return null;
  try {
    const lines = [];
    let buf = [];
    for (const w of allWords) {
      buf.push(w);
      if (buf.length >= 14 || /[.!?]$/.test(w.text)) {
        lines.push(`[${buf[0].start.toFixed(1)}s-${buf[buf.length - 1].end.toFixed(1)}s] ${buf.map((x) => x.text).join(' ')}`);
        buf = [];
      }
    }
    if (buf.length > 0) {
      lines.push(`[${buf[0].start.toFixed(1)}s-${buf[buf.length - 1].end.toFixed(1)}s] ${buf.map((x) => x.text).join(' ')}`);
    }
    const transcript = lines.join('\n').slice(0, 12000);
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        temperature: 0.35,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: `You are OpusClip's AI viral editor. Pick up to ${maxClips} complete standalone viral shorts (15-60s, within 0..${Math.floor(duration)}s). Return ONLY JSON: {"clips":[{"start":number,"end":number,"title":"max 5 words","hookText":"UPPERCASE HOOK","viralScore":75..99,"hookScore":75..99,"pacingScore":75..99,"reason":"1 sentence","description":"1-2 sentences","hashtags":["#reels","#shorts","#tag3","#nexcutio"]}]}`,
          },
          { role: 'user', content: `Title: ${title}\n\nTranscript:\n${transcript}` },
        ],
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const parsed = JSON.parse(json?.choices?.[0]?.message?.content || '{}');
    if (!Array.isArray(parsed.clips) || parsed.clips.length === 0) return null;
    return parsed.clips.map((c, idx) => {
      const start = Math.max(0, Number(c.start) || 0);
      const end = Math.min(duration, Math.max(start + 8, Number(c.end) || start + 25));
      const segWords = allWords.filter((w) => w.end > start && w.start < end);
      return {
        id: `ai-clip-${Date.now()}-${idx}`,
        title: String(c.title || `AI Viral Cut #${idx + 1}`).slice(0, 42),
        hookText: String(c.hookText || 'WATCH UNTIL THE END').toUpperCase().slice(0, 48),
        start: Number(start.toFixed(1)),
        end: Number(end.toFixed(1)),
        viralScore: Math.min(99, Math.max(70, Math.round(Number(c.viralScore) || 90))),
        hookScore: Math.min(99, Math.max(70, Math.round(Number(c.hookScore) || 88))),
        pacingScore: Math.min(99, Math.max(70, Math.round(Number(c.pacingScore) || 87))),
        tags: ['AI Pick', 'Synced Captions'],
        reason: String(c.reason || 'Complete viral moment selected by AI Curator.'),
        words: segWords,
        selectedForExport: idx < 3,
        description: String(c.description || `${title} — Highlight #${idx + 1}`),
        hashtags: Array.isArray(c.hashtags) ? c.hashtags.slice(0, 6) : ['#reels', '#shorts', '#nexcutio'],
      };
    });
  } catch {
    return null;
  }
}

async function runYtDlp(args, timeoutMs = 120_000) {
  const finalArgs = [...getCommonYtDlpArgs(), ...args];
  const [cmd, ...prefix] = cachedHealth.ytdlpCmd;
  const res = await runCmd(cmd, [...prefix, ...finalArgs], timeoutMs);
  if (res.code === 0) return res;
  // Fallback to python3 -m yt_dlp if binary wrapper fails
  if (cmd !== 'python3') {
    return await runCmd('python3', ['-m', 'yt_dlp', ...finalArgs], timeoutMs);
  }
  return res;
}

async function probeToolsOnStartup() {
  const ff = await runCmd('ffmpeg', ['-version'], 15_000);
  cachedHealth.ffmpeg = ff.code === 0;

  let yt = await runCmd('yt-dlp', ['--version'], 20_000);
  if (yt.code === 0) {
    cachedHealth.ytdlp = true;
    cachedHealth.ytdlpVersion = yt.stdout.trim();
    cachedHealth.ytdlpCmd = ['yt-dlp'];
  } else {
    yt = await runCmd('python3', ['-m', 'yt_dlp', '--version'], 25_000);
    if (yt.code === 0) {
      cachedHealth.ytdlp = true;
      cachedHealth.ytdlpVersion = yt.stdout.trim();
      cachedHealth.ytdlpCmd = ['python3', '-m', 'yt_dlp'];
    }
  }
  console.log('[startup probe]', JSON.stringify(cachedHealth));
}

// Lightweight hook keywords for AI-style viral clip ranking (English + Hinglish)
const HOOK_WORDS = [
  'secret', 'stop', 'never', 'always', 'why', 'how', 'mistake', 'truth',
  'money', 'viral', 'free', 'hack', 'rule', 'warning', 'watch', 'wait',
  'billion', 'million', 'crazy', 'best', 'worst', 'ai', 'future', 'learn',
  'raaz', 'sach', 'paisa', 'galti', 'ruko', 'dekho', 'khatarnak', 'mast',
];

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Filename, Range');
  res.setHeader(
    'Access-Control-Expose-Headers',
    'Content-Disposition, Content-Range, Accept-Ranges, X-Filename, X-Download-Url, X-Play-Url'
  );
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req, limitBytes = 2_000_000) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > limitBytes) {
        reject(new Error('Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function runCmd(bin, args, timeoutMs = 120_000) {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let settled = false;
    const proc = spawn(bin, args, { windowsHide: true });
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        proc.kill('SIGKILL');
        resolve({ code: -1, stdout, stderr: stderr + '\nTimed out' });
      }
    }, timeoutMs);
    proc.stdout.on('data', (d) => (stdout += d.toString()));
    proc.stderr.on('data', (d) => (stderr += d.toString()));
    proc.on('error', (err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve({ code: -1, stdout, stderr: err.message });
      }
    });
    proc.on('close', (code) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve({ code: code ?? -1, stdout, stderr });
      }
    });
  });
}

function cleanupFile(filePath) {
  if (!filePath) return;
  fs.unlink(filePath, () => undefined);
}

/**
 * Parses YouTube json3 subtitle file into exact word-level synced CaptionWord[]
 */
function parseJson3Subtitles(jsonRaw) {
  const words = [];
  const data = JSON.parse(jsonRaw);
  const events = Array.isArray(data.events) ? data.events : [];
  let counter = 0;

  for (const ev of events) {
    if (!Array.isArray(ev.segs) || typeof ev.tStartMs !== 'number') continue;
    const evStartSec = ev.tStartMs / 1000;
    const evDurSec = typeof ev.dDurationMs === 'number' ? ev.dDurationMs / 1000 : 2.5;

    for (let i = 0; i < ev.segs.length; i++) {
      const seg = ev.segs[i];
      const rawText = String(seg.utf8 || '').replace(/\n/g, ' ').trim();
      if (!rawText) continue;

      const offsetSec = typeof seg.tOffsetMs === 'number' ? seg.tOffsetMs / 1000 : 0;
      const nextSeg = ev.segs[i + 1];
      const nextOffsetSec =
        nextSeg && typeof nextSeg.tOffsetMs === 'number' ? nextSeg.tOffsetMs / 1000 : evDurSec;

      const toks = rawText.split(/\s+/).filter(Boolean);
      const segStart = evStartSec + offsetSec;
      const segDur = Math.max(0.16, Math.min(3.2, nextOffsetSec - offsetSec));
      const step = segDur / Math.max(1, toks.length);

      toks.forEach((tok, k) => {
        const clean = tok.toLowerCase().replace(/[^a-z0-9]/g, '');
        const start = Number((segStart + k * step).toFixed(2));
        const end = Number((segStart + (k + 1) * step).toFixed(2));
        words.push({
          id: `sub-${counter++}`,
          text: tok,
          start,
          end: Math.max(start + 0.1, end),
          highlighted: HOOK_WORDS.includes(clean),
        });
      });
    }
  }

  // Clamp overlaps so active-word highlight flows smoothly
  for (let i = 0; i < words.length - 1; i++) {
    if (words[i].end > words[i + 1].start) {
      words[i].end = Number(Math.max(words[i].start + 0.08, words[i + 1].start).toFixed(2));
    }
  }
  return words;
}

/**
 * Fallback: downloads ONLY lightweight compressed audio and runs Groq Whisper (free tier!)
 */
async function transcribeViaGroqAudio(targetUrl, groqKey, maxDurationSec) {
  if (!groqKey) return [];
  const audioFile = path.join(TMP_DIR, `audio-${Date.now()}.mp3`);
  try {
    // Download only tiny 48kbps mono audio (even 10 minutes is only ~3.5 MB!)
    const dl = await runYtDlp(
      [
        '-f', 'bestaudio[abr<=96]/bestaudio',
        '--extract-audio',
        '--audio-format', 'mp3',
        '--postprocessor-args', 'ffmpeg:-ac 1 -ar 16000 -b:a 48k',
        ...(maxDurationSec > 600 ? ['--download-sections', '*0-600'] : []),
        '-o', audioFile.replace(/\.mp3$/, '.%(ext)s'),
        targetUrl,
      ],
      120_000
    );
    if (dl.code !== 0 || !fs.existsSync(audioFile)) return [];

    const audioBytes = fs.readFileSync(audioFile);
    if (audioBytes.length > 24 * 1024 * 1024) return [];

    const form = new FormData();
    form.append('file', new Blob([audioBytes], { type: 'audio/mpeg' }), 'audio.mp3');
    form.append('model', 'whisper-large-v3-turbo');
    form.append('response_format', 'verbose_json');
    form.append('timestamp_granularities[]', 'word');

    const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${groqKey}` },
      body: form,
    });
    if (!res.ok) return [];
    const json = await res.json();
    const rawWords = Array.isArray(json.words) ? json.words : [];
    return rawWords.map((w, idx) => {
      const txt = String(w.word || '').trim();
      const clean = txt.toLowerCase().replace(/[^a-z0-9]/g, '');
      return {
        id: `gq-${idx}`,
        text: txt,
        start: Number(Number(w.start || 0).toFixed(2)),
        end: Number(Math.max(Number(w.end || 0.2), Number(w.start || 0) + 0.1).toFixed(2)),
        highlighted: HOOK_WORDS.includes(clean),
      };
    });
  } catch {
    return [];
  } finally {
    cleanupFile(audioFile);
  }
}

/**
 * AI-style viral segment scorer using REAL transcript hooks, punctuation, and pacing density
 */
function buildSmartClips(duration, allWords, targetLen, videoTitle) {
  const safeDur = Math.max(8, duration || 60);
  const clipLen = Math.min(Math.max(12, targetLen || 25), safeDur);
  const step = Math.max(8, Math.floor(clipLen * 0.72));
  const candidates = [];

  for (let start = 0; start < safeDur - Math.min(6, clipLen * 0.45); start += step) {
    const end = Math.min(safeDur, start + clipLen);
    if (end - start < Math.min(5, safeDur)) break;
    const segWords = allWords.filter((w) => w.start >= start && w.start < end);
    const opening = segWords.slice(0, 12).map((w) => w.text.toLowerCase()).join(' ');
    const full = segWords.map((w) => w.text).join(' ');

    let hookBoost = 0;
    for (const kw of HOOK_WORDS) {
      if (opening.includes(kw)) hookBoost += 5;
      else if (full.toLowerCase().includes(kw)) hookBoost += 2;
    }
    if (/[?!]/.test(full)) hookBoost += 4;
    if (/\d+/.test(opening)) hookBoost += 3;

    const wps = segWords.length / Math.max(1, end - start);
    const pacingScore = Math.min(98, Math.max(72, Math.round(70 + wps * 9)));
    const hookScore = Math.min(99, Math.max(74, 78 + hookBoost));
    const viralScore = Math.min(99, Math.max(75, Math.round(hookScore * 0.6 + pacingScore * 0.4)));

    const openerWords = segWords.slice(0, 6).map((w) => w.text).join(' ').replace(/[^\w\s!?'-]/g, '');
    candidates.push({
      start: Number(start.toFixed(1)),
      end: Number(end.toFixed(1)),
      viralScore,
      hookScore,
      pacingScore,
      words: segWords,
      opener: openerWords || `Highlight at ${Math.floor(start)}s`,
    });
  }

  if (candidates.length === 0) {
    candidates.push({
      start: 0,
      end: Number(safeDur.toFixed(1)),
      viralScore: 90,
      hookScore: 88,
      pacingScore: 90,
      words: allWords,
      opener: videoTitle.slice(0, 32),
    });
  }

  const ranked = [...candidates].sort((a, b) => b.viralScore - a.viralScore);
  const picked = [];
  for (const c of ranked) {
    if (!picked.some((p) => c.start < p.end - 3 && c.end > p.start + 3)) {
      picked.push(c);
    }
    if (picked.length >= 6) break;
  }
  picked.sort((a, b) => a.start - b.start);

  const cleanTag = videoTitle.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 14) || 'nexcut';

  return picked.map((seg, i) => ({
    id: `srv-clip-${Date.now()}-${i}`,
    title: seg.words.length > 0 ? seg.opener.slice(0, 34) : `Reel Cut #${i + 1}`,
    hookText: (seg.opener || 'WATCH UNTIL THE END').toUpperCase().slice(0, 42),
    start: seg.start,
    end: seg.end,
    viralScore: seg.viralScore,
    hookScore: seg.hookScore,
    pacingScore: seg.pacingScore,
    tags: [
      seg.words.length > 0 ? 'Synced Captions' : 'Auto Cut',
      seg.hookScore >= 88 ? 'Strong Hook' : 'Clean Cut',
    ],
    reason:
      seg.words.length > 0
        ? `Real transcript analyzed (${seg.words.length} synced words · ${Math.round(seg.words.length / Math.max(1, seg.end - seg.start) * 60)} wpm).`
        : 'Smart evenly paced highlight segment ready for captions.',
    words: seg.words,
    selectedForExport: i < 3,
    description: `${videoTitle} — ${seg.opener}. Cut & captioned with NexCut.io.`,
    hashtags: ['#reels', '#shorts', '#tiktok', `#${cleanTag}`, '#nexcutio'],
  }));
}

function ratioDimensions(ratio, quality = '720p') {
  const base = quality === '1080p' ? 1080 : 720;
  if (ratio === '4:5') return { w: base, h: Math.round((base * 5) / 4) };
  if (ratio === '1:1') return { w: base, h: base };
  if (ratio === '16:9') return { w: Math.round((base * 16) / 9), h: base };
  return { w: base, h: Math.round((base * 16) / 9) };
}

function buildFilterGraph(w, h, crop = 'cover') {
  if (crop === 'blur-fill') {
    return `[0:v]split=2[bg][fg];[bg]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},boxblur=20:5[bgb];[fg]scale=${w}:${h}:force_original_aspect_ratio=decrease[fgs];[bgb][fgs]overlay=(W-w)/2:(H-h)/2,format=yuv420p`;
  }
  return `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},format=yuv420p`;
}

function hexToAss(hex) {
  // ASS color format is &H00BBGGRR
  const clean = String(hex || '#FFFFFF').replace('#', '').padEnd(6, 'F').slice(0, 6);
  const r = clean.slice(0, 2);
  const g = clean.slice(2, 4);
  const b = clean.slice(4, 6);
  return `&H00${b}${g}${r}`.toUpperCase();
}

function secToAss(sec) {
  const s = Math.max(0, sec);
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = Math.floor(s % 60);
  const cs = Math.floor((s - Math.floor(s)) * 100);
  return `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function escapeAss(text) {
  return String(text || '').replace(/\\/g, '').replace(/[{}]/g, '').replace(/\n/g, ' ');
}

/**
 * Generates an ASS subtitle file with active-word color highlighting & exact word-level sync!
 */
function buildAssFile({ words, clipStart, clipEnd, w, h, fontSize, positionY, primaryColor, activeColor, uppercase, wordsPerLine, hookText, showHook }) {
  const scaledFont = Math.max(28, Math.round(((fontSize || 48) / 1080) * h * 0.94));
  const marginV = Math.max(48, Math.round(((100 - (positionY || 70)) / 100) * h));
  const primAss = hexToAss(primaryColor || '#FFFFFF');
  const actAss = hexToAss(activeColor || '#C6FF00');
  const fontName = process.platform === 'win32' ? 'Montserrat' : 'DejaVu Sans';

  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: ${w}
PlayResY: ${h}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,${fontName},${scaledFont},${primAss},${actAss},&H00000000,&H99000000,-1,0,0,0,100,100,1,0,1,5,3,2,46,46,${marginV},1
Style: Hook,${fontName},${Math.round(scaledFont * 0.68)},&H00FFFFFF,&H00FFFFFF,&H00932EFF,&HBB000000,-1,0,0,0,100,100,1,0,3,12,0,8,48,48,${Math.round(h * 0.12)},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const lines = [];
  if (showHook && hookText && String(hookText).trim()) {
    lines.push(`Dialogue: 1,${secToAss(0)},${secToAss(Math.min(3.5, clipEnd - clipStart))},Hook,,0,0,0,,{\\fad(120,250)}${escapeAss(hookText).toUpperCase()}`);
  }

  const groupSize = Math.max(1, Math.min(5, Number(wordsPerLine) || 3));
  const safeWords = (Array.isArray(words) ? words : []).filter((wd) => wd.end > clipStart && wd.start < clipEnd);

  for (let i = 0; i < safeWords.length; i += groupSize) {
    const chunk = safeWords.slice(i, i + groupSize);
    for (let j = 0; j < chunk.length; j++) {
      const wd = chunk[j];
      const st = Math.max(0, wd.start - clipStart);
      const en = Math.min(clipEnd - clipStart, wd.end - clipStart);
      if (en <= st + 0.04) continue;
      const phrase = chunk
        .map((item, idx) => {
          const txt = escapeAss(uppercase ? item.text.toUpperCase() : item.text);
          // OpusClip-style spring pop bounce + bright active-word highlight
          return idx === j
            ? `{\\c${actAss}\\fscx100\\fscy100\\t(0,70,\\fscx122\\fscy122)\\t(70,150,\\fscx110\\fscy110)}${txt}{\\rCap}`
            : txt;
        })
        .join(' ');
      lines.push(`Dialogue: 0,${secToAss(st)},${secToAss(en)},Cap,,0,0,0,,${phrase}`);
    }
  }

  return header + lines.join('\n') + '\n';
}

async function downloadClipSegment(url, start, end, outRawFile) {
  const hasTrim = Number.isFinite(start) && Number.isFinite(end) && end > start + 0.5;
  const s = hasTrim ? Math.max(0, Math.floor(start)) : 0;
  const e = hasTrim ? Math.max(s + 2, Math.ceil(end)) : 0;
  const universalFormat = 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best';

  if (hasTrim) {
    const segRes = await runYtDlp(
      [
        '-f', universalFormat,
        '--download-sections', `*${s}-${e}`,
        '--merge-output-format', 'mp4',
        '--force-overwrites',
        '-o', outRawFile,
        url,
      ],
      180_000
    );
    if (segRes.code === 0 && fs.existsSync(outRawFile) && fs.statSync(outRawFile).size > 0) {
      return { ok: true, preTrimmed: true };
    }
    cleanupFile(outRawFile);
  }

  // Universal full-MP4 download (yt-dlp exact format + merge into raw.mp4)
  const fullRes = await runYtDlp(
    [
      '-f', universalFormat,
      '--merge-output-format', 'mp4',
      '--force-overwrites',
      '-o', outRawFile,
      url,
    ],
    240_000
  );
  if (fullRes.code === 0 && fs.existsSync(outRawFile) && fs.statSync(outRawFile).size > 0) {
    return { ok: true, preTrimmed: false };
  }
  return { ok: false, preTrimmed: false, error: fullRes.stderr.slice(-300) };
}

/**
 * Re-encode any raw input video into a universal mobile-compatible H.264 + AAC .mp4
 * so Android/iOS galleries and desktop players always show real video + audible audio.
 */
async function encodeUniversalMp4({
  inputFile,
  outFile,
  trimStart = null,
  trimDuration = null,
  vf = null,
  crf = '23',
  preset = 'fast',
  timeoutMs = 240_000,
}) {
  const args = ['-y'];
  if (trimStart !== null && Number.isFinite(trimStart) && trimStart > 0.05) {
    args.push('-ss', String(Number(trimStart).toFixed(2)));
  }
  args.push('-i', inputFile);
  if (trimDuration !== null && Number.isFinite(trimDuration) && trimDuration > 0.5) {
    args.push('-t', String(Number(trimDuration).toFixed(2)));
  }
  if (vf) {
    args.push('-vf', vf);
  }
  args.push(
    '-c:v', 'libx264',
    '-preset', preset,
    '-crf', String(crf),
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-ar', '44100',
    '-ac', '2',
    '-af', 'aresample=async=1',
    '-movflags', '+faststart',
    outFile
  );

  let ff = await runCmd('ffmpeg', args, timeoutMs);
  // If input video has NO audio stream at all, retry cleanly without -af so encoding never crashes
  if (ff.code !== 0 && /matches no streams|Stream specifier|does not contain any stream/i.test(ff.stderr)) {
    const noAfArgs = args.filter((_, idx) => args[idx] !== '-af' && args[idx - 1] !== '-af');
    ff = await runCmd('ffmpeg', noAfArgs, timeoutMs);
  }

  const valid = ff.code === 0 && fs.existsSync(outFile) && fs.statSync(outFile).size > 0;
  const hasAudio = /Audio:\s*aac|Stream #0:1.*Audio/i.test(ff.stderr);
  const durMatch = ff.stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  const inputDuration = durMatch
    ? Number(durMatch[1]) * 3600 + Number(durMatch[2]) * 60 + Number(durMatch[3])
    : 0;
  const duration =
    trimDuration !== null && Number.isFinite(trimDuration) && trimDuration > 0.5
      ? Number(trimDuration.toFixed(2))
      : inputDuration;
  return { ok: valid, hasAudio, duration, stderr: ff.stderr };
}

const server = http.createServer(async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const reqUrl = new URL(req.url || '/', `http://localhost:${PORT}`);

  try {
    if (reqUrl.pathname === '/health') {
      sendJson(res, 200, {
        ok: cachedHealth.ytdlp && cachedHealth.ffmpeg,
        service: 'nexcut-link-engine',
        version: '2.0.0',
        ytdlp: cachedHealth.ytdlp,
        ytdlpVersion: cachedHealth.ytdlpVersion,
        ffmpeg: cachedHealth.ffmpeg,
        serverWhisper: Boolean(process.env.GROQ_API_KEY),
        aiCurator: Boolean(process.env.GROQ_API_KEY),
        proxyEnabled: Boolean(process.env.YTDLP_PROXY),
        downloadsDir: DOWNLOADS_DIR,
        activeJobs: jobsMap.size,
      });
      return;
    }

    // Async OpusClip-style Job Queue endpoints
    if (reqUrl.pathname === '/jobs' && req.method === 'GET') {
      sendJson(res, 200, { jobs: [...jobsMap.values()].reverse() });
      return;
    }
    if (reqUrl.pathname.startsWith('/jobs/') && req.method === 'GET') {
      const id = reqUrl.pathname.replace('/jobs/', '').trim();
      const job = jobsMap.get(id);
      if (!job) {
        sendJson(res, 404, { error: 'Job not found' });
        return;
      }
      sendJson(res, 200, job);
      return;
    }
    if (reqUrl.pathname === '/jobs' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const targetUrl = String(body.url || '').trim();
      if (!targetUrl) {
        sendJson(res, 400, { error: 'Missing url' });
        return;
      }
      const job = createJob(targetUrl);
      sendJson(res, 202, job);
      // Run asynchronously without blocking HTTP response
      void (async () => {
        try {
          job.status = 'fetching';
          job.stage = 'Reading video & audio';
          job.progress = 20;
          const groqKey = String(body.groqApiKey || process.env.GROQ_API_KEY || '').trim();
          const clipDuration = Math.max(12, Math.min(90, Number(body.clipDuration) || 25));
          const ytId = extractYouTubeId(targetUrl);
          const fast = ytId ? await fetchYouTubeFast(ytId) : null;
          const title = fast?.title || 'Linked Video';
          const duration = fast?.duration || 60;
          let words = fast?.words || [];
          let captionSource = fast?.captionSource || 'none';

          job.status = 'transcribing';
          job.stage = 'Syncing captions';
          job.progress = 55;
          if (words.length === 0 && groqKey) {
            const w = await transcribeViaGroqAudio(targetUrl, groqKey, duration);
            if (w.length > 0) {
              words = w;
              captionSource = 'groq-whisper';
            }
          }

          job.status = 'curating';
          job.stage = 'AI picking viral hooks';
          job.progress = 82;
          const aiClips = await curateClipsWithGroqLLM(words, title, duration, groqKey);
          const clips = aiClips || buildSmartClips(duration, words, clipDuration, title);

          job.status = 'completed';
          job.stage = 'Ready';
          job.progress = 100;
          job.result = {
            title,
            author: fast?.author || '',
            duration,
            width: fast?.width || 1920,
            height: fast?.height || 1080,
            thumbnailUrl: fast?.thumbnailUrl || '',
            captionSource,
            aiCurated: Boolean(aiClips),
            wordCount: words.length,
            clips,
          };
        } catch (err) {
          job.status = 'failed';
          job.stage = 'Failed';
          job.error = err instanceof Error ? err.message : 'Job processing failed';
        }
      })();
      return;
    }

function extractYouTubeId(rawUrl) {
  const m = String(rawUrl || '').match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  return m ? m[1] : null;
}

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCharCode(parseInt(n, 16)));
}

/**
 * Parses YouTube timedtext format="3" XML (<p t=".." d=".."> with optional <s> word tags)
 * OR json3 subtitles into exact word-level synced CaptionWord[]
 */
function parseYouTubeCaptionsAny(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('{')) {
    return parseJson3Subtitles(trimmed);
  }
  const words = [];
  let counter = 0;
  const pRegex = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
  let pm;
  while ((pm = pRegex.exec(trimmed)) !== null) {
    const attrs = pm[1];
    const inner = pm[2];
    const tMatch = attrs.match(/\bt="(\d+)"/);
    const dMatch = attrs.match(/\bd="(\d+)"/);
    if (!tMatch) continue;
    const baseSec = Number(tMatch[1]) / 1000;
    const durSec = dMatch ? Math.max(0.2, Number(dMatch[1]) / 1000) : 2.5;

    // Auto-generated captions include word-level <s t="offsetMs">word</s> tags
    const sRegex = /<s\b([^>]*)>([\s\S]*?)<\/s>/gi;
    const sTags = [];
    let sm;
    while ((sm = sRegex.exec(inner)) !== null) {
      const stMatch = sm[1].match(/\bt="(\d+)"/);
      const offset = stMatch ? Number(stMatch[1]) / 1000 : 0;
      const txt = decodeXmlEntities(sm[2].replace(/<[^>]+>/g, '')).trim();
      if (txt) sTags.push({ offset, txt });
    }

    if (sTags.length > 0) {
      sTags.forEach((st, idx) => {
        const nextOff = sTags[idx + 1]?.offset ?? durSec;
        const toks = st.txt.split(/\s+/).filter(Boolean);
        const wStep = Math.max(0.1, (nextOff - st.offset) / Math.max(1, toks.length));
        toks.forEach((tok, k) => {
          const clean = tok.toLowerCase().replace(/[^a-z0-9]/g, '');
          const start = Number((baseSec + st.offset + k * wStep).toFixed(2));
          const end = Number((start + wStep).toFixed(2));
          words.push({
            id: `sub-${counter++}`,
            text: tok,
            start,
            end: Math.max(start + 0.1, end),
            highlighted: HOOK_WORDS.includes(clean),
          });
        });
      });
    } else {
      const plain = decodeXmlEntities(inner.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')).trim();
      const toks = plain.split(/\s+/).filter(Boolean);
      const step = durSec / Math.max(1, toks.length);
      toks.forEach((tok, idx) => {
        const clean = tok.toLowerCase().replace(/[^a-z0-9]/g, '');
        const start = Number((baseSec + idx * step).toFixed(2));
        const end = Number((baseSec + (idx + 1) * step).toFixed(2));
        words.push({
          id: `sub-${counter++}`,
          text: tok,
          start,
          end: Math.max(start + 0.1, end),
          highlighted: HOOK_WORDS.includes(clean),
        });
      });
    }
  }
  for (let i = 0; i < words.length - 1; i++) {
    if (words[i].end > words[i + 1].start) {
      words[i].end = Number(Math.max(words[i].start + 0.08, words[i + 1].start).toFixed(2));
    }
  }
  return words;
}

/**
 * Ultra-fast (~1.5s) pure-HTTP YouTube metadata + exact word-level caption extractor.
 * Extracts live INNERTUBE_API_KEY from watch page and calls ANDROID v20 player API!
 */
async function fetchYouTubeFast(videoId) {
  const webUa =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  const androidUa = 'com.google.android.youtube/20.10.38 (Linux; U; Android 14) gzip';

  try {
    const pageRes = await fetch(`https://www.youtube.com/watch?v=${videoId}&hl=en`, {
      headers: { 'User-Agent': webUa, 'Accept-Language': 'en-US,en;q=0.9' },
      signal: AbortSignal.timeout(8_000),
    });
    if (pageRes.ok) {
      const html = await pageRes.text();
      const keyMatch = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/);
      if (keyMatch?.[1]) {
        const res = await fetch(
          `https://www.youtube.com/youtubei/v1/player?key=${encodeURIComponent(keyMatch[1])}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'User-Agent': androidUa },
            body: JSON.stringify({
              videoId,
              context: {
                client: {
                  clientName: 'ANDROID',
                  clientVersion: '20.10.38',
                  hl: 'en',
                  gl: 'US',
                },
              },
            }),
            signal: AbortSignal.timeout(8_000),
          }
        );
        if (res.ok) {
          const data = await res.json();
          const vd = data?.videoDetails;
          if (vd?.title && vd?.lengthSeconds) {
            let words = [];
            let captionSource = 'none';
            const tracks = data?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
            const preferred =
              tracks.find((t) => /^en/i.test(t.languageCode) && !t.kind) ||
              tracks.find((t) => /^en/i.test(t.languageCode)) ||
              tracks.find((t) => /^hi/i.test(t.languageCode)) ||
              tracks[0];
            if (preferred?.baseUrl) {
              const capRes = await fetch(preferred.baseUrl, {
                headers: { 'User-Agent': androidUa },
                signal: AbortSignal.timeout(6_000),
              });
              if (capRes.ok) {
                const raw = await capRes.text();
                words = parseYouTubeCaptionsAny(raw);
                if (words.length > 0) captionSource = 'youtube-subs';
              }
            }
            const thumbs = vd.thumbnail?.thumbnails || [];
            return {
              title: vd.title,
              author: vd.author || '',
              duration: Number(vd.lengthSeconds) || 60,
              thumbnailUrl:
                thumbs[thumbs.length - 1]?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
              width: 1920,
              height: 1080,
              words,
              captionSource,
              fastPath: true,
            };
          }
        }
      }
    }
  } catch {
    // Fall through to oEmbed fallback
  }

  // Lightweight fallback: public oEmbed metadata (guaranteed fast!)
  try {
    const oRes = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`,
      { signal: AbortSignal.timeout(5_000) }
    );
    if (oRes.ok) {
      const o = await oRes.json();
      return {
        title: o.title || `YouTube Video (${videoId})`,
        author: o.author_name || '',
        duration: 0,
        thumbnailUrl: o.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        width: 1920,
        height: 1080,
        words: [],
        captionSource: 'none',
        fastPath: false,
      };
    }
  } catch {
    // ignore
  }
  return null;
}

    // 1) ANALYZE: ultra-fast metadata + REAL synced captions (InnerTube/subs/Whisper) + viral clips
    if (reqUrl.pathname === '/analyze' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const targetUrl = String(body.url || '').trim();
      if (!targetUrl) {
        sendJson(res, 400, { error: 'Missing video URL.' });
        return;
      }

      const clipDuration = Math.max(12, Math.min(90, Number(body.clipDuration) || 25));
      const groqApiKey = String(body.groqApiKey || process.env.GROQ_API_KEY || '').trim();

      let title = 'Linked Video';
      let author = '';
      let duration = 0;
      let width = 1920;
      let height = 1080;
      let thumbnailUrl = '';
      let words = [];
      let captionSource = 'none';

      // Fast path (~0.6s): pure HTTP YouTube InnerTube player + json3 caption extraction!
      const ytId = extractYouTubeId(targetUrl);
      if (ytId) {
        const fast = await fetchYouTubeFast(ytId);
        if (fast) {
          title = fast.title;
          author = fast.author;
          duration = fast.duration;
          thumbnailUrl = fast.thumbnailUrl;
          width = fast.width;
          height = fast.height;
          words = fast.words;
          captionSource = fast.captionSource;
        }
      }

      // If not YouTube OR fast path missed duration, try yt-dlp with a tight 18s timeout
      if (duration <= 0) {
        const infoRes = await runYtDlp(
          ['--dump-single-json', '--no-download', targetUrl],
          18_000
        );
        if (infoRes.code === 0) {
          const info = JSON.parse(infoRes.stdout);
          duration = Number(info.duration) || 60;
          title = info.title || title;
          author = info.uploader || info.channel || author;
          thumbnailUrl = info.thumbnail || thumbnailUrl;
          width = Number(info.width) || width;
          height = Number(info.height) || height;
        } else if (!ytId) {
          sendJson(res, 500, {
            error: 'Could not read video info from this link.',
            details: infoRes.stderr.slice(-260),
          });
          return;
        } else {
          // Even if yt-dlp is bot-blocked on cloud IP, still return real oEmbed title + thumbnail + clean fallback
          duration = 60;
        }
      }

      // Try FREE yt-dlp subtitles only if fast path got no words AND we have time
      if (words.length === 0 && !ytId) {
        const subPrefix = path.join(TMP_DIR, `sub-${Date.now()}`);
        await runYtDlp(
          [
            '--skip-download',
            '--write-sub',
            '--write-auto-sub',
            '--sub-lang', 'en,hi,en-orig',
            '--sub-format', 'json3',
            '-o', `${subPrefix}.%(ext)s`,
            targetUrl,
          ],
          18_000
        );
        const subFiles = fs
          .readdirSync(TMP_DIR)
          .filter((f) => f.startsWith(path.basename(subPrefix)) && f.endsWith('.json3'));
        if (subFiles.length > 0) {
          const subPath = path.join(TMP_DIR, subFiles[0]);
          try {
            words = parseJson3Subtitles(fs.readFileSync(subPath, 'utf8'));
            if (words.length > 0) captionSource = 'youtube-subs';
          } catch {
            // ignore malformed subtitle
          } finally {
            subFiles.forEach((f) => cleanupFile(path.join(TMP_DIR, f)));
          }
        }
      }

      // If no subtitles exist, try lightweight audio-only Groq Whisper!
      if (words.length === 0 && groqApiKey) {
        const whisperWords = await transcribeViaGroqAudio(targetUrl, groqApiKey, duration);
        if (whisperWords.length > 0) {
          words = whisperWords;
          captionSource = 'groq-whisper';
        }
      }

      const aiClips = await curateClipsWithGroqLLM(words, title, duration, groqApiKey);
      const clips = aiClips || buildSmartClips(duration, words, clipDuration, title);
      sendJson(res, 200, {
        title,
        author,
        duration,
        width,
        height,
        thumbnailUrl,
        captionSource,
        aiCurated: Boolean(aiClips),
        wordCount: words.length,
        clips,
      });
      return;
    }

    // Direct static serving from /downloads/<filename> (supports Range scrubbing for HTML5 <video>)
    if (reqUrl.pathname.startsWith('/downloads/') && (req.method === 'GET' || req.method === 'HEAD')) {
      const filename = decodeURIComponent(reqUrl.pathname.slice('/downloads/'.length)).trim();
      if (!isSafeMp4Filename(filename)) {
        sendJson(res, 400, { error: 'Invalid filename.' });
        return;
      }
      const filePath = path.join(DOWNLOADS_DIR, filename);
      if (!fs.existsSync(filePath)) {
        sendJson(res, 404, { error: 'File not found in /downloads.' });
        return;
      }
      const asAttachment = reqUrl.searchParams.get('download') === '1';
      serveMp4WithRanges(req, res, filePath, asAttachment, 'clip.mp4');
      return;
    }

    // Dedicated Download & Streaming endpoints for completed mobile-compatible MP4 files
    if (reqUrl.pathname.startsWith('/api/download/') && (req.method === 'GET' || req.method === 'HEAD')) {
      const filename = decodeURIComponent(reqUrl.pathname.slice('/api/download/'.length)).trim();
      if (!isSafeMp4Filename(filename)) {
        sendJson(res, 400, { error: 'Invalid filename.' });
        return;
      }
      const filePath = path.join(PROCESSED_DIR, filename);
      if (!fs.existsSync(filePath)) {
        sendJson(res, 404, { error: 'Processed clip not found or expired. Please re-render.' });
        return;
      }
      const inline = reqUrl.searchParams.get('inline') === '1';
      serveMp4WithRanges(req, res, filePath, !inline, 'clip.mp4');
      return;
    }

    if (reqUrl.pathname.startsWith('/api/stream/') && (req.method === 'GET' || req.method === 'HEAD')) {
      const filename = decodeURIComponent(reqUrl.pathname.slice('/api/stream/'.length)).trim();
      if (!isSafeMp4Filename(filename)) {
        sendJson(res, 400, { error: 'Invalid filename.' });
        return;
      }
      const filePath = path.join(PROCESSED_DIR, filename);
      if (!fs.existsSync(filePath)) {
        sendJson(res, 404, { error: 'Processed clip not found or expired.' });
        return;
      }
      serveMp4WithRanges(req, res, filePath, false, 'clip.mp4');
      return;
    }

    // Universal URL fetch + FFmpeg H.264/AAC re-encoding endpoint (NO response until FFmpeg completes!)
    if (reqUrl.pathname === '/api/process' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const targetUrl = String(body.url || '').trim();
      if (!targetUrl) {
        sendJson(res, 400, { error: 'Missing video URL.' });
        return;
      }

      const hasTrim =
        body.start !== undefined &&
        body.end !== undefined &&
        Number.isFinite(Number(body.start)) &&
        Number.isFinite(Number(body.end)) &&
        Number(body.end) > Number(body.start) + 0.5;
      const start = hasTrim ? Math.max(0, Number(body.start)) : 0;
      const end = hasTrim ? Number(body.end) : 0;
      const ratio = body.ratio ? String(body.ratio) : '';
      const crop = String(body.crop || 'cover');
      const quality = body.quality === '1080p' ? '1080p' : '720p';

      const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const rawFile = path.join(TMP_DIR, `praw-${stamp}.mp4`);
      const assFile = path.join(TMP_DIR, `psub-${stamp}.ass`);
      const outFilename = `final_clip_${stamp}.mp4`;
      const outFile = path.join(PROCESSED_DIR, outFilename);

      try {
        const dl = await downloadClipSegment(targetUrl, hasTrim ? start : NaN, hasTrim ? end : NaN, rawFile);
        if (!dl.ok) {
          sendJson(res, 500, {
            error: 'Could not download video from this link. Try uploading the MP4 file directly.',
            details: dl.error || '',
          });
          return;
        }

        let vf = null;
        if (ratio && ['9:16', '4:5', '1:1', '16:9'].includes(ratio)) {
          const { w, h } = ratioDimensions(ratio, quality);
          vf = buildFilterGraph(w, h, crop);

          let renderWords = Array.isArray(body.words) ? body.words : [];
          if (body.burnCaptions === true && renderWords.length === 0) {
            const ytId = extractYouTubeId(targetUrl);
            if (ytId) {
              const fast = await fetchYouTubeFast(ytId);
              if (fast?.words?.length) renderWords = fast.words;
            }
            if (renderWords.length === 0 && process.env.GROQ_API_KEY) {
              const wArr = await transcribeViaGroqAudio(targetUrl, process.env.GROQ_API_KEY, hasTrim ? end : 600);
              if (wArr.length > 0) renderWords = wArr;
            }
          }
          if (body.burnCaptions === true && renderWords.length > 0) {
            const assContent = buildAssFile({
              words: renderWords,
              clipStart: hasTrim ? start : 0,
              clipEnd: hasTrim ? end : Math.max(60, renderWords[renderWords.length - 1]?.end || 60),
              w,
              h,
              fontSize: body.fontSize,
              positionY: body.positionY,
              primaryColor: body.primaryColor,
              activeColor: body.activeColor,
              uppercase: body.uppercase !== false,
              wordsPerLine: body.wordsPerLine,
              hookText: body.hookText,
              showHook: body.showHook !== false,
            });
            fs.writeFileSync(assFile, assContent, 'utf8');
            const escAss = assFile.replace(/\\/g, '/').replace(/:/g, '\\:');
            vf = `${vf},ass='${escAss}'`;
          }
        }

        const enc = await encodeUniversalMp4({
          inputFile: rawFile,
          outFile,
          trimStart: hasTrim && !dl.preTrimmed ? start : null,
          trimDuration: hasTrim ? Math.max(2, Math.min(300, end - start)) : null,
          vf,
          crf: quality === '1080p' ? '22' : '23',
          preset: 'fast',
          timeoutMs: 240_000,
        });

        cleanupFile(rawFile);
        cleanupFile(assFile);

        if (!enc.ok) {
          cleanupFile(outFile);
          sendJson(res, 500, { error: 'FFmpeg encoding failed: ' + enc.stderr.slice(-260) });
          return;
        }

        const stat = fs.statSync(outFile);
        sendJson(res, 200, {
          ok: true,
          filename: outFilename,
          playUrl: `/api/stream/${outFilename}`,
          downloadUrl: `/api/download/${outFilename}`,
          size: stat.size,
          hasAudio: enc.hasAudio,
          duration: enc.duration || (hasTrim ? end - start : 0),
        });
      } catch (err) {
        cleanupFile(rawFile);
        cleanupFile(assFile);
        cleanupFile(outFile);
        throw err;
      }
      return;
    }

    // Fallback raw local MP4 upload -> runs through the EXACT SAME FFmpeg H.264/AAC pipeline!
    if (reqUrl.pathname === '/api/upload' && req.method === 'POST') {
      const startParam = reqUrl.searchParams.get('start');
      const endParam = reqUrl.searchParams.get('end');
      const hasTrim =
        startParam !== null &&
        endParam !== null &&
        Number.isFinite(Number(startParam)) &&
        Number.isFinite(Number(endParam)) &&
        Number(endParam) > Number(startParam) + 0.5;
      const start = hasTrim ? Math.max(0, Number(startParam)) : 0;
      const end = hasTrim ? Number(endParam) : 0;
      const ratio = reqUrl.searchParams.get('ratio') || '';
      const crop = reqUrl.searchParams.get('crop') || 'cover';
      const quality = reqUrl.searchParams.get('quality') === '1080p' ? '1080p' : '720p';

      const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const rawFile = path.join(TMP_DIR, `uraw-${stamp}.mp4`);
      const outFilename = `final_clip_${stamp}.mp4`;
      const outFile = path.join(PROCESSED_DIR, outFilename);

      try {
        const bytes = await saveRawUploadToFile(req, rawFile);
        if (bytes < 1024) {
          cleanupFile(rawFile);
          sendJson(res, 400, { error: 'Uploaded video file is empty or invalid.' });
          return;
        }

        let vf = null;
        if (ratio && ['9:16', '4:5', '1:1', '16:9'].includes(ratio)) {
          const { w, h } = ratioDimensions(ratio, quality);
          vf = buildFilterGraph(w, h, crop);
        }

        const enc = await encodeUniversalMp4({
          inputFile: rawFile,
          outFile,
          trimStart: hasTrim ? start : null,
          trimDuration: hasTrim ? Math.max(2, Math.min(300, end - start)) : null,
          vf,
          crf: quality === '1080p' ? '22' : '23',
          preset: 'fast',
          timeoutMs: 240_000,
        });

        cleanupFile(rawFile);

        if (!enc.ok) {
          cleanupFile(outFile);
          sendJson(res, 500, { error: 'FFmpeg failed to re-encode uploaded file: ' + enc.stderr.slice(-260) });
          return;
        }

        const stat = fs.statSync(outFile);
        sendJson(res, 200, {
          ok: true,
          filename: outFilename,
          playUrl: `/api/stream/${outFilename}`,
          downloadUrl: `/api/download/${outFilename}`,
          size: stat.size,
          hasAudio: enc.hasAudio,
          duration: enc.duration || (hasTrim ? end - start : 0),
        });
      } catch (err) {
        cleanupFile(rawFile);
        cleanupFile(outFile);
        throw err;
      }
      return;
    }

    // 2) CLIP: stream ONLY the requested vertical MP4 clip segment with audible audio
    if (reqUrl.pathname === '/clip' && req.method === 'GET') {
      const targetUrl = reqUrl.searchParams.get('url') || '';
      const start = Number(reqUrl.searchParams.get('start') || 0);
      const end = Number(reqUrl.searchParams.get('end') || start + 25);
      const ratio = reqUrl.searchParams.get('ratio') || '9:16';
      const crop = reqUrl.searchParams.get('crop') || 'cover';

      if (!targetUrl) {
        sendJson(res, 400, { error: 'Missing url parameter' });
        return;
      }

      const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const rawFile = path.join(TMP_DIR, `raw-${stamp}.mp4`);
      const outFilename = `clip_${stamp}.mp4`;
      const outFile = path.join(PROCESSED_DIR, outFilename);

      try {
        const dl = await downloadClipSegment(targetUrl, start, end, rawFile);
        if (!dl.ok) {
          sendJson(res, 500, { error: 'Could not download clip segment from link.' });
          return;
        }

        const { w, h } = ratioDimensions(ratio, '720p');
        const clipLen = Math.max(2, Math.min(180, end - start));
        const vf = buildFilterGraph(w, h, crop);

        const enc = await encodeUniversalMp4({
          inputFile: rawFile,
          outFile,
          trimStart: !dl.preTrimmed ? start : null,
          trimDuration: clipLen,
          vf,
          crf: '23',
          preset: 'fast',
          timeoutMs: 180_000,
        });

        cleanupFile(rawFile);

        if (!enc.ok) {
          cleanupFile(outFile);
          sendJson(res, 500, { error: 'FFmpeg clip encoding failed.' });
          return;
        }

        serveMp4WithRanges(req, res, outFile, false, 'clip.mp4');
      } catch (err) {
        cleanupFile(rawFile);
        cleanupFile(outFile);
        throw err;
      }
      return;
    }

    // 3) RENDER: final H.264/AAC MP4 with BURNED-IN synced ASS captions + audible AAC audio
    if (reqUrl.pathname === '/render' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const targetUrl = String(body.url || '').trim();
      const start = Number(body.start || 0);
      const end = Number(body.end || start + 25);
      const ratio = String(body.ratio || '9:16');
      const crop = String(body.crop || 'cover');
      const quality = body.quality === '1080p' ? '1080p' : '720p';
      const wantsJson =
        reqUrl.searchParams.get('format') === 'json' ||
        String(req.headers.accept || '').includes('application/json');

      if (!targetUrl) {
        sendJson(res, 400, { error: 'Missing url.' });
        return;
      }

      const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const rawFile = path.join(TMP_DIR, `rraw-${stamp}.mp4`);
      const assFile = path.join(TMP_DIR, `sub-${stamp}.ass`);
      const outFilename = `final_clip_${stamp}.mp4`;
      const outFile = path.join(PROCESSED_DIR, outFilename);

      try {
        const dl = await downloadClipSegment(targetUrl, start, end, rawFile);
        if (!dl.ok) {
          sendJson(res, 500, {
            error: 'Could not download source clip from link. Try uploading the MP4 file directly.',
          });
          return;
        }

        const { w, h } = ratioDimensions(ratio, quality);
        const clipLen = Math.max(2, Math.min(180, end - start));
        let vf = buildFilterGraph(w, h, crop);

        // If user clicked Render before generating captions, auto-fetch REAL captions right here!
        let renderWords = Array.isArray(body.words) ? body.words : [];
        if (body.burnCaptions !== false && renderWords.length === 0) {
          const ytId = extractYouTubeId(targetUrl);
          if (ytId) {
            const fast = await fetchYouTubeFast(ytId);
            if (fast?.words?.length) renderWords = fast.words;
          }
          if (renderWords.length === 0 && process.env.GROQ_API_KEY) {
            const wArr = await transcribeViaGroqAudio(targetUrl, process.env.GROQ_API_KEY, end);
            if (wArr.length > 0) renderWords = wArr;
          }
        }

        if (body.burnCaptions !== false && renderWords.length > 0) {
          const assContent = buildAssFile({
            words: renderWords,
            clipStart: start,
            clipEnd: end,
            w,
            h,
            fontSize: body.fontSize,
            positionY: body.positionY,
            primaryColor: body.primaryColor,
            activeColor: body.activeColor,
            uppercase: body.uppercase !== false,
            wordsPerLine: body.wordsPerLine,
            hookText: body.hookText,
            showHook: body.showHook !== false,
          });
          fs.writeFileSync(assFile, assContent, 'utf8');
          const escAss = assFile.replace(/\\/g, '/').replace(/:/g, '\\:');
          vf = `${vf},ass='${escAss}'`;
        }

        const enc = await encodeUniversalMp4({
          inputFile: rawFile,
          outFile,
          trimStart: !dl.preTrimmed ? start : null,
          trimDuration: clipLen,
          vf,
          crf: quality === '1080p' ? '22' : '23',
          preset: 'fast',
          timeoutMs: 240_000,
        });

        cleanupFile(rawFile);
        cleanupFile(assFile);

        if (!enc.ok) {
          cleanupFile(outFile);
          sendJson(res, 500, { error: 'FFmpeg caption burn-in failed: ' + enc.stderr.slice(-240) });
          return;
        }

        const stat = fs.statSync(outFile);
        if (wantsJson) {
          sendJson(res, 200, {
            ok: true,
            filename: outFilename,
            playUrl: `/api/stream/${outFilename}`,
            downloadUrl: `/api/download/${outFilename}`,
            size: stat.size,
            hasAudio: enc.hasAudio,
            duration: enc.duration || clipLen,
          });
          return;
        }

        res.setHeader('X-Filename', outFilename);
        res.setHeader('X-Download-Url', `/api/download/${outFilename}`);
        res.setHeader('X-Play-Url', `/api/stream/${outFilename}`);
        serveMp4WithRanges(req, res, outFile, true, 'clip.mp4');
      } catch (err) {
        cleanupFile(rawFile);
        cleanupFile(assFile);
        cleanupFile(outFile);
        throw err;
      }
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    sendJson(res, 500, { error: err instanceof Error ? err.message : 'Internal server error' });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`NexCut.io Link Engine listening on http://0.0.0.0:${PORT}`);
  void probeToolsOnStartup();
});
