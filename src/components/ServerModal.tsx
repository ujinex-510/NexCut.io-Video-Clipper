import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Loader2,
  Server,
  Sparkles,
  Terminal,
  X,
  XCircle,
} from 'lucide-react';
import {
  ServerHealth,
  checkServerHealth,
  getSavedServerUrl,
  saveServerUrl,
} from '../utils/serverApi';

interface ServerModalProps {
  open: boolean;
  onClose: () => void;
  onHealthChange?: (health: ServerHealth | null) => void;
}

export const ServerModal: React.FC<ServerModalProps> = ({ open, onClose, onHealthChange }) => {
  const [url, setUrl] = useState(() => getSavedServerUrl());
  const [testing, setTesting] = useState(false);
  const [health, setHealth] = useState<ServerHealth | null>(null);
  const [tested, setTested] = useState(false);

  useEffect(() => {
    if (!open) return;
    setUrl(getSavedServerUrl());
    void testConnection(getSavedServerUrl());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const testConnection = async (target: string) => {
    setTesting(true);
    setTested(false);
    const res = await checkServerHealth(target, 2500);
    setHealth(res);
    setTested(true);
    setTesting(false);
    onHealthChange?.(res);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    saveServerUrl(url);
    await testConnection(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        className="nx-glow-card w-full max-w-lg max-h-[90vh] overflow-y-auto nx-scroll p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-500/15 border border-cyan-400/30 px-3 py-1 text-[10px] font-mono uppercase tracking-widest text-cyan-200">
              <Cloud className="h-3.5 w-3.5" /> Low-Data Link Engine
            </span>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-white">
              Direct Link <span className="nx-gradient-text">Cutter Server</span>
            </h2>
            <p className="mt-1 text-xs text-white/65 leading-relaxed">
              Paste any YouTube / Shorts / Instagram / TikTok link — the server fetches real captions &amp; cuts{' '}
              <strong className="text-white">only the small 20–30s clip</strong> with burned-in captions &amp; audible audio. Saves storage &amp; mobile data!
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-white/60 hover:bg-white/10 hover:text-white transition"
            aria-label="Close server settings"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Server URL Form */}
        <form onSubmit={handleSave} className="space-y-2.5">
          <label className="text-[11px] font-mono uppercase tracking-wider text-white/55 block">
            Backend Server URL
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://nexcut-link-engine.onrender.com"
              className="flex-1 rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-xs font-mono text-white outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={testing}
              className="nx-gradient-btn rounded-xl px-4 py-2.5 text-xs font-extrabold text-white inline-flex items-center gap-1.5 shrink-0"
            >
              {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Server className="h-3.5 w-3.5" />}
              Connect
            </button>
          </div>
        </form>

        {/* Connection Status */}
        {tested && (
          <div
            className={`rounded-2xl border p-3.5 text-xs flex items-start gap-2.5 ${
              health?.ok
                ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-100'
                : 'border-amber-400/35 bg-amber-500/10 text-amber-100'
            }`}
          >
            {health?.ok ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              {health?.ok ? (
                <>
                  <div className="font-bold text-emerald-200">Connected &amp; Ready!</div>
                  <div className="text-[11px] font-mono text-white/70">
                    yt-dlp: {health.ytdlp ? '✓' : '✗'} · ffmpeg: {health.ffmpeg ? '✓' : '✗'} · server Whisper: {health.serverWhisper ? '✓' : 'Optional'}
                  </div>
                </>
              ) : (
                <>
                  <div className="font-bold text-amber-200">No Link Engine reachable at this URL yet.</div>
                  <div className="text-[11px] text-amber-100/80">
                    Deploy the free Docker server from your repo in 2 minutes (steps below) — then paste that URL above!
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Free Cloud Setup Guide */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 space-y-3 text-xs">
          <div className="font-bold text-white inline-flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-pink-400" /> Free 2-Minute Cloud Setup (Render)
          </div>
          <ol className="list-decimal list-inside space-y-1.5 text-white/75 leading-relaxed">
            <li>Go to <strong className="text-cyan-300">render.com</strong> &amp; sign in with GitHub</li>
            <li>Click <strong className="text-white">New → Blueprint</strong> and pick <code className="font-mono text-pink-200">NexCut.io-Video-Clipper</code></li>
            <li>Render reads <code className="font-mono text-cyan-200">render.yaml</code> automatically (free tier!)</li>
            <li>Copy your live <code className="font-mono text-emerald-200">https://...onrender.com</code> URL &amp; paste it above</li>
          </ol>

          <div className="pt-2 border-t border-white/10">
            <div className="text-[10px] font-mono uppercase tracking-wider text-white/45 mb-1.5 inline-flex items-center gap-1">
              <Terminal className="h-3 w-3" /> Or Run Locally on PC (needs yt-dlp &amp; ffmpeg)
            </div>
            <code className="block rounded-xl bg-black/60 border border-white/10 px-3 py-2 font-mono text-[11px] text-cyan-200">
              npm run server
            </code>
          </div>
        </div>
      </div>
    </div>
  );
};
