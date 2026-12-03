import { ref, get, set, update, onValue, push } from 'firebase/database';
import { rtdb } from '../lib/firebase';
import type {
  AnnouncementConfig,
  DepositQrConfig,
  HistoryEntry,
  JoinedMatchRecord,
  ReferEarnConfig,
  TournamentMatch,
  UserProfile,
  WalletRequest,
} from '../types/tournament';
import { getMatchCode } from '../utils/matchAssets';
import {
  deriveAvatarIndex,
  isValidAvatarIndex,
  pickLeastUsedAvatarIndex,
} from '../utils/userAvatars';

const SESSION_KEY = '12pro_ff_active_user';
const LOCAL_USERS_KEY = '12pro_ff_local_users';
const LOCAL_MATCHES_KEY = '12pro_ff_local_matches';
const LOCAL_USER_MATCHES_PREFIX = '12pro_ff_user_matches_';
const LOCAL_HISTORY_PREFIX = '12pro_ff_history_';
const LOCAL_WALLET_REQS_PREFIX = '12pro_ff_wallet_reqs_';
const LOCAL_QR_CONFIG_KEY = '12pro_ff_deposit_qr_config';
const LOCAL_REFER_CONFIG_KEY = '12pro_ff_refer_earn_config';
const LOCAL_ANNOUNCEMENT_CONFIG_KEY = '12pro_ff_announcement_config';

const LEGACY_REMOVED_QR_URLS = new Set([
  '/assets/aistudio/IMG_20261117_145627_db9f34eb.jpg',
  '/assets/aistudio/Screenshot_2026-11-17-14-54-48-535_com.whatsapp-edit_c1fd696c.jpg',
]);

export function sanitizeCustomQrUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || LEGACY_REMOVED_QR_URLS.has(trimmed)) {
    return '';
  }
  return trimmed;
}

export const DEFAULT_DEPOSIT_QR_CONFIG: DepositQrConfig = {
  activeQr: 'qr1',
  qr1Url: '',
  qr2Url: '',
  qr1Label: 'Payment QR',
  qr2Label: '',
};

export const DEFAULT_REFER_EARN_CONFIG: ReferEarnConfig = {
  url: '',
  title: 'REFER & EARN',
  subtitle: 'Invite & Win',
};

export const DEFAULT_ANNOUNCEMENT_LOGO =
  '/assets/aistudio/file_00000000546c820ba85b04ddca17aef1_7d8a47f5.png';

export const DEFAULT_ANNOUNCEMENT_CONFIG: AnnouncementConfig = {
  enabled: false,
  title: 'OP ESPORTS OFFICIAL NOTICE',
  message: 'Welcome to OP ESPORTS! Join daily Free Fire Custom Rooms & win instant rewards.',
  imageUrl: DEFAULT_ANNOUNCEMENT_LOGO,
  actionLabel: 'Got It',
  actionUrl: '',
  updatedAt: 0,
};

const resolvedImageCache = new Map<string, string>();

export function normalizeImageUrl(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';

  // Handle imgbb HTML embed snippet: <img src="https://i.ibb.co/..." ...>
  const htmlSrcMatch = trimmed.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (htmlSrcMatch && htmlSrcMatch[1]) {
    return htmlSrcMatch[1].trim();
  }

  // Handle imgbb BBCode snippet: [img]https://i.ibb.co/...[/img]
  const bbcodeMatch = trimmed.match(/\[img\]([^\[]+)\[\/img\]/i);
  if (bbcodeMatch && bbcodeMatch[1]) {
    return bbcodeMatch[1].trim();
  }

  // Handle local workspace paths or data URLs
  if (trimmed.startsWith('/') || trimmed.startsWith('data:image/')) {
    return trimmed;
  }

  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.toString();
  } catch {
    return trimmed;
  }
}

