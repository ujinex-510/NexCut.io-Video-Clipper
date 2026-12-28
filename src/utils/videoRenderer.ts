import {
  AspectRatioId,
  CaptionSettings,
  ReelClip,
  VideoSource,
  VisualSettings,
} from '../types';
import { CAPTION_STYLES, COLOR_GRADES } from '../data/presets';
import { groupWordsIntoChunks } from './captions';
import { renderDemoSceneFrame } from './demoRenderer';

export function getExportDimensions(aspectRatio: AspectRatioId, resolution: '720p' | '1080p') {
  const base = resolution === '1080p' ? 1080 : 720;
  switch (aspectRatio) {
    case '9:16':
      return { width: base, height: Math.round((base * 16) / 9) };
    case '4:5':
      return { width: base, height: Math.round((base * 5) / 4) };
    case '1:1':
      return { width: base, height: base };
    case '16:9':
    default:
      return { width: Math.round((base * 16) / 9), height: base };
  }
}

export interface RenderFrameParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  videoEl?: HTMLVideoElement | null;
  source: VideoSource;
  clip: ReelClip;
  currentTime: number; // absolute time inside source video
  captions: CaptionSettings;
  visual: VisualSettings;
  isPlaying: boolean;
  isExport?: boolean;
  transparentBg?: boolean;
}

/**
 * Unified frame compositor used by BOTH live studio preview AND real MediaRecorder export.
 */
