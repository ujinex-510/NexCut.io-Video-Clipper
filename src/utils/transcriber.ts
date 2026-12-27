import { CaptionWord, ReelClip, VideoSource } from '../types';
import { EMOJI_MAP } from '../data/presets';

export type TranscribeProvider = 'groq' | 'openai';

export interface CaptionLanguage {
  code: string;
  label: string;
  native: string;
  flag: string;
}

export const SUPPORTED_LANGUAGES: CaptionLanguage[] = [
  { code: 'auto', label: 'Auto Detect', native: 'Auto', flag: '🌐' },
  { code: 'en', label: 'English', native: 'English', flag: '🇺🇸' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', flag: '🇮🇳' },
  { code: 'hinglish', label: 'Hinglish', native: 'Roman Hindi', flag: '🔥' },
  { code: 'es', label: 'Spanish', native: 'Español', flag: '🇪🇸' },
  { code: 'fr', label: 'French', native: 'Français', flag: '🇫🇷' },
  { code: 'de', label: 'German', native: 'Deutsch', flag: '🇩🇪' },
  { code: 'pt', label: 'Portuguese', native: 'Português', flag: '🇧🇷' },
  { code: 'ja', label: 'Japanese', native: '日本語', flag: '🇯🇵' },
  { code: 'ko', label: 'Korean', native: '한국어', flag: '🇰🇷' },
  { code: 'ar', label: 'Arabic', native: 'العربية', flag: '🇸🇦' },
  { code: 'ru', label: 'Russian', native: 'Русский', flag: '🇷🇺' },
  { code: 'it', label: 'Italian', native: 'Italiano', flag: '🇮🇹' },
];

export const TARGET_LANGUAGES = SUPPORTED_LANGUAGES.filter((l) => l.code !== 'auto');

/**
 * Aligns words proportionally onto active speech energy peaks from the real audio waveform,
 * skipping quiet pauses so captions sync much tighter than flat even spacing.
 */
export function alignWordsToWaveform(
  words: CaptionWord[],
  waveform: number[],
  totalDuration: number,
  clipStart: number,
  clipEnd: number
): CaptionWord[] {
  if (words.length === 0) return words;
  const dur = Math.max(1, clipEnd - clipStart);
  const safeTotal = Math.max(1, totalDuration);

  const i0 = Math.max(0, Math.floor((clipStart / safeTotal) * waveform.length));
  const i1 = Math.min(waveform.length, Math.max(i0 + 1, Math.ceil((clipEnd / safeTotal) * waveform.length)));
  const slice = waveform.slice(i0, i1);
  if (slice.length < 2) return words;

  // Compute cumulative speech energy weights (suppress quiet noise floor)
  const threshold = 0.22;
  const weights = slice.map((v) => (v > threshold ? Math.pow(v, 1.35) : 0.08));
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
  const cum: number[] = [];
  let running = 0;
  for (const w of weights) {
    running += w;
    cum.push(running / totalWeight);
  }

  const timeForWeight = (frac: number) => {
    const idx = cum.findIndex((c) => c >= frac);
    const pos = idx === -1 ? slice.length - 1 : idx;
    return clipStart + (pos / Math.max(1, slice.length - 1)) * dur;
  };

  // Weight each word slightly by character length so longer words linger naturally
  const wordWeights = words.map((w) => Math.max(2, w.text.replace(/[^a-zA-Z0-9\u0900-\u097F]/g, '').length));
  const totalWordW = wordWeights.reduce((a, b) => a + b, 0) || 1;
  let acc = 0;

  return words.map((w, i) => {
    const f0 = acc / totalWordW;
    acc += wordWeights[i];
    const f1 = acc / totalWordW;
    const start = Number(timeForWeight(f0).toFixed(2));
    const end = Number(Math.max(start + 0.14, timeForWeight(f1)).toFixed(2));
    return { ...w, start, end };
  });
}

/**
 * Encodes a [start, end] slice of an uploaded local video into a compact 16kHz mono WAV Blob
 * for blazing-fast, millisecond-accurate Whisper transcription.
 */
async function extractClipWavBlob(source: VideoSource, start: number, end: number): Promise<Blob> {
  if (!source.sourceFile) {
    throw new Error('Whisper audio extraction requires a local uploaded video file (MP4, WebM, MOV).');
  }
  const arrayBuffer = await source.sourceFile.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const decodeCtx = new AudioCtx();
  let decoded: AudioBuffer;
  try {
    decoded = await decodeCtx.decodeAudioData(arrayBuffer);
  } finally {
    await decodeCtx.close().catch(() => undefined);
  }

  const clipStart = Math.max(0, Math.min(decoded.duration - 0.5, start));
  const clipEnd = Math.min(decoded.duration, Math.max(clipStart + 0.5, end));
  const clipDur = clipEnd - clipStart;
  const targetRate = 16000;
  const frameCount = Math.max(1, Math.floor(clipDur * targetRate));

  const offline = new OfflineAudioContext(1, frameCount, targetRate);
  const bufSrc = offline.createBufferSource();
  bufSrc.buffer = decoded;
  bufSrc.connect(offline.destination);
  bufSrc.start(0, clipStart, clipDur);
  const rendered = await offline.startRendering();
  const pcm = rendered.getChannelData(0);

  return encodeWav16Bit(pcm, targetRate);
}

function encodeWav16Bit(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Transcribes a real clip's spoken audio via Groq Whisper (free tier, super fast) or OpenAI Whisper,
 * returning millisecond-accurate word-level timestamps synced directly to clip.start!
 */
export async function transcribeClipWithWhisper(
  source: VideoSource,
  clip: ReelClip,
  provider: TranscribeProvider,
  apiKey: string,
  languageCode: string
): Promise<{ words: CaptionWord[]; detectedLang: string }> {
  const key = apiKey.trim();
  if (!key) {
    throw new Error(`Enter your ${provider === 'groq' ? 'Groq (free tier)' : 'OpenAI'} API key first.`);
  }

  const wav = await extractClipWavBlob(source, clip.start, clip.end);
  const endpoint =
    provider === 'groq'
      ? 'https://api.groq.com/openai/v1/audio/transcriptions'
      : 'https://api.openai.com/v1/audio/transcriptions';
  const model = provider === 'groq' ? 'whisper-large-v3-turbo' : 'whisper-1';

  const form = new FormData();
  form.append('file', wav, 'clip.wav');
  form.append('model', model);
  form.append('response_format', 'verbose_json');
  form.append('timestamp_granularities[]', 'word');
  if (languageCode && languageCode !== 'auto' && languageCode !== 'hinglish') {
    form.append('language', languageCode);
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}` },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Transcription failed (${res.status}): ${errText.slice(0, 140) || 'Check API key'}`);
  }

  const data = (await res.json()) as {
    language?: string;
    text?: string;
    words?: { word: string; start: number; end: number }[];
    segments?: { text: string; start: number; end: number }[];
  };

  let words: CaptionWord[] = [];
  if (Array.isArray(data.words) && data.words.length > 0) {
    words = data.words.map((w, idx) => {
      const clean = (w.word || '').trim();
      const emoji = EMOJI_MAP[clean.toLowerCase().replace(/[^a-z0-9]/g, '')];
      return {
        id: `wh-${Date.now()}-${idx}`,
        text: clean,
        start: Number((clip.start + w.start).toFixed(2)),
        end: Number((clip.start + Math.max(w.end, w.start + 0.12)).toFixed(2)),
        emoji,
        highlighted: Boolean(emoji),
      };
    });
  } else if (Array.isArray(data.segments) && data.segments.length > 0) {
    let counter = 0;
    for (const seg of data.segments) {
      const toks = (seg.text || '').trim().split(/\s+/).filter(Boolean);
      const step = Math.max(0.12, (seg.end - seg.start) / Math.max(1, toks.length));
      toks.forEach((tok, i) => {
        const emoji = EMOJI_MAP[tok.toLowerCase().replace(/[^a-z0-9]/g, '')];
        words.push({
          id: `ws-${Date.now()}-${counter++}`,
          text: tok,
          start: Number((clip.start + seg.start + i * step).toFixed(2)),
          end: Number((clip.start + seg.start + (i + 1) * step).toFixed(2)),
          emoji,
          highlighted: Boolean(emoji),
        });
      });
    }
  } else if (data.text?.trim()) {
    const toks = data.text.trim().split(/\s+/);
    const step = (clip.end - clip.start) / Math.max(1, toks.length);
    words = toks.map((tok, i) => ({
      id: `wt-${Date.now()}-${i}`,
      text: tok,
      start: Number((clip.start + i * step).toFixed(2)),
      end: Number((clip.start + (i + 1) * step).toFixed(2)),
    }));
  }

  return { words, detectedLang: data.language || languageCode || 'en' };
}

