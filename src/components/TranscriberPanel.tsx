import React, { useState } from 'react';
import {
  Activity,
  Clock,
  KeyRound,
  Languages,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { CaptionSettings, CaptionWord, ReelClip, VideoSource } from '../types';
import {
  SUPPORTED_LANGUAGES,
  TARGET_LANGUAGES,
  TranscribeProvider,
  alignWordsToWaveform,
  transcribeClipWithWhisper,
  translateClipWords,
} from '../utils/transcriber';
import { applyAutoEmoji, retimingWordsFromText } from '../utils/captions';
import { formatTimeShort } from '../utils/audioAnalyzer';
import {
  analyzeLinkWithServer,
  checkServerHealth,
  getSavedServerUrl,
} from '../utils/serverApi';

interface TranscriberPanelProps {
  source: VideoSource;
  clip: ReelClip;
  captions: CaptionSettings;
  currentTime: number;
  isMicListening: boolean;
  bulkTextMode: boolean;
  bulkDraft: string;
  onSetBulkTextMode: (next: boolean) => void;
  onSetBulkDraft: (next: string) => void;
  onUpdateClip: (patch: Partial<ReelClip>) => void;
  onSeek: (time: number) => void;
  onToggleMic: () => void;
  onOpenSrtPicker: () => void;
  onOpenServer?: () => void;
  toast: (msg: string) => void;
}

const KEY_STORAGE = 'nexcut-transcriber-cfg-v1';

function loadCfg(): { provider: TranscribeProvider; apiKey: string; sourceLang: string } {
  try {
    const raw = localStorage.getItem(KEY_STORAGE);
    if (!raw) return { provider: 'groq', apiKey: '', sourceLang: 'auto' };
    const parsed = JSON.parse(raw);
    return {
      provider: parsed.provider === 'openai' ? 'openai' : 'groq',
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      sourceLang: typeof parsed.sourceLang === 'string' ? parsed.sourceLang : 'auto',
    };
  } catch {
    return { provider: 'groq', apiKey: '', sourceLang: 'auto' };
  }
}

export const TranscriberPanel: React.FC<TranscriberPanelProps> = ({
  source,
  clip,
  captions,
  currentTime,
  isMicListening,
  bulkTextMode,
  bulkDraft,
  onSetBulkTextMode,
  onSetBulkDraft,
  onUpdateClip,
  onSeek,
  onToggleMic,
  onOpenSrtPicker,
  onOpenServer,
  toast,
}) => {
  const initial = loadCfg();
  const [provider, setProvider] = useState<TranscribeProvider>(initial.provider);
  const [apiKey, setApiKey] = useState(initial.apiKey);
  const [sourceLang, setSourceLang] = useState(initial.sourceLang);
  const [targetLang, setTargetLang] = useState('hi');
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);

  const saveCfg = (p: TranscribeProvider, k: string, sl: string) => {
    localStorage.setItem(KEY_STORAGE, JSON.stringify({ provider: p, apiKey: k, sourceLang: sl }));
  };

  const offset = clip.captionOffset ?? 0;

  const handleWhisperTranscribe = async () => {
    // 1) If user pasted a YouTube / TikTok / Instagram link -> fetch REAL captions directly from the link (NO MP4 needed!)
    if (!source.sourceFile && source.remoteUrl) {
      setIsTranscribing(true);
      try {
        const srvUrl = source.serverPoweredUrl || getSavedServerUrl();
        const health = await checkServerHealth(srvUrl, 1500);
        if (!health?.ok) {
          setIsTranscribing(false);
          toast('Connect the free Link Engine server once to generate captions straight from any link!');
          onOpenServer?.();
          return;
        }
        const analyzed = await analyzeLinkWithServer(
          health.url,
          source.remoteUrl,
          Math.max(15, Math.round(clip.end - clip.start)),
          provider === 'groq' ? apiKey.trim() || undefined : undefined
        );
        const allWords = analyzed.clips.flatMap((c) => c.words);
        const clipWords = allWords.filter((w) => w.end > clip.start && w.start < clip.end);
        const finalWords = clipWords.length > 0 ? clipWords : analyzed.clips[0]?.words ?? [];
        if (finalWords.length === 0) {
          toast('No captions found on this link yet — add a free Groq API key so Whisper transcribes its audio directly!');
          setShowKeyInput(true);
          return;
        }
        onUpdateClip({
          words: finalWords,
          originalWords: finalWords,
          captionLang: analyzed.captionSource,
          captionOffset: 0,
        });
        onSetBulkDraft(finalWords.map((w) => w.text).join(' '));
        toast(
          analyzed.captionSource === 'youtube-subs'
            ? `Synced ${finalWords.length} real captions directly from the link!`
            : `AI Whisper synced ${finalWords.length} spoken words from the link!`
        );
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Could not fetch captions from link.');
      } finally {
        setIsTranscribing(false);
      }
      return;
    }

    if (!source.sourceFile) {
      toast('Paste a video link (with Link Engine connected) or use Live Mic / Import SRT.');
      return;
    }
    if (!apiKey.trim()) {
      setShowKeyInput(true);
      toast('Paste a free Groq or OpenAI API key to run Whisper word-sync.');
      return;
    }
    setIsTranscribing(true);
    try {
      const { words, detectedLang } = await transcribeClipWithWhisper(
        source,
        clip,
        provider,
        apiKey,
        sourceLang
      );
      if (words.length === 0) {
        toast('No spoken words detected in this clip range.');
        return;
      }
      onUpdateClip({
        words,
        originalWords: words,
        captionLang: detectedLang,
        captionOffset: 0,
      });
      onSetBulkDraft(words.map((w) => w.text).join(' '));
      toast(`Synced ${words.length} real spoken words (${detectedLang.toUpperCase()})!`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Transcription failed.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleAlignWaveform = () => {
    const aligned = alignWordsToWaveform(
      clip.words,
      source.waveform,
      source.duration,
      clip.start,
      clip.end
    );
    onUpdateClip({ words: aligned, captionOffset: 0 });
    toast('Aligned captions onto spoken audio energy peaks!');
  };

  const handleTranslate = async () => {
    if (clip.words.length === 0) {
      toast('No caption words to translate yet.');
      return;
    }
    setIsTranslating(true);
    try {
      const baseWords = clip.originalWords ?? clip.words;
      const translated = await translateClipWords(
        baseWords,
        targetLang,
        sourceLang === 'auto' ? 'en' : sourceLang,
        apiKey.trim() ? provider : undefined,
        apiKey.trim() || undefined
      );
      onUpdateClip({
        originalWords: clip.originalWords ?? clip.words,
        words: translated,
        captionLang: targetLang,
      });
      onSetBulkDraft(translated.map((w) => w.text).join(' '));
      const langName = TARGET_LANGUAGES.find((l) => l.code === targetLang)?.label ?? targetLang;
      toast(`Translated captions to ${langName} (timestamps synced)!`);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setIsTranslating(false);
    }
  };

  const handleRestoreOriginal = () => {
    if (!clip.originalWords) return;
    onUpdateClip({ words: clip.originalWords, captionLang: 'original' });
    onSetBulkDraft(clip.originalWords.map((w) => w.text).join(' '));
    toast('Restored original spoken captions.');
  };

  const handleSyncWordHere = (wordId: string) => {
    const idx = clip.words.findIndex((w) => w.id === wordId);
    if (idx === -1) return;
    const anchorTime = Number((currentTime - offset).toFixed(2));
    const remaining = clip.words.slice(idx);
    const tailEnd = Math.max(anchorTime + remaining.length * 0.18, clip.end);
    const step = (tailEnd - anchorTime) / Math.max(1, remaining.length);
    const updated = clip.words.map((w, i) => {
      if (i < idx) return w;
      const k = i - idx;
      return {
        ...w,
        start: Number((anchorTime + k * step).toFixed(2)),
        end: Number((anchorTime + (k + 1) * step).toFixed(2)),
      };
    });
    onUpdateClip({ words: updated });
    toast(`Synced "${clip.words[idx].text}" to ${formatTimeShort(currentTime)}!`);
  };

  const updateWord = (wordId: string, patch: Partial<CaptionWord>) => {
    onUpdateClip({
      words: clip.words.map((w) => (w.id === wordId ? { ...w, ...patch } : w)),
    });
  };

  return (
    <div className="space-y-3">
      {/* 1) AI Audio Transcriber (Whisper Exact Word Timestamps) */}
      <div className="rounded-2xl border border-cyan-400/25 bg-gradient-to-br from-cyan-500/10 via-purple-500/10 to-pink-500/10 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-mono uppercase tracking-wider text-cyan-200 inline-flex items-center gap-1.5 font-bold">
            <Sparkles className="h-3.5 w-3.5 text-pink-400" /> Auto-Transcriber
          </span>
          <button
            type="button"
            onClick={() => setShowKeyInput((v) => !v)}
            className="text-[10px] font-mono text-white/65 hover:text-cyan-300 inline-flex items-center gap-1"
          >
            <KeyRound className="h-3 w-3" /> {apiKey ? 'Key Saved' : 'API Key'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <select
            value={provider}
            onChange={(e) => {
              const p = e.target.value as TranscribeProvider;
              setProvider(p);
              saveCfg(p, apiKey, sourceLang);
            }}
            className="rounded-xl border border-white/12 bg-black/50 px-2 py-1.5 text-[11px] font-semibold text-white outline-none"
          >
            <option value="groq" className="bg-zinc-900">Groq Whisper (Free)</option>
            <option value="openai" className="bg-zinc-900">OpenAI Whisper</option>
          </select>
          <select
            value={sourceLang}
            onChange={(e) => {
              setSourceLang(e.target.value);
              saveCfg(provider, apiKey, e.target.value);
            }}
            className="rounded-xl border border-white/12 bg-black/50 px-2 py-1.5 text-[11px] font-semibold text-white outline-none"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code} className="bg-zinc-900">
                {l.flag} {l.label}
              </option>
            ))}
          </select>
        </div>

        {showKeyInput && (
          <div className="space-y-1">
            <input
              type="password"
              value={apiKey}
              onChange={(e) => {
                setApiKey(e.target.value);
                saveCfg(provider, e.target.value, sourceLang);
              }}
              placeholder={
                provider === 'groq'
                  ? 'gsk_... (free at console.groq.com)'
                  : 'sk-... (platform.openai.com)'
              }
              className="w-full rounded-xl border border-cyan-400/35 bg-black/60 px-2.5 py-1.5 text-[11px] font-mono text-white outline-none focus:border-cyan-300"
            />
            <p className="text-[10px] text-white/45 leading-snug">
              Stored privately in your browser only — sent straight to {provider === 'groq' ? 'Groq' : 'OpenAI'} for millisecond-synced captions.
            </p>
          </div>
        )}

        <button
          type="button"
          disabled={isTranscribing}
          onClick={() => void handleWhisperTranscribe()}
          className="nx-gradient-btn w-full rounded-xl py-2 text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
        >
          {isTranscribing ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Fetching Real Captions...
            </>
          ) : source.remoteUrl && !source.sourceFile ? (
            <>
              <Sparkles className="h-3.5 w-3.5" /> Generate Captions From Link
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" /> Transcribe &amp; Sync Audio
            </>
          )}
        </button>

        {!source.sourceFile && source.remoteUrl && !source.serverPoweredUrl && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/25 bg-amber-500/10 px-2.5 py-2 text-[10px] text-amber-100/90 leading-snug">
            <span>
              No MP4 needed! Connect the free <strong>Link Engine</strong> server once so captions pull directly from your link.
            </span>
            {onOpenServer && (
              <button
                type="button"
                onClick={onOpenServer}
                className="shrink-0 rounded-lg bg-white text-black font-bold px-2 py-1 text-[10px] hover:bg-cyan-100 transition"
              >
                Connect
              </button>
            )}
          </div>
        )}
      </div>

      {/* 2) Translated Captions (Zero-Key Free MyMemory + AI Upgrade) */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-mono uppercase tracking-wider text-pink-200 inline-flex items-center gap-1.5 font-bold">
            <Languages className="h-3.5 w-3.5 text-cyan-300" /> Translate Captions
          </span>
          {clip.originalWords && (
            <button
              type="button"
              onClick={handleRestoreOriginal}
              className="text-[10px] font-mono text-emerald-300 hover:text-emerald-200 inline-flex items-center gap-1"
            >
              <RotateCcw className="h-3 w-3" /> Original
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <select
            value={targetLang}
            onChange={(e) => setTargetLang(e.target.value)}
            className="flex-1 rounded-xl border border-white/12 bg-black/50 px-2.5 py-1.5 text-[11px] font-semibold text-white outline-none"
          >
            {TARGET_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code} className="bg-zinc-900">
                {l.flag} {l.label} ({l.native})
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={isTranslating}
            onClick={() => void handleTranslate()}
            className="shrink-0 rounded-xl bg-cyan-500/20 border border-cyan-400/45 hover:bg-cyan-500/30 px-3 py-1.5 text-[11px] font-bold text-cyan-100 inline-flex items-center gap-1 disabled:opacity-60 transition"
          >
            {isTranslating ? <Loader2 className="h-3 w-3 animate-spin" /> : <Languages className="h-3 w-3" />}
            Translate
          </button>
        </div>
        <p className="text-[10px] text-white/45">
          Works free with zero API key (or upgrades to AI quality with your Groq/OpenAI key). Keeps exact timestamps!
        </p>
      </div>

      {/* 3) Lip-Sync Timing Offset & Waveform Align */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-bold text-white inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-amber-300" /> Audio Sync Offset
          </span>
          <span className="font-mono font-bold text-cyan-300">
            {offset >= 0 ? `+${offset.toFixed(1)}s` : `${offset.toFixed(1)}s`}
          </span>
        </div>
        <input
          type="range"
          min={-3}
          max={3}
          step={0.1}
          value={offset}
          onChange={(e) => onUpdateClip({ captionOffset: Number(e.target.value) })}
          className="nx-slider w-full"
        />
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => onUpdateClip({ captionOffset: Number(Math.max(-3, offset - 0.1).toFixed(1)) })}
            className="rounded-lg bg-white/[0.07] hover:bg-white/[0.14] py-1 text-[10px] font-mono text-white"
          >
            -0.1s Earlier
          </button>
          <button
            type="button"
            onClick={handleAlignWaveform}
            className="rounded-lg bg-purple-500/20 border border-purple-400/35 hover:bg-purple-500/30 py-1 text-[10px] font-bold text-purple-200 inline-flex items-center justify-center gap-1"
            title="Align words to active waveform energy peaks"
          >
            <Activity className="h-3 w-3" /> Beat Sync
          </button>
          <button
            type="button"
            onClick={() => onUpdateClip({ captionOffset: Number(Math.min(3, offset + 0.1).toFixed(1)) })}
            className="rounded-lg bg-white/[0.07] hover:bg-white/[0.14] py-1 text-[10px] font-mono text-white"
          >
            +0.1s Later
          </button>
        </div>
      </div>

      {/* Quick Tools: Live Mic, Import SRT, Auto-Emoji, Script Edit */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={onToggleMic}
          className={`rounded-xl py-2 px-2.5 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 border transition ${
            isMicListening
              ? 'border-rose-400 bg-rose-500/25 text-rose-200 animate-pulse'
              : 'border-white/12 bg-white/[0.06] hover:bg-white/[0.12] text-white'
          }`}
        >
          {isMicListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5 text-pink-400" />}
          {isMicListening ? 'Stop Mic' : 'Live Mic'}
        </button>
        <button
          type="button"
          onClick={onOpenSrtPicker}
          className="rounded-xl py-2 px-2.5 text-[11px] font-bold border border-white/12 bg-white/[0.06] hover:bg-white/[0.12] text-white inline-flex items-center justify-center gap-1.5 transition"
        >
          <Upload className="h-3.5 w-3.5 text-cyan-300" /> Import SRT
        </button>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            onUpdateClip({ words: applyAutoEmoji(clip.words) });
            toast('Added smart creator emojis!');
          }}
          className="flex-1 rounded-xl bg-amber-500/15 border border-amber-400/30 hover:bg-amber-500/25 py-1.5 px-2 text-[11px] font-bold text-amber-200 transition"
        >
          ✨ Auto-Emoji
        </button>
        <button
          type="button"
          onClick={() => {
            if (!bulkTextMode) {
              onSetBulkDraft(clip.words.map((w) => w.text).join(' '));
            }
            onSetBulkTextMode(!bulkTextMode);
          }}
          className="rounded-xl bg-white/10 hover:bg-white/20 py-1.5 px-3 text-[11px] font-bold text-white transition"
        >
          {bulkTextMode ? 'Word Chips' : 'Edit Script'}
        </button>
      </div>

      {bulkTextMode ? (
        <div className="space-y-2">
          <textarea
            value={bulkDraft}
            onChange={(e) => onSetBulkDraft(e.target.value)}
            rows={6}
            className="w-full rounded-2xl border border-white/15 bg-black/50 p-3 text-xs leading-relaxed text-white outline-none focus:border-cyan-400"
            placeholder="Paste or type your exact reel transcript..."
          />
          <button
            type="button"
            onClick={() => {
              const raw = retimingWordsFromText(bulkDraft, clip.start, clip.end);
              const synced = alignWordsToWaveform(raw, source.waveform, source.duration, clip.start, clip.end);
              onUpdateClip({ words: synced, originalWords: synced, captionOffset: 0 });
              onSetBulkTextMode(false);
              toast(`Synced ${synced.length} words to audio waveform!`);
            }}
            className="nx-gradient-btn w-full rounded-xl py-2.5 text-xs font-extrabold text-white"
          >
            Apply &amp; Sync to Audio
          </button>
        </div>
      ) : (
        <div className="space-y-1.5">
          {clip.words.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 bg-black/30 p-4 text-center text-[11px] text-white/55 leading-relaxed">
              No dummy captions! Click{' '}
              <strong className="text-cyan-200">
                {source.remoteUrl && !source.sourceFile
                  ? 'Generate Captions From Link'
                  : 'Transcribe & Sync Audio'}
              </strong>{' '}
              above (or use <strong>Live Mic</strong> / <strong>Import SRT</strong>) to add real synced words.
            </div>
          ) : (
            <>
              <p className="text-[10px] text-white/45">
                Tap word to jump · <strong>⏱</strong> locks word to playhead · <strong>★</strong> toggles glow:
              </p>
              <div className="flex flex-wrap gap-1.5 max-h-[260px] overflow-y-auto nx-scroll pr-1">
            {clip.words.map((w) => {
              const effTime = currentTime - offset;
              const isNow = effTime >= w.start && effTime <= w.end;
              return (
                <div
                  key={w.id}
                  className={`flex items-center gap-1 rounded-xl border px-2 py-1 text-xs transition ${
                    isNow
                      ? 'border-cyan-400 bg-cyan-500/25 text-white scale-105'
                      : w.highlighted
                      ? 'border-pink-400/50 bg-pink-500/15 text-pink-100'
                      : 'border-white/10 bg-white/[0.04] text-white/80'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSeek(w.start + offset)}
                    className="font-semibold hover:text-cyan-300"
                    title={`Jump to ${formatTimeShort(w.start + offset)}`}
                  >
                    {w.text}
                    {w.emoji && captions.autoEmoji ? ` ${w.emoji}` : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSyncWordHere(w.id)}
                    className="text-[10px] opacity-45 hover:opacity-100 hover:text-cyan-300"
                    title="Sync this word to current playhead"
                  >
                    ⏱
                  </button>
                  <button
                    type="button"
                    onClick={() => updateWord(w.id, { highlighted: !w.highlighted })}
                    className="text-[10px] opacity-45 hover:opacity-100"
                    title="Toggle highlight glow"
                  >
                    {w.highlighted ? '★' : '☆'}
                  </button>
                </div>
              );
            })}
          </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