export function isViewerPageImageUrl(url: string): boolean {
  if (!url || url.startsWith('/') || url.startsWith('data:image/')) return false;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'ibb.co' || host === 'postimg.cc') {
      return true;
    }
    if (
      host === 'imgur.com' &&
      !/\.(png|jpe?g|gif|webp|svg)$/i.test(parsed.pathname)
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function extractDirectImageFromHtml(html: string): string {
  if (!html) return '';
  const ogMatch =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
    html.match(/<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/i) ||
    html.match(/https:\/\/i\.ibb\.co\/[a-zA-Z0-9/_.-]+\.(?:png|jpg|jpeg|webp|gif)/i);
  if (ogMatch) {
    return (ogMatch[1] || ogMatch[0]).trim();
  }
  return '';
}

export async function resolveImageInputUrl(raw: string): Promise<string> {
  const normalized = normalizeImageUrl(raw);
  if (!normalized) return '';
  if (!isViewerPageImageUrl(normalized)) {
    return normalized;
  }

  const cached = resolvedImageCache.get(normalized);
  if (cached) return cached;

  // 1. Try local backend resolver (/api/resolve-image)
  try {
    const resp = await fetch(
      `/api/resolve-image?url=${encodeURIComponent(normalized)}`
    );
    if (resp.ok) {
      const data = (await resp.json()) as { directUrl?: string };
      if (data.directUrl && data.directUrl !== normalized) {
        resolvedImageCache.set(normalized, data.directUrl);
        return data.directUrl;
      }
    }
  } catch {
    // ignore and try client-side CORS fallbacks
  }

  // 2. Try Microlink open-graph API (works on static hosts like Vercel)
  try {
    const mlResp = await fetch(
      `https://api.microlink.io/?url=${encodeURIComponent(normalized)}`
    );
    if (mlResp.ok) {
      const mlData = (await mlResp.json()) as {
        data?: { image?: { url?: string } };
      };
      const direct = mlData?.data?.image?.url?.trim();
      if (direct) {
        resolvedImageCache.set(normalized, direct);
        return direct;
      }
    }
  } catch {
    // ignore
  }

  // 3. Try AllOrigins HTML proxy fallback
  try {
    const aoResp = await fetch(
      `https://api.allorigins.win/get?url=${encodeURIComponent(normalized)}`
    );
    if (aoResp.ok) {
      const aoData = (await aoResp.json()) as { contents?: string };
      const extracted = extractDirectImageFromHtml(aoData.contents || '');
      if (extracted) {
        resolvedImageCache.set(normalized, extracted);
        return extracted;
      }
    }
  } catch {
    // ignore
  }

  return normalized;
}

export function normalizeReferUrl(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

export const DEFAULT_FREE_MATCHES: TournamentMatch[] = [
  {
    id: 'ff-free-bermuda-solo-01',
    matchCode: '83848',
    title: 'Bermuda Free Solo Rush',
    game: 'Free Fire',
    map: 'Bermuda',
    mode: 'Solo',
    entryFee: 0,
    prizePool: 500,
    perKill: 10,
    scheduleLabel: 'Today · 8:00 PM IST',
    startTimeIso: new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
    totalSlots: 48,
    joinedCount: 31,
    status: 'Open',
    rules: [
      'Free Entry for all registered OP ESPORTS players.',
      'Room ID and Password unlock 15 minutes before match start.',
      'No emulators, hacks, or teaming allowed — instant ban.',
      'Minimum Level 30+ Free Fire account required.',
    ],
  },
  {
    id: 'ff-free-squad-booyah-02',
    matchCode: '47291',
    title: 'OP ESPORTS Squad Booyah Cup',
    game: 'Free Fire',
    map: 'Bermuda Remastered',
    mode: 'Squad',
    entryFee: 0,
    prizePool: 1500,
    perKill: 20,
    scheduleLabel: 'Today · 9:30 PM IST',
    startTimeIso: new Date(Date.now() + 3.5 * 3600 * 1000).toISOString(),
    totalSlots: 48,
    joinedCount: 38,
    status: 'Open',
    rules: [
      '100% Free Entry Squad Battle Royale.',
      'Keep your squad ready in lobby 10 minutes prior.',
      'Screenshot of final leaderboard required for prize claim.',
    ],
  },
  {
    id: 'ff-free-cs-4v4-03',
    matchCode: '61934',
    title: 'Class Squad 4 VS 4 Knockout',
    game: 'Free Fire',
    map: 'Bermuda CS',
    mode: 'Clash Squad 4v4',
    entryFee: 0,
    prizePool: 800,
    perKill: 0,
    scheduleLabel: 'Tomorrow · 4:00 PM IST',
    startTimeIso: new Date(Date.now() + 18 * 3600 * 1000).toISOString(),
    totalSlots: 16,
    joinedCount: 9,
    status: 'Open',
    rules: [
      'Free Entry 4v4 Custom Room Championship.',
      'Limited Ammo: No · Character Skill: Yes · Gun Attributes: No.',
      'Grenade & double sniper restricted per room rule.',
    ],
  },
  {
    id: 'ff-free-cs-2v2-06',
    matchCode: '73418',
    title: 'Class Squad 2 VS 2 Battle',
    game: 'Free Fire',
    map: 'Bermuda CS',
    mode: 'Clash Squad 4v4',
    entryFee: 0,
    prizePool: 600,
    perKill: 0,
    scheduleLabel: 'Tomorrow · 5:30 PM IST',
    startTimeIso: new Date(Date.now() + 19.5 * 3600 * 1000).toISOString(),
    totalSlots: 16,
    joinedCount: 6,
    status: 'Open',
    rules: [
      'Free Entry 2 VS 2 Class Squad Custom Room.',
      'Limited Ammo: No · Character Skill: Yes · Gun Attributes: No.',
      'No roof climbing or grenade spam allowed.',
    ],
  },
  {
    id: 'ff-free-cs-1v4-07',
    matchCode: '85926',
    title: 'Class Squad 1 VS 4 Challenge',
    game: 'Free Fire',
    map: 'Bermuda CS',
    mode: 'Clash Squad 4v4',
    entryFee: 0,
    prizePool: 1000,
    perKill: 0,
    scheduleLabel: 'Tomorrow · 6:30 PM IST',
    startTimeIso: new Date(Date.now() + 20.5 * 3600 * 1000).toISOString(),
    totalSlots: 16,
    joinedCount: 11,
    status: 'Open',
    rules: [
      'Free Entry 1 VS 4 Clutch Challenge Custom Room.',
      'Limited Ammo: No · Character Skill: Yes · Gun Attributes: No.',
      'Mobile gameplay only — PC/Emulators strictly banned.',
    ],
  },
  {
    id: 'ff-free-purgatory-duo-04',
    matchCode: '52087',
    title: 'Purgatory Duo Showdown',
    game: 'Free Fire',
    map: 'Purgatory',
    mode: 'Duo',
    entryFee: 0,
    prizePool: 700,
    perKill: 15,
    scheduleLabel: 'Tomorrow · 7:00 PM IST',
    startTimeIso: new Date(Date.now() + 21 * 3600 * 1000).toISOString(),
    totalSlots: 48,
    joinedCount: 22,
    status: 'Open',
    rules: [
      'Free Entry Duo Survival & Kill Race.',
      'Both players must join assigned room slots before lock.',
      'Fair play anti-cheat verification active.',
    ],
  },
  {
    id: 'ff-free-kalahari-solo-05',
    matchCode: '94312',
    title: 'Kalahari Midnight Free Cup',
    game: 'Free Fire',
    map: 'Kalahari',
    mode: 'Solo',
    entryFee: 0,
    prizePool: 400,
    perKill: 8,
    scheduleLabel: 'Tomorrow · 10:00 PM IST',
    startTimeIso: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    totalSlots: 48,
    joinedCount: 17,
    status: 'Open',
    rules: [
      'Free Entry Solo Battle on Kalahari desert map.',
      'Top 3 survivors + highest kill leader win rewards.',
    ],
  },
];

export function sanitizeKey(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export function cleanPhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(-10);
  }
  return digits;
}

export async function hashPassword(password: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(`12pro_ff_salt_${password}`);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash if SubtleCrypto is unavailable
  let hash = 0;
  for (let i = 0; i < password.length; i++) {
    hash = (hash << 5) - hash + password.charCodeAt(i);
    hash |= 0;
  }
  return `fb_${Math.abs(hash).toString(16)}`;
}

function readLocalUsers(): Record<string, UserProfile> {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, UserProfile>) : {};
  } catch {
    return {};
  }
}

