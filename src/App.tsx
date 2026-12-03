import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  ArenaHomeIcon,
  ChronicleHistoryIcon,
  CrossedBladesIcon,
  CyberProfileIcon,
  SoundWaveIcon,
  WalletVaultIcon,
} from './components/EsportsIcons';
import type {
  AnnouncementConfig,
  DepositQrConfig,
  HistoryEntry,
  JoinedMatchRecord,
  NavTab,
  ReferEarnConfig,
  TournamentMatch,
  UserProfile,
  WalletRequest,
} from './types/tournament';
import {
  DEFAULT_ANNOUNCEMENT_CONFIG,
  DEFAULT_DEPOSIT_QR_CONFIG,
  DEFAULT_FREE_MATCHES,
  DEFAULT_REFER_EARN_CONFIG,
  getSavedSessionUser,
  joinFreeMatch,
  setSavedSessionUser,
  subscribeAnnouncementConfig,
  subscribeDepositQrConfig,
  subscribeHistory,
  subscribeMatches,
  subscribeReferEarnConfig,
  subscribeUserMatches,
  subscribeUserProfile,
  subscribeWalletRequests,
} from './services/tournamentService';
import {
  isSoundEnabled,
  playErrorSound,
  playNavSound,
  playSuccessSound,
  playTapSound,
  setSoundEnabled,
} from './utils/sound';
import { AuthScreen } from './components/AuthScreen';
import { HomeView } from './components/HomeView';
import { HistoryView } from './components/HistoryView';
import { MyMatchView } from './components/MyMatchView';
import { ProfileView } from './components/ProfileView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AnnouncementModal } from './components/AnnouncementModal';

const AdminPanel = React.lazy(() =>
  import('./components/AdminPanel').then((mod) => ({ default: mod.AdminPanel }))
);

function isAdminRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const search = window.location.search.toLowerCase();
  return (
    path.endsWith('/manojsaroj') ||
    path.endsWith('/manojsaroj/') ||
    path.includes('/manojsaroj') ||
    hash.includes('manojsaroj') ||
    search.includes('manojsaroj')
  );
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: React.FC<{ className?: string; active?: boolean }>;
}> = [
  { id: 'home', label: 'Home', icon: ArenaHomeIcon },
  { id: 'history', label: 'History', icon: ChronicleHistoryIcon },
  { id: 'my-match', label: 'My Match', icon: CrossedBladesIcon },
  { id: 'profile', label: 'My Profile', icon: CyberProfileIcon },
];

const TELEGRAM_SUPPORT_URL = '';

