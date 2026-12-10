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
        <span className="font-display text-sm font-bold tracking-[0.16em] text-[#E5CA84] select-none">
          AXP GROUP
        </span>
      );
    }
    return (
      <div className="w-10 h-10 flex items-center justify-center select-none">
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
    <div className="w-24 h-24 sm:w-28 sm:h-28 p-4 rounded-full border border-[#D6B86C]/35 bg-[#0A182B] flex items-center justify-center mx-auto select-none">
      {failed ? (
        <span className="font-display text-sm font-bold tracking-[0.14em] text-[#E5CA84] text-center leading-tight">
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
          className="w-full h-auto object-contain"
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
        className="font-display text-sm font-bold tracking-[0.18em] text-[#E5CA84] px-2 select-none"
      >
        {partner.id === 'denaro' ? 'DENARO' : partner.id.toUpperCase()}
      </span>
    );
  }

  return (
    <div
      className="logo-crop logo-crop-responsive select-none"
      style={
        {
          '--crop-w': `${widthPx}px`,
          '--crop-w-lg': `${lgWidthPx}px`,
          aspectRatio: partner.aspect,
          transitionDelay: `${delayMs}ms`,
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