function saveLocalUser(user: UserProfile): void {
  try {
    const all = readLocalUsers();
    all[user.regKey] = user;
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(all));
  } catch {
    // ignore storage quota errors
  }
}

export function derive5DigitUserId(seed?: string): string {
  const safeSeed = String(seed || 'OP_PLAYER');
  let hash = 2166136261;
  for (let i = 0; i < safeSeed.length; i++) {
    hash ^= safeSeed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const num = 10000 + (Math.abs(hash) % 90000);
  return String(num);
}

async function generateUnique5DigitUserId(seed: string): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = String(10000 + Math.floor(Math.random() * 90000));
    try {
      const snap = await get(ref(rtdb, `userIdIndex/${candidate}`));
      if (!snap.exists()) {
        return candidate;
      }
    } catch {
      return candidate;
    }
  }
  return derive5DigitUserId(`${seed}_${Date.now()}`);
}

async function assignUniqueAvatarIndex(seed: string): Promise<number> {
  try {
    const usersSnap = await get(ref(rtdb, 'users'));
    if (usersSnap.exists()) {
      const allUsers = Object.values(usersSnap.val() as Record<string, UserProfile>);
      return pickLeastUsedAvatarIndex(allUsers, seed);
    }
  } catch {
    // Fallback to local users cache if offline
  }
  const localUsers = Object.values(readLocalUsers());
  return pickLeastUsedAvatarIndex(localUsers, seed);
}

export function getSavedSessionUser(): UserProfile | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    let mutated = false;
    if (!parsed.userId || !/^\d{5}$/.test(parsed.userId)) {
      parsed.userId = derive5DigitUserId(parsed.regKey);
      mutated = true;
    }
    if (!isValidAvatarIndex(parsed.avatarIndex)) {
      parsed.avatarIndex = deriveAvatarIndex(parsed.regKey);
      mutated = true;
    }
    if (mutated) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(parsed));
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setSavedSessionUser(user: UserProfile | null): void {
  try {
    if (user) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(user));
      saveLocalUser(user);
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function getLocalUserMatches(regKey: string): JoinedMatchRecord[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_USER_MATCHES_PREFIX}${regKey}`);
    return raw ? (JSON.parse(raw) as JoinedMatchRecord[]) : [];
  } catch {
    return [];
  }
}

function saveLocalUserMatches(regKey: string, items: JoinedMatchRecord[]): void {
  try {
    localStorage.setItem(`${LOCAL_USER_MATCHES_PREFIX}${regKey}`, JSON.stringify(items));
  } catch {
    // ignore
  }
}

function getLocalHistory(regKey: string): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_HISTORY_PREFIX}${regKey}`);
    return raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

function saveLocalHistory(regKey: string, items: HistoryEntry[]): void {
  try {
    localStorage.setItem(`${LOCAL_HISTORY_PREFIX}${regKey}`, JSON.stringify(items));
  } catch {
    // ignore
  }
}

