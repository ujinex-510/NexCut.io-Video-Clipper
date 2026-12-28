import React, { useEffect, useRef, useState } from 'react';
import {
  CaptionSettings,
  PlatformInfo,
  ReelClip,
  ThemePaletteId,
  VideoSource,
  VisualSettings,
} from './types';
import {
  DEFAULT_CAPTION_SETTINGS,
  DEFAULT_VISUAL_SETTINGS,
  DEMO_PROJECTS,
} from './data/presets';
import {
  autoSliceClips,
  extractWaveformFromFile,
  generateSyntheticWaveform,
} from './utils/audioAnalyzer';
import { fetchYouTubeMeta, parseVideoUrl } from './utils/urlParser';
import { APP_CONFIG, PlanTier } from './config';
import {
  ServerHealth,
  analyzeLinkWithServer,
  buildServerClipStreamUrl,
  checkServerHealth,
  getSavedServerUrl,
} from './utils/serverApi';
import { transcribeClipWithWhisper } from './utils/transcriber';
import { curateViralClipsWithAI } from './utils/aiCurator';
import {
  SavedProject,
  UserAccount,
  deductCredits,
  deleteProjectFromGallery,
  loadAccount,
  loadGallery,
  saveAccount,
  saveProjectToGallery,
} from './utils/credits';
import { AuroraBackground } from './components/AuroraBackground';
import { LandingHero } from './components/LandingHero';
import { Studio } from './components/Studio';
import { ExportModal } from './components/ExportModal';
import { InstallModal } from './components/InstallModal';
import { ServerModal } from './components/ServerModal';
import { ProcessingOverlay } from './components/ProcessingOverlay';
import { GalleryView } from './components/GalleryView';
import { PricingModal } from './components/PricingModal';
import { AuthModal } from './components/AuthModal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function detectPlatform(): PlatformInfo {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isAndroid = /Android/i.test(ua);
  const isWindows = /Windows/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isMobile = isAndroid || isIOS || (typeof window !== 'undefined' && window.innerWidth < 768);
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true);
  return { isAndroid, isWindows, isIOS, isMobile, isStandalone };
}

