import { CaptionWord, ReelClip } from '../types';
import { EMOJI_MAP } from '../data/presets';

export interface CaptionChunk {
  words: CaptionWord[];
  start: number;
  end: number;
}

export function groupWordsIntoChunks(words: CaptionWord[], wordsPerLine: number): CaptionChunk[] {
  const size = Math.max(1, Math.min(8, Math.round(wordsPerLine)));
  const chunks: CaptionChunk[] = [];
  for (let i = 0; i < words.length; i += size) {
    const slice = words.slice(i, i + size);
    if (slice.length === 0) continue;
    chunks.push({
      words: slice,
      start: slice[0].start,
      end: slice[slice.length - 1].end,
    });
  }
  return chunks;
}

export function applyAutoEmoji(words: CaptionWord[]): CaptionWord[] {
  return words.map((w) => {
    const clean = w.text.toLowerCase().replace(/[^a-z0-9]/g, '');
    const emoji = EMOJI_MAP[clean];
    return emoji ? { ...w, emoji, highlighted: true } : w;
  });
}

function pad(n: number, width = 2): string {
  return String(Math.floor(n)).padStart(width, '0');
}

function toSrtTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(Math.min(999, ms), 3)}`;
}

function toVttTime(seconds: number): string {
  return toSrtTime(seconds).replace(',', '.');
}

export function exportClipToSrt(clip: ReelClip, wordsPerLine = 4): string {
  const chunks = groupWordsIntoChunks(clip.words, wordsPerLine);
  return chunks
    .map((chunk, i) => {
      const start = Math.max(0, chunk.start - clip.start);
      const end = Math.max(start + 0.2, chunk.end - clip.start);
      const line = chunk.words.map((w) => w.text).join(' ');
      return `${i + 1}\n${toSrtTime(start)} --> ${toSrtTime(end)}\n${line}\n`;
    })
    .join('\n');
}

export function exportClipToVtt(clip: ReelClip, wordsPerLine = 4): string {
  const chunks = groupWordsIntoChunks(clip.words, wordsPerLine);
  const body = chunks
    .map((chunk) => {
      const start = Math.max(0, chunk.start - clip.start);
      const end = Math.max(start + 0.2, chunk.end - clip.start);
      const line = chunk.words.map((w) => w.text).join(' ');
      return `${toVttTime(start)} --> ${toVttTime(end)}\n${line}\n`;
    })
    .join('\n');
  return `WEBVTT\n\n${body}`;
}

export function triggerTextDownload(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Re-times a raw edited plain text transcript smoothly across a clip's [start, end] range.
 */
export function retimingWordsFromText(text: string, clipStart: number, clipEnd: number): CaptionWord[] {
  const tokens = text
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return [];
  const dur = Math.max(1, clipEnd - clipStart);
  const step = dur / tokens.length;
  return tokens.map((tok, i) => {
    const clean = tok.toLowerCase().replace(/[^a-z0-9]/g, '');
    const emoji = EMOJI_MAP[clean];
    return {
      id: `rt-${Date.now()}-${i}`,
      text: tok,
      start: Number((clipStart + i * step).toFixed(2)),
      end: Number((clipStart + (i + 1) * step).toFixed(2)),
      emoji,
      highlighted: Boolean(emoji),
    };
  });
}

/**
 * Parses an uploaded .srt or .vtt file into CaptionWords positioned inside the active clip.
 */
export function parseSubtitleFile(raw: string, clipStartOffset = 0): CaptionWord[] {
  const lines = raw.replace(/\r/g, '').split('\n');
  const words: CaptionWord[] = [];
  const timeRegex = /(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/;

  const toSec = (h: string, m: string, s: string, ms: string) =>
    Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms) / 1000;

  let i = 0;
  let counter = 0;
  while (i < lines.length) {
    const match = lines[i].match(timeRegex);
    if (match) {
      const start = toSec(match[1], match[2], match[3], match[4]) + clipStartOffset;
      const end = toSec(match[5], match[6], match[7], match[8]) + clipStartOffset;
      i++;
      const textLines: string[] = [];
      while (i < lines.length && lines[i].trim() !== '') {
        textLines.push(lines[i].replace(/<[^>]+>/g, '').trim());
        i++;
      }
      const tokens = textLines.join(' ').split(/\s+/).filter(Boolean);
      if (tokens.length > 0) {
        const step = Math.max(0.12, (end - start) / tokens.length);
        tokens.forEach((tok, idx) => {
          const clean = tok.toLowerCase().replace(/[^a-z0-9]/g, '');
          const emoji = EMOJI_MAP[clean];
          words.push({
            id: `imp-${counter++}`,
            text: tok,
            start: Number((start + idx * step).toFixed(2)),
            end: Number((start + (idx + 1) * step).toFixed(2)),
            emoji,
            highlighted: Boolean(emoji),
          });
        });
      }
    }
    i++;
  }
  return words;
}
