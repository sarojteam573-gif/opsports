import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Gamepad2,
  Home,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  Minus,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  Trash2,
  Trophy,
  UserCog,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AdminDepositRecord,
  AdminPermissionKey,
  AdminWithdrawalRecord,
  AnnouncementConfig,
  DepositQrConfig,
  MatchMode,
  MatchPlayerRecord,
  ReferEarnConfig,
  SubAdminAccount,
  TournamentMatch,
  UserProfile,
} from '../types/tournament';
import {
  adjustMatchPlayerWinBalance,
  confirmDepositRequest,
  confirmWithdrawalRequest,
  createAdminMatch,
  creditPlayerWinnings,
  deleteAdminMatch,
  deleteAdminUser,
  deleteAllAdminMatches,
  deleteAllAdminUsers,
  deleteSubAdminAccount,
  rejectDepositRequest,
  rejectWithdrawalRequest,
  saveSubAdminAccount,
  subscribeAdminAccounts,
  subscribeAllDeposits,
  subscribeAllMatchPlayersMap,
  subscribeAllUsers,
  subscribeAllWithdrawals,
  subscribeMatchPlayers,
  updateAdminMatch,
  updateAdminUserProfile,
  updateAnnouncementConfig,
  updateDepositQrConfig,
  updateReferEarnConfig,
} from '../services/adminService';
import {
  DEFAULT_ANNOUNCEMENT_CONFIG,
  DEFAULT_ANNOUNCEMENT_LOGO,
  DEFAULT_REFER_EARN_CONFIG,
  derive5DigitUserId,
  isViewerPageImageUrl,
  normalizeImageUrl,
  normalizeReferUrl,
  resolveImageInputUrl,
  sanitizeCustomQrUrl,
  subscribeMatches,
} from '../services/tournamentService';
import {
  MATCH_LOGO_OPTIONS,
  getMatchCode,
  getMatchModeBanner,
} from '../utils/matchAssets';
import { playErrorSound, playNavSound, playSuccessSound, playTapSound } from '../utils/sound';
import { ReferEarnBanner } from './ReferEarnBanner';
import { AnnouncementModal } from './AnnouncementModal';

const ADMIN_AUTH_KEY = '12pro_ff_admin_session';
const ADMIN_SESSION_USER_KEY = '12pro_ff_admin_user';
const ADMIN_USERNAME = 'manoj123';
const ADMIN_PASSWORD = 'saroj123';

type AdminTab = AdminPermissionKey;

const ALL_ADMIN_PERMISSIONS: Array<{
  id: AdminPermissionKey;
  label: string;
  description: string;
}> = [
  {
    id: 'home',
    label: 'Home (Today Deposit & Withdrawal)',
    description: 'View Today Deposit, Today Withdrawal & daily summary dashboard',
  },
  {
    id: 'matches',
    label: 'Matches Control',
    description: 'Create, edit, delete matches & send Room ID/Pass',
  },
  {
    id: 'game-win',
    label: 'GAME WIN',
    description: 'View match players, total entry collection & send + / - win prizes',
  },
  {
    id: 'deposits',
    label: 'Deposits Approval',
    description: 'Confirm or reject player deposit requests',
  },
  {
    id: 'withdrawals',
    label: 'Withdrawals Payout',
    description: 'Confirm or reject player withdrawal requests',
  },
  {
    id: 'qr',
    label: 'QR Settings',
    description: 'Switch active UPI QR 1 / QR 2 codes',
  },
  {
    id: 'refer',
    label: 'Refer & Earn Link',
    description: 'Update Refer & Earn banner link and text',
  },
  {
    id: 'announcement',
    label: 'Announcement Popup',
    description: 'Publish live website open popup notices',
  },
  {
    id: 'players',
    label: 'Players & Balances',
    description: 'View/edit user balance, phone, password & delete users',
  },
  {
    id: 'admin-users',
    label: 'Admin Users (Staff)',
    description: 'Create sub-admin passwords & manage permissions',
  },
];

interface AdminPanelProps {
  depositQrConfig: DepositQrConfig;
  referEarnConfig: ReferEarnConfig;
  announcementConfig: AnnouncementConfig;
  onExitAdmin: () => void;
}

const MATCH_MODES: MatchMode[] = ['Solo', 'Duo', 'Squad', 'Clash Squad 4v4'];
const MAP_OPTIONS = [
  'Bermuda',
  'Bermuda Remastered',
  'Purgatory',
  'Kalahari',
  'Alpine',
  'Bermuda CS',
];

const DEFAULT_RULES = [
  'Mobile gameplay only — PC/Emulators strictly banned.',
  'Room ID and Password unlock 15 minutes before match start.',
  'No hacks, mod menu, panel, or teaming allowed — instant ban.',
  'Minimum Level 30+ Free Fire account required.',
];

function formatTs(ts: number): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return 'Recent';
  }
}

function normalizeStatus(raw: string): 'processing' | 'confirmed' | 'rejected' {
  const s = (raw || '').toLowerCase();
  if (s === 'confirmed' || s === 'credited' || s === 'completed' || s === 'approved') {
    return 'confirmed';
  }
  if (s === 'rejected' || s === 'cancelled' || s === 'failed') {
    return 'rejected';
  }
  return 'processing';
}

function toDateTimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  const dt = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

