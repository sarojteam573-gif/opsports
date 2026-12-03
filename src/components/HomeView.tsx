import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Ban,
  CheckCircle2,
  Flame,
  X,
} from 'lucide-react';
import {
  RoomGamepadIcon,
  RulesBookIcon,
  ShieldBadgeIcon,
  SquadUsersIcon,
  TrophyCrownIcon,
} from './EsportsIcons';
import type {
  JoinedMatchRecord,
  ReferEarnConfig,
  TournamentMatch,
} from '../types/tournament';
import { playErrorSound, playNavSound, playTapSound } from '../utils/sound';
import { getMatchCode, getMatchModeBanner } from '../utils/matchAssets';
import { getIstDayIndex, getTodayLeaderboard } from '../utils/dailyWinners';
import { ReferEarnBanner } from './ReferEarnBanner';

interface HomeViewProps {
  matches: TournamentMatch[];
  joinedMatches: JoinedMatchRecord[];
  joiningMatchId: string | null;
  defaultIgn: string;
  defaultFfUid: string;
  userBalance: number;
  referEarnConfig: ReferEarnConfig;
  onJoinMatch: (
    match: TournamentMatch,
    playerDetails: { ign: string; ffUid: string }
  ) => Promise<void>;
  onOpenMyMatches: () => void;
  onOpenWallet: () => void;
  onNotify?: (type: 'success' | 'error', message: string) => void;
}

const HERO_BANNERS = [
  '/assets/aistudio/IMG_20261129_230518_1d2dde1b.png',
  '/assets/aistudio/file_00000000221481fa8597e687eff19bbd_85b9dcea.png',
];

type GameCategory = 'battle-royale' | 'clash-squad' | null;

const GAME_CATEGORIES: Array<{
  id: Exclude<GameCategory, null>;
  label: string;
  image: string;
}> = [
  {
    id: 'battle-royale',
    label: 'Better Royal Game',
    image: '/assets/aistudio/file_000000002adc81fabc3b83319a10ed3a_90224258.png',
  },
  {
    id: 'clash-squad',
    label: 'Class Squad Game',
    image: '/assets/aistudio/file_0000000017588211b624ac960145b5d8_f6752afd.png',
  },
];

const PODIUM_BADGE_IMAGE = '/assets/aistudio/187972-removebg-preview_1fd284b5.png';
const RANK_HALO_IMAGE = '/assets/aistudio/rankHalo-DD-psKxq_e3eae9c5.png';
const WINNER_ROW_BANNER_IMAGE =
  '/assets/aistudio/Screenshot_2026-12-01-10-13-49-831_bin.mt.plus.canary-edit_b7b244ed.jpg';

