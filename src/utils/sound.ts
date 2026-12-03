const SOUND_STORAGE_KEY = '12pro_ff_sound_enabled';

export type VoiceAnnouncementType = 'deposit' | 'withdrawal';

let audioCtx: AudioContext | null = null;
let activeVoiceSource: AudioBufferSourceNode | null = null;
let activeAudioEl: HTMLAudioElement | null = null;
let activeVoiceTimer: number | null = null;

const rawAudioCache = new Map<VoiceAnnouncementType, ArrayBuffer>();
const decodedAudioCache = new Map<VoiceAnnouncementType, AudioBuffer>();
const fetchInFlight = new Map<VoiceAnnouncementType, Promise<ArrayBuffer | null>>();

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function stopActiveVoicePlayback(): void {
  if (typeof window !== 'undefined' && activeVoiceTimer !== null) {
    window.clearTimeout(activeVoiceTimer);
    activeVoiceTimer = null;
  }

  if (activeVoiceSource) {
    try {
      activeVoiceSource.stop();
      activeVoiceSource.disconnect();
    } catch {
      // Already stopped
    }
    activeVoiceSource = null;
  }

  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // Ignore
    }
    activeAudioEl = null;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore speech cancellation errors
    }
  }
}

export function isSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const saved = window.localStorage.getItem(SOUND_STORAGE_KEY);
  return saved === null ? true : saved === 'true';
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SOUND_STORAGE_KEY, String(enabled));
  if (!enabled) {
    stopActiveVoicePlayback();
  }
}

export function playTapSound(): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(720, now);
  osc.frequency.exponentialRampToValueAtTime(280, now + 0.045);

  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.05);
}

export function playTypeTick(): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(560, now);
  osc.frequency.exponentialRampToValueAtTime(340, now + 0.02);

  gain.gain.setValueAtTime(0.025, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.025);
}

export function playNavSound(): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(420, now);
  osc.frequency.exponentialRampToValueAtTime(660, now + 0.06);

  gain.gain.setValueAtTime(0.06, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.07);
}

export function playSuccessSound(): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const notes = [523.25, 659.25, 783.99, 1046.5];
  const now = ctx.currentTime;

  notes.forEach((freq, idx) => {
    const start = now + idx * 0.055;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.065, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + 0.15);
  });
}

export function playErrorSound(): void {
  if (!isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  [0, 0.09].forEach((offset) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(175, now + offset);
    osc.frequency.linearRampToValueAtTime(130, now + offset + 0.07);

    gain.gain.setValueAtTime(0.05, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.075);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + offset);
    osc.stop(now + offset + 0.08);
  });
}

let cachedVoices: SpeechSynthesisVoice[] = [];

function loadAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  try {
    const list = window.speechSynthesis.getVoices();
    if (list && list.length > 0) {
      cachedVoices = list;
    }
  } catch {
    // Ignore
  }
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadAvailableVoices();
  try {
    window.speechSynthesis.addEventListener('voiceschanged', loadAvailableVoices);
  } catch {
    // Older Safari fallback
  }
}

async function fetchVoiceBytes(type: VoiceAnnouncementType): Promise<ArrayBuffer | null> {
  if (typeof window === 'undefined') return null;

  const existing = rawAudioCache.get(type);
  if (existing) return existing;

  const pending = fetchInFlight.get(type);
  if (pending) return pending;

  const job = (async () => {
    try {
      const response = await fetch(`/api/tts?type=${type}`, {
        method: 'GET',
        headers: { Accept: 'audio/wav' },
      });
      if (!response.ok) return null;
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('audio')) return null;

      const bytes = await response.arrayBuffer();
      if (bytes.byteLength < 64) return null;

      rawAudioCache.set(type, bytes);
      return bytes;
    } catch {
      return null;
    } finally {
      fetchInFlight.delete(type);
    }
  })();

  fetchInFlight.set(type, job);
  return job;
}

async function decodeVoiceClip(type: VoiceAnnouncementType): Promise<AudioBuffer | null> {
  const existingDecoded = decodedAudioCache.get(type);
  if (existingDecoded) return existingDecoded;

  const bytes = await fetchVoiceBytes(type);
  if (!bytes) return null;

  const ctx = getAudioContext();
  if (!ctx) return null;

  try {
    // Slice a fresh copy because decodeAudioData detaches the passed ArrayBuffer
    const decoded = await ctx.decodeAudioData(bytes.slice(0));
    decodedAudioCache.set(type, decoded);
    return decoded;
  } catch {
    return null;
  }
}

export function prefetchVoiceClip(type: VoiceAnnouncementType): void {
  if (!isSoundEnabled() || typeof window === 'undefined') return;
  void fetchVoiceBytes(type);
}

export function primeVoiceSynthesis(type?: VoiceAnnouncementType): void {
  if (typeof window === 'undefined') return;
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  if (type) {
    prefetchVoiceClip(type);
  }
  if ('speechSynthesis' in window) {
    loadAvailableVoices();
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    } catch {
      // Ignore
    }
  }
}

