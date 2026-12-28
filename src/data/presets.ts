import {
  AspectRatioId,
  CaptionAnimationPreset,
  CaptionSettings,
  CaptionStylePreset,
  CaptionWord,
  ReelClip,
  ThemePaletteId,
  VideoSource,
  VisualSettings,
} from '../types';

export const THEME_PALETTES: {
  id: ThemePaletteId;
  name: string;
  swatches: [string, string, string];
}[] = [
  { id: 'aurora', name: 'Aurora', swatches: ['#ff2e93', '#7c3aed', '#00f0ff'] },
  { id: 'solar', name: 'Solar', swatches: ['#ff4d00', '#ff006e', '#ffd60a'] },
  { id: 'cyber', name: 'Cyber', swatches: ['#00f0ff', '#4361ee', '#b5179e'] },
  { id: 'emerald', name: 'Emerald', swatches: ['#00f5a0', '#00d9f5', '#7c3aed'] },
  { id: 'berry', name: 'Velvet', swatches: ['#ff2e93', '#c026d3', '#facc15'] },
];

export const ASPECT_RATIOS: {
  id: AspectRatioId;
  label: string;
  sub: string;
  width: number;
  height: number;
}[] = [
  { id: '9:16', label: '9:16', sub: 'Reels / Shorts', width: 9, height: 16 },
  { id: '4:5', label: '4:5', sub: 'IG Feed', width: 4, height: 5 },
  { id: '1:1', label: '1:1', sub: 'Square', width: 1, height: 1 },
  { id: '16:9', label: '16:9', sub: 'YouTube', width: 16, height: 9 },
];

