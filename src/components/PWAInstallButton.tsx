import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { playTapSound, playSuccessSound } from '../utils/sound';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={async () => {
          playTapSound();
          const accepted = await install();
          if (accepted) playSuccessSound();
        }}
        className={`group inline-flex items-center justify-center gap-2 rounded-xl btn-electric-esports btn-cta-glint text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'min-h-[40px] px-3 py-1.5 text-xs' : 'min-h-[44px] px-4 py-2.5 text-sm'
        }`}
      >
        <Download className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-y-0.5" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            playTapSound();
            setShowIOSGuide(true);
          }}
          className={`group inline-flex items-center justify-center gap-2 rounded-xl btn-outline-blue-esports text-[#C9D4E5] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'min-h-[40px] px-3 py-1.5 text-xs' : 'min-h-[44px] px-4 py-2.5 text-sm'
          }`}
        >
          <Smartphone className="w-4 h-4 shrink-0 text-[#00E5FF] transition-transform duration-200 group-hover:scale-110" />
          <span>Install App</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#050816]/80 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm rounded-2xl border border-[#008CFF]/30 bg-[#0B122B] p-6 shadow-2xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <img
                    src="/pwa-192x192.png"
                    alt="OP ESPORTS"
                    className="w-11 h-11 rounded-xl border border-[#00E5FF]/40 object-cover shadow-md"
                  />
                  <h3 className="font-display text-xl tracking-wide text-white uppercase">
                    Install OP ESPORTS
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTapSound();
                    setShowIOSGuide(false);
                  }}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl btn-dark-esports text-[#C9D4E5] hover:text-white cursor-pointer"
                  aria-label="Close install guide"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="mt-4 space-y-3 text-sm text-[#C9D4E5]">
                <p>1. Tap the <strong className="text-white">Share</strong> button in Safari toolbar.</p>
                <p>2. Scroll down and select <strong className="text-white">Add to Home Screen</strong>.</p>
                <p>3. Tap <strong className="text-[#00E5FF]">Add</strong> to launch in fullscreen app mode.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  playTapSound();
                  setShowIOSGuide(false);
                }}
                className="mt-6 w-full min-h-[44px] rounded-xl btn-electric-esports text-sm font-semibold text-white cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
