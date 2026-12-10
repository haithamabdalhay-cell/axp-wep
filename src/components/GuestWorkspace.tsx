import {
  FocusEvent,
  FormEvent,
  TouchEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Flame,
  HelpCircle,
  Loader2,
  Lock,
  Mail,
  Mic2,
  Music2,
  RotateCcw,
  Send,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { LanguageToggle, useLanguage } from '../lib/i18n';
import { useInputMode } from '../lib/inputMode';
import {
  handleTextareaCtrlEnter,
  runViewTransition,
  triggerGoldRipple,
  triggerSuccessHaptic,
} from '../lib/motionUtils';
import { submitGuestEntry } from '../services/eventSync';
import { getHotSeatTargetLabel, GuestTabId, HOT_SEAT_TARGETS } from '../types/event';
import { GroupMedallionLogo } from './BrandLogos';

interface GuestWorkspaceProps {
  groupLogoUrl: string;
  mgmtLabelAr: string;
  mgmtLabelEn: string;
  mgmtRoleAr: string;
  mgmtRoleEn: string;
  activeTab: GuestTabId;
  onChangeTab: (tab: GuestTabId) => void;
  onBackToHero: () => void;
}

const TAB_ORDER: GuestTabId[] = ['capsule', 'hotseat', 'dj', 'plates', 'mgmt'];
const COOLDOWN_MS = 20_000;

interface LivePreviewState {
  askType: 'question' | 'challenge';
  askTarget: 'host' | 'guest';
  askPersonName: string;
  askMessage: string;
  hotSeatTarget: string;
  hotSeatQuestion: string;
  hotSeatAnon: boolean;
  hotSeatSender: string;
  djType: 'DJ' | 'Karaoke';
  djName: string;
  djDetails: string;
  plateItem: string;
  plateName: string;
  mgmtName: string;
  mgmtMessage: string;
}

function useCooldown(formKey: GuestTabId) {
  const storageKey = `axp_2026_cd_${formKey}`;
  const [remainingSec, setRemainingSec] = useState(0);

  const refresh = () => {
    try {
      const last = Number(sessionStorage.getItem(storageKey) || '0');
      const diff = COOLDOWN_MS - (Date.now() - last);
      setRemainingSec(diff > 0 ? Math.ceil(diff / 1000) : 0);
    } catch {
      setRemainingSec(0);
    }
  };

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formKey]);

  const markSubmitted = () => {
    try {
      sessionStorage.setItem(storageKey, String(Date.now()));
    } catch {
      // Ignore
    }
    refresh();
  };

  return { remainingSec, markSubmitted };
}

function useVisualViewportKeyboard() {
  const [keyboardInset, setKeyboardInset] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;

    const update = () => {
      const diff = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      setKeyboardInset(diff > 70 ? diff : 0);
    };

    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);

  return { keyboardInset, keyboardOpen: keyboardInset > 0 };
}

function handleFieldFocusScroll(e: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) {
  const el = e.currentTarget;
  window.setTimeout(() => {
    try {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } catch {
      // Ignore
    }
  }, 90);
}

