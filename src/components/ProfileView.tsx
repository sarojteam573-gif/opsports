import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  Copy,
  Hash,
  Loader2,
  LogOut,
  Phone,
  QrCode,
  Save,
  X,
} from 'lucide-react';
import {
  ChronicleHistoryIcon,
  CyberProfileIcon,
  DepositArrowIcon,
  RoomGamepadIcon,
  RulesBookIcon,
  WalletVaultIcon,
  WithdrawArrowIcon,
} from './EsportsIcons';
import type { DepositQrConfig, UserProfile, WalletRequest } from '../types/tournament';
import {
  addDepositMoney,
  derive5DigitUserId,
  isViewerPageImageUrl,
  normalizeImageUrl,
  requestWithdrawMoney,
  resolveImageInputUrl,
  sanitizeCustomQrUrl,
  updateUserProfileDetails,
} from '../services/tournamentService';
import {
  playDepositRequestVoice,
  playErrorSound,
  playSuccessSound,
  playTapSound,
  playWithdrawalRequestVoice,
  prefetchVoiceClip,
  primeVoiceSynthesis,
} from '../utils/sound';
import { getUserAvatarUrl } from '../utils/userAvatars';
import { PWAInstallButton } from './PWAInstallButton';

interface ProfileViewProps {
  user: UserProfile;
  joinedCount: number;
  walletRequests: WalletRequest[];
  depositQrConfig: DepositQrConfig;
  onUserUpdated: (updated: UserProfile) => void;
  onLogout: () => void;
}

