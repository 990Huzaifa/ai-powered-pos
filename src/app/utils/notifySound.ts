let context: AudioContext | null = null;

const getContext = () => {
  if (typeof window === "undefined") return null;
  const AudioContextImpl =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextImpl) return null;
  context = context || new AudioContextImpl();
  return context;
};

export const unlockNotifySound = () => {
  const ctx = getContext();
  if (ctx?.state === "suspended") void ctx.resume();
};

export const playNotifySound = async () => {
  try {
    const ctx = getContext();
    if (!ctx) return;
    if (ctx.state === "suspended") await ctx.resume();

    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    const tones = [
      { freq: 880, start: 0, duration: 0.12 },
      { freq: 1175, start: 0.14, duration: 0.16 },
    ];

    tones.forEach(({ freq, start, duration }) => {
      const oscillator = ctx.createOscillator();
      oscillator.type = "sine";
      oscillator.frequency.value = freq;
      oscillator.connect(gain);
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.08, now + start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);
      oscillator.start(now + start);
      oscillator.stop(now + start + duration + 0.02);
    });
  } catch {
    /* keep toast even if sound fails */
  }
};
