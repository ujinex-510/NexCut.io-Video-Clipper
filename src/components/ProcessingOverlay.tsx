import React from 'react';
import { CheckCircle2, Film, Flame, Loader2, Sparkles, Wand2 } from 'lucide-react';

interface ProcessingOverlayProps {
  open: boolean;
  statusText: string;
  stageIndex: number; // 0..3
}

const STAGES = [
  { label: 'Reading Video & Audio', sub: 'Extracting metadata & energy map', icon: Film },
  { label: 'Syncing Captions', sub: 'Pulling real word-level timestamps', icon: Sparkles },
  { label: 'AI Picking Viral Hooks', sub: 'Scoring standalone reel moments', icon: Flame },
  { label: 'Opening Studio', sub: 'Preparing vertical 9:16 timeline', icon: Wand2 },
];

export const ProcessingOverlay: React.FC<ProcessingOverlayProps> = ({
  open,
  statusText,
  stageIndex,
}) => {
  if (!open) return null;

  const pct = Math.min(96, Math.max(12, Math.round(((stageIndex + 0.65) / STAGES.length) * 100)));

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/82 backdrop-blur-xl p-4">
      <div className="nx-glow-card w-full max-w-md p-6 sm:p-7 space-y-5 shadow-2xl">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500/25 via-purple-500/25 to-cyan-500/25 ring-1 ring-white/20 shadow-[0_0_40px_rgba(255,46,147,0.4)]">
            <Loader2 className="h-7 w-7 animate-spin text-cyan-300" />
          </div>
          <h2 className="font-display text-2xl font-extrabold text-white">
            Building Your <span className="nx-gradient-text">Viral Reels</span>
          </h2>
          <p className="text-xs text-white/60 font-mono">{statusText || 'Processing...'}</p>
        </div>

        {/* Gradient Progress Bar */}
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${pct}%`,
              background: 'linear-gradient(90deg, var(--nx-c1), var(--nx-c2), var(--nx-c3))',
            }}
          />
        </div>

        {/* 4 Pipeline Stages */}
        <div className="space-y-2.5">
          {STAGES.map((st, idx) => {
            const Icon = st.icon;
            const done = idx < stageIndex;
            const active = idx === stageIndex;
            return (
              <div
                key={st.label}
                className={`flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 transition-all ${
                  active
                    ? 'border-cyan-400/55 bg-cyan-500/12 shadow-[0_0_24px_-10px_rgba(0,240,255,0.6)]'
                    : done
                    ? 'border-emerald-400/30 bg-emerald-500/10 opacity-90'
                    : 'border-white/[0.06] bg-white/[0.02] opacity-45'
                }`}
              >
                <span className="shrink-0">
                  {done ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-300" />
                  ) : active ? (
                    <Loader2 className="h-5 w-5 animate-spin text-cyan-300" />
                  ) : (
                    <Icon className="h-5 w-5 text-white/40" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">{st.label}</div>
                  <div className="text-[10px] text-white/55 truncate">{st.sub}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
