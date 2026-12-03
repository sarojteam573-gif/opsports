export type NavTab = 'home' | 'history' | 'my-match' | 'profile';

export interface UserProfile {
  regKey: string;
  userId?: string;
  registrationNumber: string;
  whatsappNumber: string;
  passwordHash: string;
  passwordText?: string;
  ign?: string;
  ffUid?: string;
  avatarIndex?: number;
  createdAt: number;
  matchesPlayed: number;
  totalWins: number;
  balance?: number;
  depositBalance?: number;
  withdrawBalance?: number;
}

export type MatchMode = 'Solo' | 'Duo' | 'Squad' | 'Clash Squad 4v4';

export interface TournamentMatch {
  id: string;
  matchCode?: string;
  title: string;
  game: 'Free Fire';
  map: string;
  mode: MatchMode;
  bannerUrl?: string;
  entryFee: number; // 0 = FREE
  prizePool: number;
  perKill: number;
  scheduleLabel: string;
  startTimeIso: string;
  endTimeIso?: string;
  totalSlots: number;
  joinedCount: number;
  status: 'Open' | 'Live' | 'Completed';
  roomId?: string;
  roomPass?: string;
  rules: string[];
}

export interface JoinedMatchRecord {
  matchId: string;
  matchCode?: string;
  title: string;
  map: string;
  mode: MatchMode;
  scheduleLabel: string;
  startTimeIso?: string;
  endTimeIso?: string;
  entryFee: number;
  prizePool: number;
  slotNumber: number;
  joinedAt: number;
  status: 'Upcoming' | 'Live' | 'Completed';
  roomId?: string;
  roomPass?: string;
}

export interface HistoryEntry {
  id: string;
  title: string;
  subtitle: string;
  type: 'join' | 'account' | 'reward' | 'deposit' | 'withdraw';
  timestamp: number;
  amountLabel: string;
}

export interface WalletRequest {
  id: string;
  type: 'deposit' | 'withdraw';
  amount: number;
  utr?: string;
  upiId?: string;
  timestamp: number;
  status: string;
  credited?: boolean;
  refunded?: boolean;
}

export interface DepositQrConfig {
  activeQr: 'qr1' | 'qr2';
  qr1Url: string;
  qr2Url: string;
  qr1Label?: string;
  qr2Label?: string;
  updatedAt?: number;
}

export interface ReferEarnConfig {
  url: string;
  title?: string;
  subtitle?: string;
  updatedAt?: number;
}

export interface AnnouncementConfig {
  enabled: boolean;
  title: string;
  message: string;
  imageUrl?: string;
  actionLabel?: string;
  actionUrl?: string;
  updatedAt?: number;
}

export interface AdminDepositRecord {
  id: string;
  regKey: string;
  amount: number;
  utr?: string;
  qrUsed?: 'qr1' | 'qr2';
  timestamp: number;
  status: string;
  credited?: boolean;
}

export interface AdminWithdrawalRecord {
  id: string;
  regKey: string;
  amount: number;
  upiId: string;
  timestamp: number;
  status: string;
  refunded?: boolean;
}

export interface MatchPlayerRecord {
  regKey: string;
  registrationNumber?: string;
  whatsappNumber?: string;
  ign?: string;
  ffUid?: string;
  slotNumber: number;
  joinedAt: number;
  entryPaid?: number;
  winningGiven?: number;
}

export type AdminPermissionKey =
  | 'home'
  | 'matches'
  | 'game-win'
  | 'deposits'
  | 'withdrawals'
  | 'qr'
  | 'refer'
  | 'announcement'
  | 'players'
  | 'admin-users';

export interface SubAdminAccount {
  id: string;
  username: string;
  password: string;
  roleLabel?: string;
  permissions: AdminPermissionKey[];
  createdAt: number;
  updatedAt?: number;
}

