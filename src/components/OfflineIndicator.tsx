import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed top-16 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl border border-[#00E5FF]/45 bg-[#0B122B] px-4 py-2 text-xs font-medium text-[#C9D4E5] shadow-xl shadow-[#050816]/70"
    >
      <WifiOff className="w-4 h-4 shrink-0 text-[#00E5FF]" />
      <span>Offline Mode — Cached tournament data active</span>
    </div>
  );
};
