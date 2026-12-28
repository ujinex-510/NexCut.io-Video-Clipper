import { CaptionWord, ReelClip } from '../types';
import { EMOJI_MAP } from '../data/presets';

export interface CuratedClipDraft {
  start: number;
  end: number;
  title: string;
  hookText: string;
  viralScore: number;
  hookScore: number;
  pacingScore: number;
  reason: string;
  description: string;
  hashtags: string[];
}

/**
 * OpusClip-style AI Viral Moment Curator using Groq Llama 3.3 70B.
 * Reads the real timestamped transcript and picks self-contained, high-retention
 * moments cutting cleanly on sentence boundaries!
 */
export async function curateViralClipsWithAI(
  words: CaptionWord[],
  videoTitle: string,
  duration: number,
  apiKey: string,
  provider: 'groq' | 'openai' = 'groq',
  maxClips = 5
): Promise<ReelClip[]> {
  if (!apiKey.trim() || words.length < 15) {
    return [];
  }

  // Compress word list into timestamped lines ([12.4s] text...) to stay tiny & cheap in tokens
  const lines: string[] = [];
  let chunk: CaptionWord[] = [];
  for (const w of words) {
    chunk.push(w);
    if (chunk.length >= 14 || /[.!?]$/.test(w.text)) {
      lines.push(`[${chunk[0].start.toFixed(1)}s-${chunk[chunk.length - 1].end.toFixed(1)}s] ${chunk.map((c) => c.text).join(' ')}`);
      chunk = [];
    }
  }
  if (chunk.length > 0) {
    lines.push(`[${chunk[0].start.toFixed(1)}s-${chunk[chunk.length - 1].end.toFixed(1)}s] ${chunk.map((c) => c.text).join(' ')}`);
  }

  const transcript = lines.join('\n').slice(0, 12000);
  const endpoint =
    provider === 'groq'
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : 'https://api.openai.com/v1/chat/completions';
  const model = provider === 'groq' ? 'llama-3.3-70b-versatile' : 'gpt-4o-mini';

  const systemPrompt = `You are an expert viral short-form video editor like OpusClip.
Analyze the timestamped transcript and pick up to ${maxClips} complete, standalone viral reel/short moments (15 to 60 seconds each, within 0..${Math.floor(duration)}s).
Pick strong opening hooks, surprising insights, emotional stories, or clear actionable lessons. Never cut mid-sentence.
Respond with ONLY a valid JSON object:
{
  "clips": [
    {
      "start": number,
      "end": number,
      "title": "short catchy title (max 5 words)",
      "hookText": "UPPERCASE SCROLL-STOPPING HOOK (max 7 words)",
      "viralScore": 75..99,
      "hookScore": 75..99,
      "pacingScore": 75..99,
      "reason": "1 sentence explaining why this will go viral",
      "description": "engaging post caption (1-2 sentences)",
      "hashtags": ["#reels", "#shorts", "#tag3", "#tag4", "#nexcutio"]
    }
  ]
}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey.trim()}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `Video title: ${videoTitle}\n\nTranscript:\n${transcript}` },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`AI Curator error (${res.status})`);
  }

  const json = await res.json();
  const content = json?.choices?.[0]?.message?.content;
  if (!content) return [];

  const parsed = JSON.parse(content) as { clips?: CuratedClipDraft[] };
  const rawClips = Array.isArray(parsed.clips) ? parsed.clips : [];

  return rawClips
    .map((c, idx): ReelClip | null => {
      const start = Math.max(0, Number(c.start) || 0);
      const end = Math.min(duration, Math.max(start + 8, Number(c.end) || start + 25));
      if (end - start < 6) return null;
      const segWords = words
        .filter((w) => w.end > start && w.start < end)
        .map((w) => {
          const clean = w.text.toLowerCase().replace(/[^a-z0-9]/g, '');
          const emoji = w.emoji || EMOJI_MAP[clean];
          return { ...w, emoji, highlighted: w.highlighted || Boolean(emoji) };
        });
      return {
        id: `ai-clip-${Date.now()}-${idx}`,
        title: String(c.title || `AI Viral Cut #${idx + 1}`).slice(0, 42),
        hookText: String(c.hookText || 'WATCH UNTIL THE END').toUpperCase().slice(0, 48),
        start: Number(start.toFixed(1)),
        end: Number(end.toFixed(1)),
        viralScore: Math.min(99, Math.max(70, Math.round(Number(c.viralScore) || 88))),
        hookScore: Math.min(99, Math.max(70, Math.round(Number(c.hookScore) || 86))),
        pacingScore: Math.min(99, Math.max(70, Math.round(Number(c.pacingScore) || 85))),
        tags: ['AI Pick', 'Synced Captions'],
        reason: String(c.reason || 'Complete high-retention moment selected by AI Curator.'),
        words: segWords,
        originalWords: segWords,
        selectedForExport: idx < 3,
        description: String(c.description || `${videoTitle} — AI highlight cut with NexCut.io.`),
        hashtags: Array.isArray(c.hashtags) && c.hashtags.length > 0
          ? c.hashtags.slice(0, 6)
          : ['#reels', '#shorts', '#viral', '#nexcutio'],
      };
    })
    .filter((c): c is ReelClip => Boolean(c));
}
