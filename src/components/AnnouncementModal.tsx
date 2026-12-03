import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, ExternalLink, Loader2, X } from 'lucide-react';
import type { AnnouncementConfig } from '../types/tournament';
import {
  DEFAULT_ANNOUNCEMENT_LOGO,
  isViewerPageImageUrl,
  normalizeImageUrl,
  normalizeReferUrl,
  resolveImageInputUrl,
} from '../services/tournamentService';
import { playTapSound } from '../utils/sound';

const DISMISSED_ANNOUNCEMENT_KEY = '12pro_ff_dismissed_announcement_ts';

interface AnnouncementModalProps {
  config: AnnouncementConfig;
  previewOnly?: boolean;
}

export const AnnouncementModal: React.FC<AnnouncementModalProps> = ({
  config,
  previewOnly = false,
}) => {
  const [open, setOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [resolvedUrl, setResolvedUrl] = useState<string>('');
  const [resolvingImg, setResolvingImg] = useState<boolean>(false);

  const safeActionUrl = normalizeReferUrl(config.actionUrl || '');
  const cleanImageUrl = normalizeImageUrl(config.imageUrl || '');
  const title = (config.title || 'OP ESPORTS OFFICIAL NOTICE').trim();
  const message = (config.message || '').trim();
  const actionLabel = (
    config.actionLabel || (safeActionUrl ? 'CHECK NOW' : 'Got It')
  ).trim();

  useEffect(() => {
    let cancelled = false;
    setImgError(false);

    if (!cleanImageUrl) {
      setResolvedUrl('');
      setResolvingImg(false);
      return;
    }

    if (!isViewerPageImageUrl(cleanImageUrl)) {
      setResolvedUrl(cleanImageUrl);
      setResolvingImg(false);
      return;
    }

    setResolvingImg(true);
    resolveImageInputUrl(cleanImageUrl)
      .then((direct) => {
        if (!cancelled) {
          setResolvedUrl(direct || cleanImageUrl);
          setResolvingImg(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedUrl(cleanImageUrl);
          setResolvingImg(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [cleanImageUrl]);

  const displayImageUrl =
    resolvedUrl && !imgError ? resolvedUrl : DEFAULT_ANNOUNCEMENT_LOGO;

  useEffect(() => {
    if (previewOnly) return;
    if (!config.enabled || !message) {
      setOpen(false);
      return;
    }

    const currentStamp = String(config.updatedAt || 1);
    try {
      const dismissedStamp = sessionStorage.getItem(DISMISSED_ANNOUNCEMENT_KEY);
      if (dismissedStamp === currentStamp) {
        setOpen(false);
        return;
      }
    } catch {
      // ignore storage access issues
    }
    setOpen(true);
  }, [config.enabled, config.updatedAt, message, previewOnly]);

  const handleClose = () => {
    playTapSound();
    try {
      sessionStorage.setItem(
        DISMISSED_ANNOUNCEMENT_KEY,
        String(config.updatedAt || 1)
      );
    } catch {
      // ignore
    }
    setOpen(false);
  };

  const cardContent = (
    <div className="relative w-full max-w-md rounded-2xl border border-[#00E5FF]/55 bg-[#0B122B] overflow-hidden shadow-[0_20px_50px_rgba(0,140,255,0.45)] text-white">
      {/* Top Glowing Accent Bar */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#164DFF] via-[#00E5FF] to-[#C026D3]" />

      {/* Top Logo / Banner Photo Section (Admin Panel / imgbb.com Link) */}
      <div className="relative w-full min-h-[140px] bg-gradient-to-b from-[#050816] via-[#081029] to-[#0B122B] border-b border-[#00E5FF]/20 flex items-center justify-center overflow-hidden">
        {!previewOnly && (
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close announcement"
            className="absolute top-3 right-3 z-10 h-9 w-9 rounded-xl bg-[#050816]/85 border border-[#C9D4E5]/25 flex items-center justify-center text-white hover:bg-[#0B122B] shadow-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {resolvingImg ? (
          <div className="py-10 flex flex-col items-center gap-2 text-xs text-[#00E5FF]">
            <Loader2 className="w-6 h-6 animate-spin" />
            <span>Loading imgbb Photo...</span>
          </div>
        ) : (
          <img
            src={displayImageUrl}
            alt={title}
            onError={() => {
              if (resolvedUrl && !imgError) {
                setImgError(true);
              }
            }}
            className="w-full max-h-60 object-contain object-center select-none"
            referrerPolicy="no-referrer"
          />
        )}
      </div>

      {/* Below Photo: Heading + Message Text + Action Buttons */}
      <div className="p-5 space-y-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#164DFF] to-[#00E5FF] flex items-center justify-center shadow-md shadow-[#008CFF]/35 shrink-0">
            <Bell className="w-4 h-4 text-white animate-bounce" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#00E5FF]">
              Official Announcement
            </p>
            <h3 className="font-display text-lg font-extrabold uppercase tracking-wide text-white truncate">
              {title}
            </h3>
          </div>
        </div>

        <div className="rounded-xl border border-[#008CFF]/25 bg-[#050816]/90 p-4 text-xs sm:text-sm text-[#E2E8F0] leading-relaxed whitespace-pre-line">
          {message || 'No announcement message entered yet.'}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 pt-0.5">
          {safeActionUrl ? (
            <>
              {!previewOnly && (
                <button
                  type="button"
                  onClick={handleClose}
                  className="min-h-[44px] px-4 rounded-xl btn-dark-esports text-xs font-bold text-[#C9D4E5] hover:text-white cursor-pointer"
                >
                  Close
                </button>
              )}
              <a
                href={safeActionUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  if (!previewOnly) handleClose();
                }}
                className="flex-1 min-h-[44px] px-4 rounded-xl btn-electric-esports btn-cta-glint text-xs sm:text-sm font-display font-extrabold uppercase tracking-wider text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>{actionLabel}</span>
                <ExternalLink className="w-4 h-4 shrink-0" />
              </a>
            </>
          ) : (
            <button
              type="button"
              onClick={previewOnly ? undefined : handleClose}
              className="w-full min-h-[44px] px-4 rounded-xl btn-electric-esports btn-cta-glint text-xs sm:text-sm font-display font-extrabold uppercase tracking-wider text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>{actionLabel || 'Got It'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );

  if (previewOnly) {
    return <div className="w-full flex justify-center">{cardContent}</div>;
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#050816]/85 backdrop-blur-md p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 18 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md"
          >
            {cardContent}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
