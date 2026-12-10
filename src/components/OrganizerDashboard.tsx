import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Check,
  CheckCircle2,
  ClipboardCopy,
  ExternalLink,
  Flame,
  HelpCircle,
  Lock,
  Maximize2,
  Minimize2,
  Music2,
  QrCode,
  RefreshCw,
  Settings,
  Sparkles,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import { GOOGLE_APPS_SCRIPT_CODE } from '../lib/appsScriptTemplate';
import { LanguageToggle, useLanguage } from '../lib/i18n';
import { triggerGoldRipple } from '../lib/motionUtils';
import {
  clearDemoStore,
  fetchDashboardData,
  getSavedAppsScriptUrl,
  saveAppsScriptUrl,
  testAppsScriptConnection,
  updateEntryStatus,
} from '../services/eventSync';
import {
  BigScreenSubMode,
  DjKaraokeEntry,
  DjStatus,
  EventDashboardData,
  getHotSeatTargetLabel,
  GOOGLE_SHEET_EDIT_URL,
  HotSeatEntry,
  HotSeatStatus,
  MgmtMessageEntry,
  OrganizerMode,
  PartnerLogoConfig,
  PlateSmashingEntry,
  ThanksConfig,
  VenueLogoConfig,
} from '../types/event';
import { CroppedPartnerLogo, GroupMedallionLogo } from './BrandLogos';

interface OrganizerDashboardProps {
  organizerKey: string;
  groupLogoUrl: string;
  partners: PartnerLogoConfig[];
  venue: VenueLogoConfig;
  thanks: ThanksConfig;
  mgmtLabelAr: string;
  mgmtLabelEn: string;
  onExitToGuest: () => void;
}

