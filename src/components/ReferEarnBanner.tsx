import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  Copy,
  ExternalLink,
  Gift,
  Share2,
  UserPlus,
} from 'lucide-react';
import type { ReferEarnConfig } from '../types/tournament';
import { normalizeReferUrl } from '../services/tournamentService';
import { playSuccessSound, playTapSound } from '../utils/sound';

const REFER_BANNER_FRAME_IMAGE = '/assets/aistudio/188019-removebg-preview_654c99b9.png';
const REFER_DIAMOND_MEDALLION_IMAGE = '/assets/aistudio/188020-removebg-preview_3f6b52b2.png';
const REFER_INFO_PANEL_IMAGE = '/assets/aistudio/IMG_20261201_112839_ae1b9647.png';

const REFER_STEPS = [
  {
    step: '01',
    title: 'Share Refer Link',
    description: 'Apna Refer & Earn link apne Free Fire dosto ke sath share karein.',
    icon: Share2,
    accent: 'from-[#00E5FF] to-[#008CFF]',
  },
  {
    step: '02',
    title: 'Friend Join & Play',
    description: 'Aapka dost link se join kare aur Free Fire tournament match khele.',
    icon: UserPlus,
    accent: 'from-[#C084FC] to-[#EC4899]',
  },
  {
    step: '03',
    title: 'Earn Instant Reward',
    description: 'Match complete hote hi aapka Refer & Earn reward mil jayega.',
    icon: Gift,
    accent: 'from-[#FFE169] to-[#F59E0B]',
  },
] as const;

interface ReferEarnBannerProps {
  config: ReferEarnConfig;
  previewOnly?: boolean;
  onEmptyClick?: () => void;
}

