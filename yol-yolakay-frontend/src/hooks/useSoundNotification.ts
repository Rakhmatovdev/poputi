/**
 * Web Audio API synthesizer for clean sound feedback.
 * Does not require external MP3/WAV files.
 */
const playTone = (freq: number, durationSec: number, type: OscillatorType = 'sine', delayMs = 0) => {
  try {
    if (typeof window !== 'undefined' && localStorage.getItem('pref_sound_enabled') === 'false') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    setTimeout(() => {
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);

      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + durationSec);
    }, delayMs);
  } catch {
    // Audio context failed or blocked by browser policy
  }
};

/**
 * New offer received: Upbeat two-tone chime (523Hz -> 659Hz)
 */
const playNewOfferSound = () => {
  playTone(523.25, 0.15, 'sine', 0);   // C5
  playTone(659.25, 0.25, 'sine', 120); // E5
};

/**
 * Offer accepted: Tri-tone success chime (523Hz -> 659Hz -> 783Hz)
 */
const playAcceptedSound = () => {
  playTone(523.25, 0.12, 'triangle', 0);   // C5
  playTone(659.25, 0.12, 'triangle', 100); // E5
  playTone(783.99, 0.35, 'triangle', 200); // G5
};

/**
 * Ride completed: High double chime (783Hz -> 1046Hz)
 */
const playCompletedSound = () => {
  playTone(783.99, 0.15, 'sine', 0);   // G5
  playTone(1046.50, 0.4, 'sine', 140); // C6
};

const sounds = { playNewOfferSound, playAcceptedSound, playCompletedSound };

export function useSoundNotification() {
  return sounds;
}

export default useSoundNotification;