function speakFallbackSpeechSynthesis(hindiText: string, hinglishFallback: string): void {
  if (!isSoundEnabled()) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

  const synth = window.speechSynthesis;
  try {
    synth.cancel();
    const voices = loadAvailableVoices();
    const hindiVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('hi'));
    const hindiVoice =
      hindiVoices.find((v) => /natural|neural|wavenet|studio|google/i.test(v.name) && v.lang.toLowerCase() === 'hi-in') ||
      hindiVoices.find((v) => /lekha|swara|madhur|kalpana|heera/i.test(v.name)) ||
      hindiVoices.find((v) => v.lang.toLowerCase() === 'hi-in') ||
      hindiVoices[0];

    const indianEnglishVoice =
      voices.find((v) => v.lang.toLowerCase() === 'en-in' && /natural|neural|google/i.test(v.name)) ||
      voices.find((v) => v.lang.toLowerCase() === 'en-in');

    const utterance = new SpeechSynthesisUtterance(hindiVoice ? hindiText : hinglishFallback);
    if (hindiVoice) {
      utterance.voice = hindiVoice;
      utterance.lang = hindiVoice.lang || 'hi-IN';
    } else if (indianEnglishVoice) {
      utterance.voice = indianEnglishVoice;
      utterance.lang = indianEnglishVoice.lang || 'en-IN';
    } else {
      utterance.lang = 'hi-IN';
    }

    utterance.rate = 0.9;
    utterance.pitch = 1.02;
    utterance.volume = 1.0;

    if (synth.paused) {
      synth.resume();
    }
    synth.speak(utterance);
  } catch {
    // Speech synthesis blocked or unsupported
  }
}

async function playStudioVoiceClip(
  type: VoiceAnnouncementType,
  hindiFallback: string,
  hinglishFallback: string
): Promise<void> {
  if (!isSoundEnabled() || typeof window === 'undefined') return;

  stopActiveVoicePlayback();

  const ctx = getAudioContext();
  const decoded = await decodeVoiceClip(type);

  if (!isSoundEnabled()) return;

  if (ctx && decoded) {
    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = decoded;

      const now = ctx.currentTime;
      // Gentle 18ms fade-in prevents any speaker pop
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(1.0, now + 0.018);

      source.connect(gain);
      gain.connect(ctx.destination);

      activeVoiceSource = source;
      source.onended = () => {
        if (activeVoiceSource === source) {
          activeVoiceSource = null;
        }
      };

      source.start(now);
      return;
    } catch {
      // Fall through to HTMLAudioElement fallback
    }
  }

  // Secondary HTML5 Audio playback from cached WAV bytes if Web Audio decode wasn't available
  const rawBytes = rawAudioCache.get(type);
  if (rawBytes) {
    try {
      const blobUrl = URL.createObjectURL(new Blob([rawBytes], { type: 'audio/wav' }));
      const audio = new Audio(blobUrl);
      audio.volume = 1.0;
      activeAudioEl = audio;
      const cleanup = () => {
        URL.revokeObjectURL(blobUrl);
        if (activeAudioEl === audio) {
          activeAudioEl = null;
        }
      };
      audio.addEventListener('ended', cleanup, { once: true });
      audio.addEventListener('error', cleanup, { once: true });
      await audio.play();
      return;
    } catch {
      // Fall through to speechSynthesis fallback
    }
  }

  // Offline / fallback only if studio TTS endpoint is unreachable
  speakFallbackSpeechSynthesis(hindiFallback, hinglishFallback);
}

function scheduleVoiceAnnouncement(
  type: VoiceAnnouncementType,
  hindiFallback: string,
  hinglishFallback: string
): void {
  if (!isSoundEnabled() || typeof window === 'undefined') return;
  // Let the short success chime finish smoothly before voice begins
  if (activeVoiceTimer !== null) {
    window.clearTimeout(activeVoiceTimer);
  }
  activeVoiceTimer = window.setTimeout(() => {
    activeVoiceTimer = null;
    void playStudioVoiceClip(type, hindiFallback, hinglishFallback);
  }, 260);
}

export function playDepositRequestVoice(): void {
  playSuccessSound();
  scheduleVoiceAnnouncement(
    'deposit',
    'सर, आपका रिक्वेस्ट सेंड कर दिया है। कुछ टाइम रुकिए, डिपॉजिट ऐड हो जाएगा।',
    'Sir, aapka request send kar diya hai. Kuch time rukiye, deposit add ho jayega.'
  );
}

export function playWithdrawalRequestVoice(): void {
  playSuccessSound();
  scheduleVoiceAnnouncement(
    'withdrawal',
    'सर, आपका विड्रॉल रिक्वेस्ट भेज दिया है। कुछ टाइम वेट करिए, रिसीव हो जाएगा।',
    'Sir, aapka withdrawal request bhej diya hai. Kuch time wait kariye, received ho jayega.'
  );
}