export const CAPTION_STYLES: CaptionStylePreset[] = [
  {
    id: 'hormozi',
    name: 'Hormozi Punch',
    tagline: 'Viral bold impact',
    fontFamily: '"Montserrat", sans-serif',
    fontWeight: 900,
    uppercase: true,
    primaryColor: '#FFFFFF',
    activeColor: '#C6FF00',
    accentColor: '#FFD60A',
    strokeColor: '#000000',
    strokeWidth: 10,
    shadowColor: 'rgba(0,0,0,0.85)',
    shadowBlur: 18,
    previewBg: 'linear-gradient(135deg, #16161a, #243b0a)',
    badge: 'TRENDING',
  },
  {
    id: 'aurora',
    name: 'Aurora Liquid',
    tagline: 'NexCut signature gradient',
    fontFamily: '"Syne", sans-serif',
    fontWeight: 800,
    uppercase: true,
    primaryColor: '#FFFFFF',
    activeColor: '#FF2E93',
    accentColor: '#00F0FF',
    strokeColor: '#07060f',
    strokeWidth: 7,
    shadowColor: 'rgba(255,46,147,0.75)',
    shadowBlur: 24,
    previewBg: 'linear-gradient(135deg, #ff2e93, #7c3aed, #00f0ff)',
    badge: 'NEXCUT',
  },
  {
    id: 'neon',
    name: 'Neon Cyber',
    tagline: 'Electric glow karaoke',
    fontFamily: '"Poppins", sans-serif',
    fontWeight: 900,
    uppercase: true,
    primaryColor: '#E2E8F0',
    activeColor: '#00F0FF',
    accentColor: '#FF2E93',
    strokeColor: '#050814',
    strokeWidth: 6,
    shadowColor: '#00F0FF',
    shadowBlur: 28,
    previewBg: 'linear-gradient(135deg, #031526, #210733)',
    badge: 'GLOW',
  },
  {
    id: 'glass',
    name: 'Glass Pill',
    tagline: 'Frosted creator card',
    fontFamily: '"Plus Jakarta Sans", sans-serif',
    fontWeight: 800,
    uppercase: false,
    primaryColor: '#F8FAFC',
    activeColor: '#38BDF8',
    accentColor: '#C084FC',
    strokeColor: 'rgba(0,0,0,0.4)',
    strokeWidth: 0,
    bgColor: 'rgba(10, 12, 24, 0.72)',
    shadowColor: 'rgba(0,0,0,0.55)',
    shadowBlur: 18,
    previewBg: 'linear-gradient(135deg, #1e293b, #334155)',
    badge: 'CLEAN',
  },
  {
    id: 'highlighter',
    name: 'Marker Box',
    tagline: 'Active word highlight',
    fontFamily: '"Anton", sans-serif',
    fontWeight: 400,
    uppercase: true,
    primaryColor: '#FFFFFF',
    activeColor: '#050509',
    accentColor: '#FFD60A',
    strokeColor: '#000000',
    strokeWidth: 6,
    shadowColor: 'rgba(0,0,0,0.75)',
    shadowBlur: 12,
    previewBg: 'linear-gradient(135deg, #27272a, #713f12)',
    badge: 'HOT',
  },
  {
    id: 'comic',
    name: 'Comic Pop',
    tagline: 'Playful banger tilt',
    fontFamily: '"Bangers", cursive',
    fontWeight: 400,
    uppercase: true,
    primaryColor: '#FFFBEB',
    activeColor: '#FF2E93',
    accentColor: '#FFB703',
    strokeColor: '#09090b',
    strokeWidth: 10,
    shadowColor: '#09090b',
    shadowBlur: 0,
    previewBg: 'linear-gradient(135deg, #4a044e, #9a3412)',
    badge: 'FUN',
  },
  {
    id: 'fire',
    name: 'Solar Fire',
    tagline: 'High-energy flame tint',
    fontFamily: '"Bebas Neue", sans-serif',
    fontWeight: 400,
    uppercase: true,
    primaryColor: '#FFF7ED',
    activeColor: '#FFB703',
    accentColor: '#FF4D00',
    strokeColor: '#1a0500',
    strokeWidth: 8,
    shadowColor: 'rgba(255,77,0,0.85)',
    shadowBlur: 26,
    previewBg: 'linear-gradient(135deg, #450a0a, #b45309)',
    badge: 'BOLD',
  },
  {
    id: 'outline',
    name: 'Outline Echo',
    tagline: 'Hollow to solid beat',
    fontFamily: '"Montserrat", sans-serif',
    fontWeight: 900,
    uppercase: true,
    primaryColor: '#FFFFFF',
    activeColor: '#00F5A0',
    accentColor: '#00F0FF',
    strokeColor: '#FFFFFF',
    strokeWidth: 5,
    shadowColor: 'rgba(0,245,160,0.6)',
    shadowBlur: 20,
    previewBg: 'linear-gradient(135deg, #042f2e, #1e1b4b)',
    badge: 'STYLE',
  },
  {
    id: 'minimal',
    name: 'Editorial',
    tagline: 'Luxury serif captions',
    fontFamily: '"Playfair Display", serif',
    fontWeight: 700,
    uppercase: false,
    primaryColor: '#FFFFFF',
    activeColor: '#FDE68A',
    accentColor: '#F59E0B',
    strokeColor: 'rgba(0,0,0,0.65)',
    strokeWidth: 3,
    shadowColor: 'rgba(0,0,0,0.85)',
    shadowBlur: 18,
    previewBg: 'linear-gradient(135deg, #1c1917, #44403c)',
    badge: 'LUXE',
  },
  {
    id: 'typewriter',
    name: 'Terminal',
    tagline: 'Tech creator mono',
    fontFamily: '"JetBrains Mono", monospace',
    fontWeight: 700,
    uppercase: false,
    primaryColor: '#E2E8F0',
    activeColor: '#00F5A0',
    accentColor: '#00F0FF',
    strokeColor: '#000000',
    strokeWidth: 0,
    bgColor: 'rgba(5, 10, 14, 0.84)',
    shadowColor: 'rgba(0,245,160,0.3)',
    shadowBlur: 12,
    previewBg: 'linear-gradient(135deg, #022c22, #09090b)',
    badge: 'TECH',
  },
];

export const CAPTION_ANIMATIONS: CaptionAnimationPreset[] = [
  { id: 'pop', name: 'Pop Bounce', description: 'Springy word zoom on beat', icon: '⚡' },
  { id: 'karaoke', name: 'Karaoke Fill', description: 'Smooth left-to-right color fill', icon: '🎤' },
  { id: 'slide-up', name: 'Kinetic Slide', description: 'Crisp upward motion reveal', icon: '🚀' },
  { id: 'zoom-slam', name: 'Zoom Slam', description: 'Punchy drop-in impact scale', icon: '💥' },
  { id: 'wave', name: 'Wave Dance', description: 'Floating rhythmic sine ripple', icon: '🌊' },
  { id: 'typewriter', name: 'Typewriter', description: 'Character-by-character typing', icon: '⌨️' },
  { id: 'glow-pulse', name: 'Glow Pulse', description: 'Radiant halo beat pulse', icon: '✨' },
  { id: 'fade', name: 'Focus Fade', description: 'Silky cinematic opacity cue', icon: '🎬' },
];

