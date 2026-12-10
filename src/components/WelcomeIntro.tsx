import { ArrowLeft, ArrowRight } from 'lucide-react';
import { LanguageToggle, useLanguage } from '../lib/i18n';
import { triggerGoldRipple } from '../lib/motionUtils';
import { PartnerLogoConfig, VenueLogoConfig } from '../types/event';
import { CroppedPartnerLogo, GroupMedallionLogo } from './BrandLogos';

interface WelcomeIntroProps {
  groupLogoUrl: string;
  partners: PartnerLogoConfig[];
  venue: VenueLogoConfig;
  onEnter: () => void;
}

export function WelcomeIntro({
  groupLogoUrl,
  partners,
  venue,
  onEnter,
}: WelcomeIntroProps) {
  const { lang, isRtl } = useLanguage();
  const ForwardArrow = isRtl ? ArrowLeft : ArrowRight;

  return (
    <div className="min-h-screen w-full flex flex-col justify-between max-w-[1120px] mx-auto px-5 sm:px-8 pt-5 sm:pt-8 pb-8">
      {/* Top Utility Row: Language Switcher */}
      <div className="flex items-center justify-between gap-4">
        <span className="text-xs sm:text-sm font-medium text-[#D6CFC2] tracking-wide">
          {lang === 'ar' ? 'مجموعة AXP' : 'AXP GROUP'}
        </span>
        <LanguageToggle />
      </div>

      {/* Centered Serene Welcome Stage */}
      <main className="flex-1 flex flex-col items-center justify-center text-center py-8 sm:py-12 max-w-2xl mx-auto">
        <div className="animate-gala-enter" style={{ animationDelay: '0ms' }}>
          <GroupMedallionLogo logoUrl={groupLogoUrl} size="hero" />
        </div>

        {/* All Three Partner Logos together below the main crest */}
        <div
          className="mt-6 axp-partner-chip px-3 sm:px-7 py-3.5 inline-flex flex-nowrap items-center justify-center gap-3 sm:gap-7 max-w-full animate-gala-enter"
          style={{ animationDelay: '60ms' }}
        >
          {partners.map((partner, idx) => {
            const phoneScale = partner.id === 'axp' ? 1.02 : partner.id === 'atl' ? 0.82 : 0.96;
            return (
              <div key={partner.id} className="flex items-center gap-3 sm:gap-7 shrink-0">
                <CroppedPartnerLogo
                  partner={partner}
                  scale={phoneScale}
                  desktopScale={phoneScale * 1.32}
                />
                {idx < partners.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="h-7 sm:h-10 w-[1px] bg-[#D6B86C]/30 shrink-0"
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Warm Bilingual New Year Greeting */}
        <p
          className="mt-8 text-xs sm:text-sm font-medium text-[#E5CA84] tracking-wide animate-gala-enter"
          style={{ animationDelay: '100ms' }}
        >
          {lang === 'ar' ? (
            <>
              12 ديسمبر 2026 <span className="mx-2 text-[#D6B86C]/60">|</span> {venue.nameAr}{' '}
              <span className="mx-2 text-[#D6B86C]/60">|</span> أربيل
            </>
          ) : (
            <>
              December 12, 2026 <span className="mx-2 text-[#D6B86C]/60">|</span> {venue.nameEn}{' '}
              <span className="mx-2 text-[#D6B86C]/60">|</span> Erbil
            </>
          )}
        </p>

        <h1
          className="mt-4 font-display text-3xl sm:text-5xl lg:text-[3.5rem] font-bold text-[#F7F3EA] leading-[1.2] animate-gala-enter"
          style={{ animationDelay: '140ms' }}
        >
          {lang === 'ar'
            ? 'أهلًا بكم في احتفال AXP برأس السنة'
            : 'Welcome to the AXP New Year Celebration'}
        </h1>

        <p
          className="mt-4 text-lg sm:text-2xl font-display font-medium text-[#E5CA84] animate-gala-enter"
          style={{ animationDelay: '180ms' }}
        >
          {lang === 'ar' ? 'كل عام وأنتم بخير' : 'Wishing you a wonderful New Year'}
        </p>

        <div
          className="mt-9 flex flex-col items-center gap-3 w-full sm:w-auto animate-gala-enter"
          style={{ animationDelay: '220ms' }}
        >
          <button
            type="button"
            onPointerDown={triggerGoldRipple}
            onClick={onEnter}
            className="axp-pressable w-full sm:w-auto min-h-[52px] px-8 py-3.5 rounded-lg axp-gold-gradient text-[#081322] font-bold text-base inline-flex items-center justify-center gap-2.5 whitespace-nowrap"
          >
            <span>{lang === 'ar' ? 'ابدأ الاحتفال' : 'Enter the Celebration'}</span>
            <ForwardArrow className="w-4 h-4 shrink-0" />
          </button>

          <button
            type="button"
            onClick={onEnter}
            className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-medium text-[#D6CFC2] hover:text-[#F7F3EA] underline underline-offset-4 decoration-[#D6B86C]/40 transition-colors"
          >
            {lang === 'ar' ? 'تخطي المقدمة' : 'Skip intro'}
          </button>
        </div>
      </main>

      {/* Subtle Bottom Hairline Anchor */}
      <div className="text-center text-xs text-[#D6CFC2]/75">
        {lang === 'ar'
          ? `نستضيفكم في ${venue.nameAr} — ليلة 2027`
          : `Hosted at ${venue.nameEn} — Celebrating 2027`}
      </div>
    </div>
  );
}
