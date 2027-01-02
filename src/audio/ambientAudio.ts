/**
 * Hearth & Roast — Procedural Spatial Ambient Audio & Surface Footsteps (Phase 7.5).
 *
 * Zero external audio assets. Shares `audioEngine`'s unlocked Web Audio `AudioContext`,
 * master gain bus, mute/volume controls, and `visibilitychange` background suspend hygiene:
 *  1. Distance-Scaled Stream & Waterfall Hum (band-pass pink noise scaled by nearest water tile)
 *  2. Weather & Location Beds (rain patter via shared engine, sparse sunny morning bird chirps,
 *     and warm Highland Village breeze bed)
 *  3. Surface-Aware Procedural Footsteps (Grass thud, Dirt scuff, Cobblestone tap, Hollow Wood clack)
 *
 * Zero per-frame heap allocations inside `update(...)`. Safe in headless Node/test environments.
 */

import { audioEngine } from '../engine/audioEngine';
import { TILE_SIZE } from '../engine/coords';
import { createSeededRng, hashSeed, RngFn } from '../engine/prng';
import {
  FootstepSurface,
  STREAM_AUDIO_MAX_TILES,
  computeStreamAttenuation,
} from '../engine/steppedClock';
import type { TileData, WeatherType, WorldMapId } from '../engine/worldConfig';

const spatialRng: RngFn = createSeededRng(hashSeed('hearth-roast-spatial-ambience-v1'));

interface WaterPoint {
  wx: number;
  wy: number;
}

export class SpatialAmbientAudio {
  private waterPoints: WaterPoint[] = [];

  // Shared looping procedural beds (attached to audioEngine's AudioContext & masterGain on unlock)
  private streamSource: AudioBufferSourceNode | null = null;
  private streamGain: GainNode | null = null;
  private breezeSource: AudioBufferSourceNode | null = null;
  private breezeGain: GainNode | null = null;
  private unsubUnlock: (() => void) | null = null;

  private targetStreamGain = 0.0001;
  private targetBreezeGain = 0.0001;
  private chirpCooldown = 4.2;
  private chimeCooldown = 14.0;
  private lastFootstepMs = 0;
  private active = false;
  private isInterior = false;

  constructor() {
    this.unsubUnlock = audioEngine.onUnlock((ctx, master) => {
      this.ensureBeds(ctx, master);
    });
  }

  /** Precomputes water/stream sample points once per map load for zero-allocation distance queries. */
  public configureForMap(
    tiles: readonly (readonly TileData[])[],
    options?: {
      isInterior?: boolean;
      waterRefillTiles?: ReadonlyArray<{ tx: number; ty: number }>;
    }
  ): void {
    this.waterPoints.length = 0;
    this.isInterior = Boolean(options?.isInterior);
    for (let ty = 0; ty < tiles.length; ty++) {
      const row = tiles[ty];
      for (let tx = 0; tx < row.length; tx++) {
        if (row[tx].terrain === 'water') {
          this.waterPoints.push({
            wx: (tx + 0.5) * TILE_SIZE,
            wy: (ty + 0.5) * TILE_SIZE,
          });
        }
      }
    }
    // Include indoor stream-fed wash basins (e.g. Wet Mill Barn) as gentle trickle sources
    if (this.isInterior && options?.waterRefillTiles) {
      for (const wt of options.waterRefillTiles) {
        this.waterPoints.push({
          wx: (wt.tx + 0.5) * TILE_SIZE,
          wy: (wt.ty + 0.5) * TILE_SIZE,
        });
      }
    }
    this.active = true;
  }

  private ensureBeds(ctx: AudioContext, master: GainNode): void {
    if (!this.streamSource || !this.streamGain) {
      const src = ctx.createBufferSource();
      src.buffer = audioEngine.getSharedPinkNoiseBuffer(ctx);
      src.loop = true;

      // Soft highland stream band-pass (~120Hz–800Hz centered around ~420Hz)
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 430;
      bp.Q.value = 0.72;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 880;
      lp.Q.value = 0.5;

      const gain = ctx.createGain();
      gain.gain.value = 0.0001;

      src.connect(bp);
      bp.connect(lp);
      lp.connect(gain);
      gain.connect(master);
      src.start();

      this.streamSource = src;
      this.streamGain = gain;
    }

    if (!this.breezeSource || !this.breezeGain) {
      const src = ctx.createBufferSource();
      src.buffer = audioEngine.getSharedPinkNoiseBuffer(ctx);
      src.loop = true;

      // Gentle airy village / meadow breeze
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 640;
      bp.Q.value = 1.1;

      const gain = ctx.createGain();
      gain.gain.value = 0.0001;

      src.connect(bp);
      bp.connect(gain);
      gain.connect(master);
      src.start();

      this.breezeSource = src;
      this.breezeGain = gain;
    }
  }

