import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Eye,
  EyeOff,
  Phone,
  ArrowRight,
} from 'lucide-react';
import {
  RoomGamepadIcon,
  RoomKeyIcon,
  SoundWaveIcon,
} from './EsportsIcons';
import type { UserProfile } from '../types/tournament';
import { loginUser, registerUser } from '../services/tournamentService';
import {
  isSoundEnabled,
  playErrorSound,
  playNavSound,
  playSuccessSound,
  playTapSound,
  playTypeTick,
  setSoundEnabled,
} from '../utils/sound';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthScreenProps {
  onAuthenticated: (user: UserProfile, notice?: string) => void;
}

const HERO_BANNERS = [
  '/assets/aistudio/IMG_20261129_230518_1d2dde1b.png',
  '/assets/aistudio/file_00000000221481fa8597e687eff19bbd_85b9dcea.png',
];
const SMALL_LOGO_SRC = '/assets/aistudio/file_00000000546c820ba85b04ddca17aef1_7d8a47f5.png';

interface SmoothTypedDropPreviewProps {
  label: string;
  value: string;
  prefix?: string;
  masked?: boolean;
}

const SmoothTypedDropPreview: React.FC<SmoothTypedDropPreviewProps> = ({
  label,
  value,
  prefix,
  masked = false,
}) => {
  const chars = Array.from(value);
  return (
    <AnimatePresence>
      {chars.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="mt-1.5 flex items-center gap-2 px-2 overflow-hidden"
        >
          <span className="text-[11px] text-[#7C8FB2] shrink-0">{label}:</span>
          <div className="flex flex-wrap items-center font-mono-num text-xs font-semibold text-[#00E5FF] tracking-wide">
            {prefix && <span className="mr-1 text-[#C9D4E5]/70">{prefix}</span>}
            {chars.map((ch, idx) => (
              <motion.span
                key={`${idx}-${masked ? 'dot' : ch}`}
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="inline-block"
              >
                {masked ? '•' : ch === ' ' ? '\u00A0' : ch}
              </motion.span>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [soundOn, setSoundOn] = useState<boolean>(isSoundEnabled);

  // Register state
  const [regNumber, setRegNumber] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // Login state
  const [loginNumber, setLoginNumber] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [bannerIndex, setBannerIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % HERO_BANNERS.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, []);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundEnabled(next);
    setSoundOn(next);
    if (next) playTapSound();
  };

  const switchMode = (nextMode: 'register' | 'login') => {
    if (mode === nextMode) return;
    playNavSound();
    setError(null);
    setMode(nextMode);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    playTapSound();
    setError(null);
    setLoading(true);
    try {
      const { user, syncedToFirebase } = await registerUser({
        registrationNumber: regNumber,
        whatsappNumber,
        password: regPassword,
      });
      playSuccessSound();
      onAuthenticated(
        user,
        syncedToFirebase
          ? 'Registration saved to Firebase. Welcome to OP ESPORTS!'
          : 'Registered successfully. Welcome to OP ESPORTS!'
      );
    } catch (err) {
      playErrorSound();
      setError(err instanceof Error ? err.message : 'Registration failed. Please check details.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    playTapSound();
    setError(null);
    setLoading(true);
    try {
      const user = await loginUser({
        number: loginNumber,
        password: loginPassword,
      });
      playSuccessSound();
      onAuthenticated(user, 'Login successful. Arena unlocked!');
    } catch (err) {
      playErrorSound();
      setError(err instanceof Error ? err.message : 'Login failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-esports-canvas text-white flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#008CFF]/20 bg-[#070C1F]/94 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={SMALL_LOGO_SRC}
              alt="OP ESPORTS logo"
              className="h-9 w-9 rounded-lg object-cover border border-[#00E5FF]/45 shadow-sm shadow-[#008CFF]/30 shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-xl font-bold tracking-wide text-white whitespace-nowrap shrink-0">
              OP ESPORTS
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundOn ? 'Mute sound effects' : 'Enable sound effects'}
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

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:py-10 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
          {/* Left / Top Brand Logo Showcase (Unboxed) */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 flex flex-col justify-center"
          >
            <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden shadow-2xl">
              {!imgFailed ? (
                HERO_BANNERS.map((bannerSrc, idx) => {
                  const isActive = idx === bannerIndex;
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
                      onError={() => setImgFailed(true)}
                    />
                  );
                })
              ) : (
                <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0E1B4D] via-[#0B122B] to-[#050816] p-6 text-center">
                  <RoomGamepadIcon className="w-14 h-14 text-[#00E5FF] mb-3" />
                  <p className="font-display text-3xl font-bold tracking-wider text-white">OP ESPORTS</p>
                  <p className="text-sm text-[#C9D4E5]/75 mt-1">Official Free Fire Tournament Arena</p>
                </div>
              )}
            </div>
            {!imgFailed && (
              <div className="mt-2.5 flex items-center justify-center gap-2">
                {HERO_BANNERS.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setBannerIndex(idx)}
                    aria-label={`Show banner ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === bannerIndex
                        ? 'w-6 bg-gradient-to-r from-[#164DFF] via-[#008CFF] to-[#00E5FF]'
                        : 'w-2 bg-[#C9D4E5]/25 hover:bg-[#C9D4E5]/55'
                    }`}
                  />
                ))}
              </div>
            )}
          </motion.section>

          {/* Right / Bottom Registration & Login Card */}
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5 rounded-2xl border border-[#008CFF]/24 bg-[#0B122B] p-5 sm:p-7 flex flex-col justify-center shadow-2xl shadow-[#050816]/75"
          >
            {/* Segmented Mode Switcher */}
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#050816] p-1.5 border border-[#008CFF]/20 shadow-inner">
              {(
                [
                  { id: 'register', label: 'Register' },
                  { id: 'login', label: 'Login' },
                ] as const
              ).map((tab) => {
                const isActive = mode === tab.id;
                return (
                  <motion.button
                    key={tab.id}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => switchMode(tab.id)}
                    className={`relative min-h-[44px] rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      isActive ? 'text-white' : 'text-[#C9D4E5]/75 hover:text-white'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="auth-mode-pill"
                        transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                        className="absolute inset-0 rounded-lg btn-electric-esports"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </motion.button>
                );
              })}
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 rounded-xl border border-rose-500/45 bg-rose-600/15 px-4 py-3 text-xs font-medium text-rose-300"
                role="alert"
              >
                {error}
              </motion.div>
            )}

            <AnimatePresence mode="wait">
              {mode === 'register' ? (
                <motion.form
                  key="register-form"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.18 }}
                  onSubmit={handleRegister}
                  className="mt-5 space-y-4"
                >
                  <div>
                    <h2 className="font-display text-2xl font-bold tracking-wide text-white">
                      Player Registration
                    </h2>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-number"
                      className="block text-xs font-semibold text-[#C9D4E5] mb-1.5"
                    >
                      Phone Number
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[#00E5FF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reg-number"
                        type="text"
                        required
                        autoComplete="tel"
                        spellCheck={false}
                        autoCorrect="off"
                        autoCapitalize="off"
                        value={regNumber}
                        onChange={(e) => {
                          playTypeTick();
                          setRegNumber(e.target.value);
                        }}
                        placeholder="Enter now"
                        className="w-full min-h-[48px] rounded-xl border border-[#008CFF]/24 bg-[#050816] pl-10 pr-4 text-sm text-white placeholder-[#7C8FB2] focus:border-[#00E5FF] focus:outline-none transition-colors"
                      />
                    </div>
                    <SmoothTypedDropPreview label="Entered" value={regNumber} />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-whatsapp"
                      className="block text-xs font-semibold text-[#C9D4E5] mb-1.5"
                    >
                      WhatsApp Phone Number
                    </label>
                    <div className="relative flex items-center">
                      <Phone className="w-4 h-4 text-[#00E5FF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <span className="absolute left-10 text-xs font-mono-num font-semibold text-[#00E5FF] select-none">
                        +91
                      </span>
                      <input
                        id="reg-whatsapp"
                        type="tel"
                        inputMode="numeric"
                        required
                        spellCheck={false}
                        autoCorrect="off"
                        maxLength={12}
                        value={whatsappNumber}
                        onChange={(e) => {
                          playTypeTick();
                          setWhatsappNumber(e.target.value.replace(/[^\d\s]/g, ''));
                        }}
                        placeholder="9876543210"
                        className="w-full min-h-[48px] rounded-xl border border-[#008CFF]/24 bg-[#050816] pl-19 pr-4 text-sm font-mono-num text-white placeholder-[#7C8FB2] focus:border-[#00E5FF] focus:outline-none transition-colors"
                      />
                    </div>
                    <SmoothTypedDropPreview label="WhatsApp" prefix="+91" value={whatsappNumber} />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-password"
                      className="block text-xs font-semibold text-[#C9D4E5] mb-1.5"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <RoomKeyIcon className="w-4 h-4 text-[#C9D4E5] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reg-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        spellCheck={false}
                        autoCorrect="off"
                        autoCapitalize="off"
                        value={regPassword}
                        onChange={(e) => {
                          playTypeTick();
                          setRegPassword(e.target.value);
                        }}
                        placeholder="Minimum 4 characters"
                        className="w-full min-h-[48px] rounded-xl border border-[#008CFF]/24 bg-[#050816] pl-10 pr-12 text-sm text-white placeholder-[#7C8FB2] focus:border-[#00E5FF] focus:outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound();
                          setShowPassword((prev) => !prev);
                        }}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-[#7C8FB2] hover:text-white cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <SmoothTypedDropPreview
                      label="Password"
                      value={regPassword}
                      masked={!showPassword}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="group w-full min-h-[48px] mt-2 inline-flex items-center justify-center gap-2 rounded-xl btn-electric-esports btn-cta-glint px-6 py-3 text-sm font-bold tracking-wide text-white disabled:opacity-60 cursor-pointer"
                  >
                    <span>{loading ? 'Saving to Firebase...' : 'REGISTRATION NOW'}</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </button>

                  <p className="text-center text-xs text-[#C9D4E5]/75 pt-1">
                    Already registered?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className="font-semibold text-[#00E5FF] hover:underline cursor-pointer"
                    >
                      Login now
                    </button>
                  </p>
                </motion.form>
              ) : (
                <motion.form
                  key="login-form"
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.18 }}
                  onSubmit={handleLogin}
                  className="mt-5 space-y-4"
                >
                  <div>
                    <h2 className="font-display text-2xl font-bold tracking-wide text-white">
                      Player Login
                    </h2>
                  </div>

                  <div>
                    <label
                      htmlFor="login-number"
                      className="block text-xs font-semibold text-[#C9D4E5] mb-1.5"
                    >
                      Phone Number
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[#00E5FF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-number"
                        type="text"
                        required
                        autoComplete="tel"
                        spellCheck={false}
                        autoCorrect="off"
                        autoCapitalize="off"
                        value={loginNumber}
                        onChange={(e) => {
                          playTypeTick();
                          setLoginNumber(e.target.value);
                        }}
                        placeholder="Enter now"
                        className="w-full min-h-[48px] rounded-xl border border-[#008CFF]/24 bg-[#050816] pl-10 pr-4 text-sm text-white placeholder-[#7C8FB2] focus:border-[#00E5FF] focus:outline-none transition-colors"
                      />
                    </div>
                    <SmoothTypedDropPreview label="Entered" value={loginNumber} />
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-semibold text-[#C9D4E5] mb-1.5"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <RoomKeyIcon className="w-4 h-4 text-[#C9D4E5] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        spellCheck={false}
                        autoCorrect="off"
                        autoCapitalize="off"
                        value={loginPassword}
                        onChange={(e) => {
                          playTypeTick();
                          setLoginPassword(e.target.value);
                        }}
                        placeholder="Enter your password"
                        className="w-full min-h-[48px] rounded-xl border border-[#008CFF]/24 bg-[#050816] pl-10 pr-12 text-sm text-white placeholder-[#7C8FB2] focus:border-[#00E5FF] focus:outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          playTapSound();
                          setShowPassword((prev) => !prev);
                        }}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-[#7C8FB2] hover:text-white cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <SmoothTypedDropPreview
                      label="Password"
                      value={loginPassword}
                      masked={!showPassword}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="group w-full min-h-[48px] mt-2 inline-flex items-center justify-center gap-2 rounded-xl btn-electric-esports btn-cta-glint px-6 py-3 text-sm font-bold tracking-wide text-white disabled:opacity-60 cursor-pointer"
                  >
                    <span>{loading ? 'Verifying...' : 'LOGIN NOW'}</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </button>

                  <p className="text-center text-xs text-[#C9D4E5]/75 pt-1">
                    New player?{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className="font-semibold text-[#00E5FF] hover:underline cursor-pointer"
                    >
                      Register Now
                    </button>
                  </p>
                </motion.form>
              )}
            </AnimatePresence>
          </motion.section>
        </div>
      </main>
    </div>
  );
};
