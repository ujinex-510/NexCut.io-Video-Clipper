import React from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected rendering error.' };
  }

  componentDidCatch(error: Error) {
    // Keep lightweight console diagnostics for debugging
    console.error('NexCut.io ErrorBoundary caught:', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen w-full bg-[#050509] text-white flex items-center justify-center p-6">
        <div className="nx-glow-card max-w-md w-full p-7 text-center space-y-4">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-pink-500/15 border border-pink-400/30 mx-auto">
            <Sparkles className="h-6 w-6 text-pink-300" />
          </span>
          <h1 className="font-display text-2xl font-extrabold">
            Oops, <span className="nx-gradient-text">NexCut.io</span> hit a snag
          </h1>
          <p className="text-sm text-white/65 leading-relaxed">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="nx-gradient-btn rounded-2xl px-6 py-3 text-sm font-extrabold text-white inline-flex items-center gap-2"
          >
            <RotateCcw className="h-4 w-4" /> Reload Studio
          </button>
        </div>
      </div>
    );
  }
}
