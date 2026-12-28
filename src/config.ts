/**
 * NexCut.io launch configuration.
 * Keep watermarkEnabled & proPaywallEnabled false while growing visitors!
 * Flip these flags later when ready to enable branding/subscriptions (Razorpay-ready).
 */
export const APP_CONFIG = {
  appName: 'NexCut.io',
  version: '2.0.0',
  watermarkEnabled: false,
  defaultWatermarkText: '',
  proPaywallEnabled: false,
  razorpayEnabled: false, // Turn on once Razorpay keys are configured
  companionServerUrl: 'https://grand-usr-covering-burner.trycloudflare.com',
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
} as const;

export interface PlanTier {
  id: 'free' | 'starter' | 'creator' | 'pro';
  name: string;
  priceInr: number;
  priceUsd: string;
  minutesPerMonth: number;
  maxResolution: '720p' | '1080p';
  badge?: string;
  tagline: string;
  features: string[];
  accentGradient: string;
}

export const PLAN_TIERS: PlanTier[] = [
  {
    id: 'free',
    name: 'Free Beta',
    priceInr: 0,
    priceUsd: '$0',
    minutesPerMonth: 15,
    maxResolution: '720p',
    tagline: 'Test NexCut.io with zero risk',
    accentGradient: 'from-slate-500/30 to-cyan-500/20',
    features: [
      '15 video minutes / month',
      'No watermark during Beta launch',
      'All 10 caption styles & 8 animations',
      'Auto-captions from links & uploads',
      'Android & Windows app access',
    ],
  },
  {
    id: 'starter',
    name: 'Starter',
    priceInr: 99,
    priceUsd: '$1.99',
    minutesPerMonth: 120,
    maxResolution: '1080p',
    badge: 'BEST VALUE',
    tagline: 'For consistent Reels & Shorts creators',
    accentGradient: 'from-pink-500/35 via-purple-500/25 to-cyan-500/25',
    features: [
      '120 video minutes / month',
      '1080p HD watermark-free MP4 exports',
      'AI Viral Moment Curator (Llama 3.3)',
      'Hindi, Hinglish & English captions',
      'Unused minute rollover (up to 30 days)',
    ],
  },
  {
    id: 'creator',
    name: 'Creator',
    priceInr: 299,
    priceUsd: '$4.99',
    minutesPerMonth: 400,
    maxResolution: '1080p',
    badge: 'MOST POPULAR',
    tagline: 'OpusClip power at 1/5th the price',
    accentGradient: 'from-cyan-500/35 via-indigo-500/25 to-fuchsia-500/25',
    features: [
      '400 video minutes / month',
      'Priority cloud rendering queue',
      '12-language instant caption translation',
      'Custom Brand Kit & saved templates',
      'Project Gallery & batch export queue',
    ],
  },
  {
    id: 'pro',
    name: 'Pro Studio',
    priceInr: 699,
    priceUsd: '$9.99',
    minutesPerMonth: 1200,
    maxResolution: '1080p',
    tagline: 'For agencies, podcasters & clipping teams',
    accentGradient: 'from-amber-500/35 via-rose-500/25 to-purple-500/25',
    features: [
      '1,200 video minutes / month',
      'Fastest dedicated worker lane',
      'Proxy-backed YouTube & stream imports',
      'Multi-language subtitle exports (.SRT/.VTT)',
      'Early access to active face-tracking',
    ],
  },
];
