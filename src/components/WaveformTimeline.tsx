import React, { useRef, useState } from 'react';
import { Scissors, ZoomIn, ZoomOut } from 'lucide-react';
import { ReelClip } from '../types';
import { formatTimePrecise } from '../utils/audioAnalyzer';

interface WaveformTimelineProps {
  waveform: number[];
  duration: number;
  currentTime: number;
  clip: ReelClip;
  onSeek: (time: number) => void;
  onTrimChange: (start: number, end: number) => void;
  onSplitAtPlayhead: () => void;
}

export const WaveformTimeline: React.FC<WaveformTimelineProps> = ({
  waveform,
  duration,
  currentTime,
  clip,
  onSeek,
  onTrimChange,
  onSplitAtPlayhead,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragMode, setDragMode] = useState<'scrub' | 'start' | 'end' | null>(null);
  const [zoom, setZoom] = useState(1);

  const safeDur = Math.max(1, duration);
  const toPct = (t: number) => Math.max(0, Math.min(100, (t / safeDur) * 100));

  const timeFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    return Number((frac * safeDur).toFixed(2));
  };

  const applyPointer = (mode: 'scrub' | 'start' | 'end', clientX: number) => {
    const t = timeFromClientX(clientX);
    if (mode === 'scrub') {
      onSeek(t);
    } else if (mode === 'start') {
      onTrimChange(Math.min(t, clip.end - 2), clip.end);
    } else {
      onTrimChange(clip.start, Math.max(t, clip.start + 2));
    }
  };

  const handlePointerDown = (mode: 'scrub' | 'start' | 'end') => (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDragMode(mode);
    applyPointer(mode, e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragMode) return;
    applyPointer(dragMode, e.clientX);
  };

  const handlePointerUp = () => setDragMode(null);

  const startPct = toPct(clip.start);
  const endPct = toPct(clip.end);
  const headPct = toPct(currentTime);

  return (
    <div className="nx-glass rounded-2xl p-3 sm:px-4 sm:py-3 select-none">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 sm:gap-3 text-[11px] font-mono">
          <span className="text-white/50 hidden sm:inline">TIMELINE</span>
          <span className="rounded-md bg-white/[0.08] px-2 py-0.5 text-cyan-300 font-bold">
            {formatTimePrecise(currentTime)}
          </span>
          <span className="text-white/40">/ {formatTimePrecise(safeDur)}</span>
          <span className="hidden md:inline rounded-md bg-pink-500/15 border border-pink-400/25 px-2 py-0.5 text-pink-200">
            IN {formatTimePrecise(clip.start)} → OUT {formatTimePrecise(clip.end)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onSplitAtPlayhead}
            title="Split clip at playhead (S)"
            className="rounded-lg border border-white/10 bg-white/[0.06] hover:bg-white/[0.12] px-2.5 py-1 text-[11px] font-semibold text-white inline-flex items-center gap-1 transition"
          >
            <Scissors className="h-3 w-3 text-pink-400" />
            <span className="hidden sm:inline">Split</span>
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
            className="rounded-lg border border-white/10 bg-white/[0.05] hover:bg-white/[0.12] p-1 text-white/70 hover:text-white transition"
            aria-label="Zoom out timeline"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(1))))}
            className="rounded-lg border border-white/10 bg-white/[0.05] hover:bg-white/[0.12] p-1 text-white/70 hover:text-white transition"
            aria-label="Zoom in timeline"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Waveform Track */}
      <div className="overflow-x-auto nx-scroll pb-1">
        <div
          ref={trackRef}
          onPointerDown={handlePointerDown('scrub')}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative h-14 sm:h-16 rounded-xl bg-black/50 border border-white/10 overflow-hidden cursor-ew-resize touch-none"
          style={{ width: `${zoom * 100}%`, minWidth: '100%' }}
        >
          {/* Dimmed outside regions */}
          <div
            className="absolute inset-y-0 left-0 bg-black/60 z-10 pointer-events-none"
            style={{ width: `${startPct}%` }}
          />
          <div
            className="absolute inset-y-0 right-0 bg-black/60 z-10 pointer-events-none"
            style={{ width: `${100 - endPct}%` }}
          />

          {/* Waveform Bars */}
          <div className="absolute inset-0 flex items-center justify-between gap-[1.5px] px-1">
            {waveform.map((peak, idx) => {
              const barTime = (idx / Math.max(1, waveform.length)) * safeDur;
              const inClip = barTime >= clip.start && barTime <= clip.end;
              const played = barTime <= currentTime;
              return (
                <div
                  key={idx}
                  className="flex-1 rounded-full transition-colors"
                  style={{
                    height: `${Math.max(14, Math.round(peak * 86))}%`,
                    background: inClip
                      ? played
                        ? 'linear-gradient(180deg, var(--nx-c3), var(--nx-c1))'
                        : 'rgba(255,255,255,0.42)'
                      : 'rgba(255,255,255,0.16)',
                  }}
                />
              );
            })}
          </div>

          {/* Active Clip Selection Border */}
          <div
            className="absolute inset-y-0 z-20 pointer-events-none border-y-2"
            style={{
              left: `${startPct}%`,
              width: `${Math.max(1, endPct - startPct)}%`,
              borderColor: 'var(--nx-c1)',
              background:
                'linear-gradient(90deg, color-mix(in srgb, var(--nx-c1) 12%, transparent), color-mix(in srgb, var(--nx-c3) 12%, transparent))',
            }}
          />

          {/* Left Trim Handle */}
          <div
            onPointerDown={handlePointerDown('start')}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            title="Drag trim start ([)"
            className="absolute inset-y-0 z-30 w-3.5 -ml-1.5 cursor-col-resize flex items-center justify-center rounded-l-md"
            style={{ left: `${startPct}%`, backgroundColor: 'var(--nx-c1)' }}
          >
            <span className="h-5 w-0.5 rounded-full bg-white/90" />
          </div>

          {/* Right Trim Handle */}
          <div
            onPointerDown={handlePointerDown('end')}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            title="Drag trim end (])"
            className="absolute inset-y-0 z-30 w-3.5 -ml-2 cursor-col-resize flex items-center justify-center rounded-r-md"
            style={{ left: `${endPct}%`, backgroundColor: 'var(--nx-c3)' }}
          >
            <span className="h-5 w-0.5 rounded-full bg-black/80" />
          </div>

          {/* Playhead */}
          <div
            className="absolute inset-y-0 z-40 w-[2px] -ml-[1px] bg-white shadow-[0_0_12px_#fff] pointer-events-none"
            style={{ left: `${headPct}%` }}
          >
            <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 h-3 w-3 rounded-full bg-white shadow-[0_0_10px_#00f0ff]" />
          </div>
        </div>
      </div>
    </div>
  );
};
