/**
 * Web Audio API synthesizer — zero audio files, iOS-safe unlock on first gesture.
 */
import { getItem, setItem, STORAGE_KEYS } from "./store.js";

let audioCtx = null;
let masterGain = null;
let chantAudio = null;
let chantStopTimer = null;

export function isMuted() {
  return getItem(STORAGE_KEYS.muted) === "true";
}

export function setMuted(muted) {
  setItem(STORAGE_KEYS.muted, String(Boolean(muted)));
  if (masterGain && audioCtx) {
    const target = muted ? 0 : 0.45;
    masterGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.03);
  }
  if (chantAudio) {
    chantAudio.muted = Boolean(muted);
  }
}

export function stopCrowdMurmur() {
  if (chantStopTimer) {
    window.clearTimeout(chantStopTimer);
    chantStopTimer = null;
  }
  if (chantAudio) {
    try {
      chantAudio.pause();
      chantAudio.currentTime = 0;
    } catch {
      // Ignore
    }
  }
}

export function unlockAudio() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      audioCtx = new Ctx();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = isMuted() ? 0 : 0.45;
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function createNoiseBuffer(ctx, durationSec) {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    // Slight pinking filter for warmer stadium sound
    data[i] = (lastOut + 0.04 * white) / 1.04;
    lastOut = data[i];
    data[i] *= 2.5;
  }
  return buffer;
}

/**
 * Stadium cheering clip for Eingangstor intro (uses assets/audio/stadion-jubel.mp3).
 */
export function playCrowdMurmur(durationSec = 5.5) {
  if (isMuted()) return;
  unlockAudio();
  stopCrowdMurmur();

  try {
    if (!chantAudio) {
      chantAudio = new Audio("./assets/audio/stadion-jubel.mp3");
      chantAudio.preload = "auto";
    }
    chantAudio.muted = isMuted();
    chantAudio.currentTime = 0;
    chantAudio.volume = 0.75;
    const playPromise = chantAudio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {});
    }

    // Fade out smoothly before stopping at durationSec
    const fadeStartMs = Math.max(500, (durationSec - 0.9) * 1000);
    chantStopTimer = window.setTimeout(() => {
      if (!chantAudio) return;
      const steps = 10;
      let step = 0;
      const fadeInterval = window.setInterval(() => {
        step++;
        if (!chantAudio) {
          window.clearInterval(fadeInterval);
          return;
        }
        chantAudio.volume = Math.max(0, 0.75 * (1 - step / steps));
        if (step >= steps) {
          window.clearInterval(fadeInterval);
          stopCrowdMurmur();
        }
      }, 80);
    }, fadeStartMs);
  } catch {
    // Graceful fallback if audio element fails
  }
}

/**
 * Pea-whistle trill (used on Ticket Einlass & Rote Karte).
 */
export function playWhistle(durationSec = 0.55) {
  if (isMuted()) return;
  const ctx = unlockAudio();
  if (!ctx || !masterGain) return;

  const now = ctx.currentTime;
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const gain = ctx.createGain();

  osc1.type = "sine";
  osc2.type = "triangle";
  osc1.frequency.setValueAtTime(2850, now);
  osc2.frequency.setValueAtTime(2920, now);

  // Pea trill modulation
  lfo.type = "sine";
  lfo.frequency.setValueAtTime(38, now);
  lfoGain.gain.setValueAtTime(110, now);
  lfo.connect(lfoGain);
  lfoGain.connect(osc1.frequency);
  lfoGain.connect(osc2.frequency);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.28, now + 0.03);
  gain.gain.setValueAtTime(0.26, now + durationSec - 0.08);
  gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

  osc1.connect(gain);
  osc2.connect(gain);
  gain.connect(masterGain);

  osc1.start(now);
  osc2.start(now);
  lfo.start(now);
  osc1.stop(now + durationSec + 0.02);
  osc2.stop(now + durationSec + 0.02);
  lfo.stop(now + durationSec + 0.02);
}

/**
 * Confetti pop sound.
 */
export function playPop() {
  if (isMuted()) return;
  const ctx = unlockAudio();
  if (!ctx || !masterGain) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(220, now);
  osc.frequency.exponentialRampToValueAtTime(65, now + 0.12);

  gain.gain.setValueAtTime(0.35, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + 0.15);
}

/**
 * Stadium crowd roar for Pokalsieger finale.
 */
export function playCrowdRoar(durationSec = 3.2) {
  if (isMuted()) return;
  const ctx = unlockAudio();
  if (!ctx || !masterGain) return;

  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = createNoiseBuffer(ctx, durationSec);

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(520, now);
  filter.frequency.exponentialRampToValueAtTime(1100, now + 0.6);
  filter.frequency.exponentialRampToValueAtTime(600, now + durationSec);
  filter.Q.value = 0.8;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.55, now + 0.35);
  gain.gain.setValueAtTime(0.45, now + durationSec * 0.6);
  gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  src.start(now);
  src.stop(now + durationSec + 0.05);
}

/**
 * Short drum-roll build-up before Pokalsieger reveal.
 */
export function playDrumRoll(durationSec = 1.6) {
  if (isMuted()) return;
  const ctx = unlockAudio();
  if (!ctx || !masterGain) return;

  const now = ctx.currentTime;
  const hits = 18;
  for (let i = 0; i < hits; i++) {
    const t = now + (i / hits) * durationSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(140 + (i / hits) * 40, t);
    osc.frequency.exponentialRampToValueAtTime(80, t + 0.05);
    const amp = 0.08 + (i / hits) * 0.2;
    gain.gain.setValueAtTime(amp, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(t);
    osc.stop(t + 0.07);
  }
}