  /**
   * Updates continuous spatial stream attenuation, location breeze bed, and sparse morning chirps.
   * Zero per-frame heap allocations.
   */
  public update(
    dt: number,
    playerX: number,
    playerY: number,
    weather: WeatherType,
    timeMinutes: number,
    mapId: WorldMapId,
    isPlaying: boolean
  ): void {
    if (!this.active) return;

    // 1. Nearest water tile distance (squared search avoids per-tile sqrt)
    let minDistSq = Infinity;
    for (let i = 0; i < this.waterPoints.length; i++) {
      const wp = this.waterPoints[i];
      const dx = wp.wx - playerX;
      const dy = wp.wy - playerY;
      const d2 = dx * dx + dy * dy;
      if (d2 < minDistSq) minDistSq = d2;
    }
    const distTiles = Number.isFinite(minDistSq) ? Math.sqrt(minDistSq) / TILE_SIZE : 999;
    const streamAtten = computeStreamAttenuation(distTiles, STREAM_AUDIO_MAX_TILES);
    const streamScale = this.isInterior ? 0.055 : 0.16;
    const playScale = isPlaying ? 1 : 0.45;
    this.targetStreamGain = Math.max(0.0001, streamAtten * streamScale * playScale);

    // 2. Warm highland breeze bed (silenced inside buildings, hushed during heavy rain)
    const breezeBase = this.isInterior
      ? 0
      : weather === 'rainy'
        ? 0.015
        : mapId === 'highland_town'
          ? 0.048
          : 0.024;
    this.targetBreezeGain = Math.max(0.0001, breezeBase * playScale);

    const ctx = audioEngine.getSharedContext();
    const master = audioEngine.getMasterGain();
    if (ctx && master && audioEngine.isAudioActive()) {
      this.ensureBeds(ctx, master);
      if (this.streamGain) {
        this.streamGain.gain.setTargetAtTime(this.targetStreamGain, ctx.currentTime, 0.18);
      }
      if (this.breezeGain) {
        this.breezeGain.gain.setTargetAtTime(this.targetBreezeGain, ctx.currentTime, 0.35);
      }

      // 3. Sparse procedural bird chirps on sunny mornings outdoors only
      if (
        !this.isInterior &&
        isPlaying &&
        weather === 'sunny' &&
        timeMinutes >= 6 * 60 &&
        timeMinutes < 12 * 60 + 30
      ) {
        this.chirpCooldown -= dt;
        if (this.chirpCooldown <= 0) {
          this.chirpCooldown = 5.5 + spatialRng() * 8.5;
          this.playSoftBirdChirp(ctx, master);
        }
      }

      // 4. Subtle distant highland village windchime resonance on non-rainy afternoons in town
      if (!this.isInterior && isPlaying && mapId === 'highland_town' && weather !== 'rainy') {
        this.chimeCooldown -= dt;
        if (this.chimeCooldown <= 0) {
          this.chimeCooldown = 14 + spatialRng() * 14;
          this.playVillageWindchime(ctx, master);
        }
      }
    }
  }

