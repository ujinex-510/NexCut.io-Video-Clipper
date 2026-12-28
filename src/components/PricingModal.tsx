import React from 'react';
import { Check, Crown, Sparkles, X, Zap } from 'lucide-react';
import { PLAN_TIERS, PlanTier } from '../config';
import { UserAccount } from '../utils/credits';

interface PricingModalProps {
  open: boolean;
  onClose: () => void;
  account: UserAccount;
  onJoinWaitlist: (planId: PlanTier['id']) => void;
}

export const PricingModal: React.FC<PricingModalProps> = ({
  open,
  onClose,
  account,
  onJoinWaitlist,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-md p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="nx-glow-card w-full max-w-5xl max-h-[92vh] overflow-y-auto nx-scroll p-5 sm:p-7 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-400/30 px-3 py-1 text-[10px] font-mono uppercase tracking-widest text-amber-200">
              <Crown className="h-3.5 w-3.5" /> Affordable OpusClip Alternative
            </span>
            <h2 className="mt-2 font-display text-2xl sm:text-4xl font-extrabold text-white">
              Simple Creator <span className="nx-gradient-text">Plans</span>
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-white/65 max-w-2xl">
              Designed to be affordable for everyone — starting at just <strong className="text-white">₹99/mo</strong> (less than 1/10th of OpusClip). Online UPI / Razorpay checkout launches soon; enjoy <strong className="text-emerald-300">Free Beta (no watermark)</strong> right now!
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-white/60 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Plans Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {PLAN_TIERS.map((tier) => {
            const isCurrent = account.planId === tier.id;
            const isWaitlisted = account.waitlistPlan === tier.id;
            return (
              <div
                key={tier.id}
                className={`relative rounded-3xl border p-5 flex flex-col bg-gradient-to-br ${tier.accentGradient} ${
                  tier.badge === 'MOST POPULAR'
                    ? 'border-cyan-400/60 shadow-[0_0_40px_-14px_rgba(0,240,255,0.55)]'
                    : 'border-white/12'
                }`}
              >
                {tier.badge && (
                  <span className="absolute -top-2.5 right-4 rounded-full bg-white text-black px-2.5 py-0.5 text-[9px] font-mono font-extrabold tracking-wider shadow">
                    {tier.badge}
                  </span>
                )}

                <div className="text-sm font-display font-extrabold text-white">{tier.name}</div>
                <p className="text-[11px] text-white/60 mt-0.5">{tier.tagline}</p>

                <div className="mt-4 flex items-baseline gap-1.5">
                  <span className="font-display text-3xl font-extrabold text-white">
                    ₹{tier.priceInr}
                  </span>
                  <span className="text-xs text-white/55 font-mono">/mo</span>
                  <span className="ml-auto text-[10px] font-mono text-white/50">
                    ({tier.priceUsd})
                  </span>
                </div>

                <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-black/40 border border-white/10 px-2.5 py-1 text-[10px] font-mono text-cyan-200 w-fit">
                  <Zap className="h-3 w-3 text-amber-300" /> {tier.minutesPerMonth} mins · {tier.maxResolution}
                </div>

                <ul className="mt-4 space-y-2 text-xs text-white/80 flex-1">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="h-3.5 w-3.5 text-emerald-300 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  disabled={isCurrent}
                  onClick={() => onJoinWaitlist(tier.id)}
                  className={`mt-5 w-full rounded-xl py-2.5 text-xs font-extrabold transition ${
                    isCurrent
                      ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 cursor-default'
                      : isWaitlisted
                      ? 'bg-white/20 border border-cyan-300/60 text-cyan-100'
                      : 'nx-gradient-btn text-white'
                  }`}
                >
                  {isCurrent
                    ? 'Active Plan'
                    : isWaitlisted
                    ? '✓ Early Access Saved'
                    : 'Notify Me (UPI Soon)'}
                </button>
              </div>
            );
          })}
        </div>

        {/* Honest Razorpay note */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs text-white/65 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-pink-400" />
            <span>
              Payments (UPI / GPay / PhonePe / Cards via Razorpay) are coming soon — <strong className="text-white">no card required right now</strong>.
            </span>
          </span>
          <span className="font-mono text-[10px] text-emerald-300">
            Credits left: {account.creditsRemaining} / {account.creditsTotal} min
          </span>
        </div>
      </div>
    </div>
  );
};
