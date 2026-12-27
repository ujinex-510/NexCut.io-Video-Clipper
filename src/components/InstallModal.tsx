import React from 'react';
import { CheckCircle2, Download, Monitor, Smartphone, Sparkles, X } from 'lucide-react';
import { PlatformInfo } from '../types';

interface InstallModalProps {
  open: boolean;
  onClose: () => void;
  platform: PlatformInfo;
  canInstallPrompt: boolean;
  onTriggerInstall: () => Promise<boolean>;
}

export const InstallModal: React.FC<InstallModalProps> = ({
  open,
  onClose,
  platform,
  canInstallPrompt,
  onTriggerInstall,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        className="nx-glow-card w-full max-w-lg p-6 sm:p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-mono uppercase tracking-widest text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" /> Cross-Platform PWA
            </span>
            <h2 className="mt-3 font-display text-2xl font-extrabold text-white">
              Install <span className="nx-gradient-text">NexCut.io</span>
            </h2>
            <p className="mt-1 text-sm text-white/65">
              Native-feel app for both Android phones and Windows PCs — offline ready, zero store delays.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-white/60 hover:bg-white/10 hover:text-white transition"
            aria-label="Close install modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {platform.isStandalone ? (
          <div className="mt-5 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4 flex items-center gap-3 text-emerald-200 text-sm">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
            You are already running NexCut.io as an installed app!
          </div>
        ) : (
          <>
            {canInstallPrompt && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await onTriggerInstall();
                  if (ok) onClose();
                }}
                className="nx-gradient-btn mt-5 w-full rounded-2xl py-3.5 px-5 font-bold text-white flex items-center justify-center gap-2 text-sm sm:text-base"
              >
                <Download className="h-5 w-5" /> Install App Now (1-Click)
              </button>
            )}

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div
                className={`rounded-2xl p-4 border transition ${
                  platform.isAndroid
                    ? 'border-cyan-400/50 bg-cyan-500/10'
                    : 'border-white/10 bg-white/5'
                }`}
              >
                <div className="flex items-center gap-2 text-white font-bold text-sm">
                  <Smartphone className="h-4 w-4 text-cyan-300" />
                  Android App
                  {platform.isAndroid && (
                    <span className="ml-auto text-[10px] font-mono bg-cyan-400/20 text-cyan-200 px-1.5 py-0.5 rounded">
                      DETECTED
                    </span>
                  )}
                </div>
                <ol className="mt-2.5 space-y-1.5 text-xs text-white/70 list-decimal list-inside">
                  <li>Open NexCut.io in Chrome or Edge</li>
                  <li>Tap menu (⋮) in the top right</li>
                  <li>Tap <strong className="text-white">Add to Home Screen</strong> or <strong className="text-white">Install app</strong></li>
                </ol>
              </div>

              <div
                className={`rounded-2xl p-4 border transition ${
                  platform.isWindows
                    ? 'border-pink-400/50 bg-pink-500/10'
                    : 'border-white/10 bg-white/5'
                }`}
              >
                <div className="flex items-center gap-2 text-white font-bold text-sm">
                  <Monitor className="h-4 w-4 text-pink-300" />
                  Windows PC App
                  {platform.isWindows && (
                    <span className="ml-auto text-[10px] font-mono bg-pink-400/20 text-pink-200 px-1.5 py-0.5 rounded">
                      DETECTED
                    </span>
                  )}
                </div>
                <ol className="mt-2.5 space-y-1.5 text-xs text-white/70 list-decimal list-inside">
                  <li>Open NexCut.io in Edge or Chrome</li>
                  <li>Click the install icon in the address bar</li>
                  <li>Pin NexCut.io to your Taskbar & Start Menu</li>
                </ol>
              </div>
            </div>
          </>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/45">
          <span>Full keyboard shortcuts on Windows · Touch studio on Android</span>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white underline underline-offset-4"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
