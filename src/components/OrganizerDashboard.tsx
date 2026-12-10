import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Ban,
  Check,
  CheckCircle2,
  ClipboardCopy,
  ExternalLink,
  Flame,
  HelpCircle,
  Hourglass,
  Lock,
  Maximize2,
  Minimize2,
  QrCode,
  RefreshCw,
  Settings,
  Sparkles,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import { GOOGLE_APPS_SCRIPT_CODE } from '../lib/appsScriptTemplate';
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
  mgmtLabel: string;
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
  mgmtLabel,
  onExitToGuest,
}: OrganizerDashboardProps) {
  const [mode, setMode] = useState<OrganizerMode>('skala');
  const [showSettings, setShowSettings] = useState(false);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  const [bigScreenSubMode, setBigScreenSubMode] = useState<BigScreenSubMode>('wall');
  const [finaleConfirmArmed, setFinaleConfirmArmed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [cursorHidden, setCursorHidden] = useState(false);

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
        // Unsupported or denied — fail silently with no console errors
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
        className={`min-h-screen bg-[#07101F] text-white flex flex-col justify-between ${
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
      className={`min-h-screen flex flex-col bg-[#0A1628] ${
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
              title="العودة لصفحة الضيوف"
              className="axp-pressable min-h-[44px] px-3 rounded-xl border border-[#D4AF37]/30 text-[#FFF3C4] hover:bg-[#D4AF37]/10 inline-flex items-center gap-2 text-sm font-semibold whitespace-nowrap shrink-0"
            >
              <ArrowRight className="w-4 h-4" />
              <span>العودة</span>
            </button>

            {data.source === 'demo' && (
              <span className="text-xs font-semibold text-amber-300 whitespace-nowrap">
                · وضع التجربة
              </span>
            )}
          </div>

          {/* 3 Main Modes Segmented Control + Help (?) + Settings Gear */}
          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end relative">
            <nav
              aria-label="أوضاع المنظمين"
              className="flex-1 sm:flex-initial grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0F213E] border border-[#D4AF37]/30"
            >
              {(
                [
                  { id: 'skala', label: 'شاشة سكالا', hint: '1' },
                  { id: 'dalia', label: 'قائمة داليا', hint: '2' },
                  { id: 'bigscreen', label: 'الشاشة الكبيرة', hint: '3' },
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
                    className={`min-h-[42px] px-3 sm:px-4 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'axp-gold-gradient text-[#0A1628]'
                        : 'text-[#D4D0C5] hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              aria-label="اختصارات لوحة المفاتيح"
              title="اختصارات لوحة المفاتيح (?)"
              onClick={() => setShowShortcutsHelp((v) => !v)}
              className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
                showShortcutsHelp
                  ? 'axp-gold-gradient text-[#0A1628] border-[#FFF3C4]'
                  : 'bg-[#0F213E] text-[#FFF3C4] border-[#D4AF37]/35 hover:border-[#FFF3C4]'
              }`}
            >
              <HelpCircle className="w-5 h-5" />
            </button>

            <button
              type="button"
              aria-label="الإعدادات"
              title="الإعدادات والربط"
              onClick={() => {
                setShowShortcutsHelp(false);
                setShowSettings((v) => !v);
              }}
              className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
                showSettings
                  ? 'axp-gold-gradient text-[#0A1628] border-[#FFF3C4]'
                  : 'bg-[#0F213E] text-[#FFF3C4] border-[#D4AF37]/35 hover:border-[#FFF3C4]'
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
            <div className="axp-card rounded-3xl p-10 text-center text-[#D4D0C5]">
              جاري تحميل المشاركات المباشرة...
            </div>
          </div>
        ) : showSettings ? (
          <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-6">
            <OrganizerSettings
              organizerKey={organizerKey}
              mgmtLabel={mgmtLabel}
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
  const rows = [
    { keys: '1 / 2 / 3', label: 'التنقل: سكالا / داليا / الشاشة الكبيرة' },
    { keys: 'F', label: 'ملء الشاشة' },
    { keys: 'R', label: 'تحديث البيانات الآن' },
    { keys: 'Q', label: 'وضع الاستقبال (QR)' },
    { keys: 'T', label: 'وضع كلمة شكر' },
    { keys: 'Space', label: 'بدء الختام (بعد تأكيد بضغطة ثانية)' },
    { keys: '↑ / ↓', label: 'التنقل بين أسئلة سكالا' },
    { keys: 'Enter / S', label: 'تمت القراءة / تخطّي (في شاشة سكالا)' },
    { keys: 'Esc', label: 'الرجوع / الإغلاق' },
  ];

  return (
    <div
      role="dialog"
      aria-label="اختصارات لوحة المفاتيح"
      className="absolute left-0 top-14 z-50 w-80 sm:w-96 axp-card rounded-2xl p-4 shadow-2xl border border-[#D4AF37]/45 animate-tab-in"
    >
      <div className="flex items-center justify-between pb-2.5 border-b border-[#D4AF37]/20">
        <h3 className="font-display text-sm font-bold text-[#FFF3C4]">اختصارات لوحة المفاتيح</h3>
        <button
          type="button"
          onClick={onClose}
          title="إغلاق (Esc)"
          aria-label="إغلاق"
          className="min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center text-[#D4D0C5] hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <ul className="mt-2.5 space-y-2 text-xs">
        {rows.map((r) => (
          <li key={r.keys} className="flex items-center justify-between gap-3">
            <span className="text-[#E6E2D8]">{r.label}</span>
            <kbd
              dir="ltr"
              className="px-2 py-0.5 rounded bg-[#0A1628] border border-[#D4AF37]/35 font-mono text-[11px] text-[#FFF3C4] whitespace-nowrap shrink-0"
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
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">شاشة سكالا</h2>
          <p className="mt-1 text-sm text-[#D4D0C5] tabular-nums">
            {items.filter((i) => i.status === 'pending').length} قيد الانتظار ·{' '}
            {items.filter((i) => i.status === 'done').length} تمت القراءة ·{' '}
            {items.filter((i) => i.status === 'skipped').length} متخطّى
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0F213E] border border-[#D4AF37]/30">
            {(
              [
                { id: 'pending', label: 'قيد الانتظار' },
                { id: 'all', label: 'الكل' },
                { id: 'done', label: 'تمت القراءة' },
                { id: 'skipped', label: 'متخطّى' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[40px] px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  filter === tab.id
                    ? 'axp-gold-gradient text-[#0A1628]'
                    : 'text-[#D4D0C5] hover:text-white'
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
            title="تحديث (R)"
            aria-label="تحديث"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#0F213E] border border-[#D4AF37]/30 text-[#FFF3C4] flex items-center justify-center hover:border-[#FFF3C4]"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="axp-card rounded-2xl p-10 text-center text-[#D4D0C5]">
          لا توجد أسئلة في هذا التصنيف حالياً.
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
                  className={`axp-card rounded-2xl p-6 flex flex-col justify-between gap-5 ${
                    isDone || isSkipped ? 'opacity-70' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-sm text-[#FFF3C4]">
                      <span className="font-bold">{item.target}</span>
                      <span className="text-xs text-[#D4D0C5] tabular-nums">{item.timestamp}</span>
                    </div>
                    <p className="mt-3 text-[20px] sm:text-[22px] font-medium text-white leading-relaxed">
                      {item.question}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#D4AF37]/20 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm text-[#D4D0C5]">
                      المرسل: <strong className="text-white">{item.sender || 'مجهول'}</strong>
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onPointerDown={triggerGoldRipple}
                        onClick={() => onSetStatus(item, 'done')}
                        className={`axp-pressable min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 border ${
                          isDone
                            ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50'
                            : 'bg-[#0A1628] text-[#FFF3C4] border-[#D4AF37]/40 hover:bg-[#D4AF37]/15'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>تمت القراءة</span>
                      </button>

                      <button
                        type="button"
                        onPointerDown={triggerGoldRipple}
                        onClick={() => onSetStatus(item, 'skipped')}
                        className={`axp-pressable min-h-[44px] px-3.5 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 border ${
                          isSkipped
                            ? 'bg-rose-500/20 text-rose-200 border-rose-400/50'
                            : 'bg-[#0A1628] text-[#D4D0C5] border-slate-600 hover:text-white'
                        }`}
                      >
                        <Ban className="w-4 h-4" />
                        <span>تخطّي</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop (lg+): Two-Pane Layout (List on Right in RTL, Enlarged Stage Question on Left) */}
          <div className="hidden lg:grid lg:grid-cols-[360px_minmax(0,1fr)] gap-6 items-start">
            {/* Right Pane: Selectable Queue List */}
            <div className="axp-card rounded-2xl p-3 space-y-2 max-h-[68vh] overflow-y-auto">
              {filtered.map((item) => {
                const isSelected = selectedItem?.id === item.id;
                const isDone = item.status === 'done';
                const isSkipped = item.status === 'skipped';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full p-3.5 rounded-xl text-right border transition-colors ${
                      isSelected
                        ? 'bg-[#D4AF37]/18 border-[#FFF3C4] text-white'
                        : 'bg-[#0A1628]/80 border-[#D4AF37]/20 text-[#D4D0C5] hover:border-[#D4AF37]/50 hover:text-white'
                    } ${isDone || isSkipped ? 'opacity-65' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#FFF3C4] truncate">{item.target}</span>
                      <span className="tabular-nums text-[11px] text-[#D4D0C5]">
                        {isDone ? 'تمت القراءة' : isSkipped ? 'متخطّى' : item.timestamp}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-white line-clamp-2 leading-snug">
                      {item.question}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Left Pane: Enlarged Stage Question Reader */}
            {selectedItem && (
              <article className="axp-featured-card rounded-3xl p-8 xl:p-10 min-h-[380px] flex flex-col justify-between gap-8 sticky top-24">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3 border-b border-[#D4AF37]/25 pb-4">
                    <div className="text-base font-bold text-[#FFF3C4]">{selectedItem.target}</div>
                    <div className="text-sm text-[#D4D0C5] tabular-nums">
                      المرسل: <strong className="text-white">{selectedItem.sender || 'مجهول'}</strong>{' '}
                      · {selectedItem.timestamp}
                    </div>
                  </div>

                  <p className="font-display text-[26px] xl:text-[32px] font-bold text-white leading-relaxed">
                    {selectedItem.question}
                  </p>
                </div>

                <div className="pt-5 border-t border-[#D4AF37]/25 flex flex-wrap items-center justify-between gap-4">
                  <span className="text-xs text-[#D4D0C5]">
                    تنقل بـ <kbd dir="ltr" className="px-1.5 py-0.5 rounded bg-[#0A1628] border border-[#D4AF37]/30 font-mono text-[#FFF3C4]">↑ ↓</kbd>
                  </span>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onPointerDown={triggerGoldRipple}
                      onClick={() => onSetStatus(selectedItem, 'done')}
                      className={`axp-pressable min-h-[50px] px-6 rounded-xl text-base font-bold inline-flex items-center gap-2 border ${
                        selectedItem.status === 'done'
                          ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/60'
                          : 'axp-gold-gradient text-[#0A1628] border-[#FFF3C4]'
                      }`}
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      <span>تمت القراءة (Enter)</span>
                    </button>

                    <button
                      type="button"
                      onPointerDown={triggerGoldRipple}
                      onClick={() => onSetStatus(selectedItem, 'skipped')}
                      className={`axp-pressable min-h-[50px] px-5 rounded-xl text-base font-semibold inline-flex items-center gap-2 border ${
                        selectedItem.status === 'skipped'
                          ? 'bg-rose-500/25 text-rose-200 border-rose-400/60'
                          : 'bg-[#0A1628] text-[#D4D0C5] border-slate-600 hover:text-white'
                      }`}
                    >
                      <Ban className="w-5 h-5" />
                      <span>تخطّي (S)</span>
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
  const djList = items.filter((i) => i.type === 'DJ');
  const karaokeList = items.filter((i) => i.type === 'Karaoke');

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">قائمة داليا</h2>
          <p className="mt-1 text-sm text-[#D4D0C5] tabular-nums">
            {djList.length} طلب أغنية · {karaokeList.length} تسجيل كاريوكي ومواهب
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          title="تحديث (R)"
          aria-label="تحديث"
          className="min-w-[44px] min-h-[44px] rounded-xl bg-[#0F213E] border border-[#D4AF37]/30 text-[#FFF3C4] flex items-center justify-center hover:border-[#FFF3C4]"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <QueueColumn title="طلبات الأغاني" items={djList} onToggleDone={onToggleDone} />
        <QueueColumn
          title="الكاريوكي والمواهب الخفية"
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
  return (
    <div className="axp-card rounded-2xl p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-[#D4AF37]/25">
        <h3 className="font-display text-lg font-bold text-white">{title}</h3>
        <span className="tabular-nums text-sm font-bold text-[#FFF3C4]">{items.length}</span>
      </div>

      {items.length === 0 ? (
        <p className="py-8 text-center text-sm text-[#D4D0C5]">لا توجد مشاركات بعد.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isDone = item.status === 'done';
            return (
              <div
                key={item.id}
                className={`p-4 rounded-xl bg-[#0A1628]/90 border border-[#D4AF37]/20 flex items-center justify-between gap-3 ${
                  isDone ? 'opacity-60' : ''
                }`}
              >
                <div className="min-w-0">
                  <p className="font-semibold text-white text-base truncate">{item.details}</p>
                  <p className="mt-1 text-xs text-[#D4D0C5]">
                    <span>{item.name}</span> ·{' '}
                    <span className="tabular-nums">{item.timestamp}</span>
                  </p>
                </div>

                <button
                  type="button"
                  onPointerDown={triggerGoldRipple}
                  onClick={() => onToggleDone(item)}
                  className={`axp-pressable min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border shrink-0 whitespace-nowrap ${
                    isDone
                      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50'
                      : 'bg-[#0F213E] text-[#FFF3C4] border-[#D4AF37]/35 hover:bg-[#D4AF37]/15'
                  }`}
                >
                  <Check className="w-4 h-4" />
                  <span>Played / Done</span>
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
            title="لوحة الحفل (Esc)"
            onClick={() => onChangeSubMode('wall')}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold border transition-colors ${
              subMode === 'wall'
                ? 'axp-gold-gradient text-[#0A1628] border-[#FFF3C4]'
                : 'bg-[#0F213E] text-[#D4D0C5] border-[#D4AF37]/30 hover:text-white'
            }`}
          >
            لوحة الحفل
          </button>

          <button
            type="button"
            title="وضع الاستقبال (Q)"
            onClick={() => onChangeSubMode('reception')}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold border inline-flex items-center gap-2 transition-colors ${
              subMode === 'reception'
                ? 'axp-gold-gradient text-[#0A1628] border-[#FFF3C4]'
                : 'bg-[#0F213E] text-[#D4D0C5] border-[#D4AF37]/30 hover:text-white'
            }`}
          >
            <QrCode className="w-4 h-4" />
            <span>وضع الاستقبال</span>
          </button>

          {thanks.enabled && (
            <button
              type="button"
              title="كلمة شكر (T)"
              onClick={() => onChangeSubMode('thanks')}
              className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold border transition-colors ${
                subMode === 'thanks'
                  ? 'axp-gold-gradient text-[#0A1628] border-[#FFF3C4]'
                  : 'bg-[#0F213E] text-[#D4D0C5] border-[#D4AF37]/30 hover:text-white'
              }`}
            >
              كلمة شكر
            </button>
          )}

          <button
            type="button"
            title="وضع الختام (Space مرتين للتأكيد)"
            onClick={onFinaleTrigger}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold border inline-flex items-center gap-2 transition-colors ${
              subMode === 'finale'
                ? 'axp-gold-gradient text-[#0A1628] border-[#FFF3C4]'
                : finaleConfirmArmed
                  ? 'bg-amber-500/25 text-[#FFF3C4] border-[#FFF3C4]'
                  : 'bg-[#0F213E] text-[#FFF3C4] border-[#D4AF37]/40 hover:border-[#FFF3C4]'
            }`}
          >
            <Flame className="w-4 h-4" />
            <span>{finaleConfirmArmed ? 'اضغط للتأكيد 🔥' : 'وضع الختام 🔥'}</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0F213E] border border-[#D4AF37]/25 text-xs text-[#D4D0C5] tabular-nums">
            <svg viewBox="0 0 24 24" className="w-5 h-5 -rotate-90" aria-hidden="true">
              <circle cx="12" cy="12" r="9" fill="none" stroke="rgba(212,175,55,0.2)" strokeWidth="2.5" />
              <circle
                cx="12"
                cy="12"
                r="9"
                fill="none"
                stroke="#FFF3C4"
                strokeWidth="2.5"
                strokeDasharray="56.55"
                strokeDashoffset={(56.55 * (POLL_INTERVAL_SEC - countdown)) / POLL_INTERVAL_SEC}
                strokeLinecap="round"
              />
            </svg>
            <span>{countdown}ث</span>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            title="تحديث يدوي (R)"
            aria-label="تحديث يدوي"
            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#0F213E] border border-[#D4AF37]/30 text-[#FFF3C4] flex items-center justify-center hover:border-[#FFF3C4]"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'إنهاء ملء الشاشة (F)' : 'ملء الشاشة (F)'}
            aria-label={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
            className="min-h-[44px] px-3.5 rounded-xl bg-[#0F213E] border border-[#D4AF37]/35 text-[#FFF3C4] inline-flex items-center gap-2 text-sm font-semibold hover:border-[#FFF3C4]"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            <span className="hidden sm:inline">
              {isFullscreen ? 'إنهاء العرض' : 'ملء الشاشة'}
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

      {/* Slim Persistent Bottom Bar in EVERY Big-Screen View (3 PARTNERS at 1.5x + venue line) */}
      <footer className="border-t border-[#D4AF37]/25 bg-[#07101F]/95 px-4 sm:px-8 py-3.5">
        <div className="max-w-[1540px] mx-auto flex flex-wrap items-center justify-between gap-4 opacity-90">
          <div className="flex flex-nowrap items-center gap-4 sm:gap-7">
            {partners.map((p, i) => (
              <div key={p.id} className="flex items-center gap-4 sm:gap-7 shrink-0">
                <CroppedPartnerLogo partner={p} scale={1} desktopScale={1.5} />
                {i < partners.length - 1 && (
                  <span className="h-8 w-[1px] bg-[#D4AF37]/35" aria-hidden="true" />
                )}
              </div>
            ))}
          </div>

          <p className="text-sm sm:text-base font-medium text-[#FFF3C4]">
            نستضيفكم في {venue.nameAr}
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
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-display text-3xl sm:text-5xl font-bold text-white">
          شاشة احتفالية <span className="axp-hero-en-title">AXP 2027</span>
        </h2>
        <div className="px-5 py-2.5 rounded-2xl axp-card-subtle border border-[#D4AF37]/40 text-lg sm:text-2xl font-display font-bold text-[#FFF3C4] tabular-nums">
          {totalParticipants} شخص شارك
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 axp-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-[#FFF3C4]">رسائل محفوظة حتى ديسمبر 2027</p>
              <h3 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
                كبسولات الزمن 2027
              </h3>
            </div>
            <Hourglass className="w-8 h-8 text-[#FFF3C4] shrink-0" />
          </div>

          <div className="p-6 rounded-2xl bg-[#0A1628] border border-[#D4AF37]/35 flex items-center justify-between">
            <div>
              <p className="text-sm text-[#D4D0C5]">إجمالي الكبسولات المختومة</p>
              <p className="mt-1 font-display text-6xl sm:text-7xl font-extrabold axp-hero-en-title tabular-nums leading-none">
                <AnimatedCountUp target={data.Time_Capsule.length} />
              </p>
            </div>
            <Lock className="w-11 h-11 text-[#D4AF37]/50" />
          </div>

          <div>
            <p className="text-sm font-semibold text-[#D4D0C5] mb-3">أسماء المشاركين:</p>
            {data.Time_Capsule.length === 0 ? (
              <p className="text-sm text-[#D4D0C5]">في انتظار أول كبسولة...</p>
            ) : (
              <div className="flex flex-wrap gap-2.5">
                {data.Time_Capsule.slice(0, 28).map((entry) => (
                  <span
                    key={entry.id}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0A1628] border border-[#D4AF37]/30 text-sm sm:text-base text-white animate-gala-enter"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>{entry.name || 'مشارك مجهول'}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="lg:col-span-7 axp-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-[#FFF3C4]">تُكسر قبل فقرة الختام 10:30 PM</p>
              <h3 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
                الصحون المكسورة من 2026 ({data.Plate_Smashing.length})
              </h3>
            </div>
            <Sparkles className="w-8 h-8 text-[#FFF3C4] shrink-0" />
          </div>

          {data.Plate_Smashing.length === 0 ? (
            <p className="py-12 text-center text-[#D4D0C5]">
              لم يُكسر أي صحن بعد — امسح الكود وشاركنا!
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {data.Plate_Smashing.map((plate, i) => (
                <article
                  key={plate.id}
                  style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}
                  className="animate-gala-enter relative overflow-hidden rounded-2xl bg-[#0A1628] border border-[#D4AF37]/35 p-5 min-h-[130px] flex flex-col justify-between"
                >
                  <svg
                    viewBox="0 0 64 64"
                    className="w-12 h-12 absolute top-0 left-0 text-[#D4AF37]/30 pointer-events-none"
                    aria-hidden="true"
                  >
                    <path
                      d="M0 0 L28 16 L18 36 L40 48 M28 16 L48 6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    />
                  </svg>
                  <p className="font-display text-lg sm:text-xl font-bold text-white leading-snug relative z-10">
                    «{plate.brokenItem}»
                  </p>
                  <div className="mt-4 pt-2 border-t border-[#D4AF37]/20 flex items-center justify-between text-xs sm:text-sm text-[#D4D0C5]">
                    <span className="text-[#FFF3C4] font-medium">{plate.name || 'مشارك'}</span>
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
        colorDark: '#0A1628',
        colorLight: '#FFFFFF',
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
        <h2 className="font-display text-4xl sm:text-6xl font-extrabold text-white">
          احتفالية رأس السنة
        </h2>
        <p
          dir="ltr"
          className="font-display text-xl sm:text-3xl font-extrabold tracking-[0.16em] uppercase axp-hero-en-title"
        >
          AXP New Year Celebration
        </p>
      </div>

      <div className="axp-card rounded-3xl p-6 sm:p-8 inline-flex flex-col items-center gap-4 mx-auto">
        {qrFailed ? (
          <div className="p-6 rounded-2xl bg-white text-[#0A1628] max-w-md">
            <p dir="ltr" className="font-mono text-lg sm:text-xl font-bold break-all">
              {shareUrl}
            </p>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-white shadow-xl">
            <div ref={qrContainerRef} className="w-[260px] h-[260px] flex items-center justify-center" />
          </div>
        )}

        <p className="font-display text-2xl sm:text-3xl font-bold text-[#FFF3C4]">امسح وشارك</p>
        <p className="text-base sm:text-lg text-[#D4D0C5] tabular-nums">
          {totalParticipants} شخص شارك حتى الآن
        </p>
      </div>

      <div className="pt-2 flex flex-col items-center gap-5">
        <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-8">
          <GroupMedallionLogo logoUrl={groupLogoUrl} size="reception" />
          <div className="axp-partner-chip rounded-2xl px-6 py-4 flex flex-nowrap items-center justify-center gap-4 sm:gap-7">
            {partners.map((p, i) => (
              <div key={p.id} className="flex items-center gap-4 sm:gap-7 shrink-0">
                <CroppedPartnerLogo partner={p} scale={1} desktopScale={1.5} />
                {i < partners.length - 1 && (
                  <span className="h-9 w-[1px] bg-[#D4AF37]/45" aria-hidden="true" />
                )}
              </div>
            ))}
          </div>
        </div>
        <p className="text-base sm:text-lg font-medium text-[#FFF3C4]">
          نستضيفكم في {venue.nameAr}
        </p>
      </div>
    </div>
  );
}

function BigScreenThanksMode({ thanks }: { thanks: ThanksConfig }) {
  return (
    <div className="max-w-4xl mx-auto w-full text-center py-8 px-4 space-y-8">
      <h2
        className="font-display text-3xl sm:text-5xl font-bold axp-hero-en-title animate-gala-enter"
        style={{ animationDelay: '0ms' }}
      >
        كلمة شكر
      </h2>

      <div className="axp-card rounded-3xl p-8 sm:p-12 space-y-6">
        <p
          className="font-display text-xl sm:text-3xl font-semibold text-white leading-relaxed animate-gala-enter"
          style={{ animationDelay: '160ms' }}
        >
          {thanks.lineAr}
        </p>

        <div className="h-[1px] w-32 mx-auto bg-gradient-to-r from-transparent via-[#D4AF37]/50 to-transparent" />

        <p
          dir="ltr"
          className="text-base sm:text-xl text-[#D4D0C5] leading-relaxed max-w-2xl mx-auto animate-gala-enter"
          style={{ animationDelay: '340ms' }}
        >
          {thanks.lineEn}
        </p>

        <div className="pt-4 space-y-3">
          {thanks.names.map((person, idx) => (
            <div
              key={person.name}
              className="space-y-1.5 animate-gala-enter"
              style={{ animationDelay: `${620 + idx * 180}ms` }}
            >
              <p
                dir="ltr"
                className="font-display text-lg sm:text-2xl font-bold tracking-[0.22em] uppercase text-[#FFF3C4]"
              >
                {person.name}
              </p>
              <p
                dir="ltr"
                className="text-xs sm:text-sm tracking-[0.2em] uppercase text-[#D4D0C5]"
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
        <p className="font-display text-2xl sm:text-3xl text-[#FFF3C4]">
          استعدوا لكسر صحون 2026...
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
        <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#FFF3C4]">
          نترك 2026 خلفنا...
        </h2>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 max-w-5xl mx-auto">
          {displayPlates.map((plate, idx) => {
            const isBroken = idx < shatteredCount;
            return (
              <div
                key={plate.id}
                className={`relative rounded-2xl p-5 min-h-[120px] flex items-center justify-center transition-all duration-300 ${
                  isBroken
                    ? 'bg-transparent border border-[#D4AF37]/20 opacity-35 scale-95'
                    : 'axp-card'
                }`}
              >
                {isBroken ? (
                  <div className="relative w-20 h-20 flex items-center justify-center">
                    <span className="absolute w-14 h-14 rounded-full border-2 border-[#FFF3C4] animate-shockwave" />
                    <span className="font-display text-2xl">💥</span>
                  </div>
                ) : (
                  <p className="font-display text-base sm:text-lg font-bold text-white">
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

      <p className="font-display text-2xl sm:text-4xl font-bold text-white">
        نكسر القديم ونستقبل الجديد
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
          className="min-h-[44px] px-5 py-2 rounded-xl border border-[#D4AF37]/35 text-sm text-[#D4D0C5] hover:text-white"
        >
          العودة إلى لوحة الحفل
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
  mgmtLabel,
  mgmtMessages,
  onRefresh,
  onClearDemo,
}: {
  organizerKey: string;
  mgmtLabel: string;
  mgmtMessages: MgmtMessageEntry[];
  onRefresh: () => void;
  onClearDemo: () => void;
}) {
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
        ? 'تم حفظ الرابط في المتصفح وتفعيل المزامنة.'
        : 'تم مسح الرابط والعودة إلى وضع التجربة.',
    });
    onRefresh();
  }

  async function handleTest() {
    setTesting(true);
    const res = await testAppsScriptConnection(url, organizerKey);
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
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 axp-card rounded-3xl p-6 space-y-5">
          <h2 className="font-display text-xl font-bold text-white">إعدادات الربط</h2>

          <a
            href={GOOGLE_SHEET_EDIT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[48px] w-full px-4 py-3 rounded-xl bg-[#0A1628] border border-[#D4AF37]/35 text-[#FFF3C4] hover:bg-[#D4AF37]/10 flex items-center justify-between text-sm font-semibold"
          >
            <span>فتح ملف Google Sheet</span>
            <ExternalLink className="w-4 h-4 shrink-0" />
          </a>

          <form onSubmit={handleSave} className="space-y-3">
            <label htmlFor="settings-gas-url" className="block text-sm font-semibold text-white">
              رابط Google Apps Script (/exec)
            </label>
            <input
              id="settings-gas-url"
              type="url"
              dir="ltr"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full min-h-[48px] text-[16px] px-4 py-3 rounded-xl bg-[#0A1628] border border-[#D4AF37]/30 text-white placeholder:text-slate-500 focus:outline-none focus:border-[#FFF3C4]"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="submit"
                className="axp-pressable min-h-[48px] px-4 rounded-xl axp-gold-gradient text-[#0A1628] font-display font-bold text-sm"
              >
                حفظ الرابط
              </button>
              <button
                type="button"
                onClick={() => void handleTest()}
                disabled={testing}
                className="axp-pressable min-h-[48px] px-4 rounded-xl bg-[#0A1628] border border-[#D4AF37]/40 text-[#FFF3C4] font-semibold text-sm inline-flex items-center justify-center gap-2"
              >
                <Wifi className="w-4 h-4" />
                <span>{testing ? 'جاري الفحص...' : 'اختبار الاتصال'}</span>
              </button>
            </div>
          </form>

          {testResult && (
            <div
              role="status"
              className={`p-3.5 rounded-xl border text-sm font-medium ${
                testResult.ok
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                  : 'bg-rose-500/15 border-rose-400/50 text-rose-200'
              }`}
            >
              {testResult.message}
            </div>
          )}

          <div className="pt-4 border-t border-[#D4AF37]/20">
            <button
              type="button"
              onClick={() => {
                onClearDemo();
                setCleared(true);
                window.setTimeout(() => setCleared(false), 3000);
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-600 text-[#D4D0C5] hover:text-white inline-flex items-center gap-2 text-xs font-semibold"
            >
              <Trash2 className="w-4 h-4" />
              <span>مسح بيانات التجربة المحلية</span>
            </button>
            {cleared && (
              <p className="mt-2 text-xs text-emerald-300">تم مسح بيانات التجربة المحلية.</p>
            )}
          </div>
        </section>

        <section className="lg:col-span-7 axp-card rounded-3xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold text-white">
              خطوات تفعيل Google Apps Script
            </h2>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="axp-pressable min-h-[46px] px-4 rounded-xl axp-gold-gradient text-[#0A1628] font-display font-bold text-sm inline-flex items-center gap-2"
            >
              {copied ? <Check className="w-4 h-4" /> : <ClipboardCopy className="w-4 h-4" />}
              <span>{copied ? 'تم النسخ' : 'Copy Google Apps Script Code'}</span>
            </button>
          </div>

          <ol className="space-y-2.5 text-sm text-[#E6E2D8] leading-relaxed">
            <li className="p-3.5 rounded-xl bg-[#0A1628]/90 border border-[#D4AF37]/20">
              <strong className="text-[#FFF3C4]">1.</strong> افتح جدول Google Sheets واختر{' '}
              <span dir="ltr" className="font-mono text-[#FFF3C4]">Extensions → Apps Script</span>.
            </li>
            <li className="p-3.5 rounded-xl bg-[#0A1628]/90 border border-[#D4AF37]/20">
              <strong className="text-[#FFF3C4]">2.</strong> امسح الكود القديم ثم الصق محتوى{' '}
              <span dir="ltr" className="font-mono text-[#FFF3C4]">Code.gs</span> المنسوخ واحفظه.
            </li>
            <li className="p-3.5 rounded-xl bg-[#0A1628]/90 border border-[#D4AF37]/20">
              <strong className="text-[#FFF3C4]">3.</strong> اضغط{' '}
              <span dir="ltr" className="font-mono text-[#FFF3C4]">
                Deploy → New deployment → Web app
              </span>{' '}
              واختر{' '}
              <span dir="ltr" className="font-mono text-[#FFF3C4]">
                Execute as: Me / Who has access: Anyone
              </span>{' '}
              ثم انسخ رابط <span dir="ltr" className="font-mono text-[#FFF3C4]">/exec</span>.
            </li>
          </ol>

          <div className="rounded-2xl overflow-hidden border border-[#D4AF37]/25 bg-[#060E1B]">
            <div className="px-4 py-2 bg-[#0F213E] border-b border-[#D4AF37]/20 flex items-center justify-between text-xs text-[#D4D0C5]">
              <span dir="ltr" className="font-mono">Code.gs</span>
              <span>حماية ضد الحقن + قفل تزامن</span>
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
      <section className="axp-card rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#D4AF37]/20 pb-3">
          <h2 className="font-display text-lg font-bold text-white">
            الرسائل الواردة إلى {mgmtLabel}
          </h2>
          <span className="tabular-nums text-sm font-bold text-[#FFF3C4]">
            {mgmtMessages.length}
          </span>
        </div>

        {mgmtMessages.length === 0 ? (
          <p className="text-sm text-[#D4D0C5] py-4 text-center">لا توجد رسائل بعد.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {mgmtMessages.map((msg) => (
              <article
                key={msg.id}
                className="p-4 rounded-2xl bg-[#0A1628]/90 border border-[#D4AF37]/25 space-y-2"
              >
                <p className="text-sm sm:text-base text-white leading-relaxed">{msg.message}</p>
                <div className="text-xs text-[#D4D0C5] flex items-center justify-between pt-2 border-t border-[#D4AF37]/15">
                  <span className="text-[#FFF3C4] font-semibold">{msg.name || 'مشارك'}</span>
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
