import React, { useEffect, useState } from 'react';

interface AuroraBackgroundProps {
  subtle?: boolean;
}

export const AuroraBackground: React.FC<AuroraBackgroundProps> = ({ subtle = false }) => {
  const [cursor, setCursor] = useState({ x: 50, y: 35 });

  useEffect(() => {
    // Interactive aura follows pointer smoothly on Windows/desktop without taxing Android touch
    const isFinePointer = window.matchMedia?.('(pointer: fine)').matches;
    if (!isFinePointer) return;

    let raf = 0;
    const handleMove = (e: MouseEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        setCursor({
          x: (e.clientX / window.innerWidth) * 100,
          y: (e.clientY / window.innerHeight) * 100,
        });
      });
    };
    window.addEventListener('mousemove', handleMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', handleMove);
    };
  }, []);

  const opacityClass = subtle ? 'opacity-35' : 'opacity-60';

  return (
    <div className="fixed inset-0 -z-10 overflow-hidden bg-void pointer-events-none" aria-hidden="true">
      {/* Morphing Aurora Liquid Gradient Orbs */}
      <div
        className={`orb-1 absolute -top-[18%] -left-[12%] h-[58vw] w-[58vw] min-h-[360px] min-w-[360px] rounded-full blur-[110px] ${opacityClass}`}
        style={{
          background: 'radial-gradient(circle, var(--nx-c1) 0%, transparent 68%)',
        }}
      />
      <div
        className={`orb-2 absolute top-[12%] -right-[16%] h-[52vw] w-[52vw] min-h-[340px] min-w-[340px] rounded-full blur-[120px] ${opacityClass}`}
        style={{
          background: 'radial-gradient(circle, var(--nx-c3) 0%, transparent 68%)',
        }}
      />
      <div
        className={`orb-3 absolute -bottom-[22%] left-[22%] h-[56vw] w-[56vw] min-h-[360px] min-w-[360px] rounded-full blur-[130px] ${subtle ? 'opacity-28' : 'opacity-50'}`}
        style={{
          background: 'radial-gradient(circle, var(--nx-c2) 0%, transparent 68%)',
        }}
      />
      <div
        className={`orb-1 absolute bottom-[12%] right-[18%] h-[28vw] w-[28vw] min-h-[220px] min-w-[220px] rounded-full blur-[100px] ${subtle ? 'opacity-15' : 'opacity-30'}`}
        style={{
          background: 'radial-gradient(circle, var(--nx-c4) 0%, transparent 70%)',
        }}
      />

      {/* Interactive Pointer-Tracking Glow */}
      <div
        className="absolute inset-0 transition-opacity duration-500 hidden md:block"
        style={{
          background: `radial-gradient(560px circle at ${cursor.x}% ${cursor.y}%, color-mix(in srgb, var(--nx-c1) ${subtle ? '10%' : '18%'}, transparent), transparent 65%)`,
        }}
      />

      {/* Architectural Mesh Grid */}
      <div className="nx-grid-bg absolute inset-0" />

      {/* Subtle Cinematic Film Grain */}
      <div className="nx-noise absolute inset-0" />
    </div>
  );
};