/**
 * Translates caption words into any supported target language while preserving
 * exact synced timestamps! Uses AI (Groq/OpenAI) if an API key is provided,
 * otherwise uses the free MyMemory translation API (zero API key needed!).
 */
export async function translateClipWords(
  words: CaptionWord[],
  targetLang: string,
  sourceLang = 'en',
  provider?: TranscribeProvider,
  apiKey?: string
): Promise<CaptionWord[]> {
  if (words.length === 0) return words;
  const fullText = words.map((w) => w.text).join(' ').trim();
  if (!fullText) return words;

  const langObj = TARGET_LANGUAGES.find((l) => l.code === targetLang);
  const langLabel = langObj ? langObj.label : targetLang;

  let translatedText = '';

  // 1) High-quality creator translation if user entered Groq or OpenAI key
  if (apiKey?.trim() && provider) {
    try {
      const endpoint =
        provider === 'groq'
          ? 'https://api.groq.com/openai/v1/chat/completions'
          : 'https://api.openai.com/v1/chat/completions';
      const model = provider === 'groq' ? 'llama-3.3-70b-versatile' : 'gpt-4o-mini';

      const prompt =
        targetLang === 'hinglish'
          ? `Translate this short reel caption into natural Hinglish (Hindi written in English/Roman letters, punchy social media tone). Return ONLY the translated text, no quotes or commentary:\n\n${fullText}`
          : `Translate this short reel caption naturally into ${langLabel} keeping a punchy social media tone. Return ONLY the translated text, no quotes or commentary:\n\n${fullText}`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey.trim()}`,
        },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: prompt }],
          temperature: 0.25,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        translatedText = json?.choices?.[0]?.message?.content?.trim() || '';
      }
    } catch {
      // Gracefully fall through to free MyMemory translator
    }
  }

  // 2) Free zero-key MyMemory translation fallback
  if (!translatedText) {
    const srcCode = sourceLang === 'auto' || sourceLang === 'hinglish' ? 'en' : sourceLang;
    const tgtCode = targetLang === 'hinglish' ? 'hi' : targetLang;

    // Split text into safe ~400-char chunks for MyMemory free API
    const sentences = fullText.match(/.{1,380}(\s|$)/g) ?? [fullText];
    const parts: string[] = [];
    for (const part of sentences) {
      const apiUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
        part.trim()
      )}&langpair=${encodeURIComponent(srcCode)}|${encodeURIComponent(tgtCode)}`;
      const res = await fetch(apiUrl);
      if (!res.ok) {
        throw new Error('Translation service unavailable. Try again or add a free Groq API key.');
      }
      const data = await res.json();
      const out = data?.responseData?.translatedText;
      if (!out || typeof out !== 'string') {
        throw new Error('Could not translate captions right now.');
      }
      parts.push(out.trim());
    }
    translatedText = parts.join(' ').trim();
  }

  // Re-map translated words across the exact [first.start, last.end] synced time range
  const clipStart = words[0].start;
  const clipEnd = words[words.length - 1].end;
  const totalDur = Math.max(0.5, clipEnd - clipStart);
  const tokens = translatedText.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return words;

  const step = totalDur / tokens.length;
  return tokens.map((tok, i) => {
    const clean = tok.toLowerCase().replace(/[^a-z0-9]/g, '');
    const emoji = EMOJI_MAP[clean];
    return {
      id: `tr-${Date.now()}-${i}`,
      text: tok,
      start: Number((clipStart + i * step).toFixed(2)),
      end: Number((clipStart + (i + 1) * step).toFixed(2)),
      emoji,
      highlighted: Boolean(emoji),
    };
  });
}
