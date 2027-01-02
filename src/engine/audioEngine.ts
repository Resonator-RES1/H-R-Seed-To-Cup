/**
 * Hearth & Roast — Procedural Web Audio SFX & Ambient Engine (Phase 5)
 *
 * Zero external audio assets. Synthesizes tactile Ligne Claire farm foley,
 * First/Second Crack roaster acoustics, golden Specialty chimes, coin jingles,
 * ceramic mug clinks, and a smooth pink-noise rain ambience loop.
 *
 * Safe to import in headless Node/test environments (gracefully no-ops without window/AudioContext).
 */

import { createSeededRng, hashSeed, RngFn } from './prng';

const audioRng: RngFn = createSeededRng(hashSeed('hearth-roast-audio-v1'));

export type RainAcousticMode = 'exterior' | 'interior_muffled' | 'glasshouse_patter';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainLp: BiquadFilterNode | null = null;
  private rainHp: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;

  private volume = 0.7;
  private muted = false;
  private rainActive = false;
  private rainMode: RainAcousticMode = 'exterior';
  private unlockBound = false;
  private visibilityBound = false;
  private suspendedByVisibility = false;
  private lastStepAt = 0;
  private unlockCallbacks: Array<(ctx: AudioContext, master: GainNode) => void> = [];

  constructor() {
    this.bindGestureUnlock();
    this.bindVisibilityHygiene();
  }

  /** Guardrail #1: Suspend shared AudioContext whenever page/tab/WebView is hidden. */
  private bindVisibilityHygiene(): void {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  private handleVisibilityChange = (): void => {
    if (!this.ctx) return;
    if (document.hidden) {
      if (this.ctx.state === 'running') {
        this.suspendedByVisibility = true;
        this.ctx.suspend().catch(() => {});
      }
    } else if (this.suspendedByVisibility) {
      this.suspendedByVisibility = false;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
  };

  private bindGestureUnlock(): void {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const onGesture = () => {
      this.unlock();
      if (this.ctx && this.ctx.state === 'running') {
        window.removeEventListener('pointerdown', onGesture);
        window.removeEventListener('keydown', onGesture);
      }
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
  }

  public onUnlock(cb: (ctx: AudioContext, master: GainNode) => void): () => void {
    this.unlockCallbacks.push(cb);
    if (this.ctx && this.masterGain) {
      cb(this.ctx, this.masterGain);
    }
    return () => {
      const idx = this.unlockCallbacks.indexOf(cb);
      if (idx >= 0) this.unlockCallbacks.splice(idx, 1);
    };
  }

  public getSharedContext(): AudioContext | null {
    return this.ctx;
  }

  public getMasterGain(): GainNode | null {
    return this.masterGain;
  }

  public getSharedPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
    return this.getPinkNoiseBuffer(ctx);
  }

  public getSharedWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
    return this.getWhiteNoiseBuffer(ctx);
  }

  public isAudioActive(): boolean {
    return Boolean(
      this.ctx &&
        this.masterGain &&
        !this.muted &&
        this.volume > 0.001 &&
        (typeof document === 'undefined' || !document.hidden)
    );
  }

  public unlock(): void {
    if (typeof document !== 'undefined' && document.hidden) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {
        // Ignore autoplay rejections until next user gesture
      });
    }
    if (this.masterGain) {
      for (let i = 0; i < this.unlockCallbacks.length; i++) {
        this.unlockCallbacks[i](ctx, this.masterGain);
      }
    }
    if (this.rainActive) {
      this.syncRainGain();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume;
        this.masterGain.connect(this.ctx.destination);
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getOutput(): AudioNode | null {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted || this.volume <= 0.001) return null;
    return this.masterGain;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.7));
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.03
      );
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.03
      );
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private getWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.6);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = audioRng() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private getPinkNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.pinkNoiseBuffer && this.pinkNoiseBuffer.sampleRate === ctx.sampleRate) {
      return this.pinkNoiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 3.0);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = audioRng() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    this.pinkNoiseBuffer = buffer;
    return buffer;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    peakGain: number,
    delay = 0
  ): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);
    }

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peakGain, t0 + Math.min(0.015, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(gain);
    gain.connect(out);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  private playNoiseBurst(
    duration: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    q: number,
    peakGain: number,
    delay = 0,
    pink = false
  ): void {
    const out = this.getOutput();
    if (!out || !this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;

    const src = ctx.createBufferSource();
    src.buffer = pink ? this.getPinkNoiseBuffer(ctx) : this.getWhiteNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, freqStart), t0);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + duration);
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peakGain, t0 + Math.min(0.018, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(t0);
    src.stop(t0 + duration + 0.03);
  }

  // ── Farming SFX ──────────────────────────────────────────────────────────

  /** Earth Hoe — soft resonant earthy thud + dirt crumble */
  public playTill(): void {
    this.playTone(135, 58, 0.13, 'triangle', 0.28);
    this.playNoiseBurst(0.11, 'bandpass', 540, 260, 1.4, 0.18, 0.01, true);
  }

  /** Pickaxe Untill — gentle earth-pat & turf settle sound */
  public playUntillPat(): void {
    this.playTone(115, 72, 0.11, 'sine', 0.22);
    this.playNoiseBurst(0.13, 'bandpass', 420, 210, 1.2, 0.14, 0.015, true);
  }

  /** Pickaxe — crisp metallic stone clink */
  public playPickaxe(): void {
    this.playTone(1240, 820, 0.09, 'triangle', 0.2);
    this.playTone(2380, 1940, 0.075, 'sine', 0.14, 0.006);
    this.playNoiseBurst(0.07, 'bandpass', 2400, 1100, 2.2, 0.14);
  }

  /** Watering Can — filtered water spray + gentle droplets */
  public playWater(refill = false): void {
    if (refill) {
      this.playNoiseBurst(0.28, 'bandpass', 720, 1450, 1.8, 0.16, 0, true);
      this.playTone(420, 680, 0.1, 'sine', 0.14, 0.04);
      this.playTone(540, 860, 0.11, 'sine', 0.14, 0.14);
      return;
    }
    this.playNoiseBurst(0.22, 'bandpass', 1800, 760, 1.5, 0.17, 0, true);
    this.playTone(620, 410, 0.07, 'sine', 0.09, 0.05);
  }

  /** Shears — quick crisp double leafy snip */
  public playShears(): void {
    this.playNoiseBurst(0.055, 'highpass', 2200, 3400, 1.1, 0.16, 0);
    this.playTone(980, 1340, 0.045, 'triangle', 0.1, 0.015);
    this.playNoiseBurst(0.055, 'highpass', 2600, 3900, 1.2, 0.13, 0.06);
  }

  /** Harvest — bright hollow wooden pop */
  public playHarvest(): void {
    this.playTone(360, 660, 0.085, 'sine', 0.22, 0);
    this.playTone(540, 880, 0.11, 'triangle', 0.16, 0.055);
  }

  /** Rake Cherries — soft wooden brush across parchment beans */
  public playRake(): void {
    this.playNoiseBurst(0.18, 'bandpass', 1200, 680, 1.6, 0.16, 0, true);
    this.playNoiseBurst(0.16, 'bandpass', 820, 1380, 1.5, 0.13, 0.13, true);
    this.playTone(260, 210, 0.09, 'triangle', 0.08, 0.03);
  }

  /** Seed planting */
  public playPlant(): void {
    this.playTone(290, 470, 0.08, 'sine', 0.16);
    this.playNoiseBurst(0.06, 'bandpass', 800, 520, 1.4, 0.1, 0.02, true);
  }

  /** Gentle footstep */
  public playStep(): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastStepAt < 230) return;
    this.lastStepAt = now;
    this.playTone(105 + audioRng() * 20, 68, 0.05, 'triangle', 0.055);
  }

  /** Craft item */
  public playCraft(): void {
    this.playTone(392, 392, 0.09, 'triangle', 0.18, 0);
    this.playTone(523.25, 523.25, 0.11, 'triangle', 0.18, 0.08);
    this.playTone(659.25, 659.25, 0.18, 'sine', 0.2, 0.16);
  }

  /** Place world prop */
  public playPlace(): void {
    this.playTone(185, 118, 0.11, 'triangle', 0.24, 0);
    this.playTone(320, 380, 0.08, 'sine', 0.12, 0.05);
  }

  /** Sleep lullaby chord */
  public playSleep(): void {
    this.playTone(392, 392, 0.34, 'sine', 0.15, 0);
    this.playTone(329.63, 329.63, 0.38, 'sine', 0.14, 0.16);
    this.playTone(261.63, 261.63, 0.5, 'sine', 0.16, 0.34);
  }

  /** Soft wooden bump on blocked action */
  public playError(): void {
    this.playTone(180, 125, 0.11, 'triangle', 0.14);
  }

  /** UI click */
  public playUiClick(): void {
    this.playTone(580, 700, 0.04, 'sine', 0.09);
  }

  // ── Roasting & Economy SFX ───────────────────────────────────────────────

  /** Rhythmic acoustic First Crack / Second Crack bean pops */
  public playRoastCrackle(phase: 'first' | 'second'): void {
    const pitchJitter = 0.86 + audioRng() * 0.28;
    if (phase === 'first') {
      // Crisp, dry hollow popcorn crack
      this.playNoiseBurst(0.032, 'bandpass', 1850 * pitchJitter, 1100, 3.0, 0.22);
      this.playTone(980 * pitchJitter, 420, 0.035, 'triangle', 0.14);
    } else {
      // Finer, rapid snapping second crack
      this.playNoiseBurst(0.022, 'bandpass', 3600 * pitchJitter, 2400, 3.6, 0.18);
      this.playNoiseBurst(0.02, 'highpass', 3100 * pitchJitter, 4200, 2.0, 0.14, 0.028);
    }
  }

  /** Warm golden resonant chime on ★ Specialty drop or delivery */
  public playSpecialtyChime(): void {
    const notes = [587.33, 739.99, 880.0, 1174.66]; // D5, F#5, A5, D6
    notes.forEach((freq, i) => {
      this.playTone(freq, freq * 1.004, 0.36, 'sine', 0.17, i * 0.065);
      this.playTone(freq * 2, freq * 2, 0.2, 'triangle', 0.06, i * 0.065 + 0.01);
    });
  }

  /** Crisp coin delivery jingle */
  public playCoinChime(): void {
    this.playTone(987.77, 987.77, 0.11, 'sine', 0.19, 0);
    this.playTone(1318.51, 1318.51, 0.22, 'sine', 0.21, 0.085);
    this.playTone(1975.53, 1975.53, 0.14, 'triangle', 0.09, 0.095);
  }

  /** Ceramic mug clink & cozy brew chord */
  public playBrew(): void {
    // Ceramic spoon/mug clink
    this.playTone(1860, 1790, 0.08, 'sine', 0.15, 0);
    this.playTone(2740, 2610, 0.07, 'triangle', 0.09, 0.012);
    // Warm rising comfort chord
    this.playTone(392, 493.88, 0.16, 'sine', 0.14, 0.1);
    this.playTone(587.33, 659.25, 0.22, 'sine', 0.14, 0.2);
  }

  // ── Ambient Rain Loop ────────────────────────────────────────────────────

  public setRainAmbient(active: boolean, mode: RainAcousticMode = 'exterior'): void {
    this.rainActive = active;
    this.rainMode = mode;
    if (!this.ctx) {
      // Do not force-create AudioContext before user gesture; will sync on unlock()
      return;
    }
    this.syncRainGain();
  }

  private syncRainGain(): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;

    if (this.rainActive) {
      if (!this.rainSource || !this.rainGain || !this.rainLp || !this.rainHp) {
        const src = ctx.createBufferSource();
        src.buffer = this.getPinkNoiseBuffer(ctx);
        src.loop = true;

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 1150;
        lp.Q.value = 0.7;

        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 260;

        const gain = ctx.createGain();
        gain.gain.value = 0.0001;

        src.connect(hp);
        hp.connect(lp);
        lp.connect(gain);
        gain.connect(this.masterGain);
        src.start();

        this.rainSource = src;
        this.rainGain = gain;
        this.rainLp = lp;
        this.rainHp = hp;
      }

      if (this.rainMode === 'interior_muffled') {
        // Cozy muffled indoor rain hush
        this.rainHp.frequency.setTargetAtTime(110, ctx.currentTime, 0.25);
        this.rainLp.frequency.setTargetAtTime(420, ctx.currentTime, 0.25);
        this.rainLp.Q.setTargetAtTime(0.6, ctx.currentTime, 0.25);
        this.rainGain.gain.setTargetAtTime(0.055, ctx.currentTime, 0.35);
      } else if (this.rainMode === 'glasshouse_patter') {
        // Resonant soft rain-on-glass conservatory patter
        this.rainHp.frequency.setTargetAtTime(980, ctx.currentTime, 0.25);
        this.rainLp.frequency.setTargetAtTime(2450, ctx.currentTime, 0.25);
        this.rainLp.Q.setTargetAtTime(1.4, ctx.currentTime, 0.25);
        this.rainGain.gain.setTargetAtTime(0.085, ctx.currentTime, 0.35);
      } else {
        // Open highland rainfall
        this.rainHp.frequency.setTargetAtTime(260, ctx.currentTime, 0.25);
        this.rainLp.frequency.setTargetAtTime(1150, ctx.currentTime, 0.25);
        this.rainLp.Q.setTargetAtTime(0.7, ctx.currentTime, 0.25);
        this.rainGain.gain.setTargetAtTime(0.11, ctx.currentTime, 0.45);
      }
    } else if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.35);
    }
  }

  public dispose(): void {
    if (typeof document !== 'undefined' && this.visibilityBound) {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
      this.visibilityBound = false;
    }
    if (this.rainSource) {
      try {
        this.rainSource.stop();
        this.rainSource.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      this.rainSource = null;
    }
    this.rainGain = null;
    this.rainLp = null;
    this.rainHp = null;
  }
}

export const audioEngine = new AudioEngine();
