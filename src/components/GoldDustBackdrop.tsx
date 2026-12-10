import { useEffect, useMemo, useState } from 'react';
import { useInputMode } from '../lib/inputMode';

interface ParticleSpec {
  id: number;
  leftPct: number;
  topPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  driftPx: number;
  opacity: number;
}

export function GoldDustBackdrop({ heroBgUrl }: { heroBgUrl?: string }) {
  const inputMode = useInputMode();
  const [isWideViewport, setIsWideViewport] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [pageHidden, setPageHidden] = useState(false);

  useEffect(() => {
    const mqWide = window.matchMedia('(min-width: 768px)');
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const syncState = () => {
      setIsWideViewport(mqWide.matches);
      setReducedMotion(mqMotion.matches);
    };
    const handleVisibility = () => {
      setPageHidden(document.hidden);
    };

    syncState();
    handleVisibility();

    mqWide.addEventListener('change', syncState);
    mqMotion.addEventListener('change', syncState);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      mqWide.removeEventListener('change', syncState);
      mqMotion.removeEventListener('change', syncState);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Touch mode or narrow viewport: max 18 particles. Desktop mouse mode: 48 particles.
  const maxParticles = inputMode === 'mouse' && isWideViewport ? 48 : 18;

  const particles = useMemo<ParticleSpec[]>(() => {
    const list: ParticleSpec[] = [];
    for (let i = 0; i < maxParticles; i++) {
      const seed = (i * 9301 + 49297) % 233280;
      const r1 = seed / 233280;
      const r2 = ((i * 7919 + 12347) % 10000) / 10000;
      const r3 = ((i * 3571 + 9187) % 10000) / 10000;
      list.push({
        id: i,
        leftPct: Math.round(r1 * 96) + 2,
        topPct: Math.round(r2 * 92) + 6,
        sizePx: 2 + Math.round(r3 * 3),
        durationSec: 7 + Math.round(r1 * 8),
        delaySec: -Math.round(r2 * 10),
        driftPx: Math.round((r3 - 0.5) * 28),
        opacity: 0.25 + r2 * 0.45,
      });
    }
    return list;
  }, [maxParticles]);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 overflow-hidden z-0 ${
        pageHidden ? 'dust-paused' : ''
      }`}
    >
      {heroBgUrl ? (
        <div
          className="absolute inset-0 bg-cover bg-center opacity-25"
          style={{ backgroundImage: `url(${heroBgUrl})` }}
        />
      ) : null}

      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 78% 52% at 50% -6%, rgba(212, 175, 55, 0.16) 0%, rgba(15, 33, 62, 0.68) 45%, #0A1628 86%)',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle 420px at 14% 28%, rgba(243, 229, 171, 0.06), transparent 70%), radial-gradient(circle 460px at 86% 72%, rgba(212, 175, 55, 0.07), transparent 70%)',
        }}
      />

      {!reducedMotion &&
        particles.map((p) => (
          <span
            key={p.id}
            className="axp-dust-particle"
            style={
              {
                left: `${p.leftPct}%`,
                top: `${p.topPct}%`,
                width: `${p.sizePx}px`,
                height: `${p.sizePx}px`,
                '--dust-duration': `${p.durationSec}s`,
                '--dust-delay': `${p.delaySec}s`,
                '--dust-drift': `${p.driftPx}px`,
                '--dust-opacity': String(p.opacity),
              } as React.CSSProperties
            }
          />
        ))}
    </div>
  );
}
