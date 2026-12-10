import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { GuestWorkspace } from './components/GuestWorkspace';
import { GoldDustBackdrop } from './components/GoldDustBackdrop';
import { HeroWelcome } from './components/HeroWelcome';
import { OrganizerDashboard } from './components/OrganizerDashboard';
import { PasscodeModal } from './components/PasscodeModal';
import { initInputModeDetection } from './lib/inputMode';
import { runViewTransition } from './lib/motionUtils';
import { flushRetryQueue, setDefaultAppsScriptUrl } from './services/eventSync';
import {
  GuestTabId,
  PartnerLogoConfig,
  ThanksConfig,
  VenueLogoConfig,
} from './types/event';

const APPS_SCRIPT_URL = ""; // PASTE the deployed /exec URL here before publishing
const HERO_BG_URL = "";

const GROUP_LOGO_URL =
  "https://raw.githubusercontent.com/haithamabdalhay-cell/axpgifts/main/src/assets/images/axp_group_logo.png";

const PARTNERS: PartnerLogoConfig[] = [
  {
    id: "axp",
    label: "AXP",
    url: "https://raw.githubusercontent.com/haithamabdalhay-cell/axp-game/main/src/assets/images/axp.png",
    filter: "none",
    w: 96,
    aspect: "630 / 264",
    imgWidth: "171.43%",
    marginLeft: "-35.71%",
    marginTop: "-64.92%",
  },
  {
    id: "atl",
    label: "ATL - Above The Line",
    url: "https://raw.githubusercontent.com/haithamabdalhay-cell/axp-game/main/src/assets/images/atl%20_%20above%20the%20line.png",
    filter: "invert(1)",
    w: 46,
    aspect: "1382 / 1777",
    imgWidth: "113.31%",
    marginLeft: "-6.66%",
    marginTop: "-8.76%",
  },
  {
    id: "denaro",
    label: "Denaro Restaurant",
    url: "https://raw.githubusercontent.com/haithamabdalhay-cell/axp-game/main/src/assets/images/Denaro%20restaurant.png",
    filter: "none",
    w: 100,
    aspect: "244 / 172",
    imgWidth: "143.44%",
    marginLeft: "-21.72%",
    marginTop: "-36.48%",
  },
];

const VENUE: VenueLogoConfig = {
  nameAr: "مطعم دينارو",
  nameEn: "Denaro Restaurant",
};

const MGMT_LABEL = "شلاو فاضل";
const MGMT_ROLE_AR = "مؤسس مجموعة AXP";
const MGMT_ROLE_EN = "Founder, AXP Group";

const THANKS: ThanksConfig = {
  enabled: true,
  lineAr: "شكراً على قيادتك. رؤيتك وتفانيك شكّلا الشركة ومسيرتها، ونقدّر قيادتك المستمرة.",
  lineEn:
    "Thank you for your leadership. Your vision and dedication have shaped the company and its journey. We appreciate your continued leadership.",
  names: [{ name: "Shallaw Fadhil", role: MGMT_ROLE_EN }],
};

setDefaultAppsScriptUrl(APPS_SCRIPT_URL);

type ViewMode = 'hero' | 'guest-tabs' | 'organizer';

export default function App() {
  const [viewMode, setViewMode] = useState<ViewMode>('hero');
  const [activeTab, setActiveTab] = useState<GuestTabId>('capsule');
  const [showPasscodeModal, setShowPasscodeModal] = useState(false);
  const [organizerKey, setOrganizerKey] = useState('');

  // Device-aware input detection ("touch" vs "mouse") + retry queue processor
  useEffect(() => {
    const cleanupInput = initInputModeDetection();
    void flushRetryQueue();
    const interval = window.setInterval(() => {
      void flushRetryQueue();
    }, 15_000);
    const handleOnline = () => {
      void flushRetryQueue();
    };
    window.addEventListener('online', handleOnline);
    return () => {
      cleanupInput();
      window.clearInterval(interval);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  function handleSelectGuestTab(tab: GuestTabId) {
    runViewTransition(() => {
      setActiveTab(tab);
      setViewMode('guest-tabs');
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div
      dir="rtl"
      className="min-h-screen flex flex-col bg-[#0A1628] text-white relative overflow-x-hidden"
    >
      <GoldDustBackdrop heroBgUrl={HERO_BG_URL} />

      <div className="relative z-10 flex-1 flex flex-col">
        {viewMode === 'hero' && (
          <main className="flex-1 flex items-center">
            <HeroWelcome
              groupLogoUrl={GROUP_LOGO_URL}
              partners={PARTNERS}
              venue={VENUE}
              mgmtLabel={MGMT_LABEL}
              mgmtRoleAr={MGMT_ROLE_AR}
              onSelectTab={handleSelectGuestTab}
            />
          </main>
        )}

        {viewMode === 'guest-tabs' && (
          <GuestWorkspace
            groupLogoUrl={GROUP_LOGO_URL}
            mgmtLabel={MGMT_LABEL}
            mgmtRoleAr={MGMT_ROLE_AR}
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            onBackToHero={() => {
              setViewMode('hero');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {viewMode === 'organizer' && (
          <OrganizerDashboard
            organizerKey={organizerKey}
            groupLogoUrl={GROUP_LOGO_URL}
            partners={PARTNERS}
            venue={VENUE}
            thanks={THANKS}
            mgmtLabel={MGMT_LABEL}
            onExitToGuest={() => {
              setViewMode('hero');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {viewMode !== 'organizer' && (
          <footer
            className={`border-t border-[#D4AF37]/20 py-4 px-4 ${
              viewMode === 'guest-tabs' ? 'pb-24 md:pb-5' : ''
            }`}
          >
            <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#D4D0C5]">
              <span>© 2026 AXP Group · جميع الحقوق محفوظة</span>
              <button
                type="button"
                onClick={() => setShowPasscodeModal(true)}
                className="min-h-[44px] px-3 py-2 rounded-lg text-[#D4D0C5] hover:text-[#FFF3C4] inline-flex items-center gap-1.5 transition-colors"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>لوحة المنظمين والشاشة</span>
              </button>
            </div>
          </footer>
        )}
      </div>

      {showPasscodeModal && (
        <PasscodeModal
          onClose={() => setShowPasscodeModal(false)}
          onUnlock={(verifiedKey) => {
            setOrganizerKey(verifiedKey);
            setShowPasscodeModal(false);
            setViewMode('organizer');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}
    </div>
  );
}