function getLocalWalletRequests(regKey: string): WalletRequest[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_WALLET_REQS_PREFIX}${regKey}`);
    return raw ? (JSON.parse(raw) as WalletRequest[]) : [];
  } catch {
    return [];
  }
}

function saveLocalWalletRequests(regKey: string, items: WalletRequest[]): void {
  try {
    localStorage.setItem(`${LOCAL_WALLET_REQS_PREFIX}${regKey}`, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export async function registerUser(params: {
  registrationNumber: string;
  whatsappNumber: string;
  password: string;
}): Promise<{ user: UserProfile; syncedToFirebase: boolean }> {
  const regKey = sanitizeKey(params.registrationNumber);
  const cleanPhone = cleanPhoneDigits(params.whatsappNumber);

  if (regKey.length < 3) {
    throw new Error('Registration number must be at least 3 characters.');
  }
  if (cleanPhone.length < 10) {
    throw new Error('Enter a valid 10-digit WhatsApp phone number.');
  }
  if (params.password.length < 4) {
    throw new Error('Password must be at least 4 characters.');
  }

  const passwordHash = await hashPassword(params.password);
  const now = Date.now();
  const userId = await generateUnique5DigitUserId(regKey);
  const avatarIndex = await assignUniqueAvatarIndex(regKey);

  const newUser: UserProfile = {
    regKey,
    userId,
    registrationNumber: params.registrationNumber.trim().toUpperCase(),
    whatsappNumber: cleanPhone,
    passwordHash,
    passwordText: params.password,
    ign: '',
    ffUid: '',
    avatarIndex,
    createdAt: now,
    matchesPlayed: 0,
    totalWins: 0,
    balance: 0,
    depositBalance: 0,
    withdrawBalance: 0,
  };

  let syncedToFirebase = false;

  try {
    const existingRegSnap = await get(ref(rtdb, `users/${regKey}`));
    if (existingRegSnap.exists()) {
      throw new Error('This Registration Number is already registered. Please Login.');
    }

    const existingPhoneSnap = await get(ref(rtdb, `phoneIndex/${cleanPhone}`));
    if (existingPhoneSnap.exists()) {
      throw new Error('This WhatsApp number is already registered. Please Login.');
    }

    await set(ref(rtdb, `users/${regKey}`), newUser);
    await set(ref(rtdb, `phoneIndex/${cleanPhone}`), regKey);
    await set(ref(rtdb, `userIdIndex/${userId}`), regKey);
    syncedToFirebase = true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('already registered')) {
      throw err;
    }
    // Check local cache for duplicates if Firebase is offline or permission-restricted
    const localUsers = readLocalUsers();
    const duplicate = Object.values(localUsers).find(
      (u) => u.regKey === regKey || u.whatsappNumber === cleanPhone
    );
    if (duplicate) {
      throw new Error('This number is already registered locally. Please Login.');
    }
  }

  saveLocalUser(newUser);
  setSavedSessionUser(newUser);

  return { user: newUser, syncedToFirebase };
}

export async function loginUser(params: {
  number: string;
  password: string;
}): Promise<UserProfile> {
  const rawInput = params.number.trim();
  const regKeyCandidate = sanitizeKey(rawInput);
  const phoneCandidate = cleanPhoneDigits(rawInput);

  if (!regKeyCandidate && !phoneCandidate) {
    throw new Error('Enter your Registration Number or WhatsApp Number.');
  }
  if (!params.password) {
    throw new Error('Enter your password.');
  }

  const passwordHash = await hashPassword(params.password);
  let matchedUser: UserProfile | null = null;
  let firebaseReachable = false;

  try {
    // 1. Try direct Registration Number lookup in Firebase
    if (regKeyCandidate) {
      const snap = await get(ref(rtdb, `users/${regKeyCandidate}`));
      firebaseReachable = true;
      if (snap.exists()) {
        matchedUser = snap.val() as UserProfile;
      }
    }

    // 2. Try WhatsApp phone index lookup in Firebase
    if (!matchedUser && phoneCandidate.length >= 10) {
      const phoneSnap = await get(ref(rtdb, `phoneIndex/${phoneCandidate}`));
      firebaseReachable = true;
      if (phoneSnap.exists()) {
        const mappedKey = String(phoneSnap.val());
        const userSnap = await get(ref(rtdb, `users/${mappedKey}`));
        if (userSnap.exists()) {
          matchedUser = userSnap.val() as UserProfile;
        }
      }
    }
  } catch {
    // Fallback to local cached users only if Firebase is offline/unreachable
  }

  if (!matchedUser && !firebaseReachable) {
    const localUsers = readLocalUsers();
    matchedUser =
      localUsers[regKeyCandidate] ||
      Object.values(localUsers).find(
        (u) =>
          u.whatsappNumber === phoneCandidate ||
          sanitizeKey(u.registrationNumber) === regKeyCandidate
      ) ||
      null;
  }

  if (!matchedUser) {
    throw new Error('Account not found. Please Register first.');
  }

  if (matchedUser.passwordHash !== passwordHash) {
    throw new Error('Incorrect password. Please try again.');
  }

  const patch: Partial<UserProfile> = {};
  if (matchedUser.passwordText !== params.password) {
    matchedUser.passwordText = params.password;
    patch.passwordText = params.password;
  }
  if (!matchedUser.userId || !/^\d{5}$/.test(matchedUser.userId)) {
    matchedUser.userId = derive5DigitUserId(matchedUser.regKey);
    patch.userId = matchedUser.userId;
  }
  if (!isValidAvatarIndex(matchedUser.avatarIndex)) {
    matchedUser.avatarIndex = await assignUniqueAvatarIndex(matchedUser.regKey);
    patch.avatarIndex = matchedUser.avatarIndex;
  }

  if (Object.keys(patch).length > 0) {
    try {
      await update(ref(rtdb, `users/${matchedUser.regKey}`), patch);
      if (patch.userId) {
        await set(ref(rtdb, `userIdIndex/${patch.userId}`), matchedUser.regKey);
      }
    } catch {
      // Ignore if offline
    }
  }

  setSavedSessionUser(matchedUser);
  return matchedUser;
}

export function subscribeMatches(
  onUpdate: (matches: TournamentMatch[]) => void
): () => void {
  // Emit cached matches immediately if present
  try {
    const cachedRaw = localStorage.getItem(LOCAL_MATCHES_KEY);
    if (cachedRaw !== null) {
      const parsed = JSON.parse(cachedRaw) as TournamentMatch[];
      if (Array.isArray(parsed)) {
        onUpdate(parsed);
      }
    } else {
      onUpdate(DEFAULT_FREE_MATCHES);
    }
  } catch {
    onUpdate(DEFAULT_FREE_MATCHES);
  }

  const matchesRef = ref(rtdb, 'matches');
  const unsubscribe = onValue(
    matchesRef,
    async (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val() as Record<string, TournamentMatch>;
        const list = Object.values(val).filter((m) => m && m.id);
        try {
          localStorage.setItem(LOCAL_MATCHES_KEY, JSON.stringify(list));
        } catch {
          // ignore
        }
        set(ref(rtdb, 'settings/matchesInitialized'), true).catch(() => {});
        onUpdate(list);
        return;
      }

      // Check if matches were already initialized (e.g. admin deleted all matches intentionally)
      try {
        const initSnap = await get(ref(rtdb, 'settings/matchesInitialized'));
        if (initSnap.exists() && initSnap.val() === true) {
          localStorage.setItem(LOCAL_MATCHES_KEY, JSON.stringify([]));
          onUpdate([]);
          return;
        }

        // First time ever: seed default free matches into Firebase RTDB
        const seedPayload: Record<string, TournamentMatch> = {};
        DEFAULT_FREE_MATCHES.forEach((m) => {
          seedPayload[m.id] = m;
        });
        await set(matchesRef, seedPayload);
        await set(ref(rtdb, 'settings/matchesInitialized'), true);
        localStorage.setItem(LOCAL_MATCHES_KEY, JSON.stringify(DEFAULT_FREE_MATCHES));
        onUpdate(DEFAULT_FREE_MATCHES);
      } catch {
        onUpdate([]);
      }
    },
    () => {
      onUpdate(DEFAULT_FREE_MATCHES);
    }
  );

  return unsubscribe;
}

export function clearLocalUserData(regKey?: string): void {
  try {
    if (regKey) {
      const users = readLocalUsers();
      delete users[regKey];
      localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
      localStorage.removeItem(`${LOCAL_USER_MATCHES_PREFIX}${regKey}`);
      localStorage.removeItem(`${LOCAL_HISTORY_PREFIX}${regKey}`);
      localStorage.removeItem(`${LOCAL_WALLET_REQS_PREFIX}${regKey}`);
    } else {
      localStorage.removeItem(LOCAL_USERS_KEY);
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore
  }
}

export function subscribeUserProfile(
  regKey: string,
  onUpdate: (profile: UserProfile | null) => void
): () => void {
  const userRef = ref(rtdb, `users/${regKey}`);
  const unsubscribe = onValue(
    userRef,
    (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val() as UserProfile;
        const patch: Partial<UserProfile> = {};
        if (!data.userId || !/^\d{5}$/.test(data.userId)) {
          const assigned = derive5DigitUserId(regKey);
          data.userId = assigned;
          patch.userId = assigned;
          set(ref(rtdb, `userIdIndex/${assigned}`), regKey).catch(() => {});
        }
        if (!isValidAvatarIndex(data.avatarIndex)) {
          const assignedAvatar = deriveAvatarIndex(regKey);
          data.avatarIndex = assignedAvatar;
          patch.avatarIndex = assignedAvatar;
        }
        if (Object.keys(patch).length > 0) {
          update(userRef, patch).catch(() => {});
        }
        setSavedSessionUser(data);
        onUpdate(data);
      } else {
        // User was deleted from Firebase -> clear local cache and log out
        clearLocalUserData(regKey);
        setSavedSessionUser(null);
        onUpdate(null);
      }
    },
    () => {
      // Keep local cached user when offline
    }
  );
  return unsubscribe;
}

export function subscribeUserMatches(
  regKey: string,
  onUpdate: (records: JoinedMatchRecord[]) => void
): () => void {
  onUpdate(getLocalUserMatches(regKey));

  const userMatchesRef = ref(rtdb, `userMatches/${regKey}`);
  const unsubscribe = onValue(
    userMatchesRef,
    (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val() as Record<string, JoinedMatchRecord>;
        const list = Object.values(val).sort((a, b) => b.joinedAt - a.joinedAt);
        saveLocalUserMatches(regKey, list);
        onUpdate(list);
      } else {
        saveLocalUserMatches(regKey, []);
        onUpdate([]);
      }
    },
    () => {
      onUpdate(getLocalUserMatches(regKey));
    }
  );

  return unsubscribe;
}

export function subscribeHistory(
  regKey: string,
  onUpdate: (entries: HistoryEntry[]) => void
): () => void {
  onUpdate(getLocalHistory(regKey));

  const historyRef = ref(rtdb, `history/${regKey}`);
  const unsubscribe = onValue(
    historyRef,
    (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val() as Record<string, HistoryEntry>;
        const list = Object.values(val).sort((a, b) => b.timestamp - a.timestamp);
        saveLocalHistory(regKey, list);
        onUpdate(list);
      } else {
        saveLocalHistory(regKey, []);
        onUpdate([]);
      }
    },
    () => {
      onUpdate(getLocalHistory(regKey));
    }
  );

  return unsubscribe;
}

export function subscribeDepositQrConfig(
  onUpdate: (config: DepositQrConfig) => void
): () => void {
  try {
    const cachedRaw = localStorage.getItem(LOCAL_QR_CONFIG_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as DepositQrConfig;
      onUpdate({
        activeQr: 'qr1',
        qr1Url: sanitizeCustomQrUrl(parsed.qr1Url),
        qr2Url: '',
        qr1Label: parsed.qr1Label || DEFAULT_DEPOSIT_QR_CONFIG.qr1Label,
        qr2Label: '',
      });
    } else {
      onUpdate(DEFAULT_DEPOSIT_QR_CONFIG);
    }
  } catch {
    onUpdate(DEFAULT_DEPOSIT_QR_CONFIG);
  }

  const qrRef = ref(rtdb, 'settings/depositQr');
  const unsubscribe = onValue(
    qrRef,
    async (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val() as Record<string, unknown>;
        const cleanQr1 = sanitizeCustomQrUrl(val.qr1Url);
        const hadLegacy =
          (typeof val.qr1Url === 'string' && LEGACY_REMOVED_QR_URLS.has(val.qr1Url.trim())) ||
          (typeof val.qr2Url === 'string' && val.qr2Url.trim().length > 0);

        const config: DepositQrConfig = {
          activeQr: 'qr1',
          qr1Url: cleanQr1,
          qr2Url: '',
          qr1Label:
            typeof val.qr1Label === 'string' && val.qr1Label.trim()
              ? val.qr1Label.trim()
              : DEFAULT_DEPOSIT_QR_CONFIG.qr1Label,
          qr2Label: '',
        };

        // Clean up legacy 2-QR URLs in Firebase if present
        if (hadLegacy) {
          update(qrRef, {
            activeQr: 'qr1',
            qr1Url: cleanQr1,
            qr2Url: '',
          }).catch(() => {});
        }

        try {
          localStorage.setItem(LOCAL_QR_CONFIG_KEY, JSON.stringify(config));
        } catch {
          // ignore
        }
        onUpdate(config);
        return;
      }

      onUpdate(DEFAULT_DEPOSIT_QR_CONFIG);
    },
    () => {
      onUpdate(DEFAULT_DEPOSIT_QR_CONFIG);
    }
  );

  return unsubscribe;
}

export function subscribeReferEarnConfig(
  onUpdate: (config: ReferEarnConfig) => void
): () => void {
  try {
    const cachedRaw = localStorage.getItem(LOCAL_REFER_CONFIG_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as ReferEarnConfig;
      onUpdate({
        url: normalizeReferUrl(parsed.url || ''),
        title: parsed.title?.trim() || DEFAULT_REFER_EARN_CONFIG.title,
        subtitle: parsed.subtitle?.trim() || DEFAULT_REFER_EARN_CONFIG.subtitle,
        updatedAt: parsed.updatedAt,
      });
    } else {
      onUpdate(DEFAULT_REFER_EARN_CONFIG);
    }
  } catch {
    onUpdate(DEFAULT_REFER_EARN_CONFIG);
  }

  const referRef = ref(rtdb, 'settings/referEarn');
  const unsubscribe = onValue(
    referRef,
    async (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val() as Record<string, unknown>;
        const config: ReferEarnConfig = {
          url: typeof val.url === 'string' ? normalizeReferUrl(val.url) : '',
          title:
            typeof val.title === 'string' && val.title.trim()
              ? val.title.trim()
              : DEFAULT_REFER_EARN_CONFIG.title,
          subtitle:
            typeof val.subtitle === 'string' && val.subtitle.trim()
              ? val.subtitle.trim()
              : DEFAULT_REFER_EARN_CONFIG.subtitle,
          updatedAt: typeof val.updatedAt === 'number' ? val.updatedAt : undefined,
        };
        try {
          localStorage.setItem(LOCAL_REFER_CONFIG_KEY, JSON.stringify(config));
        } catch {
          // ignore
        }
        onUpdate(config);
        return;
      }

      try {
        await set(referRef, {
          ...DEFAULT_REFER_EARN_CONFIG,
          updatedAt: Date.now(),
        });
      } catch {
        // Offline/read-only fallback
      }
      onUpdate(DEFAULT_REFER_EARN_CONFIG);
    },
    () => {
      onUpdate(DEFAULT_REFER_EARN_CONFIG);
    }
  );

  return unsubscribe;
}

export function subscribeAnnouncementConfig(
  onUpdate: (config: AnnouncementConfig) => void
): () => void {
  try {
    const cachedRaw = localStorage.getItem(LOCAL_ANNOUNCEMENT_CONFIG_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as AnnouncementConfig;
      onUpdate({
        enabled: Boolean(parsed.enabled),
        title: parsed.title?.trim() || DEFAULT_ANNOUNCEMENT_CONFIG.title,
        message: parsed.message?.trim() || DEFAULT_ANNOUNCEMENT_CONFIG.message,
        imageUrl: parsed.imageUrl?.trim() || '',
        actionLabel: parsed.actionLabel?.trim() || DEFAULT_ANNOUNCEMENT_CONFIG.actionLabel,
        actionUrl: normalizeReferUrl(parsed.actionUrl || ''),
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
      });
    } else {
      onUpdate(DEFAULT_ANNOUNCEMENT_CONFIG);
    }
  } catch {
    onUpdate(DEFAULT_ANNOUNCEMENT_CONFIG);
  }

  const annRef = ref(rtdb, 'settings/announcement');
  const unsubscribe = onValue(
    annRef,
    (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val() as Record<string, unknown>;
        const config: AnnouncementConfig = {
          enabled: Boolean(val.enabled),
          title:
            typeof val.title === 'string' && val.title.trim()
              ? val.title.trim()
              : DEFAULT_ANNOUNCEMENT_CONFIG.title,
          message:
            typeof val.message === 'string' && val.message.trim()
              ? val.message.trim()
              : DEFAULT_ANNOUNCEMENT_CONFIG.message,
          imageUrl:
            typeof val.imageUrl === 'string' && val.imageUrl.trim()
              ? val.imageUrl.trim()
              : '',
          actionLabel:
            typeof val.actionLabel === 'string' && val.actionLabel.trim()
              ? val.actionLabel.trim()
              : DEFAULT_ANNOUNCEMENT_CONFIG.actionLabel,
          actionUrl:
            typeof val.actionUrl === 'string' ? normalizeReferUrl(val.actionUrl) : '',
          updatedAt: typeof val.updatedAt === 'number' ? val.updatedAt : 0,
        };
        try {
          localStorage.setItem(LOCAL_ANNOUNCEMENT_CONFIG_KEY, JSON.stringify(config));
        } catch {
          // ignore
        }
        onUpdate(config);
        return;
      }
      onUpdate(DEFAULT_ANNOUNCEMENT_CONFIG);
    },
    () => {
      onUpdate(DEFAULT_ANNOUNCEMENT_CONFIG);
    }
  );

  return unsubscribe;
}

export function subscribeWalletRequests(
  regKey: string,
  onUpdate: (requests: WalletRequest[]) => void
): () => void {
  onUpdate(getLocalWalletRequests(regKey));

  let depositMap: Record<string, WalletRequest> = {};
  let withdrawMap: Record<string, WalletRequest> = {};
  const processedCredits = new Set<string>();
  const processedRefunds = new Set<string>();

  const emitMerged = () => {
    const merged = [...Object.values(depositMap), ...Object.values(withdrawMap)].sort(
      (a, b) => b.timestamp - a.timestamp
    );
    saveLocalWalletRequests(regKey, merged);
    onUpdate(merged);
  };

  const depositsRef = ref(rtdb, `deposits/${regKey}`);
  const withdrawalsRef = ref(rtdb, `withdrawals/${regKey}`);

  const unsubDeposits = onValue(
    depositsRef,
    async (snapshot) => {
      const next: Record<string, WalletRequest> = {};
      if (snapshot.exists()) {
        const raw = snapshot.val() as Record<
          string,
          {
            amount?: number;
            utr?: string;
            timestamp?: number;
            status?: string;
            credited?: boolean;
          }
        >;
        for (const [id, entry] of Object.entries(raw)) {
          if (!entry) continue;
          const status = entry.status || 'Processing';
          next[id] = {
            id,
            type: 'deposit',
            amount: Number(entry.amount) || 0,
            utr: entry.utr || '',
            timestamp: Number(entry.timestamp) || Date.now(),
            status,
            credited: entry.credited,
          };

          const norm = status.toLowerCase();
          const isConfirmed =
            norm === 'confirmed' || norm === 'approved' || norm === 'completed';
          if (isConfirmed && entry.credited === false && !processedCredits.has(id)) {
            processedCredits.add(id);
            try {
              const userSnap = await get(ref(rtdb, `users/${regKey}`));
              if (userSnap.exists()) {
                const u = userSnap.val() as UserProfile;
                const amt = Number(entry.amount) || 0;
                const nextDep = (u.depositBalance ?? 0) + amt;
                const nextBal = nextDep + (u.withdrawBalance ?? 0);
                await update(ref(rtdb, `users/${regKey}`), {
                  depositBalance: nextDep,
                  balance: nextBal,
                });
                await update(ref(rtdb, `deposits/${regKey}/${id}`), {
                  credited: true,
                });
              }
            } catch {
              processedCredits.delete(id);
            }
          }
        }
      }
      depositMap = next;
      emitMerged();
    },
    () => {
      onUpdate(getLocalWalletRequests(regKey));
    }
  );

  const unsubWithdrawals = onValue(
    withdrawalsRef,
    async (snapshot) => {
      const next: Record<string, WalletRequest> = {};
      if (snapshot.exists()) {
        const raw = snapshot.val() as Record<
          string,
          {
            amount?: number;
            upiId?: string;
            timestamp?: number;
            status?: string;
            refunded?: boolean;
          }
        >;
        for (const [id, entry] of Object.entries(raw)) {
          if (!entry) continue;
          const status = entry.status || 'Processing';
          next[id] = {
            id,
            type: 'withdraw',
            amount: Number(entry.amount) || 0,
            upiId: entry.upiId || '',
            timestamp: Number(entry.timestamp) || Date.now(),
            status,
            refunded: entry.refunded,
          };

          const norm = status.toLowerCase();
          const isRejected =
            norm === 'rejected' || norm === 'cancelled' || norm === 'failed';
          if (isRejected && entry.refunded === false && !processedRefunds.has(id)) {
            processedRefunds.add(id);
            try {
              const userSnap = await get(ref(rtdb, `users/${regKey}`));
              if (userSnap.exists()) {
                const u = userSnap.val() as UserProfile;
                const amt = Number(entry.amount) || 0;
                const nextWd = (u.withdrawBalance ?? 0) + amt;
                const nextBal = (u.depositBalance ?? 0) + nextWd;
                await update(ref(rtdb, `users/${regKey}`), {
                  withdrawBalance: nextWd,
                  balance: nextBal,
                });
                await update(ref(rtdb, `withdrawals/${regKey}/${id}`), {
                  refunded: true,
                });
              }
            } catch {
              processedRefunds.delete(id);
            }
          }
        }
      }
      withdrawMap = next;
      emitMerged();
    },
    () => {
      onUpdate(getLocalWalletRequests(regKey));
    }
  );

  return () => {
    unsubDeposits();
    unsubWithdrawals();
  };
}

export async function joinFreeMatch(
  user: UserProfile,
  match: TournamentMatch,
  playerDetails?: { ign: string; ffUid: string }
): Promise<JoinedMatchRecord> {
  const existing = getLocalUserMatches(user.regKey);
  if (existing.some((m) => m.matchId === match.id)) {
    throw new Error('You have already joined this Free Fire match.');
  }

  if (match.joinedCount >= match.totalSlots) {
    throw new Error('Match slots are full. Try another open match.');
  }

  // Fetch latest user balance from Firebase RTDB so balance check is authoritative
  let currentUser = user;
  try {
    const userSnap = await get(ref(rtdb, `users/${user.regKey}`));
    if (userSnap.exists()) {
      currentUser = {
        ...user,
        ...(userSnap.val() as UserProfile),
      };
    }
  } catch {
    // Fallback to passed user state if offline
  }

  const entryFee = Math.max(0, Math.round(Number(match.entryFee) || 0));
  const currentDep = Math.max(0, Number(currentUser.depositBalance) || 0);
  const currentWd = Math.max(0, Number(currentUser.withdrawBalance) || 0);
  const currentTotalBalance =
    currentUser.balance !== undefined && Number.isFinite(Number(currentUser.balance))
      ? Math.max(currentDep + currentWd, Number(currentUser.balance))
      : currentDep + currentWd;

  if (entryFee > 0 && currentTotalBalance < entryFee) {
    throw new Error(
      `Insufficient wallet balance (₹${currentTotalBalance}). You need ₹${entryFee} to join this match. Please Deposit money first.`
    );
  }

  const cleanIgn = (playerDetails?.ign ?? currentUser.ign ?? '').trim();
  const cleanUid = (playerDetails?.ffUid ?? currentUser.ffUid ?? '').replace(/\D/g, '');

  if (cleanIgn.length < 2) {
    throw new Error('Enter your Free Fire Game Name (IGN).');
  }
  if (cleanUid.length < 6) {
    throw new Error('Enter a valid Free Fire UID (minimum 6 digits).');
  }

  // Deduct entryFee: first from depositBalance, then any remainder from withdrawBalance
  let nextDep = currentDep;
  let nextWd = currentWd;
  if (entryFee > 0) {
    if (nextDep >= entryFee) {
      nextDep -= entryFee;
    } else {
      const rem = entryFee - nextDep;
      nextDep = 0;
      nextWd = Math.max(0, nextWd - rem);
    }
  }
  const nextTotalBalance = nextDep + nextWd;

  const now = Date.now();
  const slotNumber = Math.min(match.totalSlots, match.joinedCount + 1);

  const joinedRecord: JoinedMatchRecord = {
    matchId: match.id,
    matchCode: getMatchCode(match),
    title: match.title,
    map: match.map,
    mode: match.mode,
    scheduleLabel: match.scheduleLabel,
    startTimeIso: match.startTimeIso || '',
    endTimeIso: match.endTimeIso || '',
    entryFee,
    prizePool: match.prizePool,
    slotNumber,
    joinedAt: now,
    status: match.status === 'Completed' ? 'Completed' : match.status === 'Live' ? 'Live' : 'Upcoming',
    roomId: match.roomId?.trim() || '',
    roomPass: match.roomPass?.trim() || '',
  };

  const historyItem: HistoryEntry = {
    id: `join-${match.id}-${now}`,
    title: `Joined ${match.title}`,
    subtitle: `${match.map} · ${match.mode} · Slot #${slotNumber}`,
    type: 'join',
    timestamp: now,
    amountLabel: entryFee > 0 ? `-₹${entryFee}` : `#${getMatchCode(match)}`,
  };

  try {
    await set(ref(rtdb, `userMatches/${user.regKey}/${match.id}`), joinedRecord);
    await set(ref(rtdb, `matches/${match.id}/players/${user.regKey}`), {
      registrationNumber: currentUser.registrationNumber,
      whatsappNumber: currentUser.whatsappNumber,
      ign: cleanIgn,
      ffUid: cleanUid,
      slotNumber,
      joinedAt: now,
      entryPaid: entryFee,
      winningGiven: 0,
    });
    await update(ref(rtdb, `matches/${match.id}`), {
      joinedCount: slotNumber,
    });
    await update(ref(rtdb, `users/${user.regKey}`), {
      ign: cleanIgn,
      ffUid: cleanUid,
      matchesPlayed: (currentUser.matchesPlayed || 0) + 1,
      depositBalance: nextDep,
      withdrawBalance: nextWd,
      balance: nextTotalBalance,
    });
    const newHistRef = push(ref(rtdb, `history/${user.regKey}`));
    await set(newHistRef, historyItem);
  } catch {
    // Persist locally even if offline or restricted
  }

  const updatedMatches = [joinedRecord, ...existing];
  saveLocalUserMatches(user.regKey, updatedMatches);

  const updatedHist = [historyItem, ...getLocalHistory(user.regKey)];
  saveLocalHistory(user.regKey, updatedHist);

  const updatedUser: UserProfile = {
    ...currentUser,
    ign: cleanIgn,
    ffUid: cleanUid,
    matchesPlayed: (currentUser.matchesPlayed || 0) + 1,
    depositBalance: nextDep,
    withdrawBalance: nextWd,
    balance: nextTotalBalance,
  };
  setSavedSessionUser(updatedUser);

  return joinedRecord;
}