function isTodayTimestamp(ts: number): boolean {
  if (!ts || !Number.isFinite(ts)) return false;
  try {
    const itemDate = new Date(ts);
    const now = new Date();
    return (
      itemDate.getFullYear() === now.getFullYear() &&
      itemDate.getMonth() === now.getMonth() &&
      itemDate.getDate() === now.getDate()
    );
  } catch {
    return false;
  }
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  depositQrConfig,
  referEarnConfig,
  announcementConfig,
  onExitAdmin,
}) => {
  const [authenticated, setAuthenticated] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(ADMIN_AUTH_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [loggedInAdminUser, setLoggedInAdminUser] = useState<string>(() => {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_USER_KEY) || ADMIN_USERNAME;
    } catch {
      return ADMIN_USERNAME;
    }
  });
  const [subAdmins, setSubAdmins] = useState<SubAdminAccount[]>([]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  // Sub-Admin Creation / Edit Form State
  const [editingSubAdminId, setEditingSubAdminId] = useState<string | null>(null);
  const [subAdminUsername, setSubAdminUsername] = useState('');
  const [subAdminPassword, setSubAdminPassword] = useState('');
  const [subAdminRoleLabel, setSubAdminRoleLabel] = useState('Sub Admin');
  const [subAdminPerms, setSubAdminPerms] = useState<AdminPermissionKey[]>([
    'home',
    'matches',
    'deposits',
    'withdrawals',
  ]);
  const [deleteSubAdminConfirmId, setDeleteSubAdminConfirmId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('home');
  const [showAdminMenu, setShowAdminMenu] = useState(false);
  const [matches, setMatches] = useState<TournamentMatch[]>([]);
  const [allMatchPlayersMap, setAllMatchPlayersMap] = useState<
    Record<string, MatchPlayerRecord[]>
  >({});
  const [usersMap, setUsersMap] = useState<Record<string, UserProfile>>({});
  const [deposits, setDeposits] = useState<AdminDepositRecord[]>([]);
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawalRecord[]>([]);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  // GAME WIN state
  const [gameWinFilter, setGameWinFilter] = useState<'all' | 'room-sent' | 'with-players'>('all');
  const [gameWinSearch, setGameWinSearch] = useState('');
  const [gameWinAmounts, setGameWinAmounts] = useState<Record<string, string>>({});

  // Filters
  const [matchModeFilter, setMatchModeFilter] = useState<
    'All' | 'Better Royal Game' | 'Class Squad' | MatchMode
  >('All');
  const [depositFilter, setDepositFilter] = useState<'all' | 'processing' | 'confirmed' | 'rejected'>('all');
  const [withdrawFilter, setWithdrawFilter] = useState<'all' | 'processing' | 'confirmed' | 'rejected'>('all');
  const [playerSearch, setPlayerSearch] = useState('');
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [confirmDeleteAllMatches, setConfirmDeleteAllMatches] = useState(false);

  // Create / Edit Match Modal
  const [showMatchForm, setShowMatchForm] = useState(false);
  const [editingMatch, setEditingMatch] = useState<TournamentMatch | null>(null);
  const [mTitle, setMTitle] = useState('');
  const [mCode, setMCode] = useState('');
  const [mMode, setMMode] = useState<MatchMode>('Solo');
  const [mBannerUrl, setMBannerUrl] = useState('');
  const [mMap, setMMap] = useState('Bermuda');
  const [mSchedule, setMSchedule] = useState('Today · 9:00 PM IST');
  const [mStartTimeIso, setMStartTimeIso] = useState('');
  const [mEndTimeIso, setMEndTimeIso] = useState('');
  const [mEntryFee, setMEntryFee] = useState('0');
  const [mPrizePool, setMPrizePool] = useState('500');
  const [mPerKill, setMPerKill] = useState('10');
  const [mTotalSlots, setMTotalSlots] = useState('48');
  const [mJoinedCount, setMJoinedCount] = useState('0');
  const [mStatus, setMStatus] = useState<'Open' | 'Live' | 'Completed'>('Open');
  const [mRoomId, setMRoomId] = useState('');
  const [mRoomPass, setMRoomPass] = useState('');
  const [mRules, setMRules] = useState<string[]>(DEFAULT_RULES);
  const [newRuleText, setNewRuleText] = useState('');
  const [savingMatch, setSavingMatch] = useState(false);

  // Quick Room ID/Pass Modal
  const [roomModalMatch, setRoomModalMatch] = useState<TournamentMatch | null>(null);
  const [quickRoomId, setQuickRoomId] = useState('');
  const [quickRoomPass, setQuickRoomPass] = useState('');
  const [quickEndTimeLocal, setQuickEndTimeLocal] = useState('');

  // Match Players Modal
  const [playersModalMatch, setPlayersModalMatch] = useState<TournamentMatch | null>(null);
  const [matchPlayers, setMatchPlayers] = useState<MatchPlayerRecord[]>([]);

  // Credit Winning Modal
  const [winningTargetUser, setWinningTargetUser] = useState<UserProfile | null>(null);
  const [winningAmount, setWinningAmount] = useState('');
  const [winningNote, setWinningNote] = useState('Match Winning Prize');

  // Edit / Manage Player Modal & Delete Controls
  const [editingPlayer, setEditingPlayer] = useState<UserProfile | null>(null);
  const [editIgn, setEditIgn] = useState('');
  const [editFfUid, setEditFfUid] = useState('');
  const [editRegNumber, setEditRegNumber] = useState('');
  const [editWhatsapp, setEditWhatsapp] = useState('');
  const [editDepBal, setEditDepBal] = useState('0');
  const [editWinBal, setEditWinBal] = useState('0');
  const [editMatchesPlayed, setEditMatchesPlayed] = useState('0');
  const [editTotalWins, setEditTotalWins] = useState('0');
  const [editNewPassword, setEditNewPassword] = useState('');
  const [deleteUserConfirmKey, setDeleteUserConfirmKey] = useState<string | null>(null);
  const [confirmDeleteAllUsers, setConfirmDeleteAllUsers] = useState(false);

  // Single Custom Deposit QR URL
  const [qr1InputUrl, setQr1InputUrl] = useState(() =>
    sanitizeCustomQrUrl(depositQrConfig.qr1Url)
  );

  // Refer & Earn Link settings
  const [referUrlInput, setReferUrlInput] = useState(referEarnConfig.url || '');
  const [referTitleInput, setReferTitleInput] = useState(
    referEarnConfig.title || DEFAULT_REFER_EARN_CONFIG.title || 'REFER & EARN'
  );
  const [referSubtitleInput, setReferSubtitleInput] = useState(
    referEarnConfig.subtitle || DEFAULT_REFER_EARN_CONFIG.subtitle || 'Invite & Win'
  );

  useEffect(() => {
    setQr1InputUrl(sanitizeCustomQrUrl(depositQrConfig.qr1Url));
  }, [depositQrConfig.qr1Url]);

  useEffect(() => {
    setReferUrlInput(referEarnConfig.url || '');
    setReferTitleInput(referEarnConfig.title || DEFAULT_REFER_EARN_CONFIG.title || 'REFER & EARN');
    setReferSubtitleInput(
      referEarnConfig.subtitle || DEFAULT_REFER_EARN_CONFIG.subtitle || 'Invite & Win'
    );
  }, [referEarnConfig.url, referEarnConfig.title, referEarnConfig.subtitle]);

  // Website Open Announcement Popup settings
  const [annEnabled, setAnnEnabled] = useState<boolean>(Boolean(announcementConfig.enabled));
  const [annTitleInput, setAnnTitleInput] = useState(
    announcementConfig.title || DEFAULT_ANNOUNCEMENT_CONFIG.title
  );
  const [annMessageInput, setAnnMessageInput] = useState(
    announcementConfig.message || DEFAULT_ANNOUNCEMENT_CONFIG.message
  );
  const [annImageUrlInput, setAnnImageUrlInput] = useState(
    announcementConfig.imageUrl || ''
  );
  const [annActionLabelInput, setAnnActionLabelInput] = useState(
    announcementConfig.actionLabel || DEFAULT_ANNOUNCEMENT_CONFIG.actionLabel || 'Got It'
  );
  const [annActionUrlInput, setAnnActionUrlInput] = useState(
    announcementConfig.actionUrl || ''
  );

  useEffect(() => {
    setAnnEnabled(Boolean(announcementConfig.enabled));
    setAnnTitleInput(announcementConfig.title || DEFAULT_ANNOUNCEMENT_CONFIG.title);
    setAnnMessageInput(announcementConfig.message || DEFAULT_ANNOUNCEMENT_CONFIG.message);
    setAnnImageUrlInput(announcementConfig.imageUrl || '');
    setAnnActionLabelInput(
      announcementConfig.actionLabel || DEFAULT_ANNOUNCEMENT_CONFIG.actionLabel || 'Got It'
    );
    setAnnActionUrlInput(announcementConfig.actionUrl || '');
  }, [
    announcementConfig.enabled,
    announcementConfig.title,
    announcementConfig.message,
    announcementConfig.imageUrl,
    announcementConfig.actionLabel,
    announcementConfig.actionUrl,
  ]);

  const showNotice = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3000);
  };

  useEffect(() => {
    const unsubAdmins = subscribeAdminAccounts(setSubAdmins);
    return () => unsubAdmins();
  }, []);

  const allowedPermissions = useMemo<AdminPermissionKey[]>(() => {
    const allIds = ALL_ADMIN_PERMISSIONS.map((p) => p.id);
    if (!loggedInAdminUser || loggedInAdminUser.toLowerCase() === ADMIN_USERNAME.toLowerCase()) {
      return allIds;
    }
    const found = subAdmins.find(
      (a) => a.username.toLowerCase() === loggedInAdminUser.toLowerCase()
    );
    if (!found) {
      return allIds;
    }
    return found.permissions.length > 0 ? found.permissions : ['matches'];
  }, [loggedInAdminUser, subAdmins]);

  useEffect(() => {
    if (
      authenticated &&
      allowedPermissions.length > 0 &&
      !allowedPermissions.includes(activeTab)
    ) {
      setActiveTab(allowedPermissions[0]);
    }
  }, [authenticated, allowedPermissions, activeTab]);

  useEffect(() => {
    if (!authenticated) return;
    const u1 = subscribeMatches(setMatches);
    const u2 = subscribeAllUsers(setUsersMap);
    const u3 = subscribeAllDeposits(setDeposits);
    const u4 = subscribeAllWithdrawals(setWithdrawals);
    const u5 = subscribeAllMatchPlayersMap(setAllMatchPlayersMap);
    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
    };
  }, [authenticated]);

  useEffect(() => {
    if (!playersModalMatch) {
      setMatchPlayers([]);
      return;
    }
    const unsub = subscribeMatchPlayers(playersModalMatch.id, setMatchPlayers);
    return () => unsub();
  }, [playersModalMatch?.id]);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    playTapSound();
    const cleanUser = username.trim();

    if (cleanUser === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
      playSuccessSound();
      try {
        sessionStorage.setItem(ADMIN_AUTH_KEY, '1');
        sessionStorage.setItem(ADMIN_SESSION_USER_KEY, ADMIN_USERNAME);
      } catch {
        // ignore
      }
      setLoggedInAdminUser(ADMIN_USERNAME);
      setAuthError(null);
      setAuthenticated(true);
      return;
    }

    const matchedSub = subAdmins.find(
      (a) => a.username.toLowerCase() === cleanUser.toLowerCase() && a.password === password
    );

    if (matchedSub) {
      playSuccessSound();
      try {
        sessionStorage.setItem(ADMIN_AUTH_KEY, '1');
        sessionStorage.setItem(ADMIN_SESSION_USER_KEY, matchedSub.username);
      } catch {
        // ignore
      }
      setLoggedInAdminUser(matchedSub.username);
      setAuthError(null);
      setAuthenticated(true);
      if (matchedSub.permissions.length > 0) {
        setActiveTab(matchedSub.permissions[0]);
      }
      return;
    }

    playErrorSound();
    setAuthError('Invalid admin username or password.');
    setShakeKey((k) => k + 1);
  };

  const handleAdminLogout = () => {
    playTapSound();
    try {
      sessionStorage.removeItem(ADMIN_AUTH_KEY);
      sessionStorage.removeItem(ADMIN_SESSION_USER_KEY);
    } catch {
      // ignore
    }
    setAuthenticated(false);
    setLoggedInAdminUser(ADMIN_USERNAME);
    setUsername('');
    setPassword('');
  };

  const toggleSubAdminPerm = (perm: AdminPermissionKey) => {
    playTapSound();
    setSubAdminPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleEditSubAdminClick = (acc: SubAdminAccount) => {
    playTapSound();
    setEditingSubAdminId(acc.id);
    setSubAdminUsername(acc.username);
    setSubAdminPassword(acc.password);
    setSubAdminRoleLabel(acc.roleLabel || 'Sub Admin');
    setSubAdminPerms([...acc.permissions]);
  };

  const resetSubAdminForm = () => {
    setEditingSubAdminId(null);
    setSubAdminUsername('');
    setSubAdminPassword('');
    setSubAdminRoleLabel('Sub Admin');
    setSubAdminPerms(['matches', 'deposits', 'withdrawals']);
  };

  const handleSaveSubAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    playTapSound();
    setBusyId('save-sub-admin');
    try {
      const saved = await saveSubAdminAccount({
        id: editingSubAdminId || undefined,
        username: subAdminUsername,
        password: subAdminPassword,
        roleLabel: subAdminRoleLabel,
        permissions: subAdminPerms,
      });
      playSuccessSound();
      showNotice(
        'success',
        editingSubAdminId
          ? `Admin user "${saved.username}" permissions & password updated!`
          : `New Admin user "${saved.username}" created with ${saved.permissions.length} access permissions!`
      );
      resetSubAdminForm();
    } catch (err) {
      playErrorSound();
      showNotice('error', err instanceof Error ? err.message : 'Unable to save admin user.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSubAdmin = async (acc: SubAdminAccount) => {
    playTapSound();
    setBusyId(`del-sub-${acc.id}`);
    try {
      await deleteSubAdminAccount(acc.id);
      playSuccessSound();
      setDeleteSubAdminConfirmId(null);
      if (editingSubAdminId === acc.id) {
        resetSubAdminForm();
      }
      showNotice('success', `Admin user "${acc.username}" deleted.`);
    } catch {
      playErrorSound();
      showNotice('error', 'Failed to delete admin user.');
    } finally {
      setBusyId(null);
    }
  };

  const copyValue = async (val: string) => {
    playTapSound();
    try {
      await navigator.clipboard.writeText(val);
      playSuccessSound();
      setCopiedText(val);
      setTimeout(() => setCopiedText(null), 1600);
    } catch {
      // clipboard blocked
    }
  };

  const pendingDeposits = useMemo(
    () => deposits.filter((d) => normalizeStatus(d.status) === 'processing'),
    [deposits]
  );

  const pendingWithdrawals = useMemo(
    () => withdrawals.filter((w) => normalizeStatus(w.status) === 'processing'),
    [withdrawals]
  );

  const todayDeposits = useMemo(
    () => deposits.filter((d) => isTodayTimestamp(d.timestamp)),
    [deposits]
  );

  const todayWithdrawals = useMemo(
    () => withdrawals.filter((w) => isTodayTimestamp(w.timestamp)),
    [withdrawals]
  );

  const todayDepositStats = useMemo(() => {
    let confirmedAmount = 0;
    let pendingAmount = 0;
    let rejectedAmount = 0;
    let confirmedCount = 0;
    let pendingCount = 0;
    let rejectedCount = 0;

    for (const d of todayDeposits) {
      const amt = Math.max(0, Number(d.amount) || 0);
      const st = normalizeStatus(d.status);
      if (st === 'confirmed') {
        confirmedAmount += amt;
        confirmedCount += 1;
      } else if (st === 'processing') {
        pendingAmount += amt;
        pendingCount += 1;
      } else {
        rejectedAmount += amt;
        rejectedCount += 1;
      }
    }

    return {
      totalAmount: confirmedAmount + pendingAmount,
      confirmedAmount,
      pendingAmount,
      rejectedAmount,
      totalCount: todayDeposits.length,
      confirmedCount,
      pendingCount,
      rejectedCount,
    };
  }, [todayDeposits]);

  const todayWithdrawalStats = useMemo(() => {
    let confirmedAmount = 0;
    let pendingAmount = 0;
    let rejectedAmount = 0;
    let confirmedCount = 0;
    let pendingCount = 0;
    let rejectedCount = 0;

    for (const w of todayWithdrawals) {
      const amt = Math.max(0, Number(w.amount) || 0);
      const st = normalizeStatus(w.status);
      if (st === 'confirmed') {
        confirmedAmount += amt;
        confirmedCount += 1;
      } else if (st === 'processing') {
        pendingAmount += amt;
        pendingCount += 1;
      } else {
        rejectedAmount += amt;
        rejectedCount += 1;
      }
    }

    return {
      totalAmount: confirmedAmount + pendingAmount,
      confirmedAmount,
      pendingAmount,
      rejectedAmount,
      totalCount: todayWithdrawals.length,
      confirmedCount,
      pendingCount,
      rejectedCount,
    };
  }, [todayWithdrawals]);

  const allTimeStats = useMemo(() => {
    const totalConfirmedDeposits = deposits
      .filter((d) => normalizeStatus(d.status) === 'confirmed')
      .reduce((acc, d) => acc + (Number(d.amount) || 0), 0);
    const totalConfirmedWithdrawals = withdrawals
      .filter((w) => normalizeStatus(w.status) === 'confirmed')
      .reduce((acc, w) => acc + (Number(w.amount) || 0), 0);
    return {
      totalConfirmedDeposits,
      totalConfirmedWithdrawals,
    };
  }, [deposits, withdrawals]);

  const filteredMatches = useMemo(() => {
    if (matchModeFilter === 'All') return matches;
    if (matchModeFilter === 'Better Royal Game') {
      return matches.filter((m) => m.mode !== 'Clash Squad 4v4');
    }
    if (matchModeFilter === 'Class Squad') {
      return matches.filter((m) => m.mode === 'Clash Squad 4v4');
    }
    return matches.filter((m) => m.mode === matchModeFilter);
  }, [matches, matchModeFilter]);

  const filteredDeposits = useMemo(() => {
    if (depositFilter === 'all') return deposits;
    return deposits.filter((d) => normalizeStatus(d.status) === depositFilter);
  }, [deposits, depositFilter]);

  const filteredWithdrawals = useMemo(() => {
    if (withdrawFilter === 'all') return withdrawals;
    return withdrawals.filter((w) => normalizeStatus(w.status) === withdrawFilter);
  }, [withdrawals, withdrawFilter]);

  const playersList = useMemo(() => {
    const arr = Object.entries(usersMap)
      .filter(([, u]) => Boolean(u && typeof u === 'object'))
      .map(([key, u]) => ({
        ...u,
        regKey: u.regKey || key,
      }));
    const q = playerSearch.trim().toLowerCase();
    const sorted = arr.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
    if (!q) return sorted;
    return sorted.filter((u) => {
      const uid5 = u.userId || derive5DigitUserId(u.regKey);
      return (
        uid5.toLowerCase().includes(q) ||
        (u.regKey || '').toLowerCase().includes(q) ||
        (u.ign || '').toLowerCase().includes(q) ||
        (u.ffUid || '').toLowerCase().includes(q) ||
        (u.registrationNumber || '').toLowerCase().includes(q) ||
        (u.whatsappNumber || '').toLowerCase().includes(q)
      );
    });
  }, [usersMap, playerSearch]);

  const openCreateMatch = () => {
    playTapSound();
    const defaultStart = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const defaultMode: MatchMode =
      matchModeFilter === 'Class Squad' || matchModeFilter === 'Clash Squad 4v4'
        ? 'Clash Squad 4v4'
        : matchModeFilter === 'Duo'
          ? 'Duo'
          : matchModeFilter === 'Squad'
            ? 'Squad'
            : 'Solo';
    const defaultBanner = getMatchModeBanner(defaultMode, '');
    setEditingMatch(null);
    setMTitle('');
    setMCode(String(Math.floor(10000 + Math.random() * 89999)));
    setMMode(defaultMode);
    setMBannerUrl(defaultBanner);
    setMMap(defaultMode === 'Clash Squad 4v4' ? 'Bermuda CS' : 'Bermuda');
    setMSchedule('Today · 9:00 PM IST');
    setMStartTimeIso(defaultStart);
    setMEndTimeIso('');
    setMEntryFee('0');
    setMPrizePool('500');
    setMPerKill(defaultMode === 'Clash Squad 4v4' ? '0' : '10');
    setMTotalSlots(defaultMode === 'Clash Squad 4v4' ? '16' : '48');
    setMJoinedCount('0');
    setMStatus('Open');
    setMRoomId('');
    setMRoomPass('');
    setMRules([...DEFAULT_RULES]);
    setNewRuleText('');
    setShowMatchForm(true);
  };

  const openEditMatch = (match: TournamentMatch) => {
    playTapSound();
    setEditingMatch(match);
    setMTitle(match.title);
    setMCode(getMatchCode(match));
    setMMode(match.mode);
    setMBannerUrl(getMatchModeBanner(match.mode, match.title, match.bannerUrl));
    setMMap(match.map);
    setMSchedule(match.scheduleLabel);
    setMStartTimeIso(match.startTimeIso || '');
    setMEndTimeIso(match.endTimeIso || '');
    setMEntryFee(String(match.entryFee));
    setMPrizePool(String(match.prizePool));
    setMPerKill(String(match.perKill));
    setMTotalSlots(String(match.totalSlots));
    setMJoinedCount(String(match.joinedCount ?? 0));
    setMStatus(match.status);
    setMRoomId(match.roomId || '');
    setMRoomPass(match.roomPass || '');
    setMRules(match.rules?.length ? [...match.rules] : [...DEFAULT_RULES]);
    setNewRuleText('');
    setShowMatchForm(true);
  };

  const applyDateTimePreset = (localVal: string) => {
    if (!localVal) return;
    try {
      const dt = new Date(localVal);
      if (Number.isNaN(dt.getTime())) return;
      setMStartTimeIso(dt.toISOString());
      const formatted = new Intl.DateTimeFormat('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      }).format(dt);
      setMSchedule(`${formatted} IST`);
    } catch {
      // ignore
    }
  };

  const openQuickRoomModal = (match: TournamentMatch) => {
    playTapSound();
    setQuickRoomId(match.roomId || '');
    setQuickRoomPass(match.roomPass || '');
    const existingMs = Date.parse(match.endTimeIso || match.startTimeIso || '');
    if (Number.isFinite(existingMs) && existingMs > Date.now() + 60_000) {
      setQuickEndTimeLocal(toDateTimeLocalValue(new Date(existingMs).toISOString()));
    } else {
      setQuickEndTimeLocal(toDateTimeLocalValue(new Date(Date.now() + 30 * 60 * 1000).toISOString()));
    }
    setRoomModalMatch(match);
  };

  const handleMatchFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    playTapSound();
    if (!mTitle.trim()) {
      playErrorSound();
      showNotice('error', 'Enter a match title.');
      return;
    }
    setSavingMatch(true);
    try {
      const cleanRules = mRules.map((r) => r.trim()).filter(Boolean);
      const totalSlotsNum = Math.max(2, Number(mTotalSlots) || 48);
      const joinedCountNum = Math.min(
        totalSlotsNum,
        Math.max(0, Number(mJoinedCount) || 0)
      );

      if (editingMatch) {
        await updateAdminMatch(editingMatch, {
          title: mTitle.trim(),
          matchCode: mCode.replace(/^#/, '').trim(),
          mode: mMode,
          bannerUrl: mBannerUrl.trim(),
          map: mMap.trim(),
          scheduleLabel: mSchedule.trim(),
          startTimeIso: mStartTimeIso || editingMatch.startTimeIso,
          endTimeIso: mEndTimeIso,
          entryFee: Math.max(0, Number(mEntryFee) || 0),
          prizePool: Math.max(0, Number(mPrizePool) || 0),
          perKill: Math.max(0, Number(mPerKill) || 0),
          totalSlots: totalSlotsNum,
          joinedCount: joinedCountNum,
          status: mStatus,
          roomId: mRoomId.trim(),
          roomPass: mRoomPass.trim(),
          rules: cleanRules,
        });
        playSuccessSound();
        showNotice('success', 'Match updated & synced to Firebase.');
      } else {
        await createAdminMatch({
          title: mTitle.trim(),
          matchCode: mCode.replace(/^#/, '').trim(),
          mode: mMode,
          bannerUrl: mBannerUrl.trim(),
          map: mMap.trim(),
          scheduleLabel: mSchedule.trim(),
          startTimeIso: mStartTimeIso || undefined,
          endTimeIso: mEndTimeIso || undefined,
          entryFee: Math.max(0, Number(mEntryFee) || 0),
          prizePool: Math.max(0, Number(mPrizePool) || 0),
          perKill: Math.max(0, Number(mPerKill) || 0),
          totalSlots: totalSlotsNum,
          joinedCount: joinedCountNum,
          roomId: mRoomId.trim(),
          roomPass: mRoomPass.trim(),
          rules: cleanRules,
        });
        playSuccessSound();
        showNotice('success', 'New match created live!');
      }
      setShowMatchForm(false);
    } catch (err) {
      playErrorSound();
      showNotice('error', err instanceof Error ? err.message : 'Unable to save match.');
    } finally {
      setSavingMatch(false);
    }
  };

  const handleQuickRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomModalMatch) return;
    playTapSound();
    const endDate = quickEndTimeLocal ? new Date(quickEndTimeLocal) : null;
    const endTimeIso =
      endDate && !Number.isNaN(endDate.getTime()) ? endDate.toISOString() : '';

    if (endDate && endDate.getTime() <= Date.now()) {
      playErrorSound();
      showNotice('error', 'Choose a future game end time so players can view the Room ID.');
      return;
    }

    setSavingMatch(true);
    try {
      await updateAdminMatch(roomModalMatch, {
        roomId: quickRoomId.trim(),
        roomPass: quickRoomPass.trim(),
        endTimeIso,
        status: roomModalMatch.status === 'Completed' ? 'Live' : roomModalMatch.status,
      });
      playSuccessSound();
      showNotice('success', 'Room ID & Password sent! Will auto-hide after game time ends.');
      setRoomModalMatch(null);
    } catch {
      playErrorSound();
      showNotice('error', 'Failed to send Room ID & Password.');
    } finally {
      setSavingMatch(false);
    }
  };

  const handleClearRoomCredentials = async () => {
    if (!roomModalMatch) return;
    playTapSound();
    setSavingMatch(true);
    try {
      await updateAdminMatch(roomModalMatch, {
        roomId: '',
        roomPass: '',
      });
      playSuccessSound();
      showNotice('success', 'Room ID & Password hidden from all players.');
      setRoomModalMatch(null);
    } catch {
      playErrorSound();
      showNotice('error', 'Failed to hide Room ID & Password.');
    } finally {
      setSavingMatch(false);
    }
  };

  const handleDeleteMatch = async (matchId: string) => {
    playTapSound();
    setBusyId(matchId);
    try {
      await deleteAdminMatch(matchId);
      playSuccessSound();
      setDeleteConfirmId(null);
      showNotice('success', 'Match deleted from user app!');
    } catch {
      playErrorSound();
      showNotice('error', 'Unable to delete match.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteAllMatchesConfirm = async () => {
    playTapSound();
    setBusyId('del-all-matches');
    try {
      await deleteAllAdminMatches();
      playSuccessSound();
      setConfirmDeleteAllMatches(false);
      showNotice(
        'success',
        'All matches deleted! User app now shows "Wait 1 Hour · Coming Soon".'
      );
    } catch {
      playErrorSound();
      showNotice('error', 'Unable to delete all matches.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDepositAction = async (item: AdminDepositRecord, action: 'confirm' | 'reject') => {
    playTapSound();
    setBusyId(item.id);
    try {
      if (action === 'confirm') {
        await confirmDepositRequest(item);
        playSuccessSound();
        showNotice('success', `Deposit ₹${item.amount} confirmed & credited!`);
      } else {
        await rejectDepositRequest(item);
        playSuccessSound();
        showNotice('success', `Deposit ₹${item.amount} rejected.`);
      }
    } catch {
      playErrorSound();
      showNotice('error', 'Failed to update deposit status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleWithdrawalAction = async (
    item: AdminWithdrawalRecord,
    action: 'confirm' | 'reject'
  ) => {
    playTapSound();
    setBusyId(item.id);
    try {
      if (action === 'confirm') {
        await confirmWithdrawalRequest(item);
        playSuccessSound();
        showNotice('success', `Withdrawal ₹${item.amount} marked Paid!`);
      } else {
        await rejectWithdrawalRequest(item);
        playSuccessSound();
        showNotice('success', `Withdrawal ₹${item.amount} rejected & refunded.`);
      }
    } catch {
      playErrorSound();
      showNotice('error', 'Failed to update withdrawal status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleQrLinkInput = async (rawVal: string) => {
    const cleaned =
      rawVal.includes('<img') || rawVal.includes('[img]')
        ? normalizeImageUrl(rawVal)
        : rawVal;
    setQr1InputUrl(cleaned);

    const normalized = normalizeImageUrl(cleaned);
    if (normalized && isViewerPageImageUrl(normalized)) {
      const resolved = await resolveImageInputUrl(normalized);
      if (resolved && resolved !== normalized) {
        setQr1InputUrl(resolved);
        showNotice('success', 'imgbb link converted to Direct QR Image URL!');
      }
    }
  };

  const handleQrFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    playTapSound();
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 720;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
          setQr1InputUrl(dataUrl);
          playSuccessSound();
          showNotice('success', 'QR Photo loaded! Click Save & Show QR in App.');
        }
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleQrSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    playTapSound();
    setBusyId('qr-save');
    try {
      const trimmed = sanitizeCustomQrUrl(qr1InputUrl);
      const resolvedQr = trimmed ? await resolveImageInputUrl(trimmed) : '';
      setQr1InputUrl(resolvedQr);
      await updateDepositQrConfig({
        activeQr: 'qr1',
        qr1Url: resolvedQr,
        qr2Url: '',
      });
      playSuccessSound();
      showNotice(
        'success',
        resolvedQr
          ? 'New Deposit QR Code is now LIVE in the App!'
          : 'Deposit QR Code removed from the App.'
      );
    } catch {
      playErrorSound();
      showNotice('error', 'Unable to update Deposit QR link.');
    } finally {
      setBusyId(null);
    }
  };

  const handleQrRemove = async () => {
    playTapSound();
    setBusyId('qr-remove');
    try {
      setQr1InputUrl('');
      await updateDepositQrConfig({
        activeQr: 'qr1',
        qr1Url: '',
        qr2Url: '',
      });
      playSuccessSound();
      showNotice('success', 'Deposit QR Code removed from the App.');
    } catch {
      playErrorSound();
      showNotice('error', 'Unable to remove Deposit QR.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReferSave = async (e: React.FormEvent) => {
    e.preventDefault();
    playTapSound();
    setBusyId('refer-save');
    try {
      const saved = await updateReferEarnConfig({
        url: referUrlInput,
        title: referTitleInput,
        subtitle: referSubtitleInput,
      });
      setReferUrlInput(saved.url);
      playSuccessSound();
      showNotice(
        'success',
        saved.url
          ? 'Refer & Earn link updated live in app!'
          : 'Refer & Earn link cleared.'
      );
    } catch (err) {
      playErrorSound();
      showNotice('error', err instanceof Error ? err.message : 'Unable to save Refer & Earn link.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReferClear = async () => {
    playTapSound();
    setBusyId('refer-clear');
    try {
      await updateReferEarnConfig({
        url: '',
        title: referTitleInput,
        subtitle: referSubtitleInput,
      });
      setReferUrlInput('');
      playSuccessSound();
      showNotice('success', 'Refer & Earn link removed.');
    } catch {
      playErrorSound();
      showNotice('error', 'Unable to clear Refer & Earn link.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAnnouncementSave = async (
    e: React.FormEvent,
    overrideEnabled?: boolean
  ) => {
    e.preventDefault();
    playTapSound();
    const nextEnabled =
      typeof overrideEnabled === 'boolean' ? overrideEnabled : annEnabled;
    setBusyId('ann-save');
    try {
      const saved = await updateAnnouncementConfig({
        enabled: nextEnabled,
        title: annTitleInput,
        message: annMessageInput,
        imageUrl: annImageUrlInput,
        actionLabel: annActionLabelInput,
        actionUrl: annActionUrlInput,
      });
      setAnnEnabled(saved.enabled);
      setAnnImageUrlInput(saved.imageUrl || '');
      setAnnActionUrlInput(saved.actionUrl || '');
      playSuccessSound();
      showNotice(
        'success',
        saved.enabled
          ? 'Announcement Popup is now LIVE for all visitors opening the app!'
          : 'Announcement Popup turned OFF.'
      );
    } catch (err) {
      playErrorSound();
      showNotice(
        'error',
        err instanceof Error ? err.message : 'Unable to save announcement.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleAnnouncementImageInput = async (rawVal: string) => {
    const cleaned =
      rawVal.includes('<img') || rawVal.includes('[img]')
        ? normalizeImageUrl(rawVal)
        : rawVal;
    setAnnImageUrlInput(cleaned);

    const normalized = normalizeImageUrl(cleaned);
    if (normalized && isViewerPageImageUrl(normalized)) {
      const resolved = await resolveImageInputUrl(normalized);
      if (resolved && resolved !== normalized) {
        setAnnImageUrlInput(resolved);
        showNotice('success', 'imgbb link converted to Direct Photo URL!');
      }
    }
  };

  const handleAnnouncementFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    playTapSound();
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 720;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          setAnnImageUrlInput(dataUrl);
          playSuccessSound();
          showNotice('success', 'Photo loaded! Click Publish & Turn ON Popup to save.');
        }
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleWinningSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!winningTargetUser) return;
    playTapSound();
    setBusyId(`win-${winningTargetUser.regKey}`);
    try {
      await creditPlayerWinnings(
        winningTargetUser.regKey,
        Number(winningAmount),
        winningNote
      );
      playSuccessSound();
      showNotice(
        'success',
        `₹${winningAmount} winning credited to ${winningTargetUser.ign || winningTargetUser.regKey}!`
      );
      setWinningTargetUser(null);
      setWinningAmount('');
    } catch (err) {
      playErrorSound();
      showNotice('error', err instanceof Error ? err.message : 'Unable to credit winnings.');
    } finally {
      setBusyId(null);
    }
  };

  const getGameWinInputAmount = (key: string, defaultAmount: number): number => {
    const raw = gameWinAmounts[key];
    if (raw === undefined) return defaultAmount;
    const parsed = Math.round(Number(raw));
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  };

  const setGameWinInputAmount = (key: string, nextAmount: number) => {
    playTapSound();
    const clamped = Math.max(0, Math.round(nextAmount));
    setGameWinAmounts((prev) => ({
      ...prev,
      [key]: String(clamped),
    }));
  };

  const handleGameWinAdjust = async (
    match: TournamentMatch,
    regKey: string,
    playerLabel: string,
    sign: 1 | -1,
    defaultAmt: number
  ) => {
    playTapSound();
    const key = `${match.id}__${regKey}`;
    const amount = getGameWinInputAmount(key, defaultAmt);
    if (!amount || amount <= 0) {
      playErrorSound();
      showNotice('error', 'Enter an amount greater than ₹0.');
      return;
    }

    const busyKey = `gw-${sign > 0 ? 'plus' : 'minus'}-${key}`;
    setBusyId(busyKey);
    try {
      const res = await adjustMatchPlayerWinBalance({
        matchId: match.id,
        matchTitle: match.title,
        regKey,
        deltaAmount: sign * amount,
      });
      playSuccessSound();
      showNotice(
        'success',
        sign > 0
          ? `+₹${amount} GAME WIN Prize sent to ${playerLabel}! (New Balance: ₹${res.newTotalBalance})`
          : `-₹${amount} deducted from ${playerLabel}. (New Balance: ₹${res.newTotalBalance})`
      );
    } catch (err) {
      playErrorSound();
      showNotice(
        'error',
        err instanceof Error ? err.message : 'Unable to update player winning balance.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const openEditPlayerModal = (p: UserProfile) => {
    playTapSound();
    setEditingPlayer(p);
    setEditIgn(p.ign || '');
    setEditFfUid(p.ffUid || '');
    setEditRegNumber(p.registrationNumber || p.regKey || '');
    setEditWhatsapp(p.whatsappNumber || '');
    setEditDepBal(String(p.depositBalance ?? 0));
    setEditWinBal(String(p.withdrawBalance ?? 0));
    setEditMatchesPlayed(String(p.matchesPlayed ?? 0));
    setEditTotalWins(String(p.totalWins ?? 0));
    setEditNewPassword(p.passwordText || '');
  };

  const handleSavePlayerProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlayer) return;
    playTapSound();
    setBusyId(`edit-user-${editingPlayer.regKey}`);
    try {
      await updateAdminUserProfile(editingPlayer.regKey, {
        ign: editIgn,
        ffUid: editFfUid,
        registrationNumber: editRegNumber,
        whatsappNumber: editWhatsapp,
        depositBalance: Number(editDepBal) || 0,
        withdrawBalance: Number(editWinBal) || 0,
        matchesPlayed: Number(editMatchesPlayed) || 0,
        totalWins: Number(editTotalWins) || 0,
        newPassword: editNewPassword.trim() ? editNewPassword.trim() : undefined,
      });
      playSuccessSound();
      showNotice(
        'success',
        `Player ${editIgn || editingPlayer.regKey} profile, balance & password updated!`
      );
      setEditingPlayer(null);
    } catch (err) {
      playErrorSound();
      showNotice(
        'error',
        err instanceof Error ? err.message : 'Unable to update player account.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSingleUser = async (p: UserProfile) => {
    playTapSound();
    setBusyId(`del-user-${p.regKey}`);
    try {
      await deleteAdminUser(p);
      playSuccessSound();
      setDeleteUserConfirmKey(null);
      showNotice('success', `Player ${p.ign || p.regKey} deleted permanently.`);
    } catch {
      playErrorSound();
      showNotice('error', 'Failed to delete player account.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteAllUsersConfirm = async () => {
    playTapSound();
    setBusyId('del-all-users');
    try {
      await deleteAllAdminUsers();
      playSuccessSound();
      setConfirmDeleteAllUsers(false);
      showNotice('success', 'All registered players and their records have been deleted.');
    } catch {
      playErrorSound();
      showNotice('error', 'Failed to delete all users.');
    } finally {
      setBusyId(null);
    }
  };

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#0A0B0F] flex items-center justify-center p-4">
        <motion.div
          key={shakeKey}
          initial={{ opacity: 0, y: 18, scale: 0.97 }}
          animate={{
            opacity: 1,
            y: 0,
            scale: 1,
            x: authError ? [0, -8, 8, -5, 5, 0] : 0,
          }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white text-[#0A0B0F] shadow-2xl overflow-hidden"
        >
          <div className="bg-[#0A0B0F] px-6 py-5 text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-[#DC2626] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-xs font-medium text-neutral-400">OP ESPORTS</p>
                <h1 className="font-brand text-lg font-extrabold tracking-wide text-white">
                  Admin Control Panel
                </h1>
              </div>
            </div>
            <Lock className="w-5 h-5 text-emerald-400 shrink-0" />
          </div>

          <form onSubmit={handleLoginSubmit} className="p-6 space-y-4">
            {authError && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-semibold text-[#DC2626]"
              >
                {authError}
              </motion.div>
            )}

            <div>
              <label
                htmlFor="admin-username"
                className="block text-xs font-semibold text-neutral-700 mb-1.5"
              >
                Admin Username
              </label>
              <input
                id="admin-username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter admin username"
                className="w-full min-h-[46px] rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-[#0A0B0F] placeholder-neutral-400 focus:border-[#0A0B0F] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold text-neutral-700 mb-1.5"
              >
                Admin Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full min-h-[46px] rounded-xl border border-neutral-300 bg-white pl-3.5 pr-11 text-sm text-[#0A0B0F] placeholder-neutral-400 focus:border-[#0A0B0F] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setShowPass((v) => !v);
                  }}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 flex items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-[#0A0B0F] cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="pt-2 flex flex-col gap-2.5">
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-sm font-bold text-white shadow-md transition-colors cursor-pointer"
              >
                Login to Admin Panel
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => {
                  playTapSound();
                  onExitAdmin();
                }}
                className="w-full min-h-[42px] rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 text-xs font-bold text-[#0A0B0F] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Tournament App</span>
              </motion.button>
            </div>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#F3F4F6] text-[#0A0B0F]">
      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            role="status"
            className={`fixed top-16 right-4 left-4 sm:left-auto sm:max-w-sm z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-bold shadow-xl ${
              toast.type === 'success'
                ? 'border-[#16A34A] bg-[#16A34A] text-white'
                : 'border-[#DC2626] bg-[#DC2626] text-white'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slide-out Left Navigation Drawer (Triggered by 3-line Menu icon) */}
      <AnimatePresence>
        {showAdminMenu && (
          <div className="fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                playTapSound();
                setShowAdminMenu(false);
              }}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 34 }}
              className="relative z-10 w-72 max-w-[82vw] bg-white h-full shadow-2xl border-r border-neutral-200 flex flex-col justify-between"
            >
              <div>
                <div className="h-14 px-4 bg-[#0A0B0F] text-white flex items-center justify-between border-b border-neutral-800">
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-lg bg-[#16A34A] flex items-center justify-center">
                      <ShieldCheck className="w-4 h-4 text-white" />
                    </div>
                    <span className="font-brand text-sm font-extrabold tracking-wide">
                      Admin Menu
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setShowAdminMenu(false);
                    }}
                    aria-label="Close menu"
                    className="h-8 w-8 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-3 space-y-1">
                  <p className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                    All Sections
                  </p>
                  {(
                    [
                      {
                        id: 'home',
                        label: 'Home',
                        badge: `₹${todayDepositStats.totalAmount}`,
                        icon: Home,
                      },
                      { id: 'matches', label: 'Matches', badge: String(matches.length), icon: Gamepad2 },
                      {
                        id: 'game-win',
                        label: 'GAME WIN',
                        badge: String(matches.length),
                        icon: Trophy,
                      },
                      {
                        id: 'deposits',
                        label: 'Deposits',
                        badge: String(pendingDeposits.length),
                        icon: ArrowDownLeft,
                      },
                      {
                        id: 'withdrawals',
                        label: 'Withdrawals',
                        badge: String(pendingWithdrawals.length),
                        icon: ArrowUpRight,
                      },
                      { id: 'qr', label: 'QR Settings', badge: '', icon: QrCode },
                      { id: 'refer', label: 'Refer Link', badge: '', icon: Link2 },
                      {
                        id: 'announcement',
                        label: 'Announcement',
                        badge: announcementConfig.enabled ? 'ON' : 'OFF',
                        icon: Megaphone,
                      },
                      {
                        id: 'players',
                        label: 'Players',
                        badge: String(Object.keys(usersMap).length),
                        icon: Users,
                      },
                      {
                        id: 'admin-users',
                        label: 'Admin Users',
                        badge: String(subAdmins.length + 1),
                        icon: UserCog,
                      },
                    ] as const
                  )
                    .filter((item) => allowedPermissions.includes(item.id))
                    .map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          playNavSound();
                          setActiveTab(item.id);
                          setShowAdminMenu(false);
                        }}
                        className={`w-full min-h-[44px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0A0B0F] text-white shadow-sm'
                            : 'text-[#0A0B0F] hover:bg-neutral-100'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </span>
                        {item.badge && (
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold ${
                              active
                                ? 'bg-white/20 text-white'
                                : 'bg-neutral-100 text-neutral-700'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-3 border-t border-neutral-200 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setShowAdminMenu(false);
                    onExitAdmin();
                  }}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 text-xs font-bold text-[#0A0B0F] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Tournament App</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAdminMenu(false);
                    handleAdminLogout();
                  }}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout Admin</span>
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Top Bar (Black surface with White & Red/Green controls) */}
      <header className="sticky top-0 z-30 h-14 w-full max-w-full overflow-hidden bg-[#0A0B0F] border-b border-neutral-800 text-white">
        <div className="mx-auto max-w-7xl h-full px-3 sm:px-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => {
                playTapSound();
                setShowAdminMenu(true);
              }}
              aria-label="Open admin menu"
              className="h-9 w-9 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="h-8 w-8 rounded-lg bg-[#16A34A] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4 text-white" />
            </div>
            <span className="font-brand text-xs sm:text-base font-extrabold tracking-wide truncate min-w-0">
              OP ESPORTS Admin
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-neutral-800 border border-neutral-700 text-[11px] font-bold text-[#16A34A] shrink-0">
              <UserCog className="w-3 h-3" />
              {loggedInAdminUser === ADMIN_USERNAME ? 'Master Admin' : loggedInAdminUser}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => {
                playTapSound();
                onExitAdmin();
              }}
              className="min-h-[34px] px-2.5 sm:px-3 rounded-lg bg-white text-[#0A0B0F] hover:bg-neutral-200 text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>App</span>
            </motion.button>

            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={handleAdminLogout}
              className="min-h-[34px] px-2.5 sm:px-3 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </motion.button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-3 sm:px-6 py-5 sm:py-6 space-y-5 sm:space-y-6 overflow-x-hidden">
        {/* Top Summary Metric Cards including Today Deposit & Today Withdrawal */}
        <section className="grid grid-cols-2 lg:grid-cols-6 gap-2.5 sm:gap-4">
          <button
            type="button"
            onClick={() => {
              playNavSound();
              setActiveTab('home');
            }}
            className="text-left rounded-xl border border-[#16A34A]/40 bg-[#F0FDF4] hover:bg-[#DCFCE7]/70 p-4 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[#15803D]">Today Deposit</p>
              <ArrowDownLeft className="w-4 h-4 text-[#16A34A]" />
            </div>
            <p className="font-mono-num text-2xl font-extrabold text-[#16A34A] mt-1">
              ₹{todayDepositStats.totalAmount}
            </p>
            <p className="text-[11px] font-semibold text-[#15803D] mt-0.5">
              Confirmed: ₹{todayDepositStats.confirmedAmount} · ({todayDepositStats.totalCount})
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              playNavSound();
              setActiveTab('home');
            }}
            className="text-left rounded-xl border border-[#DC2626]/40 bg-[#FEF2F2] hover:bg-[#FEE2E2]/70 p-4 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[#B91C1C]">Today Withdrawal</p>
              <ArrowUpRight className="w-4 h-4 text-[#DC2626]" />
            </div>
            <p className="font-mono-num text-2xl font-extrabold text-[#DC2626] mt-1">
              ₹{todayWithdrawalStats.totalAmount}
            </p>
            <p className="text-[11px] font-semibold text-[#B91C1C] mt-0.5">
              Paid: ₹{todayWithdrawalStats.confirmedAmount} · ({todayWithdrawalStats.totalCount})
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              if (allowedPermissions.includes('matches')) {
                playNavSound();
                setActiveTab('matches');
              }
            }}
            className="text-left rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 p-4 transition-colors cursor-pointer"
          >
            <p className="text-xs font-medium text-neutral-500">Live Matches</p>
            <p className="font-mono-num text-2xl font-bold text-[#0A0B0F] mt-1">
              {matches.length}
            </p>
          </button>
          <button
            type="button"
            onClick={() => {
              if (allowedPermissions.includes('deposits')) {
                playNavSound();
                setActiveTab('deposits');
              }
            }}
            className="text-left rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 p-4 transition-colors cursor-pointer"
          >
            <p className="text-xs font-medium text-neutral-500">Pending Deposits</p>
            <p className="font-mono-num text-2xl font-bold text-[#16A34A] mt-1">
              {pendingDeposits.length}
            </p>
          </button>
          <button
            type="button"
            onClick={() => {
              if (allowedPermissions.includes('withdrawals')) {
                playNavSound();
                setActiveTab('withdrawals');
              }
            }}
            className="text-left rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 p-4 transition-colors cursor-pointer"
          >
            <p className="text-xs font-medium text-neutral-500">Pending Withdrawals</p>
            <p className="font-mono-num text-2xl font-bold text-[#DC2626] mt-1">
              {pendingWithdrawals.length}
            </p>
          </button>
          <button
            type="button"
            onClick={() => {
              if (allowedPermissions.includes('players')) {
                playNavSound();
                setActiveTab('players');
              }
            }}
            className="text-left rounded-xl border border-neutral-200 bg-white hover:bg-neutral-50 p-4 transition-colors cursor-pointer"
          >
            <p className="text-xs font-medium text-neutral-500">Registered Players</p>
            <p className="font-mono-num text-2xl font-bold text-[#0A0B0F] mt-1">
              {Object.keys(usersMap).length}
            </p>
          </button>
        </section>

        {/* Main Content Viewport */}
        <AnimatePresence mode="wait">
          {activeTab === 'home' && (
            <motion.section
              key="tab-home"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-5"
            >
              {/* Header Banner */}
              <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-xl bg-[#0A0B0F] text-white flex items-center justify-center shrink-0">
                    <Home className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-brand text-lg font-extrabold text-[#0A0B0F]">
                        ADMIN HOME · TODAY REPORT
                      </h2>
                      <span className="px-2.5 py-0.5 rounded-md bg-neutral-100 border border-neutral-200 text-[11px] font-bold text-neutral-700">
                        {new Intl.DateTimeFormat('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        }).format(new Date())}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Aaj ka total Today Deposit aur Today Withdrawal live हिसाब-किताब
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      playNavSound();
                      setActiveTab('deposits');
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowDownLeft className="w-4 h-4" />
                    <span>All Deposits ({pendingDeposits.length} Pending)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playNavSound();
                      setActiveTab('withdrawals');
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    <span>All Withdrawals ({pendingWithdrawals.length} Pending)</span>
                  </button>
                </div>
              </div>

              {/* Primary 2 Cards: TODAY DEPOSIT & TODAY WITHDRAWAL */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Today Deposit Card */}
                <div className="rounded-2xl border-2 border-[#16A34A] bg-white p-5 shadow-xs space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F0FDF4] border border-[#16A34A]/30 text-[11px] font-extrabold text-[#16A34A] uppercase tracking-wider">
                        <ArrowDownLeft className="w-3.5 h-3.5" />
                        Today Deposit
                      </span>
                      <p className="font-mono-num text-3xl sm:text-4xl font-extrabold text-[#16A34A] mt-2">
                        ₹{todayDepositStats.totalAmount}
                      </p>
                      <p className="text-xs font-semibold text-neutral-500 mt-1">
                        Aaj total {todayDepositStats.totalCount} deposit request aaya hai
                      </p>
                    </div>
                    <div className="h-12 w-12 rounded-2xl bg-[#16A34A] text-white flex items-center justify-center shrink-0 shadow-sm">
                      <ArrowDownLeft className="w-6 h-6" />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-neutral-100">
                    <div className="rounded-xl bg-[#F0FDF4] border border-[#16A34A]/25 p-3">
                      <p className="text-[11px] font-bold text-[#15803D]">Confirmed (Added)</p>
                      <p className="font-mono-num text-base sm:text-lg font-extrabold text-[#16A34A] mt-0.5">
                        ₹{todayDepositStats.confirmedAmount}
                      </p>
                      <p className="text-[10px] font-semibold text-neutral-500">
                        {todayDepositStats.confirmedCount} approved
                      </p>
                    </div>
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
                      <p className="text-[11px] font-bold text-amber-800">Pending Approval</p>
                      <p className="font-mono-num text-base sm:text-lg font-extrabold text-amber-700 mt-0.5">
                        ₹{todayDepositStats.pendingAmount}
                      </p>
                      <p className="text-[10px] font-semibold text-neutral-500">
                        {todayDepositStats.pendingCount} waiting
                      </p>
                    </div>
                    <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3">
                      <p className="text-[11px] font-bold text-neutral-600">Rejected</p>
                      <p className="font-mono-num text-base sm:text-lg font-extrabold text-neutral-700 mt-0.5">
                        ₹{todayDepositStats.rejectedAmount}
                      </p>
                      <p className="text-[10px] font-semibold text-neutral-500">
                        {todayDepositStats.rejectedCount} rejected
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-bold text-neutral-500">
                      All-Time Confirmed Deposit:{' '}
                      <strong className="font-mono-num text-[#0A0B0F]">
                        ₹{allTimeStats.totalConfirmedDeposits}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        playNavSound();
                        setActiveTab('deposits');
                      }}
                      className="min-h-[34px] px-3 rounded-lg bg-[#0A0B0F] hover:bg-neutral-800 text-white text-xs font-bold cursor-pointer"
                    >
                      Open Deposits →
                    </button>
                  </div>
                </div>

                {/* Today Withdrawal Card */}
                <div className="rounded-2xl border-2 border-[#DC2626] bg-white p-5 shadow-xs space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FEF2F2] border border-[#DC2626]/30 text-[11px] font-extrabold text-[#DC2626] uppercase tracking-wider">
                        <ArrowUpRight className="w-3.5 h-3.5" />
                        Today Withdrawal
                      </span>
                      <p className="font-mono-num text-3xl sm:text-4xl font-extrabold text-[#DC2626] mt-2">
                        ₹{todayWithdrawalStats.totalAmount}
                      </p>
                      <p className="text-xs font-semibold text-neutral-500 mt-1">
                        Aaj total {todayWithdrawalStats.totalCount} withdrawal request aaya hai
                      </p>
                    </div>
                    <div className="h-12 w-12 rounded-2xl bg-[#DC2626] text-white flex items-center justify-center shrink-0 shadow-sm">
                      <ArrowUpRight className="w-6 h-6" />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-neutral-100">
                    <div className="rounded-xl bg-[#FEF2F2] border border-[#DC2626]/25 p-3">
                      <p className="text-[11px] font-bold text-[#B91C1C]">Paid (Completed)</p>
                      <p className="font-mono-num text-base sm:text-lg font-extrabold text-[#DC2626] mt-0.5">
                        ₹{todayWithdrawalStats.confirmedAmount}
                      </p>
                      <p className="text-[10px] font-semibold text-neutral-500">
                        {todayWithdrawalStats.confirmedCount} paid
                      </p>
                    </div>
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
                      <p className="text-[11px] font-bold text-amber-800">Pending Payout</p>
                      <p className="font-mono-num text-base sm:text-lg font-extrabold text-amber-700 mt-0.5">
                        ₹{todayWithdrawalStats.pendingAmount}
                      </p>
                      <p className="text-[10px] font-semibold text-neutral-500">
                        {todayWithdrawalStats.pendingCount} waiting
                      </p>
                    </div>
                    <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3">
                      <p className="text-[11px] font-bold text-neutral-600">Rejected</p>
                      <p className="font-mono-num text-base sm:text-lg font-extrabold text-neutral-700 mt-0.5">
                        ₹{todayWithdrawalStats.rejectedAmount}
                      </p>
                      <p className="text-[10px] font-semibold text-neutral-500">
                        {todayWithdrawalStats.rejectedCount} refunded
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-bold text-neutral-500">
                      All-Time Paid Withdrawal:{' '}
                      <strong className="font-mono-num text-[#0A0B0F]">
                        ₹{allTimeStats.totalConfirmedWithdrawals}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        playNavSound();
                        setActiveTab('withdrawals');
                      }}
                      className="min-h-[34px] px-3 rounded-lg bg-[#0A0B0F] hover:bg-neutral-800 text-white text-xs font-bold cursor-pointer"
                    >
                      Open Withdrawals →
                    </button>
                  </div>
                </div>
              </div>

              {/* Today's Deposit & Withdrawal Live Lists */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Today's Deposits List */}
                <div className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#16A34A]" />
                      <h3 className="font-brand text-sm font-extrabold text-[#0A0B0F]">
                        TODAY&apos;S DEPOSITS ({todayDeposits.length})
                      </h3>
                    </div>
                    <span className="font-mono-num text-xs font-extrabold text-[#16A34A]">
                      Total: ₹{todayDepositStats.totalAmount}
                    </span>
                  </div>

                  {todayDeposits.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-6 text-center">
                      <p className="text-xs font-bold text-neutral-500">
                        Aaj abhi tak koi deposit request nahi aaya hai.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                      {todayDeposits.map((item) => {
                        const st = normalizeStatus(item.status);
                        const user = usersMap[item.regKey];
                        const uid5 = user?.userId || derive5DigitUserId(item.regKey);
                        return (
                          <div
                            key={item.id}
                            className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                          >
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono-num text-base font-extrabold text-[#16A34A]">
                                  +₹{item.amount}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                                    st === 'confirmed'
                                      ? 'bg-[#16A34A] text-white'
                                      : st === 'rejected'
                                        ? 'bg-[#DC2626] text-white'
                                        : 'bg-amber-500 text-white'
                                  }`}
                                >
                                  {st}
                                </span>
                                <span className="text-[11px] font-bold text-[#0A0B0F]">
                                  {user?.ign || item.regKey}
                                </span>
                                <span className="font-mono-num text-[11px] font-bold text-neutral-500">
                                  ID: {uid5}
                                </span>
                              </div>
                              <p className="text-[11px] text-neutral-500">
                                UTR: <strong className="font-mono-num text-[#0A0B0F]">{item.utr || 'N/A'}</strong> ·{' '}
                                {formatTs(item.timestamp)}
                              </p>
                            </div>

                            {st === 'processing' && (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={() => handleDepositAction(item, 'confirm')}
                                  className="min-h-[32px] px-3 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={() => handleDepositAction(item, 'reject')}
                                  className="min-h-[32px] px-2.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
                                >
                                  Reject
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Today's Withdrawals List */}
                <div className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" />
                      <h3 className="font-brand text-sm font-extrabold text-[#0A0B0F]">
                        TODAY&apos;S WITHDRAWALS ({todayWithdrawals.length})
                      </h3>
                    </div>
                    <span className="font-mono-num text-xs font-extrabold text-[#DC2626]">
                      Total: ₹{todayWithdrawalStats.totalAmount}
                    </span>
                  </div>

                  {todayWithdrawals.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-6 text-center">
                      <p className="text-xs font-bold text-neutral-500">
                        Aaj abhi tak koi withdrawal request nahi aaya hai.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                      {todayWithdrawals.map((item) => {
                        const st = normalizeStatus(item.status);
                        const user = usersMap[item.regKey];
                        const uid5 = user?.userId || derive5DigitUserId(item.regKey);
                        return (
                          <div
                            key={item.id}
                            className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                          >
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono-num text-base font-extrabold text-[#DC2626]">
                                  -₹{item.amount}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                                    st === 'confirmed'
                                      ? 'bg-[#16A34A] text-white'
                                      : st === 'rejected'
                                        ? 'bg-[#DC2626] text-white'
                                        : 'bg-amber-500 text-white'
                                  }`}
                                >
                                  {st === 'confirmed' ? 'PAID' : st}
                                </span>
                                <span className="text-[11px] font-bold text-[#0A0B0F]">
                                  {user?.ign || item.regKey}
                                </span>
                                <span className="font-mono-num text-[11px] font-bold text-neutral-500">
                                  ID: {uid5}
                                </span>
                              </div>
                              <p className="text-[11px] text-neutral-500">
                                UPI: <strong className="font-mono-num text-[#0A0B0F]">{item.upiId}</strong> ·{' '}
                                {formatTs(item.timestamp)}
                              </p>
                            </div>

                            {st === 'processing' && (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={() => handleWithdrawalAction(item, 'confirm')}
                                  className="min-h-[32px] px-3 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold cursor-pointer"
                                >
                                  Mark Paid
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={() => handleWithdrawalAction(item, 'reject')}
                                  className="min-h-[32px] px-2.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
                                >
                                  Reject
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </motion.section>
          )}

          {activeTab === 'matches' && (
            <motion.section
              key="tab-matches"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-4"
            >
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-white p-1.5 rounded-xl border border-neutral-200">
                  {(
                    [
                      { id: 'All', label: 'All Matches' },
                      { id: 'Better Royal Game', label: 'BETTER ROYAL GAME' },
                      { id: 'Class Squad', label: 'CLASS SQUAD' },
                      { id: 'Solo', label: 'Solo' },
                      { id: 'Duo', label: 'Duo' },
                      { id: 'Squad', label: 'Squad' },
                      { id: 'Clash Squad 4v4', label: 'Clash Squad 4v4' },
                    ] as const
                  ).map((filterItem) => (
                    <button
                      key={filterItem.id}
                      type="button"
                      onClick={() => {
                        playNavSound();
                        setMatchModeFilter(filterItem.id);
                      }}
                      className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        matchModeFilter === filterItem.id
                          ? 'bg-[#0A0B0F] text-white'
                          : 'bg-white text-neutral-700 hover:bg-neutral-100'
                      }`}
                    >
                      {filterItem.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    type="button"
                    onClick={openCreateMatch}
                    className="flex-1 sm:flex-initial min-h-[44px] px-5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold shadow-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Match</span>
                  </motion.button>

                  {matches.length > 0 && (
                    <>
                      {confirmDeleteAllMatches ? (
                        <div className="flex items-center gap-1.5 bg-[#FEF2F2] border border-[#DC2626]/40 px-3 py-1.5 rounded-xl">
                          <span className="text-xs font-bold text-[#DC2626]">
                            Delete ALL {matches.length} Matches?
                          </span>
                          <button
                            type="button"
                            disabled={busyId === 'del-all-matches'}
                            onClick={handleDeleteAllMatchesConfirm}
                            className="min-h-[32px] px-3 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
                          >
                            {busyId === 'del-all-matches' ? 'Deleting...' : 'Yes, Delete All'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              playTapSound();
                              setConfirmDeleteAllMatches(false);
                            }}
                            className="min-h-[32px] px-2.5 rounded-lg border border-neutral-300 bg-white text-[#0A0B0F] text-xs font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            playTapSound();
                            setConfirmDeleteAllMatches(true);
                          }}
                          className="min-h-[44px] px-4 rounded-xl border border-[#DC2626]/35 bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Delete All Matches</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {filteredMatches.length === 0 ? (
                <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center">
                  <Gamepad2 className="w-10 h-10 text-neutral-400 mx-auto mb-2" />
                  <p className="text-sm font-bold text-[#0A0B0F]">
                    No active matches — User screen shows &quot;Wait 1 Hour · Coming Soon&quot;
                  </p>
                  <p className="text-xs text-neutral-500 mt-1">
                    Click Create Match to launch a new Better Royal Game or Class Squad room.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredMatches.map((match) => (
                    <motion.article
                      layout
                      key={match.id}
                      className="rounded-xl border border-neutral-200 bg-white p-5 flex flex-col justify-between space-y-4"
                    >
                      <div>
                        {/* Match Logo / Banner Preview */}
                        <div className="relative aspect-[16/9] w-full rounded-lg overflow-hidden bg-[#0A0B0F] mb-3 border border-neutral-200">
                          <img
                            src={getMatchModeBanner(match.mode, match.title, match.bannerUrl)}
                            alt={match.title}
                            className="h-full w-full object-cover object-center"
                          />
                          <span className="absolute top-2 left-2 px-2.5 py-1 rounded-md bg-black/75 text-white text-[10px] font-bold uppercase tracking-wider">
                            {match.mode === 'Clash Squad 4v4'
                              ? 'CLASS SQUAD'
                              : 'BETTER ROYAL GAME'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                          <span className="truncate font-medium">
                            {match.map} · {match.mode} · {match.status}
                          </span>
                          <span className="font-mono-num font-bold text-[#0A0B0F]">
                            #{getMatchCode(match)}
                          </span>
                        </div>

                        <h3 className="font-display text-xl font-bold text-[#0A0B0F] mt-1">
                          {match.title}
                        </h3>
                        <p className="text-xs text-neutral-600 mt-0.5 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-neutral-400" />
                          <span>{match.scheduleLabel}</span>
                        </p>

                        <div className="mt-3 grid grid-cols-4 gap-2 py-2.5 border-y border-neutral-200 text-xs">
                          <div>
                            <p className="text-[11px] text-neutral-500">Entry</p>
                            <p className="font-mono-num font-bold text-[#0A0B0F]">
                              ₹{match.entryFee}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-neutral-500">Prize</p>
                            <p className="font-mono-num font-bold text-[#16A34A]">
                              ₹{match.prizePool}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-neutral-500">Per Kill</p>
                            <p className="font-mono-num font-bold text-[#0A0B0F]">
                              ₹{match.perKill}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-neutral-500">Slots</p>
                            <p className="font-mono-num font-bold text-[#0A0B0F]">
                              {match.joinedCount}/{match.totalSlots}
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-neutral-600">
                          <span className="truncate">
                            Room ID:{' '}
                            <strong className="font-mono-num text-[#0A0B0F]">
                              {match.roomId || 'Not set'}
                            </strong>
                          </span>
                          <span className="truncate">
                            Pass:{' '}
                            <strong className="font-mono-num text-[#0A0B0F]">
                              {match.roomPass || 'Not set'}
                            </strong>
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <motion.button
                          whileTap={{ scale: 0.96 }}
                          type="button"
                          onClick={() => openQuickRoomModal(match)}
                          className="min-h-[38px] px-3 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>Send Room ID/Pass</span>
                        </motion.button>

                        <motion.button
                          whileTap={{ scale: 0.96 }}
                          type="button"
                          onClick={() => openEditMatch(match)}
                          className="min-h-[38px] px-3 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 text-[#0A0B0F] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit & Rules</span>
                        </motion.button>

                        <motion.button
                          whileTap={{ scale: 0.96 }}
                          type="button"
                          onClick={() => {
                            playTapSound();
                            setPlayersModalMatch(match);
                          }}
                          className="min-h-[38px] px-3 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 text-[#0A0B0F] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>Players ({match.joinedCount})</span>
                        </motion.button>

                        <motion.button
                          whileTap={{ scale: 0.96 }}
                          type="button"
                          onClick={() => {
                            playNavSound();
                            setActiveTab('game-win');
                          }}
                          className="min-h-[38px] px-3 rounded-lg bg-[#0A0B0F] hover:bg-neutral-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trophy className="w-3.5 h-3.5 text-[#FACC15]" />
                          <span>GAME WIN ({match.joinedCount})</span>
                        </motion.button>

                        {deleteConfirmId === match.id ? (
                          <div className="flex items-center gap-1.5 ml-auto">
                            <button
                              type="button"
                              disabled={busyId === match.id}
                              onClick={() => handleDeleteMatch(match.id)}
                              className="min-h-[38px] px-3 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(null)}
                              className="min-h-[38px] px-2.5 rounded-lg border border-neutral-300 bg-white text-[#0A0B0F] text-xs font-bold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <motion.button
                            whileTap={{ scale: 0.96 }}
                            type="button"
                            onClick={() => {
                              playTapSound();
                              setDeleteConfirmId(match.id);
                            }}
                            aria-label="Delete match"
                            className="min-h-[38px] px-3 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold inline-flex items-center gap-1 ml-auto cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </motion.button>
                        )}
                      </div>
                    </motion.article>
                  ))}
                </div>
              )}
            </motion.section>
          )}

          {/* TAB 2: GAME WIN — ROOM ID/PASS STATUS, PLAYING PLAYERS, ENTRY COLLECTION & + / - WIN PAYOUTS */}
          {activeTab === 'game-win' && (
            <motion.section
              key="tab-game-win"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-4"
            >
              {/* Top Header & Explanation Banner */}
              <div className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="h-8 w-8 rounded-lg bg-[#16A34A] text-white flex items-center justify-center shrink-0">
                      <Trophy className="w-4 h-4" />
                    </span>
                    <h2 className="font-brand text-lg font-extrabold text-[#0A0B0F]">
                      GAME WIN · Live Match Players, Entry Collection &amp; Prize Payout (+ / -)
                    </h2>
                  </div>
                  <p className="text-xs text-neutral-600">
                    Yahan dekhein kis match me Room ID &amp; Password bhej diya gaya hai, kaun-kaun player (Game Name + UID) khel raha hai, total kitna Entry paise aaya hai, aur jo win kare usko <strong className="text-[#16A34A]">+ Send Win Paise</strong> ya <strong className="text-[#DC2626]">- Minus Paise</strong> se turant paise bhejein.
                  </p>
                </div>

                {/* Filter Buttons & Search */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {(
                    [
                      { id: 'all', label: `All Matches (${matches.length})` },
                      {
                        id: 'room-sent',
                        label: `Room ID Sent (${matches.filter((m) => Boolean(m.roomId?.trim())).length})`,
                      },
                      {
                        id: 'with-players',
                        label: `Active Players (${
                          matches.filter(
                            (m) =>
                              (allMatchPlayersMap[m.id]?.length || 0) > 0 ||
                              (m.joinedCount || 0) > 0
                          ).length
                        })`,
                      },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        playTapSound();
                        setGameWinFilter(f.id);
                      }}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        gameWinFilter === f.id
                          ? 'bg-[#0A0B0F] text-white'
                          : 'border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Search Bar for Match / Player IGN / Free Fire UID */}
              <div className="relative">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={gameWinSearch}
                  onChange={(e) => setGameWinSearch(e.target.value)}
                  placeholder="Search by Match Name, #Code, Player Free Fire Game Name (IGN), or Free Fire UID..."
                  className="w-full min-h-[44px] rounded-xl border border-neutral-200 bg-white pl-10 pr-4 text-xs font-semibold text-[#0A0B0F] placeholder-neutral-400 focus:border-[#0A0B0F] focus:outline-none"
                />
              </div>

              {/* Matches & Joined Players Cards */}
              {(() => {
                const q = gameWinSearch.trim().toLowerCase();
                const allRegisteredPlayers = Object.values(usersMap);

                const filteredGameWinMatches = matches.filter((m) => {
                  const joinedRecords = allMatchPlayersMap[m.id] || [];
                  if (gameWinFilter === 'room-sent' && !m.roomId?.trim()) {
                    return false;
                  }
                  if (
                    gameWinFilter === 'with-players' &&
                    joinedRecords.length === 0 &&
                    (m.joinedCount || 0) === 0
                  ) {
                    return false;
                  }
                  if (!q) return true;
                  const code = getMatchCode(m).toLowerCase();
                  if (
                    m.title.toLowerCase().includes(q) ||
                    code.includes(q) ||
                    m.mode.toLowerCase().includes(q) ||
                    (m.roomId || '').toLowerCase().includes(q)
                  ) {
                    return true;
                  }
                  return joinedRecords.some((p) => {
                    const u = usersMap[p.regKey];
                    const ign = (p.ign || u?.ign || '').toLowerCase();
                    const uid = (p.ffUid || u?.ffUid || '').toLowerCase();
                    const phone = (p.whatsappNumber || u?.whatsappNumber || '').toLowerCase();
                    return ign.includes(q) || uid.includes(q) || phone.includes(q);
                  });
                });

                if (filteredGameWinMatches.length === 0) {
                  return (
                    <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center space-y-2">
                      <Trophy className="w-10 h-10 text-neutral-400 mx-auto" />
                      <p className="text-sm font-bold text-[#0A0B0F]">
                        No matches found in GAME WIN
                      </p>
                      <p className="text-xs text-neutral-500">
                        Matches tab me match create karein ya filter ko &ldquo;All Matches&rdquo; par set karein.
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="space-y-5">
                    {filteredGameWinMatches.map((match) => {
                      const code = getMatchCode(match);
                      const rawJoinedList = allMatchPlayersMap[match.id] || [];
                      // If players joined via app, show them; if no joined records yet in Firebase for this match, also allow viewing registered players so admin can always test/send prizes
                      const hasRealJoined = rawJoinedList.length > 0;
                      const displayPlayers: MatchPlayerRecord[] = hasRealJoined
                        ? rawJoinedList
                        : allRegisteredPlayers.map((u, idx) => ({
                            regKey: u.regKey,
                            registrationNumber: u.registrationNumber,
                            whatsappNumber: u.whatsappNumber,
                            ign: u.ign || '',
                            ffUid: u.ffUid || '',
                            slotNumber: idx + 1,
                            joinedAt: u.createdAt || Date.now(),
                            entryPaid: match.entryFee,
                            winningGiven: 0,
                          }));

                      const entryFee = Math.max(0, Number(match.entryFee) || 0);
                      const effectivePlayerCount = hasRealJoined
                        ? rawJoinedList.length
                        : Math.max(rawJoinedList.length, Number(match.joinedCount) || 0);
                      const totalEntryCollected = hasRealJoined
                        ? rawJoinedList.reduce(
                            (sum, p) =>
                              sum +
                              (typeof p.entryPaid === 'number' ? p.entryPaid : entryFee),
                            0
                          )
                        : effectivePlayerCount * entryFee;
                      const totalWinningSentInMatch = rawJoinedList.reduce(
                        (sum, p) => sum + (Number(p.winningGiven) || 0),
                        0
                      );
                      const hasRoomCredentials = Boolean(
                        match.roomId?.trim() || match.roomPass?.trim()
                      );

                      return (
                        <div
                          key={match.id}
                          className="rounded-2xl border-2 border-neutral-200 bg-white overflow-hidden shadow-xs"
                        >
                          {/* Match Top Header Bar */}
                          <div className="bg-[#0A0B0F] text-white px-4 sm:px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2 py-0.5 rounded-md bg-white/15 font-mono-num text-xs font-extrabold text-white">
                                  #{code}
                                </span>
                                <span className="px-2.5 py-0.5 rounded-md bg-[#16A34A] text-white text-[11px] font-extrabold uppercase">
                                  {match.mode}
                                </span>
                                <span className="text-xs text-neutral-300">
                                  {match.map} · {match.scheduleLabel}
                                </span>
                              </div>
                              <h3 className="font-brand text-lg sm:text-xl font-extrabold text-white">
                                {match.title}
                              </h3>
                            </div>

                            {/* Room ID & Password Status Box */}
                            <div className="flex flex-wrap items-center gap-2.5">
                              <div
                                className={`rounded-xl border px-3.5 py-2 text-xs ${
                                  hasRoomCredentials
                                    ? 'border-[#16A34A]/60 bg-[#16A34A]/15 text-white'
                                    : 'border-neutral-700 bg-neutral-900 text-neutral-300'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <KeyRound
                                    className={`w-3.5 h-3.5 shrink-0 ${
                                      hasRoomCredentials ? 'text-[#4ADE80]' : 'text-neutral-400'
                                    }`}
                                  />
                                  <span className="font-bold">
                                    {hasRoomCredentials
                                      ? 'Room ID & Pass Players Ko Mil Gaya Hai'
                                      : 'Room ID & Pass Not Sent Yet'}
                                  </span>
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-3 font-mono-num text-xs">
                                  <span>
                                    ID:{' '}
                                    <strong className="text-[#4ADE80]">
                                      {match.roomId || 'Not set'}
                                    </strong>
                                  </span>
                                  <span>
                                    Pass:{' '}
                                    <strong className="text-[#4ADE80]">
                                      {match.roomPass || 'Not set'}
                                    </strong>
                                  </span>
                                  {hasRoomCredentials && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        copyValue(
                                          `Match: ${match.title} (#${code}) | Room ID: ${match.roomId || ''} | Pass: ${match.roomPass || ''}`
                                        )
                                      }
                                      className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-[11px] font-bold text-white inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Copy className="w-3 h-3" />
                                      <span>Copy ID/Pass</span>
                                    </button>
                                  )}
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => openQuickRoomModal(match)}
                                className="min-h-[38px] px-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                                <span>
                                  {hasRoomCredentials ? 'Update ID/Pass' : 'Send ID/Pass'}
                                </span>
                              </button>
                            </div>
                          </div>

                          {/* Match Financial Summary Strip (Entry Fee, Players, Total Entry Collected, Prize Pool, Sent) */}
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 bg-neutral-50 border-b border-neutral-200 px-4 sm:px-5 py-3 text-xs">
                            <div className="rounded-xl bg-white border border-neutral-200 px-3 py-2">
                              <p className="text-[11px] font-semibold text-neutral-500">
                                Entry Fee (Per Player)
                              </p>
                              <p className="font-mono-num text-sm font-extrabold text-[#0A0B0F] mt-0.5">
                                {entryFee === 0 ? 'FREE (₹0)' : `₹${entryFee}`}
                              </p>
                            </div>

                            <div className="rounded-xl bg-white border border-neutral-200 px-3 py-2">
                              <p className="text-[11px] font-semibold text-neutral-500">
                                Players Playing
                              </p>
                              <p className="font-mono-num text-sm font-extrabold text-[#0A0B0F] mt-0.5">
                                {hasRealJoined
                                  ? `${rawJoinedList.length} Joined`
                                  : `${effectivePlayerCount} / ${match.totalSlots} Slots`}
                              </p>
                            </div>

                            <div className="rounded-xl bg-[#F0FDF4] border border-[#16A34A]/35 px-3 py-2">
                              <p className="text-[11px] font-bold text-[#15803D]">
                                Total Entry Paise Aaya
                              </p>
                              <p className="font-mono-num text-base font-extrabold text-[#16A34A] mt-0.5">
                                ₹{totalEntryCollected}
                              </p>
                            </div>

                            <div className="rounded-xl bg-white border border-neutral-200 px-3 py-2">
                              <p className="text-[11px] font-semibold text-neutral-500">
                                Match Prize / Per Kill
                              </p>
                              <p className="font-mono-num text-sm font-extrabold text-[#0A0B0F] mt-0.5">
                                ₹{match.prizePool} · Kill ₹{match.perKill}
                              </p>
                            </div>

                            <div className="rounded-xl bg-white border border-neutral-200 px-3 py-2 col-span-2 sm:col-span-1">
                              <p className="text-[11px] font-semibold text-neutral-500">
                                Total Winning Sent
                              </p>
                              <p className="font-mono-num text-sm font-extrabold text-[#16A34A] mt-0.5">
                                ₹{totalWinningSentInMatch}
                              </p>
                            </div>
                          </div>

                          {/* Players Playing in This Game & + / - Prize Payout Controls */}
                          <div className="p-4 sm:p-5 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h4 className="text-xs font-extrabold uppercase tracking-wider text-neutral-600 flex items-center gap-1.5">
                                <Users className="w-4 h-4 text-[#0A0B0F]" />
                                <span>
                                  {hasRealJoined
                                    ? `Players Playing in This Match (${rawJoinedList.length})`
                                    : `All Registered Players (${displayPlayers.length}) — Select Winner & Send + / - Paise`}
                                </span>
                              </h4>
                              <span className="text-[11px] font-semibold text-neutral-500">
                                Click <strong className="text-[#16A34A]">+ Send Win Paise</strong> to add winning money or <strong className="text-[#DC2626]">- Minus</strong> to deduct
                              </span>
                            </div>

                            {displayPlayers.length === 0 ? (
                              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-6 text-center text-xs text-neutral-500">
                                Abhi is match me koi registered player nahi hai.
                              </div>
                            ) : (
                              <div className="space-y-2.5">
                                {displayPlayers.map((p, idx) => {
                                  const u = usersMap[p.regKey];
                                  const ign = (p.ign || u?.ign || 'No Game Name').trim();
                                  const ffUid = (p.ffUid || u?.ffUid || 'Not set').trim();
                                  const uid5 = u?.userId || derive5DigitUserId(p.regKey);
                                  const phone =
                                    p.whatsappNumber ||
                                    u?.whatsappNumber ||
                                    p.registrationNumber ||
                                    p.regKey;
                                  const entryPaidByPlayer =
                                    typeof p.entryPaid === 'number'
                                      ? p.entryPaid
                                      : entryFee;
                                  const winningGivenInMatch = Number(p.winningGiven) || 0;
                                  const currentWinBal = Number(u?.withdrawBalance) || 0;
                                  const currentTotalBal =
                                    u?.balance !== undefined
                                      ? Number(u.balance)
                                      : (Number(u?.depositBalance) || 0) + currentWinBal;

                                  const inputKey = `${match.id}__${p.regKey}`;
                                  const defaultPrizeSuggestion =
                                    match.perKill > 0
                                      ? match.perKill
                                      : match.prizePool > 0
                                        ? match.prizePool
                                        : 50;
                                  const currentInputAmt = getGameWinInputAmount(
                                    inputKey,
                                    defaultPrizeSuggestion
                                  );
                                  const rawInputStr =
                                    gameWinAmounts[inputKey] !== undefined
                                      ? gameWinAmounts[inputKey]
                                      : String(defaultPrizeSuggestion);

                                  const plusBusy = busyId === `gw-plus-${inputKey}`;
                                  const minusBusy = busyId === `gw-minus-${inputKey}`;

                                  return (
                                    <div
                                      key={`${match.id}-${p.regKey}`}
                                      className="rounded-xl border border-neutral-200 bg-neutral-50/70 hover:bg-white p-3.5 sm:p-4 transition-colors flex flex-col xl:flex-row xl:items-center justify-between gap-3.5"
                                    >
                                      {/* Left: Player Slot, Free Fire Game Name (IGN), Free Fire UID & Entry Paid */}
                                      <div className="space-y-1.5 min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <span className="px-2 py-0.5 rounded-md bg-[#0A0B0F] text-white font-mono-num text-xs font-extrabold">
                                            Slot #{p.slotNumber || idx + 1}
                                          </span>
                                          <span className="font-brand text-base font-extrabold text-[#0A0B0F]">
                                            {ign}
                                          </span>
                                          <span className="px-2 py-0.5 rounded-md bg-neutral-200/80 text-[#0A0B0F] font-mono-num text-[11px] font-bold">
                                            5-Digit ID: {uid5}
                                          </span>
                                          <span className="px-2 py-0.5 rounded-md bg-[#DCFCE7] text-[#15803D] font-mono-num text-[11px] font-extrabold">
                                            Entry Diya: ₹{entryPaidByPlayer}
                                          </span>
                                          {winningGivenInMatch > 0 && (
                                            <span className="px-2 py-0.5 rounded-md bg-[#FEF9C3] border border-[#FACC15] text-[#854D0E] font-mono-num text-[11px] font-extrabold">
                                              Won in Match: +₹{winningGivenInMatch}
                                            </span>
                                          )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-600">
                                          <span className="inline-flex items-center gap-1.5 font-mono-num font-bold text-[#0A0B0F] bg-white border border-neutral-200 px-2.5 py-1 rounded-lg">
                                            <span>Free Fire UID:</span>
                                            <strong className="text-[#16A34A]">{ffUid}</strong>
                                            {ffUid && ffUid !== 'Not set' && (
                                              <button
                                                type="button"
                                                onClick={() => copyValue(ffUid)}
                                                className="ml-1 text-neutral-500 hover:text-[#0A0B0F] cursor-pointer"
                                                title="Copy Free Fire UID"
                                              >
                                                {copiedText === ffUid ? (
                                                  <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                                                ) : (
                                                  <Copy className="w-3.5 h-3.5" />
                                                )}
                                              </button>
                                            )}
                                          </span>

                                          <span className="font-mono-num">
                                            Phone: <strong className="text-[#0A0B0F]">{phone}</strong>
                                          </span>

                                          <span className="font-mono-num">
                                            Wallet Balance:{' '}
                                            <strong className="text-[#0A0B0F]">
                                              ₹{currentTotalBal}
                                            </strong>{' '}
                                            (Winning: <strong className="text-[#16A34A]">₹{currentWinBal}</strong>)
                                          </span>
                                        </div>
                                      </div>

                                      {/* Right: Interactive + / - Winning Money Controls */}
                                      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0 pt-2 xl:pt-0 border-t xl:border-t-0 border-neutral-200">
                                        {/* Quick Preset Chips (+1 Kill, Full Prize, -50, +50) */}
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          {match.perKill > 0 && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setGameWinInputAmount(
                                                  inputKey,
                                                  match.perKill
                                                )
                                              }
                                              className="px-2 py-1 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 text-[11px] font-bold text-[#0A0B0F] cursor-pointer"
                                            >
                                              1 Kill (₹{match.perKill})
                                            </button>
                                          )}
                                          {match.prizePool > 0 && (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setGameWinInputAmount(
                                                  inputKey,
                                                  match.prizePool
                                                )
                                              }
                                              className="px-2 py-1 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 text-[11px] font-bold text-[#0A0B0F] cursor-pointer"
                                            >
                                              Full Prize (₹{match.prizePool})
                                            </button>
                                          )}
                                        </div>

                                        {/* Stepper: [ - ] [ ₹ Amount ] [ + ] */}
                                        <div className="flex items-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setGameWinInputAmount(
                                                inputKey,
                                                currentInputAmt - 10
                                              )
                                            }
                                            title="Decrease amount by ₹10"
                                            className="h-10 w-10 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 text-[#0A0B0F] flex items-center justify-center font-extrabold cursor-pointer"
                                          >
                                            <Minus className="w-4 h-4" />
                                          </button>

                                          <div className="relative w-24">
                                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono-num text-xs font-extrabold text-neutral-500">
                                              ₹
                                            </span>
                                            <input
                                              type="number"
                                              min={0}
                                              step={1}
                                              value={rawInputStr}
                                              onChange={(e) =>
                                                setGameWinAmounts((prev) => ({
                                                  ...prev,
                                                  [inputKey]: e.target.value,
                                                }))
                                              }
                                              className="w-full h-10 rounded-xl border border-neutral-300 bg-white pl-6 pr-2 font-mono-num text-sm font-extrabold text-[#0A0B0F] text-center focus:border-[#0A0B0F] focus:outline-none"
                                            />
                                          </div>

                                          <button
                                            type="button"
                                            onClick={() =>
                                              setGameWinInputAmount(
                                                inputKey,
                                                currentInputAmt + 10
                                              )
                                            }
                                            title="Increase amount by ₹10"
                                            className="h-10 w-10 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 text-[#0A0B0F] flex items-center justify-center font-extrabold cursor-pointer"
                                          >
                                            <Plus className="w-4 h-4" />
                                          </button>
                                        </div>

                                        {/* Direct + Send Win Paise and - Minus Paise Action Buttons */}
                                        <div className="flex items-center gap-1.5">
                                          <motion.button
                                            whileTap={{ scale: 0.96 }}
                                            type="button"
                                            disabled={plusBusy || minusBusy}
                                            onClick={() =>
                                              handleGameWinAdjust(
                                                match,
                                                p.regKey,
                                                ign,
                                                1,
                                                defaultPrizeSuggestion
                                              )
                                            }
                                            className="min-h-[40px] px-3.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-xs"
                                          >
                                            <Plus className="w-4 h-4" />
                                            <span>
                                              {plusBusy
                                                ? 'Sending...'
                                                : `Send +₹${currentInputAmt}`}
                                            </span>
                                          </motion.button>

                                          <motion.button
                                            whileTap={{ scale: 0.96 }}
                                            type="button"
                                            disabled={plusBusy || minusBusy}
                                            onClick={() =>
                                              handleGameWinAdjust(
                                                match,
                                                p.regKey,
                                                ign,
                                                -1,
                                                defaultPrizeSuggestion
                                              )
                                            }
                                            title="Deduct money from this player's wallet"
                                            className="min-h-[40px] px-3 rounded-xl border border-[#DC2626]/40 bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] text-xs font-extrabold inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                                          >
                                            <Minus className="w-3.5 h-3.5" />
                                            <span>
                                              {minusBusy ? '...' : `₹${currentInputAmt}`}
                                            </span>
                                          </motion.button>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </motion.section>
          )}

          {activeTab === 'deposits' && (
            <motion.section
              key="tab-deposits"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-4"
            >
              <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-neutral-200 self-start w-fit">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'processing', label: 'Processing' },
                    { id: 'confirmed', label: 'Confirmed' },
                    { id: 'rejected', label: 'Rejected' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      playNavSound();
                      setDepositFilter(f.id);
                    }}
                    className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      depositFilter === f.id
                        ? 'bg-[#0A0B0F] text-white'
                        : 'bg-white text-neutral-700 hover:bg-neutral-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredDeposits.length === 0 ? (
                <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center">
                  <ArrowDownLeft className="w-10 h-10 text-neutral-400 mx-auto mb-2" />
                  <p className="text-sm font-bold text-[#0A0B0F]">No deposit requests</p>
                  <p className="text-xs text-neutral-500 mt-1">
                    Player deposit submissions will appear here for confirmation.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredDeposits.map((item) => {
                    const st = normalizeStatus(item.status);
                    const u = usersMap[item.regKey];
                    const uid5 = u?.userId || derive5DigitUserId(item.regKey);
                    const isBusy = busyId === item.id;
                    return (
                      <motion.div
                        layout
                        key={`${item.regKey}-${item.id}`}
                        className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                            <span className="font-bold text-[#0A0B0F]">
                              {u?.ign || item.regKey}
                            </span>
                            <span>·</span>
                            <span className="font-mono-num">User ID {uid5}</span>
                            <span>·</span>
                            <span>{item.qrUsed === 'qr2' ? 'QR 2' : 'QR 1'}</span>
                            <span>·</span>
                            <span>{formatTs(item.timestamp)}</span>
                          </div>
                          <p className="text-xs text-neutral-600">
                            UTR:{' '}
                            <strong className="font-mono-num text-[#0A0B0F]">
                              {item.utr || 'Not entered'}
                            </strong>
                            {u?.whatsappNumber ? ` · +91 ${u.whatsappNumber}` : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 shrink-0">
                          <div className="text-right mr-1">
                            <p className="font-mono-num text-base font-bold text-[#16A34A]">
                              +₹{item.amount}
                            </p>
                            <p
                              className={`text-[11px] font-bold ${
                                st === 'confirmed'
                                  ? 'text-[#16A34A]'
                                  : st === 'rejected'
                                    ? 'text-[#DC2626]'
                                    : 'text-amber-600'
                              }`}
                            >
                              {st === 'confirmed'
                                ? 'Deposit Success'
                                : st === 'rejected'
                                  ? 'Rejected'
                                  : 'Processing Request'}
                            </p>
                          </div>

                          {st === 'processing' && (
                            <div className="flex items-center gap-2">
                              <motion.button
                                whileTap={{ scale: 0.96 }}
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDepositAction(item, 'confirm')}
                                className="min-h-[38px] px-3.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{isBusy ? 'Saving...' : 'Deposit Success'}</span>
                              </motion.button>
                              <motion.button
                                whileTap={{ scale: 0.96 }}
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDepositAction(item, 'reject')}
                                className="min-h-[38px] px-3.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </motion.button>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </motion.section>
          )}

          {activeTab === 'withdrawals' && (
            <motion.section
              key="tab-withdrawals"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-4"
            >
              <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-neutral-200 self-start w-fit">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'processing', label: 'Processing' },
                    { id: 'confirmed', label: 'Paid' },
                    { id: 'rejected', label: 'Rejected' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      playNavSound();
                      setWithdrawFilter(f.id);
                    }}
                    className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      withdrawFilter === f.id
                        ? 'bg-[#0A0B0F] text-white'
                        : 'bg-white text-neutral-700 hover:bg-neutral-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredWithdrawals.length === 0 ? (
                <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center">
                  <ArrowUpRight className="w-10 h-10 text-neutral-400 mx-auto mb-2" />
                  <p className="text-sm font-bold text-[#0A0B0F]">No withdrawal requests</p>
                  <p className="text-xs text-neutral-500 mt-1">
                    Player withdrawal requests and their UPI IDs will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredWithdrawals.map((item) => {
                    const st = normalizeStatus(item.status);
                    const u = usersMap[item.regKey];
                    const uid5 = u?.userId || derive5DigitUserId(item.regKey);
                    const isBusy = busyId === item.id;
                    return (
                      <motion.div
                        layout
                        key={`${item.regKey}-${item.id}`}
                        className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                            <span className="font-bold text-[#0A0B0F]">
                              {u?.ign || item.regKey}
                            </span>
                            <span>·</span>
                            <span className="font-mono-num">User ID {uid5}</span>
                            <span>·</span>
                            <span>{formatTs(item.timestamp)}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs text-neutral-600">
                              UPI ID:{' '}
                              <strong className="font-mono-num text-[#0A0B0F]">
                                {item.upiId}
                              </strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => copyValue(item.upiId)}
                              className="px-2 py-1 rounded-md border border-neutral-300 bg-white hover:bg-neutral-100 text-[11px] font-bold text-[#0A0B0F] inline-flex items-center gap-1 cursor-pointer"
                            >
                              {copiedText === item.upiId ? (
                                <>
                                  <Check className="w-3 h-3 text-[#16A34A]" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy UPI</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 shrink-0">
                          <div className="text-right mr-1">
                            <p className="font-mono-num text-base font-bold text-[#DC2626]">
                              -₹{item.amount}
                            </p>
                            <p
                              className={`text-[11px] font-bold ${
                                st === 'confirmed'
                                  ? 'text-[#16A34A]'
                                  : st === 'rejected'
                                    ? 'text-[#DC2626]'
                                    : 'text-amber-600'
                              }`}
                            >
                              {st === 'confirmed'
                                ? 'Paid / Confirmed'
                                : st === 'rejected'
                                  ? 'Rejected & Refunded'
                                  : 'Processing Request'}
                            </p>
                          </div>

                          {st === 'processing' && (
                            <div className="flex items-center gap-2">
                              <motion.button
                                whileTap={{ scale: 0.96 }}
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleWithdrawalAction(item, 'confirm')}
                                className="min-h-[38px] px-3.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>{isBusy ? 'Saving...' : 'Confirm Paid'}</span>
                              </motion.button>
                              <motion.button
                                whileTap={{ scale: 0.96 }}
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleWithdrawalAction(item, 'reject')}
                                className="min-h-[38px] px-3.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Reject & Refund</span>
                              </motion.button>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </motion.section>
          )}

          {activeTab === 'qr' && (
            <motion.section
              key="tab-qr"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-5"
            >
              {/* Left Column: Live Deposit QR Preview */}
              <div className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0A0B0F]">
                      Deposit Modal QR Live Preview
                    </h3>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Jab koi user Deposit (Add Money) kholega to usko yahi QR ya Image dikhega.
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-extrabold whitespace-nowrap ${
                      sanitizeCustomQrUrl(qr1InputUrl)
                        ? 'bg-[#DCFCE7] text-[#15803D]'
                        : 'bg-neutral-100 text-neutral-500'
                    }`}
                  >
                    {sanitizeCustomQrUrl(qr1InputUrl) ? 'QR Active' : 'No QR Set'}
                  </span>
                </div>

                <div className="rounded-2xl bg-[#050816] border border-neutral-800 p-5 flex flex-col items-center justify-center text-center">
                  <p className="text-xs font-semibold text-[#C9D4E5] mb-3">
                    Scan &amp; Pay ₹100 via UPI
                  </p>
                  {sanitizeCustomQrUrl(qr1InputUrl) ? (
                    <div className="w-52 h-52 rounded-xl bg-white p-2.5 shadow-xl overflow-hidden">
                      <img
                        src={normalizeImageUrl(sanitizeCustomQrUrl(qr1InputUrl))}
                        alt="Active Deposit QR"
                        className="w-full h-full object-contain"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  ) : (
                    <div className="w-52 h-52 rounded-xl border border-dashed border-[#008CFF]/40 bg-[#0B122B] p-4 flex flex-col items-center justify-center gap-2 text-center">
                      <QrCode className="w-10 h-10 text-[#00E5FF]/55" />
                      <p className="text-xs font-bold text-white">
                        Old 2 QRs Removed
                      </p>
                      <p className="text-[11px] text-[#C9D4E5]/70 leading-snug">
                        Right side me naya QR link dalein — wahi QR Deposit me show hoga.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Set / Change / Remove Deposit QR Link */}
              <form
                onSubmit={handleQrSaveSubmit}
                className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4 h-fit"
              >
                <div>
                  <h3 className="font-display text-lg font-bold text-[#0A0B0F]">
                    Deposit QR / Image Link Settings
                  </h3>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Yahan se aap jab chahein apna Payment QR link add, change, ya remove kar sakte hain.
                  </p>
                </div>

                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="admin-deposit-qr-url"
                      className="block text-xs font-extrabold text-[#0A0B0F]"
                    >
                      Payment QR Image Link (imgbb.com Link)
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <a
                        href="https://imgbb.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-[#0A0B0F] hover:bg-neutral-800 text-white text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <span>Open imgbb.com</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <label className="px-2.5 py-1 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
                        <span>Gallery QR Photo</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleQrFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  <input
                    id="admin-deposit-qr-url"
                    type="text"
                    value={qr1InputUrl}
                    onChange={(e) => {
                      void handleQrLinkInput(e.target.value);
                    }}
                    placeholder="Paste imgbb QR link (https://ibb.co/... or https://i.ibb.co/...)"
                    className="w-full min-h-[42px] rounded-xl border border-neutral-300 bg-white px-3.5 text-xs font-mono-num text-[#0A0B0F] placeholder-neutral-400 focus:border-[#0A0B0F] focus:outline-none"
                  />
                  <p className="text-[11px] text-neutral-500">
                    Tip: <span className="font-semibold text-[#0A0B0F]">imgbb.com</span> par apna QR upload karke uska link yahan paste karein ya <span className="font-semibold text-[#16A34A]">Gallery QR Photo</span> se phone me save QR select karein.
                  </p>
                </div>

                <div className="pt-1 flex flex-wrap items-center gap-2.5">
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    type="submit"
                    disabled={busyId === 'qr-save'}
                    className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {busyId === 'qr-save'
                      ? 'Saving QR...'
                      : 'Save & Show QR in App'}
                  </motion.button>

                  {(sanitizeCustomQrUrl(qr1InputUrl) ||
                    sanitizeCustomQrUrl(depositQrConfig.qr1Url)) && (
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      disabled={busyId === 'qr-remove'}
                      onClick={handleQrRemove}
                      className="min-h-[44px] px-4 rounded-xl border border-[#DC2626]/35 bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] text-xs font-bold disabled:opacity-50 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {busyId === 'qr-remove' ? 'Removing...' : 'Remove QR'}
                      </span>
                    </motion.button>
                  )}
                </div>
              </form>
            </motion.section>
          )}

          {activeTab === 'refer' && (
            <motion.section
              key="tab-refer"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-5"
            >
              {/* Live Banner Preview */}
              <div className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0A0B0F]">
                      Home Banner Live Preview
                    </h3>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Shown directly below #10 in Today&apos;s Winners on the Home screen.
                    </p>
                  </div>
                  <span
                    className={`text-xs font-bold whitespace-nowrap ${
                      normalizeReferUrl(referUrlInput) ? 'text-[#16A34A]' : 'text-amber-600'
                    }`}
                  >
                    {normalizeReferUrl(referUrlInput) ? 'Link Active' : 'No Link Set'}
                  </span>
                </div>

                <div className="rounded-2xl bg-[#050816] border border-neutral-800 px-3 py-4">
                  <ReferEarnBanner
                    previewOnly
                    config={{
                      url: referUrlInput,
                      title: referTitleInput,
                      subtitle: referSubtitleInput,
                    }}
                  />
                </div>

                {normalizeReferUrl(referEarnConfig.url) && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-xs">
                    <span className="truncate font-mono-num text-neutral-700">
                      Current Live URL: <strong className="text-[#0A0B0F]">{referEarnConfig.url}</strong>
                    </span>
                    <a
                      href={normalizeReferUrl(referEarnConfig.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => playTapSound()}
                      className="inline-flex items-center gap-1 font-bold text-[#16A34A] hover:underline whitespace-nowrap shrink-0"
                    >
                      <span>Test</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>

              {/* Edit Form */}
              <form
                onSubmit={handleReferSave}
                className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4"
              >
                <div>
                  <h3 className="font-display text-lg font-bold text-[#0A0B0F]">
                    Refer &amp; Earn Link Settings
                  </h3>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Paste your Refer &amp; Earn URL (WhatsApp, Telegram, Website, or App Link).
                    Changes update immediately for all players.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="admin-refer-url"
                    className="block text-xs font-semibold text-neutral-700 mb-1.5"
                  >
                    Refer &amp; Earn Link URL
                  </label>
                  <input
                    id="admin-refer-url"
                    type="text"
                    value={referUrlInput}
                    onChange={(e) => setReferUrlInput(e.target.value)}
                    placeholder="https://t.me/yourchannel or https://your-refer-link.com"
                    className="w-full min-h-[44px] rounded-xl border border-neutral-300 bg-white px-3.5 text-xs font-mono-num text-[#0A0B0F] placeholder-neutral-400 focus:border-[#0A0B0F] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="admin-refer-title"
                      className="block text-xs font-semibold text-neutral-700 mb-1.5"
                    >
                      Banner Title
                    </label>
                    <input
                      id="admin-refer-title"
                      type="text"
                      maxLength={24}
                      value={referTitleInput}
                      onChange={(e) => setReferTitleInput(e.target.value)}
                      placeholder="REFER & EARN"
                      className="w-full min-h-[42px] rounded-xl border border-neutral-300 bg-white px-3.5 text-xs font-semibold text-[#0A0B0F] placeholder-neutral-400 focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-refer-subtitle"
                      className="block text-xs font-semibold text-neutral-700 mb-1.5"
                    >
                      Banner Subtitle
                    </label>
                    <input
                      id="admin-refer-subtitle"
                      type="text"
                      maxLength={28}
                      value={referSubtitleInput}
                      onChange={(e) => setReferSubtitleInput(e.target.value)}
                      placeholder="Invite & Win"
                      className="w-full min-h-[42px] rounded-xl border border-neutral-300 bg-white px-3.5 text-xs font-semibold text-[#0A0B0F] placeholder-neutral-400 focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="pt-1 flex flex-wrap items-center gap-2.5">
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    type="submit"
                    disabled={busyId === 'refer-save' || busyId === 'refer-clear'}
                    className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {busyId === 'refer-save' ? 'Saving...' : 'Save Refer & Earn Link'}
                  </motion.button>

                  {referEarnConfig.url && (
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      disabled={busyId === 'refer-save' || busyId === 'refer-clear'}
                      onClick={handleReferClear}
                      className="min-h-[44px] px-4 rounded-xl border border-[#DC2626]/35 bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {busyId === 'refer-clear' ? 'Clearing...' : 'Clear Link'}
                    </motion.button>
                  )}
                </div>
              </form>
            </motion.section>
          )}

          {activeTab === 'announcement' && (
            <motion.section
              key="tab-announcement"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"
            >
              {/* Live Popup Preview */}
              <div className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0A0B0F]">
                      Website Open Popup Preview
                    </h3>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Players see this notification modal immediately when they open the app.
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap ${
                      annEnabled
                        ? 'bg-[#16A34A]/15 text-[#16A34A]'
                        : 'bg-neutral-200 text-neutral-600'
                    }`}
                  >
                    {annEnabled ? 'Popup ON (Live)' : 'Popup OFF'}
                  </span>
                </div>

                <div className="rounded-2xl bg-[#050816] border border-neutral-800 p-4">
                  <AnnouncementModal
                    previewOnly
                    config={{
                      enabled: annEnabled,
                      title: annTitleInput,
                      message: annMessageInput,
                      imageUrl: annImageUrlInput,
                      actionLabel: annActionLabelInput,
                      actionUrl: annActionUrlInput,
                    }}
                  />
                </div>
              </div>

              {/* Announcement Configuration Form */}
              <form
                onSubmit={(e) => handleAnnouncementSave(e)}
                className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0A0B0F]">
                      Announcement &amp; Notice Settings
                    </h3>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Send an instant popup notice, tournament schedule alert, or promo link to all users.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      playTapSound();
                      setAnnEnabled((prev) => !prev);
                    }}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold transition-colors shrink-0 cursor-pointer ${
                      annEnabled
                        ? 'bg-[#16A34A] text-white'
                        : 'bg-neutral-200 text-neutral-700 hover:bg-neutral-300'
                    }`}
                  >
                    {annEnabled ? 'Active: ON' : 'Status: OFF'}
                  </button>
                </div>

                {/* 1. Top Logo / Photo Link (imgbb.com or Gallery Upload) */}
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="admin-ann-image"
                      className="block text-xs font-extrabold text-[#0A0B0F]"
                    >
                      1. Top Logo / Photo Link (imgbb.com Link)
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <a
                        href="https://imgbb.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-[#0A0B0F] hover:bg-neutral-800 text-white text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <span>Open imgbb.com</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <label className="px-2.5 py-1 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
                        <span>Gallery Photo</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleAnnouncementFileUpload}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound();
                          setAnnImageUrlInput(DEFAULT_ANNOUNCEMENT_LOGO);
                        }}
                        className="px-2.5 py-1 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 text-[11px] font-bold text-[#0A0B0F] cursor-pointer"
                      >
                        Default OP Logo
                      </button>
                    </div>
                  </div>

                  <input
                    id="admin-ann-image"
                    type="text"
                    value={annImageUrlInput}
                    onChange={(e) => {
                      void handleAnnouncementImageInput(e.target.value);
                    }}
                    placeholder="Paste imgbb link (https://ibb.co/... or https://i.ibb.co/...)"
                    className="w-full min-h-[42px] rounded-xl border border-neutral-300 bg-white px-3.5 text-xs font-mono-num text-[#0A0B0F] placeholder-neutral-400 focus:border-[#0A0B0F] focus:outline-none"
                  />
                  <p className="text-[11px] text-neutral-500">
                    Tip: <span className="font-semibold text-[#0A0B0F]">imgbb.com</span> ka koi bhi link (<span className="font-mono-num">https://ibb.co/...</span> ya <span className="font-mono-num">https://i.ibb.co/...</span>) yahan paste karein ya <span className="font-semibold text-[#16A34A]">Gallery Photo</span> se seedha photo select karein.
                  </p>
                </div>

                {/* 2. Heading Below Photo */}
                <div>
                  <label
                    htmlFor="admin-ann-title"
                    className="block text-xs font-semibold text-neutral-700 mb-1.5"
                  >
                    2. Photo Ke Niche Heading
                  </label>
                  <input
                    id="admin-ann-title"
                    type="text"
                    required
                    maxLength={48}
                    value={annTitleInput}
                    onChange={(e) => setAnnTitleInput(e.target.value)}
                    placeholder="OP ESPORTS OFFICIAL NOTICE"
                    className="w-full min-h-[42px] rounded-xl border border-neutral-300 bg-white px-3.5 text-xs font-bold text-[#0A0B0F] placeholder-neutral-400 focus:border-[#0A0B0F] focus:outline-none"
                  />
                </div>

                {/* 3. Message Text Below Photo */}
                <div>
                  <label
                    htmlFor="admin-ann-message"
                    className="block text-xs font-semibold text-neutral-700 mb-1.5"
                  >
                    3. Photo Ke Niche Text Message
                  </label>
                  <textarea
                    id="admin-ann-message"
                    rows={4}
                    required
                    maxLength={500}
                    value={annMessageInput}
                    onChange={(e) => setAnnMessageInput(e.target.value)}
                    placeholder="Write your announcement message for all players..."
                    className="w-full rounded-xl border border-neutral-300 bg-white p-3.5 text-xs text-[#0A0B0F] placeholder-neutral-400 focus:border-[#0A0B0F] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="admin-ann-btn-label"
                      className="block text-xs font-semibold text-neutral-700 mb-1.5"
                    >
                      Button Text
                    </label>
                    <input
                      id="admin-ann-btn-label"
                      type="text"
                      maxLength={24}
                      value={annActionLabelInput}
                      onChange={(e) => setAnnActionLabelInput(e.target.value)}
                      placeholder="Got It / Join Telegram"
                      className="w-full min-h-[42px] rounded-xl border border-neutral-300 bg-white px-3.5 text-xs font-semibold text-[#0A0B0F] placeholder-neutral-400 focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="admin-ann-btn-url"
                      className="block text-xs font-semibold text-neutral-700 mb-1.5"
                    >
                      Button Link URL (Optional)
                    </label>
                    <input
                      id="admin-ann-btn-url"
                      type="text"
                      value={annActionUrlInput}
                      onChange={(e) => setAnnActionUrlInput(e.target.value)}
                      placeholder="https://t.me/yourchannel"
                      className="w-full min-h-[42px] rounded-xl border border-neutral-300 bg-white px-3.5 text-xs font-mono-num text-[#0A0B0F] placeholder-neutral-400 focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="pt-1 flex flex-wrap items-center gap-2.5">
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    type="button"
                    disabled={busyId === 'ann-save'}
                    onClick={(e) => handleAnnouncementSave(e, true)}
                    className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {busyId === 'ann-save'
                      ? 'Publishing...'
                      : 'Publish & Turn ON Popup'}
                  </motion.button>

                  {announcementConfig.enabled && (
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      disabled={busyId === 'ann-save'}
                      onClick={(e) => handleAnnouncementSave(e, false)}
                      className="min-h-[44px] px-4 rounded-xl border border-[#DC2626]/35 bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      Turn OFF Popup
                    </motion.button>
                  )}
                </div>
              </form>
            </motion.section>
          )}

          {activeTab === 'players' && (
            <motion.section
              key="tab-players"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-4"
            >
              {/* Search & Delete All Players Control Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-neutral-200">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={playerSearch}
                    onChange={(e) => setPlayerSearch(e.target.value)}
                    placeholder="Search by 5-digit ID, IGN, UID, Reg No, or Phone"
                    className="w-full min-h-[42px] rounded-xl border border-neutral-300 bg-white pl-10 pr-4 text-xs text-[#0A0B0F] placeholder-neutral-400 focus:border-[#0A0B0F] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-neutral-600 px-2">
                    Total Users: {playersList.length}
                  </span>
                  {playersList.length > 0 && (
                    <>
                      {confirmDeleteAllUsers ? (
                        <div className="flex items-center gap-1.5 bg-[#FEF2F2] border border-[#DC2626]/40 px-2.5 py-1.5 rounded-xl">
                          <span className="text-[11px] font-bold text-[#DC2626]">
                            Delete ALL {playersList.length} Users?
                          </span>
                          <button
                            type="button"
                            disabled={busyId === 'del-all-users'}
                            onClick={handleDeleteAllUsersConfirm}
                            className="min-h-[30px] px-2.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[11px] font-bold cursor-pointer"
                          >
                            {busyId === 'del-all-users' ? 'Deleting...' : 'Yes, Delete All'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              playTapSound();
                              setConfirmDeleteAllUsers(false);
                            }}
                            className="min-h-[30px] px-2 rounded-lg border border-neutral-300 bg-white text-[#0A0B0F] text-[11px] font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            playTapSound();
                            setConfirmDeleteAllUsers(true);
                          }}
                          className="min-h-[40px] px-3.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete All Users</span>
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {playersList.length === 0 ? (
                <div className="rounded-xl border border-neutral-200 bg-white p-10 text-center">
                  <Users className="w-10 h-10 text-neutral-400 mx-auto mb-2" />
                  <p className="text-sm font-bold text-[#0A0B0F]">No players matched</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {playersList.map((p) => {
                    const uid5 = p.userId || derive5DigitUserId(p.regKey);
                    const totalBal =
                      p.balance !== undefined
                        ? p.balance
                        : (p.depositBalance ?? 0) + (p.withdrawBalance ?? 0);
                    const isDeletingThis = deleteUserConfirmKey === p.regKey;

                    return (
                      <div
                        key={p.regKey}
                        className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-base font-extrabold text-[#0A0B0F]">
                                {p.ign || 'OP ESPORTS Player'}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-neutral-100 border border-neutral-200 text-xs font-mono-num font-bold text-[#0A0B0F]">
                                5-Digit ID: {uid5}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-neutral-100 text-[11px] font-mono-num text-neutral-600">
                                Reg Key: {p.regKey}
                              </span>
                            </div>

                            {/* All User Credentials & Numbers Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1 text-xs">
                              <div className="rounded-lg bg-neutral-50 border border-neutral-200 px-3 py-2 flex items-center justify-between gap-2">
                                <div>
                                  <p className="text-[10px] font-semibold uppercase text-neutral-500">
                                    Login / Reg Number
                                  </p>
                                  <p className="font-mono-num font-bold text-[#0A0B0F]">
                                    {p.registrationNumber || p.regKey}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => copyValue(p.registrationNumber || p.regKey)}
                                  className="h-7 w-7 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 flex items-center justify-center text-neutral-700 cursor-pointer"
                                  title="Copy Number"
                                >
                                  {copiedText === (p.registrationNumber || p.regKey) ? (
                                    <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>

                              <div className="rounded-lg bg-neutral-50 border border-neutral-200 px-3 py-2 flex items-center justify-between gap-2">
                                <div>
                                  <p className="text-[10px] font-semibold uppercase text-neutral-500">
                                    WhatsApp Number
                                  </p>
                                  <p className="font-mono-num font-bold text-[#0A0B0F]">
                                    {p.whatsappNumber ? `+91 ${p.whatsappNumber}` : 'Not set'}
                                  </p>
                                </div>
                                {p.whatsappNumber && (
                                  <button
                                    type="button"
                                    onClick={() => copyValue(p.whatsappNumber)}
                                    className="h-7 w-7 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 flex items-center justify-center text-neutral-700 cursor-pointer"
                                    title="Copy WhatsApp"
                                  >
                                    {copiedText === p.whatsappNumber ? (
                                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                              </div>

                              <div className="rounded-lg bg-neutral-50 border border-neutral-200 px-3 py-2 flex items-center justify-between gap-2">
                                <div>
                                  <p className="text-[10px] font-semibold uppercase text-neutral-500">
                                    Free Fire UID
                                  </p>
                                  <p className="font-mono-num font-bold text-[#0A0B0F]">
                                    {p.ffUid || 'Not set'}
                                  </p>
                                </div>
                                {p.ffUid && (
                                  <button
                                    type="button"
                                    onClick={() => copyValue(p.ffUid || '')}
                                    className="h-7 w-7 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 flex items-center justify-center text-neutral-700 cursor-pointer"
                                    title="Copy FF UID"
                                  >
                                    {copiedText === p.ffUid ? (
                                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                              </div>

                              <div className="rounded-lg bg-neutral-50 border border-neutral-200 px-3 py-2 flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-[10px] font-semibold uppercase text-neutral-500">
                                    User Password
                                  </p>
                                  <p className="font-mono-num font-bold text-[#0A0B0F] truncate">
                                    {p.passwordText ? p.passwordText : 'Click Edit to Set/View'}
                                  </p>
                                </div>
                                {p.passwordText && (
                                  <button
                                    type="button"
                                    onClick={() => copyValue(p.passwordText || '')}
                                    className="h-7 w-7 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 flex items-center justify-center text-neutral-700 shrink-0 cursor-pointer"
                                    title="Copy Password"
                                  >
                                    {copiedText === p.passwordText ? (
                                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Wallet Balances Summary Box */}
                          <div className="rounded-xl bg-neutral-100 border border-neutral-200 px-4 py-2.5 text-left sm:text-right shrink-0">
                            <p className="text-[11px] font-semibold text-neutral-500">
                              Total Balance
                            </p>
                            <p className="font-mono-num text-lg font-extrabold text-[#0A0B0F]">
                              ₹{totalBal}
                            </p>
                            <p className="font-mono-num text-xs font-semibold text-neutral-700 mt-0.5">
                              Deposit:{' '}
                              <span className="text-[#16A34A]">₹{p.depositBalance ?? 0}</span> ·
                              Winning:{' '}
                              <span className="text-[#0A0B0F]">₹{p.withdrawBalance ?? 0}</span>
                            </p>
                            <p className="text-[11px] text-neutral-500 mt-0.5">
                              Matches: {p.matchesPlayed ?? 0} · Wins: {p.totalWins ?? 0} · Joined:{' '}
                              {p.createdAt ? formatTs(p.createdAt) : 'Recent'}
                            </p>
                          </div>
                        </div>

                        {/* Action Control Buttons Row */}
                        <div className="pt-2 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <motion.button
                              whileTap={{ scale: 0.96 }}
                              type="button"
                              onClick={() => openEditPlayerModal(p)}
                              className="min-h-[38px] px-3.5 rounded-lg bg-[#0A0B0F] hover:bg-neutral-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit User / Balance / Password</span>
                            </motion.button>

                            <motion.button
                              whileTap={{ scale: 0.96 }}
                              type="button"
                              onClick={() => {
                                playTapSound();
                                setWinningTargetUser(p);
                                setWinningAmount('');
                                setWinningNote('Match Winning Prize');
                              }}
                              className="min-h-[38px] px-3.5 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Trophy className="w-3.5 h-3.5" />
                              <span>+ Add Winning</span>
                            </motion.button>
                          </div>

                          <div>
                            {isDeletingThis ? (
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-[#DC2626]">
                                  Delete User?
                                </span>
                                <button
                                  type="button"
                                  disabled={busyId === `del-user-${p.regKey}`}
                                  onClick={() => handleDeleteSingleUser(p)}
                                  className="min-h-[34px] px-3 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
                                >
                                  {busyId === `del-user-${p.regKey}` ? 'Deleting...' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    playTapSound();
                                    setDeleteUserConfirmKey(null);
                                  }}
                                  className="min-h-[34px] px-2.5 rounded-lg border border-neutral-300 bg-white text-[#0A0B0F] text-xs font-bold cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  playTapSound();
                                  setDeleteUserConfirmKey(p.regKey);
                                }}
                                className="min-h-[38px] px-3 rounded-lg border border-[#DC2626]/35 bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete User</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.section>
          )}

          {/* TAB 8: ADMIN USERS & ACCESS CONTROL */}
          {activeTab === 'admin-users' && (
            <motion.section
              key="tab-admin-users"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-5"
            >
              {/* Left Column: Create / Edit Sub-Admin Account & Access Permissions */}
              <form
                onSubmit={handleSaveSubAdminSubmit}
                className="lg:col-span-5 rounded-xl border border-neutral-200 bg-white p-5 space-y-4 h-fit"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-brand text-base font-bold text-[#0A0B0F] flex items-center gap-2">
                      <UserCog className="w-5 h-5 text-[#16A34A]" />
                      <span>
                        {editingSubAdminId
                          ? 'Edit Admin User & Access'
                          : 'Create New Admin User'}
                      </span>
                    </h2>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Ek aur admin ka username aur password banayein aur select karein usko kya-kya access dena hai.
                    </p>
                  </div>
                  {editingSubAdminId && (
                    <button
                      type="button"
                      onClick={resetSubAdminForm}
                      className="px-2.5 py-1 rounded-lg border border-neutral-300 bg-neutral-50 hover:bg-neutral-100 text-[11px] font-bold text-[#0A0B0F] cursor-pointer"
                    >
                      + New Admin
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#0A0B0F] mb-1">
                      Admin Username
                    </label>
                    <input
                      type="text"
                      required
                      value={subAdminUsername}
                      onChange={(e) => setSubAdminUsername(e.target.value)}
                      placeholder="e.g. rahul_admin"
                      className="w-full min-h-[42px] rounded-xl border border-neutral-300 bg-white px-3.5 text-sm font-semibold text-[#0A0B0F] focus:outline-none focus:border-[#0A0B0F]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0A0B0F] mb-1">
                      Admin Password
                    </label>
                    <input
                      type="text"
                      required
                      value={subAdminPassword}
                      onChange={(e) => setSubAdminPassword(e.target.value)}
                      placeholder="e.g. rahul@123"
                      className="w-full min-h-[42px] rounded-xl border border-neutral-300 bg-white px-3.5 font-mono-num text-sm font-semibold text-[#0A0B0F] focus:outline-none focus:border-[#0A0B0F]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0A0B0F] mb-1">
                    Role / Title Name
                  </label>
                  <input
                    type="text"
                    value={subAdminRoleLabel}
                    onChange={(e) => setSubAdminRoleLabel(e.target.value)}
                    placeholder="e.g. Match Manager / Payment Staff"
                    className="w-full min-h-[40px] rounded-xl border border-neutral-300 bg-white px-3.5 text-xs font-semibold text-[#0A0B0F] focus:outline-none focus:border-[#0A0B0F]"
                  />
                </div>

                {/* Section Access Checkboxes */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-extrabold text-[#0A0B0F]">
                      Select Allowed Access ({subAdminPerms.length}/{ALL_ADMIN_PERMISSIONS.length})
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound();
                          setSubAdminPerms(ALL_ADMIN_PERMISSIONS.map((p) => p.id));
                        }}
                        className="text-[11px] font-bold text-[#16A34A] hover:underline cursor-pointer"
                      >
                        Select All
                      </button>
                      <span className="text-neutral-300">|</span>
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound();
                          setSubAdminPerms(['matches']);
                        }}
                        className="text-[11px] font-bold text-neutral-500 hover:underline cursor-pointer"
                      >
                        Reset
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                    {ALL_ADMIN_PERMISSIONS.map((perm) => {
                      const checked = subAdminPerms.includes(perm.id);
                      return (
                        <button
                          key={perm.id}
                          type="button"
                          onClick={() => toggleSubAdminPerm(perm.id)}
                          className={`w-full text-left rounded-xl border p-3 flex items-start justify-between gap-3 transition-all cursor-pointer ${
                            checked
                              ? 'border-[#16A34A] bg-[#F0FDF4]'
                              : 'border-neutral-200 bg-neutral-50 hover:bg-neutral-100'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-[#0A0B0F] flex items-center gap-1.5">
                              <span>{perm.label}</span>
                              {checked && (
                                <span className="px-1.5 py-0.5 rounded bg-[#16A34A] text-white text-[10px] font-extrabold uppercase">
                                  Allowed
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-neutral-600 mt-0.5">
                              {perm.description}
                            </p>
                          </div>

                          <div
                            className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                              checked
                                ? 'border-[#16A34A] bg-[#16A34A] text-white'
                                : 'border-neutral-300 bg-white'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-2 flex items-center gap-2">
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={busyId === 'save-sub-admin'}
                    className="flex-1 min-h-[44px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-extrabold transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {busyId === 'save-sub-admin'
                        ? 'Saving Admin...'
                        : editingSubAdminId
                          ? 'Update Admin & Access'
                          : 'Create Admin User'}
                    </span>
                  </motion.button>

                  {editingSubAdminId && (
                    <button
                      type="button"
                      onClick={resetSubAdminForm}
                      className="min-h-[44px] px-4 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 text-xs font-bold text-[#0A0B0F] cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              {/* Right Column: All Admin Users & Their Granted Access List */}
              <div className="lg:col-span-7 space-y-4">
                <div className="rounded-xl border border-neutral-200 bg-white p-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-brand text-base font-bold text-[#0A0B0F]">
                      All Admin Accounts & Active Access ({subAdmins.length + 1})
                    </h3>
                    <p className="text-xs text-neutral-500">
                      Yahan dekhein kis admin user ke paas kaun-kaun se section ka access hai aur unka password kya hai.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-[#F0FDF4] border border-[#16A34A]/30 text-[11px] font-extrabold text-[#16A34A]">
                    Login URL: /manojsaroj
                  </span>
                </div>

                {/* Master Super Admin Card */}
                <div className="rounded-xl border-2 border-[#0A0B0F] bg-white p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-[#0A0B0F] text-white text-[10px] font-extrabold uppercase tracking-wider">
                          Master Owner
                        </span>
                        <h4 className="font-brand text-base font-extrabold text-[#0A0B0F]">
                          {ADMIN_USERNAME}
                        </h4>
                      </div>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        Primary Super Admin · Full Control Over All Sections
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-[#DCFCE7] text-[#15803D] text-xs font-extrabold">
                      All {ALL_ADMIN_PERMISSIONS.length} Access Enabled
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {ALL_ADMIN_PERMISSIONS.map((perm) => (
                      <span
                        key={perm.id}
                        className="px-2.5 py-1 rounded-lg bg-neutral-100 border border-neutral-200 text-[11px] font-bold text-[#0A0B0F] inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3 h-3 text-[#16A34A]" />
                        <span>{perm.label}</span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Sub-Admin Accounts List */}
                {subAdmins.length === 0 ? (
                  <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center space-y-2">
                    <UserCog className="w-8 h-8 text-neutral-400 mx-auto" />
                    <p className="text-sm font-bold text-[#0A0B0F]">
                      Abhi koi extra Admin User nahi banaya gaya hai
                    </p>
                    <p className="text-xs text-neutral-500 max-w-md mx-auto">
                      Left side form me naya Username aur Password dalein aur jo access dena hai wo tick karke &ldquo;Create Admin User&rdquo; par click karein.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {subAdmins.map((admin) => {
                      const isDeletingThis = deleteSubAdminConfirmId === admin.id;
                      const grantedList = ALL_ADMIN_PERMISSIONS.filter((p) =>
                        (admin.permissions || []).includes(p.id)
                      );
                      const deniedList = ALL_ADMIN_PERMISSIONS.filter(
                        (p) => !(admin.permissions || []).includes(p.id)
                      );

                      return (
                        <div
                          key={admin.id}
                          className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2 py-0.5 rounded-md bg-[#16A34A] text-white text-[10px] font-extrabold uppercase">
                                  {admin.roleLabel || 'Sub-Admin'}
                                </span>
                                <h4 className="font-brand text-base font-extrabold text-[#0A0B0F]">
                                  {admin.username}
                                </h4>
                              </div>
                              <p className="text-[11px] text-neutral-500">
                                Updated: {admin.updatedAt ? formatTs(admin.updatedAt) : 'Just now'}
                              </p>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleEditSubAdminClick(admin)}
                                className="min-h-[34px] px-3 rounded-lg bg-[#0A0B0F] hover:bg-neutral-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Edit Access / Password</span>
                              </button>

                              {isDeletingThis ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={busyId === `del-admin-${admin.id}`}
                                    onClick={() => handleDeleteSubAdmin(admin)}
                                    className="min-h-[34px] px-2.5 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
                                  >
                                    {busyId === `del-admin-${admin.id}` ? '...' : 'Confirm'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteSubAdminConfirmId(null)}
                                    className="min-h-[34px] px-2 rounded-lg border border-neutral-300 bg-white text-xs font-bold text-[#0A0B0F] cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    playTapSound();
                                    setDeleteSubAdminConfirmId(admin.id);
                                  }}
                                  className="min-h-[34px] px-2.5 rounded-lg border border-[#DC2626]/35 bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Credentials Box */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                            <div className="rounded-lg bg-neutral-50 border border-neutral-200 px-3 py-2 flex items-center justify-between gap-2">
                              <div>
                                <p className="text-[10px] font-semibold uppercase text-neutral-500">
                                  Admin Username
                                </p>
                                <p className="font-mono-num font-bold text-[#0A0B0F]">
                                  {admin.username}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => copyValue(admin.username)}
                                className="h-7 w-7 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 flex items-center justify-center text-neutral-700 cursor-pointer"
                                title="Copy Username"
                              >
                                {copiedText === admin.username ? (
                                  <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>

                            <div className="rounded-lg bg-neutral-50 border border-neutral-200 px-3 py-2 flex items-center justify-between gap-2">
                              <div>
                                <p className="text-[10px] font-semibold uppercase text-neutral-500">
                                  Admin Password
                                </p>
                                <p className="font-mono-num font-bold text-[#0A0B0F]">
                                  {admin.password}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => copyValue(admin.password)}
                                className="h-7 w-7 rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 flex items-center justify-center text-neutral-700 cursor-pointer"
                                title="Copy Password"
                              >
                                {copiedText === admin.password ? (
                                  <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>

                          {/* Granted Access List */}
                          <div className="space-y-1.5 pt-1">
                            <p className="text-[11px] font-extrabold text-[#0A0B0F]">
                              Allowed Access ({grantedList.length}/{ALL_ADMIN_PERMISSIONS.length}):
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {grantedList.map((perm) => (
                                <span
                                  key={perm.id}
                                  className="px-2.5 py-1 rounded-lg bg-[#DCFCE7] border border-[#16A34A]/30 text-[11px] font-extrabold text-[#15803D] inline-flex items-center gap-1"
                                >
                                  <CheckCircle2 className="w-3 h-3 text-[#16A34A]" />
                                  <span>{perm.label}</span>
                                </span>
                              ))}
                              {deniedList.map((perm) => (
                                <span
                                  key={perm.id}
                                  className="px-2.5 py-1 rounded-lg bg-neutral-100 border border-neutral-200 text-[11px] font-semibold text-neutral-400 line-through inline-flex items-center gap-1"
                                >
                                  <XCircle className="w-3 h-3 text-neutral-400" />
                                  <span>{perm.label}</span>
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* Create / Edit Match Modal */}
      <AnimatePresence>
        {showMatchForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setShowMatchForm(false)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white text-[#0A0B0F] shadow-2xl border border-neutral-200"
            >
              <div className="sticky top-0 z-10 bg-[#0A0B0F] text-white px-6 py-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-neutral-400">Tournament Builder</p>
                  <h2 className="font-display text-xl font-bold">
                    {editingMatch ? 'Edit Match & Rules' : 'Create New Match'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowMatchForm(false)}
                  className="h-9 w-9 flex items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleMatchFormSubmit} className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Match Title
                    </label>
                    <input
                      type="text"
                      required
                      value={mTitle}
                      onChange={(e) => setMTitle(e.target.value)}
                      placeholder="e.g. Bermuda Pro Solo Rush"
                      className="w-full min-h-[42px] rounded-lg border border-neutral-300 px-3 text-sm focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Match Code (#)
                    </label>
                    <input
                      type="text"
                      maxLength={8}
                      value={mCode}
                      onChange={(e) => setMCode(e.target.value.replace(/[^0-9A-Za-z]/g, ''))}
                      placeholder="83848"
                      className="w-full min-h-[42px] rounded-lg border border-neutral-300 px-3 text-sm font-mono-num focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Game Section &amp; Mode
                    </label>
                    <select
                      value={mMode}
                      onChange={(e) => {
                        const nextMode = e.target.value as MatchMode;
                        setMMode(nextMode);
                        setMBannerUrl(getMatchModeBanner(nextMode, mTitle));
                      }}
                      className="w-full min-h-[42px] rounded-lg border border-neutral-300 bg-white px-3 text-sm focus:border-[#0A0B0F] focus:outline-none"
                    >
                      <option value="Solo">Better Royal · Solo (1v1)</option>
                      <option value="Duo">Better Royal · Duo (2v2)</option>
                      <option value="Squad">Better Royal · Squad (4v4)</option>
                      <option value="Clash Squad 4v4">Class Squad (4v4 / 2v2 / 1v4)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Map
                    </label>
                    <select
                      value={mMap}
                      onChange={(e) => setMMap(e.target.value)}
                      className="w-full min-h-[42px] rounded-lg border border-neutral-300 bg-white px-3 text-sm focus:border-[#0A0B0F] focus:outline-none"
                    >
                      {MAP_OPTIONS.map((mp) => (
                        <option key={mp} value={mp}>
                          {mp}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Match Logo / Banner Picker */}
                <div className="space-y-2 p-3 rounded-xl bg-neutral-50 border border-neutral-200">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-[#0A0B0F]">
                      Select Match Logo / Banner Image
                    </label>
                    <span className="text-[11px] font-semibold text-neutral-500">
                      Tap any logo to set for this match
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {MATCH_LOGO_OPTIONS.map((opt) => {
                      const isSelected = mBannerUrl === opt.url;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            playTapSound();
                            setMBannerUrl(opt.url);
                          }}
                          className={`group rounded-lg overflow-hidden border text-left transition-all cursor-pointer ${
                            isSelected
                              ? 'border-[#16A34A] ring-2 ring-[#16A34A] bg-white'
                              : 'border-neutral-300 bg-white hover:border-[#0A0B0F]'
                          }`}
                        >
                          <div className="aspect-[16/9] w-full bg-[#0A0B0F] overflow-hidden">
                            <img
                              src={opt.url}
                              alt={opt.label}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="p-1.5">
                            <p className="text-[10px] font-bold text-[#0A0B0F] truncate">
                              {opt.label}
                            </p>
                            <p className="text-[9px] text-neutral-500 truncate">
                              {opt.category}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Time / Schedule Label
                    </label>
                    <input
                      type="text"
                      required
                      value={mSchedule}
                      onChange={(e) => setMSchedule(e.target.value)}
                      placeholder="Today · 9:00 PM IST"
                      className="w-full min-h-[42px] rounded-lg border border-neutral-300 px-3 text-sm focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Pick Match Time (Auto-Hide After)
                    </label>
                    <input
                      type="datetime-local"
                      value={toDateTimeLocalValue(mStartTimeIso)}
                      onChange={(e) => applyDateTimePreset(e.target.value)}
                      className="w-full min-h-[42px] rounded-lg border border-neutral-300 px-3 text-xs focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Entry Price (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={mEntryFee}
                      onChange={(e) => setMEntryFee(e.target.value)}
                      className="w-full min-h-[42px] rounded-lg border border-neutral-300 px-3 text-sm font-mono-num focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Prize Pool (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={mPrizePool}
                      onChange={(e) => setMPrizePool(e.target.value)}
                      className="w-full min-h-[42px] rounded-lg border border-neutral-300 px-3 text-sm font-mono-num focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Per Kill (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={mPerKill}
                      onChange={(e) => setMPerKill(e.target.value)}
                      className="w-full min-h-[42px] rounded-lg border border-neutral-300 px-3 text-sm font-mono-num focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Max Players (Close)
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={200}
                      value={mTotalSlots}
                      onChange={(e) => setMTotalSlots(e.target.value)}
                      className="w-full min-h-[42px] rounded-lg border border-neutral-300 px-3 text-sm font-mono-num focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Joined Players
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={mJoinedCount}
                      onChange={(e) => setMJoinedCount(e.target.value)}
                      className="w-full min-h-[42px] rounded-lg border border-neutral-300 px-3 text-sm font-mono-num focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Room ID (Optional)
                    </label>
                    <input
                      type="text"
                      value={mRoomId}
                      onChange={(e) => setMRoomId(e.target.value)}
                      placeholder="e.g. 9482716"
                      className="w-full min-h-[42px] rounded-lg border border-neutral-300 px-3 text-sm font-mono-num focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Room Password (Optional)
                    </label>
                    <input
                      type="text"
                      value={mRoomPass}
                      onChange={(e) => setMRoomPass(e.target.value)}
                      placeholder="e.g. 1234"
                      className="w-full min-h-[42px] rounded-lg border border-neutral-300 px-3 text-sm font-mono-num focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                </div>

                {editingMatch && (
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Match Status
                    </label>
                    <select
                      value={mStatus}
                      onChange={(e) =>
                        setMStatus(e.target.value as 'Open' | 'Live' | 'Completed')
                      }
                      className="w-full min-h-[42px] rounded-lg border border-neutral-300 bg-white px-3 text-sm focus:border-[#0A0B0F] focus:outline-none"
                    >
                      <option value="Open">Open</option>
                      <option value="Live">Live</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </div>
                )}

                {/* Editable Rules Section */}
                <div className="space-y-2 pt-1">
                  <label className="block text-xs font-semibold text-neutral-700">
                    Match Rules (Editable)
                  </label>
                  <div className="space-y-2">
                    {mRules.map((rule, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={rule}
                          onChange={(e) => {
                            const next = [...mRules];
                            next[idx] = e.target.value;
                            setMRules(next);
                          }}
                          className="flex-1 min-h-[38px] rounded-lg border border-neutral-300 px-3 text-xs focus:border-[#0A0B0F] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            playTapSound();
                            setMRules(mRules.filter((_, i) => i !== idx));
                          }}
                          aria-label="Remove rule"
                          className="h-9 w-9 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newRuleText}
                      onChange={(e) => setNewRuleText(e.target.value)}
                      placeholder="Add new rule line..."
                      className="flex-1 min-h-[38px] rounded-lg border border-neutral-300 px-3 text-xs focus:border-[#0A0B0F] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newRuleText.trim()) return;
                        playTapSound();
                        setMRules([...mRules, newRuleText.trim()]);
                        setNewRuleText('');
                      }}
                      className="min-h-[38px] px-3 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 text-xs font-bold text-[#0A0B0F] shrink-0 cursor-pointer"
                    >
                      + Add Rule
                    </button>
                  </div>
                </div>

                <div className="pt-2 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowMatchForm(false)}
                    className="min-h-[44px] px-4 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 text-xs font-bold text-[#0A0B0F] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingMatch}
                    className="flex-1 min-h-[44px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-xs font-bold text-white disabled:opacity-60 cursor-pointer"
                  >
                    {savingMatch
                      ? 'Saving...'
                      : editingMatch
                        ? 'Save Match Changes'
                        : 'Publish Match Live'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick Send Room ID & Password Modal */}
      <AnimatePresence>
        {roomModalMatch && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setRoomModalMatch(null)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white text-[#0A0B0F] shadow-2xl border border-neutral-200 overflow-hidden"
            >
              <div className="bg-[#0A0B0F] text-white px-6 py-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-neutral-400">
                    #{getMatchCode(roomModalMatch)} · {roomModalMatch.title}
                  </p>
                  <h3 className="font-display text-xl font-bold">
                    Send Room ID & Password
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setRoomModalMatch(null)}
                  className="h-9 w-9 flex items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleQuickRoomSubmit} className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Room ID
                  </label>
                  <input
                    type="text"
                    required
                    value={quickRoomId}
                    onChange={(e) => setQuickRoomId(e.target.value)}
                    placeholder="Enter Free Fire Custom Room ID"
                    className="w-full min-h-[44px] rounded-xl border border-neutral-300 px-3.5 text-sm font-mono-num focus:border-[#0A0B0F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Room Password
                  </label>
                  <input
                    type="text"
                    required
                    value={quickRoomPass}
                    onChange={(e) => setQuickRoomPass(e.target.value)}
                    placeholder="Enter Room Password"
                    className="w-full min-h-[44px] rounded-xl border border-neutral-300 px-3.5 text-sm font-mono-num focus:border-[#0A0B0F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Game End Time (Auto-Hide Room ID &amp; Pass)
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={quickEndTimeLocal}
                    onChange={(e) => setQuickEndTimeLocal(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-neutral-300 px-3.5 text-xs font-mono-num focus:border-[#0A0B0F] focus:outline-none"
                  />
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {[
                      { label: '+15 min', mins: 15 },
                      { label: '+30 min', mins: 30 },
                      { label: '+1 hour', mins: 60 },
                      { label: '+2 hours', mins: 120 },
                    ].map((preset) => (
                      <button
                        key={preset.mins}
                        type="button"
                        onClick={() => {
                          playTapSound();
                          setQuickEndTimeLocal(
                            toDateTimeLocalValue(
                              new Date(Date.now() + preset.mins * 60 * 1000).toISOString()
                            )
                          );
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-100 text-[11px] font-bold text-[#0A0B0F] cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setRoomModalMatch(null)}
                    className="min-h-[44px] px-4 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 text-xs font-bold text-[#0A0B0F] cursor-pointer"
                  >
                    Cancel
                  </button>
                  {(roomModalMatch.roomId || roomModalMatch.roomPass) && (
                    <button
                      type="button"
                      disabled={savingMatch}
                      onClick={handleClearRoomCredentials}
                      className="min-h-[44px] px-3.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-bold text-white cursor-pointer"
                    >
                      Hide Now
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={savingMatch}
                    className="flex-1 min-h-[44px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-xs font-bold text-white cursor-pointer"
                  >
                    {savingMatch ? 'Sending...' : 'Send to All Joined Players'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Joined Match Players Modal */}
      <AnimatePresence>
        {playersModalMatch && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setPlayersModalMatch(null)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg max-h-[85vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white text-[#0A0B0F] shadow-2xl border border-neutral-200"
            >
              <div className="sticky top-0 bg-[#0A0B0F] text-white px-6 py-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-neutral-400">
                    #{getMatchCode(playersModalMatch)} · {playersModalMatch.mode}
                  </p>
                  <h3 className="font-display text-xl font-bold">
                    Joined Players ({matchPlayers.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPlayersModalMatch(null)}
                  className="h-9 w-9 flex items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-2.5">
                {matchPlayers.length === 0 ? (
                  <p className="text-xs text-neutral-500 text-center py-6">
                    No players have joined this match yet.
                  </p>
                ) : (
                  matchPlayers.map((pl) => (
                    <div
                      key={pl.regKey}
                      className="rounded-xl border border-neutral-200 p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0A0B0F] truncate">
                          Slot #{pl.slotNumber} · {pl.ign || pl.regKey}
                        </p>
                        <p className="text-[11px] text-neutral-500 font-mono-num">
                          FF UID: {pl.ffUid || 'Not set'} · WA: +91 {pl.whatsappNumber}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono-num text-neutral-400 shrink-0">
                        {formatTs(pl.joinedAt)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Credit Winning Modal */}
      <AnimatePresence>
        {winningTargetUser && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setWinningTargetUser(null)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white text-[#0A0B0F] shadow-2xl border border-neutral-200 overflow-hidden"
            >
              <div className="bg-[#0A0B0F] text-white px-6 py-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-neutral-400">
                    {winningTargetUser.ign || winningTargetUser.regKey}
                  </p>
                  <h3 className="font-display text-xl font-bold">Credit Match Winnings</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setWinningTargetUser(null)}
                  className="h-9 w-9 flex items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleWinningSubmit} className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Winning Amount (₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={winningAmount}
                    onChange={(e) => setWinningAmount(e.target.value)}
                    placeholder="Enter prize amount"
                    className="w-full min-h-[44px] rounded-xl border border-neutral-300 px-3.5 text-sm font-mono-num focus:border-[#0A0B0F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    Reason / Match Note
                  </label>
                  <input
                    type="text"
                    value={winningNote}
                    onChange={(e) => setWinningNote(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-neutral-300 px-3.5 text-sm focus:border-[#0A0B0F] focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setWinningTargetUser(null)}
                    className="min-h-[44px] px-4 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 text-xs font-bold text-[#0A0B0F] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busyId === `win-${winningTargetUser.regKey}`}
                    className="flex-1 min-h-[44px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-xs font-bold text-white cursor-pointer"
                  >
                    {busyId === `win-${winningTargetUser.regKey}`
                      ? 'Crediting...'
                      : 'Add to Withdrawable Balance'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Player Full Control Modal (Balance, Phone, FF UID, Password) */}
      <AnimatePresence>
        {editingPlayer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setEditingPlayer(null)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white text-[#0A0B0F] shadow-2xl border border-neutral-200"
            >
              <div className="sticky top-0 z-10 bg-[#0A0B0F] text-white px-6 py-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-neutral-400">
                    ID {editingPlayer.userId || derive5DigitUserId(editingPlayer.regKey)} · Key:{' '}
                    {editingPlayer.regKey}
                  </p>
                  <h3 className="font-display text-xl font-bold">
                    Manage Player Account
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingPlayer(null)}
                  className="h-9 w-9 flex items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSavePlayerProfile} className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Player IGN (Free Fire Name)
                    </label>
                    <input
                      type="text"
                      value={editIgn}
                      onChange={(e) => setEditIgn(e.target.value)}
                      placeholder="Enter Free Fire IGN"
                      className="w-full min-h-[42px] rounded-xl border border-neutral-300 px-3 text-sm focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Free Fire UID
                    </label>
                    <input
                      type="text"
                      value={editFfUid}
                      onChange={(e) => setEditFfUid(e.target.value)}
                      placeholder="Enter Free Fire UID"
                      className="w-full min-h-[42px] rounded-xl border border-neutral-300 px-3 text-sm font-mono-num focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Login / Registration Number
                    </label>
                    <input
                      type="text"
                      required
                      value={editRegNumber}
                      onChange={(e) => setEditRegNumber(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-neutral-300 px-3 text-sm font-mono-num focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      WhatsApp Phone Number
                    </label>
                    <input
                      type="text"
                      required
                      value={editWhatsapp}
                      onChange={(e) => setEditWhatsapp(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-neutral-300 px-3 text-sm font-mono-num focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-neutral-50 border border-neutral-200">
                  <div>
                    <label className="block text-xs font-bold text-[#16A34A] mb-1">
                      Deposit Balance (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editDepBal}
                      onChange={(e) => setEditDepBal(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-neutral-300 bg-white px-3 text-sm font-mono-num font-bold focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0A0B0F] mb-1">
                      Winning / Withdraw Balance (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editWinBal}
                      onChange={(e) => setEditWinBal(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-neutral-300 bg-white px-3 text-sm font-mono-num font-bold focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                  <div className="col-span-2 flex items-center justify-between text-xs font-bold text-neutral-700 pt-1">
                    <span>New Total Wallet Balance:</span>
                    <span className="font-mono-num text-base text-[#0A0B0F]">
                      ₹{(Number(editDepBal) || 0) + (Number(editWinBal) || 0)}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1">
                    User Password (View or Enter New Password to Reset)
                  </label>
                  <input
                    type="text"
                    value={editNewPassword}
                    onChange={(e) => setEditNewPassword(e.target.value)}
                    placeholder="Enter new password (min 4 chars) to change"
                    className="w-full min-h-[42px] rounded-xl border border-neutral-300 px-3 text-sm font-mono-num focus:border-[#0A0B0F] focus:outline-none"
                  />
                  <p className="text-[11px] text-neutral-500 mt-1">
                    Type a new password here to immediately update the user&apos;s login password.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Matches Played
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editMatchesPlayed}
                      onChange={(e) => setEditMatchesPlayed(e.target.value)}
                      className="w-full min-h-[40px] rounded-xl border border-neutral-300 px-3 text-xs font-mono-num focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Total Wins
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editTotalWins}
                      onChange={(e) => setEditTotalWins(e.target.value)}
                      className="w-full min-h-[40px] rounded-xl border border-neutral-300 px-3 text-xs font-mono-num focus:border-[#0A0B0F] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingPlayer(null)}
                    className="min-h-[44px] px-4 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-100 text-xs font-bold text-[#0A0B0F] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busyId === `edit-user-${editingPlayer.regKey}`}
                    className="flex-1 min-h-[44px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-xs font-bold text-white cursor-pointer"
                  >
                    {busyId === `edit-user-${editingPlayer.regKey}`
                      ? 'Saving Changes...'
                      : 'Save User Profile & Balance'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
