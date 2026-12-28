import React, { useState } from 'react';
import { Crown, LogOut, Sparkles, User, X, Zap } from 'lucide-react';
import { PLAN_TIERS } from '../config';
import { UserAccount } from '../utils/credits';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  account: UserAccount;
  onUpdateAccount: (next: UserAccount) => void;
  onOpenPricing: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  onClose,
  account,
  onUpdateAccount,
  onOpenPricing,
}) => {
  const [name, setName] = useState(account.isGuest ? '' : account.name);
  const [email, setEmail] = useState(account.email || '');

  if (!open) return null;

  const tier = PLAN_TIERS.find((p) => p.id === account.planId) ?? PLAN_TIERS[0];
  const pct = Math.min(100, Math.round((account.creditsRemaining / Math.max(1, account.creditsTotal)) * 100));

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    onUpdateAccount({
      ...account,
      name: name.trim() || email.split('@')[0],
      email: email.trim(),
      isGuest: false,
    });
    onClose();
  };

  const handleResetDemo = () => {
    onUpdateAccount({
      ...account,
      name: 'Creator Guest',
      email: '',
      isGuest: true,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        className="nx-glow-card w-full max-w-md p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-mono uppercase tracking-widest text-cyan-300">
              <User className="h-3.5 w-3.5" /> Creator Account
            </span>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-white">
              {account.isGuest ? 'Save Your' : 'Welcome,'}{' '}
              <span className="nx-gradient-text">
                {account.isGuest ? 'Studio Profile' : account.name}
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-white/60 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Credit Balance Meter */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-white inline-flex items-center gap-1.5">
              <Zap className="h-4 w-4 text-amber-300" /> {tier.name} Plan
            </span>
            <span className="font-mono font-bold text-cyan-300">
              {account.creditsRemaining} / {account.creditsTotal} min
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${pct}%`,
                background: 'linear-gradient(90deg, var(--nx-c1), var(--nx-c2), var(--nx-c3))',
              }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] text-white/50">
            <span>Auto-refreshes monthly</span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPricing();
              }}
              className="text-pink-300 hover:text-pink-200 font-bold inline-flex items-center gap-1"
            >
              <Crown className="h-3 w-3" /> View Plans
            </button>
          </div>
        </div>

        {/* Local / Supabase-Ready Profile Sign-In */}
        <form onSubmit={handleSaveProfile} className="space-y-3">
          <div>
            <label className="text-[11px] font-mono uppercase text-white/50 block mb-1">
              Creator Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Rahul Creates"
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
            />
          </div>
          <div>
            <label className="text-[11px] font-mono uppercase text-white/50 block mb-1">
              Email (for cloud sync &amp; early access)
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              className="nx-gradient-btn flex-1 rounded-xl py-2.5 text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {account.isGuest ? 'Create Free Profile' : 'Update Profile'}
            </button>
            {!account.isGuest && (
              <button
                type="button"
                onClick={handleResetDemo}
                className="rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 px-3 py-2.5 text-xs text-white/70 inline-flex items-center gap-1"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </form>

        <p className="text-[10px] text-white/45 text-center leading-relaxed">
          Stored privately on this device right now. Ready for instant Supabase Google Auth sync whenever enabled.
        </p>
      </div>
    </div>
  );
};
