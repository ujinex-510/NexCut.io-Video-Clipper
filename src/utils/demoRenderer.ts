/**
 * Renders vibrant, realistic animated studio scenes for NexCut.io Demo Projects
 * so users can immediately test slicing, reframing, caption styles, and REAL video export!
 */
export function renderDemoSceneFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  variant: 'podcast' | 'tech' | 'fitness' = 'podcast',
  isPlaying = true
) {
  const palettes = {
    podcast: {
      bg0: '#0a0418',
      bg1: '#230a3a',
      bg2: '#071b2d',
      accent1: '#ff2e93',
      accent2: '#00f0ff',
      accent3: '#7c3aed',
      label: 'STUDIO PULSE PODCAST',
      hostA: 'ALEX',
      hostB: 'MAYA',
    },
    tech: {
      bg0: '#030b14',
      bg1: '#0a1f3d',
      bg2: '#1d0b3a',
      accent1: '#00f0ff',
      accent2: '#7c3aed',
      accent3: '#00f5a0',
      label: 'VOLT LABS · LIVE DEMO',
      hostA: 'DEV',
      hostB: 'AI',
    },
    fitness: {
      bg0: '#160506',
      bg1: '#3a0d16',
      bg2: '#1e0a24',
      accent1: '#ff4d00',
      accent2: '#ffb703',
      accent3: '#ff2e93',
      label: 'APEX MOTION · SESSION 04',
      hostA: 'COACH',
      hostB: 'FLOW',
    },
  };

  const p = palettes[variant];
  const t = isPlaying ? time : Math.max(0.4, time);

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, p.bg0);
  grad.addColorStop(0.5, p.bg1);
  grad.addColorStop(1, p.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Morphing bokeh studio lights
  const lights = [
    {
      x: width * (0.25 + 0.16 * Math.sin(t * 0.7)),
      y: height * (0.24 + 0.1 * Math.cos(t * 0.5)),
      r: Math.max(width, height) * 0.45,
      color: p.accent1,
    },
    {
      x: width * (0.78 + 0.14 * Math.cos(t * 0.6)),
      y: height * (0.36 + 0.12 * Math.sin(t * 0.8)),
      r: Math.max(width, height) * 0.42,
      color: p.accent2,
    },
    {
      x: width * (0.48 + 0.1 * Math.sin(t * 0.9)),
      y: height * (0.78 + 0.08 * Math.cos(t * 0.4)),
      r: Math.max(width, height) * 0.4,
      color: p.accent3,
    },
  ];
  for (const light of lights) {
    const rad = ctx.createRadialGradient(light.x, light.y, 0, light.x, light.y, light.r);
    rad.addColorStop(0, hexAlpha(light.color, 0.46));
    rad.addColorStop(0.55, hexAlpha(light.color, 0.14));
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, width, height);
  }

  // Subtle architectural grid lines
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.055)';
  ctx.lineWidth = Math.max(1, width * 0.0014);
  const step = Math.max(36, Math.round(width / 16));
  for (let x = 0; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();

  // Stylized talking-head / speaker silhouette + neon acoustic rings
  const cx = width * 0.5;
  const cy = height * 0.42;
  const baseR = Math.min(width, height) * 0.19;
  const speakPulse = 1 + 0.08 * Math.sin(t * 9.5) * Math.sin(t * 3.1);

  for (let ring = 3; ring >= 1; ring--) {
    const r = baseR * (1 + ring * 0.28 + Math.sin(t * 3.4 + ring) * 0.06) * speakPulse;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = hexAlpha(ring % 2 === 0 ? p.accent2 : p.accent1, 0.18 / ring + 0.1);
    ctx.lineWidth = Math.max(2, width * 0.003);
    ctx.stroke();
  }

  // Studio desk / vignette frame at bottom
  const glow = ctx.createRadialGradient(cx, cy, baseR * 0.2, cx, cy, baseR * 1.15);
  glow.addColorStop(0, hexAlpha(p.accent1, 0.85));
  glow.addColorStop(0.5, hexAlpha(p.accent3, 0.65));
  glow.addColorStop(1, hexAlpha(p.accent2, 0.25));
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, baseR * speakPulse, 0, Math.PI * 2);
  ctx.fill();

  // Stylized speaker bust
  ctx.save();
  ctx.fillStyle = 'rgba(8, 8, 18, 0.82)';
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = Math.max(2, width * 0.003);
  // Head
  ctx.beginPath();
  ctx.arc(cx, cy - baseR * 0.18, baseR * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Shoulders
  ctx.beginPath();
  ctx.ellipse(cx, cy + baseR * 0.48, baseR * 0.62, baseR * 0.36, 0, Math.PI, 0, false);
  ctx.lineTo(cx + baseR * 0.62, cy + baseR * 0.62);
  ctx.lineTo(cx - baseR * 0.62, cy + baseR * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Studio Mic icon
  const micX = cx + baseR * 0.46;
  const micY = cy + baseR * 0.05;
  ctx.strokeStyle = p.accent2;
  ctx.lineWidth = Math.max(3, width * 0.006);
  ctx.beginPath();
  ctx.moveTo(micX + baseR * 0.28, micY + baseR * 0.5);
  ctx.lineTo(micX, micY);
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(micX - baseR * 0.08, micY - baseR * 0.18, baseR * 0.16, baseR * 0.26, baseR * 0.08);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Subtle floating particles
  for (let i = 0; i < 18; i++) {
    const px = ((i * 173 + t * (16 + (i % 5) * 8)) % width);
    const py = ((i * 97 + Math.sin(t * 1.1 + i) * 60 + height) % height);
    const pr = Math.max(1.8, (i % 4) * (width * 0.0022));
    ctx.fillStyle = hexAlpha(i % 2 === 0 ? p.accent2 : p.accent1, 0.45);
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Top studio pill badge
  const pillW = Math.min(width * 0.72, 340);
  const pillH = Math.max(26, height * 0.036);
  const pillX = (width - pillW) * 0.5;
  const pillY = height * 0.06;
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.stroke();

  // Live red/cyan dot
  const blink = 0.55 + 0.45 * Math.sin(t * 5);
  ctx.fillStyle = hexAlpha(p.accent1, blink);
  ctx.beginPath();
  ctx.arc(pillX + pillH * 0.55, pillY + pillH * 0.5, pillH * 0.16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = `700 ${Math.round(pillH * 0.4)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.label, width * 0.5 + pillH * 0.2, pillY + pillH * 0.52);
  ctx.restore();

  // Soft cinematic vignette
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.28,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.74
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(3,3,8,0.68)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}

function hexAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}
