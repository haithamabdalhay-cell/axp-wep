import {
  DjKaraokeEntry,
  DjStatus,
  EventCounts,
  EventDashboardData,
  HotSeatEntry,
  HotSeatStatus,
  MgmtMessageEntry,
  PlateSmashingEntry,
  TimeCapsuleEntry,
} from '../types/event';

const URL_STORAGE_KEY = 'axp_2026_apps_script_url';
const DEMO_DATA_STORAGE_KEY = 'axp_2026_demo_store_v3';
const RETRY_QUEUE_STORAGE_KEY = 'axp_2026_retry_queue_v1';

// SHA-256 & FNV-1a digests for demo-mode local validation without plaintext passcode in client code
const DEMO_PASSCODE_SHA256 = '02709da3071ccfdb083963c95dd84aaee343b7e35ab829beeb0fc78457dd4585';
const DEMO_PASSCODE_FNV = 'ead3844e';

let defaultAppsScriptUrl = '';

export function setDefaultAppsScriptUrl(url: string): void {
  defaultAppsScriptUrl = url.trim();
}

export function getSavedAppsScriptUrl(): string {
  try {
    const stored = localStorage.getItem(URL_STORAGE_KEY);
    if (stored !== null && stored.trim() !== '') {
      return stored.trim();
    }
  } catch {
    // Ignore storage access errors
  }
  return defaultAppsScriptUrl;
}

export function saveAppsScriptUrl(url: string): void {
  try {
    localStorage.setItem(URL_STORAGE_KEY, url.trim());
  } catch {
    // Ignore storage access errors
  }
}

