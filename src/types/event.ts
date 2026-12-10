export type GuestTabId = 'capsule' | 'hotseat' | 'dj' | 'plates' | 'mgmt';

export type OrganizerMode = 'skala' | 'dalia' | 'bigscreen';

export type BigScreenSubMode = 'wall' | 'reception' | 'thanks' | 'finale';

export type HotSeatStatus = 'pending' | 'done' | 'skipped';
export type DjStatus = 'pending' | 'done';

export interface PartnerLogoConfig {
  id: string;
  label: string;
  url: string;
  filter: string;
  w: number;
  aspect: string;
  imgWidth: string;
  marginLeft: string;
  marginTop: string;
}

export interface VenueLogoConfig {
  nameAr: string;
  nameEn: string;
}

export interface ThanksConfig {
  enabled: boolean;
  lineAr: string;
  lineEn: string;
  names: Array<{ name: string; role: string }>;
}

export interface TimeCapsuleEntry {
  id: string;
  timestamp: string;
  name: string;
  message?: string; // Only present in local demo cache; NEVER sent by server API
  isDemo?: boolean;
}

export interface HotSeatEntry {
  id: string;
  timestamp: string;
  target: string;
  question: string;
  sender: string;
  status: HotSeatStatus;
  isDemo?: boolean;
}

export interface DjKaraokeEntry {
  id: string;
  timestamp: string;
  type: 'DJ' | 'Karaoke';
  name: string;
  details: string;
  status: DjStatus;
  isDemo?: boolean;
}

export interface PlateSmashingEntry {
  id: string;
  timestamp: string;
  name: string;
  brokenItem: string;
  isDemo?: boolean;
}

export interface MgmtMessageEntry {
  id: string;
  timestamp: string;
  name: string;
  message: string;
  isDemo?: boolean;
}

export interface EventCounts {
  Time_Capsule: number;
  Hot_Seat: number;
  DJ_Karaoke: number;
  Plate_Smashing: number;
  Mgmt_Messages: number;
}

export interface EventDashboardData {
  Time_Capsule: TimeCapsuleEntry[];
  Hot_Seat: HotSeatEntry[];
  DJ_Karaoke: DjKaraokeEntry[];
  Plate_Smashing: PlateSmashingEntry[];
  Mgmt_Messages: MgmtMessageEntry[];
  counts: EventCounts;
  updatedAt: string;
  source: 'live' | 'demo';
}

export const GOOGLE_SHEET_ID = '1gbX4kiWzQUyol1M4eBXd_KYMv0kUdPxh3KP63LQgtCY';
export const GOOGLE_SHEET_EDIT_URL = `https://docs.google.com/spreadsheets/d/${GOOGLE_SHEET_ID}/edit?usp=sharing`;

export const HOT_SEAT_TARGETS = [
  'للهوست سكالا (Skala)',
  'للمدراء بشكل عام',
  'Kak Sivar',
  'Ms. Noora',
  'Kak Mohammed',
  'Ms. Marwa',
  'Rebaz Mohsin',
  'Kak Shalaw',
  'Mr. Yousif',
] as const;