export const DEFAULT_CAPTION_SETTINGS: CaptionSettings = {
  enabled: true,
  styleId: 'aurora',
  animationId: 'pop',
  fontSize: 48,
  positionY: 70,
  wordsPerLine: 3,
  maxLines: 2,
  uppercase: true,
  autoEmoji: true,
  primaryColor: '#FFFFFF',
  activeColor: '#FF2E93',
  accentColor: '#00F0FF',
  showStroke: true,
  showBox: false,
  letterSpacing: 0.5,
};

export const DEFAULT_VISUAL_SETTINGS: VisualSettings = {
  aspectRatio: '9:16',
  cropMode: 'cover',
  focalX: 0.5,
  focalY: 0.45,
  zoom: 1,
  showProgressBar: true,
  progressBarColor: '#ff2e93',
  progressBarPosition: 'bottom',
  showHookBanner: true,
  hookDuration: 3.5,
  watermarkText: '',
  showWatermark: false,
  showSafeZones: false,
  colorGrade: 'vivid',
  showAudioVisualizer: true,
};

export const EMOJI_MAP: Record<string, string> = {
  money: '💸',
  cash: '💰',
  million: '🤑',
  rich: '💎',
  secret: '🤫',
  viral: '🔥',
  fire: '🔥',
  growth: '📈',
  grow: '📈',
  rocket: '🚀',
  launch: '🚀',
  fast: '⚡',
  speed: '⚡',
  ai: '🤖',
  future: '🔮',
  stop: '🛑',
  mistake: '⚠️',
  warning: '🚨',
  win: '🏆',
  winner: '🏆',
  game: '🎮',
  idea: '💡',
  mind: '🧠',
  brain: '🧠',
  focus: '🎯',
  hook: '🪝',
  attention: '👀',
  watch: '👀',
  video: '🎬',
  edit: '✂️',
  reel: '📱',
  reels: '📱',
  music: '🎵',
  sound: '🔊',
  energy: '⚡',
  power: '💪',
  gym: '🏋️',
  love: '❤️',
  heart: '❤️',
  star: '⭐',
  time: '⏱️',
  seconds: '⏱️',
  free: '🎁',
  hack: '🔓',
  unlock: '🔓',
  creator: '🎨',
  creators: '🎨',
  brand: '✨',
  magic: '✨',
  world: '🌍',
  build: '🛠️',
  code: '💻',
  app: '📲',
  phone: '📱',
  windows: '🪟',
  android: '🤖',
  hundred: '💯',
};

export const COLOR_GRADES: {
  id: VisualSettings['colorGrade'];
  name: string;
  filter: string;
}[] = [
  { id: 'none', name: 'Original', filter: 'none' },
  { id: 'vivid', name: 'Vivid Pop', filter: 'contrast(1.12) saturate(1.28) brightness(1.03)' },
  { id: 'cinematic', name: 'Cinema', filter: 'contrast(1.18) saturate(0.92) sepia(0.08)' },
  { id: 'cyber', name: 'Cyber Neon', filter: 'contrast(1.22) saturate(1.38) hue-rotate(-8deg)' },
  { id: 'warm', name: 'Golden Hour', filter: 'contrast(1.08) saturate(1.18) sepia(0.18) brightness(1.04)' },
  { id: 'noir', name: 'Noir B&W', filter: 'grayscale(1) contrast(1.32) brightness(0.98)' },
];

function buildWaveform(seed: number, count = 140): number[] {
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const wave =
      Math.abs(Math.sin(t * 21 + seed)) * 0.48 +
      Math.abs(Math.sin(t * 57 + seed * 1.9)) * 0.28 +
      Math.abs(Math.cos(t * 113 + seed * 0.7)) * 0.24;
    const burst = Math.sin(t * Math.PI * 5 + seed) > 0.55 ? 0.25 : 0;
    out.push(Math.min(1, Math.max(0.12, wave + burst)));
  }
  return out;
}

