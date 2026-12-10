import { ArrowLeft } from 'lucide-react';
import { GuestTabId, PartnerLogoConfig, VenueLogoConfig } from '../types/event';
import {
  handleDesktopCardMove,
  resetDesktopCardTilt,
  triggerGoldRipple,
} from '../lib/motionUtils';
import { CroppedPartnerLogo, GroupMedallionLogo } from './BrandLogos';

interface HeroWelcomeProps {
  groupLogoUrl: string;
  partners: PartnerLogoConfig[];
  venue: VenueLogoConfig;
  mgmtLabel: string;
  mgmtRoleAr: string;
  onSelectTab: (tab: GuestTabId) => void;
}

function GoldDiamondDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`w-full max-w-2xl mx-auto flex items-center justify-center ${className}`} aria-hidden="true">
      <svg viewBox="0 0 600 18" className="w-full h-4 overflow-visible">
        <defs>
          <linearGradient id="divLineR" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(212,175,55,0)" />
            <stop offset="100%" stopColor="rgba(243,229,171,0.75)" />
          </linearGradient>
          <linearGradient id="divLineL" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(243,229,171,0.75)" />
            <stop offset="100%" stopColor="rgba(212,175,55,0)" />
          </linearGradient>
        </defs>
        <line x1="20" y1="9" x2="284" y2="9" stroke="url(#divLineR)" strokeWidth="1" />
        <polygon points="300,2 307,9 300,16 293,9" fill="#FFF3C4" stroke="#D4AF37" strokeWidth="1" />
        <circle cx="288" cy="9" r="1.4" fill="#D4AF37" />
        <circle cx="312" cy="9" r="1.4" fill="#D4AF37" />
        <line x1="316" y1="9" x2="580" y2="9" stroke="url(#divLineL)" strokeWidth="1" />
      </svg>
    </div>
  );
}

/* Large (>=140px) Featured Time Capsule Illustration */
function FeaturedCapsuleArtwork() {
  return (
    <svg
      viewBox="0 0 220 200"
      className="w-[155px] h-[155px] sm:w-[215px] sm:h-[200px] shrink-0 select-none pointer-events-none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="featAura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255, 243, 196, 0.34)" />
          <stop offset="55%" stopColor="rgba(212, 175, 55, 0.12)" />
          <stop offset="100%" stopColor="rgba(212, 175, 55, 0)" />
        </radialGradient>
        <linearGradient id="featGoldBody" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF3C4" />
          <stop offset="45%" stopColor="#E6C25A" />
          <stop offset="100%" stopColor="#A67C1E" />
        </linearGradient>
        <linearGradient id="featNavyShell" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1B3B6F" />
          <stop offset="65%" stopColor="#0F213E" />
          <stop offset="100%" stopColor="#071122" />
        </linearGradient>
      </defs>

      <circle cx="110" cy="100" r="88" fill="url(#featAura)" className="svg-capsule-glow" />
      <circle cx="110" cy="100" r="74" fill="none" stroke="rgba(243,229,171,0.22)" strokeDasharray="3 5" strokeWidth="1.2" />

      <g transform="rotate(-18 110 100)">
        <path
          d="M52 100 C52 72 74 52 102 52 H112 V148 H102 C74 148 52 128 52 100 Z"
          fill="url(#featGoldBody)"
        />
        <path
          d="M66 96 C66 77 80 63 102 63"
          fill="none"
          stroke="rgba(255,255,255,0.62)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M112 52 H122 C150 52 172 72 172 100 C172 128 150 148 122 148 H112 Z"
          fill="url(#featNavyShell)"
          stroke="#FFF3C4"
          strokeWidth="2.5"
        />
        <line x1="126" y1="84" x2="152" y2="84" stroke="rgba(243,229,171,0.35)" strokeWidth="2" strokeLinecap="round" />
        <line x1="126" y1="98" x2="146" y2="98" stroke="rgba(243,229,171,0.22)" strokeWidth="2" strokeLinecap="round" />
        <rect x="104" y="47" width="14" height="106" rx="7" fill="url(#featGoldBody)" stroke="#0A1628" strokeWidth="1.5" />
        <text
          x="111"
          y="104"
          textAnchor="middle"
          fill="#0A1628"
          fontSize="11"
          fontWeight="800"
          transform="rotate(-90 111 100)"
          letterSpacing="1.5"
        >
          2027
        </text>
      </g>

      <g fill="#FFF3C4" className="svg-capsule-glow">
        <path d="M40 42 L44 52 L54 56 L44 60 L40 70 L36 60 L26 56 L36 52 Z" />
        <path d="M174 36 L176 42 L182 44 L176 46 L174 52 L172 46 L166 44 L172 42 Z" />
        <path d="M168 148 L171 155 L178 158 L171 161 L168 168 L165 161 L158 158 L165 155 Z" />
        <circle cx="52" cy="154" r="3" />
        <circle cx="186" cy="96" r="2.2" fill="#D4AF37" />
      </g>
    </svg>
  );
}

