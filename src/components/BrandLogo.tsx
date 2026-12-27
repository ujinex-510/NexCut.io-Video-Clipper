import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  onClick?: () => void;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, onClick }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group inline-flex items-center gap-2.5 focus:outline-none select-none"
      aria-label="NexCut.io Home"
    >
      <span className="relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#0e0920] to-[#050b16] p-1 shadow-[0_0_24px_rgba(255,46,147,0.35)] ring-1 ring-white/15 transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3">
        <span
          className="absolute inset-0 rounded-xl opacity-55 blur-md transition-opacity duration-300 group-hover:opacity-90"
          style={{
            background: 'linear-gradient(135deg, var(--nx-c1), var(--nx-c2), var(--nx-c3))',
          }}
        />
        <svg viewBox="0 0 64 64" className="relative h-full w-full">
          <defs>
            <linearGradient id="nxLogoA" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--nx-c4)" />
              <stop offset="55%" stopColor="var(--nx-c1)" />
              <stop offset="100%" stopColor="var(--nx-c2)" />
            </linearGradient>
            <linearGradient id="nxLogoB" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="var(--nx-c1)" />
              <stop offset="55%" stopColor="var(--nx-c2)" />
              <stop offset="100%" stopColor="var(--nx-c3)" />
            </linearGradient>
          </defs>
          <path d="M12 16 L29 32 L12 48 L12 38 L18 32 L12 26 Z" fill="url(#nxLogoA)" />
          <path d="M52 16 L35 32 L52 48 L52 38 L46 32 L52 26 Z" fill="url(#nxLogoB)" />
          <path d="M32 9 L36 30 L32 55 L28 30 Z" fill="#ffffff" />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col items-start leading-none">
          <span className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-white">
            Nex<span className="nx-gradient-text">Cut</span>
            <span className="text-white/55 font-mono text-xs sm:text-sm font-bold ml-0.5">.io</span>
          </span>
          <span className="text-[9px] font-mono uppercase tracking-[0.22em] text-white/45 hidden sm:block mt-0.5">
            Reel Studio
          </span>
        </span>
      )}
    </button>
  );
};