function wordsFromScript(script: string, startTime: number, endTime: number): CaptionWord[] {
  const tokens = script
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const total = Math.max(tokens.length, 1);
  const duration = Math.max(endTime - startTime, 2);
  const step = duration / total;
  return tokens.map((raw, idx) => {
    const clean = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
    const emoji = EMOJI_MAP[clean];
    const start = Number((startTime + idx * step).toFixed(2));
    const end = Number((startTime + (idx + 1) * step).toFixed(2));
    return {
      id: `w-${startTime}-${idx}`,
      text: raw,
      start,
      end,
      highlighted: Boolean(emoji) || raw.length >= 9 || idx % 7 === 0,
      emoji,
    };
  });
}

export interface DemoProjectPreset {
  id: string;
  label: string;
  subtitle: string;
  badge: string;
  gradient: string;
  source: VideoSource;
  clips: ReelClip[];
}

export const DEMO_PROJECTS: DemoProjectPreset[] = [
  {
    id: 'demo-real-youtube',
    label: 'Real Talking Video (Demo)',
    subtitle: 'Real voice + EXACT synced captions · 00:19',
    badge: 'REAL AUDIO',
    gradient: 'from-emerald-500/40 via-cyan-600/30 to-purple-600/30',
    source: {
      id: 'src-demo-real-yt',
      kind: 'youtube',
      title: 'Me at the zoo (Real Synced Demo)',
      author: 'jawed',
      duration: 19,
      width: 1920,
      height: 1080,
      remoteUrl: 'https://www.youtube.com/watch?v=jNQXAC9IVRw',
      youtubeId: 'jNQXAC9IVRw',
      thumbnailUrl: 'https://i.ytimg.com/vi/jNQXAC9IVRw/hqdefault.jpg',
      platform: 'Real YouTube Demo',
      captionSource: 'youtube-subs',
      waveform: buildWaveform(2.1, 120),
      hasRealAudio: true,
      corsRestricted: true,
    },
    clips: [
      {
        id: 'clip-real-yt-1',
        title: 'Live Synced Captions Demo',
        hookText: 'REAL VOICE + SYNCED CAPTIONS',
        start: 0,
        end: 19,
        viralScore: 98,
        hookScore: 97,
        pacingScore: 96,
        tags: ['Real Audio', 'Exact Sync'],
        reason: 'Real YouTube video with exact word-level synced captions overlaid live.',
        selectedForExport: true,
        description:
          'Watch how NexCut.io overlays animated synced captions directly on top of a real video with audible audio.',
        hashtags: ['#reels', '#shorts', '#nexcutio', '#captions', '#viral'],
        words: [
          ...wordsFromScript('All right, so here we are, in front of the elephants', 1.2, 3.36),
          ...wordsFromScript('the cool thing about these guys is that they have really...', 5.32, 7.97),
          ...wordsFromScript('really really long trunks', 7.97, 12.62),
          ...wordsFromScript("and that's cool", 12.62, 14.37),
          ...wordsFromScript('(baaaaaaaaaaahhh!!)', 14.42, 15.73),
          ...wordsFromScript("and that's pretty much all there is to say", 16.88, 18.88),
        ],
      },
    ],
  },
  {
    id: 'demo-real-mp4',
    label: 'Real MP4 Export Demo',
    subtitle: 'Real HD video · 1-Click Export · 00:05',
    badge: 'REAL MP4',
    gradient: 'from-cyan-500/40 via-blue-600/30 to-pink-600/30',
    source: {
      id: 'src-demo-real-mp4',
      kind: 'url',
      title: 'Bloom Nature 9:16 Vertical Reel (Real MP4)',
      author: 'MDN CC0 Sample',
      duration: 5,
      width: 960,
      height: 540,
      objectUrl: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
      remoteUrl: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
      platform: 'Direct MP4',
      waveform: buildWaveform(4.2, 100),
      hasRealAudio: false,
      corsRestricted: false,
    },
    clips: [
      {
        id: 'clip-real-mp4-1',
        title: 'Export Real 9:16 Clip',
        hookText: 'WATERMARK-FREE HD EXPORT',
        start: 0,
        end: 5,
        viralScore: 95,
        hookScore: 94,
        pacingScore: 96,
        tags: ['Real Video', 'Instant Export'],
        reason: 'CORS-enabled HD MP4 — test Fill/Blur BG reframing and click Render to download a real video!',
        selectedForExport: true,
        description: 'Real HD video rendered directly in your browser with animated captions & zero watermark.',
        hashtags: ['#reels', '#videoeditor', '#nexcutio', '#free'],
        words: wordsFromScript('Real HD video cropped to vertical nine sixteen with animated captions.', 0.2, 4.8),
      },
    ],
  },
  {
    id: 'demo-podcast',
    label: 'Creator Podcast (Mockup)',
    subtitle: 'Multi-clip timeline preview · 01:18',
    badge: '3 CUTS',
    gradient: 'from-fuchsia-600/40 via-purple-600/30 to-cyan-500/30',
    source: {
      id: 'src-demo-podcast',
      kind: 'demo',
      title: 'How Top Creators Turn 1 Podcast Into 25 Viral Reels',
      author: 'Studio Pulse Podcast',
      duration: 78,
      width: 1920,
      height: 1080,
      platform: 'Demo Studio',
      demoVariant: 'podcast',
      waveform: buildWaveform(1.4, 160),
      hasRealAudio: false,
    },
    clips: [
      {
        id: 'clip-pod-1',
        title: 'The 3-Second Hook Rule',
        hookText: 'STOP LOSING VIEWERS IN 3 SECONDS',
        start: 0,
        end: 22,
        viralScore: 97,
        hookScore: 99,
        pacingScore: 94,
        tags: ['Peak Energy', 'Punchy Hook', 'Viral Story'],
        reason: 'Strong opening contrast + fast cadence in the first 3 seconds.',
        selectedForExport: true,
        description:
          'Most creators spend hours editing a 20-minute video but lose 70% of viewers before second three. Here is the exact hook formula that flips retention.',
        hashtags: ['#reels', '#creatorstrategy', '#videoediting', '#nexcut', '#viralhooks'],
        words: wordsFromScript(
          'Stop losing viewers in the first three seconds. Every viral reel hits attention fast with bold energy, tight cuts, and animated captions that lock eyes on screen. When your story moves with music and rhythm, people watch until the very end and smash share.',
          0,
          22
        ),
      },
      {
        id: 'clip-pod-2',
        title: '1 Long Video = 25 Shorts',
        hookText: 'ONE VIDEO. TWENTY FIVE REELS.',
        start: 24,
        end: 50,
        viralScore: 93,
        hookScore: 91,
        pacingScore: 95,
        tags: ['Growth Hack', 'High Retention'],
        reason: 'Actionable math + clear before/after creator workflow.',
        selectedForExport: true,
        description:
          'Never post once and vanish. Slice your long podcast into bite-sized vertical moments that compound across Reels, Shorts, and TikTok.',
        hashtags: ['#contentrepurposing', '#shorts', '#tiktokgrowth', '#podcastclips'],
        words: wordsFromScript(
          'Smart creators never film from zero every single day. Take one long video, unlock your best energy spikes, cut clean vertical clips, and drop custom caption styles with neon motion. Suddenly one hour of recording becomes a full month of unstoppable growth.',
          24,
          50
        ),
      },
      {
        id: 'clip-pod-3',
        title: 'Why Captions Win on Mute',
        hookText: '80% WATCH ON MUTE',
        start: 52,
        end: 76,
        viralScore: 89,
        hookScore: 88,
        pacingScore: 90,
        tags: ['Pro Tip', 'Save-Worthy'],
        reason: 'Memorable statistic with instant visual payoff.',
        selectedForExport: false,
        description:
          'Dynamic word-by-word captions lift watch time dramatically on mobile feeds where viewers start muted.',
        hashtags: ['#captions', '#editingtips', '#socialmediamarketing', '#nexcutio'],
        words: wordsFromScript(
          'Here is the secret nobody talks about. Most people scroll their phone with the sound off. Animated captions turn silence into magic, highlight every power word, and build instant brand recognition across Android and Windows feeds.',
          52,
          76
        ),
      },
    ],
  },
  {
    id: 'demo-tech',
    label: 'AI Tech Breakdown',
    subtitle: '2 punchy clips · 00:54',
    badge: '95 VIRAL',
    gradient: 'from-cyan-500/40 via-blue-600/30 to-violet-600/30',
    source: {
      id: 'src-demo-tech',
      kind: 'demo',
      title: '5 Future Creator Apps Changing Video Editing Forever',
      author: 'Volt Labs',
      duration: 54,
      width: 1920,
      height: 1080,
      platform: 'Demo Studio',
      demoVariant: 'tech',
      waveform: buildWaveform(4.2, 140),
      hasRealAudio: false,
    },
    clips: [
      {
        id: 'clip-tech-1',
        title: 'Zero-Wait Editing in Browser',
        hookText: 'EDIT 9:16 REELS ANYWHERE',
        start: 0,
        end: 25,
        viralScore: 95,
        hookScore: 96,
        pacingScore: 92,
        tags: ['AI Future', 'Fast Cut'],
        reason: 'Bold product statement with crisp tech pacing.',
        selectedForExport: true,
        description: 'Cut vertical reels directly in your browser on Windows or Android with zero heavy installs.',
        hashtags: ['#ai', '#techtok', '#videoeditor', '#creatorworkflow'],
        words: wordsFromScript(
          'The future of video editing runs right inside your browser. No bloated desktop installers, no waiting in slow queues. Drop a clip, pick a killer gradient caption style, dial the animation speed, and export vertical reels ready to launch worldwide.',
          0,
          25
        ),
      },
      {
        id: 'clip-tech-2',
        title: 'Build Your Signature Look',
        hookText: 'MAKE EVERY REEL INSTANTLY YOURS',
        start: 27,
        end: 52,
        viralScore: 91,
        hookScore: 90,
        pacingScore: 93,
        tags: ['Brand Kit', 'Design'],
        reason: 'Aspirational creator identity takeaway.',
        selectedForExport: true,
        description: 'Consistent fonts, brand colors, and kinetic animation make audiences recognize your reels before they hear a word.',
        hashtags: ['#branding', '#design', '#reelseditor', '#nexcut'],
        words: wordsFromScript(
          'Your caption style is your visual signature. Lock your brand kit colors, save your favorite pop bounce animation, and frame every speaker dead center so viewers stop scrolling the second your reel hits their screen.',
          27,
          52
        ),
      },
    ],
  },
  {
    id: 'demo-fitness',
    label: 'High-Energy Mindset',
    subtitle: '2 intense clips · 00:48',
    badge: '94 VIRAL',
    gradient: 'from-amber-500/40 via-rose-600/30 to-purple-700/30',
    source: {
      id: 'src-demo-fitness',
      kind: 'demo',
      title: '60 Seconds That Rewire Your Morning Focus & Energy',
      author: 'Apex Motion',
      duration: 48,
      width: 1920,
      height: 1080,
      platform: 'Demo Studio',
      demoVariant: 'fitness',
      waveform: buildWaveform(7.8, 120),
      hasRealAudio: false,
    },
    clips: [
      {
        id: 'clip-fit-1',
        title: 'Win the First 10 Minutes',
        hookText: 'WIN YOUR MORNING. WIN THE DAY.',
        start: 0,
        end: 24,
        viralScore: 94,
        hookScore: 95,
        pacingScore: 96,
        tags: ['High Energy', 'Shareable'],
        reason: 'Punchy rhythmic cadence great for bold pop captions.',
        selectedForExport: true,
        description: 'Small daily focus habits compound into unstoppable momentum.',
        hashtags: ['#mindset', '#focus', '#motivation', '#gymtok'],
        words: wordsFromScript(
          'Stop giving your first ten minutes to random noise. Build relentless momentum with focus, deep energy, and zero hesitation. Every single win starts before the world wakes up and watches what you built.',
          0,
          24
        ),
      },
      {
        id: 'clip-fit-2',
        title: 'Consistency Beats Talent',
        hookText: 'SHOW UP EVERY SINGLE DAY',
        start: 25,
        end: 47,
        viralScore: 90,
        hookScore: 89,
        pacingScore: 91,
        tags: ['Quote Clip', 'Loopable'],
        reason: 'Classic loopable ending that drives replays.',
        selectedForExport: false,
        description: 'A clean loopable mindset reel designed for maximum replays.',
        hashtags: ['#consistency', '#discipline', '#shorts', '#dailyhabits'],
        words: wordsFromScript(
          'Talent opens the door, but consistency keeps the fire alive. Post fast, learn faster, tighten every cut, and never stop shipping your boldest ideas into the world.',
          25,
          47
        ),
      },
    ],
  },
];
