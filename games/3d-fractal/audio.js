// Original 60-second, crossfaded ambience and a short glass strike.
// Pitch the same sample for all interactions so their timbre stays consistent.
const cues = {
  click:      [880, 0.13],
  collect:    [1175, 0.31],
  jump:       [330, 0.17, 660],
  fall:       [294, 0.23, 73],
  checkpoint: [587, 0.38],
  portal:     [147, 0.40, 587],
  start:      [440, 0.24],
};

async function load(ctx, file) {
  const response = await fetch(new URL('./audio/' + file, import.meta.url));
  if (!response.ok) throw new Error(file);
  return ctx.decodeAudioData(await response.arrayBuffer());
}

export class GameAudio {
  constructor() {
    this.enabled = true;
    this.active = false;
    this.nextUpdate = 0;
  }

  // Called from user gestures, including resume after an iOS interruption.
  unlock() {
    if (!this.enabled) return;
    try {
      if (!this.ctx) this.init();
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    } catch {
      // Browsers can disable Web Audio. Gameplay must still work.
      return;
    }
    this.mix();
  }

  init() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    const ctx = new Audio();
    this.master = ctx.createGain();
    this.music = ctx.createGain();
    this.music.gain.value = 0;
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'highshelf';
    this.tone.frequency.value = 550;
    this.bass = ctx.createBiquadFilter();
    this.bass.type = 'lowshelf';
    this.bass.frequency.value = 150;
    this.tone.connect(this.bass).connect(this.music).connect(this.master).connect(ctx.destination);
    this.ctx = ctx;
    // Each file can play independently if the other one fails to load.
    this.strike = load(ctx, 'crystal.wav').catch(() => null);
    load(ctx, 'isvalvet.mp3').then(buffer => {
      const loop = ctx.createBufferSource();
      loop.buffer = buffer;
      loop.loop = true;
      loop.connect(this.tone);
      loop.start();
    }).catch(() => {});
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (enabled && (this.ctx || this.active)) this.unlock();
    else this.mix();
  }

  setActive(active) {
    this.active = active;
    if (active) this.unlock();
    else this.mix();
  }

  mix() {
    if (!this.ctx) return;
    clearTimeout(this.idle);
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.enabled ? 1 : 0, now, 0.012);
    this.music.gain.setTargetAtTime(this.active ? 0.58 : 0, now, 0.11);
    if (!this.enabled || !this.active) {
      // Suspend the mixer when idle, allowing the reverb to decay.
      this.idle = setTimeout(() => this.ctx.suspend().catch(() => {}), this.enabled ? 1800 : 100);
    }
  }

  update(speedFraction, worldIndex = 0) {
    if (!this.ctx || !this.active || !this.enabled) return;
    const now = this.ctx.currentTime;
    if (now < this.nextUpdate) return;
    this.nextUpdate = now + 0.08;
    // Increasing speed brings out the upper harmonics and bass pulse.
    const speed = Math.min(1, Math.max(0, speedFraction || 0));
    const tint = [0, -3, 3, -1, 2][worldIndex] || 0;
    this.tone.gain.setTargetAtTime(tint + speed * 8, now, 0.2);
    this.bass.gain.setTargetAtTime(-tint - 3 + speed * 4, now, 0.26);
  }

  async cue(name) {
    if (!this.enabled || !this.strike || !cues[name]) return;
    const ctx = this.ctx;
    if (!this.active && ctx.state !== 'running') return;
    const requested = performance.now();
    const buffer = await this.strike;
    if (!buffer || !this.enabled || performance.now() - requested > 400) return;
    const [hz, volume, glide] = cues[name];
    const gain = ctx.createGain();
    const sample = ctx.createBufferSource();
    const now = ctx.currentTime;
    sample.buffer = buffer;
    sample.playbackRate.setValueAtTime(hz / 1072, now);
    if (glide) sample.playbackRate.exponentialRampToValueAtTime(glide / 1072, now + 0.55);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (glide ? 2.1 : 1.4));
    sample.connect(gain).connect(this.master);
    sample.start(now);
    sample.stop(now + 2.1);
  }
}