export default function App() {
  const [adminMode, setAdminMode] = useState<boolean>(isAdminRoute);
  const [user, setUser] = useState<UserProfile | null>(() => getSavedSessionUser());
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [matches, setMatches] = useState<TournamentMatch[]>(DEFAULT_FREE_MATCHES);
  const [joinedMatches, setJoinedMatches] = useState<JoinedMatchRecord[]>([]);
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);
  const [walletRequests, setWalletRequests] = useState<WalletRequest[]>([]);
  const [depositQrConfig, setDepositQrConfig] = useState<DepositQrConfig>(
    DEFAULT_DEPOSIT_QR_CONFIG
  );
  const [referEarnConfig, setReferEarnConfig] = useState<ReferEarnConfig>(
    DEFAULT_REFER_EARN_CONFIG
  );
  const [announcementConfig, setAnnouncementConfig] = useState<AnnouncementConfig>(
    DEFAULT_ANNOUNCEMENT_CONFIG
  );
  const [joiningMatchId, setJoiningMatchId] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState<boolean>(isSoundEnabled);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const syncRoute = () => setAdminMode(isAdminRoute());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  const handleExitAdmin = () => {
    try {
      window.history.pushState({}, '', '/');
    } catch {
      // ignore history errors
    }
    setAdminMode(false);
  };

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  };

  useEffect(() => {
    const unsubMatches = subscribeMatches(setMatches);
    const unsubQr = subscribeDepositQrConfig(setDepositQrConfig);
    const unsubRefer = subscribeReferEarnConfig(setReferEarnConfig);
    const unsubAnn = subscribeAnnouncementConfig(setAnnouncementConfig);
    return () => {
      unsubMatches();
      unsubQr();
      unsubRefer();
      unsubAnn();
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setJoinedMatches([]);
      setHistoryEntries([]);
      setWalletRequests([]);
      return;
    }
    const unsubProfile = subscribeUserProfile(user.regKey, (latest) => setUser(latest));
    const unsubUserMatches = subscribeUserMatches(user.regKey, setJoinedMatches);
    const unsubHistory = subscribeHistory(user.regKey, setHistoryEntries);
    const unsubWalletReqs = subscribeWalletRequests(user.regKey, setWalletRequests);
    return () => {
      unsubProfile();
      unsubUserMatches();
      unsubHistory();
      unsubWalletReqs();
    };
  }, [user?.regKey]);

  const handleAuthenticated = (authenticatedUser: UserProfile, notice?: string) => {
    setUser(authenticatedUser);
    setActiveTab('home');
    if (notice) {
      showToast('success', notice);
    }
  };

  const handleLogout = () => {
    setSavedSessionUser(null);
    setUser(null);
    setActiveTab('home');
    showToast('success', 'Logged out cleanly.');
  };

  const handleTabChange = (tab: NavTab) => {
    if (tab === activeTab) return;
    playNavSound();
    setActiveTab(tab);
    window.scrollTo({ top: 0 });
  };

  const handleJoinMatch = async (
    match: TournamentMatch,
    playerDetails: { ign: string; ffUid: string }
  ) => {
    if (!user) return;
    setJoiningMatchId(match.id);
    try {
      const record = await joinFreeMatch(user, match, playerDetails);
      playSuccessSound();
      setUser((prev) => {
        if (!prev) return prev;
        const fee = Math.max(0, Math.round(Number(match.entryFee) || 0));
        let nextDep = Math.max(0, Number(prev.depositBalance) || 0);
        let nextWd = Math.max(0, Number(prev.withdrawBalance) || 0);
        if (fee > 0) {
          if (nextDep >= fee) {
            nextDep -= fee;
          } else {
            const rem = fee - nextDep;
            nextDep = 0;
            nextWd = Math.max(0, nextWd - rem);
          }
        }
        return {
          ...prev,
          ign: playerDetails.ign.trim(),
          ffUid: playerDetails.ffUid.replace(/\D/g, ''),
          matchesPlayed: (prev.matchesPlayed || 0) + 1,
          depositBalance: nextDep,
          withdrawBalance: nextWd,
          balance: nextDep + nextWd,
        };
      });
      showToast(
        'success',
        match.entryFee > 0
          ? `Joined ${match.title}! ₹${match.entryFee} deducted · Slot #${record.slotNumber} confirmed.`
          : `Joined ${match.title}! Slot #${record.slotNumber} confirmed.`
      );
    } catch (err) {
      playErrorSound();
      showToast('error', err instanceof Error ? err.message : 'Unable to join match.');
      throw err;
    } finally {
      setJoiningMatchId(null);
    }
  };

  const toggleSound = () => {
    const next = !soundOn;
    setSoundEnabled(next);
    setSoundOn(next);
    if (next) playTapSound();
  };

  if (adminMode) {
    return (
      <>
        <OfflineIndicator />
        <React.Suspense
          fallback={
            <div className="min-h-screen bg-[#F3F4F6] text-[#0A0B0F] flex items-center justify-center text-xs font-bold">
              Loading Admin Panel...
            </div>
          }
        >
          <AdminPanel
            depositQrConfig={depositQrConfig}
            referEarnConfig={referEarnConfig}
            announcementConfig={announcementConfig}
            onExitAdmin={handleExitAdmin}
          />
        </React.Suspense>
      </>
    );
  }

  return (
    <div className="min-h-screen bg-esports-canvas text-white">
      <OfflineIndicator />
      <AnnouncementModal config={announcementConfig} />

      {/* Toast Feedback */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            role="status"
            className={`fixed top-16 right-4 left-4 sm:left-auto sm:max-w-sm z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold shadow-2xl ${
              toast.type === 'success'
                ? 'border-emerald-500/40 bg-[#0B122B] text-emerald-300'
                : 'border-[#008CFF]/50 bg-[#0B122B] text-[#C9D4E5]'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-[#00E5FF]" />
            )}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {!user ? (
        <AuthScreen onAuthenticated={handleAuthenticated} />
      ) : (
        <div className="min-h-screen flex flex-col pb-20 md:pb-8">
          {/* Top Bar (3-zone responsive header) */}
          <header className="sticky top-0 z-30 h-14 border-b border-[#C9D4E5]/12 bg-[#070C1F]/94 backdrop-blur-xl">
            <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-3 md:gap-8 px-4 sm:px-6">
              {/* Zone 1: Brand Title */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => handleTabChange('home')}
                className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer group"
              >
                <img
                  src="/assets/aistudio/file_00000000546c820ba85b04ddca17aef1_7d8a47f5.png"
                  alt="OP ESPORTS"
                  className="h-8 w-8 rounded-lg object-cover border border-[#00E5FF]/45 shadow-sm shadow-[#008CFF]/25 shrink-0 transition-transform duration-200 group-hover:scale-105"
                  referrerPolicy="no-referrer"
                />
                <span className="font-display text-lg sm:text-xl font-bold tracking-wide text-white">
                  OP ESPORTS
                </span>
              </motion.button>

              {/* Zone 2: Desktop Navigation Links */}
              <nav
                className="hidden md:flex items-center gap-6 text-sm font-medium"
                aria-label="Primary navigation"
              >
                {NAV_ITEMS.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleTabChange(item.id)}
                      className={`relative whitespace-nowrap shrink-0 py-1.5 transition-colors cursor-pointer ${
                        isActive
                          ? 'text-white font-semibold'
                          : 'text-[#C9D4E5]/75 hover:text-white'
                      }`}
                    >
                      <span>{item.label}</span>
                      {isActive && (
                        <motion.span
                          layoutId="desktop-nav-indicator"
                          transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                          className="absolute left-0 right-0 -bottom-0.5 h-[2.5px] rounded-full bg-gradient-to-r from-[#164DFF] via-[#008CFF] to-[#00E5FF] shadow-[0_0_10px_rgba(0,229,255,0.75)]"
                        />
                      )}
                    </button>
                  );
                })}
              </nav>

              {/* Zone 3: Single Primary Utility Cluster */}
              <div className="flex items-center gap-2 shrink-0">
                {activeTab === 'profile' ? (
                  TELEGRAM_SUPPORT_URL ? (
                    <motion.a
                      href={TELEGRAM_SUPPORT_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      whileTap={{ scale: 0.92 }}
                      onClick={() => playTapSound()}
                      aria-label="Telegram Support"
                      title="Telegram Support"
                      className="h-10 w-10 rounded-full overflow-hidden border border-[#00E5FF]/65 bg-[#050816] shadow-[0_0_12px_-2px_rgba(0,229,255,0.6)] shrink-0 inline-flex items-center justify-center transition-transform duration-200 hover:scale-105 cursor-pointer"
                    >
                      <img
                        src="/assets/aistudio/IMG_20261130_014636_0ec9427e.png"
                        alt="Telegram Support"
                        draggable={false}
                        className="h-full w-full object-cover scale-105 select-none"
                      />
                    </motion.a>
                  ) : (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      onClick={() => {
                        playTapSound();
                        showToast('success', 'Telegram support link will be connected soon.');
                      }}
                      aria-label="Telegram Support"
                      title="Telegram Support"
                      className="h-10 w-10 rounded-full overflow-hidden border border-[#00E5FF]/65 bg-[#050816] shadow-[0_0_12px_-2px_rgba(0,229,255,0.6)] shrink-0 inline-flex items-center justify-center transition-transform duration-200 hover:scale-105 cursor-pointer"
                    >
                      <img
                        src="/assets/aistudio/IMG_20261130_014636_0ec9427e.png"
                        alt="Telegram Support"
                        draggable={false}
                        className="h-full w-full object-cover scale-105 select-none"
                      />
                    </motion.button>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={() => handleTabChange('profile')}
                    aria-label="Wallet balance"
                    className="group min-h-[40px] px-3 rounded-xl btn-dark-esports border-[#008CFF]/45 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <WalletVaultIcon className="w-5 h-5 shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6" />
                    <span className="font-mono-num text-xs sm:text-sm font-bold text-white">
                      ₹{user.balance ?? 0}
                    </span>
                  </button>
                )}
                <PWAInstallButton compact />
                <button
                  type="button"
                  onClick={toggleSound}
                  aria-label={soundOn ? 'Mute tap sounds' : 'Enable tap sounds'}
                  className="group min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl btn-dark-esports text-white cursor-pointer"
                >
                  <SoundWaveIcon
                    className="w-5 h-5 transition-transform duration-200 group-hover:scale-110"
                    muted={!soundOn}
                  />
                </button>
              </div>
            </div>
          </header>

          {/* Main Tab Viewport */}
          <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-7">
            <AnimatePresence mode="wait">
              {activeTab === 'home' && (
                <HomeView
                  key="home"
                  matches={matches}
                  joinedMatches={joinedMatches}
                  joiningMatchId={joiningMatchId}
                  defaultIgn={user.ign || ''}
                  defaultFfUid={user.ffUid || ''}
                  userBalance={
                    user.balance !== undefined
                      ? user.balance
                      : (user.depositBalance ?? 0) + (user.withdrawBalance ?? 0)
                  }
                  referEarnConfig={referEarnConfig}
                  onJoinMatch={handleJoinMatch}
                  onOpenMyMatches={() => handleTabChange('my-match')}
                  onOpenWallet={() => handleTabChange('profile')}
                  onNotify={showToast}
                />
              )}
              {activeTab === 'history' && (
                <HistoryView key="history" entries={historyEntries} />
              )}
              {activeTab === 'my-match' && (
                <MyMatchView
                  key="my-match"
                  joinedMatches={joinedMatches}
                  matches={matches}
                  onGoHome={() => handleTabChange('home')}
                />
              )}
              {activeTab === 'profile' && (
                <ProfileView
                  key="profile"
                  user={user}
                  joinedCount={joinedMatches.length}
                  walletRequests={walletRequests}
                  depositQrConfig={depositQrConfig}
                  onUserUpdated={(updated) => setUser(updated)}
                  onLogout={handleLogout}
                />
              )}
            </AnimatePresence>
          </main>

          {/* Mobile Thumb-Zone Bottom Navigation Bar */}
          <nav
            aria-label="Mobile bottom navigation"
            className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#C9D4E5]/12 bg-[#070C1F]/96 backdrop-blur-xl pb-safe"
          >
            <div className="grid grid-cols-4 h-[70px] items-stretch px-1.5 py-1.5 gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    whileTap={{ scale: 0.93 }}
                    onClick={() => handleTabChange(item.id)}
                    className={`relative flex flex-col items-center justify-center h-full w-full rounded-2xl px-1.5 transition-colors cursor-pointer ${
                      isActive ? 'text-[#00E5FF]' : 'text-[#C9D4E5]/70 hover:text-white'
                    }`}
                  >
                    {isActive && (
                      <>
                        <motion.span
                          layoutId="mobile-tab-glow"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          className="absolute inset-0 rounded-2xl bg-gradient-to-b from-[#008CFF]/26 via-[#164DFF]/18 to-[#050816]/35 border border-[#00E5FF]/45 shadow-[0_0_18px_-4px_rgba(0,229,255,0.52)] -z-10"
                        />
                        <motion.span
                          layoutId="mobile-tab-indicator"
                          transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                          className="absolute top-0 h-[3px] w-12 rounded-full bg-gradient-to-r from-[#164DFF] via-[#008CFF] to-[#00E5FF] shadow-[0_0_10px_rgba(0,229,255,0.85)]"
                        />
                      </>
                    )}
                    <Icon
                      className={`w-[23px] h-[23px] transition-transform duration-200 ${
                        isActive ? 'drop-shadow-[0_0_8px_rgba(0,229,255,0.8)] scale-110' : ''
                      }`}
                      active={isActive}
                    />
                    <span className="mt-1 text-[11px] font-semibold tracking-tight whitespace-nowrap">
                      {item.label}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}
