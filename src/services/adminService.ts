import { ref, get, set, update, remove, onValue, push } from 'firebase/database';
import { rtdb } from '../lib/firebase';
import type {
  AdminDepositRecord,
  AdminPermissionKey,
  AdminWithdrawalRecord,
  AnnouncementConfig,
  DepositQrConfig,
  HistoryEntry,
  MatchMode,
  MatchPlayerRecord,
  ReferEarnConfig,
  SubAdminAccount,
  TournamentMatch,
  UserProfile,
} from '../types/tournament';
import { getMatchCode } from '../utils/matchAssets';
import {
  DEFAULT_ANNOUNCEMENT_CONFIG,
  DEFAULT_REFER_EARN_CONFIG,
  cleanPhoneDigits,
  derive5DigitUserId,
  hashPassword,
  normalizeReferUrl,
  resolveImageInputUrl,
} from './tournamentService';

export function subscribeAllUsers(
  onUpdate: (users: Record<string, UserProfile>) => void
): () => void {
  const usersRef = ref(rtdb, 'users');
  return onValue(
    usersRef,
    (snapshot) => {
      if (snapshot.exists()) {
        const raw = snapshot.val() as Record<string, Partial<UserProfile> | null>;
        const normalized: Record<string, UserProfile> = {};
        if (raw && typeof raw === 'object') {
          for (const [key, val] of Object.entries(raw)) {
            if (!val || typeof val !== 'object') continue;
            const regKey = String(val.regKey || key);
            const dep = Number(val.depositBalance) || 0;
            const wd = Number(val.withdrawBalance) || 0;
            const bal =
              val.balance !== undefined && Number.isFinite(Number(val.balance))
                ? Number(val.balance)
                : dep + wd;
            normalized[regKey] = {
              regKey,
              userId: val.userId || derive5DigitUserId(regKey),
              registrationNumber: String(val.registrationNumber || regKey),
              whatsappNumber: String(val.whatsappNumber || ''),
              passwordHash: String(val.passwordHash || ''),
              passwordText: val.passwordText ? String(val.passwordText) : undefined,
              ign: String(val.ign || ''),
              ffUid: String(val.ffUid || ''),
              avatarIndex: typeof val.avatarIndex === 'number' ? val.avatarIndex : undefined,
              createdAt: Number(val.createdAt) || 0,
              matchesPlayed: Number(val.matchesPlayed) || 0,
              totalWins: Number(val.totalWins) || 0,
              depositBalance: dep,
              withdrawBalance: wd,
              balance: bal,
            };
          }
        }
        onUpdate(normalized);
      } else {
        onUpdate({});
      }
    },
    () => onUpdate({})
  );
}

export function subscribeAllDeposits(
  onUpdate: (items: AdminDepositRecord[]) => void
): () => void {
  const depositsRef = ref(rtdb, 'deposits');
  return onValue(
    depositsRef,
    (snapshot) => {
      const list: AdminDepositRecord[] = [];
      if (snapshot.exists()) {
        const byUser = snapshot.val() as Record<
          string,
          Record<
            string,
            {
              amount?: number;
              utr?: string;
              qrUsed?: 'qr1' | 'qr2';
              timestamp?: number;
              status?: string;
              credited?: boolean;
            }
          >
        >;
        for (const [regKey, entries] of Object.entries(byUser)) {
          if (!entries || typeof entries !== 'object') continue;
          for (const [id, entry] of Object.entries(entries)) {
            if (!entry) continue;
            list.push({
              id,
              regKey,
              amount: Number(entry.amount) || 0,
              utr: entry.utr || '',
              qrUsed: entry.qrUsed === 'qr2' ? 'qr2' : 'qr1',
              timestamp: Number(entry.timestamp) || Date.now(),
              status: entry.status || 'Processing',
              credited: entry.credited,
            });
          }
        }
      }
      list.sort((a, b) => b.timestamp - a.timestamp);
      onUpdate(list);
    },
    () => onUpdate([])
  );
}