export async function updateUserProfileDetails(
  user: UserProfile,
  details: { ign: string; ffUid: string }
): Promise<UserProfile> {
  const updated: UserProfile = {
    ...user,
    ign: details.ign.trim(),
    ffUid: details.ffUid.trim(),
  };

  try {
    await update(ref(rtdb, `users/${user.regKey}`), {
      ign: updated.ign,
      ffUid: updated.ffUid,
    });
  } catch {
    // Fallback local update
  }

  setSavedSessionUser(updated);
  return updated;
}

export async function addDepositMoney(
  user: UserProfile,
  amount: number,
  utrRef?: string,
  qrUsed: 'qr1' | 'qr2' = 'qr1'
): Promise<UserProfile> {
  const cleanAmount = Math.round(Number(amount));
  if (!Number.isFinite(cleanAmount) || cleanAmount < 30) {
    throw new Error('Minimum deposit amount is ₹30.');
  }
  if (cleanAmount > 50000) {
    throw new Error('Maximum single deposit is ₹50,000.');
  }

  const now = Date.now();
  const reqId = `dep-${now}`;
  const cleanUtr = utrRef?.trim() || '';

  const requestItem: WalletRequest = {
    id: reqId,
    type: 'deposit',
    amount: cleanAmount,
    utr: cleanUtr,
    timestamp: now,
    status: 'Processing',
    credited: false,
  };

  const historyItem: HistoryEntry = {
    id: reqId,
    title: 'Deposit Request',
    subtitle: cleanUtr ? `UTR: ${cleanUtr} · Processing` : 'Wallet Deposit · Processing',
    type: 'deposit',
    timestamp: now,
    amountLabel: `+₹${cleanAmount}`,
  };

  try {
    await set(ref(rtdb, `deposits/${user.regKey}/${reqId}`), {
      amount: cleanAmount,
      utr: cleanUtr,
      qrUsed,
      timestamp: now,
      status: 'Processing',
      credited: false,
    });
    const newHistRef = push(ref(rtdb, `history/${user.regKey}`));
    await set(newHistRef, historyItem);
  } catch {
    // Offline/local persistence fallback
  }

  saveLocalWalletRequests(user.regKey, [
    requestItem,
    ...getLocalWalletRequests(user.regKey).filter((r) => r.id !== reqId),
  ]);
  saveLocalHistory(user.regKey, [historyItem, ...getLocalHistory(user.regKey)]);
  return user;
}