/* Consistent ~104px Compact Card Illustration 1: Wax-seal Envelope (fully inside top-left corner) */
function QuestionsWaxSealArtwork() {
  return (
    <svg
      viewBox="0 0 120 120"
      className="w-[104px] h-[104px] pointer-events-none select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="envGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF3C4" />
          <stop offset="55%" stopColor="#D4AF37" />
          <stop offset="100%" stopColor="#9A7218" />
        </linearGradient>
        <radialGradient id="waxGlow" cx="40%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FFF3C4" />
          <stop offset="55%" stopColor="#D4AF37" />
          <stop offset="100%" stopColor="#8B6512" />
        </radialGradient>
      </defs>
      <g transform="rotate(-10 60 60)">
        <rect
          x="12"
          y="26"
          width="96"
          height="68"
          rx="8"
          fill="#0F2342"
          stroke="rgba(243,229,171,0.6)"
          strokeWidth="2"
        />
        <path
          d="M15 30 L60 64 L105 30"
          fill="rgba(212,175,55,0.1)"
          stroke="url(#envGold)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M15 90 L44 63 M105 90 L76 63" stroke="rgba(212,175,55,0.34)" strokeWidth="1.4" />
        <circle cx="60" cy="63" r="15" fill="url(#waxGlow)" stroke="#FFF3C4" strokeWidth="1.6" />
        <circle cx="60" cy="63" r="10.5" fill="none" stroke="#0A1628" strokeOpacity="0.45" strokeWidth="1.2" />
        <text x="60" y="66.5" textAnchor="middle" fill="#0A1628" fontSize="8.5" fontWeight="800" letterSpacing="0.8">
          AXP
        </text>
      </g>
      <path d="M102 18 L104 23 L109 25 L104 27 L102 32 L100 27 L95 25 L100 23 Z" fill="#FFF3C4" opacity="0.85" />
    </svg>
  );
}