  /** Synthesizes a sparse, gentle two-note highland songbird chirp. */
  private playSoftBirdChirp(ctx: AudioContext, master: GainNode): void {
    const t0 = ctx.currentTime;
    const baseFreq = 2350 + spatialRng() * 950;
    const notes = spatialRng() > 0.45 ? 2 : 3;

    for (let i = 0; i < notes; i++) {
      const start = t0 + i * (0.095 + spatialRng() * 0.035);
      const dur = 0.055 + spatialRng() * 0.025;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const f0 = baseFreq * (i % 2 === 0 ? 1 : 1.14);
      const f1 = f0 * (spatialRng() > 0.5 ? 1.24 : 0.86);
      osc.frequency.setValueAtTime(f0, start);
      osc.frequency.exponentialRampToValueAtTime(f1, start + dur);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.034, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      osc.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + dur + 0.015);
    }
  }

  /** Very faint warm wooden/ceramic windchime breath for Highland Village ambience. */
  private playVillageWindchime(ctx: AudioContext, master: GainNode): void {
    const t0 = ctx.currentTime;
    const freqs = [1046.5, 1318.5, 1568.0]; // C6, E6, G6 pentatonic hint
    const f = freqs[Math.floor(spatialRng() * freqs.length)];
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.018, t0 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.72);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + 0.76);
  }

  /**
   * Surface-aware procedural footstep synth tuned to the ground tile under the Farmer's boots:
   *  - `grass`: low-pass soft meadow thud (80–150 Hz) + light brush
   *  - `dirt`: mid-frequency grainy dirt/soil scuff (200–500 Hz)
   *  - `cobble`: crisp high-transient Market Square cobblestone tap (600–1200 Hz)
   *  - `wood`: resonant hollow wooden bridge/deck clack (180–350 Hz)
   */
  public playSurfaceFootstep(surface: FootstepSurface): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastFootstepMs < 120) return;
    this.lastFootstepMs = now;

    if (!audioEngine.isAudioActive()) return;
    const ctx = audioEngine.getSharedContext();
    const master = audioEngine.getMasterGain();
    if (!ctx || !master) return;

    const t0 = ctx.currentTime;
    const jitter = 0.9 + spatialRng() * 0.2;

    if (surface === 'grass') {
      // Soft low-pass meadow thud + subtle blade rustle
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(122 * jitter, t0);
      osc.frequency.exponentialRampToValueAtTime(68, t0 + 0.055);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.048, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + 0.07);

      const nSrc = ctx.createBufferSource();
      nSrc.buffer = audioEngine.getSharedPinkNoiseBuffer(ctx);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 380 * jitter;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t0);
      ng.gain.linearRampToValueAtTime(0.028, t0 + 0.01);
      ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.065);
      nSrc.connect(lp);
      lp.connect(ng);
      ng.connect(master);
      nSrc.start(t0, spatialRng() * 1.5, 0.075);
      return;
    }

    if (surface === 'dirt') {
      // Grainy mid-frequency soil/path scuff
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = audioEngine.getSharedPinkNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420 * jitter, t0);
      bp.frequency.exponentialRampToValueAtTime(220, t0 + 0.068);
      bp.Q.value = 1.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t0);
      ng.gain.linearRampToValueAtTime(0.056, t0 + 0.01);
      ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.072);
      nSrc.connect(bp);
      bp.connect(ng);
      ng.connect(master);
      nSrc.start(t0, spatialRng() * 1.5, 0.085);

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145 * jitter, t0);
      osc.frequency.exponentialRampToValueAtTime(84, t0 + 0.045);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.036, t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.05);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + 0.055);
      return;
    }

    if (surface === 'cobble') {
      // Crisp high-transient Market Square cobblestone tap
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(940 * jitter, t0);
      osc.frequency.exponentialRampToValueAtTime(480, t0 + 0.036);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.042, t0 + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.04);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + 0.048);

      const nSrc = ctx.createBufferSource();
      nSrc.buffer = audioEngine.getSharedWhiteNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1120 * jitter;
      bp.Q.value = 2.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t0);
      ng.gain.linearRampToValueAtTime(0.045, t0 + 0.003);
      ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.032);
      nSrc.connect(bp);
      bp.connect(ng);
      ng.connect(master);
      nSrc.start(t0, spatialRng() * 0.3, 0.04);
      return;
    }

    // Hollow wooden bridge / overlook deck clack (180–350 Hz resonant body)
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(295 * jitter, t0);
    osc.frequency.exponentialRampToValueAtTime(175, t0 + 0.068);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.068, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.075);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + 0.082);

    const knock = ctx.createOscillator();
    const kg = ctx.createGain();
    knock.type = 'sine';
    knock.frequency.setValueAtTime(520 * jitter, t0);
    knock.frequency.exponentialRampToValueAtTime(340, t0 + 0.042);
    kg.gain.setValueAtTime(0.0001, t0);
    kg.gain.linearRampToValueAtTime(0.032, t0 + 0.004);
    kg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.048);
    knock.connect(kg);
    kg.connect(master);
    knock.start(t0);
    knock.stop(t0 + 0.055);
  }

  public silence(): void {
    const ctx = audioEngine.getSharedContext();
    if (!ctx) return;
    if (this.streamGain) {
      this.streamGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12);
    }
    if (this.breezeGain) {
      this.breezeGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12);
    }
  }

  public dispose(): void {
    this.active = false;
    this.unsubUnlock?.();
    this.unsubUnlock = null;
    if (this.streamSource) {
      try {
        this.streamSource.stop();
        this.streamSource.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      this.streamSource = null;
    }
    if (this.breezeSource) {
      try {
        this.breezeSource.stop();
        this.breezeSource.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      this.breezeSource = null;
    }
    this.streamGain = null;
    this.breezeGain = null;
  }
}

export const spatialAmbientAudio = new SpatialAmbientAudio();