export function subscribeAllWithdrawals(
  onUpdate: (items: AdminWithdrawalRecord[]) => void
): () => void {
  const withdrawalsRef = ref(rtdb, 'withdrawals');
  return onValue(
    withdrawalsRef,
    (snapshot) => {
      const list: AdminWithdrawalRecord[] = [];
      if (snapshot.exists()) {
        const byUser = snapshot.val() as Record<
          string,
          Record<
            string,
            {
              amount?: number;
              upiId?: string;
              timestamp?: number;
              status?: string;
              refunded?: boolean;
            }
          >
        >;
        for (const [regKey, entries] of Object.entries(byUser)) {
          if (!entries || typeof entries !== 'object') continue;
          for (const [id, entry] of Object.entries(entries)) {
            if (!entry) continue;
            list.push({
              id,
              regKey,
              amount: Number(entry.amount) || 0,
              upiId: entry.upiId || '',
              timestamp: Number(entry.timestamp) || Date.now(),
              status: entry.status || 'Processing',
              refunded: entry.refunded,
            });
          }
        }
      }
      list.sort((a, b) => b.timestamp - a.timestamp);
      onUpdate(list);
    },
    () => onUpdate([])
  );
}

export function subscribeMatchPlayers(
  matchId: string,
  onUpdate: (players: MatchPlayerRecord[]) => void
): () => void {
  const playersRef = ref(rtdb, `matches/${matchId}/players`);
  return onValue(
    playersRef,
    (snapshot) => {
      const list: MatchPlayerRecord[] = [];
      if (snapshot.exists()) {
        const val = snapshot.val() as Record<string, Omit<MatchPlayerRecord, 'regKey'>>;
        for (const [regKey, p] of Object.entries(val)) {
          if (!p) continue;
          list.push({
            regKey,
            registrationNumber: p.registrationNumber || '',
            whatsappNumber: p.whatsappNumber || '',
            ign: p.ign || '',
            ffUid: p.ffUid || '',
            slotNumber: Number(p.slotNumber) || 0,
            joinedAt: Number(p.joinedAt) || 0,
            entryPaid: typeof p.entryPaid === 'number' ? p.entryPaid : undefined,
            winningGiven: Number(p.winningGiven) || 0,
          });
        }
      }
      list.sort((a, b) => a.slotNumber - b.slotNumber);
      onUpdate(list);
    },
    () => onUpdate([])
  );
}