/* Consistent ~104px Compact Card Illustration 2: Vinyl Disc + Top-Left Equalizer Bars at 40% Opacity */
function DjRadarArtwork() {
  return (
    <svg
      viewBox="0 0 120 120"
      className="w-[104px] h-[104px] pointer-events-none select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="vinylLabel" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF3C4" />
          <stop offset="60%" stopColor="#E6C25A" />
          <stop offset="100%" stopColor="#B88E22" />
        </linearGradient>
      </defs>
      {/* Equalizer bars tucked cleanly in top-left corner at 40% opacity */}
      <g transform="translate(8, 12)" opacity="0.4">
        <rect x="0" y="16" width="5" height="28" rx="2.5" fill="#D4AF37" className="svg-eq-bar" style={{ animationDelay: '0ms' }} />
        <rect x="9" y="6" width="5" height="38" rx="2.5" fill="#FFF3C4" className="svg-eq-bar" style={{ animationDelay: '160ms' }} />
        <rect x="18" y="12" width="5" height="32" rx="2.5" fill="#E6C25A" className="svg-eq-bar" style={{ animationDelay: '300ms' }} />
        <rect x="27" y="2" width="5" height="42" rx="2.5" fill="#FFF3C4" className="svg-eq-bar" style={{ animationDelay: '110ms' }} />
        <rect x="36" y="16" width="5" height="28" rx="2.5" fill="#D4AF37" className="svg-eq-bar" style={{ animationDelay: '240ms' }} />
      </g>

      {/* Complete vinyl disc inside top-left zone */}
      <g className="svg-vinyl-spin">
        <circle cx="72" cy="64" r="38" fill="#081224" stroke="#E6C25A" strokeWidth="2.2" />
        <circle cx="72" cy="64" r="29" fill="none" stroke="rgba(243,229,171,0.3)" strokeWidth="1.1" />
        <circle cx="72" cy="64" r="20" fill="none" stroke="rgba(212,175,55,0.35)" strokeWidth="1.1" />
        <circle cx="72" cy="64" r="12" fill="url(#vinylLabel)" />
        <circle cx="72" cy="64" r="3" fill="#0A1628" />
        <path d="M46 42 A34 34 0 0 1 94 38" fill="none" stroke="rgba(255,243,196,0.5)" strokeWidth="1.6" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/* Consistent ~104px Compact Card Illustration 3: Full Porcelain Plate (no ring clipped mid-curve) */
function PlatePorcelainArtwork() {
  return (
    <svg
      viewBox="0 0 120 120"
      className="w-[104px] h-[104px] pointer-events-none select-none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="porcelainFace" cx="42%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="68%" stopColor="#EEF2F6" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="48" fill="url(#porcelainFace)" stroke="#E6C25A" strokeWidth="3" />
      <circle cx="60" cy="60" r="38" fill="none" stroke="#D4AF37" strokeWidth="1.4" strokeDasharray="4 2.5" opacity="0.85" />
      <circle cx="60" cy="60" r="28" fill="none" stroke="rgba(10,22,40,0.14)" strokeWidth="1" />
      <path
        d="M60 14 L52 38 L66 57 L53 81 L63 106"
        fill="none"
        stroke="#0A1628"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M66 57 L84 67 M52 38 L37 44" fill="none" stroke="#0A1628" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M102 18 L104 23 L109 25 L104 27 L102 32 L100 27 L95 25 L100 23 Z" fill="#FFF3C4" />
      <circle cx="106" cy="94" r="2.2" fill="#FFF3C4" />
    </svg>
  );
}

/* Compact crest emblem for Founder strip */
function FounderCrestArtwork() {
  return (
    <svg
      viewBox="0 0 116 80"
      className="w-16 h-12 sm:w-20 sm:h-14 shrink-0 pointer-events-none select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="crestGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF3C4" />
          <stop offset="100%" stopColor="#D4AF37" />
        </linearGradient>
      </defs>
      <rect x="10" y="12" width="94" height="58" rx="7" fill="#0F2342" stroke="url(#crestGold)" strokeWidth="2" />
      <path d="M12 16 L57 46 L102 16" fill="none" stroke="#FFF3C4" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="57" cy="45" r="9.5" fill="url(#crestGold)" stroke="#0A1628" strokeWidth="1.4" />
      <path d="M53.5 45 L56.2 47.8 L61 42.5" fill="none" stroke="#0A1628" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function HeroWelcome({
  groupLogoUrl,
  partners,
  venue,
  mgmtLabel,
  mgmtRoleAr,
  onSelectTab,
}: HeroWelcomeProps) {
  return (
    <div className="w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-8">
      {/* Luxury Gala Invitation Header */}
      <header className="text-center flex flex-col items-center">
        <div className="animate-gala-enter" style={{ animationDelay: '0ms' }}>
          <GroupMedallionLogo logoUrl={groupLogoUrl} size="hero" />
        </div>

        <h1
          className="mt-4 font-display text-3xl sm:text-5xl lg:text-6xl font-bold text-white leading-tight animate-gala-enter"
          style={{ animationDelay: '70ms' }}
        >
          احتفالية رأس السنة
        </h1>

        <p
          dir="ltr"
          className="mt-2 font-display text-xl sm:text-3xl font-extrabold tracking-[0.12em] uppercase axp-hero-en-title animate-gala-enter"
          style={{ animationDelay: '140ms' }}
        >
          AXP New Year Celebration
        </p>

        <p
          dir="ltr"
          className="mt-1.5 text-xs sm:text-sm font-medium tracking-[0.2em] text-[#D4D0C5] animate-gala-enter"
          style={{ animationDelay: '200ms' }}
        >
          A new year. A world of possibilities.
        </p>

        <p
          className="mt-3.5 text-xs sm:text-sm font-medium text-[#FFF3C4] animate-gala-enter"
          style={{ animationDelay: '260ms' }}
        >
          12 ديسمبر 2026 <span className="mx-1.5 text-[#D4AF37]">·</span> {venue.nameAr} ({venue.nameEn}){' '}
          <span className="mx-1.5 text-[#D4AF37]">·</span> أربيل
        </p>

        <p
          className="mt-2.5 max-w-xl text-sm sm:text-base leading-relaxed text-[#E6E2D8] animate-gala-enter"
          style={{ animationDelay: '320ms' }}
        >
          أهلاً بكم جميعاً في ليلتنا السنوية. اختاروا الفقرة وشاركونا أجواء 2027!
        </p>
      </header>

      <GoldDiamondDivider className="my-7 sm:my-9" />

      {/* Hierarchical Gala Architecture: Featured Capsule -> 3-Column Diverse Compact Cards -> Full-Width Founder Strip */}
      <section aria-label="فقرات الحفل التفاعلية" className="space-y-4 sm:space-y-5">
        {/* 1) FEATURED CARD: 2027 Time Capsule */}
        <button
          type="button"
          onPointerDown={triggerGoldRipple}
          onMouseMove={handleDesktopCardMove}
          onMouseLeave={resetDesktopCardTilt}
          onClick={() => onSelectTab('capsule')}
          style={{ animationDelay: '380ms' }}
          className="animate-gala-enter axp-featured-card axp-pressable desktop-spotlight-card w-full rounded-[28px] p-5 sm:p-7 lg:p-8 min-h-[200px] sm:min-h-[235px] overflow-hidden relative flex flex-col-reverse sm:flex-row items-center justify-between gap-4 sm:gap-8 text-right"
        >
          <div className="relative z-10 flex-1 w-full space-y-2.5">
            <span className="block text-xs font-semibold tracking-wide text-[#FFF3C4]/90">
              الفقرة الرئيسية · تُفتح في ديسمبر 2027
            </span>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white leading-snug">
              كبسولة الزمن لـ 2027
            </h2>
            <p className="text-sm sm:text-base leading-relaxed text-[#E6E2D8] max-w-xl">
              احفظ هدفك المهني أو رسالتك السرية لنفسك ولفريقك لتُفتح في احتفال نهاية عام 2027.
            </p>
            <div className="pt-1 inline-flex items-center gap-2 text-sm font-bold text-[#FFF3C4]">
              <span>ابدأ بكتابة رسالتك</span>
              <ArrowLeft className="w-4 h-4" />
            </div>
          </div>

          <div className="relative z-10 sm:-ml-4 sm:-my-4 flex items-center justify-center">
            <FeaturedCapsuleArtwork />
          </div>
        </button>

        {/* 2) COMPACT 3-CARD GRID: Consistent ~104px top-left artwork clear of text */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {/* Card A: Questions (Wax-seal accent in top-left corner) */}
          <button
            type="button"
            onPointerDown={triggerGoldRipple}
            onMouseMove={handleDesktopCardMove}
            onMouseLeave={resetDesktopCardTilt}
            onClick={() => onSelectTab('hotseat')}
            style={{ animationDelay: '450ms' }}
            className="animate-gala-enter axp-compact-card axp-pressable desktop-spotlight-card rounded-[18px] p-5 sm:p-6 min-h-[215px] overflow-hidden relative flex flex-col justify-end text-right"
          >
            <div className="absolute top-3 left-4 pointer-events-none">
              <QuestionsWaxSealArtwork />
            </div>

            <div className="relative z-10 pt-24 space-y-1.5">
              <h3 className="font-display text-xl font-bold text-white">صندوق الأسئلة السري</h3>
              <p className="text-sm leading-relaxed text-[#D4D0C5]">
                أرسل سؤالاً طريفاً أو موقفاً جريئاً إلى الهوست سكالا أو المدراء على المسرح.
              </p>
            </div>
          </button>

          {/* Card B: DJ & Karaoke (Equalizer bars 40% opacity in top-left corner above text) */}
          <button
            type="button"
            onPointerDown={triggerGoldRipple}
            onMouseMove={handleDesktopCardMove}
            onMouseLeave={resetDesktopCardTilt}
            onClick={() => onSelectTab('dj')}
            style={{ animationDelay: '520ms' }}
            className="animate-gala-enter axp-compact-card axp-pressable desktop-spotlight-card rounded-[18px] p-5 sm:p-6 min-h-[215px] overflow-hidden relative flex flex-col justify-end text-right"
          >
            <div className="absolute top-3 left-4 pointer-events-none">
              <DjRadarArtwork />
            </div>

            <div className="relative z-10 pt-24 space-y-1.5">
              <h3 className="font-display text-xl font-bold text-white">رادار الأغاني والكاريوكي</h3>
              <p className="text-sm leading-relaxed text-[#D4D0C5]">
                اطلب أغنيتك من DJ داليا أو سجّل اسمك في فقرة الكاريوكي والمواهب الخفية.
              </p>
            </div>
          </button>

          {/* Card C: Plates (Full unclipped 104px porcelain plate + ceramic rim accent) */}
          <button
            type="button"
            onPointerDown={triggerGoldRipple}
            onMouseMove={handleDesktopCardMove}
            onMouseLeave={resetDesktopCardTilt}
            onClick={() => onSelectTab('plates')}
            style={{ animationDelay: '590ms' }}
            className="animate-gala-enter axp-plate-card axp-pressable desktop-spotlight-card rounded-[18px] p-5 sm:p-6 min-h-[215px] overflow-hidden relative flex flex-col justify-end text-right"
          >
            <span
              aria-hidden="true"
              className="absolute top-0 inset-x-6 h-[2px] bg-gradient-to-r from-white/70 via-[#FFF3C4]/60 to-transparent"
            />
            <div className="absolute top-3 left-4 pointer-events-none">
              <PlatePorcelainArtwork />
            </div>

            <div className="relative z-10 pt-24 space-y-1.5">
              <h3 className="font-display text-xl font-bold text-white">تذكرة تحطيم الصحون</h3>
              <p className="text-sm leading-relaxed text-[#D4D0C5]">
                اكتب ما تريد تركه في 2026 واكسر الصحن قبل الفقرة الختامية الساعة 10:30 مساءً.
              </p>
            </div>
          </button>
        </div>

        {/* 3) FULL-WIDTH MANAGEMENT STRIP (Tighter height + centered max-w-[640px] inner group) */}
        <button
          type="button"
          onPointerDown={triggerGoldRipple}
          onMouseMove={handleDesktopCardMove}
          onMouseLeave={resetDesktopCardTilt}
          onClick={() => onSelectTab('mgmt')}
          style={{ animationDelay: '660ms' }}
          className="animate-gala-enter axp-strip-card axp-pressable desktop-spotlight-card w-full rounded-[14px] px-5 py-3 sm:px-6 sm:py-3.5 text-right"
        >
          <div className="max-w-[640px] w-full mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <FounderCrestArtwork />
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <h3 className="font-display text-base sm:text-lg font-bold text-white">
                    رسالة إلى {mgmtLabel}
                  </h3>
                  <span className="text-xs font-medium text-[#FFF3C4]">{mgmtRoleAr}</span>
                </div>
                <p className="text-xs sm:text-sm text-[#D4D0C5] leading-snug">
                  كلمة تقدير، فكرة، أو رسالة خاصة بمناسبة العام الجديد.
                </p>
              </div>
            </div>

            <ArrowLeft className="w-5 h-5 text-[#FFF3C4] shrink-0" />
          </div>
        </button>
      </section>

      <GoldDiamondDivider className="my-8 sm:my-10" />

      {/* Single-Row Optically Balanced Partner Strip */}
      <section
        aria-label="شركات مجموعة AXP"
        className="flex flex-col items-center text-center animate-gala-enter"
        style={{ animationDelay: '720ms' }}
      >
        <h3 className="text-xs sm:text-sm font-semibold text-[#FFF3C4] tracking-wide">
          شركات مجموعة AXP
        </h3>

        <div className="mt-3.5 relative overflow-hidden axp-partner-chip axp-shimmer-once rounded-2xl px-3.5 py-3 sm:px-8 sm:py-4 inline-flex flex-nowrap items-center justify-center gap-2.5 sm:gap-7 max-w-full">
          {partners.map((partner, idx) => {
            // Balance optical height (~44px on phone, 1.5x on desktop) while keeping Denaro >= 100px
            const phoneScale = partner.id === 'axp' ? 1.06 : partner.id === 'atl' ? 0.85 : 1;
            return (
              <div key={partner.id} className="flex items-center gap-2.5 sm:gap-7 shrink-0">
                <CroppedPartnerLogo
                  partner={partner}
                  scale={phoneScale}
                  desktopScale={phoneScale * 1.5}
                  delayMs={780 + idx * 120}
                />
                {idx < partners.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="h-8 sm:h-11 w-[1px] bg-gradient-to-b from-transparent via-[#D4AF37]/55 to-transparent shrink-0"
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Two short centered lines within chip width */}
        <div className="mt-3.5 max-w-[330px] sm:max-w-[460px] mx-auto space-y-1 text-center">
          <p className="text-xs sm:text-sm text-[#E6E2D8]">
            نستضيفكم في مطعم دينارو، من شركات المجموعة
          </p>
          <p className="text-[11px] sm:text-xs text-[#D4D0C5]/75">
            بكل التقدير للأستاذ {mgmtLabel} ولإدارة AXP
          </p>
        </div>
      </section>
    </div>
  );
}
