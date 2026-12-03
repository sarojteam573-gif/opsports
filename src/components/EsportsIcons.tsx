import React from 'react';

export interface EsportsIconProps {
  className?: string;
  active?: boolean;
}

export const ArenaHomeIcon: React.FC<EsportsIconProps> = ({ className = 'w-5 h-5', active = false }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M3.5 10.6L12 3.5l8.5 7.1V19a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-8.4Z"
      fill="currentColor"
      fillOpacity={active ? 0.28 : 0.12}
    />
    <path
      d="M3.5 10.6L12 3.5l8.5 7.1"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M5.5 9.2V19a1.8 1.8 0 0 0 1.8 1.8h9.4a1.8 1.8 0 0 0 1.8-1.8V9.2"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M9.75 20.8v-5.3a1.5 1.5 0 0 1 1.5-1.5h1.5a1.5 1.5 0 0 1 1.5 1.5v5.3"
      fill="currentColor"
      fillOpacity={active ? 0.55 : 0.2}
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
);

export const ChronicleHistoryIcon: React.FC<EsportsIconProps> = ({ className = 'w-5 h-5', active = false }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle
      cx="12.5"
      cy="12"
      r="8.2"
      fill="currentColor"
      fillOpacity={active ? 0.25 : 0.11}
    />
    <path
      d="M4.3 12a8.2 8.2 0 1 1 2.2 5.6"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
    <path
      d="M3.2 8.4V12h3.6"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12.5 7.6v4.6l3.2 2"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="12.5" cy="12.2" r="1.35" fill="currentColor" />
  </svg>
);

export const CrossedBladesIcon: React.FC<EsportsIconProps> = ({ className = 'w-5 h-5', active = false }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 4.5l7 7-7 7-7-7 7-7Z"
      fill="currentColor"
      fillOpacity={active ? 0.22 : 0.08}
    />
    <path
      d="M19.5 4.5l-3.6.5-8.4 8.4 3.1 3.1 8.4-8.4.5-3.6Z"
      fill="currentColor"
      fillOpacity={active ? 0.32 : 0.14}
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    <path
      d="M4.5 4.5l3.6.5 8.4 8.4-3.1 3.1-8.4-8.4-.5-3.6Z"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    <path
      d="M6.2 14.8l3 3M4.5 19.5l3.2-3.2M17.8 14.8l-3 3M19.5 19.5l-3.2-3.2"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
  </svg>
);

export const CyberProfileIcon: React.FC<EsportsIconProps> = ({ className = 'w-5 h-5', active = false }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 2.8l7.4 4.2v10L12 21.2 4.6 17V7L12 2.8Z"
      fill="currentColor"
      fillOpacity={active ? 0.24 : 0.1}
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
    <circle
      cx="12"
      cy="9.6"
      r="2.8"
      fill="currentColor"
      fillOpacity={active ? 0.55 : 0.22}
      stroke="currentColor"
      strokeWidth="1.7"
    />
    <path
      d="M7.6 17.2c.9-2.2 2.5-3.2 4.4-3.2s3.5 1 4.4 3.2"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

export const WalletVaultIcon: React.FC<EsportsIconProps> = ({ className = 'w-5 h-5' }) => (
  <img
    src="/assets/aistudio/187811-removebg-preview_574bc14e.png"
    alt=""
    aria-hidden="true"
    draggable={false}
    className={`object-contain select-none ${className}`}
  />
);

export const TrophyCrownIcon: React.FC<EsportsIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M7 4.2h10v5.6a5 5 0 0 1-10 0V4.2Z"
      fill="currentColor"
      fillOpacity="0.26"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M7 6.2H4.2a1.5 1.5 0 0 0-1.5 1.6c.2 2.4 1.6 4.1 4.3 4.4M17 6.2h2.8a1.5 1.5 0 0 1 1.5 1.6c-.2 2.4-1.6 4.1-4.3 4.4"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
    <path
      d="M12 14.8v4.2M8.2 19.6h7.6"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
    <path
      d="M12 6.8l.8 1.5 1.7.3-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7-1.2-1.2 1.7-.3.8-1.5Z"
      fill="currentColor"
    />
  </svg>
);