function HoneypotField({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div
      aria-hidden="true"
      className="absolute -left-[9999px] top-auto w-px h-px overflow-hidden opacity-0 pointer-events-none"
    >
      <label htmlFor="axp-hp-website">Website</label>
      <input
        id="axp-hp-website"
        name="website"
        type="text"
        tabIndex={-1}
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export function GuestWorkspace({
  groupLogoUrl,
  mgmtLabelAr,
  mgmtLabelEn,
  mgmtRoleAr,
  mgmtRoleEn,
  activeTab,
  onChangeTab,
  onBackToHero,
}: GuestWorkspaceProps) {
  const { lang, isRtl } = useLanguage();
  const inputMode = useInputMode();
  const { keyboardOpen, keyboardInset } = useVisualViewportKeyboard();
  const [slideDir, setSlideDir] = useState<'fade' | 'next' | 'prev'>('fade');
  const touchStartRef = useRef<{ x: number; y: number; ignored: boolean } | null>(null);

  const mgmtName = lang === 'ar' ? mgmtLabelAr : mgmtLabelEn;
  const mgmtRole = lang === 'ar' ? mgmtRoleAr : mgmtRoleEn;
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

  const [preview, setPreview] = useState<LivePreviewState>({
    askType: 'question',
    askTarget: 'host',
    askPersonName: '',
    askMessage: '',
    hotSeatTarget: HOT_SEAT_TARGETS[0],
    hotSeatQuestion: '',
    hotSeatAnon: true,
    hotSeatSender: '',
    djType: 'DJ',
    djName: '',
    djDetails: '',
    plateItem: '',
    plateName: '',
    mgmtName: '',
    mgmtMessage: '',
  });

  const tabs: Array<{
    id: GuestTabId;
    shortLabel: string;
    fullTitle: string;
    subtitle: string;
    icon: typeof HelpCircle;
  }> = [
    {
      id: 'capsule',
      shortLabel: lang === 'ar' ? 'اسأل أو تحدّى' : 'Ask / Challenge',
      fullTitle: lang === 'ar' ? 'اسأل أو تحدّى' : 'Ask or Challenge',
      subtitle: lang === 'ar' ? 'تختارها الهوست للحفل' : 'Chosen by the host',
      icon: HelpCircle,
    },
    {
      id: 'hotseat',
      shortLabel: lang === 'ar' ? 'على المسرح' : 'On Stage',
      fullTitle: lang === 'ar' ? 'لحظة على المسرح' : 'A Moment on Stage',
      subtitle: lang === 'ar' ? 'يختارها شالو للمسرح' : 'Selected by Shalaw',
      icon: Flame,
    },
    {
      id: 'dj',
      shortLabel: lang === 'ar' ? 'DJ وكاريوكي' : 'DJ & Karaoke',
      fullTitle: lang === 'ar' ? 'رادار الأغاني والكاريوكي' : 'Song & Karaoke Radar',
      subtitle: lang === 'ar' ? 'إهداءات وفقرة المواهب' : 'Song requests & talent stage',
      icon: Music2,
    },
    {
      id: 'plates',
      shortLabel: lang === 'ar' ? 'كسر الصحون' : 'Plates',
      fullTitle: lang === 'ar' ? 'تذكرة تحطيم الصحون' : 'Plate Smashing Tag',
      subtitle: lang === 'ar' ? 'قبل الختام 10:30 PM' : 'Before 10:30 PM finale',
      icon: Sparkles,
    },
    {
      id: 'mgmt',
      shortLabel: lang === 'ar' ? 'إلى المؤسس' : 'To Founder',
      fullTitle: lang === 'ar' ? `رسالة إلى ${mgmtName}` : `A Note to ${mgmtName}`,
      subtitle: mgmtRole,
      icon: Mail,
    },
  ];

  const currentTabMeta = tabs.find((t) => t.id === activeTab) || tabs[0];

  function switchTab(next: GuestTabId) {
    if (next === activeTab) return;
    const prevIdx = TAB_ORDER.indexOf(activeTab);
    const nextIdx = TAB_ORDER.indexOf(next);
    setSlideDir(nextIdx > prevIdx ? 'next' : 'prev');
    runViewTransition(() => onChangeTab(next));
  }

  function handleTouchStart(e: TouchEvent<HTMLElement>) {
    if (e.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const target = e.target as HTMLElement | null;
    const tag = target?.tagName;
    const ignored =
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      Boolean(target?.closest('[data-no-swipe]'));

    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      ignored,
    };
  }

  function handleTouchEnd(e: TouchEvent<HTMLElement>) {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.ignored || e.changedTouches.length !== 1) return;

    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;

    if (Math.abs(dx) < 60 || Math.abs(dx) <= Math.abs(dy) * 1.25) return;

    const idx = TAB_ORDER.indexOf(activeTab);
    const goNext = isRtl ? dx > 0 : dx < 0;
    const goPrev = isRtl ? dx < 0 : dx > 0;

    if (goNext && idx < TAB_ORDER.length - 1) {
      switchTab(TAB_ORDER[idx + 1]);
    } else if (goPrev && idx > 0) {
      switchTab(TAB_ORDER[idx - 1]);
    }
  }

  const tabAnimClass =
    slideDir === 'next'
      ? 'animate-tab-next'
      : slideDir === 'prev'
        ? 'animate-tab-prev'
        : 'animate-tab-in';

  const stickySubmitOffsetClass = keyboardOpen
    ? 'sticky bottom-2 z-20'
    : 'sticky bottom-[76px] md:static z-20';

  const syncAskChallenge = useCallback(
    (
      askType: 'question' | 'challenge',
      askTarget: 'host' | 'guest',
      askPersonName: string,
      askMessage: string
    ) =>
      setPreview((p) =>
        p.askType === askType &&
        p.askTarget === askTarget &&
        p.askPersonName === askPersonName &&
        p.askMessage === askMessage
          ? p
          : { ...p, askType, askTarget, askPersonName, askMessage }
      ),
    []
  );
  const syncHotSeat = useCallback(
    (target: string, question: string, anon: boolean, sender: string) =>
      setPreview((p) =>
        p.hotSeatTarget === target &&
        p.hotSeatQuestion === question &&
        p.hotSeatAnon === anon &&
        p.hotSeatSender === sender
          ? p
          : {
              ...p,
              hotSeatTarget: target,
              hotSeatQuestion: question,
              hotSeatAnon: anon,
              hotSeatSender: sender,
            }
      ),
    []
  );
  const syncDj = useCallback(
    (type: 'DJ' | 'Karaoke', name: string, details: string) =>
      setPreview((p) =>
        p.djType === type && p.djName === name && p.djDetails === details
          ? p
          : { ...p, djType: type, djName: name, djDetails: details }
      ),
    []
  );
  const syncPlates = useCallback(
    (brokenItem: string, name: string) =>
      setPreview((p) =>
        p.plateItem === brokenItem && p.plateName === name
          ? p
          : { ...p, plateItem: brokenItem, plateName: name }
      ),
    []
  );
  const syncMgmt = useCallback(
    (name: string, message: string) =>
      setPreview((p) =>
        p.mgmtName === name && p.mgmtMessage === message
          ? p
          : { ...p, mgmtName: name, mgmtMessage: message }
      ),
    []
  );

  return (
    <div
      className={`min-h-[calc(100vh-80px)] ${keyboardOpen ? 'pb-8' : 'pb-28 md:pb-12'}`}
      style={keyboardOpen ? { paddingBottom: `${Math.min(keyboardInset, 320) + 20}px` } : undefined}
    >
      {/* Clean Editorial Sticky Header */}
      <header className="sticky top-0 z-30 h-14 axp-header-glass">
        <div className="max-w-[1200px] mx-auto h-full px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-3">
          <button
            type="button"
            onPointerDown={triggerGoldRipple}
            onClick={() => runViewTransition(onBackToHero)}
            className="axp-pressable min-h-[44px] px-1.5 sm:px-2 inline-flex items-center gap-1.5 sm:gap-2 text-sm font-semibold text-[#E5CA84] hover:text-[#F7F3EA] whitespace-nowrap shrink-0 rounded-lg"
          >
            <BackArrow className="w-4 h-4 shrink-0" />
            <span>{lang === 'ar' ? 'الرئيسية' : 'Home'}</span>
          </button>

          <span className="font-display text-sm sm:text-base font-bold text-[#F7F3EA] truncate min-w-0">
            {currentTabMeta.fullTitle}
          </span>

          <div className="flex items-center gap-2.5 shrink-0">
            <LanguageToggle compact />
            <div className="hidden sm:block shrink-0">
              <GroupMedallionLogo logoUrl={groupLogoUrl} size="compact" />
            </div>
          </div>
        </div>
      </header>

      {/* Responsive Desktop Canvas (Sidebar + Active Form + Live Preview Panel) */}
      <div
        className="max-w-[1200px] mx-auto px-3 sm:px-6 lg:px-8 pt-4 md:pt-8 md:grid md:grid-cols-[235px_minmax(0,1fr)] lg:grid-cols-[245px_minmax(0,1fr)_330px] gap-6 items-start"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Desktop Sidebar Navigation */}
        <aside className="hidden md:block sticky top-20 axp-card rounded-xl p-3 space-y-1.5">
          <p className="px-3 pt-1 pb-2 text-xs font-semibold text-[#E5CA84]/90 border-b border-[#D6B86C]/20">
            {lang === 'ar' ? 'فقرات الحفل' : 'Event Sections'}
          </p>
          <nav aria-label={lang === 'ar' ? 'أقسام الحفل' : 'Event sections'} className="space-y-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onPointerDown={triggerGoldRipple}
                  onClick={() => switchTab(tab.id)}
                  className={`axp-pressable w-full min-h-[50px] px-3 py-2.5 rounded-lg flex items-center gap-3 text-start transition-colors ${
                    isActive
                      ? 'bg-[#D6B86C] text-[#081322]'
                      : 'text-[#D6CFC2] hover:text-[#F7F3EA] hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">{tab.shortLabel}</p>
                    <p
                      className={`text-[11px] truncate ${
                        isActive ? 'text-[#081322]/80 font-medium' : 'text-[#D6CFC2]/75'
                      }`}
                    >
                      {tab.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </nav>

          {inputMode === 'mouse' && (
            <p className="px-3 pt-2 border-t border-[#D6B86C]/20 text-[11px] text-[#D6CFC2]/80 leading-relaxed">
              {lang === 'ar' ? (
                <>
                  تلميح: اضغط{' '}
                  <kbd
                    dir="ltr"
                    className="px-1.5 py-0.5 rounded bg-[#081322] border border-[#D6B86C]/30 font-mono text-[#E5CA84]"
                  >
                    Ctrl+Enter
                  </kbd>{' '}
                  للإرسال السريع.
                </>
              ) : (
                <>
                  Tip: Press{' '}
                  <kbd
                    dir="ltr"
                    className="px-1.5 py-0.5 rounded bg-[#081322] border border-[#D6B86C]/30 font-mono text-[#E5CA84]"
                  >
                    Ctrl+Enter
                  </kbd>{' '}
                  for quick submit.
                </>
              )}
            </p>
          )}
        </aside>

        {/* Center Active Form Viewport */}
        <main className="min-w-0 w-full max-w-2xl mx-auto">
          <div key={activeTab} className={tabAnimClass}>
            {activeTab === 'capsule' && (
              <AskOrChallengeForm
                stickySubmitClass={stickySubmitOffsetClass}
                onSyncPreview={syncAskChallenge}
              />
            )}
            {activeTab === 'hotseat' && (
              <HotSeatForm stickySubmitClass={stickySubmitOffsetClass} onSyncPreview={syncHotSeat} />
            )}
            {activeTab === 'dj' && (
              <DjKaraokeForm stickySubmitClass={stickySubmitOffsetClass} onSyncPreview={syncDj} />
            )}
            {activeTab === 'plates' && (
              <PlateSmashingForm stickySubmitClass={stickySubmitOffsetClass} onSyncPreview={syncPlates} />
            )}
            {activeTab === 'mgmt' && (
              <MgmtMessageForm
                mgmtName={mgmtName}
                mgmtRole={mgmtRole}
                stickySubmitClass={stickySubmitOffsetClass}
                onSyncPreview={syncMgmt}
              />
            )}
          </div>
        </main>

        {/* Desktop Live Preview Panel */}
        <aside className="hidden lg:block sticky top-20">
          <DesktopLivePreviewPanel
            activeTab={activeTab}
            preview={preview}
            mgmtName={mgmtName}
            mgmtRole={mgmtRole}
          />
        </aside>
      </div>

      {/* Mobile Bottom Navigation Dock */}
      {!keyboardOpen && (
        <nav
          aria-label={lang === 'ar' ? 'التنقل السريع' : 'Quick navigation'}
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 axp-bottom-dock pb-safe"
        >
          <div className="grid grid-cols-5 h-[68px] items-center px-0.5">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onPointerDown={triggerGoldRipple}
                  onClick={() => switchTab(tab.id)}
                  className={`axp-pressable h-full min-h-[48px] flex flex-col items-center justify-center gap-1 px-0.5 rounded-lg ${
                    isActive ? 'text-[#E5CA84]' : 'text-[#D6CFC2]/85'
                  }`}
                >
                  <span
                    className={`p-1 rounded-md transition-colors ${
                      isActive ? 'bg-[#D6B86C]/20 text-[#E5CA84]' : ''
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="text-[10px] font-medium whitespace-nowrap truncate max-w-full">
                    {tab.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}

/* ==========================================================================
   DESKTOP LIVE PREVIEW PANEL (Beside active form on lg+)
   ========================================================================== */
function DesktopLivePreviewPanel({
  activeTab,
  preview,
  mgmtName,
  mgmtRole,
}: {
  activeTab: GuestTabId;
  preview: LivePreviewState;
  mgmtName: string;
  mgmtRole: string;
}) {
  const { lang, isRtl } = useLanguage();

  return (
    <div className="axp-card rounded-xl p-6 space-y-4">
      <p className="text-xs font-semibold text-[#E5CA84]/90 border-b border-[#D6B86C]/20 pb-2.5">
        {lang === 'ar' ? 'معاينة مباشرة' : 'Live Preview'}
      </p>

      {activeTab === 'plates' && (
        <div className="text-center space-y-3">
          <svg
            viewBox="0 0 240 240"
            className="w-56 h-56 mx-auto"
            aria-label={lang === 'ar' ? 'معاينة الصحن الخزفي' : 'Ceramic plate preview'}
          >
            <circle cx="120" cy="120" r="110" fill="#F7F3EA" stroke="#D6B86C" strokeWidth="3.5" />
            <circle
              cx="120"
              cy="120"
              r="90"
              fill="none"
              stroke="#B89B54"
              strokeWidth="1.2"
              strokeDasharray="5 3"
              opacity="0.7"
            />
            <circle cx="120" cy="120" r="76" fill="none" stroke="rgba(8,19,34,0.12)" strokeWidth="1" />
            <foreignObject x="42" y="54" width="156" height="132">
              <div
                dir={isRtl ? 'rtl' : 'ltr'}
                className="w-full h-full flex items-center justify-center text-center px-2"
              >
                <span className="font-display font-bold text-sm text-[#081322] leading-snug break-words line-clamp-5">
                  {preview.plateItem.trim() ||
                    (lang === 'ar'
                      ? 'سيظهر نصك هنا على صحن 2026...'
                      : 'Your text will appear on the 2026 plate...')}
                </span>
              </div>
            </foreignObject>
          </svg>
          <p className="text-xs text-[#D6CFC2]">
            {lang === 'ar' ? 'باسم: ' : 'By: '}
            <strong className="text-[#F7F3EA]">
              {preview.plateName.trim() || (lang === 'ar' ? 'مشارك' : 'Guest')}
            </strong>
          </p>
        </div>
      )}

      {activeTab === 'capsule' && (
        <div className="space-y-3 text-start">
          <div className="p-4 rounded-lg bg-[#081322] border border-[#D6B86C]/30 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#E5CA84]">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>
                {lang === 'ar'
                  ? 'مراجعة خاصة — للهوست والمنظّم فقط'
                  : 'Private Review — Host & Organizer Only'}
              </span>
            </div>

            <div className="space-y-1.5 text-xs text-[#D6CFC2] border-t border-[#D6B86C]/15 pt-2.5">
              <p>
                {lang === 'ar' ? 'النوع: ' : 'Type: '}
                <strong className="text-[#F7F3EA]">
                  {preview.askType === 'question'
                    ? lang === 'ar'
                      ? 'سؤال'
                      : 'Question'
                    : lang === 'ar'
                      ? 'تحدٍّ خفيف'
                      : 'Fun Challenge'}
                </strong>
              </p>
              <p>
                {lang === 'ar' ? 'الشخص المستهدف: ' : 'Target: '}
                <strong className="text-[#F7F3EA]">
                  {preview.askTarget === 'host'
                    ? lang === 'ar'
                      ? 'الهوست'
                      : 'The Host'
                    : preview.askPersonName.trim()
                      ? lang === 'ar'
                        ? `شخص من الحضور (${preview.askPersonName.trim()})`
                        : `Someone at the Event (${preview.askPersonName.trim()})`
                      : lang === 'ar'
                        ? 'شخص من الحضور'
                        : 'Someone at the Event'}
                </strong>
              </p>
            </div>

            <p className="text-xs text-[#D6CFC2]/90 leading-relaxed pt-1">
              {lang === 'ar'
                ? 'لا تُعرض المشاركات للجمهور مباشرةً، والإرسال لا يعني الطرح أو التنفيذ. وإذا كان الاقتراح لشخص من الحضور، يشترط موافقته أولًا.'
                : 'Submissions are never shown directly to the audience and do not guarantee selection. If directed at someone at the event, their consent is required first.'}
            </p>
          </div>
        </div>
      )}

      {activeTab === 'hotseat' && (
        <div className="space-y-3 text-start">
          <div className="p-4 rounded-lg bg-[#081322] border border-[#D6B86C]/30 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#E5CA84]">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>
                {lang === 'ar'
                  ? 'مشاركة خاصة — لمراجعة المضيف فقط'
                  : 'Private Submission — Host Review Only'}
              </span>
            </div>

            <div className="space-y-1.5 text-xs text-[#D6CFC2] border-t border-[#D6B86C]/15 pt-2.5">
              <p>
                {lang === 'ar' ? 'النوع: ' : 'Type: '}
                <strong className="text-[#F7F3EA]">
                  {getHotSeatTargetLabel(preview.hotSeatTarget, lang)}
                </strong>
              </p>
              <p>
                {lang === 'ar' ? 'الاسم: ' : 'Sender: '}
                <strong className="text-[#F7F3EA]">
                  {preview.hotSeatAnon
                    ? lang === 'ar'
                      ? 'مجهول'
                      : 'Anonymous'
                    : preview.hotSeatSender.trim() || (lang === 'ar' ? 'مجهول' : 'Anonymous')}
                </strong>
              </p>
            </div>

            <p className="text-xs text-[#D6CFC2]/90 leading-relaxed pt-1">
              {lang === 'ar'
                ? 'تصل مشاركتك إلى شالو للمراجعة والاختيار، ولا تُعرض للزوار أو على الشاشة تلقائيًا.'
                : 'Your message goes privately to Shalaw for review and selection — nothing is shown automatically to guests or on stage.'}
            </p>
          </div>
        </div>
      )}

      {activeTab === 'dj' && (
        <div className="space-y-3 text-center">
          <div className="mx-auto w-24 h-12 flex items-end justify-center gap-1.5" aria-hidden="true">
            {[18, 30, 22, 34, 16].map((h, idx) => (
              <span
                key={idx}
                className="w-1.5 rounded-sm bg-[#D6B86C]/80"
                style={{ height: `${h}px` }}
              />
            ))}
          </div>
          <div className="p-4 rounded-lg bg-[#081322] border border-[#D6B86C]/25 text-start space-y-1">
            <p className="text-xs font-semibold text-[#E5CA84]">
              {preview.djType === 'DJ'
                ? lang === 'ar'
                  ? 'طلب أغنية للـ DJ داليا'
                  : 'Song Request for DJ Dalia'
                : lang === 'ar'
                  ? 'تسجيل كاريوكي ومواهب'
                  : 'Karaoke & Talent Sign-Up'}
            </p>
            <p className="text-sm font-bold text-[#F7F3EA] truncate">
              {preview.djDetails.trim() ||
                (lang === 'ar' ? 'اسم الأغنية أو الموهبة...' : 'Song title or talent...')}
            </p>
            <p className="text-xs text-[#D6CFC2]">
              {preview.djName.trim() || (lang === 'ar' ? 'اسم المشارك' : 'Guest name')}
            </p>
          </div>
        </div>
      )}

      {activeTab === 'mgmt' && (
        <div className="p-4 rounded-lg bg-[#081322] border border-[#D6B86C]/30 text-start space-y-2">
          <p className="text-xs font-semibold text-[#E5CA84]">
            {lang === 'ar' ? 'إلى: ' : 'To: '}
            {mgmtName} · {mgmtRole}
          </p>
          <p className="text-sm text-[#F7F3EA] leading-relaxed min-h-[72px] break-words">
            {preview.mgmtMessage.trim() ||
              (lang === 'ar'
                ? 'رسالتك الخاصة بمناسبة العام الجديد...'
                : 'Your personal New Year message...')}
          </p>
          <p className="text-xs text-[#D6CFC2] pt-2 border-t border-[#D6B86C]/15">
            {lang === 'ar' ? 'من: ' : 'From: '}
            {preview.mgmtName.trim() || (lang === 'ar' ? 'مشارك' : 'Guest')}
          </p>
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   TAB 1: ASK OR CHALLENGE (اسأل أو تحدّى)
   ========================================================================== */
function AskOrChallengeForm({
  stickySubmitClass,
  onSyncPreview,
}: {
  stickySubmitClass: string;
  onSyncPreview: (
    askType: 'question' | 'challenge',
    askTarget: 'host' | 'guest',
    askPersonName: string,
    askMessage: string
  ) => void;
}) {
  const { lang } = useLanguage();
  const [submissionType, setSubmissionType] = useState<'question' | 'challenge'>('question');
  const [targetPerson, setTargetPerson] = useState<'host' | 'guest'>('host');
  const [personName, setPersonName] = useState('');
  const [message, setMessage] = useState('');
  const [hp, setHp] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ queued: boolean } | null>(null);
  const { remainingSec, markSubmitted } = useCooldown('capsule');

  useEffect(() => {
    onSyncPreview(submissionType, targetPerson, personName, message);
  }, [submissionType, targetPerson, personName, message, onSyncPreview]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (remainingSec > 0) {
      setError(
        lang === 'ar'
          ? `يرجى الانتظار ${remainingSec} ثانية قبل إرسال اقتراح آخر.`
          : `Please wait ${remainingSec} seconds before sending another suggestion.`
      );
      return;
    }
    if (targetPerson === 'guest' && !personName.trim()) {
      setError(
        lang === 'ar'
          ? 'يرجى كتابة اسم الشخص المستهدف.'
          : 'Please enter the person’s name.'
      );
      return;
    }
    if (!message.trim()) {
      setError(
        submissionType === 'question'
          ? lang === 'ar'
            ? 'يرجى كتابة سؤالك قبل الإرسال.'
            : 'Please write your question before sending.'
          : lang === 'ar'
            ? 'يرجى كتابة التحدّي قبل الإرسال.'
            : 'Please write your challenge before sending.'
      );
      return;
    }

    const typeLabel = submissionType === 'question' ? 'سؤال' : 'تحدٍّ خفيف';
    const formattedTarget =
      targetPerson === 'host'
        ? `${typeLabel} · الهوست`
        : `${typeLabel} · شخص من الحضور: ${personName.trim()}`;

    setError('');
    setSubmitting(true);
    const res = await submitGuestEntry({
      sheet: 'Hot_Seat',
      target: formattedTarget,
      question: message.trim(),
      sender: lang === 'ar' ? 'مراجعة خاصة' : 'Private Review',
      hp,
    });
    setSubmitting(false);
    markSubmitted();
    triggerSuccessHaptic();
    setResult({ queued: res.queued });
  }

  function handleReset() {
    setPersonName('');
    setMessage('');
    setError('');
    setResult(null);
  }

  if (result) {
    return (
      <div className="axp-card rounded-t-2xl rounded-b-xl md:rounded-2xl p-6 sm:p-10 text-center overflow-hidden">
        <div className="relative mx-auto w-40 h-36 flex items-center justify-center">
          <svg
            viewBox="0 0 120 110"
            className="w-36 h-32 overflow-visible anim-env-float"
            aria-hidden="true"
          >
            <rect
              x="12"
              y="34"
              width="96"
              height="62"
              rx="8"
              fill="#0D1C32"
              stroke="#D6B86C"
              strokeWidth="2.5"
            />
            <path d="M14 94 L50 62 M106 94 L70 62" stroke="rgba(214,184,108,0.45)" strokeWidth="1.8" />
            <path
              d="M14 36 L60 68 L106 36 Z"
              fill="#112440"
              stroke="#E5CA84"
              strokeWidth="2"
              strokeLinejoin="round"
              className="anim-env-flap"
            />
            <g className="anim-wax-stamp">
              <circle cx="60" cy="64" r="12" fill="#D6B86C" stroke="#F7F3EA" strokeWidth="1.5" />
              <text x="60" y="67.5" textAnchor="middle" fill="#081322" fontSize="8" fontWeight="800">
                AXP
              </text>
            </g>
          </svg>
        </div>

        <h3 className="mt-2 font-display text-xl sm:text-2xl font-bold text-[#E5CA84]">
          {lang === 'ar'
            ? 'وصل اقتراحك للهوست، شكرًا! قد تختاره خلال الحفل.'
            : 'Your suggestion has been sent to the host. It may be picked during the event.'}
        </h3>

        {result.queued && (
          <p className="mt-3 text-sm text-[#E5CA84]/90 font-medium">
            {lang === 'ar'
              ? 'تم حفظ مشاركتك وسيتم إرسالها تلقائياً عند توفر الاتصال.'
              : 'Your entry is saved and will sync automatically when connection returns.'}
          </p>
        )}

        <p className="mt-3 text-sm sm:text-base text-[#D6CFC2] max-w-lg mx-auto leading-relaxed">
          {lang === 'ar'
            ? 'الإرسال لا يعني أن السؤال سيُطرح أو أن التحدّي سينفّذ. تُرسل كل المشاركات للهوست أو المنظّم للمراجعة فقط، ولا تُعرض مباشرةً للجمهور. وإذا كان الاقتراح موجّهًا لشخص من الحضور، يجب أن يوافق الشخص قبل طرح السؤال عليه أو تنفيذ التحدّي أمام الآخرين.'
            : 'Sending does not mean the question will be asked or the challenge will be carried out. All submissions go only to the host or organizer for review and are never shown directly to the audience. If your idea is directed at someone at the event, they must consent first before anything happens in front of others.'}
        </p>

        <button
          type="button"
          onPointerDown={triggerGoldRipple}
          onClick={handleReset}
          className="axp-pressable mt-7 min-h-[48px] px-6 py-3 rounded-lg border border-[#D6B86C]/45 text-[#E5CA84] hover:bg-[#D6B86C]/10 inline-flex items-center gap-2 text-sm font-semibold"
        >
          <RotateCcw className="w-4 h-4" />
          <span>{lang === 'ar' ? 'إرسال اقتراح آخر' : 'Send Another Suggestion'}</span>
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="axp-card rounded-t-2xl rounded-b-xl md:rounded-2xl p-5 sm:p-8 space-y-5 relative text-start"
    >
      <span aria-hidden="true" className="block w-10 h-1 rounded-full bg-[#D6B86C]/40 mx-auto md:hidden" />
      <HoneypotField value={hp} onChange={setHp} />

      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F7F3EA]">
          {lang === 'ar' ? 'اسأل أو تحدّى' : 'Ask or Challenge'}
        </h2>
        <p className="mt-2 text-sm sm:text-base text-[#D6CFC2] leading-relaxed">
          {lang === 'ar'
            ? 'عندك سؤال للهوست أو لشخص من الحضور؟ أو تحدٍّ خفيف يضيف جوًّا للسهرة؟ أرسل اقتراحك، والهوست تختار المشاركات المناسبة.'
            : 'Have a question for the host or someone at the event? Or a fun challenge to liven up the evening? Send your idea and the host will choose suitable submissions.'}
        </p>
      </div>

      {/* 1. Submission Type */}
      <div>
        <label className="block text-sm font-semibold text-[#F7F3EA] mb-3">
          {lang === 'ar' ? '1. نوع المشاركة' : '1. Type of Submission'}
        </label>
        <div className="grid grid-cols-2 gap-2.5">
          {(
            [
              { id: 'question', ar: 'سؤال', en: 'Question' },
              { id: 'challenge', ar: 'تحدٍّ خفيف', en: 'Fun Challenge' },
            ] as const
          ).map((option) => {
            const active = submissionType === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onPointerDown={triggerGoldRipple}
                onClick={() => {
                  setSubmissionType(option.id);
                  if (error) setError('');
                }}
                className={`axp-pressable w-full min-h-[48px] px-4 py-2.5 rounded-lg text-sm font-semibold border text-center ${
                  active
                    ? 'bg-[#D6B86C] text-[#081322] border-[#E5CA84]'
                    : 'bg-[#081322] text-[#D6CFC2] border-[#D6B86C]/25 hover:border-[#D6B86C]/60 hover:text-[#F7F3EA]'
                }`}
              >
                {lang === 'ar' ? option.ar : option.en}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Target Person */}
      <div className="space-y-3">
        <label className="block text-sm font-semibold text-[#F7F3EA]">
          {lang === 'ar' ? '2. الشخص المستهدف' : '2. Who Is This For?'}
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {(
            [
              { id: 'host', ar: 'الهوست', en: 'The Host' },
              { id: 'guest', ar: 'شخص من الحضور', en: 'Someone at the Event' },
            ] as const
          ).map((option) => {
            const active = targetPerson === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onPointerDown={triggerGoldRipple}
                onClick={() => {
                  setTargetPerson(option.id);
                  if (option.id === 'host') setPersonName('');
                  if (error) setError('');
                }}
                className={`axp-pressable w-full min-h-[48px] px-4 py-2.5 rounded-lg text-sm font-semibold border text-center ${
                  active
                    ? 'bg-[#D6B86C] text-[#081322] border-[#E5CA84]'
                    : 'bg-[#081322] text-[#D6CFC2] border-[#D6B86C]/25 hover:border-[#D6B86C]/60 hover:text-[#F7F3EA]'
                }`}
              >
                {lang === 'ar' ? option.ar : option.en}
              </button>
            );
          })}
        </div>

        {targetPerson === 'guest' && (
          <div>
            <label htmlFor="ask-person-name" className="block text-sm font-semibold text-[#F7F3EA] mb-2">
              {lang === 'ar' ? 'اسم الشخص ' : 'Person’s Name '}
              <span className="text-[#E5CA84]">*</span>
            </label>
            <input
              id="ask-person-name"
              name="person_name_manual"
              type="text"
              autoComplete="off"
              maxLength={100}
              value={personName}
              onFocus={handleFieldFocusScroll}
              onChange={(e) => {
                setPersonName(e.target.value);
                if (error) setError('');
              }}
              placeholder={
                lang === 'ar' ? 'اكتب اسم الشخص يدويًا...' : 'Enter the person’s name...'
              }
              className="w-full min-h-[48px] text-[16px] px-4 py-3 rounded-lg bg-[#081322] border border-[#D6B86C]/30 text-[#F7F3EA] placeholder:text-[#D6CFC2]/50 focus:outline-none focus:border-[#E5CA84]"
            />
          </div>
        )}
      </div>

      {/* 3. Question or Challenge Message */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label htmlFor="ask-challenge-message" className="text-sm font-semibold text-[#F7F3EA]">
            {submissionType === 'question'
              ? lang === 'ar'
                ? '3. اكتب سؤالك '
                : '3. Write your question '
              : lang === 'ar'
                ? '3. اكتب التحدّي '
                : '3. Write your challenge '}
            <span className="text-[#E5CA84]">*</span>
          </label>
          <span className="text-xs text-[#D6CFC2] tabular-nums">{message.length}/250</span>
        </div>
        <textarea
          id="ask-challenge-message"
          rows={4}
          maxLength={250}
          value={message}
          onFocus={handleFieldFocusScroll}
          onKeyDown={handleTextareaCtrlEnter}
          onChange={(e) => {
            setMessage(e.target.value);
            if (error) setError('');
          }}
          placeholder={
            submissionType === 'question'
              ? lang === 'ar'
                ? 'اكتب سؤالًا مرحًا ولطيفًا للهوست أو لأحد الحضور...'
                : 'Write a fun, friendly question for the host or someone at the event...'
              : lang === 'ar'
                ? 'اقترح تحدّيًا خفيفًا وآمنًا يضيف جوًّا للسهرة...'
                : 'Suggest a lighthearted, safe challenge to liven up the evening...'
          }
          className="w-full text-[16px] p-4 rounded-lg bg-[#081322] border border-[#D6B86C]/30 text-[#F7F3EA] placeholder:text-[#D6CFC2]/50 leading-relaxed focus:outline-none focus:border-[#E5CA84] resize-y"
        />
        <p className="mt-2 text-xs text-[#D6CFC2]/90 leading-relaxed">
          {lang === 'ar'
            ? 'اجعل سؤالك أو تحدّيك مرحًا ومحترمًا — يُمنع الإحراج أو الإهانة أو المخاطر أو طلب معلومات شخصية.'
            : 'Keep your question or challenge fun and respectful — no embarrassment, insults, unsafe dares, or personal questions.'}
        </p>
      </div>

      <div className="p-3.5 rounded-lg bg-[#081322]/90 border border-[#D6B86C]/20 text-xs text-[#D6CFC2] leading-relaxed flex items-start gap-2.5">
        <Lock className="w-4 h-4 text-[#E5CA84] shrink-0 mt-0.5" />
        <span>
          {lang === 'ar'
            ? 'ترسل كل المشاركات للهوست أو المنظّم للمراجعة فقط ولا تُعرض مباشرةً للجمهور، والإرسال لا يعني طرح السؤال أو تنفيذ التحدّي. وإذا كان الاقتراح موجّهًا لشخص من الحضور، يجب أن يوافق أولًا قبل المشاركة أمام الآخرين.'
            : 'All submissions go privately to the host or organizer for review only and are never shown directly to the audience. Sending does not guarantee selection, and someone at the event must consent first before anything happens in front of others.'}
        </span>
      </div>

      {error && (
        <p role="alert" className="text-sm text-amber-300 font-medium">
          {error}
        </p>
      )}

      <div className={stickySubmitClass}>
        <button
          type="submit"
          disabled={submitting || remainingSec > 0}
          onPointerDown={triggerGoldRipple}
          className="axp-pressable w-full min-h-[52px] px-6 py-3.5 rounded-lg axp-gold-gradient text-[#081322] font-bold text-base flex items-center justify-center gap-2.5 disabled:opacity-60"
        >
          {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          <span>
            {remainingSec > 0
              ? lang === 'ar'
                ? `يمكنك الإرسال بعد ${remainingSec} ثانية`
                : `You can submit again in ${remainingSec}s`
              : lang === 'ar'
                ? 'أرسل اقتراحي'
                : 'Send My Suggestion'}
          </span>
        </button>
      </div>
    </form>
  );
}

/* ==========================================================================
   TAB 2: ANONYMOUS HOT-SEAT BOX
   ========================================================================== */
function HotSeatForm({
  stickySubmitClass,
  onSyncPreview,
}: {
  stickySubmitClass: string;
  onSyncPreview: (target: string, question: string, anon: boolean, sender: string) => void;
}) {
  const { lang } = useLanguage();
  const [target, setTarget] = useState<string>(HOT_SEAT_TARGETS[0]);
  const [question, setQuestion] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [senderName, setSenderName] = useState('');
  const [hp, setHp] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ queued: boolean } | null>(null);
  const { remainingSec, markSubmitted } = useCooldown('hotseat');

  useEffect(() => {
    onSyncPreview(target, question, isAnonymous, senderName);
  }, [target, question, isAnonymous, senderName, onSyncPreview]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (remainingSec > 0) {
      setError(
        lang === 'ar'
          ? `يرجى الانتظار ${remainingSec} ثانية قبل إرسال مشاركة أخرى.`
          : `Please wait ${remainingSec} seconds before sending another message.`
      );
      return;
    }
    if (!question.trim()) {
      setError(
        lang === 'ar'
          ? 'يرجى كتابة مشاركتك قبل الإرسال.'
          : 'Please write your message before sending.'
      );
      return;
    }
    setError('');
    setSubmitting(true);
    const anonLabel = lang === 'ar' ? 'مجهول' : 'Anonymous';
    const res = await submitGuestEntry({
      sheet: 'Hot_Seat',
      target,
      question: question.trim(),
      sender: isAnonymous ? anonLabel : senderName.trim() || anonLabel,
      hp,
    });
    setSubmitting(false);
    markSubmitted();
    triggerSuccessHaptic();
    setResult({ queued: res.queued });
  }

  function handleReset() {
    setQuestion('');
    setError('');
    setResult(null);
  }

  if (result) {
    return (
      <div className="axp-card rounded-t-2xl rounded-b-xl md:rounded-2xl p-6 sm:p-10 text-center overflow-hidden">
        <div className="relative mx-auto w-44 h-40 flex items-center justify-center">
          <svg
            viewBox="0 0 120 110"
            className="w-36 h-32 overflow-visible anim-env-float"
            aria-hidden="true"
          >
            <rect
              x="12"
              y="34"
              width="96"
              height="62"
              rx="8"
              fill="#0D1C32"
              stroke="#D6B86C"
              strokeWidth="2.5"
            />
            <path d="M14 94 L50 62 M106 94 L70 62" stroke="rgba(214,184,108,0.45)" strokeWidth="1.8" />
            <path
              d="M14 36 L60 68 L106 36 Z"
              fill="#112440"
              stroke="#E5CA84"
              strokeWidth="2"
              strokeLinejoin="round"
              className="anim-env-flap"
            />
            <g className="anim-wax-stamp">
              <circle cx="60" cy="64" r="12" fill="#D6B86C" stroke="#F7F3EA" strokeWidth="1.5" />
              <text x="60" y="67.5" textAnchor="middle" fill="#081322" fontSize="8" fontWeight="800">
                AXP
              </text>
            </g>
          </svg>
        </div>

        <h3 className="mt-2 font-display text-xl sm:text-2xl font-bold text-[#E5CA84]">
          {lang === 'ar'
            ? 'وصلت مشاركتك لشالو، شكرًا!'
            : 'Your message has been sent to Shalaw. Thank you!'}
        </h3>
        {result.queued ? (
          <p className="mt-3 text-sm text-[#E5CA84]/90 font-medium">
            {lang === 'ar'
              ? 'تم حفظ مشاركتك وسيتم إرسالها تلقائياً عند توفر الاتصال.'
              : 'Your entry is saved and will sync automatically when connection returns.'}
          </p>
        ) : (
          <p className="mt-2.5 text-sm sm:text-base text-[#D6CFC2] max-w-md mx-auto leading-relaxed">
            {lang === 'ar'
              ? 'تصل مشاركتك إلى المضيف للمراجعة والاختيار، ولا تُنشر تلقائيًا على الشاشة.'
              : 'Your submission goes privately to the host for review and selection — nothing is published automatically.'}
          </p>
        )}

        <button
          type="button"
          onPointerDown={triggerGoldRipple}
          onClick={handleReset}
          className="axp-pressable mt-7 min-h-[48px] px-6 py-3 rounded-lg border border-[#D6B86C]/45 text-[#E5CA84] hover:bg-[#D6B86C]/10 inline-flex items-center gap-2 text-sm font-semibold"
        >
          <RotateCcw className="w-4 h-4" />
          <span>{lang === 'ar' ? 'إرسال مشاركة أخرى' : 'Send Another Message'}</span>
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="axp-card rounded-t-2xl rounded-b-xl md:rounded-2xl p-5 sm:p-8 space-y-5 relative text-start"
    >
      <span aria-hidden="true" className="block w-10 h-1 rounded-full bg-[#D6B86C]/40 mx-auto md:hidden" />
      <HoneypotField value={hp} onChange={setHp} />

      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F7F3EA]">
          {lang === 'ar' ? 'لحظة على المسرح' : 'A Moment on Stage'}
        </h2>
        <p className="mt-2 text-sm sm:text-base text-[#D6CFC2] leading-relaxed">
          {lang === 'ar'
            ? 'شاركنا سؤالًا خفيفًا، ذكرى مضحكة، أو كلمة تقدير. شالو يختار المشاركات المناسبة ليشاركها مع الحضور.'
            : 'Send a lighthearted question, a funny memory, or a message of appreciation. Shalaw will choose suitable submissions to share with everyone.'}
        </p>
      </div>

      <div>
        <label className="block text-sm font-semibold text-[#F7F3EA] mb-3">
          {lang === 'ar' ? 'نوع المشاركة' : 'Type of submission'}
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {HOT_SEAT_TARGETS.map((item) => {
            const active = target === item;
            return (
              <button
                key={item}
                type="button"
                onPointerDown={triggerGoldRipple}
                onClick={() => setTarget(item)}
                className={`axp-pressable w-full min-h-[48px] px-4 py-2.5 rounded-lg text-sm font-semibold border text-center ${
                  active
                    ? 'bg-[#D6B86C] text-[#081322] border-[#E5CA84]'
                    : 'bg-[#081322] text-[#D6CFC2] border-[#D6B86C]/25 hover:border-[#D6B86C]/60 hover:text-[#F7F3EA]'
                }`}
              >
                {getHotSeatTargetLabel(item, lang)}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label htmlFor="hotseat-question" className="text-sm font-semibold text-[#F7F3EA]">
            {lang === 'ar' ? 'اكتب مشاركتك ' : 'Write your message '}
            <span className="text-[#E5CA84]">*</span>
          </label>
          <span className="text-xs text-[#D6CFC2] tabular-nums">{question.length}/300</span>
        </div>
        <textarea
          id="hotseat-question"
          rows={4}
          maxLength={300}
          value={question}
          onFocus={handleFieldFocusScroll}
          onKeyDown={handleTextareaCtrlEnter}
          onChange={(e) => {
            setQuestion(e.target.value);
            if (error) setError('');
          }}
          placeholder={
            lang === 'ar'
              ? 'اكتب سؤالًا خفيفًا، ذكرى مضحكة، كلمة تقدير، أو أمنية للسنة الجديدة...'
              : 'Write a lighthearted question, a funny memory, appreciation note, or New Year’s wish...'
          }
          className="w-full text-[16px] p-4 rounded-lg bg-[#081322] border border-[#D6B86C]/30 text-[#F7F3EA] placeholder:text-[#D6CFC2]/50 leading-relaxed focus:outline-none focus:border-[#E5CA84] resize-y"
        />
        <p className="mt-2 text-xs text-[#D6CFC2]/85 leading-relaxed">
          {lang === 'ar'
            ? 'اجعل مشاركتك لطيفة ومحترمة، من دون إحراج أو معلومات خاصة.'
            : 'Keep your message warm and respectful — no embarrassment or private information.'}
        </p>
      </div>

      <div className="space-y-3">
        <label className="flex items-center gap-3 cursor-pointer min-h-[48px] w-full px-3.5 rounded-lg bg-[#081322] border border-[#D6B86C]/20 select-none">
          <input
            type="checkbox"
            checked={isAnonymous}
            onChange={(e) => setIsAnonymous(e.target.checked)}
            className="w-5 h-5 accent-[#D6B86C] rounded cursor-pointer"
          />
          <span className="text-sm sm:text-base font-medium text-[#F7F3EA]">
            {lang === 'ar' ? 'إرسال كمجهول (بدون اسم)' : 'Send anonymously (without name)'}
          </span>
        </label>

        {!isAnonymous && (
          <div>
            <label htmlFor="hotseat-sender" className="block text-sm font-semibold text-[#F7F3EA] mb-2">
              {lang === 'ar' ? 'اسمك ' : 'Your name '}
              <span className="text-[#D6CFC2] font-normal">
                {lang === 'ar' ? '(اختياري)' : '(optional)'}
              </span>
            </label>
            <div className="relative">
              <UserCheck className="w-4 h-4 text-[#D6B86C] absolute start-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="hotseat-sender"
                type="text"
                maxLength={300}
                value={senderName}
                onFocus={handleFieldFocusScroll}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder={
                  lang === 'ar'
                    ? 'اكتب اسمك (اختياري)...'
                    : 'Your name (optional)...'
                }
                className="w-full min-h-[48px] text-[16px] ps-11 pe-4 py-3 rounded-lg bg-[#081322] border border-[#D6B86C]/30 text-[#F7F3EA] placeholder:text-[#D6CFC2]/50 focus:outline-none focus:border-[#E5CA84]"
              />
            </div>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm text-amber-300 font-medium">
          {error}
        </p>
      )}

      <div className={stickySubmitClass}>
        <button
          type="submit"
          disabled={submitting || remainingSec > 0}
          onPointerDown={triggerGoldRipple}
          className="axp-pressable w-full min-h-[52px] px-6 py-3.5 rounded-lg axp-gold-gradient text-[#081322] font-bold text-base flex items-center justify-center gap-2.5 disabled:opacity-60"
        >
          {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          <span>
            {remainingSec > 0
              ? lang === 'ar'
                ? `يمكنك الإرسال بعد ${remainingSec} ثانية`
                : `You can submit again in ${remainingSec}s`
              : lang === 'ar'
                ? 'أرسلها لشالو'
                : 'Send to Shalaw'}
          </span>
        </button>
      </div>
    </form>
  );
}

/* ==========================================================================
   TAB 3: DJ & KARAOKE REQUEST
   ========================================================================== */
function DjKaraokeForm({
  stickySubmitClass,
  onSyncPreview,
}: {
  stickySubmitClass: string;
  onSyncPreview: (type: 'DJ' | 'Karaoke', name: string, details: string) => void;
}) {
  const { lang } = useLanguage();
  const [requestType, setRequestType] = useState<'DJ' | 'Karaoke'>('DJ');
  const [name, setName] = useState('');
  const [details, setDetails] = useState('');
  const [hp, setHp] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ queued: boolean } | null>(null);
  const { remainingSec, markSubmitted } = useCooldown('dj');

  useEffect(() => {
    onSyncPreview(requestType, name, details);
  }, [requestType, name, details, onSyncPreview]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (remainingSec > 0) {
      setError(
        lang === 'ar'
          ? `يرجى الانتظار ${remainingSec} ثانية قبل إرسال طلب جديد.`
          : `Please wait ${remainingSec} seconds before sending another request.`
      );
      return;
    }
    if (!name.trim()) {
      setError(lang === 'ar' ? 'يرجى إدخال اسمك.' : 'Please enter your name.');
      return;
    }
    if (!details.trim()) {
      setError(
        lang === 'ar'
          ? 'يرجى كتابة اسم الأغنية والفنان أو تفاصيل موهبتك.'
          : 'Please enter the song title and artist or your talent details.'
      );
      return;
    }
    setError('');
    setSubmitting(true);
    const res = await submitGuestEntry({
      sheet: 'DJ_Karaoke',
      type: requestType,
      name: name.trim(),
      details: details.trim(),
      hp,
    });
    setSubmitting(false);
    markSubmitted();
    triggerSuccessHaptic();
    setResult({ queued: res.queued });
  }

  function handleReset() {
    setDetails('');
    setError('');
    setResult(null);
  }

  if (result) {
    return (
      <div className="axp-card rounded-t-2xl rounded-b-xl md:rounded-2xl p-6 sm:p-10 text-center">
        <div className="mx-auto w-24 h-20 flex items-end justify-center gap-2">
          {[0, 120, 240, 80, 180].map((delay, i) => (
            <span
              key={i}
              className="w-2.5 rounded-full bg-[#D6B86C] svg-eq-bar-fast"
              style={{
                height: `${34 + (i % 3) * 16}px`,
                animationDelay: `${delay}ms`,
              }}
            />
          ))}
        </div>
        <h3 className="mt-5 font-display text-xl sm:text-2xl font-bold text-[#E5CA84]">
          {lang === 'ar'
            ? 'تم الإرسال إلى رادار داليا بنجاح!'
            : 'Sent to Dalia’s Radar!'}
        </h3>
        {result.queued ? (
          <p className="mt-3 text-sm text-[#E5CA84]/90 font-medium">
            {lang === 'ar'
              ? 'تم حفظ مشاركتك وسيتم إرسالها تلقائياً عند توفر الاتصال.'
              : 'Your entry is saved and will sync automatically when connection returns.'}
          </p>
        ) : (
          <p className="mt-2.5 text-sm sm:text-base text-[#D6CFC2] max-w-md mx-auto">
            {requestType === 'DJ'
              ? lang === 'ar'
                ? 'وصل طلب الأغنية إلى قائمة داليا — استعد للأجواء!'
                : 'Your song request is in Dalia’s queue — enjoy the night!'
              : lang === 'ar'
                ? 'تم تسجيل اسمك في قائمة الكاريوكي والمواهب الخفية!'
                : 'You are registered on the Karaoke & Hidden Talent list!'}
          </p>
        )}

        <button
          type="button"
          onPointerDown={triggerGoldRipple}
          onClick={handleReset}
          className="axp-pressable mt-7 min-h-[48px] px-6 py-3 rounded-lg border border-[#D6B86C]/45 text-[#E5CA84] hover:bg-[#D6B86C]/10 inline-flex items-center gap-2 text-sm font-semibold"
        >
          <RotateCcw className="w-4 h-4" />
          <span>{lang === 'ar' ? 'إرسال مشاركة أخرى' : 'Send Another Request'}</span>
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="axp-card rounded-t-2xl rounded-b-xl md:rounded-2xl p-5 sm:p-8 space-y-5 relative text-start"
    >
      <span aria-hidden="true" className="block w-10 h-1 rounded-full bg-[#D6B86C]/40 mx-auto md:hidden" />
      <HoneypotField value={hp} onChange={setHp} />

      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F7F3EA]">
            {lang === 'ar' ? 'رادار الأغاني والكاريوكي' : 'Song & Karaoke Radar'}
          </h2>
          <p className="mt-2 text-sm sm:text-base text-[#D6CFC2] leading-relaxed">
            {lang === 'ar'
              ? 'اطلب أغنيتك من داليا (DJ) أو سجّل اسمك لتحدي الكاريوكي والمواهب الخفية!'
              : 'Request a track from DJ Dalia or sign up for the Karaoke & Hidden Talent challenge!'}
          </p>
        </div>

        <svg viewBox="0 0 46 38" className="w-11 h-9 shrink-0 opacity-85" aria-hidden="true">
          <rect x="2" y="14" width="4.5" height="22" rx="2" fill="#D6B86C" />
          <rect x="11" y="6" width="4.5" height="30" rx="2" fill="#F7F3EA" />
          <rect x="20" y="10" width="4.5" height="26" rx="2" fill="#D6B86C" />
          <rect x="29" y="4" width="4.5" height="32" rx="2" fill="#F7F3EA" />
          <rect x="38" y="16" width="4.5" height="20" rx="2" fill="#D6B86C" />
        </svg>
      </div>

      <div>
        <span className="block text-sm font-semibold text-[#F7F3EA] mb-3">
          {lang === 'ar' ? 'نوع الطلب' : 'Request Type'}
        </span>
        <div className="grid grid-cols-1 gap-2.5">
          <button
            type="button"
            onPointerDown={triggerGoldRipple}
            onClick={() => setRequestType('DJ')}
            className={`axp-pressable w-full min-h-[50px] px-4 py-3 rounded-lg border flex items-center justify-center gap-2 text-sm font-semibold ${
              requestType === 'DJ'
                ? 'bg-[#D6B86C] text-[#081322] border-[#E5CA84]'
                : 'bg-[#081322] text-[#D6CFC2] border-[#D6B86C]/25 hover:border-[#D6B86C]/60'
            }`}
          >
            <Music2 className="w-4 h-4 shrink-0" />
            <span>
              {lang === 'ar' ? 'طلب أغنية للـ DJ (داليا)' : 'Song Request for DJ Dalia'}
            </span>
          </button>

          <button
            type="button"
            onPointerDown={triggerGoldRipple}
            onClick={() => setRequestType('Karaoke')}
            className={`axp-pressable w-full min-h-[50px] px-4 py-3 rounded-lg border flex items-center justify-center gap-2 text-sm font-semibold ${
              requestType === 'Karaoke'
                ? 'bg-[#D6B86C] text-[#081322] border-[#E5CA84]'
                : 'bg-[#081322] text-[#D6CFC2] border-[#D6B86C]/25 hover:border-[#D6B86C]/60'
            }`}
          >
            <Mic2 className="w-4 h-4 shrink-0" />
            <span>
              {lang === 'ar'
                ? 'تسجيل في الكاريوكي / المواهب الخفية (Hidden Talent)'
                : 'Sign Up for Karaoke / Hidden Talent'}
            </span>
          </button>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <label htmlFor="dj-name" className="block text-sm font-semibold text-[#F7F3EA] mb-2">
            {lang === 'ar' ? 'اسمك ' : 'Your Name '}
            <span className="text-[#E5CA84]">*</span>
          </label>
          <input
            id="dj-name"
            type="text"
            maxLength={300}
            value={name}
            onFocus={handleFieldFocusScroll}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
            placeholder={lang === 'ar' ? 'اكتب اسمك...' : 'Enter your name...'}
            className="w-full min-h-[48px] text-[16px] px-4 py-3 rounded-lg bg-[#081322] border border-[#D6B86C]/30 text-[#F7F3EA] placeholder:text-[#D6CFC2]/50 focus:outline-none focus:border-[#E5CA84]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="dj-details" className="text-sm font-semibold text-[#F7F3EA]">
              {lang === 'ar'
                ? 'اسم الأغنية أو تفاصيل الموهبة '
                : 'Song title or talent details '}
              <span className="text-[#E5CA84]">*</span>
            </label>
            <span className="text-xs text-[#D6CFC2] tabular-nums">{details.length}/300</span>
          </div>
          <input
            id="dj-details"
            type="text"
            maxLength={300}
            value={details}
            onFocus={handleFieldFocusScroll}
            onChange={(e) => {
              setDetails(e.target.value);
              if (error) setError('');
            }}
            placeholder={
              lang === 'ar'
                ? 'اسم الأغنية والفنان، أو نوع موهبتك...'
                : 'Song title & artist, or type of talent...'
            }
            className="w-full min-h-[48px] text-[16px] px-4 py-3 rounded-lg bg-[#081322] border border-[#D6B86C]/30 text-[#F7F3EA] placeholder:text-[#D6CFC2]/50 focus:outline-none focus:border-[#E5CA84]"
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-amber-300 font-medium">
          {error}
        </p>
      )}

      <div className={stickySubmitClass}>
        <button
          type="submit"
          disabled={submitting || remainingSec > 0}
          onPointerDown={triggerGoldRipple}
          className="axp-pressable w-full min-h-[52px] px-6 py-3.5 rounded-lg axp-gold-gradient text-[#081322] font-bold text-base flex items-center justify-center gap-2.5 disabled:opacity-60"
        >
          {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          <span>
            {remainingSec > 0
              ? lang === 'ar'
                ? `يمكنك الإرسال بعد ${remainingSec} ثانية`
                : `You can submit again in ${remainingSec}s`
              : lang === 'ar'
                ? 'أرسل للرادار'
                : 'Send to Radar'}
          </span>
        </button>
      </div>
    </form>
  );
}

/* ==========================================================================
   TAB 4: PLATE SMASHING TAG
   ========================================================================== */
const SHARD_PATHS: Array<{
  d: string;
  tx: string;
  ty: string;
  rot: string;
  fill: string;
}> = [
  { d: 'M0,0 L-22,-84 A88,88 0 0,1 18,-86 Z', tx: '-4px', ty: '-74px', rot: '-14deg', fill: '#F7F3EA' },
  { d: 'M0,0 L18,-86 A88,88 0 0,1 58,-66 Z', tx: '46px', ty: '-68px', rot: '26deg', fill: '#EDE6D6' },
  { d: 'M0,0 L58,-66 A88,88 0 0,1 84,-24 Z', tx: '72px', ty: '-38px', rot: '44deg', fill: '#F7F3EA' },
  { d: 'M0,0 L84,-24 A88,88 0 0,1 86,22 Z', tx: '82px', ty: '6px', rot: '32deg', fill: '#E2DAC9' },
  { d: 'M0,0 L86,22 A88,88 0 0,1 56,68 Z', tx: '64px', ty: '56px', rot: '50deg', fill: '#F7F3EA' },
  { d: 'M0,0 L56,68 A88,88 0 0,1 14,86 Z', tx: '32px', ty: '76px', rot: '24deg', fill: '#F3EDE0' },
  { d: 'M0,0 L14,86 A88,88 0 0,1 -30,82 Z', tx: '-16px', ty: '78px', rot: '-22deg', fill: '#F7F3EA' },
  { d: 'M0,0 L-30,82 A88,88 0 0,1 -68,54 Z', tx: '-56px', ty: '62px', rot: '-46deg', fill: '#EDE6D6' },
  { d: 'M0,0 L-68,54 A88,88 0 0,1 -86,12 Z', tx: '-78px', ty: '28px', rot: '-38deg', fill: '#F7F3EA' },
  { d: 'M0,0 L-86,12 A88,88 0 0,1 -82,-32 Z', tx: '-80px', ty: '-16px', rot: '-28deg', fill: '#E2DAC9' },
  { d: 'M0,0 L-82,-32 A88,88 0 0,1 -54,-68 Z', tx: '-64px', ty: '-52px', rot: '-42deg', fill: '#F7F3EA' },
  { d: 'M0,0 L-54,-68 A88,88 0 0,1 -22,-84 Z', tx: '-34px', ty: '-72px', rot: '-20deg', fill: '#F3EDE0' },
];

const GOLD_SPARKS = [
  { sx: '-70px', sy: '-70px', r: 3 },
  { sx: '74px', sy: '-64px', r: 3.5 },
  { sx: '-86px', sy: '14px', r: 2.5 },
  { sx: '88px', sy: '18px', r: 3 },
  { sx: '-56px', sy: '76px', r: 3 },
  { sx: '58px', sy: '74px', r: 2.8 },
  { sx: '4px', sy: '-90px', r: 3.2 },
  { sx: '-4px', sy: '88px', r: 2.6 },
];

function PlateSmashingForm({
  stickySubmitClass,
  onSyncPreview,
}: {
  stickySubmitClass: string;
  onSyncPreview: (brokenItem: string, name: string) => void;
}) {
  const { lang, isRtl } = useLanguage();
  const [brokenItem, setBrokenItem] = useState('');
  const [name, setName] = useState('');
  const [hp, setHp] = useState('');
  const [error, setError] = useState('');
  const [phase, setPhase] = useState<'form' | 'shattering' | 'done'>('form');
  const [smashedText, setSmashedText] = useState('');
  const [queued, setQueued] = useState(false);
  const { remainingSec, markSubmitted } = useCooldown('plates');
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    onSyncPreview(brokenItem, name);
  }, [brokenItem, name, onSyncPreview]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (remainingSec > 0) {
      setError(
        lang === 'ar'
          ? `يرجى الانتظار ${remainingSec} ثانية قبل كسر صحن آخر.`
          : `Please wait ${remainingSec} seconds before breaking another plate.`
      );
      return;
    }
    if (!brokenItem.trim()) {
      setError(
        lang === 'ar'
          ? 'اكتب العادة أو الشيء الذي تريد تركه وكسره من 2026.'
          : 'Write the habit or moment from 2026 you want to leave behind and break.'
      );
      return;
    }
    setError('');
    const itemText = brokenItem.trim();
    setSmashedText(itemText);
    setPhase('shattering');

    const submitPromise = submitGuestEntry({
      sheet: 'Plate_Smashing',
      name: name.trim(),
      brokenItem: itemText,
      hp,
    });

    const [res] = await Promise.all([
      submitPromise,
      new Promise<void>((resolve) => {
        timeoutRef.current = window.setTimeout(resolve, 920);
      }),
    ]);

    markSubmitted();
    triggerSuccessHaptic();
    setQueued(res.queued);
    setPhase('done');
  }

  function handleReset() {
    setBrokenItem('');
    setSmashedText('');
    setQueued(false);
    setError('');
    setPhase('form');
  }

  if (phase === 'shattering' || phase === 'done') {
    return (
      <div className="axp-card rounded-t-2xl rounded-b-xl md:rounded-2xl p-6 sm:p-10 text-center overflow-hidden">
        <div className="relative mx-auto w-64 h-64 flex items-center justify-center select-none">
          <div className="absolute w-32 h-32 rounded-full border-2 border-[#E5CA84] animate-shockwave pointer-events-none" />
          <svg viewBox="-125 -125 250 250" className="w-60 h-60 overflow-visible" aria-hidden="true">
            {SHARD_PATHS.map((shard, idx) => (
              <g
                key={idx}
                className="anim-shard"
                style={
                  {
                    '--tx': shard.tx,
                    '--ty': shard.ty,
                    '--rot': shard.rot,
                  } as React.CSSProperties
                }
              >
                <path d={shard.d} fill={shard.fill} stroke="#D6B86C" strokeWidth="2" />
              </g>
            ))}

            <path
              d="M0,0 L-54,-68 M0,0 L58,-66 M0,0 L86,22 M0,0 L-68,54 M0,0 L14,86"
              stroke="#081322"
              strokeWidth="2"
              fill="none"
              className="anim-crack-line"
            />

            {GOLD_SPARKS.map((sp, i) => (
              <circle
                key={i}
                cx="0"
                cy="0"
                r={sp.r}
                fill="#E5CA84"
                className="anim-gold-spark"
                style={{ '--sx': sp.sx, '--sy': sp.sy } as React.CSSProperties}
              />
            ))}
          </svg>
        </div>

        <h3 className="font-display text-xl sm:text-2xl font-bold text-[#E5CA84]">
          {lang === 'ar'
            ? 'تم تحطيم صحن 2026 بنجاح! 💥'
            : '2026 Plate Shattered! 💥'}
        </h3>
        <p className="mt-3 inline-block px-4 py-2 rounded-lg bg-[#081322] border border-[#D6B86C]/35 text-[#F7F3EA] text-sm sm:text-base line-through decoration-[#D6B86C] decoration-2">
          {smashedText}
        </p>

        {queued ? (
          <p className="mt-3 text-sm text-[#E5CA84]/90 font-medium">
            {lang === 'ar'
              ? 'تم حفظ مشاركتك وسيتم إرسالها تلقائياً عند توفر الاتصال.'
              : 'Your entry is saved and will sync automatically when connection returns.'}
          </p>
        ) : (
          <p className="mt-3 text-sm sm:text-base text-[#D6CFC2] max-w-md mx-auto">
            {lang === 'ar'
              ? 'أُضيف صحنك إلى جدار الصحون المكسورة استعداداً لفقرة كسر الصحون الساعة 10:30 مساءً.'
              : 'Your plate has been added to the wall for the 10:30 PM plate-smashing finale.'}
          </p>
        )}

        {phase === 'done' && (
          <button
            type="button"
            onPointerDown={triggerGoldRipple}
            onClick={handleReset}
            className="axp-pressable mt-7 min-h-[48px] px-6 py-3 rounded-lg border border-[#D6B86C]/45 text-[#E5CA84] hover:bg-[#D6B86C]/10 inline-flex items-center gap-2 text-sm font-semibold"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{lang === 'ar' ? 'إرسال مشاركة أخرى' : 'Break Another Plate'}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="axp-card rounded-t-2xl rounded-b-xl md:rounded-2xl p-5 sm:p-8 space-y-5 relative text-start"
    >
      <span aria-hidden="true" className="block w-10 h-1 rounded-full bg-[#D6B86C]/40 mx-auto md:hidden" />
      <HoneypotField value={hp} onChange={setHp} />

      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F7F3EA]">
          {lang === 'ar' ? 'تذكرة تحطيم الصحون' : 'Plate Smashing Tag'}
        </h2>
        <p className="mt-2 text-sm sm:text-base text-[#D6CFC2] leading-relaxed">
          {lang === 'ar'
            ? 'قبل فقرة كسر الصحون الختامية (10:30 PM)، اكتب العادة أو الشيء اللي بدك تتركه بـ 2026 وتكسره!'
            : 'Before the 10:30 PM closing plate-smashing ritual, write down what you want to leave behind in 2026 and break!'}
        </p>
      </div>

      {/* Live ceramic plate preview on < lg */}
      <div className="flex justify-center py-1 lg:hidden">
        <svg viewBox="0 0 220 220" className="w-44 h-44 sm:w-48 sm:h-48" aria-hidden="true">
          <circle cx="110" cy="110" r="102" fill="#F7F3EA" stroke="#D6B86C" strokeWidth="3.5" />
          <circle
            cx="110"
            cy="110"
            r="84"
            fill="none"
            stroke="#B89B54"
            strokeWidth="1.2"
            strokeDasharray="4 3"
            opacity="0.7"
          />
          <circle cx="110" cy="110" r="70" fill="none" stroke="rgba(8,19,34,0.12)" strokeWidth="1" />
          <foreignObject x="38" y="48" width="144" height="124">
            <div
              dir={isRtl ? 'rtl' : 'ltr'}
              className="w-full h-full flex items-center justify-center text-center px-2"
            >
              <span className="font-display font-bold text-xs sm:text-sm text-[#081322] leading-snug break-words line-clamp-4">
                {brokenItem.trim() ||
                  (lang === 'ar'
                    ? 'اكتب هنا ليظهر مباشرة على الصحن...'
                    : 'Type below to preview on the plate...')}
              </span>
            </div>
          </foreignObject>
        </svg>
      </div>

      <div className="space-y-4">
        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="plate-item" className="text-sm font-semibold text-[#F7F3EA]">
              {lang === 'ar' ? 'ماذا ستترك في 2026؟ ' : 'What are you leaving in 2026? '}
              <span className="text-[#E5CA84]">*</span>
            </label>
            <span className="text-xs text-[#D6CFC2] tabular-nums">{brokenItem.length}/300</span>
          </div>
          <input
            id="plate-item"
            type="text"
            maxLength={300}
            value={brokenItem}
            onFocus={handleFieldFocusScroll}
            onChange={(e) => {
              setBrokenItem(e.target.value);
              if (error) setError('');
            }}
            placeholder={
              lang === 'ar'
                ? 'مثال: التأخير الصباحي، التوتر، الصفقات الضائعة...'
                : 'e.g., Morning rush, stress, missed deals...'
            }
            className="w-full min-h-[48px] text-[16px] px-4 py-3 rounded-lg bg-[#081322] border border-[#D6B86C]/30 text-[#F7F3EA] placeholder:text-[#D6CFC2]/50 focus:outline-none focus:border-[#E5CA84]"
          />
        </div>

        <div>
          <label htmlFor="plate-name" className="block text-sm font-semibold text-[#F7F3EA] mb-2">
            {lang === 'ar' ? 'الاسم ' : 'Name '}
            <span className="text-[#D6CFC2] font-normal">
              {lang === 'ar' ? '(اختياري)' : '(optional)'}
            </span>
          </label>
          <input
            id="plate-name"
            type="text"
            maxLength={300}
            value={name}
            onFocus={handleFieldFocusScroll}
            onChange={(e) => setName(e.target.value)}
            placeholder={lang === 'ar' ? 'اسمك (اختياري)' : 'Your name (optional)'}
            className="w-full min-h-[48px] text-[16px] px-4 py-3 rounded-lg bg-[#081322] border border-[#D6B86C]/30 text-[#F7F3EA] placeholder:text-[#D6CFC2]/50 focus:outline-none focus:border-[#E5CA84]"
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-amber-300 font-medium">
          {error}
        </p>
      )}

      <div className={stickySubmitClass}>
        <button
          type="submit"
          disabled={remainingSec > 0}
          onPointerDown={triggerGoldRipple}
          className="axp-pressable w-full min-h-[52px] px-6 py-3.5 rounded-lg axp-gold-gradient text-[#081322] font-bold text-base flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <span>
            {remainingSec > 0
              ? lang === 'ar'
                ? `يمكنك الإرسال بعد ${remainingSec} ثانية`
                : `You can submit again in ${remainingSec}s`
              : lang === 'ar'
                ? 'اكسر الصحن الآن 💥'
                : 'Break the Plate Now 💥'}
          </span>
        </button>
      </div>
    </form>
  );
}

/* ==========================================================================
   TAB 5: MESSAGE TO FOUNDER / MANAGEMENT
   ========================================================================== */
function MgmtMessageForm({
  mgmtName,
  mgmtRole,
  stickySubmitClass,
  onSyncPreview,
}: {
  mgmtName: string;
  mgmtRole: string;
  stickySubmitClass: string;
  onSyncPreview: (name: string, message: string) => void;
}) {
  const { lang } = useLanguage();
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [hp, setHp] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ queued: boolean } | null>(null);
  const { remainingSec, markSubmitted } = useCooldown('mgmt');

  useEffect(() => {
    onSyncPreview(name, message);
  }, [name, message, onSyncPreview]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (remainingSec > 0) {
      setError(
        lang === 'ar'
          ? `يرجى الانتظار ${remainingSec} ثانية قبل إرسال رسالة أخرى.`
          : `Please wait ${remainingSec} seconds before sending another message.`
      );
      return;
    }
    if (!message.trim()) {
      setError(
        lang === 'ar'
          ? 'يرجى كتابة رسالتك قبل الإرسال.'
          : 'Please write your message before sending.'
      );
      return;
    }
    setError('');
    setSubmitting(true);
    const res = await submitGuestEntry({
      sheet: 'Mgmt_Messages',
      name: name.trim(),
      message: message.trim(),
      hp,
    });
    setSubmitting(false);
    markSubmitted();
    triggerSuccessHaptic();
    setResult({ queued: res.queued });
  }

  function handleReset() {
    setMessage('');
    setError('');
    setResult(null);
  }

  if (result) {
    return (
      <div className="axp-card rounded-t-2xl rounded-b-xl md:rounded-2xl p-6 sm:p-10 text-center overflow-hidden">
        <div className="relative mx-auto w-44 h-40 flex items-center justify-center">
          <svg
            viewBox="0 0 120 110"
            className="w-36 h-32 overflow-visible anim-env-float"
            aria-hidden="true"
          >
            <rect
              x="12"
              y="34"
              width="96"
              height="62"
              rx="8"
              fill="#0D1C32"
              stroke="#D6B86C"
              strokeWidth="2.5"
            />
            <path d="M14 94 L50 62 M106 94 L70 62" stroke="rgba(214,184,108,0.45)" strokeWidth="1.8" />
            <path
              d="M14 36 L60 68 L106 36 Z"
              fill="#112440"
              stroke="#E5CA84"
              strokeWidth="2"
              strokeLinejoin="round"
              className="anim-env-flap"
            />
            <g className="anim-wax-stamp">
              <circle cx="60" cy="64" r="12" fill="#D6B86C" stroke="#F7F3EA" strokeWidth="1.5" />
              <text x="60" y="67.5" textAnchor="middle" fill="#081322" fontSize="8" fontWeight="800">
                AXP
              </text>
            </g>
          </svg>
        </div>

        <h3 className="mt-2 font-display text-xl sm:text-2xl font-bold text-[#E5CA84]">
          {lang === 'ar'
            ? `تم إرسال رسالتك إلى ${mgmtName} بنجاح`
            : `Your Note to ${mgmtName} Was Sent`}
        </h3>
        {result.queued ? (
          <p className="mt-3 text-sm text-[#E5CA84]/90 font-medium">
            {lang === 'ar'
              ? 'تم حفظ مشاركتك وسيتم إرسالها تلقائياً عند توفر الاتصال.'
              : 'Your entry is saved and will sync automatically when connection returns.'}
          </p>
        ) : (
          <p className="mt-2.5 text-sm sm:text-base text-[#D6CFC2] max-w-md mx-auto">
            {lang === 'ar'
              ? 'شكراً لمشاركتك كلماتك الصادقة بمناسبة العام الجديد.'
              : 'Thank you for sharing your sincere words for the New Year.'}
          </p>
        )}

        <button
          type="button"
          onPointerDown={triggerGoldRipple}
          onClick={handleReset}
          className="axp-pressable mt-7 min-h-[48px] px-6 py-3 rounded-lg border border-[#D6B86C]/45 text-[#E5CA84] hover:bg-[#D6B86C]/10 inline-flex items-center gap-2 text-sm font-semibold"
        >
          <RotateCcw className="w-4 h-4" />
          <span>{lang === 'ar' ? 'إرسال مشاركة أخرى' : 'Send Another Note'}</span>
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="axp-card rounded-t-2xl rounded-b-xl md:rounded-2xl p-5 sm:p-8 space-y-5 relative text-start"
    >
      <span aria-hidden="true" className="block w-10 h-1 rounded-full bg-[#D6B86C]/40 mx-auto md:hidden" />
      <HoneypotField value={hp} onChange={setHp} />

      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F7F3EA]">
          {lang === 'ar' ? `رسالة إلى ${mgmtName}` : `A Note to ${mgmtName}`}
        </h2>
        <p className="mt-1 text-sm font-medium text-[#E5CA84]">{mgmtRole}</p>
        <p className="mt-2 text-sm sm:text-base text-[#D6CFC2] leading-relaxed">
          {lang === 'ar'
            ? 'كلمة تقدير، فكرة، أو رسالة خاصة بمناسبة العام الجديد.'
            : 'A word of appreciation, an idea, or a personal New Year message.'}
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label htmlFor="mgmt-name" className="block text-sm font-semibold text-[#F7F3EA] mb-2">
            {lang === 'ar' ? 'الاسم ' : 'Name '}
            <span className="text-[#D6CFC2] font-normal">
              {lang === 'ar' ? '(اختياري)' : '(optional)'}
            </span>
          </label>
          <input
            id="mgmt-name"
            type="text"
            maxLength={300}
            value={name}
            onFocus={handleFieldFocusScroll}
            onChange={(e) => setName(e.target.value)}
            placeholder={lang === 'ar' ? 'اسمك (اختياري)' : 'Your name (optional)'}
            className="w-full min-h-[48px] text-[16px] px-4 py-3 rounded-lg bg-[#081322] border border-[#D6B86C]/30 text-[#F7F3EA] placeholder:text-[#D6CFC2]/50 focus:outline-none focus:border-[#E5CA84]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="mgmt-message" className="text-sm font-semibold text-[#F7F3EA]">
              {lang === 'ar' ? 'رسالتك ' : 'Your message '}
              <span className="text-[#E5CA84]">*</span>
            </label>
            <span className="text-xs text-[#D6CFC2] tabular-nums">{message.length}/300</span>
          </div>
          <textarea
            id="mgmt-message"
            rows={5}
            maxLength={300}
            value={message}
            onFocus={handleFieldFocusScroll}
            onKeyDown={handleTextareaCtrlEnter}
            onChange={(e) => {
              setMessage(e.target.value);
              if (error) setError('');
            }}
            placeholder={
              lang === 'ar'
                ? 'اكتب رسالة تقدير، فكرة، أو أمنية للعام الجديد...'
                : 'Write a word of appreciation, an idea, or a New Year wish...'
            }
            className="w-full text-[16px] p-4 rounded-lg bg-[#081322] border border-[#D6B86C]/30 text-[#F7F3EA] placeholder:text-[#D6CFC2]/50 leading-relaxed focus:outline-none focus:border-[#E5CA84] resize-y"
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-amber-300 font-medium">
          {error}
        </p>
      )}

      <div className={stickySubmitClass}>
        <button
          type="submit"
          disabled={submitting || remainingSec > 0}
          onPointerDown={triggerGoldRipple}
          className="axp-pressable w-full min-h-[52px] px-6 py-3.5 rounded-lg axp-gold-gradient text-[#081322] font-bold text-base flex items-center justify-center gap-2.5 disabled:opacity-60"
        >
          {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          <span>
            {remainingSec > 0
              ? lang === 'ar'
                ? `يمكنك الإرسال بعد ${remainingSec} ثانية`
                : `You can submit again in ${remainingSec}s`
              : lang === 'ar'
                ? `أرسل إلى ${mgmtName}`
                : `Send to ${mgmtName}`}
          </span>
        </button>
      </div>
    </form>
  );
}
