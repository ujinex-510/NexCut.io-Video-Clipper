import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Captions,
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
  Sparkles,
  UploadCloud,
  User,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import {
  PlatformInfo,
  ThemePaletteId,
} from '../types';
import {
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
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [demoMuted, setDemoMuted] = useState(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const parsedPreview = urlInput.trim() ? parseVideoUrl(urlInput) : null;

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/') && !file.type.startsWith('audio/')) {
      setUrlError('Please drop a video file (MP4 or MOV).');
      return;
    }
    setUrlError(null);
    onImportFile(file);
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseVideoUrl(urlInput);
    if (!parsed.valid) {
      setUrlError('Please paste a valid YouTube or video link.');
      return;
    }
    setUrlError(null);
    await onImportUrl(urlInput);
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

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenGallery}
              className="rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] px-3 py-2 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition"
              title="Saved reels"
            >
              <Film className="h-3.5 w-3.5 text-cyan-300" />
              <span className="hidden sm:inline">Gallery</span>
              {galleryCount > 0 && (
                <span className="rounded-full bg-cyan-500/25 px-1.5 py-0 text-[10px] font-mono text-cyan-200">
                  {galleryCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenPricing}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-200 transition"
              title="Plans & free credits"
            >
              <Crown className="h-3.5 w-3.5 text-amber-300" />
              <span>Plans</span>
              <span className="font-mono text-[10px] text-amber-100">{creditsRemaining}m</span>
            </button>

            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] p-2 text-xs font-semibold text-white inline-flex items-center justify-center transition"
              title={accountName}
              aria-label="Profile"
            >
              <User className="h-3.5 w-3.5 text-pink-300" />
            </button>

            <button
              type="button"
              onClick={() => onOpenDemo(DEMO_PROJECTS[0].id)}
              className="nx-gradient-btn rounded-full px-4 py-2 text-xs font-extrabold text-white inline-flex items-center gap-1.5"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Try Demo</span>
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
            </div>

            <h1 className="font-display text-4xl sm:text-6xl xl:text-[4.25rem] font-extrabold leading-[1.04] tracking-tight text-white">
              Turn Long Videos Into{' '}
              <span className="nx-gradient-text">Viral Reels</span>
            </h1>

            <p className="max-w-xl text-base sm:text-lg text-white/70 leading-relaxed">
              Paste any YouTube link or upload a video. Get ready-to-post{' '}
              <strong className="text-white">9:16 clips with synced captions</strong> in seconds.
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
                    placeholder="Paste YouTube link here..."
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
                accept="video/mp4"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportFile(f);
                  e.currentTarget.value = '';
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
                    {isDragging ? 'Drop your video here!' : 'Upload a video file'}
                  </div>
                  <div className="text-xs text-white/50 mt-0.5">
                    MP4 or MOV · Fast & easy
                  </div>
                </div>
              </button>
            </div>

            {/* Supported Platform Chips */}
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/55">
              <span className="font-mono uppercase text-[10px] tracking-widest text-white/40 mr-1">
                Supports
              </span>
              {['YouTube', 'Shorts', 'TikTok', 'Reels', 'MP4 / MOV'].map((p) => (
                <span
                  key={p}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white/75"
                >
                  {p}
                </span>
              ))}
            </div>
          </div>

          {/* Right Column: Real Exported 9:16 Demo Reel Playing Live */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="relative w-full max-w-[320px]">
              {/* Halo aura behind floating phone */}
              <div
                className="absolute -inset-6 rounded-[3rem] opacity-55 blur-3xl animate-pulse-glow pointer-events-none"
                style={{
                  background: 'linear-gradient(135deg, var(--nx-c1), var(--nx-c2), var(--nx-c3))',
                }}
              />

              {/* Floating Phone Frame */}
              <div className="relative rounded-[2.6rem] border border-white/20 bg-[#07070f] p-2.5 shadow-[0_30px_90px_-15px_rgba(0,0,0,0.9)] animate-float-slow">
                <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[2rem] bg-black">
                  {/* Real Rendered 9:16 Demo Video */}
                  <video
                    src="./demo-reel.mp4"
                    autoPlay
                    loop
                    muted={demoMuted}
                    playsInline
                    preload="auto"
                    className="h-full w-full object-cover"
                  />

                  {/* Subtle top/bottom vignette for readable controls */}
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/65 to-transparent" />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/65 to-transparent" />

                  {/* Dynamic Island */}
                  <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 h-4 w-16 rounded-full bg-black/85 border border-white/10" />

                  {/* Real Output Badge (flanks Dynamic Island, clear of video hook bar) */}
                  <div className="pointer-events-none absolute top-2 left-2.5 inline-flex items-center gap-1 rounded-full bg-black/60 backdrop-blur-md border border-white/15 px-2 py-0.5 text-[9px] font-mono font-bold text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    DEMO
                  </div>

                  {/* Tap-to-Unmute Sound Button */}
                  <button
                    type="button"
                    onClick={() => setDemoMuted((m) => !m)}
                    aria-label={demoMuted ? 'Unmute demo video' : 'Mute demo video'}
                    className="absolute top-2 right-2.5 inline-flex items-center gap-1 rounded-full bg-black/65 hover:bg-black/85 backdrop-blur-md border border-white/20 px-2 py-0.5 text-[9px] font-semibold text-white transition"
                  >
                    {demoMuted ? (
                      <>
                        <VolumeX className="h-3 w-3 text-amber-300" />
                        <span>Sound</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3 w-3 text-emerald-300" />
                        <span>On</span>
                      </>
                    )}
                  </button>

                  {/* Bottom Watermark-Free Pill */}
                  <div className="pointer-events-none absolute bottom-3 inset-x-4 text-center">
                    <span className="inline-block rounded-full bg-black/55 backdrop-blur-md border border-white/15 px-2.5 py-0.5 text-[9px] font-mono text-emerald-300">
                      9:16 · NO WATERMARK
                    </span>
                  </div>
                </div>
              </div>

              {/* Clean Single Action Bar Below Phone */}
              <div className="mt-4 nx-glass rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-white">Real exported reel</div>
                  <div className="text-[11px] text-white/55">Synced captions · HD audio</div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenDemo(DEMO_PROJECTS[0].id)}
                  className="rounded-full bg-white hover:bg-white/90 text-black px-3.5 py-1.5 text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 transition"
                >
                  Try Studio <ArrowRight className="h-3 w-3" />
                </button>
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
                Try a Demo Video
              </h2>
            </div>
            <span className="text-xs text-white/50">
              Preview clips, captions, and audio in one click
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
                title: 'Auto Clip Finder',
                desc: 'Automatically cuts long videos into short, engaging clips ready for Reels and Shorts.',
              },
              {
                icon: Captions,
                color: 'text-cyan-300',
                title: 'Synced Animated Captions',
                desc: 'Clean word-by-word captions timed to speech, with 10+ bold creator styles and pop animations.',
              },
              {
                icon: Wand2,
                color: 'text-purple-300',
                title: 'Full-Frame 9:16 Reframe',
                desc: 'Turns wide 16:9 videos into vertical Reels, 4:5 posts, or square clips with easy focus control.',
              },
              {
                icon: Sparkles,
                color: 'text-amber-300',
                title: 'Edit & Translate Captions',
                desc: 'Fix any word easily, add emojis, or translate captions into 12+ languages including Hindi.',
              },
              {
                icon: Download,
                color: 'text-emerald-300',
                title: 'HD Download, No Watermark',
                desc: 'Export crisp MP4 reels with audio and burned-in captions — completely watermark free.',
              },
              {
                icon: Monitor,
                color: 'text-rose-300',
                title: 'Works on Phone & PC',
                desc: 'Smooth experience on both Android phones and Windows laptops — no heavy downloads required.',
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
            <span>· Reel Cutter & Caption Studio</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button onClick={onOpenInstall} className="hover:text-white transition">
              Install App
            </button>
            <button
              onClick={onOpenServer}
              className="inline-flex items-center gap-1.5 hover:text-white transition"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  serverConnected ? 'bg-emerald-400' : 'bg-amber-400/80'
                }`}
              />
              Server Settings
            </button>
            <button onClick={() => onOpenDemo(DEMO_PROJECTS[0].id)} className="hover:text-white transition">
              Try Demo
            </button>
          </div>
        </footer>
      </main>
    </div>
  );
};