const QUICK_DEPOSIT_AMOUNTS = [50, 100, 200, 500];

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  joinedCount,
  walletRequests,
  depositQrConfig,
  onUserUpdated,
  onLogout,
}) => {
  const [ign, setIgn] = useState(user.ign || '');
  const [ffUid, setFfUid] = useState(user.ffUid || '');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  // Add Money & Withdraw modals
  const [showAddMoney, setShowAddMoney] = useState(false);
  const [depositAmount, setDepositAmount] = useState('100');
  const [utrRef, setUtrRef] = useState('');
  const [walletBusy, setWalletBusy] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);

  const [showWithdraw, setShowWithdraw] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [upiId, setUpiId] = useState('');
  const [walletNotice, setWalletNotice] = useState<string | null>(null);
  const [resolvedQrUrl, setResolvedQrUrl] = useState('');
  const [qrImgError, setQrImgError] = useState(false);

  const rawCustomQr = normalizeImageUrl(sanitizeCustomQrUrl(depositQrConfig.qr1Url));

  useEffect(() => {
    let cancelled = false;
    setQrImgError(false);
    if (!rawCustomQr) {
      setResolvedQrUrl('');
      return;
    }
    if (!isViewerPageImageUrl(rawCustomQr)) {
      setResolvedQrUrl(rawCustomQr);
      return;
    }
    resolveImageInputUrl(rawCustomQr)
      .then((direct) => {
        if (!cancelled) {
          setResolvedQrUrl(direct || rawCustomQr);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedQrUrl(rawCustomQr);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [rawCustomQr]);

  const userId5Digit =
    user.userId && /^\d{5}$/.test(user.userId)
      ? user.userId
      : derive5DigitUserId(user.regKey);

  const avatarUrl = getUserAvatarUrl(user);

  const depositBalance = user.depositBalance ?? 0;
  const withdrawBalance = user.withdrawBalance ?? 0;
  const totalBalance = user.balance ?? depositBalance + withdrawBalance;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    playTapSound();
    setSaving(true);
    setSavedNotice(false);
    try {
      const updated = await updateUserProfileDetails(user, { ign, ffUid });
      playSuccessSound();
      onUserUpdated(updated);
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const copyUserId = async () => {
    playTapSound();
    try {
      await navigator.clipboard.writeText(userId5Digit);
      playSuccessSound();
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    playTapSound();
    primeVoiceSynthesis('deposit');
    setWalletError(null);
    setWalletBusy(true);
    try {
      const updated = await addDepositMoney(
        user,
        Number(depositAmount),
        utrRef,
        depositQrConfig.activeQr
      );
      playDepositRequestVoice();
      onUserUpdated(updated);
      setUtrRef('');
      setShowAddMoney(false);
      setWalletNotice('Sir, aapka request send kar diya hai. Kuch time rukiye, deposit add ho jayega.');
      window.setTimeout(() => setWalletNotice(null), 6500);
    } catch (err) {
      playErrorSound();
      setWalletError(err instanceof Error ? err.message : 'Unable to add money.');
    } finally {
      setWalletBusy(false);
    }
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    playTapSound();
    primeVoiceSynthesis('withdrawal');
    setWalletError(null);
    setWalletBusy(true);
    try {
      const updated = await requestWithdrawMoney(user, Number(withdrawAmount), upiId);
      playWithdrawalRequestVoice();
      onUserUpdated(updated);
      setWithdrawAmount('');
      setUpiId('');
      setShowWithdraw(false);
      setWalletNotice('Sir, aapka withdrawal request bhej diya hai. Kuch time wait kariye, received ho jayega.');
      window.setTimeout(() => setWalletNotice(null), 6500);
    } catch (err) {
      playErrorSound();
      setWalletError(err instanceof Error ? err.message : 'Unable to process withdrawal.');
    } finally {
      setWalletBusy(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      <div className="flex justify-end empty:hidden">
        <PWAInstallButton />
      </div>

      <AnimatePresence>
        {walletNotice && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="rounded-xl border border-[#00E5FF]/40 bg-[#0B122B] px-4 py-3 flex items-center justify-between gap-3 text-xs text-[#C9D4E5] shadow-lg shadow-[#008CFF]/15"
            role="status"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-[#00E5FF] shrink-0" />
              <span className="font-medium text-white leading-relaxed">{walletNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setWalletNotice(null)}
              aria-label="Dismiss notice"
              className="p-1 text-[#C9D4E5]/70 hover:text-white shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Seamless Player Identity, Wallet Summary & Deposit/Withdrawal Status */}
        <section className="lg:col-span-5 space-y-5">
          {/* Top Row: Avatar + Player Name/ID */}
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-16 w-16 rounded-2xl overflow-hidden bg-[#0B122B] shrink-0 shadow-lg shadow-[#008CFF]/20 ring-2 ring-[#00E5FF]/55">
              <img
                src={avatarUrl}
                alt={user.ign ? `${user.ign} avatar` : 'Player avatar'}
                className="h-full w-full object-cover object-top"
                draggable={false}
              />
            </div>
            <div className="min-w-0">
              <p className="font-display text-xl font-bold uppercase tracking-wide text-white truncate">
                {(user.ign ? user.ign : 'OP ESPORTS Player').toUpperCase()}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-xs text-[#C9D4E5]/75">User ID:</span>
                <span className="font-mono-num text-xs font-bold text-[#00E5FF]">
                  {userId5Digit}
                </span>
                <button
                  type="button"
                  onClick={copyUserId}
                  aria-label="Copy 5-digit User ID"
                  className="p-1.5 rounded-lg btn-dark-esports text-[#C9D4E5] hover:text-white cursor-pointer"
                >
                  {copiedId ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Balance Breakdown: Total Balance + Deposit Money & Withdrawable Side-by-Side */}
          <div className="pt-4 border-t border-[#C9D4E5]/12 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-medium text-[#C9D4E5]/80">
                <WalletVaultIcon className="w-5 h-5 shrink-0" />
                <span>Total Balance</span>
              </span>
              <span className="font-mono-num text-xl font-bold text-white">
                ₹{totalBalance}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#C9D4E5]/80">
                  <DepositArrowIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Deposited</span>
                </div>
                <div className="rounded-xl border border-[#008CFF]/24 bg-[#0B122B]/85 px-3 py-2 text-center">
                  <p className="font-mono-num text-sm font-bold text-white">
                    ₹{depositBalance}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    prefetchVoiceClip('deposit');
                    setWalletError(null);
                    setShowAddMoney(true);
                  }}
                  className="group w-full min-h-[42px] px-3 rounded-xl btn-silver-esports text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <DepositArrowIcon className="w-3.5 h-3.5 text-[#164DFF] shrink-0 transition-transform duration-200 group-hover:translate-y-0.5" />
                  <span>Deposit</span>
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#C9D4E5]/80">
                  <WithdrawArrowIcon className="w-3.5 h-3.5 text-[#00E5FF] shrink-0" />
                  <span>Withdrawable</span>
                </div>
                <div className="rounded-xl border border-[#008CFF]/24 bg-[#0B122B]/85 px-3 py-2 text-center">
                  <p className="font-mono-num text-sm font-bold text-[#00E5FF]">
                    ₹{withdrawBalance}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    prefetchVoiceClip('withdrawal');
                    setWalletError(null);
                    setShowWithdraw(true);
                  }}
                  className="group w-full min-h-[42px] px-3 rounded-xl btn-outline-blue-esports text-xs font-bold text-[#C9D4E5] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <WithdrawArrowIcon className="w-3.5 h-3.5 text-[#00E5FF] shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5" />
                  <span>Withdrawal</span>
                </button>
              </div>
            </div>
          </div>

          {/* Directly Connected Deposit & Withdrawal Processing Status */}
          {(() => {
            const getStatusState = (rawStatus: string) => {
              const s = rawStatus.toLowerCase();
              if (
                s === 'confirmed' ||
                s === 'credited' ||
                s === 'completed' ||
                s === 'approved'
              ) {
                return 'confirmed' as const;
              }
              if (s === 'rejected' || s === 'cancelled' || s === 'failed') {
                return 'rejected' as const;
              }
              return 'processing' as const;
            };

            const processingCount = walletRequests.filter(
              (r) => getStatusState(r.status) === 'processing'
            ).length;

            const formatReqTime = (ts: number) => {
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
            };

            return (
              <div className="pt-4 border-t border-[#C9D4E5]/12 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <ChronicleHistoryIcon className="w-4 h-4 text-[#00E5FF] shrink-0" active />
                    <h2 className="font-display text-base sm:text-lg font-bold text-white tracking-wide">
                      Deposit & Withdrawal Status
                    </h2>
                  </div>
                  {processingCount > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#008CFF]/18 border border-[#00E5FF]/40 px-2.5 py-1 text-[11px] font-bold text-[#00E5FF] whitespace-nowrap shrink-0">
                      <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                      <span>{processingCount} Processing</span>
                    </span>
                  )}
                </div>

                {walletRequests.length === 0 ? (
                  <div className="rounded-xl border border-[#008CFF]/22 bg-[#0B122B]/80 px-3.5 py-3 text-xs text-[#C9D4E5]/75">
                    No deposit or withdrawal requests yet. New requests stay in{' '}
                    <span className="text-[#00E5FF] font-semibold">Processing Request</span>{' '}
                    until confirmed.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-0.5">
                    {walletRequests.map((req) => {
                      const state = getStatusState(req.status);
                      const isDeposit = req.type === 'deposit';
                      return (
                        <div
                          key={req.id}
                          className="rounded-xl border border-[#008CFF]/22 bg-[#0B122B]/85 p-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                                isDeposit
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : 'bg-[#008CFF]/18 text-[#00E5FF]'
                              }`}
                            >
                              {isDeposit ? (
                                <img
                                  src="/assets/aistudio/187854-removebg-preview_6543152e.png"
                                  alt="Deposit"
                                  draggable={false}
                                  className="h-6 w-6 object-contain select-none"
                                />
                              ) : (
                                <WithdrawArrowIcon className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white truncate">
                                {isDeposit ? 'Deposit' : 'Withdrawal'}
                              </p>
                              <p className="text-[11px] text-[#C9D4E5]/75 truncate">
                                {req.upiId
                                  ? req.upiId
                                  : req.utr
                                    ? `UTR: ${req.utr}`
                                    : formatReqTime(req.timestamp)}
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0 space-y-1">
                            <p
                              className={`font-mono-num text-xs font-bold ${
                                isDeposit ? 'text-emerald-400' : 'text-[#00E5FF]'
                              }`}
                            >
                              {isDeposit ? `+₹${req.amount}` : `-₹${req.amount}`}
                            </p>
                            {state === 'processing' ? (
                              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#008CFF]/15 border border-[#00E5FF]/30 px-2 py-0.5 text-[10px] font-bold text-[#C9D4E5]">
                                <img
                                  src="/assets/aistudio/188040-removebg-preview__1__d15ad048.png"
                                  alt="Processing"
                                  className="w-3.5 h-3.5 object-contain shrink-0"
                                  draggable={false}
                                />
                                <span>Processing</span>
                              </span>
                            ) : state === 'confirmed' ? (
                              <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Confirmed</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-md bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 text-[10px] font-bold text-rose-400">
                                <img
                                  src="/assets/aistudio/188048-removebg-preview_05d1ed7a.png"
                                  alt="Rejected"
                                  className="w-3.5 h-3.5 object-contain shrink-0"
                                  draggable={false}
                                />
                                <span>Rejected</span>
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}
        </section>

        {/* Free Fire In-Game Profile Form (No Outer Box) */}
        <section className="lg:col-span-7 pt-5 border-t border-[#C9D4E5]/12 lg:pt-0 lg:border-t-0 lg:border-l lg:border-[#C9D4E5]/12 lg:pl-8">
          <div className="flex items-center gap-2">
            <CyberProfileIcon className="w-5 h-5 text-[#00E5FF]" active />
            <h2 className="font-display text-xl font-bold text-white">
              Free Fire Game Profile
            </h2>
          </div>
          <p className="text-xs text-[#C9D4E5]/75 mt-1">
            Add your Free Fire In-Game Name and UID so admins can verify your lobby slot faster.
          </p>

          <form onSubmit={handleSave} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="profile-ign"
                className="block text-xs font-semibold text-[#C9D4E5] mb-1.5"
              >
                Free Fire In-Game Name (IGN)
              </label>
              <input
                id="profile-ign"
                type="text"
                maxLength={32}
                value={ign}
                onChange={(e) => setIgn(e.target.value)}
                placeholder="e.g. OP_RAVI"
                className="w-full min-h-[48px] rounded-xl border border-[#008CFF]/26 bg-[#0B122B]/85 px-4 text-sm text-white placeholder-[#7C8FB2] focus:border-[#00E5FF] focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="profile-uid"
                className="block text-xs font-semibold text-[#C9D4E5] mb-1.5"
              >
                Free Fire UID
              </label>
              <input
                id="profile-uid"
                type="text"
                inputMode="numeric"
                maxLength={16}
                value={ffUid}
                onChange={(e) => setFfUid(e.target.value.replace(/\D/g, ''))}
                placeholder="e.g. 1849203847"
                className="w-full min-h-[48px] rounded-xl border border-[#008CFF]/26 bg-[#0B122B]/85 px-4 text-sm font-mono-num text-white placeholder-[#7C8FB2] focus:border-[#00E5FF] focus:outline-none transition-colors"
              />
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="group min-h-[44px] px-6 rounded-xl btn-electric-esports btn-cta-glint text-xs font-bold tracking-wide text-white disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />
                  <span>{saving ? 'Saving...' : 'Save Game Details'}</span>
                </button>

                {savedNotice && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Saved to Firebase</span>
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setShowDetails(true);
                }}
                className="group min-h-[44px] px-4 rounded-xl btn-dark-esports text-xs font-semibold text-[#C9D4E5] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RulesBookIcon className="w-4 h-4 text-[#00E5FF] transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6" />
                <span>Details</span>
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Compact Logout at Bottom Last */}
      <div className="pt-2 pb-2 flex justify-center">
        <button
          type="button"
          onClick={() => {
            playTapSound();
            onLogout();
          }}
          className="group min-h-[42px] px-6 py-2 rounded-xl btn-outline-blue-esports inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#C9D4E5] cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 text-[#00E5FF] transition-transform duration-200 group-hover:-translate-x-0.5" />
          <span>Logout</span>
        </button>
      </div>

      {/* Private Account Details Modal */}
      <AnimatePresence>
        {showDetails && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#050816]/82 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setShowDetails(false)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-[#008CFF]/28 bg-[#0B122B] p-6 shadow-2xl shadow-[#050816]/80"
            >
              <div className="w-10 h-1.5 bg-[#C9D4E5]/25 rounded-full mx-auto mb-4 sm:hidden" />

              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#00E5FF]">OP ESPORTS</p>
                  <h3 className="font-display text-2xl font-bold text-white mt-0.5">
                    Account Details
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setShowDetails(false);
                  }}
                  aria-label="Close details"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl btn-dark-esports text-[#C9D4E5] hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-5 rounded-xl border border-[#008CFF]/22 bg-[#050816] divide-y divide-[#C9D4E5]/10 text-xs">
                <div className="flex items-center justify-between p-3.5">
                  <span className="inline-flex items-center gap-2 text-[#C9D4E5]/80">
                    <Hash className="w-4 h-4 text-[#00E5FF]" />
                    User ID (5-Digit)
                  </span>
                  <span className="font-mono-num font-bold text-[#00E5FF]">
                    {userId5Digit}
                  </span>
                </div>

                <div className="flex items-center justify-between p-3.5">
                  <span className="inline-flex items-center gap-2 text-[#C9D4E5]/80">
                    <Phone className="w-4 h-4 text-[#C9D4E5]" />
                    Phone Number
                  </span>
                  <span className="font-mono-num font-bold text-white">
                    {user.registrationNumber}
                  </span>
                </div>

                <div className="flex items-center justify-between p-3.5">
                  <span className="inline-flex items-center gap-2 text-[#C9D4E5]/80">
                    <Phone className="w-4 h-4 text-emerald-400" />
                    WhatsApp Number
                  </span>
                  <span className="font-mono-num font-bold text-white">
                    +91 {user.whatsappNumber}
                  </span>
                </div>

                <div className="flex items-center justify-between p-3.5">
                  <span className="inline-flex items-center gap-2 text-[#C9D4E5]/80">
                    <RoomGamepadIcon className="w-4 h-4 text-[#00E5FF]" />
                    Free Fire IGN
                  </span>
                  <span className="font-semibold uppercase text-white">
                    {user.ign ? user.ign.toUpperCase() : 'Not set'}
                  </span>
                </div>

                <div className="flex items-center justify-between p-3.5">
                  <span className="inline-flex items-center gap-2 text-[#C9D4E5]/80">
                    <CyberProfileIcon className="w-4 h-4 text-[#C9D4E5]" />
                    Free Fire UID
                  </span>
                  <span className="font-mono-num font-bold text-white">
                    {user.ffUid || 'Not set'}
                  </span>
                </div>

                <div className="flex items-center justify-between p-3.5">
                  <span className="inline-flex items-center gap-2 text-[#C9D4E5]/80">
                    <RoomGamepadIcon className="w-4 h-4 text-[#00E5FF]" />
                    Matches Joined
                  </span>
                  <span className="font-mono-num font-bold text-white">
                    {Math.max(joinedCount, user.matchesPlayed || 0)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setShowDetails(false);
                }}
                className="mt-5 w-full min-h-[44px] rounded-xl btn-electric-esports text-xs font-bold tracking-wide text-white cursor-pointer"
              >
                Close
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add Money Modal */}
      <AnimatePresence>
        {showAddMoney && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center bg-[#0B122B] sm:bg-[#050816]/82 sm:backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setShowAddMoney(false)}
          >
            <motion.div
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full h-full min-h-dvh sm:h-auto sm:min-h-0 sm:max-w-md sm:max-h-[92vh] overflow-y-auto rounded-none sm:rounded-2xl border-0 sm:border border-[#008CFF]/28 bg-[#0B122B] px-6 pt-5 pb-24 sm:p-6 shadow-2xl shadow-[#050816]/80"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#00E5FF]">WALLET DEPOSIT</p>
                  <h3 className="font-display text-2xl font-bold text-white mt-0.5">
                    Add Money
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setShowAddMoney(false);
                  }}
                  aria-label="Close add money modal"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl btn-dark-esports text-[#C9D4E5] hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Single Active Admin-Controlled UPI QR (Only shows when Admin sets a QR link) */}
              <div className="mt-4 rounded-2xl border border-[#008CFF]/22 bg-[#050816] p-4 flex flex-col items-center text-center">
                <p className="text-xs font-semibold text-[#C9D4E5] mb-2.5">
                  Scan & Pay ₹{depositAmount || 0} via UPI
                </p>
                {resolvedQrUrl && !qrImgError ? (
                  <div className="w-48 h-48 rounded-xl bg-white p-2 shadow-lg overflow-hidden">
                    <img
                      src={resolvedQrUrl}
                      alt="UPI Deposit QR Code"
                      onError={() => setQrImgError(true)}
                      className="w-full h-full object-contain"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                ) : (
                  <div className="w-48 h-48 rounded-xl border border-dashed border-[#008CFF]/35 bg-[#0B122B]/80 p-4 flex flex-col items-center justify-center gap-2 text-center">
                    <QrCode className="w-9 h-9 text-[#00E5FF]/55" />
                    <p className="text-xs font-bold text-white">
                      Payment QR Coming Soon
                    </p>
                    <p className="text-[11px] text-[#C9D4E5]/70 leading-snug">
                      Admin Panel se QR link add hone par yahan QR show hoga.
                    </p>
                  </div>
                )}
              </div>

              {walletError && (
                <div className="mt-4 rounded-xl border border-rose-500/45 bg-rose-600/15 px-3.5 py-2.5 text-xs font-medium text-rose-300">
                  {walletError}
                </div>
              )}

              <form onSubmit={handleDepositSubmit} className="mt-4 space-y-4">
                <div>
                  <p className="text-xs font-semibold text-[#C9D4E5] mb-2">Quick Select</p>
                  <div className="grid grid-cols-4 gap-2">
                    {QUICK_DEPOSIT_AMOUNTS.map((amt) => {
                      const active = depositAmount === String(amt);
                      return (
                        <motion.button
                          key={amt}
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={() => {
                            playTapSound();
                            setDepositAmount(String(amt));
                          }}
                          className={`min-h-[40px] rounded-xl font-mono-num text-xs font-bold cursor-pointer ${
                            active
                              ? 'btn-electric-esports text-white'
                              : 'btn-dark-esports text-[#C9D4E5] hover:text-white'
                          }`}
                        >
                          ₹{amt}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="deposit-amount"
                    className="block text-xs font-semibold text-[#C9D4E5] mb-1.5"
                  >
                    Amount (₹)
                  </label>
                  <input
                    id="deposit-amount"
                    type="number"
                    min={30}
                    max={50000}
                    required
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                    placeholder="Min ₹30"
                    className="w-full min-h-[48px] rounded-xl border border-[#008CFF]/24 bg-[#050816] px-4 text-sm font-mono-num text-white placeholder-[#7C8FB2] focus:border-[#00E5FF] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="deposit-utr"
                    className="block text-xs font-semibold text-[#C9D4E5] mb-1.5"
                  >
                    UPI / UTR Reference (Optional)
                  </label>
                  <input
                    id="deposit-utr"
                    type="text"
                    maxLength={32}
                    value={utrRef}
                    onChange={(e) => setUtrRef(e.target.value)}
                    placeholder="Enter UTR or transaction note"
                    className="w-full min-h-[48px] rounded-xl border border-[#008CFF]/24 bg-[#050816] px-4 text-sm text-white placeholder-[#7C8FB2] focus:border-[#00E5FF] focus:outline-none"
                  />
                </div>

                <p className="text-[11px] text-[#C9D4E5]/75">
                  Deposit shows as <span className="text-[#00E5FF] font-semibold">Processing Request</span> until confirmed.
                </p>

                <button
                  type="submit"
                  disabled={walletBusy}
                  className="w-full min-h-[48px] rounded-xl btn-electric-esports btn-cta-glint text-xs font-bold tracking-wide text-white disabled:opacity-60 cursor-pointer"
                >
                  {walletBusy
                    ? 'Submitting Request...'
                    : `Request Deposit ₹${depositAmount || 0}`}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Withdraw Modal */}
      <AnimatePresence>
        {showWithdraw && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#050816]/82 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setShowWithdraw(false)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-[#008CFF]/28 bg-[#0B122B] p-6 shadow-2xl shadow-[#050816]/80"
            >
              <div className="w-10 h-1.5 bg-[#C9D4E5]/25 rounded-full mx-auto mb-4 sm:hidden" />

              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#00E5FF]">
                    WITHDRAWABLE: ₹{withdrawBalance}
                  </p>
                  <h3 className="font-display text-2xl font-bold text-white mt-0.5">
                    Withdraw Winnings
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setShowWithdraw(false);
                  }}
                  aria-label="Close withdraw modal"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl btn-dark-esports text-[#C9D4E5] hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {walletError && (
                <div className="mt-4 rounded-xl border border-rose-500/45 bg-rose-600/15 px-3.5 py-2.5 text-xs font-medium text-rose-300">
                  {walletError}
                </div>
              )}

              <form onSubmit={handleWithdrawSubmit} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="withdraw-amount"
                    className="block text-xs font-semibold text-[#C9D4E5] mb-1.5"
                  >
                    Withdraw Amount (₹)
                  </label>
                  <input
                    id="withdraw-amount"
                    type="number"
                    min={50}
                    max={Math.max(50, Math.min(1000, withdrawBalance))}
                    required
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    placeholder="Enter amount"
                    className="w-full min-h-[48px] rounded-xl border border-[#008CFF]/24 bg-[#050816] px-4 text-sm font-mono-num text-white placeholder-[#7C8FB2] focus:border-[#00E5FF] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="withdraw-upi"
                    className="block text-xs font-semibold text-[#C9D4E5] mb-1.5"
                  >
                    Your UPI ID
                  </label>
                  <input
                    id="withdraw-upi"
                    type="text"
                    required
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="e.g. player@ybl"
                    className="w-full min-h-[48px] rounded-xl border border-[#008CFF]/24 bg-[#050816] px-4 text-sm text-white placeholder-[#7C8FB2] focus:border-[#00E5FF] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={walletBusy || withdrawBalance < 50}
                  className="w-full min-h-[48px] rounded-xl btn-electric-esports btn-cta-glint text-xs font-bold tracking-wide text-white disabled:opacity-50 cursor-pointer"
                >
                  {withdrawBalance < 50
                    ? 'Minimum ₹50 Withdrawable Required'
                    : walletBusy
                      ? 'Submitting Request...'
                      : 'Request Withdrawal'}
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
