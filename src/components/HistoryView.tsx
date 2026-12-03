import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { CalendarClock } from 'lucide-react';
import { ChronicleHistoryIcon, ShieldBadgeIcon, WalletVaultIcon } from './EsportsIcons';
import type { HistoryEntry } from '../types/tournament';
import { playNavSound } from '../utils/sound';

interface HistoryViewProps {
  entries: HistoryEntry[];
}

export const HistoryView: React.FC<HistoryViewProps> = ({ entries }) => {
  const [filter, setFilter] = useState<'all' | 'join' | 'wallet'>('all');

  const filtered = useMemo(() => {
    const visible = entries.filter((e) => e.type !== 'account');
    if (filter === 'all') return visible;
    if (filter === 'wallet') {
      return visible.filter((e) => e.type === 'deposit' || e.type === 'withdraw');
    }
    return visible.filter((e) => e.type === filter);
  }, [entries, filter]);

  const formatTime = (ts: number) => {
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
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-white">
            Match & Activity History
          </h1>
          <p className="text-xs text-[#C9D4E5]/75 mt-0.5">
            Synced records from your OP ESPORTS Firebase account
          </p>
        </div>

        <div className="flex items-center gap-1 bg-[#0B122B] p-1 rounded-xl border border-[#008CFF]/22 self-start shadow-inner">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'join', label: 'Matches' },
              { id: 'wallet', label: 'Wallet' },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <motion.button
                key={tab.id}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  playNavSound();
                  setFilter(tab.id);
                }}
                className={`relative min-h-[36px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active ? 'text-white' : 'text-[#C9D4E5]/75 hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="history-filter-pill"
                    transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                    className="absolute inset-0 rounded-lg btn-electric-esports"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </motion.button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="border-t border-[#C9D4E5]/12 py-12 px-4 text-center">
          <ChronicleHistoryIcon className="w-10 h-10 text-[#00E5FF] mx-auto mb-3" />
          <p className="text-sm font-semibold text-white">No history records yet</p>
          <p className="text-xs text-[#C9D4E5]/75 mt-1">
            Join a Free Fire match from Home to see your participation timeline here.
          </p>
        </div>
      ) : (
        <div className="border-t border-[#C9D4E5]/12 divide-y divide-[#C9D4E5]/10">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="py-4 px-1 sm:px-2 flex items-center justify-between gap-3.5 hover:bg-[#008CFF]/[0.05] transition-colors"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div
                  className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                    item.type === 'join'
                      ? 'bg-[#008CFF]/18 text-[#00E5FF]'
                      : item.type === 'deposit'
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-[#164DFF]/22 text-[#C9D4E5]'
                  }`}
                >
                  {item.type === 'join' ? (
                    <ShieldBadgeIcon className="w-5 h-5" />
                  ) : (
                    <WalletVaultIcon className="w-6 h-6" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{item.title}</p>
                  <p className="text-xs text-[#C9D4E5]/75 mt-0.5 truncate">{item.subtitle}</p>
                  <p className="inline-flex items-center gap-1 text-[11px] font-mono-num text-[#7C8FB2] mt-1">
                    <CalendarClock className="w-3 h-3" />
                    <span>{formatTime(item.timestamp)}</span>
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span
                  className={`font-mono-num text-xs font-bold ${
                    item.type === 'deposit' || item.amountLabel.startsWith('+')
                      ? 'text-emerald-400'
                      : item.type === 'withdraw' || item.amountLabel.startsWith('-')
                        ? 'text-[#00E5FF]'
                        : 'text-[#C9D4E5]'
                  }`}
                >
                  {item.type === 'withdraw' && !item.amountLabel.startsWith('-')
                    ? `-${item.amountLabel}`
                    : item.amountLabel}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
};
