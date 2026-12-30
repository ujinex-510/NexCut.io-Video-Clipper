import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  FileText,
  Film,
  Loader2,
  Share2,
  Sparkles,
  Terminal,
  UploadCloud,
  X,
} from 'lucide-react';
import { CaptionSettings, ExportOptions, ReelClip, VideoSource, VisualSettings } from '../types';
import { getExportDimensions, renderReelFrame } from '../utils/videoRenderer';
import {
  exportClipToSrt,
  exportClipToVtt,
  triggerTextDownload,
} from '../utils/captions';
import { formatTimeShort } from '../utils/audioAnalyzer';
import {
  checkServerHealth,
  getSavedServerUrl,
  renderFinalMp4OnServer,
  uploadAndProcessFileOnServer,
} from '../utils/serverApi';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  source: VideoSource;
  activeClip: ReelClip;
  allClips: ReelClip[];
  captions: CaptionSettings;
  visual: VisualSettings;
  autoStart?: boolean;
  onSwapLocalFile?: (file: File) => void;
}

interface ExportResult {
  clipId: string;
  title: string;
  playUrl: string;
  downloadUrl: string;
  isBackendUrl: boolean;
  blob?: Blob;
  filename: string;
  mime: string;
  sizeMB: string;
  durationSec: number;
  hasAudio: boolean;
}

function pickSupportedMime(): { mime: string; ext: string } {
  // Prefer native MP4 (H.264/AAC) so offline browser exports produce real downloadable .mp4 files
  // directly compatible with Android/iOS galleries and desktop players; fall back to WebM only if unsupported.
  const candidates = [
    { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
    { mime: 'video/mp4;codecs=avc1,mp4a.40.2', ext: 'mp4' },
    { mime: 'video/mp4;codecs=avc1', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mime: 'video/webm;codecs=vp9', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    try {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mime)) {
        return c;
      }
    } catch {
      // Ignore unsupported codec check errors
    }
  }
  return { mime: '', ext: 'webm' };
}