export function renderReelFrame({
  ctx,
  width,
  height,
  videoEl,
  source,
  clip,
  currentTime,
  captions,
  visual,
  isPlaying,
  isExport = false,
  transparentBg = false,
}: RenderFrameParams) {
  ctx.save();
  ctx.clearRect(0, 0, width, height);

  if (!transparentBg) {
    ctx.fillStyle = '#050509';
    ctx.fillRect(0, 0, width, height);

    const grade = COLOR_GRADES.find((g) => g.id === visual.colorGrade)?.filter ?? 'none';

    // 1) Draw video layer (real HTMLVideoElement or Demo animated studio scene)
    const canDrawVideo =
      videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0 && videoEl.videoHeight > 0;

    if (canDrawVideo && videoEl) {
      drawVideoWithCrop(ctx, videoEl, width, height, visual, grade);
    } else if (source.kind === 'demo') {
      ctx.save();
      if (grade !== 'none') ctx.filter = grade;
      renderDemoSceneFrame(ctx, width, height, currentTime, source.demoVariant ?? 'podcast', isPlaying);
      ctx.restore();
    } else {
      // NEVER draw a fake cartoon silhouette over a real video or real link!
      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      bgGrad.addColorStop(0, '#090914');
      bgGrad.addColorStop(1, '#120a24');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.font = `700 ${Math.max(16, Math.round(width * 0.036))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Loading real video frames...', width * 0.5, height * 0.46);
    }

    // Slight dark bottom scrim so captions always stay ultra-readable
    const scrim = ctx.createLinearGradient(0, height * 0.45, 0, height);
    scrim.addColorStop(0, 'rgba(0,0,0,0)');
    scrim.addColorStop(1, 'rgba(0,0,0,0.48)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, height * 0.45, width, height * 0.55);
  }

  const clipDuration = Math.max(0.5, clip.end - clip.start);
  const clipProgress = Math.max(0, Math.min(1, (currentTime - clip.start) / clipDuration));
  const elapsedInClip = Math.max(0, currentTime - clip.start);

  // 2) Live Audio Reactive Visualizer Bars (optional creator flair!)
  if (visual.showAudioVisualizer) {
    drawMiniVisualizer(ctx, width, height, currentTime, source.waveform, source.duration, visual.progressBarColor);
  }

  // 3) Top Hook Title Banner (for opening seconds)
  if (visual.showHookBanner && clip.hookText.trim() && elapsedInClip <= visual.hookDuration) {
    drawHookBanner(ctx, width, height, clip.hookText, elapsedInClip, visual.hookDuration);
  }

  // 4) Animated Burned-In Captions (10 styles x 8 animations, with lip-sync offset!)
  if (captions.enabled && clip.words.length > 0) {
    drawAnimatedCaptions(ctx, width, height, clip, currentTime - (clip.captionOffset ?? 0), captions);
  }

  // 5) Watermark / Creator Handle
  if (visual.showWatermark && visual.watermarkText.trim()) {
    ctx.save();
    const fontSize = Math.max(16, Math.round(width * 0.03));
    ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const wy = visual.progressBarPosition === 'bottom' ? height * 0.935 : height * 0.95;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillText(visual.watermarkText, width * 0.5 + 1.5, wy + 1.5);
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fillText(visual.watermarkText, width * 0.5, wy);
    ctx.restore();
  }

  // 6) Retention Progress Bar
  if (visual.showProgressBar) {
    const barH = Math.max(5, Math.round(height * 0.008));
    const by = visual.progressBarPosition === 'top' ? 0 : height - barH;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, by, width, barH);
    const barGrad = ctx.createLinearGradient(0, by, width * Math.max(0.05, clipProgress), by);
    barGrad.addColorStop(0, visual.progressBarColor);
    barGrad.addColorStop(0.5, '#7c3aed');
    barGrad.addColorStop(1, '#00f0ff');
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, by, width * clipProgress, barH);
  }

  // 7) Social Platform Safe-Zone Guides (preview only, NEVER exported)
  if (!isExport && visual.showSafeZones) {
    drawSafeZones(ctx, width, height);
  }

  ctx.restore();
}

function drawVideoWithCrop(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  cw: number,
  ch: number,
  visual: VisualSettings,
  filter: string
) {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const zoom = Math.max(1, Math.min(2.2, visual.zoom || 1));

  ctx.save();
  if (filter !== 'none') ctx.filter = filter;

  if (visual.cropMode === 'blur-fill') {
    // Blurred background cover
    ctx.save();
    ctx.filter = `${filter !== 'none' ? filter + ' ' : ''}blur(28px) brightness(0.58)`;
    const bgScale = Math.max(cw / vw, ch / vh) * 1.12;
    const bw = vw * bgScale;
    const bh = vh * bgScale;
    ctx.drawImage(video, (cw - bw) * 0.5, (ch - bh) * 0.5, bw, bh);
    ctx.restore();

    // Foreground crisp fit
    const fgScale = Math.min(cw / vw, ch / vh) * zoom;
    const fw = vw * fgScale;
    const fh = vh * fgScale;
    const fx = (cw - fw) * visual.focalX;
    const fy = (ch - fh) * 0.48;
    ctx.drawImage(video, fx, fy, fw, fh);
  } else if (visual.cropMode === 'contain') {
    const fgScale = Math.min(cw / vw, ch / vh) * zoom;
    const fw = vw * fgScale;
    const fh = vh * fgScale;
    ctx.drawImage(video, (cw - fw) * 0.5, (ch - fh) * 0.5, fw, fh);
  } else if (visual.cropMode === 'split') {
    // Split reaction dual-view (top left focal, bottom right focal)
    const halfH = ch / 2;
    const drawHalf = (destY: number, focusX: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, destY, cw, halfH);
      ctx.clip();
      const sc = Math.max(cw / vw, halfH / vh) * zoom;
      const dw = vw * sc;
      const dh = vh * sc;
      const dx = (cw - dw) * focusX;
      const dy = destY + (halfH - dh) * visual.focalY;
      ctx.drawImage(video, dx, dy, dw, dh);
      ctx.restore();
    };
    drawHalf(0, Math.max(0, Math.min(1, visual.focalX - 0.2)));
    drawHalf(halfH, Math.max(0, Math.min(1, visual.focalX + 0.2)));
    // Glowing divider line
    const divGrad = ctx.createLinearGradient(0, halfH, cw, halfH);
    divGrad.addColorStop(0, '#ff2e93');
    divGrad.addColorStop(0.5, '#7c3aed');
    divGrad.addColorStop(1, '#00f0ff');
    ctx.fillStyle = divGrad;
    ctx.fillRect(0, halfH - 2, cw, 4);
  } else {
    // Cover crop centered on focalX / focalY
    const sc = Math.max(cw / vw, ch / vh) * zoom;
    const dw = vw * sc;
    const dh = vh * sc;
    const dx = Math.min(0, Math.max(cw - dw, (cw - dw) * visual.focalX));
    const dy = Math.min(0, Math.max(ch - dh, (ch - dh) * visual.focalY));
    ctx.drawImage(video, dx, dy, dw, dh);
  }

  ctx.restore();
}

function drawMiniVisualizer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  waveform: number[],
  duration: number,
  accent: string
) {
  const barCount = 24;
  const totalW = width * 0.44;
  const gap = totalW / (barCount * 2.1);
  const barW = (totalW - gap * (barCount - 1)) / barCount;
  const startX = (width - totalW) * 0.5;
  const centerY = height * 0.875;
  const maxH = height * 0.036;
  const normPos = duration > 0 ? (time % duration) / duration : 0;

  ctx.save();
  for (let i = 0; i < barCount; i++) {
    const idx = Math.floor((normPos * waveform.length + i * 2) % Math.max(1, waveform.length));
    const wf = waveform[idx] ?? 0.4;
    const pulse = 0.55 + 0.45 * Math.abs(Math.sin(time * 7 + i * 0.55));
    const h = Math.max(4, maxH * wf * pulse);
    const x = startX + i * (barW + gap);
    const g = ctx.createLinearGradient(x, centerY - h, x, centerY + h);
    g.addColorStop(0, accent);
    g.addColorStop(1, '#00f0ff');
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.roundRect(x, centerY - h * 0.5, barW, h, barW * 0.5);
    ctx.fill();
  }
  ctx.restore();
}

function drawHookBanner(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: string,
  elapsed: number,
  duration: number
) {
  const enter = Math.min(1, elapsed / 0.28);
  const exit = elapsed > duration - 0.35 ? Math.max(0, (duration - elapsed) / 0.35) : 1;
  const alpha = Math.min(enter, exit);
  const slideY = (1 - easeOutBack(enter)) * -28;

  ctx.save();
  ctx.globalAlpha = alpha;
  const fontSize = Math.max(20, Math.round(width * 0.044));
  ctx.font = `900 ${fontSize}px "Montserrat", sans-serif`;
  const maxW = width * 0.84;
  const words = text.toUpperCase().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxW - 36 && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);

  const lineH = fontSize * 1.24;
  const boxW = Math.min(
    maxW,
    Math.max(...lines.map((l) => ctx.measureText(l).width)) + fontSize * 1.3
  );
  const boxH = lines.length * lineH + fontSize * 0.65;
  const bx = (width - boxW) * 0.5;
  const by = height * 0.145 + slideY;

  // Gradient pill card
  const bg = ctx.createLinearGradient(bx, by, bx + boxW, by + boxH);
  bg.addColorStop(0, 'rgba(255, 46, 147, 0.94)');
  bg.addColorStop(0.55, 'rgba(124, 58, 237, 0.94)');
  bg.addColorStop(1, 'rgba(0, 200, 255, 0.94)');
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(bx, by, boxW, boxH, Math.min(22, boxH * 0.35));
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line, idx) => {
    ctx.fillText(line, width * 0.5, by + fontSize * 0.34 + lineH * (idx + 0.5));
  });
  ctx.restore();
}

function drawAnimatedCaptions(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  clip: ReelClip,
  currentTime: number,
  settings: CaptionSettings
) {
  const preset = CAPTION_STYLES.find((s) => s.id === settings.styleId) ?? CAPTION_STYLES[0];
  const chunks = groupWordsIntoChunks(clip.words, settings.wordsPerLine);

  // Find active chunk (with slight hold so captions never flicker abruptly)
  let activeChunk = chunks.find((c) => currentTime >= c.start - 0.08 && currentTime <= c.end + 0.14);
  if (!activeChunk && chunks.length > 0) {
    if (currentTime < chunks[0].start) activeChunk = chunks[0];
    else {
      const prev = [...chunks].reverse().find((c) => c.end <= currentTime);
      if (prev && currentTime - prev.end < 0.7) activeChunk = prev;
    }
  }
  if (!activeChunk) return;

  const fontSize = Math.round((settings.fontSize / 1080) * height * 0.92);
  const scaleFactor = Math.max(0.45, width / 1080);
  const finalFontSize = Math.max(18, fontSize);
  const useUpper = settings.uppercase ?? preset.uppercase;

  ctx.save();
  ctx.font = `${preset.fontWeight} ${finalFontSize}px ${preset.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const maxRowWidth = width * 0.82;
  const wordGap = finalFontSize * 0.32;

  // Prepare display words
  const displayWords = activeChunk.words.map((w) => {
    const raw = useUpper ? w.text.toUpperCase() : w.text;
    const withEmoji = settings.autoEmoji && w.emoji ? `${raw} ${w.emoji}` : raw;
    return {
      word: w,
      text: withEmoji,
      rawText: raw,
      isActive: currentTime >= w.start - 0.04 && currentTime <= w.end + 0.04,
      isPast: currentTime > w.end + 0.04,
      progress: Math.max(0, Math.min(1, (currentTime - w.start) / Math.max(0.08, w.end - w.start))),
      measured: ctx.measureText(withEmoji).width,
    };
  });

  // Wrap into 1 or 2 lines
  const rows: (typeof displayWords)[] = [];
  let row: typeof displayWords = [];
  let rowW = 0;
  for (const dw of displayWords) {
    const nextW = row.length === 0 ? dw.measured : rowW + wordGap + dw.measured;
    if (row.length > 0 && nextW > maxRowWidth && rows.length < settings.maxLines - 1) {
      rows.push(row);
      row = [dw];
      rowW = dw.measured;
    } else {
      row.push(dw);
      rowW = nextW;
    }
  }
  if (row.length > 0) rows.push(row);

  // Auto-fit row scale if any line exceeds safe horizontal width (prevents edge clipping!)
  const widestMeasuredRow = Math.max(
    1,
    ...rows.map((r) => r.reduce((acc, item, idx) => acc + item.measured + (idx > 0 ? wordGap : 0), 0))
  );
  const fitScale = widestMeasuredRow > maxRowWidth ? maxRowWidth / widestMeasuredRow : 1;
  const effectiveFontSize = finalFontSize * fitScale;
  const effectiveGap = wordGap * fitScale;

  if (fitScale < 1) {
    ctx.font = `${preset.fontWeight} ${Math.max(16, Math.round(effectiveFontSize))}px ${preset.fontFamily}`;
    rows.forEach((r) => {
      r.forEach((item) => {
        item.measured = ctx.measureText(item.text).width;
      });
    });
  }

  const lineH = effectiveFontSize * 1.28;
  const centerY = (settings.positionY / 100) * height;
  const blockH = rows.length * lineH;
  const startY = centerY - blockH * 0.5 + lineH * 0.5;

  // Draw chunk backdrop box for Glass / Terminal / custom showBox
  if (preset.bgColor || settings.showBox) {
    const widest = Math.max(
      ...rows.map((r) => r.reduce((acc, item, idx) => acc + item.measured + (idx > 0 ? effectiveGap : 0), 0))
    );
    const padX = effectiveFontSize * 0.55;
    const padY = effectiveFontSize * 0.36;
    const bx = width * 0.5 - widest * 0.5 - padX;
    const by = startY - lineH * 0.5 - padY;
    ctx.save();
    ctx.fillStyle = preset.bgColor ?? 'rgba(6, 6, 16, 0.72)';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 24 * scaleFactor;
    ctx.beginPath();
    ctx.roundRect(bx, by, widest + padX * 2, blockH + padY * 2, Math.min(28, effectiveFontSize * 0.55));
    ctx.fill();
    ctx.strokeStyle =
      preset.id === 'typewriter' ? 'rgba(0,245,160,0.4)' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = Math.max(1.5, 2.5 * scaleFactor);
    ctx.stroke();
    ctx.restore();
  }

  // Chunk-level entrance progress
  const chunkElapsed = Math.max(0, currentTime - activeChunk.start);
  const chunkEnter = Math.min(1, chunkElapsed / 0.24);

  rows.forEach((r, rowIdx) => {
    const totalRowW = r.reduce((acc, item, idx) => acc + item.measured + (idx > 0 ? effectiveGap : 0), 0);
    let cursorX = width * 0.5 - totalRowW * 0.5;
    const rowY = startY + rowIdx * lineH;

    r.forEach((item, wIdx) => {
      const wx = cursorX + item.measured * 0.5;
      cursorX += item.measured + effectiveGap;

      // Compute animation transform
      let scale = 1;
      let offsetY = 0;
      let alpha = 1;
      let rotation = 0;
      let renderText = item.text;

      if (preset.id === 'comic') {
        rotation = wIdx % 2 === 0 ? -0.04 : 0.035;
      }

      const wp = item.progress;
      switch (settings.animationId) {
        case 'pop':
          if (item.isActive) {
            scale = 1 + 0.2 * easeOutBack(Math.min(1, wp * 2.2));
            offsetY = -finalFontSize * 0.08 * Math.sin(wp * Math.PI);
          }
          break;
        case 'zoom-slam':
          if (item.isActive) {
            const p = Math.min(1, wp * 3);
            scale = 1.45 - 0.35 * easeOutCubic(p);
          } else if (!item.isPast) {
            alpha = 0.45;
          }
          break;
        case 'slide-up':
          offsetY = (1 - easeOutCubic(Math.min(1, chunkEnter * 1.15))) * finalFontSize * 0.7;
          alpha = easeOutCubic(Math.min(1, chunkEnter * 1.25));
          if (item.isActive) scale = 1.08;
          break;
        case 'wave':
          offsetY = Math.sin(currentTime * 8 + wIdx * 0.9) * finalFontSize * 0.14;
          if (item.isActive) scale = 1.14;
          break;
        case 'typewriter': {
          if (!item.isActive && !item.isPast) {
            alpha = 0;
          } else if (item.isActive) {
            const chars = Math.max(1, Math.ceil(item.rawText.length * Math.min(1, wp * 1.4)));
            renderText = item.rawText.slice(0, chars);
          }
          break;
        }
        case 'glow-pulse':
          if (item.isActive) {
            scale = 1.06 + 0.06 * Math.sin(currentTime * 14);
          }
          break;
        case 'fade':
          alpha = item.isActive ? 1 : item.isPast ? 0.82 : 0.42;
          break;
        case 'karaoke':
        default:
          if (item.isActive) scale = 1.08;
          break;
      }

      if (alpha <= 0.01) return;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(wx, rowY + offsetY);
      if (rotation) ctx.rotate(rotation);
      ctx.scale(scale, scale);

      // Highlighter Marker Box behind active word
      if (preset.id === 'highlighter' && item.isActive) {
        const pw = item.measured + finalFontSize * 0.32;
        const ph = finalFontSize * 1.12;
        ctx.fillStyle = settings.accentColor;
        ctx.beginPath();
        ctx.roundRect(-pw * 0.5, -ph * 0.52, pw, ph, Math.max(8, finalFontSize * 0.18));
        ctx.fill();
      }

      // Shadow / Neon Glow
      if (settings.animationId === 'glow-pulse' && item.isActive) {
        ctx.shadowColor = settings.activeColor;
        ctx.shadowBlur = 34 * scaleFactor;
      } else if (preset.shadowColor) {
        ctx.shadowColor = item.isActive && preset.id === 'neon' ? settings.activeColor : preset.shadowColor;
        ctx.shadowBlur = (preset.shadowBlur ?? 16) * scaleFactor;
        if (preset.id === 'comic') {
          ctx.shadowOffsetX = 6 * scaleFactor;
          ctx.shadowOffsetY = 6 * scaleFactor;
        }
      }

      // Stroke
      if (settings.showStroke && preset.strokeWidth > 0 && !(preset.id === 'highlighter' && item.isActive)) {
        ctx.lineJoin = 'round';
        ctx.miterLimit = 2;
        ctx.lineWidth = preset.strokeWidth * scaleFactor * (finalFontSize / 56);
        ctx.strokeStyle =
          preset.id === 'outline' && item.isActive ? settings.activeColor : preset.strokeColor;
        ctx.strokeText(renderText, 0, 0);
      }

      // Fill color (gradient for Aurora / Fire, hollow outline for Outline Echo idle words)
      if (preset.id === 'outline' && !item.isActive && !item.isPast) {
        ctx.lineWidth = Math.max(2, 3.5 * scaleFactor);
        ctx.strokeStyle = settings.primaryColor;
        ctx.strokeText(renderText, 0, 0);
      } else if (settings.animationId === 'karaoke' && item.isActive) {
        // Left-to-right karaoke fill wipe
        ctx.fillStyle = settings.primaryColor;
        ctx.fillText(renderText, 0, 0);
        ctx.save();
        ctx.beginPath();
        ctx.rect(-item.measured * 0.55, -finalFontSize, item.measured * 1.1 * item.progress, finalFontSize * 2);
        ctx.clip();
        ctx.fillStyle = settings.activeColor;
        ctx.fillText(renderText, 0, 0);
        ctx.restore();
      } else if (preset.id === 'aurora' && item.isActive) {
        const g = ctx.createLinearGradient(-item.measured * 0.5, -finalFontSize * 0.4, item.measured * 0.5, finalFontSize * 0.4);
        g.addColorStop(0, settings.activeColor);
        g.addColorStop(0.5, '#ffb703');
        g.addColorStop(1, settings.accentColor);
        ctx.fillStyle = g;
        ctx.fillText(renderText, 0, 0);
      } else if (preset.id === 'fire' && item.isActive) {
        const g = ctx.createLinearGradient(0, -finalFontSize * 0.5, 0, finalFontSize * 0.5);
        g.addColorStop(0, '#fff700');
        g.addColorStop(0.55, settings.activeColor);
        g.addColorStop(1, settings.accentColor);
        ctx.fillStyle = g;
        ctx.fillText(renderText, 0, 0);
      } else if (preset.id === 'highlighter' && item.isActive) {
        ctx.fillStyle = '#050509';
        ctx.fillText(renderText, 0, 0);
      } else if (item.isActive || item.word.highlighted) {
        ctx.fillStyle = item.isActive ? settings.activeColor : settings.accentColor;
        ctx.fillText(renderText, 0, 0);
      } else {
        ctx.fillStyle = settings.primaryColor;
        ctx.fillText(renderText, 0, 0);
      }

      ctx.restore();
    });
  });

  ctx.restore();
}

function drawSafeZones(ctx: CanvasRenderingContext2D, width: number, height: number) {
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.55)';
  ctx.setLineDash([8, 8]);
  ctx.lineWidth = 2;

  // Top Reels/TikTok header zone
  ctx.fillStyle = 'rgba(0, 240, 255, 0.08)';
  ctx.fillRect(0, 0, width, height * 0.12);
  ctx.strokeRect(1, 1, width - 2, height * 0.12);

  // Right action buttons column
  ctx.fillRect(width * 0.82, height * 0.45, width * 0.18, height * 0.38);
  ctx.strokeRect(width * 0.82, height * 0.45, width * 0.18, height * 0.38);

  // Bottom caption/CTA overlay zone
  ctx.fillRect(0, height * 0.82, width, height * 0.18);
  ctx.strokeRect(1, height * 0.82, width - 2, height * 0.18 - 1);

  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(0, 240, 255, 0.9)';
  ctx.font = `700 ${Math.max(12, Math.round(width * 0.025))}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('TOP UI ZONE', width * 0.5, height * 0.065);
  ctx.fillText('CAPTION / DESC SAFE ZONE', width * 0.5, height * 0.91);
  ctx.restore();
}

function easeOutCubic(x: number): number {
  return 1 - Math.pow(1 - x, 3);
}

function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}
