import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Captions,
  Check,
  CheckSquare,
  Copy,
  Download,
  Eye,
  Film,
  Flame,
  Hash,
  Layers,
  Mic,
  MicOff,
  Monitor,
  Palette,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Scissors,
  Sliders,
  Smartphone,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import {
  BrandKit,
  CaptionSettings,
  CaptionWord,
  CropMode,
  PlatformInfo,
  ReelClip,
  ThemePaletteId,
  VideoSource,
  VisualSettings,
} from '../types';
import {
  ASPECT_RATIOS,
  CAPTION_ANIMATIONS,
  CAPTION_STYLES,
  COLOR_GRADES,
  DEFAULT_CAPTION_SETTINGS,
  THEME_PALETTES,
} from '../data/presets';
import { renderReelFrame } from '../utils/videoRenderer';
import { autoSliceClips, formatTimeShort } from '../utils/audioAnalyzer';
import {
  applyAutoEmoji,
  parseSubtitleFile,
  retimingWordsFromText,
} from '../utils/captions';
import { BrandLogo } from './BrandLogo';
import { WaveformTimeline } from './WaveformTimeline';
import { TranscriberPanel } from './TranscriberPanel';

interface StudioProps {
  source: VideoSource;
  clips: ReelClip[];
  activeClipId: string;
  onSelectClip: (id: string) => void;
  onUpdateClips: (clips: ReelClip[]) => void;
  captions: CaptionSettings;
  onUpdateCaptions: (next: CaptionSettings) => void;
  visual: VisualSettings;
  onUpdateVisual: (next: VisualSettings) => void;
  theme: ThemePaletteId;
  onThemeChange: (t: ThemePaletteId) => void;
  onBackHome: () => void;
  onOpenExport: () => void;
  onRenderClipNow?: (clipId: string) => void;
  onOpenInstall: () => void;
  onOpenServer?: () => void;
  onDurationDetected?: (duration: number) => void;
  platform: PlatformInfo;
  toast: (msg: string) => void;
}

type InspectorTab = 'captions' | 'style' | 'brand' | 'viral';
type MobileTab = 'stage' | 'clips' | 'captions' | 'style' | 'brand';

const BRAND_STORAGE_KEY = 'nexcut-brand-kit-v1';

