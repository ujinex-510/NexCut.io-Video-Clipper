import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Captions,
  Cloud,
  Crown,
  Download,
  Film,
  Flame,
  Link2,
  Loader2,
  Monitor,
  Palette,
  Play,
  Scissors,
  Smartphone,
  Sparkles,
  UploadCloud,
  User,
  Wand2,
  Zap,
} from 'lucide-react';
import {
  CaptionAnimationId,
  CaptionStyleId,
  PlatformInfo,
  ThemePaletteId,
} from '../types';
import {
  CAPTION_ANIMATIONS,
  CAPTION_STYLES,
  DEMO_PROJECTS,
  THEME_PALETTES,
} from '../data/presets';
import { parseVideoUrl } from '../utils/urlParser';

interface LandingHeroProps {
  theme: ThemePaletteId;
  onThemeChange: (t: ThemePaletteId) => void;
  onImportFile: (file: File) => void;
  onImportUrl: (url: string) => Promise<void>;
  onOpenDemo: (demoId: string) => void;
  onOpenInstall: () => void;
  onOpenServer: () => void;
  onOpenGallery: () => void;
  onOpenPricing: () => void;
  onOpenAuth: () => void;
  galleryCount: number;
  creditsRemaining: number;
  accountName: string;
  serverConnected: boolean;
  isImporting: boolean;
  importStatus: string;
  platform: PlatformInfo;
}

const SAMPLE_WORDS = ['MAKE', 'EVERY', 'CLIP', 'VIRAL', 'FAST'];

