import React from 'react';
import { Film, Flame, Play, Trash2, X } from 'lucide-react';
import { SavedProject } from '../utils/credits';
import { formatTimeShort } from '../utils/audioAnalyzer';

interface GalleryViewProps {
  open: boolean;
  projects: SavedProject[];
  onClose: () => void;
  onOpenProject: (project: SavedProject) => void;
  onDeleteProject: (id: string) => void;
}

export const GalleryView: React.FC<GalleryViewProps> = ({
  open,
  projects,
  onClose,
  onOpenProject,
  onDeleteProject,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="nx-glow-card w-full max-w-4xl max-h-[88vh] flex flex-col p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/10">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-mono uppercase tracking-widest text-cyan-300">
              <Film className="h-3.5 w-3.5" /> Project Gallery
            </span>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-white">
              Your Saved <span className="nx-gradient-text">Reel Batches</span>
            </h2>
            <p className="text-xs text-white/55 mt-0.5">
              Jump straight back into any previous video's viral cuts &amp; synced captions.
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

        <div className="flex-1 overflow-y-auto nx-scroll pt-4">
          {projects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.03] p-10 text-center space-y-2">
              <Film className="h-8 w-8 text-white/30 mx-auto" />
              <div className="text-sm font-bold text-white/80">No saved projects yet</div>
              <p className="text-xs text-white/50">
                Paste a link or upload a video — every project auto-saves here like OpusClip!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="group rounded-2xl border border-white/10 bg-white/[0.04] hover:border-cyan-400/45 overflow-hidden transition flex flex-col"
                >
                  <div className="relative aspect-video bg-gradient-to-br from-pink-500/25 via-purple-600/25 to-cyan-500/25 overflow-hidden">
                    {p.thumbnailUrl ? (
                      <img
                        src={p.thumbnailUrl}
                        alt={p.title}
                        className="h-full w-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center">
                        <Film className="h-9 w-9 text-white/40" />
                      </div>
                    )}
                    <span className="absolute top-2 left-2 inline-flex items-center gap-0.5 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-mono font-bold text-lime-300">
                      <Flame className="h-3 w-3 text-amber-400" /> {p.topViralScore}
                    </span>
                    <span className="absolute bottom-2 right-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-mono text-white/85">
                      {formatTimeShort(p.duration)}
                    </span>
                  </div>

                  <div className="p-3.5 flex-1 flex flex-col gap-2">
                    <div className="text-xs font-bold text-white line-clamp-2 leading-snug">
                      {p.title}
                    </div>
                    <div className="text-[10px] font-mono text-white/45">
                      {p.clipCount} clips · {p.platform}
                    </div>

                    <div className="mt-auto pt-2 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenProject(p)}
                        className="nx-gradient-btn flex-1 rounded-xl py-2 text-[11px] font-extrabold text-white inline-flex items-center justify-center gap-1"
                      >
                        <Play className="h-3 w-3 fill-current" /> Open Clips
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProject(p.id)}
                        className="rounded-xl border border-white/10 bg-white/5 hover:bg-rose-500/20 hover:text-rose-200 p-2 text-white/55 transition"
                        title="Delete saved project"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
