import { CaptionSettings, ReelClip, VisualSettings } from '../types';
import { APP_CONFIG } from '../config';

const SERVER_URL_KEY = 'nexcut-link-engine-url-v1';

export function getSavedServerUrl(): string {
  try {
    const saved = localStorage.getItem(SERVER_URL_KEY);
    if (saved && saved.trim()) {
      const clean = saved.trim().replace(/\/+$/, '');
      // Auto-upgrade legacy dead defaults to the configured backend URL
      const isRemotePage =
        typeof window !== 'undefined' && window.location.protocol === 'https:';
      if (
        (isRemotePage && clean.startsWith('http://localhost')) ||
        clean === 'https://grand-usr-covering-burner.trycloudflare.com'
      ) {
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

export interface ProcessedClipResponse {
  ok: boolean;
  filename: string;
  playUrl: string;
  downloadUrl: string;
  size: number;
  hasAudio: boolean;
  duration: number;
}

function resolveServerUrl(base: string, maybeRelative: string): string {
  if (/^https?:\/\//i.test(maybeRelative)) return maybeRelative;
  return `${base.replace(/\/+$/, '')}${maybeRelative.startsWith('/') ? '' : '/'}${maybeRelative}`;
}

export async function processVideoLinkOnServer(
  serverUrl: string,
  payload: {
    url: string;
    start?: number;
    end?: number;
    ratio?: string;
    crop?: string;
    quality?: '720p' | '1080p';
    burnCaptions?: boolean;
    words?: ReelClip['words'];
    fontSize?: number;
    positionY?: number;
    primaryColor?: string;
    activeColor?: string;
    uppercase?: boolean;
    wordsPerLine?: number;
    hookText?: string;
    showHook?: boolean;
  },
  timeoutMs = 240_000,
  externalSignal?: AbortSignal
): Promise<ProcessedClipResponse> {
  const base = serverUrl.replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });
  try {
    const res = await fetch(`${base}/api/process`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error || `Server processing failed (${res.status})`);
    }
    const data = (await res.json()) as ProcessedClipResponse;
    return {
      ...data,
      playUrl: resolveServerUrl(base, data.playUrl),
      downloadUrl: resolveServerUrl(base, data.downloadUrl),
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        externalSignal?.aborted
          ? 'Processing cancelled.'
          : 'Processing timed out. Try a shorter clip or upload the MP4 file directly.'
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function uploadAndProcessFileOnServer(
  serverUrl: string,
  file: File,
  options: {
    start?: number;
    end?: number;
    ratio?: string;
    crop?: string;
    quality?: '720p' | '1080p';
  } = {},
  timeoutMs = 240_000,
  externalSignal?: AbortSignal
): Promise<ProcessedClipResponse> {
  const base = serverUrl.replace(/\/+$/, '');
  const qs = new URLSearchParams();
  if (Number.isFinite(options.start) && Number.isFinite(options.end) && Number(options.end) > Number(options.start) + 0.5) {
    qs.set('start', String(options.start));
    qs.set('end', String(options.end));
  }
  if (options.ratio) qs.set('ratio', options.ratio);
  if (options.crop) qs.set('crop', options.crop);
  if (options.quality) qs.set('quality', options.quality);

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const endpoint = `${base}/api/upload${qs.toString() ? `?${qs.toString()}` : ''}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': file.type || 'video/mp4',
        'X-Filename': encodeURIComponent(file.name || 'upload.mp4'),
      },
      body: file,
      signal: controller.signal,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error || `Upload processing failed (${res.status})`);
    }
    const data = (await res.json()) as ProcessedClipResponse;
    return {
      ...data,
      playUrl: resolveServerUrl(base, data.playUrl),
      downloadUrl: resolveServerUrl(base, data.downloadUrl),
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        externalSignal?.aborted
          ? 'Upload cancelled.'
          : 'Upload processing timed out. Try a smaller MP4 clip.'
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function renderFinalMp4OnServer(
  serverUrl: string,
  videoUrl: string,
  clip: ReelClip,
  captions: CaptionSettings,
  visual: VisualSettings,
  quality: '720p' | '1080p',
  timeoutMs = 240_000,
  externalSignal?: AbortSignal
): Promise<ProcessedClipResponse> {
  const base = serverUrl.replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const res = await fetch(`${base}/render?format=json`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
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
    const data = (await res.json()) as ProcessedClipResponse;
    return {
      ...data,
      playUrl: resolveServerUrl(base, data.playUrl),
      downloadUrl: resolveServerUrl(base, data.downloadUrl),
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        externalSignal?.aborted
          ? 'Render stopped by user.'
          : 'Render timed out. Make sure your backend server is running and connected.'
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}
