import { CSSProperties } from 'react';

export function GoldDustBackdrop({ heroBgUrl }: { heroBgUrl?: string }) {
  const bgStyle: CSSProperties = {
    background:
      'linear-gradient(180deg, #0D1C32 0%, #081322 52%, #060F1C 100%)',
  };

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      style={bgStyle}
    >
      {heroBgUrl ? (
        <div
          className="absolute inset-0 bg-cover bg-center opacity-20"
          style={{ backgroundImage: `url(${heroBgUrl})` }}
        />
      ) : null}
    </div>
  );
}