export const Studio: React.FC<StudioProps> = ({
  source,
  clips,
  activeClipId,
  onSelectClip,
  onUpdateClips,
  captions,
  onUpdateCaptions,
  visual,
  onUpdateVisual,
  theme,
  onThemeChange,
  onBackHome,
  onOpenExport,
  onRenderClipNow,
  onOpenInstall,
  onOpenServer,
  onDurationDetected,
  platform,
  toast,
}) => {
  const activeClip = useMemo(
    () => clips.find((c) => c.id === activeClipId) ?? clips[0],
    [clips, activeClipId]
  );

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [currentTime, setCurrentTime] = useState(activeClip.start);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('style');
  const [mobileTab, setMobileTab] = useState<MobileTab>('stage');
  const [targetSliceLen, setTargetSliceLen] = useState(25);
  const [bulkTextMode, setBulkTextMode] = useState(false);
  const [bulkDraft, setBulkDraft] = useState('');
  const [isMicListening, setIsMicListening] = useState(false);
  const [youtubeMode, setYoutubeMode] = useState<'canvas' | 'embed'>(
    source.kind === 'youtube' && source.youtubeId ? 'embed' : 'canvas'
  );
  const [ytFallbackNoCors, setYtFallbackNoCors] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const sendYouTubeCmd = (func: string, args: unknown[] = []) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
  };

  // Keep YouTube embed synced when source changes
  useEffect(() => {
    setYoutubeMode(source.kind === 'youtube' && source.youtubeId ? 'embed' : 'canvas');
    setYtFallbackNoCors(false);
  }, [source.id, source.kind, source.youtubeId]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [draggingFocal, setDraggingFocal] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const srtInputRef = useRef<HTMLInputElement | null>(null);
  const speechRef = useRef<{ stop: () => void } | null>(null);
  const currentTimeRef = useRef(currentTime);
  currentTimeRef.current = currentTime;

  // Reset playhead when clip changes
  useEffect(() => {
    setCurrentTime(activeClip.start);
    if (videoRef.current && (source.kind === 'file' || source.kind === 'url')) {
      videoRef.current.currentTime = source.serverPoweredUrl ? 0 : activeClip.start;
    }
    setBulkDraft(activeClip.words.map((w) => w.text).join(' '));
  }, [activeClip.id, activeClip.start, source.kind, source.serverPoweredUrl]);

  // Keep HTMLVideoElement & YouTube embed audio/speed synced
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
      videoRef.current.volume = volume;
      videoRef.current.playbackRate = playbackRate;
    }
    if (youtubeMode === 'embed' && source.kind === 'youtube') {
      sendYouTubeCmd(isMuted ? 'mute' : 'unMute');
      sendYouTubeCmd('setVolume', [Math.round(volume * 100)]);
      sendYouTubeCmd('setPlaybackRate', [playbackRate]);
    }
  }, [isMuted, volume, playbackRate, youtubeMode, source.kind]);

  // Listen for YouTube IFrame API player state/time updates so captions stay synced with real audio
  useEffect(() => {
    if (youtubeMode !== 'embed' || source.kind !== 'youtube') return;
    const onMsg = (ev: MessageEvent) => {
      if (typeof ev.origin === 'string' && !ev.origin.includes('youtube')) return;
      try {
        const data = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        if (data?.event === 'infoDelivery' && data.info) {
          if (typeof data.info.currentTime === 'number') {
            setCurrentTime(data.info.currentTime);
            currentTimeRef.current = data.info.currentTime;
          }
          if (typeof data.info.duration === 'number' && data.info.duration > 4) {
            onDurationDetected?.(data.info.duration);
          }
          if (typeof data.info.playerState === 'number') {
            if (data.info.playerState === 1) setIsPlaying(true);
            else if (data.info.playerState === 2 || data.info.playerState === 0) setIsPlaying(false);
          }
        }
      } catch {
        // Ignore unrelated postMessage payloads
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [youtubeMode, source.kind]);

  // Real-time Canvas Preview Loop (60fps smooth!)
  useEffect(() => {
    let raf = 0;
    let lastTs = performance.now();
    let lastUiSync = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - lastTs) / 1000) * playbackRate;
      lastTs = now;

      let t = currentTimeRef.current;
      const vid = videoRef.current;
      const useRealVideo = (source.kind === 'file' || source.kind === 'url') && vid && vid.readyState >= 2;

      const isSegmentStream = Boolean(source.serverPoweredUrl);

      if (isPlaying) {
        if (useRealVideo && vid) {
          t = isSegmentStream ? activeClip.start + vid.currentTime : vid.currentTime;
          if (t >= activeClip.end - 0.04) {
            vid.currentTime = isSegmentStream ? 0 : activeClip.start;
            t = activeClip.start;
          }
        } else {
          t += dt;
          if (t >= activeClip.end) {
            t = activeClip.start;
          }
        }
        currentTimeRef.current = t;
        // Throttle React timer re-renders to ~20fps while keeping Canvas silky 60fps
        if (now - lastUiSync > 50) {
          lastUiSync = now;
          setCurrentTime(t);
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const aspect = ASPECT_RATIOS.find((a) => a.id === visual.aspectRatio) ?? ASPECT_RATIOS[0];
        const targetW = aspect.width >= aspect.height ? 960 : 540;
        const targetH = Math.round((targetW * aspect.height) / aspect.width);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderReelFrame({
            ctx,
            width: targetW,
            height: targetH,
            videoEl: useRealVideo ? vid : null,
            source,
            clip: activeClip,
            currentTime: t,
            captions,
            visual,
            isPlaying,
            isExport: false,
            transparentBg: youtubeMode === 'embed' && Boolean(source.youtubeId),
          });
        }
      }

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, playbackRate, source, activeClip, captions, visual, youtubeMode]);

  // Windows / Desktop Keyboard Shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'j' || e.key === 'J' || e.key === 'ArrowLeft') {
        handleSeek(Math.max(activeClip.start, currentTimeRef.current - 2));
      } else if (e.key === 'l' || e.key === 'L' || e.key === 'ArrowRight') {
        handleSeek(Math.min(activeClip.end, currentTimeRef.current + 2));
      } else if (e.key === 's' || e.key === 'S') {
        handleSplitAtPlayhead();
      } else if (e.key === 'm' || e.key === 'M') {
        setIsMuted((m) => !m);
      } else if (e.key === '[') {
        handleTrimChange(Math.min(currentTimeRef.current, activeClip.end - 2), activeClip.end);
      } else if (e.key === ']') {
        handleTrimChange(activeClip.start, Math.max(currentTimeRef.current, activeClip.start + 2));
      } else if (e.key === 'e' || e.key === 'E') {
        onOpenExport();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeClip, isPlaying]);

  const togglePlay = () => {
    const next = !isPlaying;
    setIsPlaying(next);
    if (youtubeMode === 'embed' && source.kind === 'youtube') {
      if (next) {
        sendYouTubeCmd('unMute');
        sendYouTubeCmd('setVolume', [Math.round(volume * 100)]);
        sendYouTubeCmd('playVideo');
        if (isMuted) {
          setIsMuted(false);
        }
      } else {
        sendYouTubeCmd('pauseVideo');
      }
    }
    const vid = videoRef.current;
    const isSegmentStream = Boolean(source.serverPoweredUrl);
    if (vid && (source.kind === 'file' || source.kind === 'url')) {
      if (next) {
        vid.muted = isMuted;
        vid.volume = volume;
        if (isSegmentStream) {
          if (vid.currentTime >= activeClip.end - activeClip.start - 0.1) {
            vid.currentTime = 0;
          }
        } else if (vid.currentTime < activeClip.start || vid.currentTime >= activeClip.end) {
          vid.currentTime = activeClip.start;
        }
        vid.play().catch((err) => {
          setIsPlaying(false);
          toast(`Audio/video playback blocked: ${err?.message || 'click Play again or check codec'}`);
        });
      } else {
        vid.pause();
      }
    }
  };

  const handleSeek = (t: number) => {
    const clamped = Math.max(0, Math.min(source.duration, t));
    setCurrentTime(clamped);
    currentTimeRef.current = clamped;
    if (videoRef.current && (source.kind === 'file' || source.kind === 'url')) {
      videoRef.current.currentTime = source.serverPoweredUrl
        ? Math.max(0, clamped - activeClip.start)
        : clamped;
    }
    if (youtubeMode === 'embed' && source.kind === 'youtube') {
      sendYouTubeCmd('seekTo', [clamped, true]);
    }
  };

  const updateActiveClip = (patch: Partial<ReelClip>) => {
    onUpdateClips(clips.map((c) => (c.id === activeClip.id ? { ...c, ...patch } : c)));
  };

  const handleTrimChange = (start: number, end: number) => {
    const safeStart = Math.max(0, Number(start.toFixed(1)));
    const safeEnd = Math.min(source.duration, Number(end.toFixed(1)));
    if (safeEnd - safeStart < 2) return;
    updateActiveClip({ start: safeStart, end: safeEnd });
  };

  const handleSplitAtPlayhead = () => {
    const splitAt = currentTimeRef.current;
    if (splitAt <= activeClip.start + 2 || splitAt >= activeClip.end - 2) {
      toast('Move the playhead at least 2s inside the clip to split.');
      return;
    }
    const leftWords = activeClip.words.filter((w) => w.start < splitAt);
    const rightWords = activeClip.words.filter((w) => w.start >= splitAt);
    const left: ReelClip = {
      ...activeClip,
      end: Number(splitAt.toFixed(1)),
      words: leftWords,
    };
    const right: ReelClip = {
      ...activeClip,
      id: `clip-${Date.now()}`,
      title: `${activeClip.title} (Part 2)`,
      start: Number(splitAt.toFixed(1)),
      words: rightWords,
      selectedForExport: true,
    };
    const idx = clips.findIndex((c) => c.id === activeClip.id);
    const next = [...clips];
    next.splice(idx, 1, left, right);
    onUpdateClips(next);
    onSelectClip(right.id);
    toast('Split clip into 2 reels!');
  };

  const handleAutoReslice = () => {
    const fresh = autoSliceClips(source.duration, source.waveform, targetSliceLen, source.title);
    onUpdateClips(fresh);
    onSelectClip(fresh[0].id);
    toast(`Auto-sliced ${fresh.length} viral ${targetSliceLen}s reel cuts!`);
  };

  const handleDuplicateClip = (clip: ReelClip) => {
    const copy: ReelClip = {
      ...clip,
      id: `clip-dup-${Date.now()}`,
      title: `${clip.title} Copy`,
      words: clip.words.map((w) => ({ ...w, id: `${w.id}-c` })),
    };
    onUpdateClips([...clips, copy]);
    onSelectClip(copy.id);
    toast('Clip duplicated.');
  };

  const handleDeleteClip = (id: string) => {
    if (clips.length <= 1) {
      toast('Keep at least one clip in the project.');
      return;
    }
    const next = clips.filter((c) => c.id !== id);
    onUpdateClips(next);
    if (activeClipId === id) onSelectClip(next[0].id);
    toast('Clip removed.');
  };

  const handleApplyStylePreset = (styleId: CaptionSettings['styleId']) => {
    const p = CAPTION_STYLES.find((s) => s.id === styleId);
    if (!p) return;
    onUpdateCaptions({
      ...captions,
      styleId: p.id,
      primaryColor: p.primaryColor,
      activeColor: p.activeColor,
      accentColor: p.accentColor,
      uppercase: p.uppercase,
      showStroke: p.strokeWidth > 0,
    });
  };

  const handleSaveBrandKit = () => {
    const kit: BrandKit = {
      handle: visual.watermarkText,
      primaryColor: captions.primaryColor,
      activeColor: captions.activeColor,
      accentColor: captions.accentColor,
      defaultStyleId: captions.styleId,
      defaultAnimationId: captions.animationId,
      progressBarColor: visual.progressBarColor,
    };
    localStorage.setItem(BRAND_STORAGE_KEY, JSON.stringify(kit));
    toast('Brand Kit saved to this device!');
  };

  const handleLoadBrandKit = () => {
    const raw = localStorage.getItem(BRAND_STORAGE_KEY);
    if (!raw) {
      toast('No saved Brand Kit yet.');
      return;
    }
    try {
      const kit = JSON.parse(raw) as BrandKit;
      onUpdateCaptions({
        ...captions,
        styleId: kit.defaultStyleId,
        animationId: kit.defaultAnimationId,
        primaryColor: kit.primaryColor,
        activeColor: kit.activeColor,
        accentColor: kit.accentColor,
      });
      onUpdateVisual({
        ...visual,
        watermarkText: kit.handle,
        progressBarColor: kit.progressBarColor,
      });
      toast('Applied your saved Brand Kit!');
    } catch {
      toast('Could not read saved Brand Kit.');
    }
  };

  const handleMicTranscribe = () => {
    if (isMicListening) {
      speechRef.current?.stop();
      setIsMicListening(false);
      return;
    }
    const WinSpeech =
      (window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRec }).webkitSpeechRecognition;

    if (!WinSpeech) {
      toast('Live mic captions require Chrome or Edge (Web Speech API).');
      return;
    }

    const rec = new WinSpeech();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'en-US';
    let captured = '';
    rec.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          captured += ' ' + event.results[i][0].transcript;
        }
      }
      if (captured.trim()) {
        const retimed = retimingWordsFromText(captured, activeClip.start, activeClip.end);
        updateActiveClip({ words: retimed });
        setBulkDraft(captured.trim());
      }
    };
    rec.onerror = () => {
      setIsMicListening(false);
      toast('Microphone permission denied or stopped.');
    };
    rec.onend = () => setIsMicListening(false);
    rec.start();
    speechRef.current = rec;
    setIsMicListening(true);
    toast('Listening... speak your caption script!');
  };

  const handleImportSubtitle = async (file: File) => {
    const text = await file.text();
    const parsed = parseSubtitleFile(text, activeClip.start);
    if (parsed.length === 0) {
      toast('No valid SRT/VTT timestamps found in file.');
      return;
    }
    updateActiveClip({ words: parsed });
    setBulkDraft(parsed.map((w) => w.text).join(' '));
    toast(`Imported ${parsed.length} caption words!`);
  };

  const handleFocalPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const fx = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const fy = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    onUpdateVisual({ ...visual, focalX: Number(fx.toFixed(2)), focalY: Number(fy.toFixed(2)) });
  };

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    toast('Copied to clipboard!');
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const updateWord = (wordId: string, patch: Partial<CaptionWord>) => {
    updateActiveClip({
      words: activeClip.words.map((w) => (w.id === wordId ? { ...w, ...patch } : w)),
    });
  };

  const selectedCount = clips.filter((c) => c.selectedForExport).length;
  const activeAspect = ASPECT_RATIOS.find((a) => a.id === visual.aspectRatio) ?? ASPECT_RATIOS[0];

  /* ----------------- Reusable Panel Contents ----------------- */

  const ClipsPanel = (
    <div className="flex flex-col h-full gap-3">
      {/* Source Card */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-mono uppercase tracking-wider text-cyan-300">
              {source.platform ?? source.kind}
            </span>
            <h3 className="mt-1.5 text-xs font-bold text-white leading-snug line-clamp-2">
              {source.title}
            </h3>
            <p className="text-[11px] font-mono text-white/45 mt-0.5">
              {formatTimeShort(source.duration)} · {clips.length} reel cuts
            </p>
          </div>
        </div>

        {/* Auto-Slice Controls */}
        <div className="mt-3 pt-3 border-t border-white/10 flex items-center gap-1.5">
          <select
            value={targetSliceLen}
            onChange={(e) => setTargetSliceLen(Number(e.target.value))}
            className="rounded-xl border border-white/12 bg-black/50 px-2 py-1.5 text-[11px] font-mono text-white outline-none"
          >
            <option value={15} className="bg-zinc-900">15s</option>
            <option value={25} className="bg-zinc-900">25s</option>
            <option value={30} className="bg-zinc-900">30s</option>
            <option value={45} className="bg-zinc-900">45s</option>
            <option value={60} className="bg-zinc-900">60s</option>
          </select>
          <button
            type="button"
            onClick={handleAutoReslice}
            className="flex-1 rounded-xl bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-[11px] font-bold text-white inline-flex items-center justify-center gap-1 transition"
          >
            <Wand2 className="h-3.5 w-3.5 text-pink-400" /> Auto-Slice
          </button>
        </div>
      </div>

      {/* Clips List */}
      <div className="flex-1 overflow-y-auto nx-scroll space-y-2.5 pr-1">
        {clips.map((clip, idx) => {
          const isActive = clip.id === activeClip.id;
          return (
            <div
              key={clip.id}
              onClick={() => onSelectClip(clip.id)}
              className={`group relative cursor-pointer rounded-2xl p-3 border transition-all ${
                isActive
                  ? 'border-pink-400/70 bg-gradient-to-br from-pink-500/15 via-purple-500/10 to-cyan-500/10 shadow-[0_0_24px_-8px_rgba(255,46,147,0.55)]'
                  : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.07]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateClips(
                        clips.map((c) =>
                          c.id === clip.id ? { ...c, selectedForExport: !c.selectedForExport } : c
                        )
                      );
                    }}
                    className="text-white/60 hover:text-cyan-300 shrink-0"
                    title="Include in batch export"
                  >
                    {clip.selectedForExport ? (
                      <CheckSquare className="h-4 w-4 text-cyan-300" />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>
                  <span className="font-mono text-[10px] text-white/45">#{idx + 1}</span>
                  <span
                    className="inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-mono font-bold text-black"
                    style={{
                      background:
                        clip.viralScore >= 92
                          ? 'linear-gradient(90deg, #c6ff00, #00f5a0)'
                          : 'linear-gradient(90deg, #ffd60a, #ff9f1c)',
                    }}
                  >
                    <Flame className="h-2.5 w-2.5" /> {clip.viralScore}
                  </span>
                </div>
                <span className="font-mono text-[10px] text-white/55">
                  {formatTimeShort(clip.end - clip.start)}
                </span>
              </div>

              <h4 className="mt-2 font-bold text-xs text-white truncate">{clip.title}</h4>
              <p className="text-[11px] text-white/50 mt-0.5 line-clamp-2">{clip.reason}</p>

              <div className="mt-2 flex flex-wrap gap-1">
                {clip.tags.slice(0, 2).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-white/[0.07] px-1.5 py-0.5 text-[9px] font-mono text-white/70"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <div className="mt-2 flex items-center justify-between pt-2 border-t border-white/[0.06]">
                <span className="font-mono text-[10px] text-white/40">
                  {formatTimeShort(clip.start)} → {formatTimeShort(clip.end)}
                </span>
                <div className="flex items-center gap-1 opacity-90 group-hover:opacity-100">
                  {onRenderClipNow && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRenderClipNow(clip.id);
                      }}
                      className="rounded-lg bg-gradient-to-r from-pink-500/80 to-cyan-500/80 hover:from-pink-500 hover:to-cyan-500 px-2 py-1 text-[10px] font-bold text-white inline-flex items-center gap-1 shadow transition"
                      title="Render this clip directly in browser"
                    >
                      <Download className="h-3 w-3" /> Render
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDuplicateClip(clip);
                    }}
                    className="p-1 rounded-lg hover:bg-white/10 text-white/60 hover:text-white"
                    title="Duplicate clip"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteClip(clip.id);
                    }}
                    className="p-1 rounded-lg hover:bg-rose-500/20 text-white/60 hover:text-rose-300"
                    title="Delete clip"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const StylePanel = (
    <div className="space-y-5">
      {/* Enable Captions Toggle */}
      <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Captions className="h-4 w-4 text-cyan-300" />
          <span className="text-xs font-bold text-white">Burn-In Captions</span>
        </div>
        <button
          type="button"
          onClick={() => onUpdateCaptions({ ...captions, enabled: !captions.enabled })}
          className={`relative h-6 w-11 rounded-full transition-colors ${
            captions.enabled ? 'bg-gradient-to-r from-pink-500 to-cyan-400' : 'bg-white/15'
          }`}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
              captions.enabled ? 'left-[22px]' : 'left-0.5'
            }`}
          />
        </button>
      </div>

      {/* 10 Signature Caption Styles */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-mono uppercase tracking-wider text-white/55">
            Caption Style ({CAPTION_STYLES.length})
          </span>
          <button
            type="button"
            onClick={() => {
              onUpdateCaptions(DEFAULT_CAPTION_SETTINGS);
              toast('Caption style reset to default.');
            }}
            className="text-[10px] font-mono text-white/45 hover:text-cyan-300 inline-flex items-center gap-1 transition"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {CAPTION_STYLES.map((preset) => {
            const active = captions.styleId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleApplyStylePreset(preset.id)}
                className={`relative overflow-hidden rounded-xl border p-2.5 text-left transition-all ${
                  active
                    ? 'border-cyan-400 ring-2 ring-cyan-400/30 scale-[1.02]'
                    : 'border-white/10 hover:border-white/25'
                }`}
                style={{ background: preset.previewBg }}
              >
                <span className="absolute top-1.5 right-1.5 rounded bg-black/55 px-1 py-0.5 text-[8px] font-mono text-white/80">
                  {preset.badge}
                </span>
                <div
                  className="text-xs font-black leading-tight mt-2 whitespace-nowrap overflow-hidden"
                  style={{
                    fontFamily: preset.fontFamily,
                    color: preset.id === 'highlighter' ? '#050509' : preset.activeColor,
                    textShadow: preset.id === 'highlighter' ? 'none' : '0 2px 8px rgba(0,0,0,0.8)',
                  }}
                >
                  {preset.id === 'highlighter' ? (
                    <span
                      className="inline-block rounded px-1.5 py-0.5"
                      style={{ backgroundColor: preset.accentColor }}
                    >
                      VIRAL REEL
                    </span>
                  ) : preset.uppercase ? (
                    'VIRAL REEL'
                  ) : (
                    'Viral Reel'
                  )}
                </div>
                <div className="text-[10px] text-white/75 mt-1 truncate">{preset.name}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 8 Caption Animations */}
      <div>
        <span className="text-[11px] font-mono uppercase tracking-wider text-white/55 block mb-2">
          Motion Animation ({CAPTION_ANIMATIONS.length})
        </span>
        <div className="grid grid-cols-2 gap-2">
          {CAPTION_ANIMATIONS.map((anim) => {
            const active = captions.animationId === anim.id;
            return (
              <button
                key={anim.id}
                type="button"
                onClick={() => onUpdateCaptions({ ...captions, animationId: anim.id })}
                className={`rounded-xl border px-2.5 py-2 text-left transition ${
                  active
                    ? 'border-pink-400 bg-pink-500/20 text-white'
                    : 'border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/[0.08]'
                }`}
              >
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <span>{anim.icon}</span>
                  <span className="truncate">{anim.name}</span>
                </div>
                <div className="text-[10px] text-white/50 leading-snug mt-0.5">{anim.description}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Fine Typography & Positioning Sliders */}
      <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
        <div>
          <div className="flex justify-between text-[11px] text-white/70 mb-1">
            <span>Font Size</span>
            <span className="font-mono text-cyan-300">{captions.fontSize}px</span>
          </div>
          <input
            type="range"
            min={30}
            max={88}
            value={captions.fontSize}
            onChange={(e) => onUpdateCaptions({ ...captions, fontSize: Number(e.target.value) })}
            className="nx-slider w-full"
          />
        </div>

        <div>
          <div className="flex justify-between text-[11px] text-white/70 mb-1">
            <span>Vertical Position</span>
            <span className="font-mono text-cyan-300">{captions.positionY}%</span>
          </div>
          <input
            type="range"
            min={18}
            max={85}
            value={captions.positionY}
            onChange={(e) => onUpdateCaptions({ ...captions, positionY: Number(e.target.value) })}
            className="nx-slider w-full"
          />
        </div>

        <div>
          <div className="flex justify-between text-[11px] text-white/70 mb-1">
            <span>Words Per Burst</span>
            <span className="font-mono text-cyan-300">{captions.wordsPerLine}</span>
          </div>
          <input
            type="range"
            min={1}
            max={6}
            value={captions.wordsPerLine}
            onChange={(e) => onUpdateCaptions({ ...captions, wordsPerLine: Number(e.target.value) })}
            className="nx-slider w-full"
          />
        </div>

        {/* Custom Color Pickers */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          {[
            { key: 'primaryColor' as const, label: 'Base' },
            { key: 'activeColor' as const, label: 'Active' },
            { key: 'accentColor' as const, label: 'Accent' },
          ].map((c) => (
            <label
              key={c.key}
              className="flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-black/40 p-2 cursor-pointer"
            >
              <input
                type="color"
                value={captions[c.key]}
                onChange={(e) => onUpdateCaptions({ ...captions, [c.key]: e.target.value })}
                className="h-6 w-full cursor-pointer rounded bg-transparent border-0"
              />
              <span className="text-[10px] font-mono text-white/60">{c.label}</span>
            </label>
          ))}
        </div>

        {/* Quick Toggles */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          {[
            { k: 'uppercase' as const, label: 'ALL CAPS' },
            { k: 'autoEmoji' as const, label: 'Auto Emoji ✨' },
            { k: 'showStroke' as const, label: 'Outline' },
            { k: 'showBox' as const, label: 'Backdrop Box' },
          ].map((tog) => (
            <button
              key={tog.k}
              type="button"
              onClick={() => onUpdateCaptions({ ...captions, [tog.k]: !captions[tog.k] })}
              className={`rounded-lg py-1.5 px-2 text-[11px] font-bold border transition ${
                captions[tog.k]
                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                  : 'border-white/10 bg-white/[0.04] text-white/55'
              }`}
            >
              {tog.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const CaptionsPanel = (
    <TranscriberPanel
      source={source}
      clip={activeClip}
      captions={captions}
      currentTime={currentTime}
      isMicListening={isMicListening}
      bulkTextMode={bulkTextMode}
      bulkDraft={bulkDraft}
      onSetBulkTextMode={setBulkTextMode}
      onSetBulkDraft={setBulkDraft}
      onUpdateClip={updateActiveClip}
      onSeek={handleSeek}
      onToggleMic={handleMicTranscribe}
      onOpenSrtPicker={() => srtInputRef.current?.click()}
      onOpenServer={onOpenServer}
      toast={toast}
    />
  );

  const BrandPanel = (
    <div className="space-y-4">
      {/* Hook Banner */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-white">Opening Hook Banner</span>
          <button
            type="button"
            onClick={() => onUpdateVisual({ ...visual, showHookBanner: !visual.showHookBanner })}
            className={`h-5 w-9 rounded-full relative transition ${
              visual.showHookBanner ? 'bg-pink-500' : 'bg-white/15'
            }`}
          >
            <span
              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                visual.showHookBanner ? 'left-[18px]' : 'left-0.5'
              }`}
            />
          </button>
        </div>
        <input
          type="text"
          value={activeClip.hookText}
          onChange={(e) => updateActiveClip({ hookText: e.target.value })}
          placeholder="STOP SCROLLING!"
          className="w-full rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs font-bold text-white outline-none focus:border-pink-400"
        />
        <div>
          <div className="flex justify-between text-[10px] text-white/55 mb-1">
            <span>Banner Duration</span>
            <span className="font-mono text-cyan-300">{visual.hookDuration.toFixed(1)}s</span>
          </div>
          <input
            type="range"
            min={1.5}
            max={8}
            step={0.5}
            value={visual.hookDuration}
            onChange={(e) => onUpdateVisual({ ...visual, hookDuration: Number(e.target.value) })}
            className="nx-slider w-full"
          />
        </div>
      </div>

      {/* Color Grading */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
        <span className="text-[11px] font-mono uppercase tracking-wider text-white/55 block mb-2">
          Color Grade Filter
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          {COLOR_GRADES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onUpdateVisual({ ...visual, colorGrade: g.id })}
              className={`rounded-lg py-1.5 px-2 text-[11px] font-bold border transition ${
                visual.colorGrade === g.id
                  ? 'border-cyan-400 bg-cyan-500/20 text-white'
                  : 'border-white/10 bg-white/[0.03] text-white/65 hover:text-white'
              }`}
            >
              {g.name}
            </button>
          ))}
        </div>
      </div>

      {/* Overlays & Watermark */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <div>
            <span className="font-semibold text-white block">Optional Handle</span>
            <span className="text-[10px] text-emerald-300/80">Watermark-free by default</span>
          </div>
          <input
            type="checkbox"
            checked={visual.showWatermark}
            onChange={(e) => onUpdateVisual({ ...visual, showWatermark: e.target.checked })}
            className="accent-pink-500"
          />
        </div>
        <input
          type="text"
          value={visual.watermarkText}
          onChange={(e) => onUpdateVisual({ ...visual, watermarkText: e.target.value })}
          placeholder="@yourhandle"
          className="w-full rounded-xl border border-white/12 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
        />

        <div className="flex items-center justify-between text-xs pt-1">
          <span className="font-semibold text-white">Retention Progress Bar</span>
          <input
            type="checkbox"
            checked={visual.showProgressBar}
            onChange={(e) => onUpdateVisual({ ...visual, showProgressBar: e.target.checked })}
            className="accent-cyan-400"
          />
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-white">Audio Visualizer Bars</span>
          <input
            type="checkbox"
            checked={visual.showAudioVisualizer}
            onChange={(e) => onUpdateVisual({ ...visual, showAudioVisualizer: e.target.checked })}
            className="accent-purple-400"
          />
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-white">Reels/TikTok Safe Zones</span>
          <input
            type="checkbox"
            checked={visual.showSafeZones}
            onChange={(e) => onUpdateVisual({ ...visual, showSafeZones: e.target.checked })}
            className="accent-cyan-400"
          />
        </div>
      </div>

      {/* Save / Load Brand Kit */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleSaveBrandKit}
          className="rounded-xl border border-white/15 bg-white/[0.07] hover:bg-white/[0.14] py-2.5 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 transition"
        >
          <Save className="h-3.5 w-3.5 text-emerald-300" /> Save Kit
        </button>
        <button
          type="button"
          onClick={handleLoadBrandKit}
          className="rounded-xl border border-white/15 bg-white/[0.07] hover:bg-white/[0.14] py-2.5 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 transition"
        >
          <RotateCcw className="h-3.5 w-3.5 text-cyan-300" /> Load Kit
        </button>
      </div>
    </div>
  );

  const ViralPanel = (
    <div className="space-y-4">
      {/* Score Cards */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: 'VIRAL', value: activeClip.viralScore, color: 'text-lime-300' },
          { label: 'HOOK', value: activeClip.hookScore, color: 'text-pink-300' },
          { label: 'PACING', value: activeClip.pacingScore, color: 'text-cyan-300' },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-center">
            <div className={`font-display text-2xl font-extrabold ${s.color}`}>{s.value}</div>
            <div className="text-[9px] font-mono tracking-widest text-white/50 mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Post Description */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-mono uppercase text-white/55">Suggested Post Caption</span>
          <button
            type="button"
            onClick={() =>
              copyText('desc', `${activeClip.hookText}\n\n${activeClip.description}\n\n${activeClip.hashtags.join(' ')}`)
            }
            className="text-[11px] font-bold text-cyan-300 hover:text-cyan-200 inline-flex items-center gap-1"
          >
            {copiedKey === 'desc' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            Copy All
          </button>
        </div>
        <textarea
          value={activeClip.description}
          onChange={(e) => updateActiveClip({ description: e.target.value })}
          rows={4}
          className="w-full rounded-xl border border-white/10 bg-black/45 p-2.5 text-xs text-white/90 outline-none focus:border-cyan-400"
        />
      </div>

      {/* Hashtags */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-mono uppercase text-white/55 inline-flex items-center gap-1">
            <Hash className="h-3 w-3" /> Hashtag Pack
          </span>
          <button
            type="button"
            onClick={() => copyText('tags', activeClip.hashtags.join(' '))}
            className="text-[11px] font-bold text-pink-300 hover:text-pink-200 inline-flex items-center gap-1"
          >
            {copiedKey === 'tags' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            Copy
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {activeClip.hashtags.map((h) => (
            <span
              key={h}
              className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-mono text-cyan-200"
            >
              {h}
            </span>
          ))}
        </div>
      </div>

      {/* Keyboard Shortcuts Cheatsheet for Windows */}
      <div className="hidden md:block rounded-2xl border border-white/10 bg-black/35 p-3.5">
        <div className="text-[10px] font-mono uppercase tracking-wider text-white/45 mb-2">
          Windows Shortcuts
        </div>
        <div className="grid grid-cols-2 gap-1.5 text-[11px] text-white/70">
          <span><kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px]">Space</kbd> Play/Pause</span>
          <span><kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px]">S</kbd> Split Cut</span>
          <span><kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px]">J / L</kbd> Seek ±2s</span>
          <span><kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px]">[ / ]</kbd> Trim In/Out</span>
          <span><kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px]">M</kbd> Mute</span>
          <span><kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px]">E</kbd> Export</span>
        </div>
      </div>
    </div>
  );

  /* ----------------- Center Video Stage ----------------- */

  const CenterStage = (
    <div className="flex flex-col items-center justify-center h-full gap-3 min-h-0">
      {/* Stage Top Toolbar */}
      <div className="w-full flex flex-wrap items-center justify-center gap-1.5">
        {/* Aspect Ratio */}
        <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1">
          {ASPECT_RATIOS.map((ar) => (
            <button
              key={ar.id}
              type="button"
              onClick={() => onUpdateVisual({ ...visual, aspectRatio: ar.id })}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-mono font-bold transition ${
                visual.aspectRatio === ar.id
                  ? 'bg-white text-black shadow'
                  : 'text-white/60 hover:text-white'
              }`}
              title={ar.sub}
            >
              {ar.label}
            </button>
          ))}
        </div>

        {/* Crop Mode */}
        <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1">
          {(
            [
              { id: 'cover', label: 'Fill' },
              { id: 'blur-fill', label: 'Blur BG' },
              { id: 'split', label: 'Split' },
            ] as { id: CropMode; label: string }[]
          ).map((cm) => (
            <button
              key={cm.id}
              type="button"
              onClick={() => onUpdateVisual({ ...visual, cropMode: cm.id })}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                visual.cropMode === cm.id
                  ? 'bg-pink-500/80 text-white'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              {cm.label}
            </button>
          ))}
        </div>

        {/* YouTube Preview Toggle */}
        {source.kind === 'youtube' && source.youtubeId && (
          <button
            type="button"
            onClick={() => setYoutubeMode((m) => (m === 'canvas' ? 'embed' : 'canvas'))}
            className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-bold text-cyan-200 inline-flex items-center gap-1"
          >
            <Eye className="h-3.5 w-3.5" />
            {youtubeMode === 'embed' ? 'Caption Stage' : 'Live YT Player'}
          </button>
        )}

        {/* Safe Zone Quick Toggle */}
        <button
          type="button"
          onClick={() => onUpdateVisual({ ...visual, showSafeZones: !visual.showSafeZones })}
          className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
            visual.showSafeZones
              ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
              : 'border-white/10 bg-white/[0.04] text-white/60 hover:text-white'
          }`}
          title="Toggle TikTok/Reels safe zone overlay"
        >
          Safe Zones
        </button>
      </div>

      {/* Interactive Canvas Frame */}
      <div
        ref={stageBoxRef}
        className="relative flex-1 min-h-[260px] w-full flex items-center justify-center overflow-hidden"
      >
        <div
          className="relative max-h-full max-w-full rounded-3xl overflow-hidden border border-white/20 shadow-[0_25px_90px_-18px_rgba(0,0,0,0.95)] ring-1 ring-white/10 bg-black"
          style={{
            aspectRatio: `${activeAspect.width} / ${activeAspect.height}`,
            height: activeAspect.height >= activeAspect.width ? '100%' : 'auto',
            width: activeAspect.width > activeAspect.height ? '100%' : 'auto',
          }}
        >
          {youtubeMode === 'embed' && source.youtubeId ? (
            <div className="relative h-full w-full bg-black overflow-hidden">
              {(() => {
                // Exact math to scale a 16:9 YouTube video to completely FILL 9:16 / 4:5 / 1:1 with ZERO black bars!
                const srcRatio = 16 / 9;
                const dstRatio = activeAspect.width / activeAspect.height;
                const shouldFill = visual.cropMode === 'cover' && dstRatio < srcRatio;
                const widthPct = shouldFill ? (srcRatio / dstRatio) * 100 * (visual.zoom || 1) : 100 * (visual.zoom || 1);
                const maxPan = Math.max(0, widthPct - 100);
                const leftPct = shouldFill ? -maxPan * visual.focalX : (100 - widthPct) * 0.5;
                return (
                  <iframe
                    ref={iframeRef}
                    key={`${source.youtubeId}-${Math.floor(activeClip.start)}-${Math.floor(activeClip.end)}`}
                    src={`https://www.youtube.com/embed/${source.youtubeId}?start=${Math.floor(activeClip.start)}&end=${Math.floor(activeClip.end)}&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}&modestbranding=1&rel=0&playsinline=1&mute=0`}
                    title={source.title}
                    onLoad={() => {
                      const win = iframeRef.current?.contentWindow;
                      if (win) {
                        win.postMessage(JSON.stringify({ event: 'listening', id: 1 }), '*');
                      }
                      sendYouTubeCmd('setVolume', [Math.round(volume * 100)]);
                    }}
                    className="border-0 transition-all duration-200"
                    style={
                      shouldFill
                        ? {
                            position: 'absolute',
                            top: 0,
                            left: `${leftPct}%`,
                            height: '100%',
                            width: `${widthPct}%`,
                            maxWidth: 'none',
                          }
                        : {
                            position: 'absolute',
                            inset: 0,
                            width: '100%',
                            height: '100%',
                          }
                    }
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                );
              })()}
              {/* Live transparent animated captions/hook/progress overlay on top of real YouTube video */}
              <canvas
                ref={canvasRef}
                className="absolute inset-0 h-full w-full pointer-events-none"
              />
            </div>
          ) : (
            <canvas
              ref={canvasRef}
              onPointerDown={(e) => {
                if (source.kind === 'file' || source.kind === 'url') {
                  setDraggingFocal(true);
                  handleFocalPointer(e);
                } else {
                  togglePlay();
                }
              }}
              onPointerMove={(e) => {
                if (draggingFocal) handleFocalPointer(e);
              }}
              onPointerUp={() => setDraggingFocal(false)}
              onPointerLeave={() => setDraggingFocal(false)}
              className="h-full w-full object-contain cursor-pointer"
              title={
                source.kind === 'file'
                  ? 'Drag inside video to reframe focal point'
                  : 'Click to play / pause'
              }
            />
          )}
        </div>
      </div>

      {source.kind === 'demo' && (
        <div className="w-full max-w-xl text-center rounded-xl border border-cyan-400/25 bg-cyan-500/10 px-3 py-1.5 text-[11px] text-cyan-100/90">
          Visual Demo Preview (silent — no voice track). Drop a local video or paste a YouTube link to hear real spoken audio.
        </div>
      )}

      {source.kind === 'youtube' && source.youtubeId && youtubeMode === 'embed' && (
        <div className="w-full max-w-xl flex flex-col sm:flex-row items-center justify-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 text-[11px] text-emerald-100/90">
          {visual.cropMode === 'cover' && activeAspect.height > activeAspect.width ? (
            <div className="flex items-center gap-2 w-full">
              <span className="font-mono text-[10px] text-emerald-200 shrink-0">
                9:16 FULL FRAME · PAN
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={visual.focalX}
                onChange={(e) => onUpdateVisual({ ...visual, focalX: Number(e.target.value) })}
                className="nx-slider flex-1"
                title="Pan speaker left or right inside the 9:16 frame"
              />
              <span className="font-mono text-[10px] text-white/70 shrink-0">
                {Math.round(visual.focalX * 100)}%
              </span>
            </div>
          ) : (
            <span>
              Playing real YouTube video &amp; audio — click <strong className="text-white">Fill</strong> above to crop 16:9 full-frame into 9:16!
            </span>
          )}
        </div>
      )}

      {/* Transport Bar */}
      <div className="nx-glass rounded-full px-3 sm:px-4 py-2 flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={togglePlay}
          className="nx-gradient-btn h-9 w-9 rounded-full flex items-center justify-center text-white shrink-0"
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current ml-0.5" />}
        </button>

        <span className="font-mono text-xs text-white/85 min-w-[82px] text-center">
          {formatTimeShort(Math.max(0, currentTime - activeClip.start))} / {formatTimeShort(activeClip.end - activeClip.start)}
        </span>

        <button
          type="button"
          onClick={() => setIsMuted((m) => !m)}
          className="p-1.5 rounded-full hover:bg-white/10 text-white/75 hover:text-white transition"
          aria-label="Mute toggle"
        >
          {isMuted || volume === 0 ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4" />}
        </button>

        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={isMuted ? 0 : volume}
          onChange={(e) => {
            const v = Number(e.target.value);
            setVolume(v);
            if (v > 0 && isMuted) setIsMuted(false);
          }}
          className="nx-slider w-14 hidden sm:block"
          aria-label="Volume"
          title={`Volume ${Math.round((isMuted ? 0 : volume) * 100)}%`}
        />

        <button
          type="button"
          onClick={() =>
            setPlaybackRate((r) => (r === 1 ? 1.25 : r === 1.25 ? 1.5 : r === 1.5 ? 2 : 1))
          }
          className="rounded-full bg-white/10 hover:bg-white/20 px-2.5 py-1 font-mono text-[11px] font-bold text-cyan-200 transition"
          title="Playback speed"
        >
          {playbackRate}x
        </button>

        {(source.kind === 'file' || source.kind === 'url') && (
          <div className="hidden sm:flex items-center gap-1.5 pl-1 border-l border-white/10">
            <span className="text-[10px] font-mono text-white/45">Zoom</span>
            <input
              type="range"
              min={1}
              max={2}
              step={0.05}
              value={visual.zoom}
              onChange={(e) => onUpdateVisual({ ...visual, zoom: Number(e.target.value) })}
              className="nx-slider w-16"
            />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-[100dvh] w-full overflow-hidden">
      {/* Shared hidden SRT/VTT file input so Import SRT works across desktop & mobile */}
      <input
        ref={srtInputRef}
        type="file"
        accept=".srt,.vtt,.txt"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImportSubtitle(f);
        }}
      />
      {/* Hidden backing video element for real MP4/WebM frame & audio playback */}
      {(source.kind === 'file' || source.kind === 'url') && source.objectUrl && (
        <video
          ref={videoRef}
          src={source.objectUrl}
          playsInline
          crossOrigin={source.kind === 'url' && !ytFallbackNoCors ? 'anonymous' : undefined}
          className="hidden"
          onLoadedMetadata={(e) => {
            e.currentTarget.currentTime = source.serverPoweredUrl ? 0 : activeClip.start;
          }}
          onError={() => {
            if (source.kind === 'url' && !ytFallbackNoCors) {
              setYtFallbackNoCors(true);
            }
          }}
        />
      )}

      {/* Top Studio Header */}
      <header className="shrink-0 z-20 border-b border-white/[0.07] bg-void/70 backdrop-blur-2xl pt-safe">
        <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              className="rounded-xl border border-white/10 bg-white/[0.05] hover:bg-white/[0.12] p-2 text-white/75 hover:text-white transition"
              title="Back to Home"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="hidden sm:block">
              <BrandLogo onClick={onBackHome} />
            </div>
            <div className="min-w-0 sm:border-l sm:border-white/10 sm:pl-3">
              <div className="text-xs sm:text-sm font-bold text-white truncate max-w-[160px] sm:max-w-[260px]">
                {activeClip.title}
              </div>
              <div className="text-[10px] font-mono text-white/45 truncate">
                {visual.aspectRatio} · {selectedCount} selected
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Theme Palette Dots (Desktop) */}
            <div className="hidden lg:flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-1">
              <Palette className="h-3 w-3 text-white/50 mr-0.5" />
              {THEME_PALETTES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onThemeChange(p.id)}
                  className={`h-4 w-4 rounded-full transition-transform ${
                    theme === p.id ? 'scale-125 ring-2 ring-white' : 'opacity-65 hover:opacity-100'
                  }`}
                  style={{
                    background: `linear-gradient(135deg, ${p.swatches[0]}, ${p.swatches[1]}, ${p.swatches[2]})`,
                  }}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={onOpenInstall}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] hover:bg-white/[0.12] px-3 py-2 text-xs font-semibold text-white transition"
            >
              {platform.isAndroid ? <Smartphone className="h-3.5 w-3.5 text-cyan-300" /> : <Monitor className="h-3.5 w-3.5 text-pink-300" />}
              App
            </button>

            <button
              type="button"
              onClick={onOpenExport}
              className="nx-gradient-btn rounded-xl px-3.5 sm:px-5 py-2 text-xs font-extrabold text-white inline-flex items-center gap-1.5"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export</span>
            </button>
          </div>
        </div>
      </header>

      {/* Responsive Studio Body: single mounted tree guarantees active canvasRef on Windows & Android */}
      {isDesktop ? (
        <div className="grid flex-1 min-h-0 grid-cols-12 gap-3 p-3 overflow-hidden">
          {/* Left: Clips */}
          <aside className="col-span-3 nx-glass rounded-3xl p-3.5 min-h-0 overflow-hidden flex flex-col">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-white/55 mb-2.5">
              <Film className="h-3.5 w-3.5 text-pink-400" /> Viral Clips
            </div>
            <div className="flex-1 min-h-0">{ClipsPanel}</div>
          </aside>

          {/* Center: Stage + Timeline */}
          <main className="col-span-6 flex flex-col gap-3 min-h-0 overflow-hidden">
            <div className="flex-1 min-h-0 nx-glass rounded-3xl p-4 flex flex-col">
              {CenterStage}
            </div>
            <div className="shrink-0">
              <WaveformTimeline
                waveform={source.waveform}
                duration={source.duration}
                currentTime={currentTime}
                clip={activeClip}
                onSeek={handleSeek}
                onTrimChange={handleTrimChange}
                onSplitAtPlayhead={handleSplitAtPlayhead}
              />
            </div>
          </main>

          {/* Right: Inspector */}
          <aside className="col-span-3 nx-glass rounded-3xl p-3.5 min-h-0 flex flex-col overflow-hidden">
            <div className="grid grid-cols-4 gap-1 rounded-2xl bg-black/40 p-1 mb-3 border border-white/[0.06]">
              {(
                [
                  { id: 'style', label: 'Style', icon: Sparkles },
                  { id: 'captions', label: 'Text', icon: Captions },
                  { id: 'brand', label: 'Brand', icon: Sliders },
                  { id: 'viral', label: 'Viral', icon: Flame },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = inspectorTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setInspectorTab(t.id)}
                    className={`rounded-xl py-2 text-[10px] font-bold flex flex-col items-center gap-0.5 transition ${
                      active ? 'bg-white/15 text-white shadow' : 'text-white/50 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>
            <div className="flex-1 overflow-y-auto nx-scroll pr-1">
              {inspectorTab === 'style' && StylePanel}
              {inspectorTab === 'captions' && CaptionsPanel}
              {inspectorTab === 'brand' && BrandPanel}
              {inspectorTab === 'viral' && ViralPanel}
            </div>
          </aside>
        </div>
      ) : (
        <>
          <div className="flex flex-1 flex-col min-h-0 overflow-hidden p-2.5 gap-2">
            {mobileTab === 'stage' && (
              <>
                <div className="flex-1 min-h-0 nx-glass rounded-2xl p-2.5">{CenterStage}</div>
                <div className="shrink-0">
                  <WaveformTimeline
                    waveform={source.waveform}
                    duration={source.duration}
                    currentTime={currentTime}
                    clip={activeClip}
                    onSeek={handleSeek}
                    onTrimChange={handleTrimChange}
                    onSplitAtPlayhead={handleSplitAtPlayhead}
                  />
                </div>
              </>
            )}
            {mobileTab === 'clips' && (
              <div className="flex-1 min-h-0 nx-glass rounded-2xl p-3 overflow-hidden">{ClipsPanel}</div>
            )}
            {mobileTab === 'style' && (
              <div className="flex-1 min-h-0 nx-glass rounded-2xl p-3 overflow-y-auto nx-scroll">
                {StylePanel}
              </div>
            )}
            {mobileTab === 'captions' && (
              <div className="flex-1 min-h-0 nx-glass rounded-2xl p-3 overflow-y-auto nx-scroll">
                {CaptionsPanel}
              </div>
            )}
            {mobileTab === 'brand' && (
              <div className="flex-1 min-h-0 nx-glass rounded-2xl p-3 overflow-y-auto nx-scroll space-y-5">
                {BrandPanel}
                <div className="pt-3 border-t border-white/10">{ViralPanel}</div>
              </div>
            )}
          </div>

          {/* Android Bottom Navigation Dock */}
          <nav className="shrink-0 border-t border-white/10 bg-void/90 backdrop-blur-2xl px-2 pt-2 pb-safe">
            <div className="grid grid-cols-5 gap-1">
              {(
                [
                  { id: 'stage', label: 'Stage', icon: Layers },
                  { id: 'clips', label: 'Clips', icon: Scissors },
                  { id: 'style', label: 'Style', icon: Sparkles },
                  { id: 'captions', label: 'Text', icon: Captions },
                  { id: 'brand', label: 'Kit', icon: Sliders },
                ] as const
              ).map((nav) => {
                const Icon = nav.icon;
                const active = mobileTab === nav.id;
                return (
                  <button
                    key={nav.id}
                    type="button"
                    onClick={() => setMobileTab(nav.id)}
                    className={`rounded-xl py-1.5 flex flex-col items-center gap-0.5 text-[10px] font-bold transition ${
                      active ? 'bg-white/12 text-cyan-300' : 'text-white/50'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {nav.label}
                  </button>
                );
              })}
            </div>
          </nav>
        </>
      )}
    </div>
  );
};

// Minimal Web Speech API typing so TS builds cleanly everywhere
interface SpeechRec {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
