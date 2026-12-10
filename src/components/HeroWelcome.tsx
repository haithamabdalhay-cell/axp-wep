import { ArrowLeft, ArrowRight } from 'lucide-react';
import { LanguageToggle, useLanguage } from '../lib/i18n';
import { triggerGoldRipple } from '../lib/motionUtils';
import { GuestTabId, PartnerLogoConfig, VenueLogoConfig } from '../types/event';
import { CroppedPartnerLogo, GroupMedallionLogo } from './BrandLogos';

interface HeroWelcomeProps {
  groupLogoUrl: string;
  partners: PartnerLogoConfig[];
  venue: VenueLogoConfig;
  mgmtLabelAr: string;
  mgmtLabelEn: string;
  mgmtRoleAr: string;
  mgmtRoleEn: string;
  onSelectTab: (tab: GuestTabId) => void;
  onOpenWelcome?: () => void;
}

/* Minimalist architectural fine-line Ask or Challenge emblem (static, no glows) */
function EditorialAskChallengeLineArt() {
  return (
    <svg
      viewBox="0 0 180 150"
      className="w-36 h-32 sm:w-44 sm:h-36 shrink-0 select-none pointer-events-none"
      aria-hidden="true"
    >
      <circle
        cx="90"
        cy="75"
        r="60"
        fill="none"
        stroke="rgba(214, 184, 108, 0.22)"
        strokeWidth="1"
      />
      <rect
        x="34"
        y="40"
        width="68"
        height="76"
        rx="12"
        transform="rotate(-8 68 78)"
        fill="#081322"
        stroke="rgba(247, 243, 234, 0.55)"
        strokeWidth="1.4"
      />
      <rect
        x="76"
        y="34"
        width="68"
        height="76"
        rx="12"
        transform="rotate(7 110 72)"
        fill="#112440"
        stroke="#D6B86C"
        strokeWidth="1.6"
      />
      <text
        x="63"
        y="89"
        textAnchor="middle"
        fill="#F7F3EA"
        fontSize="28"
        fontWeight="700"
        transform="rotate(-8 63 80)"
      >
        ?
      </text>
      <path
        d="M111 54 L103 73 H114 L108 91 L122 69 H111 Z"
        fill="#D6B86C"
      />
    </svg>
  );
}