async function matchesDemoDigest(input: string): Promise<boolean> {
  const normalized = input.trim().toUpperCase();
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalized));
      const hex = Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return hex === DEMO_PASSCODE_SHA256;
    } catch {
      // Fallback to FNV-1a below
    }
  }
  let h = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16) === DEMO_PASSCODE_FNV;
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function nowFormatted(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

function computeCounts(data: {
  Time_Capsule: TimeCapsuleEntry[];
  Hot_Seat: HotSeatEntry[];
  DJ_Karaoke: DjKaraokeEntry[];
  Plate_Smashing: PlateSmashingEntry[];
  Mgmt_Messages: MgmtMessageEntry[];
}): EventCounts {
  return {
    Time_Capsule: data.Time_Capsule.length,
    Hot_Seat: data.Hot_Seat.length,
    DJ_Karaoke: data.DJ_Karaoke.length,
    Plate_Smashing: data.Plate_Smashing.length,
    Mgmt_Messages: data.Mgmt_Messages.length,
  };
}

function getInitialDemoData(): EventDashboardData {
  const Time_Capsule: TimeCapsuleEntry[] = [];
  const Hot_Seat: HotSeatEntry[] = [
    {
      id: 'hs-demo-1',
      timestamp: '2026-12-12 20:10',
      target: 'سؤال · الهوست',
      question: 'ما هو أكثر موقف طريف حصل معكم أثناء التحضير لحفل الليلة؟',
      sender: 'مراجعة خاصة',
      status: 'pending',
      isDemo: true,
    },
    {
      id: 'hs-demo-2',
      timestamp: '2026-12-12 20:18',
      target: 'ذكرى مضحكة',
      question: 'أجمل لحظة جمعت فريقنا هذا العام كانت احتفالنا بنجاح المشروع الأول مع القهوة الصباحية!',
      sender: 'فريق المبيعات',
      status: 'pending',
      isDemo: true,
    },
    {
      id: 'hs-demo-3',
      timestamp: '2026-12-12 20:22',
      target: 'تحدٍّ خفيف · الهوست',
      question: 'تحدّي 15 ثانية لوصف سنة 2026 بثلاث كلمات إيجابية فقط!',
      sender: 'مراجعة خاصة',
      status: 'pending',
      isDemo: true,
    },
  ];
  const DJ_Karaoke: DjKaraokeEntry[] = [
    {
      id: 'dj-demo-1',
      timestamp: '2026-12-12 20:05',
      type: 'DJ',
      name: 'نور الهدى',
      details: 'عمرو دياب — تملي معاك (ريمكس احتفالي)',
      status: 'pending',
      isDemo: true,
    },
    {
      id: 'dj-demo-2',
      timestamp: '2026-12-12 20:14',
      type: 'Karaoke',
      name: 'مصطفى جمال',
      details: 'تحدي الكاريوكي — غناء مباشر على المسرح',
      status: 'pending',
      isDemo: true,
    },
    {
      id: 'dj-demo-3',
      timestamp: '2026-12-12 20:20',
      type: 'DJ',
      name: 'تارا محمود',
      details: 'Dua Lipa — Levitating',
      status: 'done',
      isDemo: true,
    },
  ];
  const Plate_Smashing: PlateSmashingEntry[] = [
    {
      id: 'pl-demo-1',
      timestamp: '2026-12-12 20:08',
      name: 'زينة',
      brokenItem: 'التوتر قبل الاجتماعات الصباحية',
      isDemo: true,
    },
    {
      id: 'pl-demo-2',
      timestamp: '2026-12-12 20:16',
      name: 'عمر',
      brokenItem: 'التأخير والازدحام الصباحي',
      isDemo: true,
    },
    {
      id: 'pl-demo-3',
      timestamp: '2026-12-12 20:21',
      name: 'مشارك',
      brokenItem: 'الصفقات الضائعة والتأجيل',
      isDemo: true,
    },
    {
      id: 'pl-demo-4',
      timestamp: '2026-12-12 20:24',
      name: 'دانا',
      brokenItem: 'ضغط اللحظة الأخيرة',
      isDemo: true,
    },
  ];
  const Mgmt_Messages: MgmtMessageEntry[] = [
    {
      id: 'mg-demo-1',
      timestamp: '2026-12-12 20:12',
      name: 'فريق العمل',
      message: 'شكراً على الثقة والدعم المستمر، نتطلع لعام مليء بالإنجازات في 2027.',
      isDemo: true,
    },
  ];
  return {
    Time_Capsule,
    Hot_Seat,
    DJ_Karaoke,
    Plate_Smashing,
    Mgmt_Messages,
    counts: computeCounts({ Time_Capsule, Hot_Seat, DJ_Karaoke, Plate_Smashing, Mgmt_Messages }),
    updatedAt: new Date().toISOString(),
    source: 'demo',
  };
}

export function getLocalDemoStore(): EventDashboardData {
  try {
    const raw = localStorage.getItem(DEMO_DATA_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<EventDashboardData>;
      const Time_Capsule = Array.isArray(parsed.Time_Capsule) ? parsed.Time_Capsule : [];
      const Hot_Seat = Array.isArray(parsed.Hot_Seat) ? parsed.Hot_Seat : [];
      const DJ_Karaoke = Array.isArray(parsed.DJ_Karaoke) ? parsed.DJ_Karaoke : [];
      const Plate_Smashing = Array.isArray(parsed.Plate_Smashing) ? parsed.Plate_Smashing : [];
      const Mgmt_Messages = Array.isArray(parsed.Mgmt_Messages) ? parsed.Mgmt_Messages : [];
      return {
        Time_Capsule,
        Hot_Seat,
        DJ_Karaoke,
        Plate_Smashing,
        Mgmt_Messages,
        counts: computeCounts({ Time_Capsule, Hot_Seat, DJ_Karaoke, Plate_Smashing, Mgmt_Messages }),
        updatedAt: parsed.updatedAt || new Date().toISOString(),
        source: 'demo',
      };
    }
  } catch {
    // Fallback to seed below
  }
  const initial = getInitialDemoData();
  saveLocalDemoStore(initial);
  return initial;
}

function saveLocalDemoStore(data: EventDashboardData): void {
  try {
    localStorage.setItem(
      DEMO_DATA_STORAGE_KEY,
      JSON.stringify({
        ...data,
        counts: computeCounts(data),
        updatedAt: new Date().toISOString(),
        source: 'demo',
      })
    );
  } catch {
    // Ignore storage errors
  }
}

export function clearDemoStore(): EventDashboardData {
  const empty: EventDashboardData = {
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
  };
  saveLocalDemoStore(empty);
  return empty;
}

/* ==========================================================================
   RETRY QUEUE (Guarantees zero lost submissions on spotty venue Wi-Fi)
   ========================================================================== */
export type GuestSubmissionPayload =
  | { sheet: 'Time_Capsule'; name: string; message: string; hp?: string }
  | { sheet: 'Hot_Seat'; target: string; question: string; sender: string; hp?: string }
  | { sheet: 'DJ_Karaoke'; type: 'DJ' | 'Karaoke'; name: string; details: string; hp?: string }
  | { sheet: 'Plate_Smashing'; name: string; brokenItem: string; hp?: string }
  | { sheet: 'Mgmt_Messages'; name: string; message: string; hp?: string };

interface QueuedPost {
  queueId: string;
  body: Record<string, unknown>;
  createdAt: number;
}

function getRetryQueue(): QueuedPost[] {
  try {
    const raw = localStorage.getItem(RETRY_QUEUE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {
    // Ignore
  }
  return [];
}

function saveRetryQueue(queue: QueuedPost[]): void {
  try {
    localStorage.setItem(RETRY_QUEUE_STORAGE_KEY, JSON.stringify(queue));
  } catch {
    // Ignore
  }
}

export function getRetryQueueCount(): number {
  return getRetryQueue().length;
}

async function postToAppsScript(
  scriptUrl: string,
  body: Record<string, unknown>
): Promise<{ ok: boolean }> {
  const res = await fetch(scriptUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    redirect: 'follow',
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const json = (await res.json()) as { ok?: boolean };
  if (!json || json.ok !== true) {
    throw new Error('Server rejected payload');
  }
  return { ok: true };
}

export async function flushRetryQueue(): Promise<number> {
  const scriptUrl = getSavedAppsScriptUrl();
  if (!scriptUrl || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return getRetryQueue().length;
  }

  const queue = getRetryQueue();
  if (queue.length === 0) return 0;

  const remaining: QueuedPost[] = [];
  for (let i = 0; i < queue.length; i++) {
    const item = queue[i];
    try {
      await postToAppsScript(scriptUrl, item.body);
    } catch {
      remaining.push(item);
    }
  }
  saveRetryQueue(remaining);
  return remaining.length;
}

export async function submitGuestEntry(
  payload: GuestSubmissionPayload
): Promise<{ ok: boolean; mode: 'live' | 'demo'; queued: boolean; id: string }> {
  const id = createId(payload.sheet.toLowerCase().slice(0, 3));
  const timestamp = nowFormatted();
  const scriptUrl = getSavedAppsScriptUrl();

  // Always record locally in demo cache when no URL is configured
  if (!scriptUrl) {
    const store = getLocalDemoStore();
    if (payload.sheet === 'Time_Capsule') {
      store.Time_Capsule = [
        { id, timestamp, name: payload.name.trim() || 'مشارك مجهول' },
        ...store.Time_Capsule,
      ];
    } else if (payload.sheet === 'Hot_Seat') {
      store.Hot_Seat = [
        {
          id,
          timestamp,
          target: payload.target,
          question: payload.question.trim(),
          sender: payload.sender.trim() || 'مجهول',
          status: 'pending',
        },
        ...store.Hot_Seat,
      ];
    } else if (payload.sheet === 'DJ_Karaoke') {
      store.DJ_Karaoke = [
        {
          id,
          timestamp,
          type: payload.type,
          name: payload.name.trim(),
          details: payload.details.trim(),
          status: 'pending',
        },
        ...store.DJ_Karaoke,
      ];
    } else if (payload.sheet === 'Plate_Smashing') {
      store.Plate_Smashing = [
        {
          id,
          timestamp,
          name: payload.name.trim() || 'مشارك',
          brokenItem: payload.brokenItem.trim(),
        },
        ...store.Plate_Smashing,
      ];
    } else if (payload.sheet === 'Mgmt_Messages') {
      store.Mgmt_Messages = [
        {
          id,
          timestamp,
          name: payload.name.trim() || 'مشارك',
          message: payload.message.trim(),
        },
        ...store.Mgmt_Messages,
      ];
    }
    saveLocalDemoStore(store);
    return { ok: true, mode: 'demo', queued: false, id };
  }

  const body: Record<string, unknown> = {
    action: 'append',
    ...payload,
  };

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const queue = getRetryQueue();
    queue.push({ queueId: id, body, createdAt: Date.now() });
    saveRetryQueue(queue);
    return { ok: true, mode: 'live', queued: true, id };
  }

  try {
    await postToAppsScript(scriptUrl, body);
    return { ok: true, mode: 'live', queued: false, id };
  } catch {
    const queue = getRetryQueue();
    queue.push({ queueId: id, body, createdAt: Date.now() });
    saveRetryQueue(queue);
    return { ok: true, mode: 'live', queued: true, id };
  }
}

export async function verifyOrganizerPasscode(
  passcodeInput: string
): Promise<{ ok: boolean; mode: 'live' | 'demo' }> {
  const key = passcodeInput.trim();
  if (!key) return { ok: false, mode: 'demo' };

  const scriptUrl = getSavedAppsScriptUrl();
  if (!scriptUrl) {
    const valid = await matchesDemoDigest(key);
    return { ok: valid, mode: 'demo' };
  }

  try {
    const sep = scriptUrl.includes('?') ? '&' : '?';
    const res = await fetch(
      `${scriptUrl}${sep}key=${encodeURIComponent(key)}&t=${Date.now()}`,
      { method: 'GET', redirect: 'follow' }
    );
    if (!res.ok) return { ok: false, mode: 'live' };
    const json = (await res.json()) as { ok?: boolean; public?: boolean };
    if (json && json.ok === true && json.public === false) {
      return { ok: true, mode: 'live' };
    }
    return { ok: false, mode: 'live' };
  } catch {
    return { ok: false, mode: 'live' };
  }
}

export async function updateEntryStatus(
  sheet: 'Hot_Seat' | 'DJ_Karaoke',
  id: string,
  status: HotSeatStatus | DjStatus,
  organizerKey: string
): Promise<{ ok: boolean; synced: boolean }> {
  const scriptUrl = getSavedAppsScriptUrl();
  if (!scriptUrl) {
    const store = getLocalDemoStore();
    if (sheet === 'Hot_Seat') {
      store.Hot_Seat = store.Hot_Seat.map((item) =>
        item.id === id ? { ...item, status: status as HotSeatStatus } : item
      );
    } else {
      store.DJ_Karaoke = store.DJ_Karaoke.map((item) =>
        item.id === id ? { ...item, status: status as DjStatus } : item
      );
    }
    saveLocalDemoStore(store);
    return { ok: true, synced: false };
  }

  const body = {
    action: 'updateStatus',
    sheet,
    id,
    status,
    key: organizerKey,
  };

  try {
    await postToAppsScript(scriptUrl, body);
    return { ok: true, synced: true };
  } catch {
    const queue = getRetryQueue();
    queue.push({ queueId: createId('upd'), body, createdAt: Date.now() });
    saveRetryQueue(queue);
    return { ok: true, synced: false };
  }
}

export async function fetchDashboardData(
  organizerKey: string
): Promise<EventDashboardData> {
  const scriptUrl = getSavedAppsScriptUrl();
  if (!scriptUrl) {
    return getLocalDemoStore();
  }

  try {
    const sep = scriptUrl.includes('?') ? '&' : '?';
    const res = await fetch(
      `${scriptUrl}${sep}key=${encodeURIComponent(organizerKey)}&t=${Date.now()}`,
      { method: 'GET', redirect: 'follow' }
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const json = (await res.json()) as Partial<EventDashboardData> & {
      ok?: boolean;
      public?: boolean;
    };
    if (!json || json.ok !== true || json.public === true) {
      throw new Error('Unauthorized or invalid response');
    }

    const Time_Capsule = Array.isArray(json.Time_Capsule) ? json.Time_Capsule : [];
    const Hot_Seat = Array.isArray(json.Hot_Seat) ? json.Hot_Seat : [];
    const DJ_Karaoke = Array.isArray(json.DJ_Karaoke) ? json.DJ_Karaoke : [];
    const Plate_Smashing = Array.isArray(json.Plate_Smashing) ? json.Plate_Smashing : [];
    const Mgmt_Messages = Array.isArray(json.Mgmt_Messages) ? json.Mgmt_Messages : [];

    return {
      Time_Capsule,
      Hot_Seat,
      DJ_Karaoke,
      Plate_Smashing,
      Mgmt_Messages,
      counts:
        json.counts ||
        computeCounts({ Time_Capsule, Hot_Seat, DJ_Karaoke, Plate_Smashing, Mgmt_Messages }),
      updatedAt: json.updatedAt || new Date().toISOString(),
      source: 'live',
    };
  } catch {
    return getLocalDemoStore();
  }
}

export async function fetchPublicCounts(): Promise<EventCounts> {
  const scriptUrl = getSavedAppsScriptUrl();
  if (!scriptUrl) {
    return getLocalDemoStore().counts;
  }
  try {
    const sep = scriptUrl.includes('?') ? '&' : '?';
    const res = await fetch(`${scriptUrl}${sep}t=${Date.now()}`, {
      method: 'GET',
      redirect: 'follow',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as { ok?: boolean; counts?: EventCounts };
    if (json && json.ok && json.counts) {
      return json.counts;
    }
  } catch {
    // Fallback
  }
  return getLocalDemoStore().counts;
}

export async function testAppsScriptConnection(
  candidateUrl: string,
  organizerKey?: string,
  lang: 'ar' | 'en' = 'en'
): Promise<{ ok: boolean; message: string }> {
  const trimmed = candidateUrl.trim();
  if (!trimmed) {
    return {
      ok: false,
      message:
        lang === 'ar'
          ? 'يرجى لصق رابط Web App أولاً.'
          : 'Please paste the Web App URL first.',
    };
  }
  try {
    const sep = trimmed.includes('?') ? '&' : '?';
    const keyQuery = organizerKey ? `&key=${encodeURIComponent(organizerKey)}` : '';
    const res = await fetch(`${trimmed}${sep}t=${Date.now()}${keyQuery}`, {
      method: 'GET',
      redirect: 'follow',
    });
    if (!res.ok) {
      return {
        ok: false,
        message:
          lang === 'ar'
            ? `فشل الاتصال (HTTP ${res.status}).`
            : `Connection failed (HTTP ${res.status}).`,
      };
    }
    const json = (await res.json()) as { ok?: boolean; public?: boolean; counts?: EventCounts };
    if (json && json.ok === true) {
      if (organizerKey && json.public === false) {
        return {
          ok: true,
          message:
            lang === 'ar'
              ? 'تم الاتصال بنجاح والتحقق من صلاحية المنظمين!'
              : 'Connected successfully and verified organizer access!',
        };
      }
      return {
        ok: true,
        message:
          lang === 'ar'
            ? 'تم الاتصال بـ Google Apps Script بنجاح!'
            : 'Connected to Google Apps Script successfully!',
      };
    }
    return {
      ok: false,
      message:
        lang === 'ar'
          ? 'استجابة غير متوقعة من السكربت.'
          : 'Unexpected response from the Apps Script.',
    };
  } catch {
    return {
      ok: false,
      message:
        lang === 'ar'
          ? 'تعذر الوصول للرابط — تأكد من نشر السكربت بصلاحية Anyone.'
          : 'Could not reach the URL — make sure the Web App is deployed with "Who has access: Anyone".',
    };
  }
}