export const LandingHero: React.FC<LandingHeroProps> = ({
  theme,
  onThemeChange,
  onImportFile,
  onImportUrl,
  onOpenDemo,
  onOpenInstall,
  onOpenServer,
  onOpenGallery,
  onOpenPricing,
  onOpenAuth,
  galleryCount,
  creditsRemaining,
  accountName,
  serverConnected,
  isImporting,
  importStatus,
  platform,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [previewStyleId, setPreviewStyleId] = useState<CaptionStyleId>('aurora');
  const [previewAnimId, setPreviewAnimId] = useState<CaptionAnimationId>('pop');
  const [activeWordIdx, setActiveWordIdx] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setActiveWordIdx((i) => (i + 1) % SAMPLE_WORDS.length);
    }, 620);
    return () => window.clearInterval(id);
  }, []);

  const parsedPreview = urlInput.trim() ? parseVideoUrl(urlInput) : null;
  const activeStyle = CAPTION_STYLES.find((s) => s.id === previewStyleId) ?? CAPTION_STYLES[1];

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/') && !file.type.startsWith('audio/')) {
      setUrlError('Please drop a video file (MP4, WebM, MOV, MKV).');
      return;
    }
    setUrlError(null);
    onImportFile(file);
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseVideoUrl(urlInput);
    if (!parsed.valid) {
      setUrlError('Enter a valid YouTube, Vimeo, TikTok, Instagram, or direct video link.');
      return;
    }
    setUrlError(null);
    await onImportUrl(urlInput);
  };

  const getWordAnimStyle = (idx: number): React.CSSProperties => {
    const isActive = idx === activeWordIdx;
    switch (previewAnimId) {
      case 'pop':
        return {
          transform: isActive ? 'scale(1.18) translateY(-4px)' : 'scale(1)',
          transition: 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)',
        };
      case 'zoom-slam':
        return {
          transform: isActive ? 'scale(1.26)' : 'scale(0.92)',
          opacity: isActive ? 1 : 0.65,
          transition: 'all 0.2s ease-out',
        };
      case 'slide-up':
        return {
          transform: isActive ? 'translateY(-6px)' : 'translateY(2px)',
          opacity: isActive ? 1 : 0.72,
          transition: 'all 0.28s ease-out',
        };
      case 'wave':
        return {
          transform: `translateY(${Math.sin((activeWordIdx + idx) * 1.1) * 7}px)`,
          transition: 'transform 0.35s ease-in-out',
        };
      case 'glow-pulse':
        return {
          transform: isActive ? 'scale(1.1)' : 'scale(1)',
          filter: isActive ? `drop-shadow(0 0 18px ${activeStyle.activeColor})` : 'none',
          transition: 'all 0.22s ease',
        };
      case 'fade':
        return {
          opacity: isActive ? 1 : 0.4,
          transition: 'opacity 0.25s ease',
        };
      case 'karaoke':
      case 'typewriter':
      default:
        return {
          transform: isActive ? 'scale(1.06)' : 'scale(1)',
          transition: 'all 0.2s ease',
        };
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden pb-20">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-void/55 backdrop-blur-2xl pt-safe">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-obsidian p-1.5 ring-1 ring-white/15 shadow-[0_0_24px_rgba(255,46,147,0.3)]">
              <svg viewBox="0 0 64 64" className="h-full w-full">
                <defs>
                  <linearGradient id="hLogoA" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="var(--nx-c4)" />
                    <stop offset="55%" stopColor="var(--nx-c1)" />
                    <stop offset="100%" stopColor="var(--nx-c2)" />
                  </linearGradient>
                  <linearGradient id="hLogoB" x1="100%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="var(--nx-c1)" />
                    <stop offset="55%" stopColor="var(--nx-c2)" />
                    <stop offset="100%" stopColor="var(--nx-c3)" />
                  </linearGradient>
                </defs>
                <path d="M12 16 L29 32 L12 48 L12 38 L18 32 L12 26 Z" fill="url(#hLogoA)" />
                <path d="M52 16 L35 32 L52 48 L52 38 L46 32 L52 26 Z" fill="url(#hLogoB)" />
                <path d="M32 9 L36 30 L32 55 L28 30 Z" fill="#ffffff" />
              </svg>
            </span>
            <span className="font-display text-xl font-extrabold tracking-tight">
              Nex<span className="nx-gradient-text">Cut</span>
              <span className="font-mono text-xs text-white/55 ml-0.5">.io</span>
            </span>
          </div>

          {/* Live Mood Gradient Switcher */}
          <div className="hidden md:flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2 py-1.5 backdrop-blur-xl">
            <Palette className="h-3.5 w-3.5 text-white/55 ml-1 mr-0.5" />
            {THEME_PALETTES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onThemeChange(p.id)}
                title={`${p.name} gradient`}
                className={`h-5 w-5 rounded-full transition-transform ${
                  theme === p.id ? 'scale-125 ring-2 ring-white' : 'opacity-70 hover:opacity-100 hover:scale-110'
                }`}
                style={{
                  background: `linear-gradient(135deg, ${p.swatches[0]}, ${p.swatches[1]}, ${p.swatches[2]})`,
                }}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onOpenGallery}
              className="rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] px-2.5 sm:px-3 py-2 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition"
              title="Open saved Project Gallery"
            >
              <Film className="h-3.5 w-3.5 text-cyan-300" />
              <span className="hidden md:inline">Gallery</span>
              {galleryCount > 0 && (
                <span className="rounded-full bg-cyan-500/25 px-1.5 py-0 text-[10px] font-mono text-cyan-200">
                  {galleryCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenPricing}
              className="hidden sm:inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-200 transition"
              title="Plans & Credits"
            >
              <Crown className="h-3.5 w-3.5 text-amber-300" />
              <span className="hidden lg:inline">Plans</span>
              <span className="font-mono text-[10px] text-amber-100">{creditsRemaining}m</span>
            </button>

            <button
              type="button"
              onClick={onOpenServer}
              className={`rounded-full border px-2.5 sm:px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                serverConnected
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                  : 'border-white/15 bg-white/[0.06] text-white/80 hover:bg-white/[0.12]'
              }`}
              title="Link Engine status"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  serverConnected ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-amber-400/80'
                }`}
              />
              <Cloud className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{serverConnected ? 'Link Live' : 'Link Engine'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] px-2.5 py-2 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition"
              title={accountName}
            >
              <User className="h-3.5 w-3.5 text-pink-300" />
            </button>

            <button
              type="button"
              onClick={onOpenInstall}
              className="hidden sm:inline-flex rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] px-3 py-2 text-xs font-semibold text-white items-center gap-1.5 transition"
              title="Install App on Android & Windows"
            >
              {platform.isAndroid ? (
                <Smartphone className="h-3.5 w-3.5 text-cyan-300" />
              ) : (
                <Monitor className="h-3.5 w-3.5 text-pink-300" />
              )}
              <span className="hidden lg:inline">App</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenDemo(DEMO_PROJECTS[0].id)}
              className="nx-gradient-btn rounded-full px-3.5 sm:px-4 py-2 text-xs font-extrabold text-white inline-flex items-center gap-1.5"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span className="hidden sm:inline">Open Studio</span>
              <span className="sm:hidden">Studio</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Hero Grid */}
      <main className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 sm:pt-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Column: Headline + Universal Drop / Link Importer */}
          <div className="lg:col-span-7 space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-1 text-[11px] font-mono uppercase tracking-[0.14em] text-emerald-200 backdrop-blur-xl">
                <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                100% Free · No Watermark
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-mono uppercase tracking-[0.14em] text-cyan-200">
                Android & Windows
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-pink-400/25 bg-pink-500/10 px-3 py-1 text-[11px] font-mono text-pink-200">
                <Zap className="h-3 w-3" /> 10 Styles · 8 Animations
              </span>
            </div>

            <h1 className="font-display text-4xl sm:text-6xl xl:text-[4.25rem] font-extrabold leading-[1.03] tracking-tight text-white">
              Slice Long Videos Into{' '}
              <span className="nx-gradient-text">Viral Vertical Reels</span>
            </h1>

            <p className="max-w-2xl text-base sm:text-lg text-white/70 leading-relaxed">
              Drop any video file or paste a YouTube link. NexCut.io auto-slices your highest-energy hooks into{' '}
              <strong className="text-white">9:16 Reels, Shorts & TikToks</strong> with animated word-by-word captions, waveforms, reframing, and instant export.
            </p>

            {/* Mobile Mood Switcher */}
            <div className="flex md:hidden items-center gap-2">
              <span className="text-[11px] font-mono uppercase text-white/50">Gradient Mood</span>
              {THEME_PALETTES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onThemeChange(p.id)}
                  aria-label={`${p.name} theme`}
                  className={`h-6 w-6 rounded-full transition-transform ${
                    theme === p.id ? 'scale-125 ring-2 ring-white' : 'opacity-70'
                  }`}
                  style={{
                    background: `linear-gradient(135deg, ${p.swatches[0]}, ${p.swatches[1]}, ${p.swatches[2]})`,
                  }}
                />
              ))}
            </div>

            {/* Universal Link Paste + Drag-Drop Importer Card */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`nx-glow-card p-4 sm:p-5 transition-all duration-300 ${
                isDragging ? 'scale-[1.02] ring-2 ring-cyan-400 shadow-[0_0_50px_rgba(0,240,255,0.45)]' : ''
              }`}
            >
              {/* Paste Link Form */}
              <form onSubmit={handleLinkSubmit} className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Link2 className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/45 pointer-events-none" />
                  <input
                    type="text"
                    value={urlInput}
                    onChange={(e) => {
                      setUrlInput(e.target.value);
                      if (urlError) setUrlError(null);
                    }}
                    placeholder="Paste YouTube, Shorts, Vimeo, TikTok or MP4 link..."
                    className="w-full rounded-2xl border border-white/12 bg-black/45 py-3.5 pl-10 pr-24 text-sm text-white placeholder:text-white/40 outline-none focus:border-cyan-400/70 focus:ring-2 focus:ring-cyan-400/20 transition"
                  />
                  {parsedPreview?.valid && (
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-mono text-cyan-300">
                      {parsedPreview.platform}
                    </span>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={isImporting}
                  className="nx-gradient-btn rounded-2xl px-6 py-3.5 text-sm font-extrabold text-white inline-flex items-center justify-center gap-2 disabled:opacity-60 shrink-0"
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Analyzing
                    </>
                  ) : (
                    <>
                      Get Reels <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>

              {urlError && (
                <p className="mt-2.5 text-xs text-rose-300 font-medium">{urlError}</p>
              )}

              {isImporting && importStatus && (
                <div className="mt-3 flex items-center gap-2 rounded-xl bg-white/[0.06] px-3 py-2 text-xs text-cyan-200 font-mono">
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                  {importStatus}
                </div>
              )}

              {/* Divider */}
              <div className="my-4 flex items-center gap-3 text-[11px] font-mono uppercase tracking-widest text-white/35">
                <span className="h-px flex-1 bg-white/10" />
                OR
                <span className="h-px flex-1 bg-white/10" />
              </div>

              {/* Interactive Drag & Drop Zone */}
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*,audio/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportFile(f);
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`group w-full rounded-2xl border border-dashed py-6 px-4 flex flex-col sm:flex-row items-center justify-center gap-3 text-center sm:text-left transition-all ${
                  isDragging
                    ? 'border-cyan-400 bg-cyan-500/15'
                    : 'border-white/20 bg-white/[0.03] hover:border-pink-400/60 hover:bg-white/[0.06]'
                }`}
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500/25 via-purple-500/25 to-cyan-500/25 ring-1 ring-white/15 group-hover:scale-110 transition-transform">
                  <UploadCloud className="h-6 w-6 text-cyan-300" />
                </span>
                <div>
                  <div className="font-bold text-sm sm:text-base text-white">
                    {isDragging ? 'Drop your video to slice!' : 'Drag & drop video file or tap to browse'}
                  </div>
                  <div className="text-xs text-white/50 mt-0.5">
                    MP4, WebM, MOV, MKV · Real waveform energy detection & local browser export
                  </div>
                </div>
              </button>
            </div>

            {/* Supported Platform Chips */}
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/55">
              <span className="font-mono uppercase text-[10px] tracking-widest text-white/40 mr-1">
                Works with
              </span>
              {['YouTube', 'Shorts', 'TikTok', 'Reels', 'Vimeo', 'Twitch', 'Loom', 'MP4/MOV'].map((p) => (
                <span
                  key={p}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white/75"
                >
                  {p}
                </span>
              ))}
            </div>
          </div>

          {/* Right Column: LIVE Interactive 9:16 Caption Style & Animation Playground */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="relative w-full max-w-[330px]">
              {/* Halo aura behind floating phone */}
              <div
                className="absolute -inset-6 rounded-[3rem] opacity-55 blur-3xl animate-pulse-glow pointer-events-none"
                style={{
                  background: 'linear-gradient(135deg, var(--nx-c1), var(--nx-c2), var(--nx-c3))',
                }}
              />

              {/* Floating Phone Frame */}
              <div className="relative rounded-[2.6rem] border border-white/20 bg-[#07070f] p-2.5 shadow-[0_30px_90px_-15px_rgba(0,0,0,0.9)] animate-float-slow">
                <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[2rem] bg-obsidian">
                  {/* Dynamic Animated Reel Background */}
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        'radial-gradient(circle at 30% 25%, color-mix(in srgb, var(--nx-c1) 65%, transparent), transparent 55%), radial-gradient(circle at 75% 40%, color-mix(in srgb, var(--nx-c3) 55%, transparent), transparent 55%), linear-gradient(180deg, #100824 0%, #05050b 100%)',
                    }}
                  />
                  {/* Dynamic Island */}
                  <div className="absolute top-3 left-1/2 -translate-x-1/2 h-5 w-20 rounded-full bg-black/85 border border-white/10" />

                  {/* Viral Score Pill */}
                  <div className="absolute top-12 left-3.5 inline-flex items-center gap-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 px-2.5 py-1 text-[10px] font-mono font-bold text-lime-300">
                    <Flame className="h-3 w-3 text-amber-400" /> 98 VIRAL
                  </div>
                  <div className="absolute top-12 right-3.5 rounded-full bg-black/55 backdrop-blur-md border border-white/15 px-2 py-1 text-[10px] font-mono text-white/80">
                    9:16
                  </div>

                  {/* Stylized Speaker Graphic */}
                  <div className="absolute inset-x-0 top-[24%] flex flex-col items-center">
                    <div className="relative flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-white/15 to-white/5 ring-2 ring-white/20 shadow-[0_0_50px_rgba(255,46,147,0.45)]">
                      <div className="h-10 w-10 -translate-y-4 rounded-full bg-black/75 border border-white/40" />
                      <div className="absolute bottom-3 h-10 w-16 rounded-t-full bg-black/75 border-t border-x border-white/40" />
                    </div>
                    {/* Animated Audio Waveform */}
                    <div className="mt-5 flex items-center gap-1 h-6">
                      {[0.4, 0.85, 0.6, 1, 0.5, 0.9, 0.7, 0.45, 0.95, 0.65, 0.8].map((h, idx) => (
                        <span
                          key={idx}
                          className="w-1 rounded-full"
                          style={{
                            height: `${h * 22}px`,
                            background: 'linear-gradient(180deg, var(--nx-c1), var(--nx-c3))',
                            animation: `waveBar ${0.7 + (idx % 4) * 0.16}s ease-in-out infinite`,
                            animationDelay: `${idx * 0.06}s`,
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Live Animated Caption Preview Inside Phone */}
                  <div className="absolute inset-x-3 bottom-[20%] flex flex-col items-center text-center">
                    <div
                      className={`flex flex-wrap items-center justify-center gap-x-2 gap-y-1 px-3 py-2 rounded-2xl ${
                        activeStyle.bgColor ? 'backdrop-blur-md border border-white/15' : ''
                      }`}
                      style={{ backgroundColor: activeStyle.bgColor }}
                    >
                      {SAMPLE_WORDS.slice(0, 4).map((w, idx) => {
                        const isActive = idx === activeWordIdx % 4;
                        return (
                          <span
                            key={w}
                            style={{
                              fontFamily: activeStyle.fontFamily,
                              fontWeight: activeStyle.fontWeight,
                              color:
                                activeStyle.id === 'highlighter' && isActive
                                  ? '#050509'
                                  : isActive
                                  ? activeStyle.activeColor
                                  : activeStyle.primaryColor,
                              backgroundColor:
                                activeStyle.id === 'highlighter' && isActive
                                  ? activeStyle.accentColor
                                  : 'transparent',
                              padding: activeStyle.id === 'highlighter' && isActive ? '0 6px' : 0,
                              borderRadius: activeStyle.id === 'highlighter' && isActive ? '6px' : 0,
                              WebkitTextStroke:
                                activeStyle.strokeWidth > 0 && activeStyle.id !== 'highlighter'
                                  ? '1px rgba(0,0,0,0.85)'
                                  : undefined,
                              textShadow: isActive
                                ? `0 0 18px ${activeStyle.shadowColor ?? 'rgba(0,0,0,0.8)'}`
                                : '0 2px 8px rgba(0,0,0,0.8)',
                              fontSize: '1.22rem',
                              lineHeight: 1.15,
                              ...getWordAnimStyle(idx),
                            }}
                          >
                            {w}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {/* Bottom Progress (Watermark-Free!) */}
                  <div className="absolute bottom-3.5 inset-x-4 text-center">
                    <span className="inline-block rounded-full bg-black/45 border border-white/10 px-2.5 py-0.5 text-[9px] font-mono text-emerald-300">
                      NO WATERMARK
                    </span>
                  </div>
                  <div className="absolute bottom-0 inset-x-0 h-1.5 bg-white/15">
                    <div
                      className="h-full transition-all duration-500"
                      style={{
                        width: `${((activeWordIdx + 1) / SAMPLE_WORDS.length) * 100}%`,
                        background: 'linear-gradient(90deg, var(--nx-c1), var(--nx-c2), var(--nx-c3))',
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Interactive Style & Animation Switcher Pills */}
              <div className="mt-4 nx-glass rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-white/55">
                  <span>Try Caption Styles Live</span>
                  <span className="text-cyan-300">{activeStyle.name}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CAPTION_STYLES.slice(0, 6).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setPreviewStyleId(st.id)}
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                        previewStyleId === st.id
                          ? 'bg-white text-black shadow-lg'
                          : 'bg-white/10 text-white/75 hover:bg-white/20'
                      }`}
                    >
                      {st.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CAPTION_ANIMATIONS.slice(0, 5).map((an) => (
                    <button
                      key={an.id}
                      type="button"
                      onClick={() => setPreviewAnimId(an.id)}
                      className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition border ${
                        previewAnimId === an.id
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                          : 'border-white/10 bg-white/[0.04] text-white/65 hover:text-white'
                      }`}
                    >
                      {an.icon} {an.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Instant Demo Launch Cards */}
        <section className="mt-16 sm:mt-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-pink-300">
                Try Without Uploading
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-1">
                Launch a Live Demo Studio Reel
              </h2>
            </div>
            <span className="text-xs text-white/50">
              Full waveform, slicing, captions & real video export included
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {DEMO_PROJECTS.slice(0, 3).map((demo) => (
              <button
                key={demo.id}
                type="button"
                onClick={() => onOpenDemo(demo.id)}
                className="group nx-glow-card p-5 text-left transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_24px_60px_-20px_rgba(255,46,147,0.4)]"
              >
                <div
                  className={`rounded-2xl bg-gradient-to-br ${demo.gradient} p-4 border border-white/10 flex items-center justify-between`}
                >
                  <span className="inline-flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1 text-[10px] font-mono font-bold text-lime-300">
                    <Flame className="h-3 w-3 text-amber-400" /> {demo.badge}
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black shadow-lg group-hover:scale-110 transition-transform">
                    <Play className="h-4 w-4 fill-current ml-0.5" />
                  </span>
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-white group-hover:text-cyan-200 transition-colors">
                  {demo.label}
                </h3>
                <p className="text-xs text-white/55 mt-1">{demo.subtitle}</p>
              </button>
            ))}
          </div>
        </section>

        {/* Creator Super-Features Bento Grid */}
        <section className="mt-16 sm:mt-20">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-cyan-300">
              Built For Modern Creators
            </span>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold text-white">
              Everything You Need to Go <span className="nx-gradient-text">Viral</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                icon: Scissors,
                color: 'text-pink-400',
                title: 'Smart Energy Peak Slicer',
                desc: 'Reads real audio waveforms to spot high-energy viral moments and ranks each clip with a Viral Score, Hook Score, and Pacing Score.',
              },
              {
                icon: Captions,
                color: 'text-cyan-300',
                title: '10 Caption Styles · 8 Animations',
                desc: 'Hormozi Punch, Aurora Liquid, Neon Cyber, Glass Pill, Marker Box, Comic Pop — with Pop Bounce, Karaoke Fill, Wave Dance & more.',
              },
              {
                icon: Wand2,
                color: 'text-purple-300',
                title: 'Auto-Reframe & Split Reaction',
                desc: 'Switch between 9:16, 4:5, 1:1 & 16:9. Drag your focal point, enable Blur Fill, or split dual-speaker frames automatically.',
              },
              {
                icon: Sparkles,
                color: 'text-amber-300',
                title: 'Auto-Emoji & Live Mic Captions',
                desc: 'Injects contextual emojis on power words, supports SRT/VTT import, word-by-word editing, and real-time voice transcription.',
              },
              {
                icon: Download,
                color: 'text-emerald-300',
                title: 'Real Browser Export + Batch Queue',
                desc: 'Renders playable vertical videos with burned-in animated captions, progress bars, hooks & audio right on your device.',
              },
              {
                icon: Monitor,
                color: 'text-rose-300',
                title: 'Android & Windows Installable App',
                desc: 'Full desktop keyboard studio on Windows and thumb-friendly touch dock on Android — installable directly as a fast PWA.',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="nx-glass rounded-3xl p-5 hover:border-white/20 transition-all hover:-translate-y-1"
                >
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/[0.06] ring-1 ring-white/10">
                    <Icon className={`h-5 w-5 ${feat.color}`} />
                  </span>
                  <h3 className="mt-4 font-display text-lg font-bold text-white">{feat.title}</h3>
                  <p className="mt-1.5 text-sm text-white/60 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-16 pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/45">
          <div className="flex items-center gap-2">
            <span className="font-display font-bold text-white">
              Nex<span className="nx-gradient-text">Cut</span>.io
            </span>
            <span>· Dynamic Reel Cutter & Caption Studio</span>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={onOpenInstall} className="hover:text-white transition">
              Install for Android & Windows
            </button>
            <button onClick={() => onOpenDemo(DEMO_PROJECTS[0].id)} className="hover:text-white transition">
              Launch Studio
            </button>
          </div>
        </footer>
      </main>
    </div>
  );
};
