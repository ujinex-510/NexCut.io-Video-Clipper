import { PLAN_TIERS, PlanTier } from '../config';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  planId: PlanTier['id'];
  creditsRemaining: number; // minutes remaining this month
  creditsTotal: number;
  resetDate: string; // ISO date
  waitlistPlan?: PlanTier['id'];
  isGuest: boolean;
}

const ACCOUNT_KEY = 'nexcut-account-v1';
const GALLERY_KEY = 'nexcut-gallery-v1';

export interface SavedProject {
  id: string;
  title: string;
  platform: string;
  duration: number;
  clipCount: number;
  topViralScore: number;
  thumbnailUrl?: string;
  remoteUrl?: string;
  createdAt: string;
  captionSource?: string;
  // Snapshot of clips so clicking opens them right back into Studio!
  clipsJson: string;
}

function nextMonthIso(): string {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  return d.toISOString();
}

export function loadAccount(): UserAccount {
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserAccount;
      if (parsed && typeof parsed.creditsRemaining === 'number') {
        // Monthly auto-refresh
        if (parsed.resetDate && new Date(parsed.resetDate).getTime() < Date.now()) {
          const tier = PLAN_TIERS.find((p) => p.id === parsed.planId) ?? PLAN_TIERS[0];
          const refreshed: UserAccount = {
            ...parsed,
            creditsRemaining: tier.minutesPerMonth,
            creditsTotal: tier.minutesPerMonth,
            resetDate: nextMonthIso(),
          };
          saveAccount(refreshed);
          return refreshed;
        }
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  const freeTier = PLAN_TIERS[0];
  const guest: UserAccount = {
    id: `guest-${Date.now().toString(36)}`,
    name: 'Creator Guest',
    email: '',
    planId: 'free',
    creditsRemaining: freeTier.minutesPerMonth,
    creditsTotal: freeTier.minutesPerMonth,
    resetDate: nextMonthIso(),
    isGuest: true,
  };
  saveAccount(guest);
  return guest;
}

export function saveAccount(account: UserAccount) {
  try {
    localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
  } catch {
    // ignore
  }
}

export function deductCredits(account: UserAccount, minutes: number): UserAccount {
  const used = Math.max(1, Math.ceil(minutes));
  const next: UserAccount = {
    ...account,
    creditsRemaining: Math.max(0, account.creditsRemaining - used),
  };
  saveAccount(next);
  return next;
}

export function refundCredits(account: UserAccount, minutes: number): UserAccount {
  const refund = Math.max(1, Math.ceil(minutes));
  const next: UserAccount = {
    ...account,
    creditsRemaining: Math.min(account.creditsTotal, account.creditsRemaining + refund),
  };
  saveAccount(next);
  return next;
}

export function loadGallery(): SavedProject[] {
  try {
    const raw = localStorage.getItem(GALLERY_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as SavedProject[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveProjectToGallery(project: SavedProject): SavedProject[] {
  const existing = loadGallery().filter((p) => p.id !== project.id && p.title !== project.title);
  const next = [project, ...existing].slice(0, 20);
  try {
    localStorage.setItem(GALLERY_KEY, JSON.stringify(next));
  } catch {
    // Keep gallery resilient if quota is tight
  }
  return next;
}

export function deleteProjectFromGallery(id: string): SavedProject[] {
  const next = loadGallery().filter((p) => p.id !== id);
  try {
    localStorage.setItem(GALLERY_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