/* Minimalist architectural porcelain plate line-drawing (static, full unclipped ring) */
function EditorialPlateLineArt() {
  return (
    <svg
      viewBox="0 0 112 112"
      className="w-24 h-24 sm:w-28 sm:h-28 shrink-0 select-none pointer-events-none"
      aria-hidden="true"
    >
      <circle cx="56" cy="56" r="46" fill="#081322" stroke="#F7F3EA" strokeOpacity="0.7" strokeWidth="1.4" />
      <circle cx="56" cy="56" r="35" fill="none" stroke="#D6B86C" strokeOpacity="0.55" strokeWidth="1" />
      <path
        d="M56 12 L50 38 L61 56 L51 77 L58 100"
        fill="none"
        stroke="#D6B86C"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M61 56 L77 65" fill="none" stroke="#D6B86C" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  );
}

export function HeroWelcome({
  groupLogoUrl,
  partners,
  venue,
  mgmtLabelAr,
  mgmtLabelEn,
  mgmtRoleAr,
  mgmtRoleEn,
  onSelectTab,
  onOpenWelcome,
}: HeroWelcomeProps) {
  const { lang, isRtl } = useLanguage();
  const ForwardArrow = isRtl ? ArrowLeft : ArrowRight;

  const mgmtName = lang === 'ar' ? mgmtLabelAr : mgmtLabelEn;
  const mgmtRole = lang === 'ar' ? mgmtRoleAr : mgmtRoleEn;

  return (
    <div className="w-full max-w-[1120px] mx-auto px-5 sm:px-8 pt-5 sm:pt-8 pb-12">
      {/* Top Editorial Utility Bar */}
      <div className="flex items-center justify-between gap-4 pb-6">
        {onOpenWelcome ? (
          <button
            type="button"
            onClick={onOpenWelcome}
            className="min-h-[44px] px-1 text-xs sm:text-sm font-medium text-[#D6CFC2] hover:text-[#E5CA84] transition-colors whitespace-nowrap"
          >
            {lang === 'ar' ? 'شاشة الترحيب' : 'Welcome Screen'}
          </button>
        ) : (
          <span className="text-xs sm:text-sm font-medium text-[#D6CFC2] tracking-wide">
            {lang === 'ar' ? 'مجموعة AXP' : 'AXP GROUP'}
          </span>
        )}
        <LanguageToggle />
      </div>

      {/* Editorial Header & Concise Context Introduction */}
      <header className="text-center flex flex-col items-center max-w-3xl mx-auto pt-2">
        <div className="animate-gala-enter" style={{ animationDelay: '0ms' }}>
          <GroupMedallionLogo logoUrl={groupLogoUrl} size="hero" />
        </div>

        {/* Date & Venue Focal Line */}
        <p
          className="mt-6 text-sm sm:text-base font-medium text-[#E5CA84] tracking-wide animate-gala-enter"
          style={{ animationDelay: '50ms' }}
        >
          {lang === 'ar' ? (
            <>
              12 ديسمبر 2026 <span className="mx-2 text-[#D6B86C]/60">|</span> {venue.nameAr} (
              {venue.nameEn}) <span className="mx-2 text-[#D6B86C]/60">|</span> أربيل
            </>
          ) : (
            <>
              December 12, 2026 <span className="mx-2 text-[#D6B86C]/60">|</span> {venue.nameEn}{' '}
              <span className="mx-2 text-[#D6B86C]/60">|</span> Erbil
            </>
          )}
        </p>

        <h1
          className="mt-3 font-display text-4xl sm:text-6xl lg:text-[4.25rem] font-bold text-[#F7F3EA] leading-[1.18] animate-gala-enter"
          style={{ animationDelay: '100ms' }}
        >
          {lang === 'ar' ? 'احتفالية رأس السنة' : 'AXP New Year Celebration'}
        </h1>

        {lang === 'ar' && (
          <p
            dir="ltr"
            className="mt-3 text-base sm:text-xl font-semibold tracking-[0.18em] uppercase axp-hero-en-title animate-gala-enter"
            style={{ animationDelay: '140ms' }}
          >
            AXP New Year Celebration
          </p>
        )}

        <p
          dir="ltr"
          className="mt-2 text-sm sm:text-base text-[#D6CFC2] tracking-[0.1em] animate-gala-enter"
          style={{ animationDelay: '170ms' }}
        >
          A new year. A world of possibilities.
        </p>

        {/* Short Editorial Intro Explaining the Hub & Inviting Participation */}
        <p
          className="mt-6 max-w-2xl text-base sm:text-lg leading-[1.85] text-[#EDE6D6] animate-gala-enter"
          style={{ animationDelay: '210ms' }}
        >
          {lang === 'ar'
            ? 'يجمع هذا الموقع فعاليات وألعاب احتفالنا برأس السنة في مكان واحد. اختر الفعالية التي تود المشاركة فيها أدناه لإرسال سؤال أو تحدٍّ، أو مشاركة لحظة على المسرح، أو طلب أغنية، أو ترك كلمة شكر.'
            : 'This celebration hub brings together tonight’s interactive activities and games in one place. Choose any experience below to send a question or challenge, share a moment on stage, request a song, or send a word of thanks.'}
        </p>
      </header>

      <div className="my-10 sm:my-12 border-t border-[#D6B86C]/25" aria-hidden="true" />

      {/* Editorial 3-Tier Content Hierarchy */}
      <section
        aria-label={lang === 'ar' ? 'فعاليات وألعاب الحفل' : 'Celebration Activities and Games'}
        className="space-y-10 sm:space-y-12"
      >
        {/* 01 — Lead Feature: Ask or Challenge */}
        <article
          style={{ animationDelay: '250ms' }}
          className="animate-gala-enter axp-featured-card desktop-spotlight-card w-full rounded-xl p-6 sm:p-9 lg:p-11 flex flex-col-reverse sm:flex-row items-center justify-between gap-6 sm:gap-10 text-start"
        >
          <div className="flex-1 w-full space-y-3">
            <p className="text-xs sm:text-sm font-medium text-[#E5CA84] tracking-wide">
              {lang === 'ar'
                ? '01 · الفعالية الرئيسية · مراجعة خاصة للهوست'
                : '01 · Featured · Host Review Only'}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F7F3EA] leading-snug">
              {lang === 'ar' ? 'اسأل أو تحدّى' : 'Ask or Challenge'}
            </h2>
            <p className="text-sm sm:text-base leading-[1.85] text-[#D6CFC2] max-w-xl">
              {lang === 'ar'
                ? 'عندك سؤال للهوست أو لشخص من الحضور؟ أو تحدٍّ خفيف يضيف جوًّا للسهرة؟ أرسل اقتراحك، والهوست تختار المشاركات المناسبة.'
                : 'Have a question for the host or someone at the event? Or a fun challenge to liven up the evening? Send your idea and the host will choose suitable submissions.'}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onPointerDown={triggerGoldRipple}
                onClick={() => onSelectTab('capsule')}
                className="axp-pressable min-h-[48px] px-6 py-3 rounded-lg axp-gold-gradient text-[#081322] text-sm font-bold inline-flex items-center gap-2.5 whitespace-nowrap"
              >
                <span>{lang === 'ar' ? 'أرسل اقتراحك' : 'Send Your Idea'}</span>
                <ForwardArrow className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>

          <EditorialAskChallengeLineArt />
        </article>

        {/* 02 & 03 — Editorial 2-Column Open Hairline Entries */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12">
          {/* 02: A Moment on Stage */}
          <article
            style={{ animationDelay: '300ms' }}
            className="animate-gala-enter border-t border-[#D6B86C]/35 pt-6 pb-2 text-start flex flex-col justify-between gap-5"
          >
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-display text-2xl sm:text-[1.75rem] font-bold text-[#F7F3EA]">
                  {lang === 'ar' ? 'لحظة على المسرح' : 'A Moment on Stage'}
                </h3>
                <span className="text-xs font-semibold tracking-widest text-[#D6B86C] tabular-nums">
                  02
                </span>
              </div>
              <p className="text-sm sm:text-base leading-[1.85] text-[#D6CFC2]">
                {lang === 'ar'
                  ? 'شاركنا سؤالًا خفيفًا، ذكرى مضحكة، أو كلمة تقدير. شالو يختار المشاركات المناسبة ليشاركها مع الحضور.'
                  : 'Send a lighthearted question, a funny memory, or a message of appreciation. Shalaw will choose suitable submissions to share with everyone.'}
              </p>
            </div>

            <div>
              <button
                type="button"
                onPointerDown={triggerGoldRipple}
                onClick={() => onSelectTab('hotseat')}
                className="axp-pressable min-h-[44px] px-5 py-2.5 rounded-lg border border-[#D6B86C]/45 text-sm font-semibold text-[#E5CA84] hover:bg-[#D6B86C]/10 inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span>{lang === 'ar' ? 'شارك لحظتك' : 'Share a Moment'}</span>
                <ForwardArrow className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </article>

          {/* 03: Song & Karaoke Radar */}
          <article
            style={{ animationDelay: '340ms' }}
            className="animate-gala-enter border-t border-[#D6B86C]/35 pt-6 pb-2 text-start flex flex-col justify-between gap-5"
          >
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-display text-2xl sm:text-[1.75rem] font-bold text-[#F7F3EA]">
                  {lang === 'ar' ? 'رادار الأغاني والكاريوكي' : 'Song & Karaoke Radar'}
                </h3>
                <span className="text-xs font-semibold tracking-widest text-[#D6B86C] tabular-nums">
                  03
                </span>
              </div>
              <p className="text-sm sm:text-base leading-[1.85] text-[#D6CFC2]">
                {lang === 'ar'
                  ? 'اطلب أغنيتك المفضلة من DJ داليا أو سجّل اسمك للمشاركة في تحدي الكاريوكي وفقرة المواهب الخفية.'
                  : 'Request your favorite track from DJ Dalia or sign up for the Karaoke & Hidden Talent stage.'}
              </p>
            </div>

            <div>
              <button
                type="button"
                onPointerDown={triggerGoldRipple}
                onClick={() => onSelectTab('dj')}
                className="axp-pressable min-h-[44px] px-5 py-2.5 rounded-lg border border-[#D6B86C]/45 text-sm font-semibold text-[#E5CA84] hover:bg-[#D6B86C]/10 inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span>{lang === 'ar' ? 'اطلب أغنية أو سجّل' : 'Request or Join'}</span>
                <ForwardArrow className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </article>
        </div>

        {/* 04 — Distinct Porcelain Plate Horizontal Band */}
        <article
          style={{ animationDelay: '380ms' }}
          className="animate-gala-enter axp-card-subtle desktop-spotlight-card w-full rounded-xl border-[#F7F3EA]/25 px-6 py-6 sm:px-9 sm:py-8 flex flex-col-reverse sm:flex-row items-center justify-between gap-6 text-start"
        >
          <div className="flex-1 w-full space-y-2.5">
            <div className="flex items-center gap-3 text-xs font-medium text-[#D6CFC2]">
              <span className="text-[#E5CA84] tabular-nums">04</span>
              <span aria-hidden="true">·</span>
              <span>
                {lang === 'ar' ? 'فقرة الختام 10:30 مساءً' : 'Closing Ritual at 10:30 PM'}
              </span>
            </div>
            <h3 className="font-display text-2xl sm:text-[1.75rem] font-bold text-[#F7F3EA]">
              {lang === 'ar' ? 'تذكرة تحطيم الصحون' : 'Plate Smashing Tag'}
            </h3>
            <p className="text-sm sm:text-base leading-[1.85] text-[#D6CFC2] max-w-xl">
              {lang === 'ar'
                ? 'اكتب العادة أو الموقف الذي تريد تركه في 2026 على الصحن، ليُكسر قبل الفقرة الختامية الساعة 10:30 مساءً.'
                : 'Write what you want to leave behind in 2026 onto the plate and break it before the 10:30 PM finale.'}
            </p>
            <div className="pt-1.5">
              <button
                type="button"
                onPointerDown={triggerGoldRipple}
                onClick={() => onSelectTab('plates')}
                className="axp-pressable min-h-[44px] px-5 py-2.5 rounded-lg border border-[#F7F3EA]/35 text-sm font-semibold text-[#F7F3EA] hover:bg-white/5 inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span>{lang === 'ar' ? 'اكتب على الصحن' : 'Write on the Plate'}</span>
                <ForwardArrow className="w-4 h-4 text-[#E5CA84] shrink-0" />
              </button>
            </div>
          </div>

          <EditorialPlateLineArt />
        </article>

        {/* 05 — Quiet Full-Width Correspondence & Word of Thanks Row */}
        <article
          style={{ animationDelay: '420ms' }}
          className="animate-gala-enter w-full border-y border-[#D6B86C]/25 py-6 px-2 sm:px-4 text-start"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <span className="text-xs font-semibold text-[#D6B86C] tabular-nums">05</span>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#F7F3EA]">
                  {lang === 'ar'
                    ? `رسالة شكر إلى ${mgmtName}`
                    : `Thank-You Message to ${mgmtName}`}
                </h3>
                <span className="text-xs sm:text-sm font-medium text-[#E5CA84]">{mgmtRole}</span>
              </div>
              <p className="text-sm sm:text-base text-[#D6CFC2] leading-relaxed max-w-2xl">
                {lang === 'ar'
                  ? 'أرسل كلمة شكر وتقدير، أو فكرة، أو أمنية خاصة بمناسبة العام الجديد.'
                  : 'Share a word of thanks, an idea, or a personal New Year wish.'}
              </p>
            </div>

            <button
              type="button"
              onPointerDown={triggerGoldRipple}
              onClick={() => onSelectTab('mgmt')}
              className="axp-pressable min-h-[44px] px-5 py-2.5 rounded-lg border border-[#D6B86C]/45 text-sm font-semibold text-[#E5CA84] hover:bg-[#D6B86C]/10 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              <span>{lang === 'ar' ? 'اكتب رسالتك' : 'Write a Message'}</span>
              <ForwardArrow className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </article>
      </section>

      {/* Quiet Editorial Partner Strip */}
      <section
        aria-label={lang === 'ar' ? 'شركات مجموعة AXP' : 'AXP Group Companies'}
        className="mt-12 sm:mt-14 flex flex-col items-center text-center animate-gala-enter"
        style={{ animationDelay: '470ms' }}
      >
        <h3 className="text-xs sm:text-sm font-medium text-[#D6CFC2] tracking-wide">
          {lang === 'ar' ? 'شركات مجموعة AXP' : 'AXP Group Companies'}
        </h3>

        <div className="mt-4 axp-partner-chip px-3 sm:px-8 py-4 inline-flex flex-nowrap items-center justify-center gap-3 sm:gap-8 max-w-full">
          {partners.map((partner, idx) => {
            const phoneScale = partner.id === 'axp' ? 1.06 : partner.id === 'atl' ? 0.85 : 1;
            return (
              <div key={partner.id} className="flex items-center gap-3 sm:gap-8 shrink-0">
                <CroppedPartnerLogo
                  partner={partner}
                  scale={phoneScale}
                  desktopScale={phoneScale * 1.45}
                />
                {idx < partners.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="h-8 sm:h-11 w-[1px] bg-[#D6B86C]/30 shrink-0"
                  />
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-4 max-w-md mx-auto space-y-1 text-center">
          <p className="text-sm text-[#EDE6D6]">
            {lang === 'ar'
              ? 'نستضيفكم في مطعم دينارو، من شركات المجموعة'
              : 'Hosted at Denaro Restaurant, an AXP Group company'}
          </p>
          <p className="text-xs sm:text-sm text-[#D6CFC2]">
            {lang === 'ar'
              ? `بكل التقدير للأستاذ ${mgmtName} ولإدارة AXP`
              : `With appreciation to ${mgmtName} and AXP management`}
          </p>
        </div>
      </section>
    </div>
  );
}
