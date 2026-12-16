/**
 * Triggers subtle tactile haptic vibration on mobile devices
 */
export function triggerHaptic(pattern: number | number[] = 15) {
  if (typeof window !== 'undefined' && 'vibrate' in navigator) {
    if (localStorage.getItem('pref_haptic_enabled') === 'false') return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore if device blocks vibration
    }
  }
}
