// Tiny WebAudio bleeps, synthesized on the spot — no audio files, no network.
let audioContext = null;

function context() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContextClass) return null;
    audioContext = new AudioContextClass();
  }
  if (audioContext.state === 'suspended') void audioContext.resume();
  return audioContext;
}

function blip(frequency, duration, type, volume) {
  const ctx = context();
  if (!ctx) return;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start();
  oscillator.stop(ctx.currentTime + duration);
}

export function createAudio() {
  return {
    unlock() { context(); },
    playChop() { blip(180, 0.12, 'triangle', 0.25); blip(90, 0.1, 'square', 0.12); },
    playPickup() { blip(660, 0.1, 'sine', 0.2); blip(880, 0.14, 'sine', 0.18); },
    playCraft() { blip(330, 0.12, 'triangle', 0.2); blip(495, 0.16, 'triangle', 0.2); },
    playHit() { blip(120, 0.18, 'sawtooth', 0.25); },
  };
}