export const ListSlidersIcon: React.FC<EsportsIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M4 7h16M4 12h16M4 17h16"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeOpacity="0.55"
    />
    <circle cx="9" cy="7" r="2.2" fill="currentColor" />
    <circle cx="15.5" cy="12" r="2.2" fill="currentColor" />
    <circle cx="10.5" cy="17" r="2.2" fill="currentColor" />
  </svg>
);

export const RoomGamepadIcon: React.FC<EsportsIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M6.4 7.5h11.2a4.1 4.1 0 0 1 4 3.3l.7 3.6a3 3 0 0 1-5 2.7l-1.9-1.6H8.6l-1.9 1.6a3 3 0 0 1-5-2.7l.7-3.6a4.1 4.1 0 0 1 4-3.3Z"
      fill="currentColor"
      fillOpacity="0.22"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M8 10.3v3.4M6.3 12h3.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="15.4" cy="11.1" r="1" fill="currentColor" />
    <circle cx="17.6" cy="12.9" r="1" fill="currentColor" />
  </svg>
);

export const RoomKeyIcon: React.FC<EsportsIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle
      cx="8.4"
      cy="12"
      r="4.4"
      fill="currentColor"
      fillOpacity="0.24"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <circle cx="8.4" cy="12" r="1.4" fill="currentColor" />
    <path
      d="M12.8 12h8.2M17.6 12v3M20.2 12v2.2"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const SoundWaveIcon: React.FC<EsportsIconProps & { muted?: boolean }> = ({
  className = 'w-5 h-5',
  muted = false,
}) => (
  <span className={`relative inline-flex items-center justify-center shrink-0 ${className}`} aria-hidden="true">
    <img
      src="/assets/aistudio/187813-removebg-preview_8971c905.png"
      alt=""
      draggable={false}
      className={`h-full w-full object-contain select-none transition-all duration-200 ${
        muted ? 'opacity-40 grayscale' : 'opacity-100'
      }`}
    />
    {muted && (
      <span className="pointer-events-none absolute h-[2px] w-[115%] -rotate-45 rounded-full bg-[#C9D4E5] shadow-sm" />
    )}
  </span>
);

export const ShieldBadgeIcon: React.FC<EsportsIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 3l7.5 3.1v5.6c0 4.6-3.1 8-7.5 9.3-4.4-1.3-7.5-4.7-7.5-9.3V6.1L12 3Z"
      fill="currentColor"
      fillOpacity="0.22"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M9.2 12.1l2 2 3.8-4.2"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const SquadUsersIcon: React.FC<EsportsIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle
      cx="9"
      cy="8.5"
      r="3.2"
      fill="currentColor"
      fillOpacity="0.24"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <path
      d="M3.2 19.2c.8-3 3-4.6 5.8-4.6s5 1.6 5.8 4.6"
      fill="currentColor"
      fillOpacity="0.16"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <circle
      cx="16.8"
      cy="9.2"
      r="2.4"
      fill="currentColor"
      fillOpacity="0.18"
      stroke="currentColor"
      strokeWidth="1.6"
    />
    <path
      d="M16.2 14.8c2 .2 3.8 1.5 4.6 4.1"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
  </svg>
);

export const RulesBookIcon: React.FC<EsportsIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M5.2 4.2h10.6a2.4 2.4 0 0 1 2.4 2.4v12.8a1.2 1.2 0 0 1-1.2 1.2H6.4a2.2 2.2 0 0 1-2.2-2.2V5.2a1 1 0 0 1 1-1Z"
      fill="currentColor"
      fillOpacity="0.2"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M8.5 8.8h6.2M8.5 12.2h6.2M8.5 15.6h3.8"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

export const DepositArrowIcon: React.FC<EsportsIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect
      x="3"
      y="3"
      width="18"
      height="18"
      rx="5.5"
      fill="currentColor"
      fillOpacity="0.18"
      stroke="currentColor"
      strokeWidth="1.7"
    />
    <path
      d="M15.2 8.8L8.8 15.2M8.8 10.2v5h5"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const WithdrawArrowIcon: React.FC<EsportsIconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect
      x="3"
      y="3"
      width="18"
      height="18"
      rx="5.5"
      fill="currentColor"
      fillOpacity="0.18"
      stroke="currentColor"
      strokeWidth="1.7"
    />
    <path
      d="M8.8 15.2l6.4-6.4M10.2 8.8h5v5"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