export function subscribeAllMatchPlayersMap(
  onUpdate: (byMatchId: Record<string, MatchPlayerRecord[]>) => void
): () => void {
  let fromMatches: Record<string, Record<string, MatchPlayerRecord>> = {};
  let fromUserMatches: Record<string, Record<string, MatchPlayerRecord>> = {};

  const emitMerged = () => {
    const allMatchIds = new Set<string>([
      ...Object.keys(fromMatches),
      ...Object.keys(fromUserMatches),
    ]);
    const result: Record<string, MatchPlayerRecord[]> = {};
    for (const matchId of allMatchIds) {
      const mergedByReg: Record<string, MatchPlayerRecord> = {
        ...(fromUserMatches[matchId] || {}),
      };
      const directMap = fromMatches[matchId] || {};
      for (const [regKey, rec] of Object.entries(directMap)) {
        const prev = mergedByReg[regKey];
        mergedByReg[regKey] = {
          ...prev,
          ...rec,
          ign: rec.ign || prev?.ign || '',
          ffUid: rec.ffUid || prev?.ffUid || '',
          entryPaid:
            rec.entryPaid !== undefined ? rec.entryPaid : prev?.entryPaid,
          winningGiven: Number(rec.winningGiven ?? prev?.winningGiven ?? 0),
        };
      }
      const list = Object.values(mergedByReg).sort(
        (a, b) => (a.slotNumber || 999) - (b.slotNumber || 999)
      );
      result[matchId] = list;
    }
    onUpdate(result);
  };

  const unsubMatches = onValue(
    ref(rtdb, 'matches'),
    (snapshot) => {
      const next: Record<string, Record<string, MatchPlayerRecord>> = {};
      if (snapshot.exists()) {
        const raw = snapshot.val() as Record<
          string,
          {
            entryFee?: number;
            players?: Record<string, Partial<MatchPlayerRecord>>;
          }
        >;
        if (raw && typeof raw === 'object') {
          for (const [matchId, matchObj] of Object.entries(raw)) {
            if (!matchObj || !matchObj.players || typeof matchObj.players !== 'object') {
              continue;
            }
            next[matchId] = {};
            const defaultFee = Math.max(0, Number(matchObj.entryFee) || 0);
            for (const [regKey, p] of Object.entries(matchObj.players)) {
              if (!p || typeof p !== 'object') continue;
              next[matchId][regKey] = {
                regKey,
                registrationNumber: String(p.registrationNumber || regKey),
                whatsappNumber: String(p.whatsappNumber || ''),
                ign: String(p.ign || ''),
                ffUid: String(p.ffUid || ''),
                slotNumber: Number(p.slotNumber) || 1,
                joinedAt: Number(p.joinedAt) || 0,
                entryPaid:
                  typeof p.entryPaid === 'number' ? p.entryPaid : defaultFee,
                winningGiven: Number(p.winningGiven) || 0,
              };
            }
          }
        }
      }
      fromMatches = next;
      emitMerged();
    },
    () => {
      fromMatches = {};
      emitMerged();
    }
  );

  const unsubUserMatches = onValue(
    ref(rtdb, 'userMatches'),
    (snapshot) => {
      const next: Record<string, Record<string, MatchPlayerRecord>> = {};
      if (snapshot.exists()) {
        const raw = snapshot.val() as Record<
          string,
          Record<
            string,
            {
              slotNumber?: number;
              joinedAt?: number;
              entryFee?: number;
            }
          >
        >;
        if (raw && typeof raw === 'object') {
          for (const [regKey, matchesByUser] of Object.entries(raw)) {
            if (!matchesByUser || typeof matchesByUser !== 'object') continue;
            for (const [matchId, jm] of Object.entries(matchesByUser)) {
              if (!jm || typeof jm !== 'object') continue;
              if (!next[matchId]) next[matchId] = {};
              next[matchId][regKey] = {
                regKey,
                registrationNumber: regKey,
                whatsappNumber: '',
                ign: '',
                ffUid: '',
                slotNumber: Number(jm.slotNumber) || 1,
                joinedAt: Number(jm.joinedAt) || 0,
                entryPaid:
                  typeof jm.entryFee === 'number' ? jm.entryFee : undefined,
                winningGiven: 0,
              };
            }
          }
        }
      }
      fromUserMatches = next;
      emitMerged();
    },
    () => {
      fromUserMatches = {};
      emitMerged();
    }
  );

  return () => {
    unsubMatches();
    unsubUserMatches();
  };
}

