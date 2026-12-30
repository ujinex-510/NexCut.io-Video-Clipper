export type ThemePaletteId = 'aurora' | 'solar' | 'cyber' | 'emerald' | 'berry';

export type AspectRatioId = '9:16' | '4:5' | '1:1' | '16:9';

export type CropMode = 'cover' | 'blur-fill' | 'split' | 'contain';

export type CaptionStyleId =
  | 'hormozi'
  | 'neon'
  | 'glass'
  | 'aurora'
  | 'comic'
  | 'minimal'
  | 'highlighter'
  | 'outline'
  | 'typewriter'
  | 'fire';

export type CaptionAnimationId =
  | 'pop'
  | 'karaoke'
  | 'slide-up'
  | 'zoom-slam'
  | 'wave'
  | 'typewriter'
  | 'glow-pulse'
  | 'fade';

export interface CaptionStylePreset {
  id: CaptionStyleId;
  name: string;
  tagline: string;
  fontFamily: string;
  fontWeight: number;
  uppercase: boolean;
  primaryColor: string;
  activeColor: string;
  accentColor: string;
  strokeColor: string;
  strokeWidth: number;
  bgColor?: string;
  shadowColor?: string;
  shadowBlur?: number;
  previewBg: string;
  badge: string;
}

export interface CaptionAnimationPreset {
  id: CaptionAnimationId;
  name: string;
  description: string;
  icon: string;
}

export interface CaptionWord {
  id: string;
  text: string;
  start: number; // relative to source video start (seconds)
  end: number;
  highlighted?: boolean;
  emoji?: string;
}

export interface VideoSource {
  id: string;
  kind: 'file' | 'url' | 'youtube' | 'demo';
  title: string;
  author?: string;
  duration: number; // seconds
  width: number;
  height: number;
  objectUrl?: string;
  sourceFile?: File;
  remoteUrl?: string;
  serverPoweredUrl?: string; // Connected Link Engine URL when source uses server-side cutting & burned-in MP4 export
  processedFilename?: string; // Completed H.264/AAC MP4 filename stored on backend
  backendDownloadUrl?: string; // Explicit backend /api/download/:filename link (no blob: URLs!)
  captionSource?: 'youtube-subs' | 'groq-whisper' | 'local-whisper' | 'manual' | 'none';
  youtubeId?: string;
  thumbnailUrl?: string;
  platform?: string;
  demoVariant?: 'podcast' | 'tech' | 'fitness';
  waveform: number[]; // normalized 0..1 array
  hasRealAudio: boolean;
  corsRestricted?: boolean;
}

export interface ReelClip {
  id: string;
  title: string;
  hookText: string;
  start: number; // seconds
  end: number;   // seconds
  viralScore: number; // 0-99
  hookScore: number;  // 0-99
  pacingScore: number; // 0-99
  tags: string[];
  reason: string;
  words: CaptionWord[];
  originalWords?: CaptionWord[];
  captionLang?: string;
  captionOffset?: number; // seconds (-5..+5) to fine-tune lip-sync
  selectedForExport: boolean;
  description: string;
  hashtags: string[];
}

export interface CaptionSettings {
  enabled: boolean;
  styleId: CaptionStyleId;
  animationId: CaptionAnimationId;
  fontSize: number; // 28..88 (normalized for 1080px height scale)
  positionY: number; // 12..88 (% from top)
  wordsPerLine: number; // 1..6
  maxLines: number; // 1..2
  uppercase: boolean;
  autoEmoji: boolean;
  primaryColor: string;
  activeColor: string;
  accentColor: string;
  showStroke: boolean;
  showBox: boolean;
  letterSpacing: number;
}

export interface VisualSettings {
  aspectRatio: AspectRatioId;
  cropMode: CropMode;
  focalX: number; // 0..1
  focalY: number; // 0..1
  zoom: number;   // 1..2.2
  showProgressBar: boolean;
  progressBarColor: string;
  progressBarPosition: 'top' | 'bottom';
  showHookBanner: boolean;
  hookDuration: number; // seconds
  watermarkText: string;
  showWatermark: boolean;
  showSafeZones: boolean;
  colorGrade: 'none' | 'vivid' | 'cinematic' | 'cyber' | 'warm' | 'noir';
  showAudioVisualizer: boolean;
}

export interface BrandKit {
  handle: string;
  primaryColor: string;
  activeColor: string;
  accentColor: string;
  defaultStyleId: CaptionStyleId;
  defaultAnimationId: CaptionAnimationId;
  progressBarColor: string;
}

export interface ExportOptions {
  resolution: '720p' | '1080p';
  fps: 30 | 60;
  includeAudio: boolean;
  burnCaptions: boolean;
  includeHook: boolean;
  includeProgress: boolean;
}

export interface PlatformInfo {
  isAndroid: boolean;
  isWindows: boolean;
  isIOS: boolean;
  isMobile: boolean;
  isStandalone: boolean;
}