export const ReferEarnBanner: React.FC<ReferEarnBannerProps> = ({
  config,
  previewOnly = false,
  onEmptyClick,
}) => {
  const [copied, setCopied] = useState(false);
  const safeUrl = normalizeReferUrl(config.url || '');
  const title = (config.title || 'REFER & EARN').trim();
  const subtitle = (config.subtitle || 'Invite & Win').trim();

  const handleCopyLink = async () => {
    if (!safeUrl) {
      playTapSound();
      onEmptyClick?.();
      return;
    }
    try {
      await navigator.clipboard.writeText(safeUrl);
      playSuccessSound();
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      playTapSound();
    }
  };

  const innerContent = (
    <div className="relative w-full aspect-[864/289] select-none">
      {/* Subtle Ambient Neon Backlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[6%] top-[22%] bottom-[8%] rounded-2xl bg-gradient-to-r from-[#008CFF]/30 via-[#C026D3]/35 to-[#008CFF]/30 blur-xl opacity-80 group-hover:opacity-100 transition-opacity duration-300"
      />

      {/* Glossy Blue-Purple Curved Banner Frame with Center U-Notch */}
      <img
        src={REFER_BANNER_FRAME_IMAGE}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="relative z-10 h-full w-full object-contain pointer-events-none drop-shadow-[0_10px_22px_rgba(37,99,235,0.45)]"
      />

      {/* Center Diamond V Medallion Seated Inside the U-Notch */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute z-20 left-1/2 top-[25%] -translate-x-1/2 -translate-y-1/2 w-[24.5%] sm:w-[23.5%] aspect-square flex items-center justify-center"
      >
        <div className="absolute inset-[10%] rounded-full bg-[radial-gradient(circle,rgba(232,121,249,0.6)_0%,rgba(59,130,246,0.35)_52%,transparent_75%)] blur-md" />
        <img
          src={REFER_DIAMOND_MEDALLION_IMAGE}
          alt="VIP Diamond Refer Badge"
          draggable={false}
          className="relative h-full w-full object-contain drop-shadow-[0_6px_16px_rgba(217,70,239,0.75)] transition-transform duration-300 group-hover:scale-105"
        />
      </div>

      {/* Left Wing: Title + Reward Tagline */}
      <div className="absolute z-20 left-[8.5%] w-[28.5%] top-[21%] bottom-[29%] flex flex-col items-center justify-center text-center px-1 pointer-events-none">
        <span className="w-full truncate font-display text-[11px] sm:text-base font-extrabold uppercase tracking-wider text-white drop-shadow-[0_2px_4px_rgba(5,8,22,0.95)]">
          {title}
        </span>
        <span className="mt-0.5 w-full truncate text-[9px] sm:text-xs font-semibold text-[#FFE169] drop-shadow-[0_1px_3px_rgba(5,8,22,0.9)]">
          {subtitle}
        </span>
      </div>

      {/* Right Wing: Action CTA */}
      <div className="absolute z-20 right-[8.5%] w-[28.5%] top-[21%] bottom-[29%] flex flex-col items-center justify-center text-center px-1 pointer-events-none">
        <span className="inline-flex items-center justify-center gap-1 font-display text-[11px] sm:text-base font-extrabold uppercase tracking-wider text-white drop-shadow-[0_2px_4px_rgba(5,8,22,0.95)]">
          <span>EARN NOW</span>
          <ExternalLink className="w-3 h-3 sm:w-4 sm:h-4 text-[#FFE169] shrink-0" />
        </span>
        <span className="mt-0.5 text-[9px] sm:text-xs font-semibold text-[#A5F3FC] drop-shadow-[0_1px_3px_rgba(5,8,22,0.9)]">
          {safeUrl ? 'Tap to Open' : 'Coming Soon'}
        </span>
      </div>
    </div>
  );

  if (previewOnly) {
    return (
      <div className="pt-5 sm:pt-7 pb-1">
        <div className="group block w-full">{innerContent}</div>
      </div>
    );
  }

  return (
    <div className="pt-5 sm:pt-7 pb-3">
      {/* Top Curved Glossy Refer & Earn Header */}
      <div className="relative z-20">
        {safeUrl ? (
          <motion.a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            whileHover={{ scale: 1.012 }}
            whileTap={{ scale: 0.975 }}
            onClick={() => playTapSound()}
            aria-label={`${title} - ${subtitle}`}
            className="group block w-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF] rounded-2xl"
          >
            {innerContent}
          </motion.a>
        ) : (
          <motion.button
            type="button"
            whileHover={{ scale: 1.012 }}
            whileTap={{ scale: 0.975 }}
            onClick={() => {
              playTapSound();
              onEmptyClick?.();
            }}
            aria-label={`${title} - ${subtitle}`}
            className="group block w-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF] rounded-2xl"
          >
            {innerContent}
          </motion.button>
        )}
      </div>

      {/* Connected Sunburst Refer & Earn 3-Step Information Card */}
      <div className="relative z-10 -mt-5 sm:-mt-7 mx-1 sm:mx-2 rounded-2xl overflow-hidden border border-[#C084FC]/45 shadow-[0_16px_38px_-6px_rgba(59,130,246,0.45)] bg-[#090E26]">
        {/* Uploaded Pink-Purple-Cyan Sunburst Background Panel */}
        <img
          src={REFER_INFO_PANEL_IMAGE}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-top select-none"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-[#050816]/18 to-[#050816]/55"
        />

        {/* Top 2-Tab Header Strip Aligned Over Panel's Glossy Bar */}
        <div className="relative z-10 grid grid-cols-2 items-center h-9 sm:h-11 px-3">
          <div className="flex items-center justify-center">
            <span className="font-display text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-white drop-shadow-[0_1px_3px_rgba(5,8,22,0.95)]">
              HOW TO EARN
            </span>
          </div>
          <div className="flex items-center justify-center">
            <span className="font-display text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-[#E0F2FE] drop-shadow-[0_1px_3px_rgba(5,8,22,0.95)]">
              3 EASY STEPS
            </span>
          </div>
        </div>

        {/* Main Card Body: 3-Step Guide + Action Bar */}
        <div className="relative z-10 px-3.5 sm:px-5 pt-4 pb-5 space-y-3">
          <div className="text-center">
            <h4 className="font-display text-base sm:text-lg font-extrabold uppercase tracking-wider text-white drop-shadow-[0_2px_6px_rgba(5,8,22,0.85)]">
              {title} · 3 STEPS
            </h4>
            <p className="text-[11px] sm:text-xs font-medium text-white/95 drop-shadow-[0_1px_3px_rgba(5,8,22,0.8)] mt-0.5">
              Follow these 3 simple steps to invite friends &amp; unlock rewards
            </p>
          </div>

          {/* 3-Step Information List */}
          <div className="space-y-2.5">
            {REFER_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="flex items-center gap-3 rounded-xl border border-white/28 bg-[#070C1F]/68 backdrop-blur-md px-3.5 py-3 shadow-lg shadow-[#050816]/45"
                >
                  <div
                    className={`h-10 w-10 rounded-xl bg-gradient-to-br ${item.accent} p-[1.5px] shrink-0 shadow-md`}
                  >
                    <div className="h-full w-full rounded-[10px] bg-[#070C1F]/90 flex items-center justify-center">
                      <Icon className="w-4 h-4 text-white" />
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-[10px] font-extrabold uppercase tracking-wider text-[#FFE169]">
                        STEP {item.step}
                      </span>
                      <span className="text-xs sm:text-sm font-display font-bold uppercase tracking-wide text-white truncate">
                        {item.title}
                      </span>
                    </div>
                    <p className="text-[11px] sm:text-xs text-[#E2E8F0] leading-snug mt-0.5">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Refer Action Buttons inside the Card */}
          <div className="pt-1 flex items-center gap-2.5">
            {safeUrl ? (
              <motion.a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                whileTap={{ scale: 0.97 }}
                onClick={() => playTapSound()}
                className="flex-1 min-h-[44px] rounded-xl bg-gradient-to-r from-[#164DFF] via-[#008CFF] to-[#00E5FF] text-white font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider shadow-[0_6px_18px_rgba(0,140,255,0.5)] border border-white/35 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>OPEN REFER LINK</span>
                <ExternalLink className="w-4 h-4 shrink-0" />
              </motion.a>
            ) : (
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  playTapSound();
                  onEmptyClick?.();
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-[#070C1F]/80 border border-white/30 text-white font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider shadow-md inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>REFER LINK COMING SOON</span>
                <ExternalLink className="w-4 h-4 text-[#FFE169] shrink-0" />
              </motion.button>
            )}

            {safeUrl && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={handleCopyLink}
                aria-label="Copy Refer Link"
                className="min-h-[44px] px-3.5 rounded-xl bg-[#070C1F]/80 hover:bg-[#070C1F] border border-white/35 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-md shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span className="text-emerald-300">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#00E5FF]" />
                    <span>Copy</span>
                  </>
                )}
              </motion.button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
