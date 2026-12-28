import { CaptionSettings, ReelClip, VisualSettings } from '../types';
import { APP_CONFIG } from '../config';

const SERVER_URL_KEY = 'nexcut-link-engine-url-v1';

export function getSavedServerUrl(): string {
  try {
    const saved = localStorage.getItem(SERVER_URL_KEY);
    if (saved && saved.trim()) {
      const clean = saved.trim().replace(/\/+$/, '');
      // Auto-upgrade legacy localhost default on HTTPS deployments to the live cloud engine
      const isRemotePage =
        typeof window !== 'undefined' && window.location.protocol === 'https:';
      if (isRemotePage && clean.startsWith('http://localhost')) {
        return APP_CONFIG.companionServerUrl.replace(/\/+$/, '');
      }
      return clean;
    }
  } catch {
    // ignore storage errors
  }
  return APP_CONFIG.companionServerUrl.replace(/\/+$/, '');
}

export function saveServerUrl(url: string) {
  const clean = url.trim().replace(/\/+$/, '');
  if (!clean) {
    localStorage.removeItem(SERVER_URL_KEY);
  } else {
    localStorage.setItem(SERVER_URL_KEY, clean);
  }
}

export interface ServerHealth {
  ok: boolean;
  ytdlp?: boolean;
  ffmpeg?: boolean;
  serverWhisper?: boolean;
  url: string;
}

export async function checkServerHealth(customUrl?: string, timeoutMs = 1200): Promise<ServerHealth | null> {
  const base = (customUrl || getSavedServerUrl()).replace(/\/+$/, '');
  if (!base) return null;
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(`${base}/health`, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    return {
      ok: Boolean(data.ok),
      ytdlp: Boolean(data.ytdlp),
      ffmpeg: Boolean(data.ffmpeg),
      serverWhisper: Boolean(data.serverWhisper),
      url: base,
    };
  } catch {
    return null;
  }
}

export interface AnalyzeLinkResponse {
  title: string;
  author?: string;
  duration: number;
  width: number;
  height: number;
  thumbnailUrl?: string;
  captionSource: 'youtube-subs' | 'groq-whisper' | 'none';
  wordCount: number;
  clips: ReelClip[];
}

export async function analyzeLinkWithServer(
  serverUrl: string,
  videoUrl: string,
  clipDuration = 25,
  groqApiKey?: string,
  timeoutMs = 45_000
): Promise<AnalyzeLinkResponse> {
  const base = serverUrl.replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${base}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: videoUrl, clipDuration, groqApiKey }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error || `Server analysis failed (${res.status})`);
    }
    return (await res.json()) as AnalyzeLinkResponse;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Link analysis timed out (server waking up). Please try again in a moment.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export function buildServerClipStreamUrl(
  serverUrl: string,
  videoUrl: string,
  clip: ReelClip,
  visual: VisualSettings
): string {
  const base = serverUrl.replace(/\/+$/, '');
  const qs = new URLSearchParams({
    url: videoUrl,
    start: String(clip.start),
    end: String(clip.end),
    ratio: visual.aspectRatio,
    crop: visual.cropMode === 'blur-fill' ? 'blur-fill' : 'cover',
  });
  return `${base}/clip?${qs.toString()}`;
}

export async function renderFinalMp4OnServer(
  serverUrl: string,
  videoUrl: string,
  clip: ReelClip,
  captions: CaptionSettings,
  visual: VisualSettings,
  quality: '720p' | '1080p',
  timeoutMs = 120_000,
  externalSignal?: AbortSignal
): Promise<Blob> {
  const base = serverUrl.replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const res = await fetch(`${base}/render`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        url: videoUrl,
        start: clip.start,
        end: clip.end,
        ratio: visual.aspectRatio,
        crop: visual.cropMode === 'blur-fill' ? 'blur-fill' : 'cover',
        quality,
        burnCaptions: captions.enabled,
        words: clip.words,
        fontSize: captions.fontSize,
        positionY: captions.positionY,
        primaryColor: captions.primaryColor,
        activeColor: captions.activeColor,
        uppercase: captions.uppercase,
        wordsPerLine: captions.wordsPerLine,
        hookText: clip.hookText,
        showHook: visual.showHookBanner,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error || `Server render failed (${res.status})`);
    }
    return await res.blob();
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        externalSignal?.aborted
          ? 'Render stopped by user.'
          : 'Render timed out. Make sure your Home IP Link Engine is connected (Link Live dot).'
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}