export const HomeView: React.FC<HomeViewProps> = ({
  matches,
  joinedMatches,
  joiningMatchId,
  defaultIgn,
  defaultFfUid,
  userBalance,
  referEarnConfig,
  onJoinMatch,
  onOpenMyMatches,
  onOpenWallet,
  onNotify,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<GameCategory>(null);
  const [winnerDayIndex, setWinnerDayIndex] = useState<number>(() => getIstDayIndex());
  const [activeDetailsMatch, setActiveDetailsMatch] = useState<TournamentMatch | null>(null);
  const [joinModalMatch, setJoinModalMatch] = useState<TournamentMatch | null>(null);
  const [insufficientMatch, setInsufficientMatch] = useState<TournamentMatch | null>(null);
  const [joinIgn, setJoinIgn] = useState('');
  const [joinUid, setJoinUid] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);
  const [heroBannerIndex, setHeroBannerIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setHeroBannerIndex((prev) => (prev + 1) % HERO_BANNERS.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const dayCheck = window.setInterval(() => {
      const currentDay = getIstDayIndex();
      setWinnerDayIndex((prev) => (prev === currentDay ? prev : currentDay));
    }, 60_000);
    return () => window.clearInterval(dayCheck);
  }, []);

  const todayLeaderboard = useMemo(() => getTodayLeaderboard(winnerDayIndex), [winnerDayIndex]);
  const todayWinners = todayLeaderboard.slice(0, 3);
  const moreWinners = todayLeaderboard.slice(3);

  const openJoinModal = (match: TournamentMatch) => {
    const fee = Math.max(0, Number(match.entryFee) || 0);
    const currentBal = Math.max(0, Number(userBalance) || 0);
    if (fee > 0 && currentBal < fee) {
      playErrorSound();
      setInsufficientMatch(match);
      onNotify?.(
        'error',
        `Insufficient balance (₹${currentBal})! You need ₹${fee} to join ${match.title}. Please Deposit money first.`
      );
      return;
    }
    setJoinIgn(defaultIgn);
    setJoinUid(defaultFfUid);
    setJoinError(null);
    setJoinModalMatch(match);
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinModalMatch) return;
    playTapSound();
    const cleanIgn = joinIgn.trim();
    const cleanUid = joinUid.replace(/\D/g, '');
    if (cleanIgn.length < 2) {
      playErrorSound();
      setJoinError('Please enter your Free Fire Game Name (IGN).');
      return;
    }
    if (cleanUid.length < 6) {
      playErrorSound();
      setJoinError('Please enter a valid Free Fire UID (minimum 6 digits).');
      return;
    }
    setJoinError(null);
    try {
      await onJoinMatch(joinModalMatch, { ign: cleanIgn, ffUid: cleanUid });
      setJoinModalMatch(null);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Unable to join match.');
    }
  };

  const joinedIds = useMemo(
    () => new Set(joinedMatches.map((m) => m.matchId)),
    [joinedMatches]
  );

  const filteredMatches = useMemo(() => {
    if (selectedCategory === 'clash-squad') {
      return matches.filter((m) => m.mode === 'Clash Squad 4v4');
    }
    if (selectedCategory === 'battle-royale') {
      return matches.filter((m) => m.mode !== 'Clash Squad 4v4');
    }
    return [];
  }, [matches, selectedCategory]);

  const handleCategorySelect = (categoryId: Exclude<GameCategory, null>) => {
    playNavSound();
    setSelectedCategory((prev) => (prev === categoryId ? null : categoryId));
  };

  return (
    <div className="space-y-4">
      {/* Top Featured OP ESPORTS Rotating Banner (Edge-to-Edge, No Gap) */}
      <motion.section
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="-mx-4 -mt-5 sm:-mx-6 sm:-mt-7"
      >
        <div className="relative w-full aspect-[16/10] lg:max-h-[460px] overflow-hidden">
          {!heroImgError ? (
            HERO_BANNERS.map((bannerSrc, idx) => {
              const isActive = idx === heroBannerIndex;
              return (
                <motion.img
                  key={bannerSrc}
                  src={bannerSrc}
                  alt={`OP ESPORTS Free Fire Banner ${idx + 1}`}
                  initial={false}
                  animate={{
                    opacity: isActive ? 1 : 0,
                    scale: isActive ? 1 : 1.03,
                  }}
                  transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                  className={`absolute inset-0 h-full w-full object-cover object-center ${
                    isActive ? 'z-[1]' : 'z-0'
                  }`}
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                />
              );
            })
          ) : (
            <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0E1B4D] via-[#0B122B] to-[#050816] p-6">
              <Flame className="w-12 h-12 text-[#00E5FF]" />
              <p className="font-display text-2xl font-bold text-white mt-2">OP ESPORTS</p>
            </div>
          )}
        </div>
      </motion.section>

      {/* Game Category Banners & Live Matches */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-2.5">
          <span className="h-6 w-1 rounded-full bg-gradient-to-b from-[#00E5FF] via-[#008CFF] to-[#164DFF] shadow-[0_0_10px_rgba(0,229,255,0.8)] shrink-0" />
          <h2 className="font-display text-xl sm:text-2xl font-bold uppercase tracking-wide text-white leading-tight text-center">
            FREE FIRE OFFICIAL MATCH ™
          </h2>
          <span className="h-6 w-1 rounded-full bg-gradient-to-b from-[#00E5FF] via-[#008CFF] to-[#164DFF] shadow-[0_0_10px_rgba(0,229,255,0.8)] shrink-0" />
        </div>

        {/* Two Side-by-Side Game Mode Logos: Better Royal Game & Class Squad Game */}
        <div className="grid grid-cols-2 gap-3" role="group" aria-label="Game modes">
          {GAME_CATEGORIES.map((category) => {
            const isSelected = selectedCategory === category.id;
            const isDimmed = selectedCategory !== null && !isSelected;
            return (
              <motion.button
                key={category.id}
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => handleCategorySelect(category.id)}
                aria-pressed={isSelected}
                aria-label={category.label}
                className={`relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-[#0B122B] transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? 'ring-2 ring-[#00E5FF] shadow-[0_0_20px_-4px_rgba(0,229,255,0.65)]'
                    : 'border border-[#008CFF]/35 hover:border-[#00E5FF]/65 shadow-lg shadow-[#050816]/60'
                } ${isDimmed ? 'opacity-65 hover:opacity-95' : 'opacity-100'}`}
              >
                <img
                  src={category.image}
                  alt={category.label}
                  draggable={false}
                  className="h-full w-full object-cover object-center select-none transition-transform duration-300 hover:scale-[1.03]"
                />
                {isSelected && (
                  <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-[#164DFF] via-[#008CFF] to-[#00E5FF]" />
                )}
              </motion.button>
            );
          })}
        </div>

        {/* Dynamic Section Heading: Today's Winners (default) vs Available Tournament (when a game is selected) */}
        <div className="pt-1 flex items-center justify-center gap-3 text-center">
          <span className="h-[2px] w-8 sm:w-12 rounded-full bg-gradient-to-r from-transparent via-[#008CFF] to-[#00E5FF] shrink-0" />
          <h3 className="font-display text-lg sm:text-xl font-bold uppercase tracking-wider text-white">
            {selectedCategory === null ? "TODAY'S WINNERS" : 'AVAILABLE TOURNAMENT'}
          </h3>
          <span className="h-[2px] w-8 sm:w-12 rounded-full bg-gradient-to-l from-transparent via-[#008CFF] to-[#00E5FF] shrink-0" />
        </div>

        {/* Show Today's Top 3 Winners Podium until user clicks a game mode banner above */}
        {selectedCategory === null ? (
          <motion.div
            key="today-winners-podium"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto w-full max-w-xl space-y-3 pt-1"
          >
            <div className="relative w-full aspect-[647/385] select-none">
              {/* Rotating Sunburst Halo Background behind Today's Winners Podium */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 w-[108%] sm:w-[96%] aspect-square rank-halo-mask flex items-center justify-center z-0"
              >
                <div className="absolute inset-[14%] rounded-full bg-[radial-gradient(circle,rgba(255,215,90,0.22)_0%,rgba(0,229,255,0.24)_40%,rgba(22,77,255,0.12)_66%,transparent_76%)]" />
                <div className="relative w-full h-full rank-halo-spin">
                  {[0, 1, 2, 3, 4].map((layer) => (
                    <img
                      key={layer}
                      src={RANK_HALO_IMAGE}
                      alt=""
                      draggable={false}
                      className="absolute inset-0 h-full w-full object-contain drop-shadow-[0_0_12px_rgba(0,229,255,0.55)]"
                    />
                  ))}
                </div>
              </div>

              {/* Base 3-Shield Podium Graphic */}
              <img
                src={PODIUM_BADGE_IMAGE}
                alt="Today Top 3 Winners Podium"
                draggable={false}
                className="relative z-10 h-full w-full object-contain pointer-events-none drop-shadow-[0_12px_24px_rgba(0,140,255,0.22)]"
              />

              {/* Rank #2 (Left — Blue Shield) */}
              <div
                className="absolute z-20 left-[17.9%] top-[28.6%] -translate-x-1/2 -translate-y-1/2 w-[9.4%] aspect-square rounded-full overflow-hidden ring-2 ring-[#7CE7FF]/85 bg-[#050816] shadow-inner"
                aria-label={`Rank 2 ${todayWinners[1].name}`}
              >
                <img
                  src={todayWinners[1].avatarUrl}
                  alt={todayWinners[1].name}
                  draggable={false}
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <div className="absolute z-20 left-[16.85%] top-[46%] -translate-x-1/2 w-[26%] flex flex-col items-center text-center pointer-events-none">
                <span className="w-full truncate font-display text-[9px] sm:text-xs leading-tight font-bold uppercase tracking-wide text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                  {todayWinners[1].name}
                </span>
                <span className="mt-0.5 inline-flex items-center rounded-full bg-[#050816]/75 border border-[#7CE7FF]/55 px-1.5 sm:px-2 py-[1px] font-mono-num text-[9px] sm:text-xs leading-tight font-bold text-[#FFE169] shadow-sm">
                  ₹{todayWinners[1].earning.toLocaleString('en-IN')}
                </span>
              </div>

              {/* Rank #1 (Center — Gold/Red Shield) */}
              <div
                className="absolute z-20 left-[50.1%] top-[24.4%] -translate-x-1/2 -translate-y-1/2 w-[12.0%] aspect-square rounded-full overflow-hidden ring-2 ring-[#FFE169] bg-[#050816] shadow-inner"
                aria-label={`Rank 1 ${todayWinners[0].name}`}
              >
                <img
                  src={todayWinners[0].avatarUrl}
                  alt={todayWinners[0].name}
                  draggable={false}
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <div className="absolute z-20 left-[50.08%] top-[45%] -translate-x-1/2 w-[31%] flex flex-col items-center text-center pointer-events-none">
                <span className="w-full truncate font-display text-[10px] sm:text-sm leading-tight font-bold uppercase tracking-wide text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                  {todayWinners[0].name}
                </span>
                <span className="mt-0.5 inline-flex items-center rounded-full bg-[#050816]/80 border border-[#FFE169]/75 px-2 sm:px-2.5 py-[1px] sm:py-[2px] font-mono-num text-[10px] sm:text-xs leading-tight font-bold text-[#FFE169] shadow-md">
                  ₹{todayWinners[0].earning.toLocaleString('en-IN')}
                </span>
              </div>

              {/* Rank #3 (Right — Orange/Yellow Shield) */}
              <div
                className="absolute z-20 left-[82.85%] top-[28.8%] -translate-x-1/2 -translate-y-1/2 w-[9.4%] aspect-square rounded-full overflow-hidden ring-2 ring-[#FFE169]/85 bg-[#050816] shadow-inner"
                aria-label={`Rank 3 ${todayWinners[2].name}`}
              >
                <img
                  src={todayWinners[2].avatarUrl}
                  alt={todayWinners[2].name}
                  draggable={false}
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <div className="absolute z-20 left-[83.23%] top-[46%] -translate-x-1/2 w-[26%] flex flex-col items-center text-center pointer-events-none">
                <span className="w-full truncate font-display text-[9px] sm:text-xs leading-tight font-bold uppercase tracking-wide text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                  {todayWinners[2].name}
                </span>
                <span className="mt-0.5 inline-flex items-center rounded-full bg-[#050816]/75 border border-[#FFE169]/60 px-1.5 sm:px-2 py-[1px] font-mono-num text-[9px] sm:text-xs leading-tight font-bold text-[#FFE169] shadow-sm">
                  ₹{todayWinners[2].earning.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Runner-up Daily Winners List (#4 - #10) with Round Logos, Names & Earnings */}
            <div className="space-y-2.5 pt-1">
              {moreWinners.map((winner) => (
                <div
                  key={`${winnerDayIndex}-${winner.rank}`}
                  className="relative overflow-hidden rounded-xl border border-white/25 px-3.5 py-2.5 flex items-center justify-between gap-3 shadow-lg shadow-[#050816]/60"
                >
                  <img
                    src={WINNER_ROW_BANNER_IMAGE}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center select-none"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#050816]/25 via-transparent to-[#050816]/30"
                  />

                  <div className="relative z-10 flex items-center gap-3 min-w-0">
                    <span className="font-mono-num text-xs font-extrabold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)] w-6 text-center shrink-0">
                      #{winner.rank}
                    </span>
                    <div className="h-10 w-10 rounded-full overflow-hidden ring-2 ring-white/85 bg-[#050816] shadow-md shrink-0">
                      <img
                        src={winner.avatarUrl}
                        alt={winner.name}
                        draggable={false}
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm sm:text-base font-bold uppercase tracking-wide text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)] truncate">
                        {winner.name}
                      </p>
                      <p className="text-[11px] font-medium text-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]">
                        Today&apos;s Winner
                      </p>
                    </div>
                  </div>

                  <span className="relative z-10 rounded-lg bg-[#050816]/45 border border-white/30 px-2.5 py-1 font-mono-num text-sm sm:text-base font-bold text-[#FFE169] drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)] whitespace-nowrap shrink-0">
                    ₹{winner.earning.toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>

            {/* Refer & Earn Glossy Curved Banner with Center Diamond V Medallion (Admin Editable) */}
            <ReferEarnBanner
              config={referEarnConfig}
              onEmptyClick={() =>
                onNotify?.('success', 'Refer & Earn link will be live soon.')
              }
            />
          </motion.div>
        ) : filteredMatches.length === 0 ? (
          <div className="rounded-2xl border border-[#008CFF]/35 bg-[#0B122B] p-10 text-center space-y-2.5 shadow-xl shadow-[#050816]/80">
            <RoomGamepadIcon className="w-12 h-12 text-[#00E5FF] mx-auto mb-1 animate-pulse" />
            <p className="font-display text-xl sm:text-2xl font-bold uppercase tracking-wider text-[#FFE169]">
              Wait 1 Hour · Coming Soon
            </p>
            <p className="text-xs sm:text-sm text-[#C9D4E5]/85 max-w-md mx-auto">
              New Free Fire tournament rooms are being prepared by Admin. Check back in 1 hour!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMatches.map((match, index) => {
              const isJoined = joinedIds.has(match.id);
              const isFull = match.joinedCount >= match.totalSlots;
              const isJoining = joiningMatchId === match.id;
              const fillPct = Math.min(100, Math.round((match.joinedCount / match.totalSlots) * 100));

              return (
                <motion.article
                  key={match.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, delay: index * 0.04 }}
                  className="rounded-2xl border border-[#C9D4E5]/45 bg-white overflow-hidden flex flex-col justify-between shadow-xl shadow-[#050816]/75 hover:border-[#00E5FF]/85 transition-colors"
                >
                  <div>
                    <div className="relative aspect-[16/9] w-full bg-[#050816] overflow-hidden">
                      <img
                        src={getMatchModeBanner(match.mode, match.title, match.bannerUrl)}
                        alt={`${match.mode} Free Fire tournament`}
                        className="h-full w-full object-cover object-center"
                        referrerPolicy="no-referrer"
                      />
                    </div>

                    <div className="p-5 pb-0">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 font-medium">
                        <span className="truncate">
                          {match.map} <span aria-hidden="true">·</span> {match.mode}
                        </span>
                        <span className="font-mono-num font-bold text-[#164DFF] whitespace-nowrap shrink-0">
                          #{getMatchCode(match)}
                        </span>
                      </div>

                      <h3 className="font-display text-xl font-bold tracking-wide text-[#050816] mt-2">
                        {match.title}
                      </h3>

                      <p className="text-xs text-slate-600 mt-1">{match.scheduleLabel}</p>

                      <div className="mt-4 grid grid-cols-3 gap-2 py-3 border-y border-[#C9D4E5]/60">
                        <div>
                          <p className="text-[11px] text-slate-500">Prize Pool</p>
                          <p className="font-mono-num text-sm font-bold text-[#050816] mt-0.5">
                            ₹{match.prizePool}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-500">Per Kill</p>
                          <p className="font-mono-num text-sm font-bold text-[#050816] mt-0.5">
                            {match.perKill > 0 ? `₹${match.perKill}` : 'Win Only'}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-slate-500">Entry</p>
                          <p className="font-mono-num text-sm font-bold text-[#164DFF] mt-0.5">
                            {match.entryFee === 0 ? '₹0' : `₹${match.entryFee}`}
                          </p>
                        </div>
                      </div>

                      {/* Slots Progress */}
                      <div className="mt-4">
                        <div className="flex items-center justify-between text-xs mb-1.5">
                          <span className="inline-flex items-center gap-1.5 text-slate-500">
                            <SquadUsersIcon className="w-4 h-4 text-[#008CFF]" />
                            Slots
                          </span>
                          <span className="font-mono-num font-semibold text-[#050816]">
                            {match.joinedCount} / {match.totalSlots}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[#C9D4E5]/55 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#164DFF] via-[#008CFF] to-[#00E5FF] transition-all duration-300"
                            style={{ width: `${fillPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="p-5 pt-5 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        playTapSound();
                        setActiveDetailsMatch(match);
                      }}
                      className="group min-h-[44px] px-4 rounded-xl btn-rules-light text-xs font-bold text-[#050816] inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <RulesBookIcon className="w-4 h-4 text-[#164DFF] transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6" />
                      <span>Rules</span>
                    </button>

                    {isJoined ? (
                      <button
                        type="button"
                        onClick={() => {
                          playNavSound();
                          onOpenMyMatches();
                        }}
                        className="group flex-1 min-h-[44px] px-4 rounded-xl btn-joined-esports text-xs font-bold text-emerald-800 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 transition-transform duration-200 group-hover:scale-110" />
                        <span>Joined · View Room</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isFull || isJoining}
                        onClick={() => {
                          playTapSound();
                          openJoinModal(match);
                        }}
                        className="group flex-1 min-h-[44px] px-4 rounded-xl btn-electric-esports btn-cta-glint text-xs font-bold tracking-wide text-white disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <TrophyCrownIcon className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-115 group-hover:-rotate-6" />
                        <span>
                          {isJoining ? 'Joining...' : isFull ? 'Lobby Full' : 'Join Now'}
                        </span>
                      </button>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </section>

      {/* Match Rules & Details Modal / Bottom Sheet */}
      <AnimatePresence>
        {activeDetailsMatch && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#050816]/82 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setActiveDetailsMatch(null)}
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

              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#00E5FF]">
                    #{getMatchCode(activeDetailsMatch)} · {activeDetailsMatch.map} · {activeDetailsMatch.mode}
                  </p>
                  <h3 className="font-display text-2xl font-bold text-white mt-1">
                    {activeDetailsMatch.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setActiveDetailsMatch(null);
                  }}
                  aria-label="Close rules"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl btn-dark-esports text-[#C9D4E5] hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#050816] p-3 border border-[#008CFF]/22 text-center">
                <div>
                  <p className="text-[11px] text-[#7C8FB2]">Entry</p>
                  <p className="font-mono-num text-sm font-bold text-[#00E5FF]">
                    {activeDetailsMatch.entryFee === 0 ? 'FREE' : `₹${activeDetailsMatch.entryFee}`}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#7C8FB2]">Prize Pool</p>
                  <p className="font-mono-num text-sm font-bold text-white">
                    ₹{activeDetailsMatch.prizePool}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#7C8FB2]">Slots</p>
                  <p className="font-mono-num text-sm font-bold text-white">
                    {activeDetailsMatch.joinedCount}/{activeDetailsMatch.totalSlots}
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <div className="flex items-center gap-2 text-xs font-semibold text-white mb-2.5">
                  <ShieldBadgeIcon className="w-4 h-4 text-[#00E5FF]" />
                  <span>Tournament Rules</span>
                </div>
                <ul className="space-y-2 text-xs text-[#C9D4E5] leading-relaxed">
                  {activeDetailsMatch.rules.map((rule, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono-num text-[#00E5FF] font-bold">{idx + 1}.</span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setActiveDetailsMatch(null);
                  }}
                  className="min-h-[44px] px-5 rounded-xl btn-dark-esports text-xs font-semibold text-[#C9D4E5] hover:text-white cursor-pointer"
                >
                  Close
                </button>
                {!joinedIds.has(activeDetailsMatch.id) && (
                  <button
                    type="button"
                    disabled={
                      activeDetailsMatch.joinedCount >= activeDetailsMatch.totalSlots ||
                      joiningMatchId === activeDetailsMatch.id
                    }
                    onClick={() => {
                      playTapSound();
                      const m = activeDetailsMatch;
                      setActiveDetailsMatch(null);
                      openJoinModal(m);
                    }}
                    className="group flex-1 min-h-[44px] rounded-xl btn-electric-esports btn-cta-glint text-xs font-bold tracking-wide text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <TrophyCrownIcon className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6" />
                    <span>Join Now</span>
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Join Match Registration Sheet (UID + Game Name + Allowed/Not Allowed Info + Price & Per Kill + Join Now) */}
      <AnimatePresence>
        {joinModalMatch && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#050816]/82 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setJoinModalMatch(null)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-[#008CFF]/28 bg-[#0B122B] p-5 sm:p-6 shadow-2xl shadow-[#050816]/80"
            >
              <div className="w-10 h-1.5 bg-[#C9D4E5]/25 rounded-full mx-auto mb-4 sm:hidden" />

              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#00E5FF]">
                    #{getMatchCode(joinModalMatch)} · {joinModalMatch.map} · {joinModalMatch.mode}
                  </p>
                  <h3 className="font-display text-2xl font-bold text-white mt-0.5">
                    {joinModalMatch.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setJoinModalMatch(null);
                  }}
                  aria-label="Close join dialog"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl btn-dark-esports text-[#C9D4E5] hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Entry Price, Prize Pool & Per Kill Reward */}
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#050816] p-3 border border-[#008CFF]/22 text-center">
                <div>
                  <p className="text-[11px] text-[#7C8FB2]">Entry Price</p>
                  <p className="font-mono-num text-sm font-bold text-[#00E5FF] mt-0.5">
                    {joinModalMatch.entryFee === 0 ? '₹0 (Free)' : `₹${joinModalMatch.entryFee}`}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#7C8FB2]">Prize Pool</p>
                  <p className="font-mono-num text-sm font-bold text-white mt-0.5">
                    ₹{joinModalMatch.prizePool}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#7C8FB2]">Per Kill</p>
                  <p className="font-mono-num text-sm font-bold text-emerald-400 mt-0.5">
                    {joinModalMatch.perKill > 0 ? `₹${joinModalMatch.perKill}` : 'Win Only'}
                  </p>
                </div>
              </div>

              {joinError && (
                <div className="mt-3 rounded-xl border border-rose-500/45 bg-rose-600/15 px-3.5 py-2.5 text-xs font-medium text-rose-300">
                  {joinError}
                </div>
              )}

              <form onSubmit={handleJoinSubmit} className="mt-4 space-y-3.5">
                <div>
                  <label
                    htmlFor="join-ff-ign"
                    className="block text-xs font-semibold text-[#C9D4E5] mb-1.5"
                  >
                    Free Fire Game Name (IGN)
                  </label>
                  <input
                    id="join-ff-ign"
                    type="text"
                    required
                    maxLength={32}
                    value={joinIgn}
                    onChange={(e) => setJoinIgn(e.target.value)}
                    placeholder="Enter your exact Free Fire Name"
                    className="w-full min-h-[46px] rounded-xl border border-[#008CFF]/24 bg-[#050816] px-3.5 text-sm text-white placeholder-[#7C8FB2] focus:border-[#00E5FF] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="join-ff-uid"
                    className="block text-xs font-semibold text-[#C9D4E5] mb-1.5"
                  >
                    Free Fire UID
                  </label>
                  <input
                    id="join-ff-uid"
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={16}
                    value={joinUid}
                    onChange={(e) => setJoinUid(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter your Free Fire UID"
                    className="w-full min-h-[46px] rounded-xl border border-[#008CFF]/24 bg-[#050816] px-3.5 text-sm font-mono-num text-white placeholder-[#7C8FB2] focus:border-[#00E5FF] focus:outline-none"
                  />
                </div>

                {/* Match Info: What to Use & What Not to Use */}
                <div className="rounded-xl border border-[#008CFF]/22 bg-[#050816] p-3.5 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <ShieldBadgeIcon className="w-4 h-4 text-[#00E5FF] shrink-0" />
                    <span>Match Rules & Game Information</span>
                  </div>

                  <div className="space-y-1.5 text-[11px] leading-relaxed">
                    <p className="flex items-start gap-2 text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>
                        <strong>Use Karna Hai:</strong> Mobile gameplay only, Level 30+ Free Fire ID, Room join 10–15 min before start.
                      </span>
                    </p>
                    <p className="flex items-start gap-2 text-rose-300">
                      <Ban className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                      <span>
                        <strong>Nahi Karna Hai:</strong> No PC/Emulator, no hack/panel/mod/GFX, no teaming or bug exploit (instant ban).
                      </span>
                    </p>
                  </div>

                  {joinModalMatch.rules.length > 0 && (
                    <ul className="pt-2 border-t border-[#C9D4E5]/12 space-y-1 text-[11px] text-[#C9D4E5]">
                      {joinModalMatch.rules.map((rule, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="font-mono-num text-[#00E5FF] font-bold">{idx + 1}.</span>
                          <span>{rule}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={joiningMatchId === joinModalMatch.id}
                  className="group w-full min-h-[48px] rounded-xl btn-electric-esports btn-cta-glint text-sm font-bold tracking-wide text-white disabled:opacity-60 inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <TrophyCrownIcon className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-115 group-hover:-rotate-6" />
                  <span>
                    {joiningMatchId === joinModalMatch.id ? 'Joining...' : 'Join Now'}
                  </span>
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Insufficient Balance Modal (Blocks Join when Wallet Balance < Match Entry Fee) */}
      <AnimatePresence>
        {insufficientMatch && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#050816]/85 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setInsufficientMatch(null)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-rose-500/40 bg-[#0B122B] p-6 shadow-2xl shadow-[#050816]/90 text-center space-y-4"
            >
              <div className="mx-auto h-14 w-14 rounded-2xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center">
                <Ban className="w-7 h-7 text-rose-400" />
              </div>

              <div>
                <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white">
                  Insufficient Wallet Balance
                </h3>
                <p className="text-xs sm:text-sm text-[#C9D4E5] mt-1.5 leading-relaxed">
                  <strong>{insufficientMatch.title}</strong> join karne ke liye{' '}
                  <span className="font-mono-num font-bold text-[#00E5FF]">
                    ₹{insufficientMatch.entryFee}
                  </span>{' '}
                  entry fee chahiye, lekin aapke account me abhi{' '}
                  <span className="font-mono-num font-bold text-rose-400">
                    ₹{Math.max(0, Number(userBalance) || 0)}
                  </span>{' '}
                  hai.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-[#050816] p-3 border border-[#008CFF]/25">
                <div>
                  <p className="text-[11px] text-[#7C8FB2]">Match Entry Fee</p>
                  <p className="font-mono-num text-base font-bold text-[#00E5FF] mt-0.5">
                    ₹{insufficientMatch.entryFee}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-[#7C8FB2]">Your Wallet Balance</p>
                  <p className="font-mono-num text-base font-bold text-rose-400 mt-0.5">
                    ₹{Math.max(0, Number(userBalance) || 0)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setInsufficientMatch(null);
                  }}
                  className="min-h-[44px] px-4 rounded-xl btn-dark-esports text-xs font-bold text-[#C9D4E5] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setInsufficientMatch(null);
                    onOpenWallet();
                  }}
                  className="flex-1 min-h-[44px] rounded-xl btn-electric-esports btn-cta-glint text-xs font-bold text-white cursor-pointer"
                >
                  Deposit Money Now
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