export async function createAdminMatch(params: {
  title: string;
  map: string;
  mode: MatchMode;
  bannerUrl?: string;
  entryFee: number;
  prizePool: number;
  perKill: number;
  scheduleLabel: string;
  startTimeIso?: string;
  endTimeIso?: string;
  totalSlots: number;
  joinedCount?: number;
  roomId?: string;
  roomPass?: string;
  matchCode?: string;
  rules: string[];
}): Promise<TournamentMatch> {
  const now = Date.now();
  const modeSlug = params.mode.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const id = `ff-${modeSlug}-${now}`;
  const generatedCode = String(Math.floor(10000 + (now % 90000)));
  const cleanCode = params.matchCode?.replace(/^#/, '').trim() || generatedCode;
  const totalSlots = Math.max(2, Math.round(Number(params.totalSlots) || 48));
  const joinedCount = Math.min(
    totalSlots,
    Math.max(0, Math.round(Number(params.joinedCount) || 0))
  );

  const newMatch: TournamentMatch = {
    id,
    matchCode: cleanCode,
    title: params.title.trim(),
    game: 'Free Fire',
    map: params.map.trim(),
    mode: params.mode,
    bannerUrl: params.bannerUrl?.trim() || '',
    entryFee: Math.max(0, Math.round(Number(params.entryFee) || 0)),
    prizePool: Math.max(0, Math.round(Number(params.prizePool) || 0)),
    perKill: Math.max(0, Math.round(Number(params.perKill) || 0)),
    scheduleLabel: params.scheduleLabel.trim() || 'Today · 9:00 PM IST',
    startTimeIso: params.startTimeIso?.trim() || new Date(now + 3600 * 1000).toISOString(),
    endTimeIso: params.endTimeIso?.trim() || '',
    totalSlots,
    joinedCount,
    status: 'Open',
    roomId: params.roomId?.trim() || '',
    roomPass: params.roomPass?.trim() || '',
    rules: params.rules.filter((r) => r.trim().length > 0),
  };

  await set(ref(rtdb, `matches/${id}`), newMatch);
  await set(ref(rtdb, 'settings/matchesInitialized'), true).catch(() => {});
  return newMatch;
}

export async function updateAdminMatch(
  match: TournamentMatch,
  updates: Partial<TournamentMatch>
): Promise<void> {
  const payload: Record<string, unknown> = { ...updates };
  if (typeof updates.matchCode === 'string') {
    payload.matchCode = updates.matchCode.replace(/^#/, '').trim() || getMatchCode(match);
  }

  await update(ref(rtdb, `matches/${match.id}`), payload);

  // Sync Room ID, Room Password, schedule, and prizes to all joined players' My Match records
  const playerSyncFields: Record<string, unknown> = {};
  if (updates.roomId !== undefined) playerSyncFields.roomId = updates.roomId;
  if (updates.roomPass !== undefined) playerSyncFields.roomPass = updates.roomPass;
  if (updates.scheduleLabel !== undefined) playerSyncFields.scheduleLabel = updates.scheduleLabel;
  if (updates.startTimeIso !== undefined) playerSyncFields.startTimeIso = updates.startTimeIso;
  if (updates.endTimeIso !== undefined) playerSyncFields.endTimeIso = updates.endTimeIso;
  if (updates.title !== undefined) playerSyncFields.title = updates.title;
  if (updates.prizePool !== undefined) playerSyncFields.prizePool = updates.prizePool;
  if (updates.entryFee !== undefined) playerSyncFields.entryFee = updates.entryFee;
  if (updates.status !== undefined) {
    playerSyncFields.status =
      updates.status === 'Open' ? 'Upcoming' : updates.status;
  }

  if (Object.keys(playerSyncFields).length > 0) {
    const playersSnap = await get(ref(rtdb, `matches/${match.id}/players`));
    if (playersSnap.exists()) {
      const players = playersSnap.val() as Record<string, unknown>;
      await Promise.all(
        Object.keys(players).map((regKey) =>
          update(ref(rtdb, `userMatches/${regKey}/${match.id}`), playerSyncFields).catch(() => {})
        )
      );
    }
  }
}

export async function deleteAdminMatch(matchId: string): Promise<void> {
  await set(ref(rtdb, 'settings/matchesInitialized'), true).catch(() => {});
  await remove(ref(rtdb, `matches/${matchId}`));
}

export async function deleteAllAdminMatches(): Promise<void> {
  await set(ref(rtdb, 'settings/matchesInitialized'), true).catch(() => {});
  await remove(ref(rtdb, 'matches'));
}

export async function confirmDepositRequest(item: AdminDepositRecord): Promise<void> {
  const depRef = ref(rtdb, `deposits/${item.regKey}/${item.id}`);
  const depSnap = await get(depRef);
  const current = depSnap.exists()
    ? (depSnap.val() as { credited?: boolean; amount?: number })
    : null;

  const alreadyCredited = current?.credited === true;
  const amount = Number(current?.amount ?? item.amount) || 0;

  if (!alreadyCredited && amount > 0) {
    const userRef = ref(rtdb, `users/${item.regKey}`);
    const userSnap = await get(userRef);
    if (userSnap.exists()) {
      const u = userSnap.val() as UserProfile;
      const nextDep = (u.depositBalance ?? 0) + amount;
      const nextBal = nextDep + (u.withdrawBalance ?? 0);
      await update(userRef, {
        depositBalance: nextDep,
        balance: nextBal,
      });
    }

    const histItem: HistoryEntry = {
      id: `dep-ok-${Date.now()}`,
      title: 'Deposit Success',
      subtitle: item.utr ? `UTR: ${item.utr} · Confirmed` : 'Wallet Deposit Confirmed',
      type: 'deposit',
      timestamp: Date.now(),
      amountLabel: `+₹${amount}`,
    };
    const newHistRef = push(ref(rtdb, `history/${item.regKey}`));
    await set(newHistRef, histItem);
  }

  await update(depRef, {
    status: 'Confirmed',
    credited: true,
    confirmedAt: Date.now(),
  });
}

export async function rejectDepositRequest(item: AdminDepositRecord): Promise<void> {
  await update(ref(rtdb, `deposits/${item.regKey}/${item.id}`), {
    status: 'Rejected',
    rejectedAt: Date.now(),
  });
}

export async function confirmWithdrawalRequest(item: AdminWithdrawalRecord): Promise<void> {
  await update(ref(rtdb, `withdrawals/${item.regKey}/${item.id}`), {
    status: 'Confirmed',
    confirmedAt: Date.now(),
  });

  const histItem: HistoryEntry = {
    id: `wd-ok-${Date.now()}`,
    title: 'Withdrawal Confirmed',
    subtitle: `UPI: ${item.upiId} · Paid`,
    type: 'withdraw',
    timestamp: Date.now(),
    amountLabel: `-₹${item.amount}`,
  };
  const newHistRef = push(ref(rtdb, `history/${item.regKey}`));
  await set(newHistRef, histItem);
}

export async function rejectWithdrawalRequest(item: AdminWithdrawalRecord): Promise<void> {
  const wdRef = ref(rtdb, `withdrawals/${item.regKey}/${item.id}`);
  const wdSnap = await get(wdRef);
  const current = wdSnap.exists()
    ? (wdSnap.val() as { refunded?: boolean; amount?: number })
    : null;

  const alreadyRefunded = current?.refunded === true;
  const amount = Number(current?.amount ?? item.amount) || 0;

  if (!alreadyRefunded && amount > 0) {
    const userRef = ref(rtdb, `users/${item.regKey}`);
    const userSnap = await get(userRef);
    if (userSnap.exists()) {
      const u = userSnap.val() as UserProfile;
      const nextWd = (u.withdrawBalance ?? 0) + amount;
      const nextBal = (u.depositBalance ?? 0) + nextWd;
      await update(userRef, {
        withdrawBalance: nextWd,
        balance: nextBal,
      });
    }

    const histItem: HistoryEntry = {
      id: `wd-ref-${Date.now()}`,
      title: 'Withdrawal Refunded',
      subtitle: `UPI: ${item.upiId} · Rejected & Refunded`,
      type: 'deposit',
      timestamp: Date.now(),
      amountLabel: `+₹${amount}`,
    };
    const newHistRef = push(ref(rtdb, `history/${item.regKey}`));
    await set(newHistRef, histItem);
  }

  await update(wdRef, {
    status: 'Rejected',
    refunded: true,
    rejectedAt: Date.now(),
  });
}

export async function updateDepositQrConfig(
  updates: Partial<DepositQrConfig>
): Promise<void> {
  await update(ref(rtdb, 'settings/depositQr'), {
    ...updates,
    updatedAt: Date.now(),
  });
}

export async function updateReferEarnConfig(
  updates: Partial<ReferEarnConfig>
): Promise<ReferEarnConfig> {
  const rawUrl = (updates.url ?? '').trim();
  const cleanUrl = rawUrl ? normalizeReferUrl(rawUrl) : '';
  if (rawUrl && !cleanUrl) {
    throw new Error('Enter a valid link URL (e.g. https://example.com/refer).');
  }

  const payload: ReferEarnConfig = {
    url: cleanUrl,
    title: (updates.title ?? '').trim() || DEFAULT_REFER_EARN_CONFIG.title,
    subtitle: (updates.subtitle ?? '').trim() || DEFAULT_REFER_EARN_CONFIG.subtitle,
    updatedAt: Date.now(),
  };

  await update(ref(rtdb, 'settings/referEarn'), payload);
  return payload;
}

export async function updateAnnouncementConfig(
  updates: Partial<AnnouncementConfig>
): Promise<AnnouncementConfig> {
  const rawActionUrl = (updates.actionUrl ?? '').trim();
  const cleanActionUrl = rawActionUrl ? normalizeReferUrl(rawActionUrl) : '';
  if (rawActionUrl && !cleanActionUrl) {
    throw new Error('Enter a valid action link URL (e.g. https://t.me/channel).');
  }

  const resolvedImgUrl = await resolveImageInputUrl(updates.imageUrl ?? '');

  const payload: AnnouncementConfig = {
    enabled: Boolean(updates.enabled),
    title: (updates.title ?? '').trim() || DEFAULT_ANNOUNCEMENT_CONFIG.title,
    message: (updates.message ?? '').trim() || DEFAULT_ANNOUNCEMENT_CONFIG.message,
    imageUrl: resolvedImgUrl,
    actionLabel: (updates.actionLabel ?? '').trim() || DEFAULT_ANNOUNCEMENT_CONFIG.actionLabel,
    actionUrl: cleanActionUrl,
    updatedAt: Date.now(),
  };

  await update(ref(rtdb, 'settings/announcement'), payload);
  return payload;
}

export async function creditPlayerWinnings(
  regKey: string,
  amount: number,
  note?: string
): Promise<void> {
  const cleanAmt = Math.round(Number(amount));
  if (!Number.isFinite(cleanAmt) || cleanAmt <= 0) {
    throw new Error('Enter a valid winning amount greater than ₹0.');
  }

  const userRef = ref(rtdb, `users/${regKey}`);
  const userSnap = await get(userRef);
  if (!userSnap.exists()) {
    throw new Error('Player account not found.');
  }

  const u = userSnap.val() as UserProfile;
  const nextWd = (u.withdrawBalance ?? 0) + cleanAmt;
  const nextBal = (u.depositBalance ?? 0) + nextWd;

  await update(userRef, {
    withdrawBalance: nextWd,
    balance: nextBal,
    totalWins: (u.totalWins || 0) + 1,
  });

  const histItem: HistoryEntry = {
    id: `win-${Date.now()}`,
    title: note?.trim() || 'Match Winning Credited',
    subtitle: 'Added to Withdrawable Balance',
    type: 'deposit',
    timestamp: Date.now(),
    amountLabel: `+₹${cleanAmt}`,
  };
  const newHistRef = push(ref(rtdb, `history/${regKey}`));
  await set(newHistRef, histItem);
}

export async function adjustMatchPlayerWinBalance(params: {
  matchId: string;
  matchTitle: string;
  regKey: string;
  deltaAmount: number; // positive to credit (+), negative to deduct (-)
}): Promise<{ newWinningGiven: number; newTotalBalance: number }> {
  const delta = Math.round(Number(params.deltaAmount));
  if (!Number.isFinite(delta) || delta === 0) {
    throw new Error('Enter an amount greater than ₹0.');
  }

  const userRef = ref(rtdb, `users/${params.regKey}`);
  const userSnap = await get(userRef);
  if (!userSnap.exists()) {
    throw new Error('Player account not found in database.');
  }

  const u = userSnap.val() as UserProfile;
  let nextDep = Math.max(0, Number(u.depositBalance) || 0);
  let nextWd = Math.max(0, Number(u.withdrawBalance) || 0);
  let nextWins = Math.max(0, Number(u.totalWins) || 0);

  if (delta > 0) {
    nextWd += delta;
    nextWins += 1;
  } else {
    const deduct = Math.abs(delta);
    if (nextWd >= deduct) {
      nextWd -= deduct;
    } else {
      const rem = deduct - nextWd;
      nextWd = 0;
      nextDep = Math.max(0, nextDep - rem);
    }
  }

  const nextTotalBal = nextDep + nextWd;

  await update(userRef, {
    depositBalance: nextDep,
    withdrawBalance: nextWd,
    balance: nextTotalBal,
    totalWins: nextWins,
  });

  // Update winningGiven on matches/${matchId}/players/${regKey}
  const matchPlayerRef = ref(rtdb, `matches/${params.matchId}/players/${params.regKey}`);
  const mpSnap = await get(matchPlayerRef);
  const currentWinningGiven = mpSnap.exists()
    ? Number((mpSnap.val() as { winningGiven?: number })?.winningGiven) || 0
    : 0;
  const nextWinningGiven = Math.max(0, currentWinningGiven + delta);

  await update(matchPlayerRef, {
    winningGiven: nextWinningGiven,
  });

  const histItem: HistoryEntry = {
    id: `gamewin-${Date.now()}`,
    title:
      delta > 0
        ? `GAME WIN Prize · ${params.matchTitle}`
        : `Balance Adjusted · ${params.matchTitle}`,
    subtitle:
      delta > 0
        ? 'Winning credited by Admin to Withdrawable Wallet'
        : 'Wallet balance adjusted by Admin',
    type: delta > 0 ? 'reward' : 'withdraw',
    timestamp: Date.now(),
    amountLabel: delta > 0 ? `+₹${delta}` : `-₹${Math.abs(delta)}`,
  };
  const newHistRef = push(ref(rtdb, `history/${params.regKey}`));
  await set(newHistRef, histItem);

  return {
    newWinningGiven: nextWinningGiven,
    newTotalBalance: nextTotalBal,
  };
}

export async function updateAdminUserProfile(
  regKey: string,
  params: {
    ign: string;
    ffUid: string;
    registrationNumber: string;
    whatsappNumber: string;
    depositBalance: number;
    withdrawBalance: number;
    matchesPlayed: number;
    totalWins: number;
    newPassword?: string;
  }
): Promise<void> {
  const userRef = ref(rtdb, `users/${regKey}`);
  const userSnap = await get(userRef);
  const existing = userSnap.exists() ? (userSnap.val() as Partial<UserProfile>) : {};

  const dep = Math.max(0, Math.round(Number(params.depositBalance) || 0));
  const wd = Math.max(0, Math.round(Number(params.withdrawBalance) || 0));
  const totalBalance = dep + wd;
  const cleanPhone =
    cleanPhoneDigits(params.whatsappNumber) || params.whatsappNumber.trim();

  const updates: Record<string, unknown> = {
    regKey,
    userId: existing.userId || derive5DigitUserId(regKey),
    ign: params.ign.trim(),
    ffUid: params.ffUid.trim(),
    registrationNumber: params.registrationNumber.trim().toUpperCase() || regKey,
    whatsappNumber: cleanPhone,
    depositBalance: dep,
    withdrawBalance: wd,
    balance: totalBalance,
    matchesPlayed: Math.max(0, Math.round(Number(params.matchesPlayed) || 0)),
    totalWins: Math.max(0, Math.round(Number(params.totalWins) || 0)),
  };

  if (params.newPassword && params.newPassword.trim().length > 0) {
    const cleanPass = params.newPassword.trim();
    if (cleanPass.length < 4) {
      throw new Error('Password must be at least 4 characters.');
    }
    updates.passwordHash = await hashPassword(cleanPass);
    updates.passwordText = cleanPass;
  }

  await update(userRef, updates);

  if (cleanPhone && cleanPhone.length >= 10) {
    if (existing.whatsappNumber && existing.whatsappNumber !== cleanPhone) {
      await remove(ref(rtdb, `phoneIndex/${existing.whatsappNumber}`)).catch(() => {});
    }
    await set(ref(rtdb, `phoneIndex/${cleanPhone}`), regKey).catch(() => {});
  }
}

export async function deleteAdminUser(user: UserProfile): Promise<void> {
  const regKey = user.regKey;
  if (!regKey) return;
  await Promise.all([
    remove(ref(rtdb, `users/${regKey}`)),
    user.whatsappNumber
      ? remove(ref(rtdb, `phoneIndex/${user.whatsappNumber}`)).catch(() => {})
      : Promise.resolve(),
    user.userId
      ? remove(ref(rtdb, `userIdIndex/${user.userId}`)).catch(() => {})
      : Promise.resolve(),
    remove(ref(rtdb, `userMatches/${regKey}`)).catch(() => {}),
    remove(ref(rtdb, `history/${regKey}`)).catch(() => {}),
    remove(ref(rtdb, `deposits/${regKey}`)).catch(() => {}),
    remove(ref(rtdb, `withdrawals/${regKey}`)).catch(() => {}),
  ]);
}

export async function deleteAllAdminUsers(): Promise<void> {
  await Promise.all([
    remove(ref(rtdb, 'users')),
    remove(ref(rtdb, 'phoneIndex')).catch(() => {}),
    remove(ref(rtdb, 'userIdIndex')).catch(() => {}),
    remove(ref(rtdb, 'userMatches')).catch(() => {}),
    remove(ref(rtdb, 'history')).catch(() => {}),
    remove(ref(rtdb, 'deposits')).catch(() => {}),
    remove(ref(rtdb, 'withdrawals')).catch(() => {}),
    remove(ref(rtdb, 'walletRequests')).catch(() => {}),
  ]);

  try {
    const matchesSnap = await get(ref(rtdb, 'matches'));
    if (matchesSnap.exists()) {
      const raw = matchesSnap.val() as Record<string, unknown>;
      for (const mId of Object.keys(raw || {})) {
        await remove(ref(rtdb, `matches/${mId}/players`)).catch(() => {});
        await update(ref(rtdb, `matches/${mId}`), { joinedCount: 0 }).catch(() => {});
      }
    }
    await set(ref(rtdb, 'settings/dataPurgeTimestamp'), Date.now()).catch(() => {});
  } catch {
    // ignore
  }
}

export function subscribeAdminAccounts(
  onUpdate: (accounts: SubAdminAccount[]) => void
): () => void {
  const adminsRef = ref(rtdb, 'adminAccounts');
  return onValue(
    adminsRef,
    (snapshot) => {
      const list: SubAdminAccount[] = [];
      if (snapshot.exists()) {
        const raw = snapshot.val() as Record<string, Partial<SubAdminAccount> | null>;
        if (raw && typeof raw === 'object') {
          for (const [key, item] of Object.entries(raw)) {
            if (!item || typeof item !== 'object' || !item.username) continue;
            const perms = Array.isArray(item.permissions)
              ? (item.permissions.filter(Boolean) as AdminPermissionKey[])
              : (['matches'] as AdminPermissionKey[]);
            list.push({
              id: String(item.id || key),
              username: String(item.username).trim(),
              password: String(item.password || ''),
              roleLabel: String(item.roleLabel || 'Sub Admin'),
              permissions: perms.length > 0 ? perms : ['matches'],
              createdAt: Number(item.createdAt) || Date.now(),
              updatedAt: Number(item.updatedAt) || Date.now(),
            });
          }
        }
      }
      list.sort((a, b) => b.createdAt - a.createdAt);
      onUpdate(list);
    },
    () => onUpdate([])
  );
}

export async function saveSubAdminAccount(params: {
  id?: string;
  username: string;
  password: string;
  roleLabel?: string;
  permissions: AdminPermissionKey[];
}): Promise<SubAdminAccount> {
  const cleanUser = params.username.trim();
  const cleanPass = params.password.trim();
  if (cleanUser.length < 3) {
    throw new Error('Admin username must be at least 3 characters.');
  }
  if (cleanUser.toLowerCase() === 'manoj123') {
    throw new Error('This username is reserved for Master Super Admin.');
  }
  if (cleanPass.length < 4) {
    throw new Error('Admin password must be at least 4 characters.');
  }
  const uniquePerms = Array.from(new Set(params.permissions));
  if (uniquePerms.length === 0) {
    throw new Error('Select at least 1 section permission to grant access.');
  }

  const now = Date.now();
  const id =
    params.id ||
    `admin-${cleanUser.toLowerCase().replace(/[^a-z0-9]+/g, '')}-${now}`;

  const account: SubAdminAccount = {
    id,
    username: cleanUser,
    password: cleanPass,
    roleLabel: params.roleLabel?.trim() || 'Sub Admin',
    permissions: uniquePerms,
    createdAt: now,
    updatedAt: now,
  };

  await set(ref(rtdb, `adminAccounts/${id}`), account);
  return account;
}

export async function deleteSubAdminAccount(id: string): Promise<void> {
  if (!id) return;
  await remove(ref(rtdb, `adminAccounts/${id}`));
}