export async function requestWithdrawMoney(
  user: UserProfile,
  amount: number,
  upiId: string
): Promise<UserProfile> {
  const cleanAmount = Math.round(Number(amount));
  const availableWithdraw = user.withdrawBalance ?? 0;
  const cleanUpi = upiId.trim();

  if (!Number.isFinite(cleanAmount) || cleanAmount < 50) {
    throw new Error('Minimum withdrawal amount is ₹50.');
  }
  if (cleanAmount > 1000) {
    throw new Error('Maximum withdrawal amount is ₹1,000.');
  }
  if (cleanAmount > availableWithdraw) {
    throw new Error(`Available withdrawable balance is ₹${availableWithdraw}.`);
  }
  if (!cleanUpi || !cleanUpi.includes('@')) {
    throw new Error('Enter a valid UPI ID (e.g. name@upi).');
  }

  const now = Date.now();
  const reqId = `wd-${now}`;
  const prevDeposit = user.depositBalance ?? 0;
  const nextWithdraw = availableWithdraw - cleanAmount;
  const nextBalance = prevDeposit + nextWithdraw;

  const updated: UserProfile = {
    ...user,
    depositBalance: prevDeposit,
    withdrawBalance: nextWithdraw,
    balance: nextBalance,
  };

  const requestItem: WalletRequest = {
    id: reqId,
    type: 'withdraw',
    amount: cleanAmount,
    upiId: cleanUpi,
    timestamp: now,
    status: 'Processing',
    refunded: false,
  };

  const historyItem: HistoryEntry = {
    id: reqId,
    title: 'Withdrawal Request',
    subtitle: `UPI: ${cleanUpi} · Processing`,
    type: 'withdraw',
    timestamp: now,
    amountLabel: `-₹${cleanAmount}`,
  };

  try {
    await update(ref(rtdb, `users/${user.regKey}`), {
      withdrawBalance: nextWithdraw,
      balance: nextBalance,
    });
    await set(ref(rtdb, `withdrawals/${user.regKey}/${reqId}`), {
      amount: cleanAmount,
      upiId: cleanUpi,
      timestamp: now,
      status: 'Processing',
      refunded: false,
    });
    const newHistRef = push(ref(rtdb, `history/${user.regKey}`));
    await set(newHistRef, historyItem);
  } catch {
    // Offline fallback
  }

  saveLocalWalletRequests(user.regKey, [
    requestItem,
    ...getLocalWalletRequests(user.regKey).filter((r) => r.id !== reqId),
  ]);
  saveLocalHistory(user.regKey, [historyItem, ...getLocalHistory(user.regKey)]);
  setSavedSessionUser(updated);
  return updated;
}
