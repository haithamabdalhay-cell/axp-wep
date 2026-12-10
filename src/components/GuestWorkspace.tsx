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
  ArrowRight,
  Flame,
  Hourglass,
  Loader2,
  Mail,
  Mic2,
  Music2,
  RotateCcw,
  Send,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useInputMode } from '../lib/inputMode';
import {
  handleDesktopMagneticMove,
  handleTextareaCtrlEnter,
  resetDesktopMagnetic,
  runViewTransition,
  triggerGoldRipple,
  triggerSuccessHaptic,
} from '../lib/motionUtils';
import { submitGuestEntry } from '../services/eventSync';
import { GuestTabId, HOT_SEAT_TARGETS } from '../types/event';
import { GroupMedallionLogo } from './BrandLogos';

interface GuestWorkspaceProps {
  groupLogoUrl: string;
  mgmtLabel: string;
  mgmtRoleAr: string;
  activeTab: GuestTabId;
  onChangeTab: (tab: GuestTabId) => void;
  onBackToHero: () => void;
}

const TAB_ORDER: GuestTabId[] = ['capsule', 'hotseat', 'dj', 'plates', 'mgmt'];
const COOLDOWN_MS = 20_000;

interface LivePreviewState {
  capsuleName: string;
  capsuleMessage: string;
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
  mgmtLabel,
  mgmtRoleAr,
  activeTab,
  onChangeTab,
  onBackToHero,
}: GuestWorkspaceProps) {
  const inputMode = useInputMode();
  const { keyboardOpen, keyboardInset } = useVisualViewportKeyboard();
  const [slideDir, setSlideDir] = useState<'fade' | 'next' | 'prev'>('fade');
  const touchStartRef = useRef<{ x: number; y: number; ignored: boolean } | null>(null);

  const [preview, setPreview] = useState<LivePreviewState>({
    capsuleName: '',
    capsuleMessage: '',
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
    icon: typeof Hourglass;
  }> = [
    {
      id: 'capsule',
      shortLabel: 'كبسولة 2027',
      fullTitle: 'كبسولة الزمن لـ 2027',
      subtitle: 'تُفتح في ديسمبر 2027',
      icon: Hourglass,
    },
    {
      id: 'hotseat',
      shortLabel: 'أسئلة سكالا',
      fullTitle: 'صندوق الأسئلة السري',
      subtitle: 'أسئلة ومواقف للمسرح',
      icon: Flame,
    },
    {
      id: 'dj',
      shortLabel: 'DJ وكاريوكي',
      fullTitle: 'رادار الأغاني والكاريوكي',
      subtitle: 'إهداءات وفقرة المواهب',
      icon: Music2,
    },
    {
      id: 'plates',
      shortLabel: 'كسر الصحون',
      fullTitle: 'تذكرة تحطيم الصحون',
      subtitle: 'قبل الختام 10:30 PM',
      icon: Sparkles,
    },
    {
      id: 'mgmt',
      shortLabel: 'إلى المؤسس',
      fullTitle: `رسالة إلى ${mgmtLabel}`,
      subtitle: mgmtRoleAr,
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

    // 60px horizontal threshold & clearly horizontal gesture
    if (Math.abs(dx) < 60 || Math.abs(dx) <= Math.abs(dy) * 1.25) return;

    const idx = TAB_ORDER.indexOf(activeTab);
    // In RTL: next tab lives to the left, so dragging right (dx > 0) moves to next tab
    if (dx > 0 && idx < TAB_ORDER.length - 1) {
      switchTab(TAB_ORDER[idx + 1]);
    } else if (dx < 0 && idx > 0) {
      switchTab(TAB_ORDER[idx - 1]);
    }
  }

  const tabAnimClass =
    slideDir === 'next'
      ? 'animate-tab-next-rtl'
      : slideDir === 'prev'
        ? 'animate-tab-prev-rtl'
        : 'animate-tab-in';

  const stickySubmitOffsetClass = keyboardOpen
    ? 'sticky bottom-2 z-20'
    : 'sticky bottom-[76px] md:static z-20';

  const syncCapsule = useCallback(
    (name: string, message: string) =>
      setPreview((p) =>
        p.capsuleName === name && p.capsuleMessage === message
          ? p
          : { ...p, capsuleName: name, capsuleMessage: message }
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
      {/* Compact Glass Sticky Header */}
      <header className="sticky top-0 z-30 h-14 axp-header-glass">
        <div className="max-w-[1200px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <button
            type="button"
            onPointerDown={triggerGoldRipple}
            onClick={() => runViewTransition(onBackToHero)}
            className="axp-pressable min-h-[44px] px-2 inline-flex items-center gap-2 text-sm font-semibold text-[#FFF3C4] hover:text-white whitespace-nowrap shrink-0 rounded-lg"
          >
            <ArrowRight className="w-4 h-4" />
            <span>الرئيسية</span>
          </button>

          <span className="font-display text-sm sm:text-base font-bold text-white truncate">
            {currentTabMeta.fullTitle}
          </span>

          <div className="shrink-0">
            <GroupMedallionLogo logoUrl={groupLogoUrl} size="compact" />
          </div>
        </div>
      </header>

      {/* Responsive Desktop Canvas (Right Sidebar in RTL + Center Form + Left Live Preview Panel) */}
      <div
        className="max-w-[1200px] mx-auto px-3 sm:px-6 lg:px-8 pt-4 md:pt-8 md:grid md:grid-cols-[235px_minmax(0,1fr)] lg:grid-cols-[245px_minmax(0,1fr)_330px] gap-6 items-start"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Desktop Right Sidebar Navigation (hidden on mobile; replaces bottom dock on desktop) */}
        <aside className="hidden md:block sticky top-20 axp-card rounded-2xl p-3 space-y-1.5">
          <p className="px-3 pt-1 pb-2 text-xs font-semibold text-[#FFF3C4]/80 border-b border-[#D4AF37]/20">
            فقرات الحفل
          </p>
          <nav aria-label="أقسام الحفل" className="space-y-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onPointerDown={triggerGoldRipple}
                  onClick={() => switchTab(tab.id)}
                  className={`axp-pressable w-full min-h-[50px] px-3 py-2.5 rounded-xl flex items-center gap-3 text-right transition-colors ${
                    isActive
                      ? 'axp-gold-gradient text-[#0A1628] shadow-md'
                      : 'text-[#D4D0C5] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate">{tab.shortLabel}</p>
                    <p
                      className={`text-[11px] truncate ${
                        isActive ? 'text-[#0A1628]/80 font-medium' : 'text-[#D4D0C5]/70'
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
            <p className="px-3 pt-2 border-t border-[#D4AF37]/20 text-[11px] text-[#D4D0C5]/75 leading-relaxed">
              تلميح: اضغط{' '}
              <kbd dir="ltr" className="px-1.5 py-0.5 rounded bg-[#0A1628] border border-[#D4AF37]/30 font-mono text-[#FFF3C4]">
                Ctrl+Enter
              </kbd>{' '}
              للإرسال السريع.
            </p>
          )}
        </aside>

        {/* Center Active Form Viewport (Bottom-Sheet Look on Phone) */}
        <main className="min-w-0 w-full max-w-2xl mx-auto">
          <div key={activeTab} className={tabAnimClass}>
            {activeTab === 'capsule' && (
              <TimeCapsuleForm stickySubmitClass={stickySubmitOffsetClass} onSyncPreview={syncCapsule} />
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
                mgmtLabel={mgmtLabel}
                mgmtRoleAr={mgmtRoleAr}
                stickySubmitClass={stickySubmitOffsetClass}
                onSyncPreview={syncMgmt}
              />
            )}
          </div>
        </main>

        {/* Desktop Live Preview Panel (beside the form on lg+) */}
        <aside className="hidden lg:block sticky top-20">
          <DesktopLivePreviewPanel
            activeTab={activeTab}
            preview={preview}
            mgmtLabel={mgmtLabel}
            mgmtRoleAr={mgmtRoleAr}
          />
        </aside>
      </div>

      {/* Mobile Floating Glass Bottom Dock (Hidden when virtual keyboard is open or on md+) */}
      {!keyboardOpen && (
        <nav
          aria-label="التنقل السريع"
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
                  className={`axp-pressable h-full min-h-[48px] flex flex-col items-center justify-center gap-1 px-0.5 rounded-xl ${
                    isActive ? 'text-[#FFF3C4]' : 'text-[#D4D0C5]/80'
                  }`}
                >
                  <span
                    className={`p-1 rounded-lg transition-colors ${
                      isActive ? 'bg-[#D4AF37]/20 text-[#FFF3C4]' : ''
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
  mgmtLabel,
  mgmtRoleAr,
}: {
  activeTab: GuestTabId;
  preview: LivePreviewState;
  mgmtLabel: string;
  mgmtRoleAr: string;
}) {
  return (
    <div className="axp-card rounded-2xl p-6 space-y-4">
      <p className="text-xs font-semibold text-[#FFF3C4]/85 border-b border-[#D4AF37]/20 pb-2.5">
        معاينة مباشرة
      </p>

      {activeTab === 'plates' && (
        <div className="text-center space-y-3">
          <svg
            viewBox="0 0 240 240"
            className="w-60 h-60 mx-auto drop-shadow-[0_16px_30px_rgba(0,0,0,0.55)]"
            aria-label="معاينة الصحن الخزفي"
          >
            <defs>
              <radialGradient id="desktopPlatePorcelain" cx="44%" cy="36%" r="65%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="72%" stopColor="#F1F5F9" />
                <stop offset="100%" stopColor="#CBD5E1" />
              </radialGradient>
            </defs>
            <circle cx="120" cy="120" r="110" fill="url(#desktopPlatePorcelain)" stroke="#E6C25A" strokeWidth="4.5" />
            <circle cx="120" cy="120" r="90" fill="none" stroke="#D4AF37" strokeWidth="1.6" strokeDasharray="5 3" opacity="0.75" />
            <circle cx="120" cy="120" r="76" fill="none" stroke="rgba(10,22,40,0.12)" strokeWidth="1" />
            <foreignObject x="42" y="54" width="156" height="132">
              <div dir="rtl" className="w-full h-full flex items-center justify-center text-center px-2">
                <span className="font-display font-bold text-sm text-[#0A1628] leading-snug break-words line-clamp-5">
                  {preview.plateItem.trim() || 'سيظهر نصك هنا على صحن 2026...'}
                </span>
              </div>
            </foreignObject>
          </svg>
          <p className="text-xs text-[#D4D0C5]">
            باسم: <strong className="text-white">{preview.plateName.trim() || 'مشارك'}</strong>
          </p>
        </div>
      )}

      {activeTab === 'capsule' && (
        <div className="text-center space-y-4">
          <svg viewBox="0 0 180 140" className="w-48 h-36 mx-auto" aria-hidden="true">
            <defs>
              <linearGradient id="prevCapGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFF3C4" />
                <stop offset="55%" stopColor="#D4AF37" />
                <stop offset="100%" stopColor="#A67C1E" />
              </linearGradient>
            </defs>
            <ellipse cx="90" cy="70" rx="68" ry="44" fill="rgba(212,175,55,0.12)" className="svg-capsule-glow" />
            <g transform="rotate(-14 90 70)">
              <path d="M40 70 C40 48 56 34 78 34 H90 V106 H78 C56 106 40 92 40 70 Z" fill="url(#prevCapGold)" />
              <path d="M90 34 H102 C124 34 140 48 140 70 C140 92 124 106 102 106 H90 Z" fill="#0F213E" stroke="#FFF3C4" strokeWidth="2.5" />
              <rect x="83" y="30" width="14" height="80" rx="7" fill="url(#prevCapGold)" />
            </g>
          </svg>
          <div className="p-3.5 rounded-xl bg-[#0A1628]/90 border border-[#D4AF37]/25 text-right space-y-1.5">
            <p className="text-xs text-[#FFF3C4] font-semibold">
              صاحب الكبسولة: {preview.capsuleName.trim() || 'مشارك مجهول'}
            </p>
            <p className="text-xs text-[#D4D0C5] leading-relaxed line-clamp-3">
              {preview.capsuleMessage.trim()
                ? 'رسالتك جاهزة للإغلاق السري حتى ديسمبر 2027.'
                : 'لن يقرأ أحد محتوى رسالتك الليلة — يظهر اسمك فقط في العداد.'}
            </p>
          </div>
        </div>
      )}

      {activeTab === 'hotseat' && (
        <div className="space-y-3 text-right">
          <div className="p-4 rounded-xl bg-[#0A1628]/90 border border-[#D4AF37]/30 space-y-2.5">
            <div className="flex items-center justify-between text-xs text-[#FFF3C4]">
              <span className="font-bold">إلى: {preview.hotSeatTarget}</span>
              <span className="text-[#D4D0C5]">
                {preview.hotSeatAnon ? 'مجهول' : preview.hotSeatSender.trim() || 'مجهول'}
              </span>
            </div>
            <p className="text-sm text-white leading-relaxed min-h-[64px] break-words">
              {preview.hotSeatQuestion.trim() || 'ستظهر بطاقة سؤالك بهذا الشكل على شاشة الهوست سكالا...'}
            </p>
          </div>
        </div>
      )}

      {activeTab === 'dj' && (
        <div className="space-y-3 text-center">
          <div className="mx-auto w-24 h-16 flex items-end justify-center gap-1.5">
            {[0, 140, 260, 90, 210].map((d, idx) => (
              <span
                key={idx}
                className="w-2 rounded-full axp-gold-gradient svg-eq-bar"
                style={{ height: `${24 + (idx % 3) * 14}px`, animationDelay: `${d}ms` }}
              />
            ))}
          </div>
          <div className="p-4 rounded-xl bg-[#0A1628]/90 border border-[#D4AF37]/25 text-right space-y-1">
            <p className="text-xs font-semibold text-[#FFF3C4]">
              {preview.djType === 'DJ' ? 'طلب أغنية للـ DJ داليا' : 'تسجيل كاريوكي ومواهب'}
            </p>
            <p className="text-sm font-bold text-white truncate">
              {preview.djDetails.trim() || 'اسم الأغنية أو الموهبة...'}
            </p>
            <p className="text-xs text-[#D4D0C5]">{preview.djName.trim() || 'اسم المشارك'}</p>
          </div>
        </div>
      )}

      {activeTab === 'mgmt' && (
        <div className="p-4 rounded-xl bg-[#0A1628]/90 border border-[#D4AF37]/30 text-right space-y-2">
          <p className="text-xs font-semibold text-[#FFF3C4]">
            إلى: {mgmtLabel} · {mgmtRoleAr}
          </p>
          <p className="text-sm text-white leading-relaxed min-h-[72px] break-words">
            {preview.mgmtMessage.trim() || 'رسالتك الخاصة بمناسبة العام الجديد...'}
          </p>
          <p className="text-xs text-[#D4D0C5] pt-2 border-t border-[#D4AF37]/15">
            من: {preview.mgmtName.trim() || 'مشارك'}
          </p>
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   TAB 1: 2027 TIME CAPSULE
   ========================================================================== */
function TimeCapsuleForm({
  stickySubmitClass,
  onSyncPreview,
}: {
  stickySubmitClass: string;
  onSyncPreview: (name: string, message: string) => void;
}) {
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [hp, setHp] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ queued: boolean } | null>(null);
  const { remainingSec, markSubmitted } = useCooldown('capsule');

  useEffect(() => {
    onSyncPreview(name, message);
  }, [name, message, onSyncPreview]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (remainingSec > 0) {
      setError(`يرجى الانتظار ${remainingSec} ثانية قبل إرسال كبسولة جديدة.`);
      return;
    }
    if (!message.trim()) {
      setError('يرجى كتابة هدفك أو رسالتك لـ 2027 قبل إغلاق الكبسولة.');
      return;
    }
    setError('');
    setSubmitting(true);
    const res = await submitGuestEntry({
      sheet: 'Time_Capsule',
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
      <div className="axp-card rounded-t-[26px] rounded-b-2xl md:rounded-3xl p-6 sm:p-10 text-center relative overflow-hidden">
        <div className="relative mx-auto w-48 h-40 flex items-center justify-center">
          <svg viewBox="0 0 180 140" className="w-48 h-36 overflow-visible" aria-hidden="true">
            <defs>
              <linearGradient id="capGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFF3C4" />
                <stop offset="55%" stopColor="#D4AF37" />
                <stop offset="100%" stopColor="#B88E22" />
              </linearGradient>
            </defs>
            <g className="anim-cap-top">
              <path
                d="M52 68 V46 C52 25 69 10 90 10 C111 10 128 25 128 46 V68 Z"
                fill="#0F213E"
                stroke="url(#capGold)"
                strokeWidth="3.5"
              />
            </g>
            <g className="anim-cap-bottom">
              <path
                d="M52 72 V94 C52 115 69 130 90 130 C111 130 128 115 128 94 V72 Z"
                fill="#0F213E"
                stroke="url(#capGold)"
                strokeWidth="3.5"
              />
            </g>
            <g className="anim-cap-seal">
              <rect x="44" y="59" width="92" height="22" rx="11" fill="url(#capGold)" />
              <text
                x="90"
                y="74"
                textAnchor="middle"
                fill="#0A1628"
                fontSize="10.5"
                fontWeight="800"
                letterSpacing="1.8"
              >
                DEC 2027
              </text>
            </g>
            <g className="anim-sparkle" fill="#FFF3C4">
              <path d="M26 36 L29 44 L37 47 L29 50 L26 58 L23 50 L15 47 L23 44 Z" />
              <path d="M154 30 L156 36 L162 38 L156 40 L154 46 L152 40 L146 38 L152 36 Z" />
              <circle cx="34" cy="102" r="3" />
              <circle cx="148" cy="104" r="2.5" />
            </g>
          </svg>
        </div>

        <h3 className="mt-4 font-display text-xl sm:text-2xl font-bold text-[#FFF3C4]">
          تم إغلاق كبسولتك بأمان - موعد الفتح: ديسمبر 2027
        </h3>

        {result.queued ? (
          <p className="mt-3 text-sm text-[#FFF3C4]/90 font-medium">
            تم حفظ مشاركتك وسيتم إرسالها تلقائياً عند توفر الاتصال.
          </p>
        ) : (
          <p className="mt-3 text-sm sm:text-base text-[#D4D0C5] max-w-md mx-auto leading-relaxed">
            رسالتك محفوظة بسرّية تامة ولن تظهر على شاشة العرض — فقط اسمك ينضم إلى عدّاد 2027.
          </p>
        )}

        <button
          type="button"
          onPointerDown={triggerGoldRipple}
          onClick={handleReset}
          className="axp-pressable mt-7 min-h-[48px] px-6 py-3 rounded-xl border border-[#D4AF37]/45 text-[#FFF3C4] hover:bg-[#D4AF37]/10 inline-flex items-center gap-2 text-sm font-semibold"
        >
          <RotateCcw className="w-4 h-4" />
          <span>إرسال مشاركة أخرى</span>
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="axp-card rounded-t-[26px] rounded-b-2xl md:rounded-3xl p-5 sm:p-8 space-y-5 relative"
    >
      <span aria-hidden="true" className="block w-10 h-1 rounded-full bg-[#D4AF37]/40 mx-auto md:hidden" />
      <HoneypotField value={hp} onChange={setHp} />

      <div>
        <h2 className="font-display text-2xl font-bold text-white">كبسولة الزمن لـ 2027</h2>
        <p className="mt-2 text-sm sm:text-base text-[#D4D0C5] leading-relaxed">
          وثّق هدفك المهني أو رسالتك السرية لنفسك ولفريقك؛ تُحفظ مُغلقة حتى ديسمبر 2027.
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label htmlFor="capsule-name" className="block text-sm font-semibold text-white mb-2">
            الاسم <span className="text-[#D4D0C5] font-normal">(اختياري)</span>
          </label>
          <input
            id="capsule-name"
            type="text"
            maxLength={300}
            value={name}
            onFocus={handleFieldFocusScroll}
            onChange={(e) => setName(e.target.value)}
            placeholder="اسمك (اختياري)"
            className="w-full min-h-[48px] text-[16px] px-4 py-3 rounded-xl bg-[#0A1628]/90 border border-[#D4AF37]/30 text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FFF3C4]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="capsule-message" className="text-sm font-semibold text-white">
              رسالتك أو هدفك لعام 2027 <span className="text-[#FFF3C4]">*</span>
            </label>
            <span className="text-xs text-[#D4D0C5] tabular-nums">{message.length}/300</span>
          </div>
          <textarea
            id="capsule-message"
            rows={5}
            maxLength={300}
            value={message}
            onFocus={handleFieldFocusScroll}
            onKeyDown={handleTextareaCtrlEnter}
            onChange={(e) => {
              setMessage(e.target.value);
              if (error) setError('');
            }}
            placeholder="اكتب هدفك المهني، رقم مبيعات تحلم تحققه، أو رسالة لنفسك ولفريقك تُفتح في حفل نهاية 2027..."
            className="w-full text-[16px] p-4 rounded-xl bg-[#0A1628]/90 border border-[#D4AF37]/30 text-white placeholder:text-slate-400 leading-relaxed focus:outline-none focus:border-[#FFF3C4] resize-y"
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
          onMouseMove={handleDesktopMagneticMove}
          onMouseLeave={resetDesktopMagnetic}
          className="axp-pressable desktop-magnetic-btn w-full min-h-[52px] px-6 py-3.5 rounded-xl axp-gold-gradient text-[#0A1628] font-display font-bold text-base flex items-center justify-center gap-2.5 shadow-lg disabled:opacity-60"
        >
          {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : null}
          <span>
            {remainingSec > 0
              ? `يمكنك الإرسال بعد ${remainingSec} ثانية`
              : 'أغلق الكبسولة واحفظها لـ 2027'}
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
      setError(`يرجى الانتظار ${remainingSec} ثانية قبل إرسال سؤال آخر.`);
      return;
    }
    if (!question.trim()) {
      setError('يرجى كتابة سؤالك أو الموقف الطريف قبل الإرسال.');
      return;
    }
    setError('');
    setSubmitting(true);
    const res = await submitGuestEntry({
      sheet: 'Hot_Seat',
      target,
      question: question.trim(),
      sender: isAnonymous ? 'مجهول' : senderName.trim() || 'مجهول',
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
      <div className="axp-card rounded-t-[26px] rounded-b-2xl md:rounded-3xl p-6 sm:p-10 text-center overflow-hidden">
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
              fill="#0F213E"
              stroke="#D4AF37"
              strokeWidth="2.5"
            />
            <path d="M14 94 L50 62 M106 94 L70 62" stroke="rgba(212,175,55,0.45)" strokeWidth="1.8" />
            <path
              d="M14 36 L60 68 L106 36 Z"
              fill="#152C52"
              stroke="#FFF3C4"
              strokeWidth="2"
              strokeLinejoin="round"
              className="anim-env-flap"
            />
            <g className="anim-wax-stamp">
              <circle cx="60" cy="64" r="12" fill="#D4AF37" stroke="#FFF3C4" strokeWidth="2" />
              <text x="60" y="67.5" textAnchor="middle" fill="#0A1628" fontSize="8" fontWeight="800">
                AXP
              </text>
            </g>
          </svg>
        </div>

        <h3 className="mt-2 font-display text-xl sm:text-2xl font-bold text-[#FFF3C4]">
          تم إرسال سؤالك إلى سكالا بنجاح!
        </h3>
        {result.queued ? (
          <p className="mt-3 text-sm text-[#FFF3C4]/90 font-medium">
            تم حفظ مشاركتك وسيتم إرسالها تلقائياً عند توفر الاتصال.
          </p>
        ) : (
          <p className="mt-2.5 text-sm sm:text-base text-[#D4D0C5] max-w-md mx-auto">
            الموجّه إليه: <strong className="text-white">{target}</strong> ·{' '}
            <span>{isAnonymous ? 'مجهول' : senderName.trim() || 'مجهول'}</span>
          </p>
        )}

        <button
          type="button"
          onPointerDown={triggerGoldRipple}
          onClick={handleReset}
          className="axp-pressable mt-7 min-h-[48px] px-6 py-3 rounded-xl border border-[#D4AF37]/45 text-[#FFF3C4] hover:bg-[#D4AF37]/10 inline-flex items-center gap-2 text-sm font-semibold"
        >
          <RotateCcw className="w-4 h-4" />
          <span>إرسال مشاركة أخرى</span>
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="axp-card rounded-t-[26px] rounded-b-2xl md:rounded-3xl p-5 sm:p-8 space-y-5 relative"
    >
      <span aria-hidden="true" className="block w-10 h-1 rounded-full bg-[#D4AF37]/40 mx-auto md:hidden" />
      <HoneypotField value={hp} onChange={setHp} />

      <div>
        <h2 className="font-display text-2xl font-bold text-white">صندوق الأسئلة السري</h2>
        <p className="mt-2 text-sm sm:text-base text-[#D4D0C5] leading-relaxed">
          أسئلة طريفة أو مواقف محرجة تستخدمها الهوست (سكالا) مباشرة على المسرح!
        </p>
      </div>

      <div>
        <label className="block text-sm font-semibold text-white mb-3">
          اختر الموجّه إليه السؤال
        </label>
        <div className="grid grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-3 gap-2.5">
          {HOT_SEAT_TARGETS.map((item) => {
            const active = target === item;
            return (
              <button
                key={item}
                type="button"
                onPointerDown={triggerGoldRipple}
                onClick={() => setTarget(item)}
                className={`axp-pressable w-full min-h-[48px] px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border text-center truncate ${
                  active
                    ? 'axp-gold-gradient text-[#0A1628] border-[#FFF3C4]'
                    : 'bg-[#0A1628]/85 text-[#D4D0C5] border-[#D4AF37]/25 hover:border-[#D4AF37]/60 hover:text-white'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label htmlFor="hotseat-question" className="text-sm font-semibold text-white">
            السؤال أو الموقف <span className="text-[#FFF3C4]">*</span>
          </label>
          <span className="text-xs text-[#D4D0C5] tabular-nums">{question.length}/300</span>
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
          placeholder="اكتب سؤالك الطريف أو الموقف..."
          className="w-full text-[16px] p-4 rounded-xl bg-[#0A1628]/90 border border-[#D4AF37]/30 text-white placeholder:text-slate-400 leading-relaxed focus:outline-none focus:border-[#FFF3C4] resize-y"
        />
      </div>

      <div className="space-y-3">
        <label className="flex items-center gap-3 cursor-pointer min-h-[48px] w-full px-3.5 rounded-xl bg-[#0A1628]/60 border border-[#D4AF37]/20 select-none">
          <input
            type="checkbox"
            checked={isAnonymous}
            onChange={(e) => setIsAnonymous(e.target.checked)}
            className="w-5 h-5 accent-[#D4AF37] rounded cursor-pointer"
          />
          <span className="text-sm sm:text-base font-medium text-white">
            إرسال كمجهول (بدون اسم)
          </span>
        </label>

        {!isAnonymous && (
          <div>
            <label htmlFor="hotseat-sender" className="block text-sm font-semibold text-white mb-2">
              اسمك <span className="text-[#D4D0C5] font-normal">(اختياري)</span>
            </label>
            <div className="relative">
              <UserCheck className="w-4 h-4 text-[#D4AF37] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="hotseat-sender"
                type="text"
                maxLength={300}
                value={senderName}
                onFocus={handleFieldFocusScroll}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="اكتب اسمك ليُذكر على المسرح..."
                className="w-full min-h-[48px] text-[16px] pr-11 pl-4 py-3 rounded-xl bg-[#0A1628]/90 border border-[#D4AF37]/30 text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FFF3C4]"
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
          onMouseMove={handleDesktopMagneticMove}
          onMouseLeave={resetDesktopMagnetic}
          className="axp-pressable desktop-magnetic-btn w-full min-h-[52px] px-6 py-3.5 rounded-xl axp-gold-gradient text-[#0A1628] font-display font-bold text-base flex items-center justify-center gap-2.5 shadow-lg disabled:opacity-60"
        >
          {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          <span>
            {remainingSec > 0 ? `يمكنك الإرسال بعد ${remainingSec} ثانية` : 'أرسل إلى سكالا'}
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
      setError(`يرجى الانتظار ${remainingSec} ثانية قبل إرسال طلب جديد.`);
      return;
    }
    if (!name.trim()) {
      setError('يرجى إدخال اسمك.');
      return;
    }
    if (!details.trim()) {
      setError('يرجى كتابة اسم الأغنية والفنان أو تفاصيل موهبتك.');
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

  const barClass = submitting ? 'svg-eq-bar-fast' : 'svg-eq-bar';

  if (result) {
    return (
      <div className="axp-card rounded-t-[26px] rounded-b-2xl md:rounded-3xl p-6 sm:p-10 text-center">
        <div className="mx-auto w-24 h-20 flex items-end justify-center gap-2">
          {[0, 120, 240, 80, 180].map((delay, i) => (
            <span
              key={i}
              className="w-2.5 rounded-full axp-gold-gradient svg-eq-bar-fast"
              style={{
                height: `${34 + (i % 3) * 16}px`,
                animationDelay: `${delay}ms`,
              }}
            />
          ))}
        </div>
        <h3 className="mt-5 font-display text-xl sm:text-2xl font-bold text-[#FFF3C4]">
          تم الإرسال إلى رادار داليا بنجاح!
        </h3>
        {result.queued ? (
          <p className="mt-3 text-sm text-[#FFF3C4]/90 font-medium">
            تم حفظ مشاركتك وسيتم إرسالها تلقائياً عند توفر الاتصال.
          </p>
        ) : (
          <p className="mt-2.5 text-sm sm:text-base text-[#D4D0C5] max-w-md mx-auto">
            {requestType === 'DJ'
              ? 'وصل طلب الأغنية إلى قائمة داليا — استعد للأجواء!'
              : 'تم تسجيل اسمك في قائمة الكاريوكي والمواهب الخفية!'}
          </p>
        )}

        <button
          type="button"
          onPointerDown={triggerGoldRipple}
          onClick={handleReset}
          className="axp-pressable mt-7 min-h-[48px] px-6 py-3 rounded-xl border border-[#D4AF37]/45 text-[#FFF3C4] hover:bg-[#D4AF37]/10 inline-flex items-center gap-2 text-sm font-semibold"
        >
          <RotateCcw className="w-4 h-4" />
          <span>إرسال مشاركة أخرى</span>
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="axp-card rounded-t-[26px] rounded-b-2xl md:rounded-3xl p-5 sm:p-8 space-y-5 relative"
    >
      <span aria-hidden="true" className="block w-10 h-1 rounded-full bg-[#D4AF37]/40 mx-auto md:hidden" />
      <HoneypotField value={hp} onChange={setHp} />

      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">رادار الأغاني والكاريوكي</h2>
          <p className="mt-2 text-sm sm:text-base text-[#D4D0C5] leading-relaxed">
            اطلب أغنيتك من داليا (DJ) أو سجّل اسمك لتحدي الكاريوكي والمواهب الخفية!
          </p>
        </div>

        <svg viewBox="0 0 46 38" className="w-12 h-10 shrink-0" aria-hidden="true">
          <rect x="2" y="14" width="5" height="22" rx="2.5" fill="#D4AF37" className={barClass} style={{ animationDelay: '0ms' }} />
          <rect x="11" y="6" width="5" height="30" rx="2.5" fill="#FFF3C4" className={barClass} style={{ animationDelay: '140ms' }} />
          <rect x="20" y="10" width="5" height="26" rx="2.5" fill="#D4AF37" className={barClass} style={{ animationDelay: '260ms' }} />
          <rect x="29" y="4" width="5" height="32" rx="2.5" fill="#FFF3C4" className={barClass} style={{ animationDelay: '90ms' }} />
          <rect x="38" y="16" width="5" height="20" rx="2.5" fill="#D4AF37" className={barClass} style={{ animationDelay: '210ms' }} />
        </svg>
      </div>

      <div>
        <span className="block text-sm font-semibold text-white mb-3">نوع الطلب</span>
        <div className="grid grid-cols-1 gap-2.5">
          <button
            type="button"
            onPointerDown={triggerGoldRipple}
            onClick={() => setRequestType('DJ')}
            className={`axp-pressable w-full min-h-[50px] px-4 py-3 rounded-xl border flex items-center justify-center gap-2 text-sm font-semibold ${
              requestType === 'DJ'
                ? 'axp-gold-gradient text-[#0A1628] border-[#FFF3C4]'
                : 'bg-[#0A1628]/85 text-[#D4D0C5] border-[#D4AF37]/25 hover:border-[#D4AF37]/60'
            }`}
          >
            <Music2 className="w-4 h-4 shrink-0" />
            <span>طلب أغنية للـ DJ (داليا)</span>
          </button>

          <button
            type="button"
            onPointerDown={triggerGoldRipple}
            onClick={() => setRequestType('Karaoke')}
            className={`axp-pressable w-full min-h-[50px] px-4 py-3 rounded-xl border flex items-center justify-center gap-2 text-sm font-semibold ${
              requestType === 'Karaoke'
                ? 'axp-gold-gradient text-[#0A1628] border-[#FFF3C4]'
                : 'bg-[#0A1628]/85 text-[#D4D0C5] border-[#D4AF37]/25 hover:border-[#D4AF37]/60'
            }`}
          >
            <Mic2 className="w-4 h-4 shrink-0" />
            <span>تسجيل في الكاريوكي / المواهب الخفية (Hidden Talent)</span>
          </button>
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <label htmlFor="dj-name" className="block text-sm font-semibold text-white mb-2">
            اسمك <span className="text-[#FFF3C4]">*</span>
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
            placeholder="اكتب اسمك..."
            className="w-full min-h-[48px] text-[16px] px-4 py-3 rounded-xl bg-[#0A1628]/90 border border-[#D4AF37]/30 text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FFF3C4]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="dj-details" className="text-sm font-semibold text-white">
              اسم الأغنية أو تفاصيل الموهبة <span className="text-[#FFF3C4]">*</span>
            </label>
            <span className="text-xs text-[#D4D0C5] tabular-nums">{details.length}/300</span>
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
            placeholder="اسم الأغنية والفنان، أو نوع موهبتك..."
            className="w-full min-h-[48px] text-[16px] px-4 py-3 rounded-xl bg-[#0A1628]/90 border border-[#D4AF37]/30 text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FFF3C4]"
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
          onMouseMove={handleDesktopMagneticMove}
          onMouseLeave={resetDesktopMagnetic}
          className="axp-pressable desktop-magnetic-btn w-full min-h-[52px] px-6 py-3.5 rounded-xl axp-gold-gradient text-[#0A1628] font-display font-bold text-base flex items-center justify-center gap-2.5 shadow-lg disabled:opacity-60"
        >
          {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          <span>
            {remainingSec > 0 ? `يمكنك الإرسال بعد ${remainingSec} ثانية` : 'أرسل للرادار'}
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
  { d: 'M0,0 L-22,-84 A88,88 0 0,1 18,-86 Z', tx: '-4px', ty: '-74px', rot: '-14deg', fill: '#FFFFFF' },
  { d: 'M0,0 L18,-86 A88,88 0 0,1 58,-66 Z', tx: '46px', ty: '-68px', rot: '26deg', fill: '#F1F5F9' },
  { d: 'M0,0 L58,-66 A88,88 0 0,1 84,-24 Z', tx: '72px', ty: '-38px', rot: '44deg', fill: '#FFFFFF' },
  { d: 'M0,0 L84,-24 A88,88 0 0,1 86,22 Z', tx: '82px', ty: '6px', rot: '32deg', fill: '#E2E8F0' },
  { d: 'M0,0 L86,22 A88,88 0 0,1 56,68 Z', tx: '64px', ty: '56px', rot: '50deg', fill: '#FFFFFF' },
  { d: 'M0,0 L56,68 A88,88 0 0,1 14,86 Z', tx: '32px', ty: '76px', rot: '24deg', fill: '#F8FAFC' },
  { d: 'M0,0 L14,86 A88,88 0 0,1 -30,82 Z', tx: '-16px', ty: '78px', rot: '-22deg', fill: '#FFFFFF' },
  { d: 'M0,0 L-30,82 A88,88 0 0,1 -68,54 Z', tx: '-56px', ty: '62px', rot: '-46deg', fill: '#F1F5F9' },
  { d: 'M0,0 L-68,54 A88,88 0 0,1 -86,12 Z', tx: '-78px', ty: '28px', rot: '-38deg', fill: '#FFFFFF' },
  { d: 'M0,0 L-86,12 A88,88 0 0,1 -82,-32 Z', tx: '-80px', ty: '-16px', rot: '-28deg', fill: '#E2E8F0' },
  { d: 'M0,0 L-82,-32 A88,88 0 0,1 -54,-68 Z', tx: '-64px', ty: '-52px', rot: '-42deg', fill: '#FFFFFF' },
  { d: 'M0,0 L-54,-68 A88,88 0 0,1 -22,-84 Z', tx: '-34px', ty: '-72px', rot: '-20deg', fill: '#F8FAFC' },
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
      setError(`يرجى الانتظار ${remainingSec} ثانية قبل كسر صحن آخر.`);
      return;
    }
    if (!brokenItem.trim()) {
      setError('اكتب العادة أو الشيء الذي تريد تركه وكسره من 2026.');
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
      <div className="axp-card rounded-t-[26px] rounded-b-2xl md:rounded-3xl p-6 sm:p-10 text-center overflow-hidden">
        <div className="relative mx-auto w-64 h-64 flex items-center justify-center select-none">
          <div className="absolute w-32 h-32 rounded-full border-2 border-[#FFF3C4] animate-shockwave pointer-events-none" />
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
                <path d={shard.d} fill={shard.fill} stroke="#D4AF37" strokeWidth="2.2" />
              </g>
            ))}

            <path
              d="M0,0 L-54,-68 M0,0 L58,-66 M0,0 L86,22 M0,0 L-68,54 M0,0 L14,86"
              stroke="#0A1628"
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
                fill="#FFF3C4"
                className="anim-gold-spark"
                style={{ '--sx': sp.sx, '--sy': sp.sy } as React.CSSProperties}
              />
            ))}
          </svg>
        </div>

        <h3 className="font-display text-xl sm:text-2xl font-bold text-[#FFF3C4]">
          تم تحطيم صحن 2026 بنجاح! 💥
        </h3>
        <p className="mt-3 inline-block px-4 py-2 rounded-xl bg-[#0A1628]/85 border border-[#D4AF37]/35 text-white text-sm sm:text-base line-through decoration-[#D4AF37] decoration-2">
          {smashedText}
        </p>

        {queued ? (
          <p className="mt-3 text-sm text-[#FFF3C4]/90 font-medium">
            تم حفظ مشاركتك وسيتم إرسالها تلقائياً عند توفر الاتصال.
          </p>
        ) : (
          <p className="mt-3 text-sm sm:text-base text-[#D4D0C5] max-w-md mx-auto">
            أُضيف صحنك إلى جدار الصحون المكسورة استعداداً لفقرة كسر الصحون الساعة 10:30 مساءً.
          </p>
        )}

        {phase === 'done' && (
          <button
            type="button"
            onPointerDown={triggerGoldRipple}
            onClick={handleReset}
            className="axp-pressable mt-7 min-h-[48px] px-6 py-3 rounded-xl border border-[#D4AF37]/45 text-[#FFF3C4] hover:bg-[#D4AF37]/10 inline-flex items-center gap-2 text-sm font-semibold"
          >
            <RotateCcw className="w-4 h-4" />
            <span>إرسال مشاركة أخرى</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="axp-card rounded-t-[26px] rounded-b-2xl md:rounded-3xl p-5 sm:p-8 space-y-5 relative"
    >
      <span aria-hidden="true" className="block w-10 h-1 rounded-full bg-[#D4AF37]/40 mx-auto md:hidden" />
      <HoneypotField value={hp} onChange={setHp} />

      <div>
        <h2 className="font-display text-2xl font-bold text-white">تذكرة تحطيم الصحون</h2>
        <p className="mt-2 text-sm sm:text-base text-[#D4D0C5] leading-relaxed">
          قبل فقرة كسر الصحون الختامية (10:30 PM)، اكتب العادة أو الشيء اللي بدك تتركه بـ 2026 وتكسره!
        </p>
      </div>

      {/* On narrow screens (< lg), show live ceramic plate SVG inline inside form */}
      <div className="flex justify-center py-1 lg:hidden">
        <svg viewBox="0 0 220 220" className="w-44 h-44 sm:w-48 sm:h-48 drop-shadow-[0_14px_28px_rgba(0,0,0,0.55)]">
          <defs>
            <radialGradient id="platePorcelain" cx="45%" cy="38%" r="65%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="72%" stopColor="#F1F5F9" />
              <stop offset="100%" stopColor="#CBD5E1" />
            </radialGradient>
          </defs>
          <circle cx="110" cy="110" r="102" fill="url(#platePorcelain)" stroke="#D4AF37" strokeWidth="4" />
          <circle cx="110" cy="110" r="84" fill="none" stroke="#D4AF37" strokeWidth="1.5" strokeDasharray="4 3" opacity="0.7" />
          <circle cx="110" cy="110" r="70" fill="none" stroke="rgba(10,22,40,0.12)" strokeWidth="1" />
          <foreignObject x="38" y="48" width="144" height="124">
            <div dir="rtl" className="w-full h-full flex items-center justify-center text-center px-2">
              <span className="font-display font-bold text-xs sm:text-sm text-[#0A1628] leading-snug break-words line-clamp-4">
                {brokenItem.trim() || 'اكتب هنا ليظهر مباشرة على الصحن...'}
              </span>
            </div>
          </foreignObject>
        </svg>
      </div>

      <div className="space-y-4">
        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="plate-item" className="text-sm font-semibold text-white">
              ماذا ستترك في 2026؟ <span className="text-[#FFF3C4]">*</span>
            </label>
            <span className="text-xs text-[#D4D0C5] tabular-nums">{brokenItem.length}/300</span>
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
            placeholder="مثال: التأخير الصباحي، التوتر، الصفقات الضائعة..."
            className="w-full min-h-[48px] text-[16px] px-4 py-3 rounded-xl bg-[#0A1628]/90 border border-[#D4AF37]/30 text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FFF3C4]"
          />
        </div>

        <div>
          <label htmlFor="plate-name" className="block text-sm font-semibold text-white mb-2">
            الاسم <span className="text-[#D4D0C5] font-normal">(اختياري)</span>
          </label>
          <input
            id="plate-name"
            type="text"
            maxLength={300}
            value={name}
            onFocus={handleFieldFocusScroll}
            onChange={(e) => setName(e.target.value)}
            placeholder="اسمك (اختياري)"
            className="w-full min-h-[48px] text-[16px] px-4 py-3 rounded-xl bg-[#0A1628]/90 border border-[#D4AF37]/30 text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FFF3C4]"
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
          onMouseMove={handleDesktopMagneticMove}
          onMouseLeave={resetDesktopMagnetic}
          className="axp-pressable desktop-magnetic-btn w-full min-h-[52px] px-6 py-3.5 rounded-xl axp-gold-gradient text-[#0A1628] font-display font-bold text-base flex items-center justify-center gap-2 shadow-lg disabled:opacity-60"
        >
          <span>
            {remainingSec > 0 ? `يمكنك الإرسال بعد ${remainingSec} ثانية` : 'اكسر الصحن الآن 💥'}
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
  mgmtLabel,
  mgmtRoleAr,
  stickySubmitClass,
  onSyncPreview,
}: {
  mgmtLabel: string;
  mgmtRoleAr: string;
  stickySubmitClass: string;
  onSyncPreview: (name: string, message: string) => void;
}) {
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
      setError(`يرجى الانتظار ${remainingSec} ثانية قبل إرسال رسالة أخرى.`);
      return;
    }
    if (!message.trim()) {
      setError('يرجى كتابة رسالتك قبل الإرسال.');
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
      <div className="axp-card rounded-t-[26px] rounded-b-2xl md:rounded-3xl p-6 sm:p-10 text-center overflow-hidden">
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
              fill="#0F213E"
              stroke="#D4AF37"
              strokeWidth="2.5"
            />
            <path d="M14 94 L50 62 M106 94 L70 62" stroke="rgba(212,175,55,0.45)" strokeWidth="1.8" />
            <path
              d="M14 36 L60 68 L106 36 Z"
              fill="#152C52"
              stroke="#FFF3C4"
              strokeWidth="2"
              strokeLinejoin="round"
              className="anim-env-flap"
            />
            <g className="anim-wax-stamp">
              <circle cx="60" cy="64" r="12" fill="#D4AF37" stroke="#FFF3C4" strokeWidth="2" />
              <text x="60" y="67.5" textAnchor="middle" fill="#0A1628" fontSize="8" fontWeight="800">
                AXP
              </text>
            </g>
          </svg>
        </div>

        <h3 className="mt-2 font-display text-xl sm:text-2xl font-bold text-[#FFF3C4]">
          تم إرسال رسالتك إلى {mgmtLabel} بنجاح
        </h3>
        {result.queued ? (
          <p className="mt-3 text-sm text-[#FFF3C4]/90 font-medium">
            تم حفظ مشاركتك وسيتم إرسالها تلقائياً عند توفر الاتصال.
          </p>
        ) : (
          <p className="mt-2.5 text-sm sm:text-base text-[#D4D0C5] max-w-md mx-auto">
            شكراً لمشاركتك كلماتك الصادقة بمناسبة العام الجديد.
          </p>
        )}

        <button
          type="button"
          onPointerDown={triggerGoldRipple}
          onClick={handleReset}
          className="axp-pressable mt-7 min-h-[48px] px-6 py-3 rounded-xl border border-[#D4AF37]/45 text-[#FFF3C4] hover:bg-[#D4AF37]/10 inline-flex items-center gap-2 text-sm font-semibold"
        >
          <RotateCcw className="w-4 h-4" />
          <span>إرسال مشاركة أخرى</span>
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="axp-card rounded-t-[26px] rounded-b-2xl md:rounded-3xl p-5 sm:p-8 space-y-5 relative"
    >
      <span aria-hidden="true" className="block w-10 h-1 rounded-full bg-[#D4AF37]/40 mx-auto md:hidden" />
      <HoneypotField value={hp} onChange={setHp} />

      <div>
        <h2 className="font-display text-2xl font-bold text-white">رسالة إلى {mgmtLabel}</h2>
        <p className="mt-1 text-sm font-medium text-[#FFF3C4]">{mgmtRoleAr}</p>
        <p className="mt-2 text-sm sm:text-base text-[#D4D0C5] leading-relaxed">
          كلمة تقدير، فكرة، أو رسالة خاصة بمناسبة العام الجديد.
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label htmlFor="mgmt-name" className="block text-sm font-semibold text-white mb-2">
            الاسم <span className="text-[#D4D0C5] font-normal">(اختياري)</span>
          </label>
          <input
            id="mgmt-name"
            type="text"
            maxLength={300}
            value={name}
            onFocus={handleFieldFocusScroll}
            onChange={(e) => setName(e.target.value)}
            placeholder="اسمك (اختياري)"
            className="w-full min-h-[48px] text-[16px] px-4 py-3 rounded-xl bg-[#0A1628]/90 border border-[#D4AF37]/30 text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FFF3C4]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="mgmt-message" className="text-sm font-semibold text-white">
              رسالتك <span className="text-[#FFF3C4]">*</span>
            </label>
            <span className="text-xs text-[#D4D0C5] tabular-nums">{message.length}/300</span>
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
            placeholder="اكتب رسالة تقدير، فكرة، أو أمنية للعام الجديد..."
            className="w-full text-[16px] p-4 rounded-xl bg-[#0A1628]/90 border border-[#D4AF37]/30 text-white placeholder:text-slate-400 leading-relaxed focus:outline-none focus:border-[#FFF3C4] resize-y"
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
          onMouseMove={handleDesktopMagneticMove}
          onMouseLeave={resetDesktopMagnetic}
          className="axp-pressable desktop-magnetic-btn w-full min-h-[52px] px-6 py-3.5 rounded-xl axp-gold-gradient text-[#0A1628] font-display font-bold text-base flex items-center justify-center gap-2.5 shadow-lg disabled:opacity-60"
        >
          {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          <span>
            {remainingSec > 0
              ? `يمكنك الإرسال بعد ${remainingSec} ثانية`
              : `أرسل إلى ${mgmtLabel}`}
          </span>
        </button>
      </div>
    </form>
  );
}
