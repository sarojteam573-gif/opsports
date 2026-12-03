import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Clock, Copy, Lock, MapPin } from 'lucide-react';
import { CrossedBladesIcon, RoomGamepadIcon, RoomKeyIcon } from './EsportsIcons';
import type { JoinedMatchRecord, TournamentMatch } from '../types/tournament';
import { playSuccessSound, playTapSound } from '../utils/sound';
import { getMatchModeBanner } from '../utils/matchAssets';

interface MyMatchViewProps {
  joinedMatches: JoinedMatchRecord[];
  matches: TournamentMatch[];
  onGoHome: () => void;
}

function sanitizeRoomId(raw?: string): string {
  const val = (raw || '').trim();
  if (!val) return '';
  if (/^(12pro|op)-[a-z0-9]+84$/i.test(val)) return '';
  if (/^(pending|not set|none|null|undefined)$/i.test(val)) return '';
  return val;
}

function sanitizeRoomPass(raw?: string): string {
  const val = (raw || '').trim();
  if (!val) return '';
  if (/reveals\s+15m/i.test(val)) return '';
  if (/^(pending|not set|none|null|undefined)$/i.test(val)) return '';
  return val;
}

function parseTimestampMs(iso?: string): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

function formatHideTime(ms: number): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

export const MyMatchView: React.FC<MyMatchViewProps> = ({
  joinedMatches,
  matches,
  onGoHome,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const liveMatchMap = useMemo(() => {
    const map = new Map<string, TournamentMatch>();
    for (const m of matches) {
      map.set(m.id, m);
    }
    return map;
  }, [matches]);

  const copyValue = async (key: string, value: string) => {
    playTapSound();
    try {
      await navigator.clipboard.writeText(value);
      playSuccessSound();
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-white">
          My Matches
        </h1>
        <p className="text-xs text-[#C9D4E5]/75 mt-0.5">
          Your joined Free Fire lobbies, assigned slot numbers, and live Room ID details
        </p>
      </div>

      {joinedMatches.length === 0 ? (
        <div className="rounded-2xl border border-[#008CFF]/22 bg-[#0B122B] p-10 text-center">
          <CrossedBladesIcon className="w-11 h-11 text-[#00E5FF] mx-auto mb-3" active />
          <p className="text-base font-semibold text-white">No joined matches yet</p>
          <p className="text-xs text-[#C9D4E5]/75 mt-1 max-w-sm mx-auto">
            Head to the Home arena to pick a Free Fire match and reserve your slot.
          </p>
          <button
            type="button"
            onClick={() => {
              playTapSound();
              onGoHome();
            }}
            className="mt-5 min-h-[44px] px-7 rounded-xl btn-electric-esports btn-cta-glint text-xs font-bold tracking-wide text-white cursor-pointer"
          >
            Browse Matches
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {joinedMatches.map((item) => {
            const live = liveMatchMap.get(item.matchId);
            const title = live?.title || item.title;
            const scheduleLabel = live?.scheduleLabel || item.scheduleLabel;
            const prizePool = live ? live.prizePool : item.prizePool;

            // Prefer live Firebase match credentials when match exists so admin edits/clears apply instantly
            const roomId = sanitizeRoomId(live ? live.roomId : item.roomId);
            const roomPass = sanitizeRoomPass(live ? live.roomPass : item.roomPass);
            const hasAdminCredentials = Boolean(roomId && roomPass);

            const effectiveStatus = live
              ? live.status === 'Open'
                ? 'Upcoming'
                : live.status
              : item.status;

            const endMs = parseTimestampMs(live?.endTimeIso || item.endTimeIso);
            const startMs = parseTimestampMs(live?.startTimeIso || item.startTimeIso);
            const expiryMs = endMs ?? startMs;

            const isMatchEnded =
              effectiveStatus === 'Completed' ||
              (expiryMs !== null && now >= expiryMs);

            const canShowCredentials = hasAdminCredentials && !isMatchEnded;

            return (
              <article
                key={item.matchId}
                className="rounded-2xl border border-[#008CFF]/22 bg-[#0B122B] p-5 flex flex-col justify-between shadow-lg shadow-[#050816]/60"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-[#C9D4E5]/80">
                      <MapPin className="w-3.5 h-3.5 text-[#00E5FF]" />
                      <span>
                        {item.map} · {item.mode}
                      </span>
                    </span>
                    <span className="font-mono-num font-bold text-[#00E5FF]">
                      SLOT #{item.slotNumber}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center gap-3">
                    <img
                      src={getMatchModeBanner(item.mode, title)}
                      alt={`${item.mode} logo`}
                      className="h-12 w-20 rounded-xl object-cover border border-[#008CFF]/30 shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <div className="min-w-0">
                      <h2 className="font-display text-xl font-bold text-white truncate">
                        {title}
                      </h2>
                      <p className="text-xs text-[#C9D4E5] mt-0.5">{scheduleLabel}</p>
                    </div>
                  </div>

                  {canShowCredentials ? (
                    <div className="mt-4 rounded-xl border border-[#00E5FF]/40 bg-[#050816] p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs text-[#C9D4E5]/80">
                          <RoomGamepadIcon className="w-4 h-4 text-[#00E5FF]" />
                          <span>Room ID</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num text-xs font-bold text-white">
                            {roomId}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyValue(`${item.matchId}-id`, roomId)}
                            aria-label="Copy Room ID"
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg btn-outline-blue-esports text-[#C9D4E5] hover:text-white cursor-pointer"
                          >
                            {copiedKey === `${item.matchId}-id` ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#C9D4E5]/12">
                        <div className="flex items-center gap-2 text-xs text-[#C9D4E5]/80">
                          <RoomKeyIcon className="w-4 h-4 text-[#C9D4E5]" />
                          <span>Room Password</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num text-xs font-bold text-white">
                            {roomPass}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyValue(`${item.matchId}-pass`, roomPass)}
                            aria-label="Copy Room Password"
                            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg btn-outline-blue-esports text-[#C9D4E5] hover:text-white cursor-pointer"
                          >
                            {copiedKey === `${item.matchId}-pass` ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      {expiryMs && (
                        <div className="pt-2 border-t border-[#C9D4E5]/12 flex items-center justify-between text-[11px] text-emerald-400">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Room Live</span>
                          </span>
                          <span className="font-mono-num text-[#7C8FB2]">
                            Auto-hides at {formatHideTime(expiryMs)}
                          </span>
                        </div>
                      )}
                    </div>
                  ) : isMatchEnded ? (
                    <div className="mt-4 rounded-xl border border-[#C9D4E5]/14 bg-[#050816] px-3.5 py-3 flex items-center gap-2.5 text-xs text-[#C9D4E5]/75">
                      <Clock className="w-4 h-4 text-[#C9D4E5] shrink-0" />
                      <span>Match time ended — Room ID &amp; Password hidden.</span>
                    </div>
                  ) : (
                    <div className="mt-4 rounded-xl border border-[#008CFF]/22 bg-[#050816] px-3.5 py-3 flex items-center gap-2.5 text-xs text-[#C9D4E5]/80">
                      <Lock className="w-4 h-4 text-[#00E5FF] shrink-0" />
                      <span>Waiting for Admin to share Room ID &amp; Password.</span>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-[#C9D4E5]/12 flex items-center justify-between text-xs">
                  <span className="text-[#C9D4E5]/75">
                    Prize Pool: <strong className="font-mono-num text-white">₹{prizePool}</strong>
                  </span>
                  <span
                    className={`font-semibold ${
                      isMatchEnded ? 'text-[#7C8FB2]' : 'text-emerald-400'
                    }`}
                  >
                    {isMatchEnded ? 'Completed' : effectiveStatus}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </motion.div>
  );
};
