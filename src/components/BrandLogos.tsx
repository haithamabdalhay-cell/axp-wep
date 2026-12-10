import { useState } from 'react';
import { PartnerLogoConfig } from '../types/event';

interface GroupMedallionLogoProps {
  logoUrl: string;
  size?: 'hero' | 'compact' | 'reception';
}

export function GroupMedallionLogo({ logoUrl, size = 'hero' }: GroupMedallionLogoProps) {
  const [failed, setFailed] = useState(false);

  if (size === 'compact') {
    if (failed) {
      return (
        <span className="font-display text-xs font-extrabold tracking-[0.2em] axp-gold-text select-none">
          AXP GROUP
        </span>
      );
    }
    return (
      <div className="w-10 h-10 rounded-full axp-medallion flex items-center justify-center p-1.5 select-none">
        <img
          src={logoUrl}
          alt="AXP Group"
          width={120}
          height={51}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          style={{ filter: 'brightness(0) invert(1)' }}
          className="w-full h-auto object-contain"
        />
      </div>
    );
  }

  return (
    <div className="w-24 h-24 sm:w-28 sm:h-28 p-4 rounded-full axp-medallion flex items-center justify-center mx-auto select-none">
      {failed ? (
        <span className="font-display text-xs sm:text-sm font-extrabold tracking-[0.18em] axp-gold-text text-center leading-tight">
          AXP
          <br />
          GROUP
        </span>
      ) : (
        <img
          src={logoUrl}
          alt="AXP Group"
          width={120}
          height={51}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          style={{ filter: 'brightness(0) invert(1)' }}
          className="w-full h-auto object-contain transition-opacity duration-300"
        />
      )}
    </div>
  );
}

export function CroppedPartnerLogo({
  partner,
  scale = 1,
  desktopScale,
  delayMs = 0,
}: {
  partner: PartnerLogoConfig;
  scale?: number;
  desktopScale?: number;
  delayMs?: number;
}) {
  const [failed, setFailed] = useState(false);

  // Enforce >= 100px width for Denaro fine line-art legibility
  const computeWidth = (s: number) => {
    const raw = Math.round(partner.w * s);
    return partner.id === 'denaro' ? Math.max(100, raw) : raw;
  };

  const widthPx = computeWidth(scale);
  const lgWidthPx = desktopScale ? computeWidth(desktopScale) : widthPx;
  const [rw, rh] = partner.aspect.split('/').map((n) => Number(n.trim()) || 1);
  const heightPx = Math.round((widthPx * rh) / rw);

  if (failed) {
    return (
      <span
        dir="ltr"
        className="font-display text-xs sm:text-sm font-bold tracking-[0.22em] text-[#F3E5AB] px-2 select-none"
      >
        {partner.id === 'denaro' ? 'DENARO' : partner.id.toUpperCase()}
      </span>
    );
  }

  return (
    <div
      className="logo-crop logo-crop-responsive select-none animate-gala-enter"
      style={
        {
          '--crop-w': `${widthPx}px`,
          '--crop-w-lg': `${lgWidthPx}px`,
          aspectRatio: partner.aspect,
          animationDelay: `${delayMs}ms`,
        } as React.CSSProperties
      }
    >
      <img
        src={partner.url}
        alt={partner.label}
        width={widthPx}
        height={heightPx}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        style={{
          width: partner.imgWidth,
          marginLeft: partner.marginLeft,
          marginTop: partner.marginTop,
          filter: partner.filter,
        }}
      />
    </div>
  );
}