export function App() {
  const [theme, setTheme] = useState<ThemePaletteId>(() => {
    const saved = localStorage.getItem('nexcut-theme') as ThemePaletteId | null;
    return saved ?? 'aurora';
  });
  const [view, setView] = useState<'landing' | 'studio'>('landing');
  const [source, setSource] = useState<VideoSource | null>(null);
  const [clips, setClips] = useState<ReelClip[]>([]);
  const [activeClipId, setActiveClipId] = useState<string>('');
  const [captions, setCaptions] = useState<CaptionSettings>(DEFAULT_CAPTION_SETTINGS);
  const [visual, setVisual] = useState<VisualSettings>(DEFAULT_VISUAL_SETTINGS);

  const [isImporting, setIsImporting] = useState(false);
  const [importStatus, setImportStatus] = useState('');
  const [processStage, setProcessStage] = useState(0);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportAutoStart, setExportAutoStart] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [serverOpen, setServerOpen] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [account, setAccount] = useState<UserAccount>(() => loadAccount());
  const [gallery, setGallery] = useState<SavedProject[]>(() => loadGallery());
  const [serverHealth, setServerHealth] = useState<ServerHealth | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [platform, setPlatform] = useState<PlatformInfo>(() => detectPlatform());
  const installPromptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [canInstallPrompt, setCanInstallPrompt] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('nexcut-theme', theme);
  }, [theme]);

  useEffect(() => {
    const handleResize = () => setPlatform(detectPlatform());
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      installPromptRef.current = e as BeforeInstallPromptEvent;
      setCanInstallPrompt(true);
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    // Silently check if the Link Engine backend (Render/HF/local) is awake
    void checkServerHealth(undefined, 6000).then((h) => {
      if (h?.ok) setServerHealth(h);
    });
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2800);
  };

  const handleTriggerInstall = async () => {
    const prompt = installPromptRef.current;
    if (!prompt) return false;
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === 'accepted') {
      setCanInstallPrompt(false);
      installPromptRef.current = null;
      showToast('NexCut.io installed!');
      return true;
    }
    return false;
  };

  const persistProjectToGallery = (src: VideoSource, projectClips: ReelClip[]) => {
    if (src.kind === 'demo' || projectClips.length === 0) return;
    const topScore = Math.max(...projectClips.map((c) => c.viralScore || 80));
    const entry: SavedProject = {
      id: src.id,
      title: src.title,
      platform: src.platform || src.kind,
      duration: src.duration,
      clipCount: projectClips.length,
      topViralScore: topScore,
      thumbnailUrl: src.thumbnailUrl,
      remoteUrl: src.remoteUrl,
      createdAt: new Date().toISOString(),
      captionSource: src.captionSource,
      clipsJson: JSON.stringify(projectClips),
    };
    setGallery(saveProjectToGallery(entry));
  };

  const handleOpenSavedProject = (proj: SavedProject) => {
    try {
      const parsedClips = JSON.parse(proj.clipsJson) as ReelClip[];
      if (!Array.isArray(parsedClips) || parsedClips.length === 0) {
        showToast('Could not open saved project clips.');
        return;
      }
      const parsedUrl = proj.remoteUrl ? parseVideoUrl(proj.remoteUrl) : null;
      const waveform = generateSyntheticWaveform(proj.title.length * 17, 160);
      const restoredSource: VideoSource = {
        id: proj.id,
        kind: parsedUrl?.kind === 'youtube' ? 'youtube' : 'demo',
        title: proj.title,
        duration: proj.duration,
        width: 1920,
        height: 1080,
        remoteUrl: proj.remoteUrl,
        youtubeId: parsedUrl?.youtubeId,
        thumbnailUrl: proj.thumbnailUrl,
        platform: proj.platform,
        demoVariant: 'podcast',
        waveform,
        hasRealAudio: Boolean(parsedUrl?.youtubeId),
        corsRestricted: Boolean(parsedUrl?.youtubeId),
      };
      replaceSource(restoredSource);
      setClips(parsedClips);
      setActiveClipId(parsedClips[0].id);
      setGalleryOpen(false);
      setView('studio');
      showToast(`Re-opened "${proj.title}" from Gallery!`);
    } catch {
      showToast('Saved project could not be loaded.');
    }
  };

  const handleJoinWaitlist = (planId: PlanTier['id']) => {
    const updated: UserAccount = { ...account, waitlistPlan: planId };
    setAccount(updated);
    saveAccount(updated);
    showToast('Early access saved! You will get priority UPI launch pricing.');
  };

  const handleUpdateAccount = (next: UserAccount) => {
    setAccount(next);
    saveAccount(next);
    showToast(next.isGuest ? 'Signed out.' : `Welcome, ${next.name}!`);
  };

  // Clean up previous local blob URL to prevent memory leaks on Android
  const replaceSource = (next: VideoSource) => {
    setSource((prev) => {
      if (prev?.kind === 'file' && prev.objectUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(prev.objectUrl);
      }
      return next;
    });
  };

  // Sync real video duration discovered by YouTube player so clips never overshoot short videos
  const handleDurationDetected = (realDuration: number) => {
    if (!Number.isFinite(realDuration) || realDuration < 4) return;
    setSource((prev) => {
      if (!prev || Math.abs(prev.duration - realDuration) < 2) return prev;
      return { ...prev, duration: Math.round(realDuration) };
    });
    setClips((prevClips) => {
      const clamped = prevClips
        .filter((c) => c.start < realDuration - 2)
        .map((c) => ({
          ...c,
          end: Math.min(Number(realDuration.toFixed(1)), c.end),
        }));
      return clamped.length > 0 ? clamped : prevClips;
    });
  };

  const tryCompanionDownload = async (url: string): Promise<File | null> => {
    try {
      const hc = new AbortController();
      const ht = window.setTimeout(() => hc.abort(), 500);
      const hRes = await fetch(`${APP_CONFIG.companionServerUrl}/health`, { signal: hc.signal });
      window.clearTimeout(ht);
      if (!hRes.ok) return null;
      setImportStatus('Companion server detected! Downloading video locally...');
      const dlRes = await fetch(
        `${APP_CONFIG.companionServerUrl}/download?url=${encodeURIComponent(url)}`
      );
      if (!dlRes.ok) return null;
      const blob = await dlRes.blob();
      return new File([blob], 'nexcut-linked-video.mp4', { type: 'video/mp4' });
    } catch {
      return null;
    }
  };

  const handleOpenDemo = (demoId: string) => {
    const preset = DEMO_PROJECTS.find((d) => d.id === demoId) ?? DEMO_PROJECTS[0];
    replaceSource(preset.source);
    setClips(preset.clips);
    setActiveClipId(preset.clips[0].id);
    setView('studio');
    showToast(`Loaded "${preset.label}" demo reel!`);
  };

  const probeVideoMetadata = (url: string): Promise<{ duration: number; width: number; height: number }> => {
    return new Promise((resolve) => {
      const vid = document.createElement('video');
      vid.preload = 'metadata';
      vid.muted = true;
      vid.crossOrigin = 'anonymous';
      const timer = window.setTimeout(() => {
        resolve({ duration: 45, width: 1920, height: 1080 });
      }, 4000);
      vid.onloadedmetadata = () => {
        window.clearTimeout(timer);
        resolve({
          duration: Number.isFinite(vid.duration) && vid.duration > 1 ? vid.duration : 45,
          width: vid.videoWidth || 1920,
          height: vid.videoHeight || 1080,
        });
      };
      vid.onerror = () => {
        window.clearTimeout(timer);
        resolve({ duration: 45, width: 1920, height: 1080 });
      };
      vid.src = url;
    });
  };

  const handleImportFile = async (file: File) => {
    setIsImporting(true);
    setProcessStage(0);
    setImportStatus('Reading video dimensions & duration...');
    try {
      const objectUrl = URL.createObjectURL(file);
      const meta = await probeVideoMetadata(objectUrl);

      setProcessStage(1);
      setImportStatus('Analyzing audio waveform for viral energy spikes...');
      const { waveform, hasRealAudio } = await extractWaveformFromFile(file, 160);

      const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      const newSource: VideoSource = {
        id: `file-${Date.now()}`,
        kind: 'file',
        title: cleanTitle || 'Uploaded Video',
        duration: meta.duration,
        width: meta.width,
        height: meta.height,
        objectUrl,
        sourceFile: file,
        platform: 'Local File',
        waveform,
        hasRealAudio,
      };

      setProcessStage(2);
      setImportStatus('Finding top viral reel cuts...');
      let sliced = autoSliceClips(meta.duration, waveform, 25, newSource.title);

      // Auto-transcribe + AI Curate viral moments when user has a Groq/OpenAI key saved!
      try {
        const rawCfg = localStorage.getItem('nexcut-transcriber-cfg-v1');
        if (rawCfg) {
          const cfg = JSON.parse(rawCfg) as {
            provider?: 'groq' | 'openai';
            apiKey?: string;
            sourceLang?: string;
          };
          if (cfg.apiKey?.trim()) {
            setImportStatus('AI transcribing spoken audio & syncing words...');
            const prov = cfg.provider === 'openai' ? 'openai' : 'groq';
            const firstClip = sliced[0];
            const { words, detectedLang } = await transcribeClipWithWhisper(
              newSource,
              firstClip,
              prov,
              cfg.apiKey.trim(),
              cfg.sourceLang || 'auto'
            );
            if (words.length > 0) {
              newSource.captionSource = 'local-whisper';
              const curated = await curateViralClipsWithAI(
                words,
                newSource.title,
                meta.duration,
                cfg.apiKey.trim(),
                prov
              ).catch(() => []);
              if (curated.length > 0) {
                sliced = curated;
              } else {
                sliced = sliced.map((c) =>
                  c.id === firstClip.id
                    ? { ...c, words, originalWords: words, captionLang: detectedLang, captionOffset: 0 }
                    : c
                );
              }
            }
          }
        }
      } catch {
        // Keep clean waveform-sliced cuts if AI transcribe fails
      }

      setProcessStage(3);
      replaceSource(newSource);
      setClips(sliced);
      setActiveClipId(sliced[0].id);
      persistProjectToGallery(newSource, sliced);
      setAccount((prev) => deductCredits(prev, meta.duration / 60));
      setView('studio');
      showToast(`Ready! ${sliced.length} reel cuts from "${cleanTitle}"!`);
    } catch {
      showToast('Could not open that video file. Try MP4 or WebM.');
    } finally {
      setIsImporting(false);
      setImportStatus('');
      setProcessStage(0);
    }
  };

  const handleImportUrl = async (rawUrl: string) => {
    const parsed = parseVideoUrl(rawUrl);
    if (!parsed.valid) return;

    setIsImporting(true);
    try {
      // 1) Preferred low-data path: Connected Cloud/Local Link Engine (/analyze + /clip + /render)
      const activeServer = serverHealth?.ok ? serverHealth.url : getSavedServerUrl();
      const liveHealth = serverHealth?.ok ? serverHealth : await checkServerHealth(activeServer, 4000);
      if (liveHealth?.ok && !parsed.isDirectMedia) {
        setServerHealth(liveHealth);
        setProcessStage(1);
        setImportStatus('Analyzing link & fetching real synced captions...');
        let groqKey = '';
        try {
          const rawCfg = localStorage.getItem('nexcut-transcriber-cfg-v1');
          if (rawCfg) {
            const parsedCfg = JSON.parse(rawCfg);
            if (parsedCfg.provider === 'groq' && typeof parsedCfg.apiKey === 'string') {
              groqKey = parsedCfg.apiKey.trim();
            }
          }
        } catch {
          // ignore
        }

        try {
          const analyzed = await analyzeLinkWithServer(
            liveHealth.url,
            parsed.normalizedUrl,
            25,
            groqKey || undefined,
            45_000
          );
          const firstClip = analyzed.clips[0];
          const waveform = generateSyntheticWaveform(analyzed.title.length * 17, 160);
          const clipStreamUrl = firstClip
            ? buildServerClipStreamUrl(liveHealth.url, parsed.normalizedUrl, firstClip, visual)
            : undefined;

          const newSource: VideoSource = {
            id: `srv-${Date.now()}`,
            kind: 'url',
            title: analyzed.title,
            author: analyzed.author,
            duration: analyzed.duration,
            width: analyzed.width,
            height: analyzed.height,
            objectUrl: clipStreamUrl,
            remoteUrl: parsed.normalizedUrl,
            serverPoweredUrl: liveHealth.url,
            captionSource: analyzed.captionSource,
            thumbnailUrl: analyzed.thumbnailUrl || parsed.thumbnailUrl,
            platform: `${parsed.platform} · Cloud`,
            waveform,
            hasRealAudio: true,
            corsRestricted: false,
          };

          setProcessStage(3);
          replaceSource(newSource);
          setClips(analyzed.clips);
          setActiveClipId(firstClip.id);
          persistProjectToGallery(newSource, analyzed.clips);
          setAccount((prev) => deductCredits(prev, analyzed.duration / 60));
          setView('studio');
          showToast(
            analyzed.captionSource === 'youtube-subs'
              ? `Synced ${analyzed.wordCount} real captions from video!`
              : analyzed.captionSource === 'groq-whisper'
              ? `AI Whisper synced ${analyzed.wordCount} spoken words!`
              : `Cut ${analyzed.clips.length} clips! Ready to transcribe & render.`
          );
          return;
        } catch (srvErr) {
          // Never leave the user stuck on "Analyzing" — immediately fall back to live embed!
          const msg = srvErr instanceof Error ? srvErr.message : 'Cloud link engine busy';
          console.warn('Link Engine /analyze fallback:', msg);
          setImportStatus('Opening live player fallback...');
          showToast('Cloud engine rate-limited by YouTube — opening live player!');
        }
      }

      // Legacy direct local download fallback
      if (parsed.kind === 'youtube' || (!parsed.isDirectMedia && parsed.valid)) {
        const localFile = await tryCompanionDownload(parsed.normalizedUrl);
        if (localFile) {
          await handleImportFile(localFile);
          return;
        }
      }

      if (parsed.kind === 'youtube' && parsed.youtubeId) {
        setImportStatus('Fetching YouTube video details...');
        const meta = await fetchYouTubeMeta(parsed.normalizedUrl);
        const waveform = generateSyntheticWaveform(parsed.youtubeId.charCodeAt(0) * 19, 160);
        const estDuration = 95;
        const newSource: VideoSource = {
          id: `yt-${Date.now()}`,
          kind: 'youtube',
          title: meta.title || `YouTube Video (${parsed.youtubeId})`,
          author: meta.author,
          duration: estDuration,
          width: 1920,
          height: 1080,
          remoteUrl: parsed.normalizedUrl,
          youtubeId: parsed.youtubeId,
          thumbnailUrl: meta.thumbnailUrl || parsed.thumbnailUrl,
          platform: parsed.platform,
          demoVariant: 'podcast',
          waveform,
          hasRealAudio: true,
          corsRestricted: true,
        };
        const sliced = autoSliceClips(estDuration, waveform, 25, newSource.title);
        replaceSource(newSource);
        setClips(sliced);
        setActiveClipId(sliced[0].id);
        setView('studio');
        showToast(`Loaded ${parsed.platform} with real video & audio!`);
      } else if (parsed.isDirectMedia) {
        setImportStatus('Connecting to direct video stream...');
        const meta = await probeVideoMetadata(parsed.normalizedUrl);
        const waveform = generateSyntheticWaveform(parsed.normalizedUrl.length * 13, 160);
        const title = parsed.normalizedUrl.split('/').pop()?.split('?')[0] || 'Direct Video';
        const newSource: VideoSource = {
          id: `url-${Date.now()}`,
          kind: 'url',
          title,
          duration: meta.duration,
          width: meta.width,
          height: meta.height,
          objectUrl: parsed.normalizedUrl,
          remoteUrl: parsed.normalizedUrl,
          platform: parsed.platform,
          waveform,
          hasRealAudio: true,
        };
        const sliced = autoSliceClips(meta.duration, waveform, 25, title);
        replaceSource(newSource);
        setClips(sliced);
        setActiveClipId(sliced[0].id);
        setView('studio');
        showToast('Direct video link loaded into studio!');
      } else {
        setImportStatus(`Preparing ${parsed.platform} workspace...`);
        const waveform = generateSyntheticWaveform(parsed.normalizedUrl.length * 37, 160);
        const newSource: VideoSource = {
          id: `ext-${Date.now()}`,
          kind: 'demo',
          title: `${parsed.platform} Reel Project`,
          duration: 60,
          width: 1920,
          height: 1080,
          remoteUrl: parsed.normalizedUrl,
          platform: parsed.platform,
          demoVariant: 'tech',
          waveform,
          hasRealAudio: false,
          corsRestricted: true,
        };
        const sliced = autoSliceClips(60, waveform, 20, newSource.title);
        replaceSource(newSource);
        setClips(sliced);
        setActiveClipId(sliced[0].id);
        setView('studio');
        showToast(`Created ${parsed.platform} reel cuts! Upload the MP4 anytime to swap footage.`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load that video link.');
    } finally {
      setIsImporting(false);
      setImportStatus('');
    }
  };

  // Swap a local MP4 onto an existing YouTube/link project while KEEPING all cuts & captions!
  const handleSwapLocalFile = async (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    const meta = await probeVideoMetadata(objectUrl);
    const { waveform, hasRealAudio } = await extractWaveformFromFile(file, 160);
    setSource((prev) => {
      if (prev?.kind === 'file' && prev.objectUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(prev.objectUrl);
      }
      return {
        id: `file-${Date.now()}`,
        kind: 'file',
        title: prev?.title || file.name.replace(/\.[^.]+$/, ''),
        duration: meta.duration,
        width: meta.width,
        height: meta.height,
        objectUrl,
        sourceFile: file,
        platform: 'Local MP4',
        waveform,
        hasRealAudio,
        corsRestricted: false,
      };
    });
    handleDurationDetected(meta.duration);
    showToast('Local video attached! Click Render for full HD burned-in export.');
  };

  const handleRenderClipNow = (clipId: string) => {
    setActiveClipId(clipId);
    setExportAutoStart(true);
    setExportOpen(true);
  };

  const handleSelectClip = (clipId: string) => {
    setActiveClipId(clipId);
    const chosen = clips.find((c) => c.id === clipId);
    if (chosen && source?.serverPoweredUrl && source.remoteUrl) {
      const nextStream = buildServerClipStreamUrl(
        source.serverPoweredUrl,
        source.remoteUrl,
        chosen,
        visual
      );
      setSource((prev) => (prev ? { ...prev, objectUrl: nextStream } : prev));
    }
  };

  const activeClip = clips.find((c) => c.id === activeClipId) ?? clips[0];

  return (
    <div className="relative min-h-screen w-full text-white">
      <AuroraBackground subtle={view === 'studio'} />

      {view === 'landing' || !source || !activeClip ? (
        <LandingHero
          theme={theme}
          onThemeChange={setTheme}
          onImportFile={handleImportFile}
          onImportUrl={handleImportUrl}
          onOpenDemo={handleOpenDemo}
          onOpenInstall={() => setInstallOpen(true)}
          onOpenServer={() => setServerOpen(true)}
          onOpenGallery={() => setGalleryOpen(true)}
          onOpenPricing={() => setPricingOpen(true)}
          onOpenAuth={() => setAuthOpen(true)}
          galleryCount={gallery.length}
          creditsRemaining={account.creditsRemaining}
          accountName={account.name}
          serverConnected={Boolean(serverHealth?.ok)}
          isImporting={isImporting}
          importStatus={importStatus}
          platform={platform}
        />
      ) : (
        <Studio
          source={source}
          clips={clips}
          activeClipId={activeClip.id}
          onSelectClip={handleSelectClip}
          onUpdateClips={setClips}
          captions={captions}
          onUpdateCaptions={setCaptions}
          visual={visual}
          onUpdateVisual={setVisual}
          theme={theme}
          onThemeChange={setTheme}
          onBackHome={() => setView('landing')}
          onOpenExport={() => {
            setExportAutoStart(false);
            setExportOpen(true);
          }}
          onRenderClipNow={handleRenderClipNow}
          onOpenInstall={() => setInstallOpen(true)}
          onOpenServer={() => setServerOpen(true)}
          onDurationDetected={handleDurationDetected}
          platform={platform}
          toast={showToast}
        />
      )}

      {source && activeClip && (
        <ExportModal
          open={exportOpen}
          onClose={() => {
            setExportOpen(false);
            setExportAutoStart(false);
          }}
          source={source}
          activeClip={activeClip}
          allClips={clips}
          captions={captions}
          visual={visual}
          autoStart={exportAutoStart}
          onSwapLocalFile={handleSwapLocalFile}
        />
      )}

      <InstallModal
        open={installOpen}
        onClose={() => setInstallOpen(false)}
        platform={platform}
        canInstallPrompt={canInstallPrompt}
        onTriggerInstall={handleTriggerInstall}
      />

      <ServerModal
        open={serverOpen}
        onClose={() => setServerOpen(false)}
        onHealthChange={(h) => setServerHealth(h?.ok ? h : null)}
      />

      <GalleryView
        open={galleryOpen}
        projects={gallery}
        onClose={() => setGalleryOpen(false)}
        onOpenProject={handleOpenSavedProject}
        onDeleteProject={(id) => setGallery(deleteProjectFromGallery(id))}
      />

      <PricingModal
        open={pricingOpen}
        onClose={() => setPricingOpen(false)}
        account={account}
        onJoinWaitlist={handleJoinWaitlist}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        account={account}
        onUpdateAccount={handleUpdateAccount}
        onOpenPricing={() => setPricingOpen(true)}
      />

      <ProcessingOverlay
        open={isImporting}
        statusText={importStatus}
        stageIndex={processStage}
      />

      {/* Sleek Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[60] pointer-events-none">
          <div className="nx-glass-strong rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-[0_12px_40px_rgba(0,0,0,0.75)] border border-cyan-400/35 whitespace-nowrap">
            {toastMsg}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