function createSafeRecorder(stream: MediaStream, mime: string, bps: number): {
  recorder: MediaRecorder;
  actualMime: string;
} {
  if (mime) {
    try {
      return {
        recorder: new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bps }),
        actualMime: mime,
      };
    } catch {
      // Fall back to browser default
    }
  }
  const recorder = new MediaRecorder(stream, { videoBitsPerSecond: bps });
  return { recorder, actualMime: recorder.mimeType || 'video/webm' };
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  source,
  activeClip,
  allClips,
  captions,
  visual,
  autoStart = false,
  onSwapLocalFile,
}) => {
  const [options, setOptions] = useState<ExportOptions>({
    resolution: '720p',
    fps: 30,
    includeAudio: true,
    burnCaptions: true,
    includeHook: visual.showHookBanner,
    includeProgress: visual.showProgressBar,
  });
  const [exportScope, setExportScope] = useState<'active' | 'selected'>('active');
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [results, setResults] = useState<ExportResult[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const cancelRef = useRef(false);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const swapFileRef = useRef<HTMLInputElement | null>(null);
  const autoStartedRef = useRef(false);

  useEffect(() => {
    if (!open) {
      autoStartedRef.current = false;
      return;
    }
    cancelRef.current = false;
    setErrorMsg(null);
    setOptions((prev) => ({
      ...prev,
      includeHook: visual.showHookBanner,
      includeProgress: visual.showProgressBar,
    }));
  }, [open, visual.showHookBanner, visual.showProgressBar]);

  // Auto-start direct browser render when launched from a clip's 1-click Render button
  useEffect(() => {
    if (open && autoStart && !isExporting && !autoStartedRef.current) {
      autoStartedRef.current = true;
      setExportScope('active');
      window.setTimeout(() => {
        void handleStartExport([activeClip]);
      }, 120);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, autoStart, activeClip.id]);

  // Cleanup any local blob URLs on unmount (never touches backend /api/download URLs)
  useEffect(() => {
    return () => {
      results.forEach((r) => {
        if (!r.isBackendUrl && r.playUrl.startsWith('blob:')) URL.revokeObjectURL(r.playUrl);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!open) return null;

  const selectedClips =
    exportScope === 'active'
      ? [activeClip]
      : allClips.filter((c) => c.selectedForExport).length > 0
      ? allClips.filter((c) => c.selectedForExport)
      : [activeClip];

  const isYouTubeOrBlocked = Boolean(
    source.remoteUrl && (source.kind === 'youtube' || source.corsRestricted)
  );

  const renderSingleClip = async (
    clip: ReelClip,
    clipIdx: number,
    totalClips: number
  ): Promise<ExportResult> => {
    const targetServer = source.serverPoweredUrl || getSavedServerUrl();
    const isExternalLink = Boolean(
      source.remoteUrl && (source.kind === 'youtube' || source.serverPoweredUrl || source.corsRestricted || /^https?:\/\//i.test(source.remoteUrl))
    );

    // 1) External video links -> ALWAYS run yt-dlp + FFmpeg (H.264/AAC) on backend and return /api/download/:filename!
    if (isExternalLink && source.remoteUrl) {
      setStatusText(`Connecting to backend server for clip ${clipIdx + 1}/${totalClips}…`);
      const health = await checkServerHealth(targetServer, 5000);
      if (!health?.ok) {
        throw new Error(
          `Backend server (${targetServer}) is offline. Connect your active server URL or upload a local MP4 file below to run FFmpeg encoding.`
        );
      }
      const startedMs = performance.now();
      const abortCtrl = new AbortController();
      const tick = window.setInterval(() => {
        if (cancelRef.current) {
          abortCtrl.abort();
          return;
        }
        const elapsed = Math.floor((performance.now() - startedMs) / 1000);
        const frac = Math.min(0.92, 0.2 + (1 - Math.exp(-elapsed / 14)) * 0.72);
        setProgress(Math.round(((clipIdx + frac) / totalClips) * 100));
        setStatusText(
          elapsed < 6
            ? `Fetching video & audio with yt-dlp ${clipIdx + 1}/${totalClips}… (${elapsed}s)`
            : `Re-encoding H.264 + AAC MP4 with FFmpeg ${clipIdx + 1}/${totalClips}… (${elapsed}s)`
        );
      }, 500);

      setStatusText(`Processing clip ${clipIdx + 1}/${totalClips}: ${clip.title}…`);
      setProgress(Math.round(((clipIdx + 0.2) / totalClips) * 100));
      let rendered;
      try {
        rendered = await renderFinalMp4OnServer(
          health.url,
          source.remoteUrl,
          clip,
          { ...captions, enabled: options.burnCaptions && captions.enabled },
          {
            ...visual,
            showHookBanner: options.includeHook,
            showProgressBar: options.includeProgress,
          },
          options.resolution,
          240_000,
          abortCtrl.signal
        );
      } finally {
        window.clearInterval(tick);
      }
      setProgress(Math.round(((clipIdx + 1) / totalClips) * 100));
      return {
        clipId: clip.id,
        title: clip.title,
        playUrl: rendered.playUrl,
        downloadUrl: rendered.downloadUrl,
        isBackendUrl: true,
        filename: rendered.filename,
        mime: 'video/mp4',
        sizeMB: (rendered.size / (1024 * 1024)).toFixed(2),
        durationSec: Math.max(2, rendered.duration || clip.end - clip.start),
        hasAudio: rendered.hasAudio,
      };
    }

    // 2) Already-processed backend MP4 demo/file -> return direct download link instantly!
    if (source.backendDownloadUrl && source.objectUrl && !source.sourceFile) {
      setProgress(Math.round(((clipIdx + 1) / totalClips) * 100));
      return {
        clipId: clip.id,
        title: clip.title,
        playUrl: source.objectUrl,
        downloadUrl: source.backendDownloadUrl,
        isBackendUrl: true,
        filename: source.processedFilename || 'clip.mp4',
        mime: 'video/mp4',
        sizeMB: 'Ready',
        durationSec: Math.max(2, clip.end - clip.start),
        hasAudio: source.hasRealAudio,
      };
    }

    // 3) Local uploaded MP4 file -> prefer the EXACT same backend FFmpeg H.264/AAC pipeline when server is online!
    if (source.sourceFile) {
      const health = await checkServerHealth(targetServer, 3000);
      if (health?.ok) {
        const startedMs = performance.now();
        const abortCtrl = new AbortController();
        const tick = window.setInterval(() => {
          if (cancelRef.current) {
            abortCtrl.abort();
            return;
          }
          const elapsed = Math.floor((performance.now() - startedMs) / 1000);
          const frac = Math.min(0.92, 0.18 + (1 - Math.exp(-elapsed / 10)) * 0.74);
          setProgress(Math.round(((clipIdx + frac) / totalClips) * 100));
          setStatusText(`Encoding uploaded MP4 with FFmpeg (H.264 + AAC)… (${elapsed}s)`);
        }, 500);
        try {
          const uploaded = await uploadAndProcessFileOnServer(
            health.url,
            source.sourceFile,
            {
              start: clip.start,
              end: clip.end,
              ratio: visual.aspectRatio,
              crop: visual.cropMode === 'blur-fill' ? 'blur-fill' : 'cover',
              quality: options.resolution,
            },
            240_000,
            abortCtrl.signal
          );
          setProgress(Math.round(((clipIdx + 1) / totalClips) * 100));
          return {
            clipId: clip.id,
            title: clip.title,
            playUrl: uploaded.playUrl,
            downloadUrl: uploaded.downloadUrl,
            isBackendUrl: true,
            filename: uploaded.filename,
            mime: 'video/mp4',
            sizeMB: (uploaded.size / (1024 * 1024)).toFixed(2),
            durationSec: Math.max(2, uploaded.duration || clip.end - clip.start),
            hasAudio: uploaded.hasAudio,
          };
        } finally {
          window.clearInterval(tick);
        }
      }
    }

    const dims = getExportDimensions(visual.aspectRatio, options.resolution);
    const renderCanvas = document.createElement('canvas');
    renderCanvas.width = dims.width;
    renderCanvas.height = dims.height;
    const ctx = renderCanvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');

    const chosen = pickSupportedMime();
    const canvasStream = renderCanvas.captureStream(options.fps);

    let hiddenVideo: HTMLVideoElement | null = null;
    let audioCtx: AudioContext | null = null;
    let hasAudio = false;

    const cleanupVideo = () => {
      if (hiddenVideo) {
        hiddenVideo.pause();
        hiddenVideo.removeAttribute('src');
        hiddenVideo.load();
        hiddenVideo.remove();
        hiddenVideo = null;
      }
      if (audioCtx) {
        void audioCtx.close().catch(() => undefined);
        audioCtx = null;
      }
    };

    try {
      if ((source.kind === 'file' || source.kind === 'url') && source.objectUrl) {
        hiddenVideo = document.createElement('video');
        hiddenVideo.src = source.objectUrl;
        if (source.kind === 'url') {
          hiddenVideo.crossOrigin = 'anonymous';
        }
        hiddenVideo.muted = false;
        hiddenVideo.volume = 1;
        hiddenVideo.playsInline = true;
        hiddenVideo.preload = 'auto';
        // Mount invisibly in DOM so Chrome/Edge/Android always decode frames & audio smoothly
        hiddenVideo.style.cssText =
          'position:fixed;left:-9999px;top:-9999px;width:16px;height:16px;opacity:0;pointer-events:none;';
        document.body.appendChild(hiddenVideo);

        await new Promise<void>((resolve, reject) => {
          if (!hiddenVideo) return reject();
          const timer = window.setTimeout(() => resolve(), 7000);
          hiddenVideo.onloadeddata = () => {
            window.clearTimeout(timer);
            resolve();
          };
          hiddenVideo.onerror = () => {
            window.clearTimeout(timer);
            reject(new Error('Could not decode source video. Try MP4 (H.264) or WebM.'));
          };
        });

        hiddenVideo.currentTime = clip.start;
        await new Promise<void>((resolve) => {
          if (!hiddenVideo) return resolve();
          const done = () => resolve();
          hiddenVideo.addEventListener('seeked', done, { once: true });
          window.setTimeout(done, 1200);
        });

        if (options.includeAudio) {
          try {
            const AudioCtx =
              window.AudioContext ||
              (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            audioCtx = new AudioCtx();
            if (audioCtx.state === 'suspended') {
              await audioCtx.resume().catch(() => undefined);
            }
            const srcNode = audioCtx.createMediaElementSource(hiddenVideo);
            const dest = audioCtx.createMediaStreamDestination();
            // Route ONLY into MediaStreamDestination so recording captures full audio cleanly & silently
            srcNode.connect(dest);
            const audioTracks = dest.stream.getAudioTracks();
            if (audioTracks.length > 0) {
              audioTracks.forEach((t) => canvasStream.addTrack(t));
              hasAudio = true;
            }
          } catch {
            // Fallback to captureStream() if available
            try {
              const cap = (
                hiddenVideo as unknown as { captureStream?: () => MediaStream }
              ).captureStream?.();
              const audioTracks = cap?.getAudioTracks() ?? [];
              if (audioTracks.length > 0) {
                audioTracks.forEach((t) => canvasStream.addTrack(t));
                hasAudio = true;
              }
            } catch {
              // Proceed video-only if browser restricts audio capture
            }
          }
        }
      }

      const duration = Math.max(2, Math.min(clip.end - clip.start, 180));
      const renderCaptions = { ...captions, enabled: options.burnCaptions && captions.enabled };
      const renderVisual = {
        ...visual,
        showHookBanner: options.includeHook,
        showProgressBar: options.includeProgress,
      };

      // Draw initial frame BEFORE starting MediaRecorder so frame 0 is never black
      renderReelFrame({
        ctx,
        width: dims.width,
        height: dims.height,
        videoEl: hiddenVideo,
        source,
        clip,
        currentTime: clip.start,
        captions: renderCaptions,
        visual: renderVisual,
        isPlaying: true,
        isExport: true,
      });

      const bps = options.resolution === '1080p' ? 5_500_000 : 3_000_000;
      const { recorder, actualMime } = createSafeRecorder(canvasStream, chosen.mime, bps);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise<Blob>((resolve, reject) => {
        recorder.onstop = () => {
          const outMime = actualMime || chosen.mime || 'video/webm';
          resolve(new Blob(chunks, { type: outMime }));
        };
        recorder.onerror = () => reject(new Error('Recording failed inside browser MediaRecorder.'));
      });

      recorder.start(250);
      if (hiddenVideo) {
        await hiddenVideo.play().catch(() => undefined);
      }

      const startedAt = performance.now();
      let lastVideoTime = clip.start;
      await new Promise<void>((resolve) => {
        const step = () => {
          if (cancelRef.current) {
            resolve();
            return;
          }
          const wallElapsed = (performance.now() - startedAt) / 1000;
          let elapsedSec = wallElapsed;
          if (hiddenVideo && hiddenVideo.readyState >= 2) {
            const vidElapsed = Math.max(0, hiddenVideo.currentTime - clip.start);
            if (Math.abs(hiddenVideo.currentTime - lastVideoTime) > 0.005) {
              lastVideoTime = hiddenVideo.currentTime;
              elapsedSec = vidElapsed;
            } else {
              // Keep progress moving even on rare keyframe stalls
              elapsedSec = Math.max(vidElapsed, Math.min(duration, wallElapsed));
            }
          }
          const absTime = clip.start + Math.min(duration, elapsedSec);

          renderReelFrame({
            ctx,
            width: dims.width,
            height: dims.height,
            videoEl: hiddenVideo,
            source,
            clip,
            currentTime: absTime,
            captions: renderCaptions,
            visual: renderVisual,
            isPlaying: true,
            isExport: true,
          });

          // Mirror live progress into visible preview canvas
          const prevCanvas = previewCanvasRef.current;
          if (prevCanvas) {
            if (prevCanvas.width !== dims.width || prevCanvas.height !== dims.height) {
              prevCanvas.width = dims.width;
              prevCanvas.height = dims.height;
            }
            prevCanvas.getContext('2d')?.drawImage(renderCanvas, 0, 0);
          }

          const clipFrac = Math.min(1, elapsedSec / duration);
          const overall = ((clipIdx + clipFrac) / totalClips) * 100;
          setProgress(Math.round(overall));
          setStatusText(
            `Rendering ${clipIdx + 1}/${totalClips}: ${clip.title} · ${formatTimeShort(elapsedSec)} / ${formatTimeShort(duration)}`
          );

          if (elapsedSec >= duration || (hiddenVideo && hiddenVideo.ended)) {
            resolve();
            return;
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });

      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      const blob = await donePromise;
      const outExt = actualMime.includes('mp4') ? 'mp4' : chosen.ext;
      const url = URL.createObjectURL(blob);
      const slug =
        clip.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'nexcut-reel';

      return {
        clipId: clip.id,
        title: clip.title,
        playUrl: url,
        downloadUrl: url,
        isBackendUrl: false,
        blob,
        filename: `${slug}-${visual.aspectRatio.replace(':', 'x')}-${options.resolution}.${outExt}`,
        mime: blob.type || 'video/webm',
        sizeMB: (blob.size / (1024 * 1024)).toFixed(2),
        durationSec: duration,
        hasAudio,
      };
    } finally {
      cleanupVideo();
      canvasStream.getTracks().forEach((t) => t.stop());
    }
  };

  const handleStartExport = async (overrideClips?: ReelClip[]) => {
    const queue = overrideClips && overrideClips.length > 0 ? overrideClips : selectedClips;
    setErrorMsg(null);
    results.forEach((r) => {
      if (!r.isBackendUrl && r.playUrl.startsWith('blob:')) URL.revokeObjectURL(r.playUrl);
    });
    setResults([]);
    setIsExporting(true);
    setProgress(2);
    cancelRef.current = false;

    const produced: ExportResult[] = [];
    try {
      for (let i = 0; i < queue.length; i++) {
        if (cancelRef.current) break;
        const res = await renderSingleClip(queue[i], i, queue.length);
        if (!cancelRef.current) {
          produced.push(res);
          setResults([...produced]);
        }
      }
      setProgress(100);
      setStatusText(
        cancelRef.current
          ? 'Export cancelled.'
          : `Ready! ${produced.length} playable clip${produced.length === 1 ? '' : 's'} rendered in browser.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Browser rendering failed.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadResult = (r: ExportResult) => {
    const a = document.createElement('a');
    a.href = r.downloadUrl;
    a.download = r.isBackendUrl ? 'clip.mp4' : r.filename;
    if (r.isBackendUrl) a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleShareResult = async (r: ExportResult) => {
    try {
      if (r.blob) {
        const file = new File([r.blob], r.filename, { type: r.mime });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: r.title,
            text: `${r.title} — created with NexCut.io`,
          });
          return;
        }
      }
      if (navigator.share) {
        await navigator.share({
          title: r.title,
          url: r.downloadUrl,
        });
        return;
      }
      handleDownloadResult(r);
    } catch {
      // User cancelled share sheet
    }
  };

  const safeSlug = activeClip.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'nexcut-clip';
  const ytdlpCmd = source.remoteUrl
    ? `yt-dlp -f "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]" "${source.remoteUrl}" -o "input.mp4"`
    : `node server/server.mjs`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4"
      onClick={() => {
        if (!isExporting) onClose();
      }}
    >
      <div
        className="nx-glow-card w-full max-w-2xl max-h-[92vh] overflow-y-auto nx-scroll rounded-b-none sm:rounded-3xl p-5 sm:p-6 pb-safe"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-mono uppercase tracking-widest text-pink-300">
                <Film className="h-3.5 w-3.5" /> Direct Browser Render
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-emerald-300">
                <CheckCircle2 className="h-3 w-3" /> Watermark-Free
              </span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-white">
              Render Vertical <span className="nx-gradient-text">Video Clips</span>
            </h2>
            <p className="text-xs text-white/55 mt-0.5">
              Renders straight inside your browser — preview, share, and download with zero server wait.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              cancelRef.current = true;
              onClose();
            }}
            className="rounded-xl p-2 text-white/60 hover:bg-white/10 hover:text-white transition"
            aria-label="Close export modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Fallback local MP4 upload -> runs through the exact same FFmpeg pipeline */}
        {(isYouTubeOrBlocked || errorMsg) && (
          <div className="mt-4 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4 text-xs text-amber-100 space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Upload Local MP4 Fallback
            </div>
            <p className="text-amber-100/80 leading-relaxed">
              If a cloud server IP is blocked by YouTube, upload a local <strong className="text-white">.mp4</strong> file here. It runs through the exact same <strong className="text-white">FFmpeg H.264 + AAC</strong> pipeline so it plays and downloads cleanly on mobile &amp; desktop.
            </p>

            <div className="flex flex-wrap items-center gap-2">
              {onSwapLocalFile && (
                <>
                  <input
                    ref={swapFileRef}
                    type="file"
                    accept="video/mp4"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        onSwapLocalFile(f);
                        onClose();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => swapFileRef.current?.click()}
                    className="rounded-xl bg-white text-black font-bold px-3 py-1.5 text-[11px] inline-flex items-center gap-1.5 hover:bg-cyan-100 transition"
                  >
                    <UploadCloud className="h-3.5 w-3.5" /> Upload MP4 File
                  </button>
                </>
              )}
              <div className="flex-1 min-w-[200px] flex items-center gap-2 rounded-xl bg-black/50 border border-white/10 px-2.5 py-1.5 font-mono text-[10px] text-cyan-200">
                <Terminal className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                <span className="truncate flex-1">{ytdlpCmd}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(ytdlpCmd);
                    setCopiedCmd(true);
                    window.setTimeout(() => setCopiedCmd(false), 1800);
                  }}
                  className="shrink-0 rounded bg-white/10 hover:bg-white/20 px-1.5 py-0.5 text-white inline-flex items-center gap-1"
                >
                  {copiedCmd ? <CheckCircle2 className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Scope & Options */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setExportScope('active')}
            className={`rounded-2xl p-3.5 text-left border transition ${
              exportScope === 'active'
                ? 'border-pink-400/70 bg-pink-500/15'
                : 'border-white/10 bg-white/5 hover:bg-white/10'
            }`}
          >
            <div className="text-xs font-mono uppercase text-white/55">Current Clip</div>
            <div className="mt-0.5 font-bold text-sm text-white truncate">{activeClip.title}</div>
            <div className="text-[11px] text-white/55 mt-0.5">
              {formatTimeShort(activeClip.end - activeClip.start)} · {visual.aspectRatio}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setExportScope('selected')}
            className={`rounded-2xl p-3.5 text-left border transition ${
              exportScope === 'selected'
                ? 'border-cyan-400/70 bg-cyan-500/15'
                : 'border-white/10 bg-white/5 hover:bg-white/10'
            }`}
          >
            <div className="text-xs font-mono uppercase text-white/55">Batch Queue</div>
            <div className="mt-0.5 font-bold text-sm text-white">
              {Math.max(1, allClips.filter((c) => c.selectedForExport).length)} Selected Reels
            </div>
            <div className="text-[11px] text-white/55 mt-0.5">Renders sequentially in browser</div>
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <label className="rounded-xl border border-white/10 bg-white/5 p-2.5 flex flex-col gap-1 cursor-pointer">
            <span className="text-[10px] font-mono uppercase text-white/50">Resolution</span>
            <select
              value={options.resolution}
              onChange={(e) => setOptions((o) => ({ ...o, resolution: e.target.value as '720p' | '1080p' }))}
              className="bg-transparent text-sm font-bold text-white outline-none"
            >
              <option value="720p" className="bg-zinc-900">720p Fast</option>
              <option value="1080p" className="bg-zinc-900">1080p HD</option>
            </select>
          </label>
          <label className="rounded-xl border border-white/10 bg-white/5 p-2.5 flex flex-col gap-1 cursor-pointer">
            <span className="text-[10px] font-mono uppercase text-white/50">Frame Rate</span>
            <select
              value={options.fps}
              onChange={(e) => setOptions((o) => ({ ...o, fps: Number(e.target.value) as 30 | 60 }))}
              className="bg-transparent text-sm font-bold text-white outline-none"
            >
              <option value={30} className="bg-zinc-900">30 fps</option>
              <option value={60} className="bg-zinc-900">60 fps</option>
            </select>
          </label>
          <button
            type="button"
            onClick={() => setOptions((o) => ({ ...o, burnCaptions: !o.burnCaptions }))}
            className={`rounded-xl border p-2.5 text-left transition ${
              options.burnCaptions
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                : 'border-white/10 bg-white/5 text-white/50'
            }`}
          >
            <div className="text-[10px] font-mono uppercase opacity-70">Captions</div>
            <div className="text-sm font-bold">{options.burnCaptions ? 'Burned In' : 'Off'}</div>
          </button>
          <button
            type="button"
            onClick={() => setOptions((o) => ({ ...o, includeAudio: !o.includeAudio }))}
            className={`rounded-xl border p-2.5 text-left transition ${
              options.includeAudio
                ? 'border-purple-400/50 bg-purple-500/15 text-purple-200'
                : 'border-white/10 bg-white/5 text-white/50'
            }`}
          >
            <div className="text-[10px] font-mono uppercase opacity-70">Audio Track</div>
            <div className="text-sm font-bold">{options.includeAudio ? 'Included' : 'Muted'}</div>
          </button>
        </div>

        {/* Live Render Preview Canvas when exporting */}
        <div className={`mt-4 flex flex-col items-center ${isExporting ? 'block' : 'hidden'}`}>
          <canvas
            ref={previewCanvasRef}
            className="max-h-60 rounded-2xl border border-white/15 shadow-xl bg-black"
          />
          <div className="mt-3 w-full">
            <div className="flex items-center justify-between text-xs text-white/75 mb-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-pink-400" />
                {statusText}
              </span>
              <span className="font-mono font-bold text-cyan-300">{progress}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${progress}%`,
                  background: 'linear-gradient(90deg, var(--nx-c1), var(--nx-c2), var(--nx-c3))',
                }}
              />
            </div>
            <p className="mt-2 text-[11px] text-white/45 text-center">
              Encoding live in your browser (silent during capture so audio stays crystal-clear inside the exported file). Keep this tab open.
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/15 p-3 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* Playable Rendered Video Clip Cards */}
        {results.length > 0 && (
          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-mono uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4" /> Rendered Clips Ready ({results.length})
              </div>
              {results.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    results.forEach((item, idx) =>
                      window.setTimeout(() => handleDownloadResult(item), idx * 250)
                    )
                  }
                  className="rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/30 transition"
                >
                  Download All ({results.length})
                </button>
              )}
            </div>

            {results.map((r) => (
              <div
                key={r.clipId}
                className="rounded-2xl border border-emerald-400/30 bg-emerald-500/[0.07] p-3 space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row gap-3 items-center">
                  <video
                    src={r.playUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full sm:w-28 max-h-48 rounded-xl bg-black border border-white/15 object-contain shrink-0"
                  />
                  <div className="flex-1 min-w-0 w-full space-y-2">
                    <div>
                      <div className="font-bold text-sm text-white truncate">{r.title}</div>
                      <div className="text-[11px] font-mono text-white/60 truncate">
                        {r.filename} · {r.sizeMB} {r.sizeMB === 'Ready' ? '' : 'MB '}· {formatTimeShort(r.durationSec)}{' '}
                        {r.hasAudio ? '· Audio ✓' : '· Video Only'}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={r.downloadUrl}
                        download={r.isBackendUrl ? 'clip.mp4' : r.filename}
                        rel="noopener"
                        className="nx-gradient-btn rounded-xl px-4 py-2 text-xs font-extrabold text-white inline-flex items-center gap-1.5"
                      >
                        <Download className="h-3.5 w-3.5" /> Download MP4
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleShareResult(r)}
                        className="rounded-xl border border-white/15 bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-bold text-white inline-flex items-center gap-1.5 transition"
                      >
                        <Share2 className="h-3.5 w-3.5 text-cyan-300" /> Share
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Primary Action */}
        <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
          {!isExporting ? (
            <button
              type="button"
              onClick={() => void handleStartExport()}
              className="nx-gradient-btn flex-1 rounded-2xl py-3.5 px-5 font-extrabold text-sm text-white inline-flex items-center justify-center gap-2"
            >
              <Sparkles className="h-4 w-4" />
              Render {selectedClips.length === 1 ? 'Clip Now (MP4)' : `${selectedClips.length} Clips (MP4)`}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                cancelRef.current = true;
              }}
              className="flex-1 rounded-2xl py-3.5 px-5 font-bold text-sm bg-rose-500/20 border border-rose-400/40 text-rose-200 hover:bg-rose-500/30 transition"
            >
              Stop Rendering
            </button>
          )}
        </div>

        {/* Subtitle / Data Downloads */}
        <div className="mt-5 pt-4 border-t border-white/10">
          <div className="text-[11px] font-mono uppercase tracking-wider text-white/50 mb-2.5">
            Instant Caption &amp; Project Exports
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() =>
                triggerTextDownload(
                  `${safeSlug}.srt`,
                  exportClipToSrt(activeClip, captions.wordsPerLine)
                )
              }
              className="rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 py-2.5 px-3 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition"
            >
              <FileText className="h-3.5 w-3.5 text-cyan-300" /> .SRT
            </button>
            <button
              type="button"
              onClick={() =>
                triggerTextDownload(
                  `${safeSlug}.vtt`,
                  exportClipToVtt(activeClip, captions.wordsPerLine)
                )
              }
              className="rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 py-2.5 px-3 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition"
            >
              <FileText className="h-3.5 w-3.5 text-pink-300" /> .VTT
            </button>
            <button
              type="button"
              onClick={() =>
                triggerTextDownload(
                  `${safeSlug}.json`,
                  JSON.stringify({ source: source.title, clip: activeClip, captions, visual }, null, 2),
                  'application/json'
                )
              }
              className="rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 py-2.5 px-3 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 transition"
            >
              <FileCode2 className="h-3.5 w-3.5 text-amber-300" /> .JSON
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