const POLL_INTERVAL_SEC = 20;

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export function OrganizerDashboard({
  organizerKey,
  groupLogoUrl,
  partners,
  venue,
  thanks,
  mgmtLabelAr,
  mgmtLabelEn,
  onExitToGuest,
}: OrganizerDashboardProps) {
  const { lang, isRtl } = useLanguage();
  const [mode, setMode] = useState<OrganizerMode>('skala');
  const [showSettings, setShowSettings] = useState(false);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  const [bigScreenSubMode, setBigScreenSubMode] = useState<BigScreenSubMode>('wall');
  const [finaleConfirmArmed, setFinaleConfirmArmed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [cursorHidden, setCursorHidden] = useState(false);

  const mgmtName = lang === 'ar' ? mgmtLabelAr : mgmtLabelEn;
  const BackArrow = isRtl ? ArrowRight : ArrowLeft;

  const [data, setData] = useState<EventDashboardData>({
    Time_Capsule: [],
    Hot_Seat: [],
    DJ_Karaoke: [],
    Plate_Smashing: [],
    Mgmt_Messages: [],
    counts: {
      Time_Capsule: 0,
      Hot_Seat: 0,
      DJ_Karaoke: 0,
      Plate_Smashing: 0,
      Mgmt_Messages: 0,
    },
    updatedAt: new Date().toISOString(),
    source: 'demo',
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [countdown, setCountdown] = useState(POLL_INTERVAL_SEC);
  const projectorRootRef = useRef<HTMLDivElement | null>(null);
  const finaleArmTimerRef = useRef<number | null>(null);

  const loadData = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      const res = await fetchDashboardData(organizerKey);
      setData(res);
      setLoading(false);
      setRefreshing(false);
      setCountdown(POLL_INTERVAL_SEC);
    },
    [organizerKey]
  );

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  // 20-second auto-refresh when Big Screen mode is active
  useEffect(() => {
    if (mode !== 'bigscreen' || showSettings) return;
    setCountdown(POLL_INTERVAL_SEC);
    const id = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          void loadData(false);
          return POLL_INTERVAL_SEC;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, showSettings, loadData]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && projectorRootRef.current) {
        await projectorRootRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  }, []);

  const armOrTriggerFinale = useCallback(() => {
    if (finaleArmTimerRef.current) {
      window.clearTimeout(finaleArmTimerRef.current);
      finaleArmTimerRef.current = null;
    }
    if (!finaleConfirmArmed) {
      setFinaleConfirmArmed(true);
      finaleArmTimerRef.current = window.setTimeout(() => {
        setFinaleConfirmArmed(false);
      }, 4000);
      return;
    }
    setFinaleConfirmArmed(false);
    setShowSettings(false);
    setMode('bigscreen');
    setBigScreenSubMode('finale');
  }, [finaleConfirmArmed]);

  useEffect(() => {
    return () => {
      if (finaleArmTimerRef.current) window.clearTimeout(finaleArmTimerRef.current);
    };
  }, []);

  // Wake Lock API ONLY while Big Screen is open, re-acquired on visibilitychange
  useEffect(() => {
    if (mode !== 'bigscreen' || showSettings) return;
    let active = true;
    let sentinel: WakeLockSentinelLike | null = null;

    const requestWakeLock = async () => {
      if (!active) return;
      const nav = navigator as Navigator & {
        wakeLock?: { request?: (type: 'screen') => Promise<WakeLockSentinelLike> };
      };
      if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') return;
      try {
        sentinel = await nav.wakeLock.request('screen');
      } catch {
        // Unsupported or denied — fail silently
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && active) {
        void requestWakeLock();
      }
    };

    void requestWakeLock();
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
      if (sentinel && typeof sentinel.release === 'function') {
        void sentinel.release().catch(() => {});
      }
    };
  }, [mode, showSettings]);

  // Big Screen idle cursor auto-hide after 3 seconds
  useEffect(() => {
    if (mode !== 'bigscreen' || showSettings) {
      setCursorHidden(false);
      return;
    }
    let timer = window.setTimeout(() => setCursorHidden(true), 3000);
    const wakeCursor = () => {
      setCursorHidden(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setCursorHidden(true), 3000);
    };
    window.addEventListener('mousemove', wakeCursor, { passive: true });
    window.addEventListener('mousedown', wakeCursor, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('mousemove', wakeCursor);
      window.removeEventListener('mousedown', wakeCursor);
    };
  }, [mode, showSettings]);

  // Global Organizer / Big Screen Keyboard Shortcuts (ignored while typing)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const key = e.key.toLowerCase();

      if (e.key === 'Escape') {
        e.preventDefault();
        if (showShortcutsHelp) {
          setShowShortcutsHelp(false);
        } else if (showSettings) {
          setShowSettings(false);
        } else if (mode === 'bigscreen' && bigScreenSubMode !== 'wall') {
          setBigScreenSubMode('wall');
        }
        return;
      }

      if (e.key === '?' || (e.shiftKey && key === '/')) {
        e.preventDefault();
        setShowShortcutsHelp((v) => !v);
        return;
      }

      if (key === '1') {
        e.preventDefault();
        setShowSettings(false);
        setMode('skala');
        return;
      }
      if (key === '2') {
        e.preventDefault();
        setShowSettings(false);
        setMode('dalia');
        return;
      }
      if (key === '3') {
        e.preventDefault();
        setShowSettings(false);
        setMode('bigscreen');
        return;
      }
      if (key === 'r') {
        e.preventDefault();
        void loadData(true);
        return;
      }
      if (key === 'f') {
        e.preventDefault();
        void toggleFullscreen();
        return;
      }
      if (key === 'q') {
        e.preventDefault();
        setShowSettings(false);
        setMode('bigscreen');
        setBigScreenSubMode('reception');
        return;
      }
      if (key === 't' && thanks.enabled) {
        e.preventDefault();
        setShowSettings(false);
        setMode('bigscreen');
        setBigScreenSubMode('thanks');
        return;
      }
      if (e.code === 'Space' && mode === 'bigscreen' && !showSettings && bigScreenSubMode !== 'finale') {
        e.preventDefault();
        armOrTriggerFinale();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    mode,
    showSettings,
    showShortcutsHelp,
    bigScreenSubMode,
    thanks.enabled,
    loadData,
    toggleFullscreen,
    armOrTriggerFinale,
  ]);

  const handleHotSeatStatus = useCallback(
    async (item: HotSeatEntry, status: HotSeatStatus) => {
      const next: HotSeatStatus = item.status === status ? 'pending' : status;
      setData((prev) => ({
        ...prev,
        Hot_Seat: prev.Hot_Seat.map((row) =>
          row.id === item.id ? { ...row, status: next } : row
        ),
      }));
      await updateEntryStatus('Hot_Seat', item.id, next, organizerKey);
    },
    [organizerKey]
  );

  const handleDjStatus = useCallback(
    async (item: DjKaraokeEntry) => {
      const next: DjStatus = item.status === 'done' ? 'pending' : 'done';
      setData((prev) => ({
        ...prev,
        DJ_Karaoke: prev.DJ_Karaoke.map((row) =>
          row.id === item.id ? { ...row, status: next } : row
        ),
      }));
      await updateEntryStatus('DJ_Karaoke', item.id, next, organizerKey);
    },
    [organizerKey]
  );

  // Big-screen fullscreen mode hides ALL admin chrome
  if (mode === 'bigscreen' && isFullscreen) {
    return (
      <div
        ref={projectorRootRef}
        className={`min-h-screen bg-[#060F1C] text-[#F7F3EA] flex flex-col justify-between ${
          cursorHidden ? 'bigscreen-cursor-hidden' : ''
        }`}
      >
        <BigScreenStage
          data={data}
          subMode={bigScreenSubMode}
          onChangeSubMode={setBigScreenSubMode}
          finaleConfirmArmed={finaleConfirmArmed}
          onFinaleTrigger={armOrTriggerFinale}
          countdown={countdown}
          refreshing={refreshing}
          onRefresh={() => void loadData(true)}
          isFullscreen
          onToggleFullscreen={() => void toggleFullscreen()}
          groupLogoUrl={groupLogoUrl}
          partners={partners}
          venue={venue}
          thanks={thanks}
        />
      </div>
    );
  }

  return (
    <div
      ref={projectorRootRef}
      className={`min-h-screen flex flex-col bg-[#081322] ${
        mode === 'bigscreen' && !showSettings && cursorHidden ? 'bigscreen-cursor-hidden' : ''
      }`}
    >
      {/* Clean Organizer Top Control Bar */}
      <header className="sticky top-0 z-30 axp-header-glass">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onExitToGuest}
              title={lang === 'ar' ? 'العودة لصفحة الضيوف' : 'Back to Guest Page'}
              className="axp-pressable min-h-[44px] px-3 rounded-lg border border-[#D6B86C]/30 text-[#E5CA84] hover:bg-[#D6B86C]/10 inline-flex items-center gap-2 text-sm font-semibold whitespace-nowrap shrink-0"
            >
              <BackArrow className="w-4 h-4" />
              <span>{lang === 'ar' ? 'العودة' : 'Back'}</span>
            </button>

            {data.source === 'demo' && (
              <span className="text-xs font-semibold text-amber-300 whitespace-nowrap">
                · {lang === 'ar' ? 'وضع التجربة' : 'Demo Mode'}
              </span>
            )}
          </div>

          {/* Language Toggle + 3 Main Modes + Help (?) + Settings */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-end relative">
            <LanguageToggle compact />

            <nav
              aria-label={lang === 'ar' ? 'أوضاع المنظمين' : 'Organizer modes'}
              className="flex-1 sm:flex-initial grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0D1C32] border border-[#D6B86C]/30"
            >
              {(
                [
                  {
                    id: 'skala',
                    label: lang === 'ar' ? 'مراجعة المسرح' : 'Stage Review',
                    hint: '1',
                  },
                  {
                    id: 'dalia',
                    label: lang === 'ar' ? 'قائمة داليا' : 'Dalia Queue',
                    hint: '2',
                  },
                  {
                    id: 'bigscreen',
                    label: lang === 'ar' ? 'الشاشة الكبيرة' : 'Big Screen',
                    hint: '3',
                  },
                ] as const
              ).map((item) => {
                const active = !showSettings && mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={`${item.label} (${item.hint})`}
                    onClick={() => {
                      setShowSettings(false);
                      setMode(item.id);
                    }}
                    className={`min-h-[40px] px-2.5 sm:px-4 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#D6B86C] text-[#081322]'
                        : 'text-[#D6CFC2] hover:text-[#F7F3EA]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              aria-label={lang === 'ar' ? 'اختصارات لوحة المفاتيح' : 'Keyboard shortcuts'}
              title={lang === 'ar' ? 'اختصارات لوحة المفاتيح (?)' : 'Keyboard shortcuts (?)'}
              onClick={() => setShowShortcutsHelp((v) => !v)}
              className={`min-w-[44px] min-h-[44px] rounded-lg border flex items-center justify-center transition-colors shrink-0 ${
                showShortcutsHelp
                  ? 'bg-[#D6B86C] text-[#081322] border-[#E5CA84]'
                  : 'bg-[#0D1C32] text-[#E5CA84] border-[#D6B86C]/35 hover:border-[#E5CA84]'
              }`}
            >
              <HelpCircle className="w-5 h-5" />
            </button>

            <button
              type="button"
              aria-label={lang === 'ar' ? 'الإعدادات' : 'Settings'}
              title={lang === 'ar' ? 'الإعدادات والربط' : 'Settings & Sync'}
              onClick={() => {
                setShowShortcutsHelp(false);
                setShowSettings((v) => !v);
              }}
              className={`min-w-[44px] min-h-[44px] rounded-lg border flex items-center justify-center transition-colors shrink-0 ${
                showSettings
                  ? 'bg-[#D6B86C] text-[#081322] border-[#E5CA84]'
                  : 'bg-[#0D1C32] text-[#E5CA84] border-[#D6B86C]/35 hover:border-[#E5CA84]'
              }`}
            >
              <Settings className="w-5 h-5" />
            </button>

            {showShortcutsHelp && (
              <ShortcutsPopover onClose={() => setShowShortcutsHelp(false)} />
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col">
        {loading ? (
          <div className="max-w-4xl mx-auto w-full px-4 pt-12">
            <div className="axp-card rounded-2xl p-10 text-center text-[#D6CFC2]">
              {lang === 'ar' ? 'جاري تحميل المشاركات المباشرة...' : 'Loading live submissions...'}
            </div>
          </div>
        ) : showSettings ? (
          <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-6">
            <OrganizerSettings
              organizerKey={organizerKey}
              mgmtName={mgmtName}
              mgmtMessages={data.Mgmt_Messages}
              onRefresh={() => void loadData(true)}
              onClearDemo={() => {
                const empty = clearDemoStore();
                setData(empty);
              }}
            />
          </div>
        ) : mode === 'skala' ? (
          <div className="max-w-[1200px] mx-auto w-full px-4 sm:px-6 py-6">
            <SkalaStageFeed
              items={data.Hot_Seat}
              refreshing={refreshing}
              onRefresh={() => void loadData(true)}
              onSetStatus={handleHotSeatStatus}
            />
          </div>
        ) : mode === 'dalia' ? (
          <div className="max-w-[1200px] mx-auto w-full px-4 sm:px-6 py-6">
            <DaliaDjQueue
              items={data.DJ_Karaoke}
              refreshing={refreshing}
              onRefresh={() => void loadData(true)}
              onToggleDone={handleDjStatus}
            />
          </div>
        ) : (
          <BigScreenStage
            data={data}
            subMode={bigScreenSubMode}
            onChangeSubMode={setBigScreenSubMode}
            finaleConfirmArmed={finaleConfirmArmed}
            onFinaleTrigger={armOrTriggerFinale}
            countdown={countdown}
            refreshing={refreshing}
            onRefresh={() => void loadData(true)}
            isFullscreen={false}
            onToggleFullscreen={() => void toggleFullscreen()}
            groupLogoUrl={groupLogoUrl}
            partners={partners}
            venue={venue}
            thanks={thanks}
          />
        )}
      </main>
    </div>
  );
}

/* ==========================================================================
   KEYBOARD SHORTCUTS POPOVER ("?")
   ========================================================================== */
function ShortcutsPopover({ onClose }: { onClose: () => void }) {
  const { lang } = useLanguage();

  const rows = [
    {
      keys: '1 / 2 / 3',
      label:
        lang === 'ar'
          ? 'التنقل: مراجعة المسرح / داليا / الشاشة الكبيرة'
          : 'Switch: Stage Review / Dalia / Big Screen',
    },
    { keys: 'F', label: lang === 'ar' ? 'ملء الشاشة' : 'Toggle fullscreen' },
    { keys: 'R', label: lang === 'ar' ? 'تحديث البيانات الآن' : 'Refresh data now' },
    { keys: 'Q', label: lang === 'ar' ? 'وضع الاستقبال (QR)' : 'Reception Mode (QR)' },
    { keys: 'T', label: lang === 'ar' ? 'وضع كلمة شكر' : 'Word of Thanks mode' },
    {
      keys: 'Space',
      label:
        lang === 'ar'
          ? 'بدء الختام (بعد تأكيد بضغطة ثانية)'
          : 'Trigger Finale (press twice to confirm)',
    },
    {
      keys: '↑ / ↓',
      label:
        lang === 'ar' ? 'التنقل بين مشاركات المسرح' : 'Navigate stage submissions',
    },
    {
      keys: 'Enter / S',
      label:
        lang === 'ar'
          ? 'تمت القراءة / تخطّي (في مراجعة المسرح)'
          : 'Mark Read / Skip (in Stage Review)',
    },
    { keys: 'Esc', label: lang === 'ar' ? 'الرجوع / الإغلاق' : 'Back / Close' },
  ];

  return (
    <div
      role="dialog"
      aria-label={lang === 'ar' ? 'اختصارات لوحة المفاتيح' : 'Keyboard shortcuts'}
      className="absolute end-0 top-14 z-50 w-80 sm:w-96 axp-card rounded-xl p-4 border border-[#D6B86C]/45 animate-tab-in text-start"
    >
      <div className="flex items-center justify-between pb-2.5 border-b border-[#D6B86C]/20">
        <h3 className="font-display text-sm font-bold text-[#E5CA84]">
          {lang === 'ar' ? 'اختصارات لوحة المفاتيح' : 'Keyboard Shortcuts'}
        </h3>
        <button
          type="button"
          onClick={onClose}
          title={lang === 'ar' ? 'إغلاق (Esc)' : 'Close (Esc)'}
          aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
          className="min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center text-[#D6CFC2] hover:text-[#F7F3EA]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <ul className="mt-2.5 space-y-2 text-xs">
        {rows.map((r) => (
          <li key={r.keys} className="flex items-center justify-between gap-3">
            <span className="text-[#EDE6D6]">{r.label}</span>
            <kbd
              dir="ltr"
              className="px-2 py-0.5 rounded bg-[#081322] border border-[#D6B86C]/35 font-mono text-[11px] text-[#E5CA84] whitespace-nowrap shrink-0"
            >
              {r.keys}
            </kbd>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ==========================================================================
   A) SKALA'S STAGE FEED (Desktop two-pane + Up/Down/Enter/S keyboard nav)
   ========================================================================== */
function SkalaStageFeed({
  items,
  refreshing,
  onRefresh,
  onSetStatus,
}: {
  items: HotSeatEntry[];
  refreshing: boolean;
  onRefresh: () => void;
  onSetStatus: (item: HotSeatEntry, status: HotSeatStatus) => void;
}) {
  const { lang } = useLanguage();
  const [filter, setFilter] = useState<'pending' | 'all' | 'done' | 'skipped'>('pending');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((item) => item.status === filter);
  }, [items, filter]);

  useEffect(() => {
    if (filtered.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !filtered.some((i) => i.id === selectedId)) {
      setSelectedId(filtered[0].id);
    }
  }, [filtered, selectedId]);

  const selectedItem = useMemo(
    () => filtered.find((i) => i.id === selectedId) || filtered[0] || null,
    [filtered, selectedId]
  );

  // Desktop keyboard navigation: ArrowUp / ArrowDown, Enter = Done, S = Skip
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (filtered.length === 0) return;

      const currentIdx = Math.max(
        0,
        filtered.findIndex((item) => item.id === (selectedItem?.id || ''))
      );

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const nextIdx = Math.min(filtered.length - 1, currentIdx + 1);
        setSelectedId(filtered[nextIdx].id);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const prevIdx = Math.max(0, currentIdx - 1);
        setSelectedId(filtered[prevIdx].id);
      } else if (e.key === 'Enter' && selectedItem) {
        e.preventDefault();
        onSetStatus(selectedItem, 'done');
      } else if (e.key.toLowerCase() === 's' && selectedItem) {
        e.preventDefault();
        onSetStatus(selectedItem, 'skipped');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [filtered, selectedItem, onSetStatus]);

  return (
    <section className="space-y-6 text-start">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F7F3EA]">
            {lang === 'ar' ? 'مراجعة مشاركات المسرح' : 'Stage Submissions Review'}
          </h2>
          <p className="mt-1 text-sm text-[#D6CFC2] tabular-nums">
            {items.filter((i) => i.status === 'pending').length}{' '}
            {lang === 'ar' ? 'قيد المراجعة' : 'pending'} ·{' '}
            {items.filter((i) => i.status === 'done').length}{' '}
            {lang === 'ar' ? 'تمت المشاركة' : 'selected'} ·{' '}
            {items.filter((i) => i.status === 'skipped').length}{' '}
            {lang === 'ar' ? 'متخطّى' : 'skipped'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0D1C32] border border-[#D6B86C]/30">
            {(
              [
                { id: 'pending', label: lang === 'ar' ? 'قيد المراجعة' : 'Pending' },
                { id: 'all', label: lang === 'ar' ? 'الكل' : 'All' },
                { id: 'done', label: lang === 'ar' ? 'تمت القراءة' : 'Done' },
                { id: 'skipped', label: lang === 'ar' ? 'متخطّى' : 'Skipped' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[40px] px-3 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-[#D6B86C] text-[#081322]'
                    : 'text-[#D6CFC2] hover:text-[#F7F3EA]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            title={lang === 'ar' ? 'تحديث (R)' : 'Refresh (R)'}
            aria-label={lang === 'ar' ? 'تحديث' : 'Refresh'}
            className="min-w-[44px] min-h-[44px] rounded-lg bg-[#0D1C32] border border-[#D6B86C]/30 text-[#E5CA84] flex items-center justify-center hover:border-[#E5CA84]"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="axp-card rounded-xl p-10 text-center text-[#D6CFC2]">
          {lang === 'ar'
            ? 'لا توجد مشاركات في هذا التصنيف حالياً.'
            : 'No submissions in this filter right now.'}
        </div>
      ) : (
        <>
          {/* Mobile & Tablet (< lg): Clean Card List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:hidden">
            {filtered.map((item) => {
              const isDone = item.status === 'done';
              const isSkipped = item.status === 'skipped';
              return (
                <article
                  key={item.id}
                  className={`axp-card rounded-xl p-6 flex flex-col justify-between gap-5 ${
                    isDone || isSkipped ? 'opacity-70' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-sm text-[#E5CA84]">
                      <span className="font-bold">{getHotSeatTargetLabel(item.target, lang)}</span>
                      <span className="text-xs text-[#D6CFC2] tabular-nums">{item.timestamp}</span>
                    </div>
                    {item.target.includes('شخص من الحضور') && (
                      <p className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#081322] border border-[#D6B86C]/35 text-xs text-[#E5CA84]">
                        {lang === 'ar'
                          ? 'يشترط موافقة الشخص قبل الطرح أمام الحضور'
                          : 'Requires person’s consent before sharing with the room'}
                      </p>
                    )}
                    <p className="mt-3 text-[20px] sm:text-[22px] font-medium text-[#F7F3EA] leading-relaxed">
                      {item.question}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#D6B86C]/20 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm text-[#D6CFC2]">
                      {lang === 'ar' ? 'المرسل: ' : 'From: '}
                      <strong className="text-[#F7F3EA]">
                        {item.sender || (lang === 'ar' ? 'مجهول' : 'Anonymous')}
                      </strong>
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onPointerDown={triggerGoldRipple}
                        onClick={() => onSetStatus(item, 'done')}
                        className={`axp-pressable min-h-[44px] px-4 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5 border ${
                          isDone
                            ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50'
                            : 'bg-[#081322] text-[#E5CA84] border-[#D6B86C]/40 hover:bg-[#D6B86C]/15'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{lang === 'ar' ? 'تمت القراءة' : 'Mark Read'}</span>
                      </button>

                      <button
                        type="button"
                        onPointerDown={triggerGoldRipple}
                        onClick={() => onSetStatus(item, 'skipped')}
                        className={`axp-pressable min-h-[44px] px-3.5 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5 border ${
                          isSkipped
                            ? 'bg-rose-500/20 text-rose-200 border-rose-400/50'
                            : 'bg-[#081322] text-[#D6CFC2] border-slate-600 hover:text-[#F7F3EA]'
                        }`}
                      >
                        <Ban className="w-4 h-4" />
                        <span>{lang === 'ar' ? 'تخطّي' : 'Skip'}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop (lg+): Two-Pane Layout */}
          <div className="hidden lg:grid lg:grid-cols-[360px_minmax(0,1fr)] gap-6 items-start">
            <div className="axp-card rounded-xl p-3 space-y-2 max-h-[68vh] overflow-y-auto">
              {filtered.map((item) => {
                const isSelected = selectedItem?.id === item.id;
                const isDone = item.status === 'done';
                const isSkipped = item.status === 'skipped';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full p-3.5 rounded-lg text-start border transition-colors ${
                      isSelected
                        ? 'bg-[#D6B86C]/15 border-[#E5CA84] text-[#F7F3EA]'
                        : 'bg-[#081322] border-[#D6B86C]/20 text-[#D6CFC2] hover:border-[#D6B86C]/50 hover:text-[#F7F3EA]'
                    } ${isDone || isSkipped ? 'opacity-65' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#E5CA84] truncate">
                        {getHotSeatTargetLabel(item.target, lang)}
                      </span>
                      <span className="tabular-nums text-[11px] text-[#D6CFC2] shrink-0">
                        {isDone
                          ? lang === 'ar'
                            ? 'تمت القراءة'
                            : 'Read'
                          : isSkipped
                            ? lang === 'ar'
                              ? 'متخطّى'
                              : 'Skipped'
                            : item.timestamp}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-[#F7F3EA] line-clamp-2 leading-snug">
                      {item.question}
                    </p>
                  </button>
                );
              })}
            </div>

            {selectedItem && (
              <article className="axp-featured-card rounded-2xl p-8 xl:p-10 min-h-[380px] flex flex-col justify-between gap-8 sticky top-24">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3 border-b border-[#D6B86C]/25 pb-4">
                    <div className="text-base font-bold text-[#E5CA84]">
                      {getHotSeatTargetLabel(selectedItem.target, lang)}
                    </div>
                    <div className="text-sm text-[#D6CFC2] tabular-nums">
                      {lang === 'ar' ? 'المرسل: ' : 'From: '}
                      <strong className="text-[#F7F3EA]">
                        {selectedItem.sender || (lang === 'ar' ? 'مجهول' : 'Anonymous')}
                      </strong>{' '}
                      · {selectedItem.timestamp}
                    </div>
                  </div>

                  {selectedItem.target.includes('شخص من الحضور') && (
                    <p className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#081322] border border-[#D6B86C]/40 text-xs sm:text-sm text-[#E5CA84]">
                      {lang === 'ar'
                        ? 'يشترط موافقة الشخص قبل طرح السؤال أو تنفيذ التحدّي أمام الآخرين'
                        : 'Requires the person’s consent before asking or performing in front of others'}
                    </p>
                  )}

                  <p className="font-display text-[26px] xl:text-[32px] font-bold text-[#F7F3EA] leading-relaxed">
                    {selectedItem.question}
                  </p>
                </div>

                <div className="pt-5 border-t border-[#D6B86C]/25 flex flex-wrap items-center justify-between gap-4">
                  <span className="text-xs text-[#D6CFC2]">
                    {lang === 'ar' ? 'تنقل بـ ' : 'Navigate with '}
                    <kbd
                      dir="ltr"
                      className="px-1.5 py-0.5 rounded bg-[#081322] border border-[#D6B86C]/30 font-mono text-[#E5CA84]"
                    >
                      ↑ ↓
                    </kbd>
                  </span>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onPointerDown={triggerGoldRipple}
                      onClick={() => onSetStatus(selectedItem, 'done')}
                      className={`axp-pressable min-h-[50px] px-6 rounded-lg text-base font-bold inline-flex items-center gap-2 border ${
                        selectedItem.status === 'done'
                          ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/60'
                          : 'axp-gold-gradient text-[#081322] border-[#E5CA84]'
                      }`}
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      <span>{lang === 'ar' ? 'تمت القراءة (Enter)' : 'Mark Read (Enter)'}</span>
                    </button>

                    <button
                      type="button"
                      onPointerDown={triggerGoldRipple}
                      onClick={() => onSetStatus(selectedItem, 'skipped')}
                      className={`axp-pressable min-h-[50px] px-5 rounded-lg text-base font-semibold inline-flex items-center gap-2 border ${
                        selectedItem.status === 'skipped'
                          ? 'bg-rose-500/25 text-rose-200 border-rose-400/60'
                          : 'bg-[#081322] text-[#D6CFC2] border-slate-600 hover:text-[#F7F3EA]'
                      }`}
                    >
                      <Ban className="w-5 h-5" />
                      <span>{lang === 'ar' ? 'تخطّي (S)' : 'Skip (S)'}</span>
                    </button>
                  </div>
                </div>
              </article>
            )}
          </div>
        </>
      )}
    </section>
  );
}

/* ==========================================================================
   B) DALIA'S DJ & KARAOKE QUEUE
   ========================================================================== */
function DaliaDjQueue({
  items,
  refreshing,
  onRefresh,
  onToggleDone,
}: {
  items: DjKaraokeEntry[];
  refreshing: boolean;
  onRefresh: () => void;
  onToggleDone: (item: DjKaraokeEntry) => void;
}) {
  const { lang } = useLanguage();
  const djList = items.filter((i) => i.type === 'DJ');
  const karaokeList = items.filter((i) => i.type === 'Karaoke');

  return (
    <section className="space-y-6 text-start">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F7F3EA]">
            {lang === 'ar' ? 'قائمة داليا' : 'Dalia’s DJ & Karaoke Queue'}
          </h2>
          <p className="mt-1 text-sm text-[#D6CFC2] tabular-nums">
            {djList.length} {lang === 'ar' ? 'طلب أغنية' : 'song requests'} ·{' '}
            {karaokeList.length}{' '}
            {lang === 'ar' ? 'تسجيل كاريوكي ومواهب' : 'karaoke & talent entries'}
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          title={lang === 'ar' ? 'تحديث (R)' : 'Refresh (R)'}
          aria-label={lang === 'ar' ? 'تحديث' : 'Refresh'}
          className="min-w-[44px] min-h-[44px] rounded-lg bg-[#0D1C32] border border-[#D6B86C]/30 text-[#E5CA84] flex items-center justify-center hover:border-[#E5CA84]"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <QueueColumn
          title={lang === 'ar' ? 'طلبات الأغاني' : 'Song Requests'}
          items={djList}
          onToggleDone={onToggleDone}
        />
        <QueueColumn
          title={lang === 'ar' ? 'الكاريوكي والمواهب الخفية' : 'Karaoke & Hidden Talent'}
          items={karaokeList}
          onToggleDone={onToggleDone}
        />
      </div>
    </section>
  );
}

function QueueColumn({
  title,
  items,
  onToggleDone,
}: {
  title: string;
  items: DjKaraokeEntry[];
  onToggleDone: (item: DjKaraokeEntry) => void;
}) {
  const { lang } = useLanguage();

  return (
    <div className="axp-card rounded-xl p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-[#D6B86C]/25">
        <h3 className="font-display text-lg font-bold text-[#F7F3EA]">{title}</h3>
        <span className="tabular-nums text-sm font-bold text-[#E5CA84]">{items.length}</span>
      </div>

      {items.length === 0 ? (
        <p className="py-8 text-center text-sm text-[#D6CFC2]">
          {lang === 'ar' ? 'لا توجد مشاركات بعد.' : 'No submissions yet.'}
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isDone = item.status === 'done';
            return (
              <div
                key={item.id}
                className={`p-4 rounded-lg bg-[#081322] border border-[#D6B86C]/20 flex items-center justify-between gap-3 ${
                  isDone ? 'opacity-60' : ''
                }`}
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#F7F3EA] text-base truncate">{item.details}</p>
                  <p className="mt-1 text-xs text-[#D6CFC2]">
                    <span>{item.name}</span> ·{' '}
                    <span className="tabular-nums">{item.timestamp}</span>
                  </p>
                </div>

                <button
                  type="button"
                  onPointerDown={triggerGoldRipple}
                  onClick={() => onToggleDone(item)}
                  className={`axp-pressable min-h-[44px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border shrink-0 whitespace-nowrap ${
                    isDone
                      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50'
                      : 'bg-[#0D1C32] text-[#E5CA84] border-[#D6B86C]/35 hover:bg-[#D6B86C]/15'
                  }`}
                >
                  <Check className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'تم التشغيل' : 'Played / Done'}</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   C) HAITHAM'S BIG SCREEN
   ========================================================================== */
function BigScreenStage({
  data,
  subMode,
  onChangeSubMode,
  finaleConfirmArmed,
  onFinaleTrigger,
  countdown,
  refreshing,
  onRefresh,
  isFullscreen,
  onToggleFullscreen,
  groupLogoUrl,
  partners,
  venue,
  thanks,
}: {
  data: EventDashboardData;
  subMode: BigScreenSubMode;
  onChangeSubMode: (m: BigScreenSubMode) => void;
  finaleConfirmArmed: boolean;
  onFinaleTrigger: () => void;
  countdown: number;
  refreshing: boolean;
  onRefresh: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  groupLogoUrl: string;
  partners: PartnerLogoConfig[];
  venue: VenueLogoConfig;
  thanks: ThanksConfig;
}) {
  const { lang } = useLanguage();

  const totalParticipants =
    data.counts.Time_Capsule +
    data.counts.Hot_Seat +
    data.counts.DJ_Karaoke +
    data.counts.Plate_Smashing +
    (data.counts.Mgmt_Messages || 0);

  return (
    <div className="flex-1 flex flex-col justify-between min-h-[calc(100vh-76px)]">
      {/* Top Projector Control Strip */}
      <div className="px-4 sm:px-8 pt-4 pb-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            title={lang === 'ar' ? 'لوحة الحفل (Esc)' : 'Live Wall (Esc)'}
            onClick={() => onChangeSubMode('wall')}
            className={`min-h-[44px] px-4 rounded-lg text-sm font-semibold border transition-colors ${
              subMode === 'wall'
                ? 'bg-[#D6B86C] text-[#081322] border-[#E5CA84]'
                : 'bg-[#0D1C32] text-[#D6CFC2] border-[#D6B86C]/30 hover:text-[#F7F3EA]'
            }`}
          >
            {lang === 'ar' ? 'لوحة الحفل' : 'Live Wall'}
          </button>

          <button
            type="button"
            title={lang === 'ar' ? 'وضع الاستقبال (Q)' : 'Reception Mode (Q)'}
            onClick={() => onChangeSubMode('reception')}
            className={`min-h-[44px] px-4 rounded-lg text-sm font-semibold border inline-flex items-center gap-2 transition-colors ${
              subMode === 'reception'
                ? 'bg-[#D6B86C] text-[#081322] border-[#E5CA84]'
                : 'bg-[#0D1C32] text-[#D6CFC2] border-[#D6B86C]/30 hover:text-[#F7F3EA]'
            }`}
          >
            <QrCode className="w-4 h-4" />
            <span>{lang === 'ar' ? 'وضع الاستقبال' : 'Reception Mode'}</span>
          </button>

          {thanks.enabled && (
            <button
              type="button"
              title={lang === 'ar' ? 'كلمة شكر (T)' : 'Word of Thanks (T)'}
              onClick={() => onChangeSubMode('thanks')}
              className={`min-h-[44px] px-4 rounded-lg text-sm font-semibold border transition-colors ${
                subMode === 'thanks'
                  ? 'bg-[#D6B86C] text-[#081322] border-[#E5CA84]'
                  : 'bg-[#0D1C32] text-[#D6CFC2] border-[#D6B86C]/30 hover:text-[#F7F3EA]'
              }`}
            >
              {lang === 'ar' ? 'كلمة شكر' : 'Word of Thanks'}
            </button>
          )}

          <button
            type="button"
            title={
              lang === 'ar'
                ? 'وضع الختام (Space مرتين للتأكيد)'
                : 'Finale Mode (Press Space twice to confirm)'
            }
            onClick={onFinaleTrigger}
            className={`min-h-[44px] px-4 rounded-lg text-sm font-semibold border inline-flex items-center gap-2 transition-colors ${
              subMode === 'finale'
                ? 'bg-[#D6B86C] text-[#081322] border-[#E5CA84]'
                : finaleConfirmArmed
                  ? 'bg-amber-500/25 text-[#E5CA84] border-[#E5CA84]'
                  : 'bg-[#0D1C32] text-[#E5CA84] border-[#D6B86C]/40 hover:border-[#E5CA84]'
            }`}
          >
            <Flame className="w-4 h-4" />
            <span>
              {finaleConfirmArmed
                ? lang === 'ar'
                  ? 'اضغط للتأكيد 🔥'
                  : 'Press to Confirm 🔥'
                : lang === 'ar'
                  ? 'وضع الختام 🔥'
                  : 'Finale Mode 🔥'}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0D1C32] border border-[#D6B86C]/25 text-xs text-[#D6CFC2] tabular-nums">
            <svg viewBox="0 0 24 24" className="w-5 h-5 -rotate-90" aria-hidden="true">
              <circle cx="12" cy="12" r="9" fill="none" stroke="rgba(214,184,108,0.2)" strokeWidth="2.5" />
              <circle
                cx="12"
                cy="12"
                r="9"
                fill="none"
                stroke="#E5CA84"
                strokeWidth="2.5"
                strokeDasharray="56.55"
                strokeDashoffset={(56.55 * (POLL_INTERVAL_SEC - countdown)) / POLL_INTERVAL_SEC}
                strokeLinecap="round"
              />
            </svg>
            <span>{lang === 'ar' ? `${countdown}ث` : `${countdown}s`}</span>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            title={lang === 'ar' ? 'تحديث يدوي (R)' : 'Manual Refresh (R)'}
            aria-label={lang === 'ar' ? 'تحديث يدوي' : 'Manual Refresh'}
            className="min-w-[44px] min-h-[44px] rounded-lg bg-[#0D1C32] border border-[#D6B86C]/30 text-[#E5CA84] flex items-center justify-center hover:border-[#E5CA84]"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            title={
              isFullscreen
                ? lang === 'ar'
                  ? 'إنهاء ملء الشاشة (F)'
                  : 'Exit Fullscreen (F)'
                : lang === 'ar'
                  ? 'ملء الشاشة (F)'
                  : 'Fullscreen (F)'
            }
            aria-label={
              isFullscreen
                ? lang === 'ar'
                  ? 'إنهاء ملء الشاشة'
                  : 'Exit Fullscreen'
                : lang === 'ar'
                  ? 'ملء الشاشة'
                  : 'Fullscreen'
            }
            className="min-h-[44px] px-3.5 rounded-lg bg-[#0D1C32] border border-[#D6B86C]/35 text-[#E5CA84] inline-flex items-center gap-2 text-sm font-semibold hover:border-[#E5CA84]"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            <span className="hidden sm:inline">
              {isFullscreen
                ? lang === 'ar'
                  ? 'إنهاء العرض'
                  : 'Exit Fullscreen'
                : lang === 'ar'
                  ? 'ملء الشاشة'
                  : 'Fullscreen'}
            </span>
          </button>
        </div>
      </div>

      {/* Center Stage Content */}
      <div className="flex-1 px-4 sm:px-8 py-4 max-w-[1540px] w-full mx-auto flex flex-col justify-center">
        {subMode === 'wall' && (
          <BigScreenLiveWall data={data} totalParticipants={totalParticipants} />
        )}
        {subMode === 'reception' && (
          <BigScreenReceptionMode
            totalParticipants={totalParticipants}
            groupLogoUrl={groupLogoUrl}
            partners={partners}
            venue={venue}
          />
        )}
        {subMode === 'thanks' && <BigScreenThanksMode thanks={thanks} />}
        {subMode === 'finale' && (
          <BigScreenFinaleMode
            plates={data.Plate_Smashing}
            groupLogoUrl={groupLogoUrl}
            partners={partners}
            onExitFinale={() => onChangeSubMode('wall')}
          />
        )}
      </div>

      {/* Slim Persistent Bottom Bar in EVERY Big-Screen View */}
      <footer className="border-t border-[#D6B86C]/25 bg-[#060F1C] px-4 sm:px-8 py-3.5">
        <div className="max-w-[1540px] mx-auto flex flex-wrap items-center justify-between gap-4 opacity-95">
          <div className="flex flex-nowrap items-center gap-4 sm:gap-7">
            {partners.map((p, i) => (
              <div key={p.id} className="flex items-center gap-4 sm:gap-7 shrink-0">
                <CroppedPartnerLogo partner={p} scale={1} desktopScale={1.5} />
                {i < partners.length - 1 && (
                  <span className="h-8 w-[1px] bg-[#D6B86C]/35" aria-hidden="true" />
                )}
              </div>
            ))}
          </div>

          <p className="text-sm sm:text-base font-medium text-[#E5CA84]">
            {lang === 'ar' ? `نستضيفكم في ${venue.nameAr}` : `Hosted at ${venue.nameEn}`}
          </p>
        </div>
      </footer>
    </div>
  );
}

function AnimatedCountUp({ target }: { target: number }) {
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    const start = prevRef.current;
    const end = target;
    prevRef.current = target;
    if (start === end) {
      setDisplay(end);
      return;
    }
    const startTime = performance.now();
    const duration = 550;
    let raf = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(start + (end - start) * eased));
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  return <>{display}</>;
}

function BigScreenLiveWall({
  data,
  totalParticipants,
}: {
  data: EventDashboardData;
  totalParticipants: number;
}) {
  const { lang } = useLanguage();

  return (
    <div className="space-y-6 text-start">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-display text-3xl sm:text-5xl font-bold text-[#F7F3EA]">
          {lang === 'ar' ? (
            <>
              شاشة احتفالية <span className="axp-hero-en-title">AXP 2027</span>
            </>
          ) : (
            <>
              AXP <span className="axp-hero-en-title">2027</span> Celebration Wall
            </>
          )}
        </h2>
        <div className="px-5 py-2.5 rounded-xl axp-card-subtle border border-[#D6B86C]/40 text-lg sm:text-2xl font-display font-bold text-[#E5CA84] tabular-nums">
          {lang === 'ar' ? `${totalParticipants} شخص شارك` : `${totalParticipants} participants`}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 axp-card rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-[#E5CA84]">
                {lang === 'ar'
                  ? 'أجواء الموسيقى والمواهب الليلة'
                  : 'Tonight’s Music & Talent Queue'}
              </p>
              <h3 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#F7F3EA]">
                {lang === 'ar' ? 'رادار الأغاني والكاريوكي' : 'DJ & Karaoke Radar'}
              </h3>
            </div>
            <Music2 className="w-8 h-8 text-[#E5CA84] shrink-0" />
          </div>

          <div className="p-6 rounded-xl bg-[#081322] border border-[#D6B86C]/35 flex items-center justify-between">
            <div>
              <p className="text-sm text-[#D6CFC2]">
                {lang === 'ar' ? 'طلبات الأغاني والمواهب' : 'Total Music & Stage Requests'}
              </p>
              <p className="mt-1 font-display text-6xl sm:text-7xl font-extrabold axp-hero-en-title tabular-nums leading-none">
                <AnimatedCountUp target={data.DJ_Karaoke.length} />
              </p>
            </div>
            <Sparkles className="w-11 h-11 text-[#D6B86C]/50" />
          </div>

          <div>
            <p className="text-sm font-semibold text-[#D6CFC2] mb-3">
              {lang === 'ar' ? 'أحدث الطلبات:' : 'Latest Requests:'}
            </p>
            {data.DJ_Karaoke.length === 0 ? (
              <p className="text-sm text-[#D6CFC2]">
                {lang === 'ar'
                  ? 'في انتظار أول طلب أغنية أو مشاركة...'
                  : 'Waiting for the first song or karaoke entry...'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.DJ_Karaoke.slice(0, 5).map((entry) => (
                  <div
                    key={entry.id}
                    className="px-3.5 py-2.5 rounded-lg bg-[#081322] border border-[#D6B86C]/25 flex items-center justify-between gap-3 text-sm text-[#F7F3EA] animate-gala-enter"
                  >
                    <span className="truncate font-medium">{entry.details}</span>
                    <span className="text-xs text-[#E5CA84] shrink-0">
                      {entry.name || (lang === 'ar' ? 'مشارك' : 'Guest')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="lg:col-span-7 axp-card rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-[#E5CA84]">
                {lang === 'ar'
                  ? 'تُكسر قبل فقرة الختام 10:30 PM'
                  : 'Shattered before the 10:30 PM finale'}
              </p>
              <h3 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#F7F3EA]">
                {lang === 'ar'
                  ? `الصحون المكسورة من 2026 (${data.Plate_Smashing.length})`
                  : `2026 Broken Plates (${data.Plate_Smashing.length})`}
              </h3>
            </div>
            <Sparkles className="w-8 h-8 text-[#E5CA84] shrink-0" />
          </div>

          {data.Plate_Smashing.length === 0 ? (
            <p className="py-12 text-center text-[#D6CFC2]">
              {lang === 'ar'
                ? 'لم يُكسر أي صحن بعد — امسح الكود وشاركنا!'
                : 'No plates broken yet — scan the QR code and join in!'}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {data.Plate_Smashing.map((plate, i) => (
                <article
                  key={plate.id}
                  style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}
                  className="animate-gala-enter relative overflow-hidden rounded-xl bg-[#081322] border border-[#D6B86C]/35 p-5 min-h-[130px] flex flex-col justify-between"
                >
                  <svg
                    viewBox="0 0 64 64"
                    className="w-12 h-12 absolute top-0 end-0 text-[#D6B86C]/30 pointer-events-none"
                    aria-hidden="true"
                  >
                    <path
                      d="M0 0 L28 16 L18 36 L40 48 M28 16 L48 6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    />
                  </svg>
                  <p className="font-display text-lg sm:text-xl font-bold text-[#F7F3EA] leading-snug relative z-10">
                    {lang === 'ar' ? `«${plate.brokenItem}»` : `“${plate.brokenItem}”`}
                  </p>
                  <div className="mt-4 pt-2 border-t border-[#D6B86C]/20 flex items-center justify-between text-xs sm:text-sm text-[#D6CFC2]">
                    <span className="text-[#E5CA84] font-medium">
                      {plate.name || (lang === 'ar' ? 'مشارك' : 'Guest')}
                    </span>
                    <span>💥</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function BigScreenReceptionMode({
  totalParticipants,
  groupLogoUrl,
  partners,
  venue,
}: {
  totalParticipants: number;
  groupLogoUrl: string;
  partners: PartnerLogoConfig[];
  venue: VenueLogoConfig;
}) {
  const { lang } = useLanguage();
  const qrContainerRef = useRef<HTMLDivElement | null>(null);
  const [qrFailed, setQrFailed] = useState(false);

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return window.location.origin + window.location.pathname;
  }, []);

  useEffect(() => {
    let cancelled = false;

    const renderQr = () => {
      if (cancelled || !qrContainerRef.current) return;
      const QRCodeCtor = (
        window as unknown as {
          QRCode?: new (el: HTMLElement, opts: Record<string, unknown>) => unknown;
        }
      ).QRCode;
      if (!QRCodeCtor) {
        setQrFailed(true);
        return;
      }
      qrContainerRef.current.innerHTML = '';
      new QRCodeCtor(qrContainerRef.current, {
        text: shareUrl,
        width: 260,
        height: 260,
        colorDark: '#081322',
        colorLight: '#F7F3EA',
      });
    };

    const existing = document.getElementById('axp-qrcodejs-cdn');
    if (existing) {
      renderQr();
      return;
    }

    const script = document.createElement('script');
    script.id = 'axp-qrcodejs-cdn';
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
    script.async = true;
    script.onload = renderQr;
    script.onerror = () => {
      if (!cancelled) setQrFailed(true);
    };
    document.head.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [shareUrl]);

  return (
    <div className="max-w-4xl mx-auto w-full text-center py-4 space-y-6">
      <div className="space-y-2">
        <h2 className="font-display text-4xl sm:text-6xl font-extrabold text-[#F7F3EA]">
          {lang === 'ar' ? 'احتفالية رأس السنة' : 'AXP New Year Celebration'}
        </h2>
        {lang === 'ar' && (
          <p
            dir="ltr"
            className="font-display text-xl sm:text-3xl font-extrabold tracking-[0.16em] uppercase axp-hero-en-title"
          >
            AXP New Year Celebration
          </p>
        )}
      </div>

      <div className="axp-card rounded-2xl p-6 sm:p-8 inline-flex flex-col items-center gap-4 mx-auto">
        {qrFailed ? (
          <div className="p-6 rounded-xl bg-[#F7F3EA] text-[#081322] max-w-md">
            <p dir="ltr" className="font-mono text-lg sm:text-xl font-bold break-all">
              {shareUrl}
            </p>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-[#F7F3EA]">
            <div ref={qrContainerRef} className="w-[260px] h-[260px] flex items-center justify-center" />
          </div>
        )}

        <p className="font-display text-2xl sm:text-3xl font-bold text-[#E5CA84]">
          {lang === 'ar' ? 'امسح وشارك' : 'Scan & Participate'}
        </p>
        <p className="text-base sm:text-lg text-[#D6CFC2] tabular-nums">
          {lang === 'ar'
            ? `${totalParticipants} شخص شارك حتى الآن`
            : `${totalParticipants} participants so far`}
        </p>
      </div>

      <div className="pt-2 flex flex-col items-center gap-5">
        <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-8">
          <GroupMedallionLogo logoUrl={groupLogoUrl} size="reception" />
          <div className="axp-partner-chip px-6 py-4 flex flex-nowrap items-center justify-center gap-4 sm:gap-7">
            {partners.map((p, i) => (
              <div key={p.id} className="flex items-center gap-4 sm:gap-7 shrink-0">
                <CroppedPartnerLogo partner={p} scale={1} desktopScale={1.5} />
                {i < partners.length - 1 && (
                  <span className="h-9 w-[1px] bg-[#D6B86C]/45" aria-hidden="true" />
                )}
              </div>
            ))}
          </div>
        </div>
        <p className="text-base sm:text-lg font-medium text-[#E5CA84]">
          {lang === 'ar' ? `نستضيفكم في ${venue.nameAr}` : `Hosted at ${venue.nameEn}`}
        </p>
      </div>
    </div>
  );
}

function BigScreenThanksMode({ thanks }: { thanks: ThanksConfig }) {
  const { lang } = useLanguage();

  return (
    <div className="max-w-4xl mx-auto w-full text-center py-8 px-4 space-y-8">
      <h2
        className="font-display text-3xl sm:text-5xl font-bold axp-hero-en-title animate-gala-enter"
        style={{ animationDelay: '0ms' }}
      >
        {lang === 'ar' ? 'كلمة شكر' : 'Word of Thanks'}
      </h2>

      <div className="axp-card rounded-2xl p-8 sm:p-12 space-y-6">
        {lang === 'ar' ? (
          <>
            <p
              className="font-display text-xl sm:text-3xl font-semibold text-[#F7F3EA] leading-relaxed animate-gala-enter"
              style={{ animationDelay: '160ms' }}
            >
              {thanks.lineAr}
            </p>
            <div className="h-[1px] w-32 mx-auto bg-[#D6B86C]/40" />
            <p
              dir="ltr"
              className="text-base sm:text-xl text-[#D6CFC2] leading-relaxed max-w-2xl mx-auto animate-gala-enter"
              style={{ animationDelay: '340ms' }}
            >
              {thanks.lineEn}
            </p>
          </>
        ) : (
          <>
            <p
              dir="ltr"
              className="font-display text-xl sm:text-3xl font-semibold text-[#F7F3EA] leading-relaxed max-w-2xl mx-auto animate-gala-enter"
              style={{ animationDelay: '160ms' }}
            >
              {thanks.lineEn}
            </p>
            <div className="h-[1px] w-32 mx-auto bg-[#D6B86C]/40" />
            <p
              dir="rtl"
              className="text-base sm:text-xl text-[#D6CFC2] leading-relaxed animate-gala-enter"
              style={{ animationDelay: '340ms' }}
            >
              {thanks.lineAr}
            </p>
          </>
        )}

        <div className="pt-4 space-y-3">
          {thanks.names.map((person, idx) => (
            <div
              key={person.name}
              className="space-y-1.5 animate-gala-enter"
              style={{ animationDelay: `${620 + idx * 180}ms` }}
            >
              <p
                dir="ltr"
                className="font-display text-lg sm:text-2xl font-bold tracking-[0.22em] uppercase text-[#E5CA84]"
              >
                {person.name}
              </p>
              <p
                dir="ltr"
                className="text-xs sm:text-sm tracking-[0.2em] uppercase text-[#D6CFC2]"
              >
                {person.role}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function BigScreenFinaleMode({
  plates,
  groupLogoUrl,
  partners,
  onExitFinale,
}: {
  plates: PlateSmashingEntry[];
  groupLogoUrl: string;
  partners: PartnerLogoConfig[];
  onExitFinale: () => void;
}) {
  const { lang } = useLanguage();
  const [stage, setStage] = useState<'countdown' | 'shattering' | 'reveal'>('countdown');
  const [countNum, setCountNum] = useState(3);
  const [shatteredCount, setShatteredCount] = useState(0);

  const displayPlates = useMemo(() => plates.slice(0, 12), [plates]);

  useEffect(() => {
    if (stage !== 'countdown') return;
    if (countNum <= 0) {
      setStage('shattering');
      return;
    }
    const t = window.setTimeout(() => setCountNum((c) => c - 1), 900);
    return () => window.clearTimeout(t);
  }, [stage, countNum]);

  useEffect(() => {
    if (stage !== 'shattering') return;
    if (displayPlates.length === 0) {
      const t = window.setTimeout(() => setStage('reveal'), 600);
      return () => window.clearTimeout(t);
    }
    if (shatteredCount >= displayPlates.length) {
      const t = window.setTimeout(() => setStage('reveal'), 900);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => {
      setShatteredCount((prev) => prev + 1);
    }, 360);
    return () => window.clearTimeout(t);
  }, [stage, shatteredCount, displayPlates.length]);

  if (stage === 'countdown') {
    return (
      <div className="text-center py-12 space-y-6">
        <p className="font-display text-2xl sm:text-3xl text-[#E5CA84]">
          {lang === 'ar'
            ? 'استعدوا لكسر صحون 2026...'
            : 'Get ready to shatter the 2026 plates...'}
        </p>
        <p
          key={countNum}
          className="font-display text-[9rem] sm:text-[12rem] font-extrabold axp-hero-en-title tabular-nums leading-none animate-tab-in"
        >
          {countNum > 0 ? countNum : '💥'}
        </p>
      </div>
    );
  }

  if (stage === 'shattering') {
    return (
      <div className="space-y-6 text-center">
        <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#E5CA84]">
          {lang === 'ar' ? 'نترك 2026 خلفنا...' : 'Leaving 2026 behind...'}
        </h2>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 max-w-5xl mx-auto">
          {displayPlates.map((plate, idx) => {
            const isBroken = idx < shatteredCount;
            return (
              <div
                key={plate.id}
                className={`relative rounded-xl p-5 min-h-[120px] flex items-center justify-center transition-all duration-300 ${
                  isBroken
                    ? 'bg-transparent border border-[#D6B86C]/20 opacity-35 scale-95'
                    : 'axp-card'
                }`}
              >
                {isBroken ? (
                  <div className="relative w-20 h-20 flex items-center justify-center">
                    <span className="absolute w-14 h-14 rounded-full border-2 border-[#E5CA84] animate-shockwave" />
                    <span className="font-display text-2xl">💥</span>
                  </div>
                ) : (
                  <p className="font-display text-base sm:text-lg font-bold text-[#F7F3EA]">
                    {plate.brokenItem}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="text-center py-8 space-y-6 animate-tab-in">
      <GroupMedallionLogo logoUrl={groupLogoUrl} size="hero" />

      <h2 className="font-display text-[5.5rem] sm:text-[9rem] font-extrabold axp-hero-en-title tabular-nums leading-none">
        2027
      </h2>

      <p className="font-display text-2xl sm:text-4xl font-bold text-[#F7F3EA]">
        {lang === 'ar'
          ? 'نكسر القديم ونستقبل الجديد'
          : 'Breaking the Old, Welcoming the New'}
      </p>

      <div className="pt-4 flex flex-nowrap items-center justify-center gap-6 opacity-90 animate-gala-enter">
        {partners.map((p, i) => (
          <div key={p.id} className="flex items-center gap-6 shrink-0">
            <CroppedPartnerLogo partner={p} scale={1} desktopScale={1.35} delayMs={250 + i * 150} />
          </div>
        ))}
      </div>

      <div className="pt-4">
        <button
          type="button"
          onClick={onExitFinale}
          className="min-h-[44px] px-5 py-2 rounded-lg border border-[#D6B86C]/35 text-sm text-[#D6CFC2] hover:text-[#F7F3EA]"
        >
          {lang === 'ar' ? 'العودة إلى لوحة الحفل' : 'Back to Live Wall'}
        </button>
      </div>
    </div>
  );
}

/* ==========================================================================
   D) SETTINGS
   ========================================================================== */
function OrganizerSettings({
  organizerKey,
  mgmtName,
  mgmtMessages,
  onRefresh,
  onClearDemo,
}: {
  organizerKey: string;
  mgmtName: string;
  mgmtMessages: MgmtMessageEntry[];
  onRefresh: () => void;
  onClearDemo: () => void;
}) {
  const { lang } = useLanguage();
  const [url, setUrl] = useState(() => getSavedAppsScriptUrl());
  const [copied, setCopied] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [cleared, setCleared] = useState(false);

  function handleSave(e: FormEvent) {
    e.preventDefault();
    saveAppsScriptUrl(url);
    setTestResult({
      ok: true,
      message: url.trim()
        ? lang === 'ar'
          ? 'تم حفظ الرابط في المتصفح وتفعيل المزامنة.'
          : 'URL saved in this browser and sync enabled.'
        : lang === 'ar'
          ? 'تم مسح الرابط والعودة إلى وضع التجربة.'
          : 'URL cleared; reverted to Demo Mode.',
    });
    onRefresh();
  }

  async function handleTest() {
    setTesting(true);
    const res = await testAppsScriptConnection(url, organizerKey, lang);
    setTesting(false);
    setTestResult(res);
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = GOOGLE_APPS_SCRIPT_CODE;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2600);
  }

  return (
    <div className="space-y-6 text-start">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 axp-card rounded-2xl p-6 space-y-5">
          <h2 className="font-display text-xl font-bold text-[#F7F3EA]">
            {lang === 'ar' ? 'إعدادات الربط' : 'Connection Settings'}
          </h2>

          <a
            href={GOOGLE_SHEET_EDIT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[48px] w-full px-4 py-3 rounded-lg bg-[#081322] border border-[#D6B86C]/35 text-[#E5CA84] hover:bg-[#D6B86C]/10 flex items-center justify-between text-sm font-semibold"
          >
            <span>{lang === 'ar' ? 'فتح ملف Google Sheet' : 'Open Google Sheet'}</span>
            <ExternalLink className="w-4 h-4 shrink-0" />
          </a>

          <form onSubmit={handleSave} className="space-y-3">
            <label htmlFor="settings-gas-url" className="block text-sm font-semibold text-[#F7F3EA]">
              {lang === 'ar'
                ? 'رابط Google Apps Script (/exec)'
                : 'Google Apps Script URL (/exec)'}
            </label>
            <input
              id="settings-gas-url"
              type="url"
              dir="ltr"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full min-h-[48px] text-[16px] px-4 py-3 rounded-lg bg-[#081322] border border-[#D6B86C]/30 text-[#F7F3EA] placeholder:text-slate-500 focus:outline-none focus:border-[#E5CA84]"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="submit"
                className="axp-pressable min-h-[48px] px-4 rounded-lg axp-gold-gradient text-[#081322] font-bold text-sm"
              >
                {lang === 'ar' ? 'حفظ الرابط' : 'Save URL'}
              </button>
              <button
                type="button"
                onClick={() => void handleTest()}
                disabled={testing}
                className="axp-pressable min-h-[48px] px-4 rounded-lg bg-[#081322] border border-[#D6B86C]/40 text-[#E5CA84] font-semibold text-sm inline-flex items-center justify-center gap-2"
              >
                <Wifi className="w-4 h-4" />
                <span>
                  {testing
                    ? lang === 'ar'
                      ? 'جاري الفحص...'
                      : 'Testing...'
                    : lang === 'ar'
                      ? 'اختبار الاتصال'
                      : 'Test Connection'}
                </span>
              </button>
            </div>
          </form>

          {testResult && (
            <div
              role="status"
              className={`p-3.5 rounded-lg border text-sm font-medium ${
                testResult.ok
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                  : 'bg-rose-500/15 border-rose-400/50 text-rose-200'
              }`}
            >
              {testResult.message}
            </div>
          )}

          <div className="pt-4 border-t border-[#D6B86C]/20">
            <button
              type="button"
              onClick={() => {
                onClearDemo();
                setCleared(true);
                window.setTimeout(() => setCleared(false), 3000);
              }}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-600 text-[#D6CFC2] hover:text-[#F7F3EA] inline-flex items-center gap-2 text-xs font-semibold"
            >
              <Trash2 className="w-4 h-4" />
              <span>
                {lang === 'ar' ? 'مسح بيانات التجربة المحلية' : 'Clear Local Demo Data'}
              </span>
            </button>
            {cleared && (
              <p className="mt-2 text-xs text-emerald-300">
                {lang === 'ar' ? 'تم مسح بيانات التجربة المحلية.' : 'Local demo data cleared.'}
              </p>
            )}
          </div>
        </section>

        <section className="lg:col-span-7 axp-card rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold text-[#F7F3EA]">
              {lang === 'ar'
                ? 'خطوات تفعيل Google Apps Script'
                : 'Google Apps Script Setup'}
            </h2>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="axp-pressable min-h-[46px] px-4 rounded-lg axp-gold-gradient text-[#081322] font-bold text-sm inline-flex items-center gap-2"
            >
              {copied ? <Check className="w-4 h-4" /> : <ClipboardCopy className="w-4 h-4" />}
              <span>
                {copied
                  ? lang === 'ar'
                    ? 'تم النسخ'
                    : 'Copied'
                  : 'Copy Google Apps Script Code'}
              </span>
            </button>
          </div>

          <ol className="space-y-2.5 text-sm text-[#EDE6D6] leading-relaxed">
            <li className="p-3.5 rounded-lg bg-[#081322] border border-[#D6B86C]/20">
              <strong className="text-[#E5CA84]">1.</strong>{' '}
              {lang === 'ar' ? 'افتح جدول Google Sheets واختر ' : 'Open the Google Sheet and go to '}
              <span dir="ltr" className="font-mono text-[#E5CA84]">
                Extensions → Apps Script
              </span>
              .
            </li>
            <li className="p-3.5 rounded-lg bg-[#081322] border border-[#D6B86C]/20">
              <strong className="text-[#E5CA84]">2.</strong>{' '}
              {lang === 'ar'
                ? 'امسح الكود القديم ثم الصق محتوى '
                : 'Replace any existing code with the copied '}
              <span dir="ltr" className="font-mono text-[#E5CA84]">
                Code.gs
              </span>
              {lang === 'ar' ? ' المنسوخ واحفظه.' : ' content and save.'}
            </li>
            <li className="p-3.5 rounded-lg bg-[#081322] border border-[#D6B86C]/20">
              <strong className="text-[#E5CA84]">3.</strong>{' '}
              {lang === 'ar' ? 'اضغط ' : 'Click '}
              <span dir="ltr" className="font-mono text-[#E5CA84]">
                Deploy → New deployment → Web app
              </span>
              {lang === 'ar' ? ' واختر ' : ', select '}
              <span dir="ltr" className="font-mono text-[#E5CA84]">
                Execute as: Me / Who has access: Anyone
              </span>
              {lang === 'ar' ? ' ثم انسخ رابط ' : ', then copy the '}
              <span dir="ltr" className="font-mono text-[#E5CA84]">
                /exec
              </span>
              {lang === 'ar' ? '.' : ' URL.'}
            </li>
          </ol>

          <div className="rounded-xl overflow-hidden border border-[#D6B86C]/25 bg-[#060F1C]">
            <div className="px-4 py-2 bg-[#0D1C32] border-b border-[#D6B86C]/20 flex items-center justify-between text-xs text-[#D6CFC2]">
              <span dir="ltr" className="font-mono">
                Code.gs
              </span>
              <span>
                {lang === 'ar'
                  ? 'حماية ضد الحقن + قفل تزامن'
                  : 'Injection protection + sync lock'}
              </span>
            </div>
            <pre
              dir="ltr"
              className="p-4 text-xs font-mono text-slate-200 overflow-x-auto max-h-64 leading-relaxed"
            >
              <code>{GOOGLE_APPS_SCRIPT_CODE}</code>
            </pre>
          </div>
        </section>
      </div>

      {/* Founder / Management Messages Inbox */}
      <section className="axp-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#D6B86C]/20 pb-3">
          <h2 className="font-display text-lg font-bold text-[#F7F3EA]">
            {lang === 'ar' ? `الرسائل الواردة إلى ${mgmtName}` : `Inbox for ${mgmtName}`}
          </h2>
          <span className="tabular-nums text-sm font-bold text-[#E5CA84]">
            {mgmtMessages.length}
          </span>
        </div>

        {mgmtMessages.length === 0 ? (
          <p className="text-sm text-[#D6CFC2] py-4 text-center">
            {lang === 'ar' ? 'لا توجد رسائل بعد.' : 'No messages yet.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {mgmtMessages.map((msg) => (
              <article
                key={msg.id}
                className="p-4 rounded-xl bg-[#081322] border border-[#D6B86C]/25 space-y-2"
              >
                <p className="text-sm sm:text-base text-[#F7F3EA] leading-relaxed">{msg.message}</p>
                <div className="text-xs text-[#D6CFC2] flex items-center justify-between pt-2 border-t border-[#D6B86C]/15">
                  <span className="text-[#E5CA84] font-semibold">
                    {msg.name || (lang === 'ar' ? 'مشارك' : 'Guest')}
                  </span>
                  <span className="tabular-nums">{msg.timestamp}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
