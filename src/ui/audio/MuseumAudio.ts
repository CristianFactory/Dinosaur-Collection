import type { RarityId } from '@/src/core';

export class MuseumAudio {
  private ctx: AudioContext | null = null;
  private soundEnabled = true;
  private musicEnabled = false;
  private musicOscillators: OscillatorNode[] = [];
  private musicGain: GainNode | null = null;
  private activeOpeningNodes: { stop: () => void; disconnect: () => void }[] = [];

  public configure(options: {
    soundEnabled: boolean;
    musicEnabled: boolean;
  }): void {
    this.soundEnabled = options.soundEnabled;
    if (!this.soundEnabled) {
      this.stopOpeningAudio();
    }
    if (this.musicEnabled !== options.musicEnabled) {
      this.musicEnabled = options.musicEnabled;
      if (this.musicEnabled) {
        this.startAmbientMusic();
      } else {
        this.stopAmbientMusic();
      }
    }
  }

  public isSoundEnabled(): boolean {
    return this.soundEnabled;
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') {
      return null;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) {
      return null;
    }
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    gainPeak: number,
    delaySec = 0,
    type: OscillatorType = 'sine',
    trackAsOpening = false,
  ): void {
    if (!this.soundEnabled) {
      return;
    }
    const ctx = this.getAudioContext();
    if (!ctx) {
      return;
    }
    try {
      const start = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + durationSec + 0.03);

      if (trackAsOpening) {
        const entry = {
          stop: () => osc.stop(),
          disconnect: () => {
            osc.disconnect();
            gain.disconnect();
          },
        };
        this.activeOpeningNodes.push(entry);
        osc.onended = () => {
          this.activeOpeningNodes = this.activeOpeningNodes.filter((n) => n !== entry);
        };
      }
    } catch {
      // Ignore audio errors in restricted environments
    }
  }

  public stopOpeningAudio(): void {
    for (const node of this.activeOpeningNodes) {
      try {
        node.stop();
        node.disconnect();
      } catch {
        // Ignore already stopped nodes
      }
    }
    this.activeOpeningNodes = [];
  }

  public playUiTap(): void {
    this.playTone(392, 0.08, 0.03, 0, 'triangle');
  }

  public playRewardChime(): void {
    this.playTone(523.25, 0.16, 0.04, 0, 'sine');
    this.playTone(659.25, 0.24, 0.04, 0.08, 'sine');
  }

  /**
   * Phase 1: Deep museum chamber pulse when opening begins.
   */
  public playOpeningStart(): void {
    if (!this.soundEnabled) {
      return;
    }
    this.stopOpeningAudio();
    this.playTone(110, 0.85, 0.04, 0, 'sine', true);
    this.playTone(220, 0.55, 0.024, 0.12, 'triangle', true);
    this.playTone(329.63, 0.4, 0.018, 0.24, 'sine', true);
  }

  /**
   * Phase 2: Rarity-specific rising energy swell & crystalline shimmer.
   */
  public playEnergyBuildup(rarity: RarityId, durationMs: number): void {
    if (!this.soundEnabled) {
      return;
    }
    const ctx = this.getAudioContext();
    if (!ctx) {
      return;
    }

    const durationSec = Math.max(0.45, durationMs / 1000);
    const baseFreqByRarity: Record<RarityId, number> = {
      common: 185,
      uncommon: 207.65,
      rare: 233.08,
      epic: 261.63,
      legendary: 293.66,
      mythic: 146.83,
    };
    const peakFreqByRarity: Record<RarityId, number> = {
      common: 311.13,
      uncommon: 392.0,
      rare: 466.16,
      epic: 587.33,
      legendary: 698.46,
      mythic: 880.0,
    };

    try {
      const start = ctx.currentTime;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = rarity === 'mythic' || rarity === 'legendary' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(baseFreqByRarity[rarity], start);
      osc.frequency.exponentialRampToValueAtTime(
        peakFreqByRarity[rarity],
        start + durationSec * 0.94,
      );

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(280, start);
      filter.frequency.exponentialRampToValueAtTime(
        rarity === 'mythic' ? 2400 : rarity === 'legendary' ? 2000 : 1400,
        start + durationSec * 0.92,
      );

      const peakGain =
        rarity === 'mythic'
          ? 0.055
          : rarity === 'legendary'
            ? 0.048
            : rarity === 'epic'
              ? 0.042
              : 0.032;

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peakGain, start + durationSec * 0.78);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + durationSec + 0.04);

      const entry = {
        stop: () => osc.stop(),
        disconnect: () => {
          osc.disconnect();
          filter.disconnect();
          gain.disconnect();
        },
      };
      this.activeOpeningNodes.push(entry);
      osc.onended = () => {
        this.activeOpeningNodes = this.activeOpeningNodes.filter((n) => n !== entry);
      };

      // Additional harmonic pulses for higher rarities
      if (rarity === 'rare' || rarity === 'epic' || rarity === 'legendary' || rarity === 'mythic') {
        const steps = rarity === 'mythic' ? 4 : rarity === 'legendary' ? 3 : 2;
        for (let i = 0; i < steps; i += 1) {
          const delay = (durationSec * (i + 1)) / (steps + 1);
          const chimeFreq = peakFreqByRarity[rarity] * (1 + i * 0.22);
          this.playTone(chimeFreq, 0.22, 0.022, delay, 'sine', true);
        }
      }
    } catch {
      // Ignore audio errors
    }
  }

  /**
   * Phase 3 -> 4: Distinct rarity reveal chord + New vs Duplicate signature.
   */
  public playDiscoveryReveal(isNew: boolean, rarity: RarityId): void {
    if (!this.soundEnabled) {
      return;
    }

    switch (rarity) {
      case 'common':
        this.playTone(329.63, 0.24, 0.038, 0, 'triangle', true);
        this.playTone(392.0, 0.34, 0.036, 0.09, 'sine', true);
        break;
      case 'uncommon':
        this.playTone(349.23, 0.26, 0.042, 0, 'triangle', true);
        this.playTone(440.0, 0.32, 0.042, 0.08, 'sine', true);
        this.playTone(523.25, 0.42, 0.04, 0.16, 'sine', true);
        break;
      case 'rare':
        this.playTone(392.0, 0.28, 0.045, 0, 'triangle', true);
        this.playTone(493.88, 0.34, 0.045, 0.08, 'sine', true);
        this.playTone(587.33, 0.46, 0.046, 0.16, 'sine', true);
        break;
      case 'epic':
        this.playTone(293.66, 0.34, 0.045, 0, 'triangle', true);
        this.playTone(440.0, 0.4, 0.046, 0.08, 'sine', true);
        this.playTone(554.37, 0.46, 0.046, 0.16, 'sine', true);
        this.playTone(659.25, 0.56, 0.045, 0.24, 'sine', true);
        break;
      case 'legendary':
        this.playTone(293.66, 0.42, 0.052, 0, 'triangle', true);
        this.playTone(440.0, 0.46, 0.052, 0.09, 'sine', true);
        this.playTone(587.33, 0.56, 0.056, 0.18, 'sine', true);
        this.playTone(880.0, 0.72, 0.05, 0.28, 'sine', true);
        break;
      case 'mythic':
        // Distinct obsidian sub-bass impact + crimson/rose-gold celestial chord
        this.playTone(98.0, 0.65, 0.065, 0, 'triangle', true);
        this.playTone(293.66, 0.5, 0.055, 0.06, 'sawtooth', true);
        this.playTone(440.0, 0.6, 0.055, 0.15, 'sine', true);
        this.playTone(587.33, 0.72, 0.058, 0.24, 'sine', true);
        this.playTone(880.0, 0.85, 0.055, 0.34, 'sine', true);
        this.playTone(1174.66, 0.9, 0.042, 0.42, 'sine', true);
        break;
    }

    // New vs Duplicate secondary archival signature
    if (isNew) {
      this.playTone(1046.5, 0.32, 0.028, 0.46, 'sine', true);
    } else {
      this.playTone(261.63, 0.24, 0.025, 0.42, 'triangle', true);
    }
  }

  private playFilteredNoiseSweep(options: {
    durationSec: number;
    startFreq: number;
    endFreq: number;
    q: number;
    peakGain: number;
    filterType?: BiquadFilterType;
  }): void {
    if (!this.soundEnabled) {
      return;
    }
    const ctx = this.getAudioContext();
    if (!ctx) {
      return;
    }
    try {
      const sampleCount = Math.max(
        1,
        Math.floor(ctx.sampleRate * Math.min(options.durationSec, 3.5)),
      );
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = options.filterType ?? 'bandpass';
      filter.Q.setValueAtTime(options.q, ctx.currentTime);
      filter.frequency.setValueAtTime(options.startFreq, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(40, options.endFreq),
        ctx.currentTime + options.durationSec * 0.92,
      );

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(
        options.peakGain,
        ctx.currentTime + Math.min(0.18, options.durationSec * 0.22),
      );
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        ctx.currentTime + options.durationSec,
      );

      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();
      source.stop(ctx.currentTime + options.durationSec + 0.03);

      const entry = {
        stop: () => source.stop(),
        disconnect: () => {
          source.disconnect();
          filter.disconnect();
          gain.disconnect();
        },
      };
      this.activeOpeningNodes.push(entry);
      source.onended = () => {
        this.activeOpeningNodes = this.activeOpeningNodes.filter((n) => n !== entry);
      };
    } catch {
      // Ignore audio errors
    }
  }

  /**
   * Dinosaur Impact Scene 1 (Sky): quiet prehistoric wind & low horizon tension swell.
   */
  public playImpactSky(durationMs = 1850): void {
    if (!this.soundEnabled) {
      return;
    }
    this.stopOpeningAudio();
    const sec = Math.max(0.6, durationMs / 1000);
    this.playFilteredNoiseSweep({
      durationSec: sec,
      startFreq: 180,
      endFreq: 420,
      q: 1.6,
      peakGain: 0.032,
      filterType: 'bandpass',
    });
    this.playTone(73.42, sec * 0.95, 0.034, 0, 'sine', true);
    this.playTone(146.83, sec * 0.75, 0.018, 0.25, 'triangle', true);
  }

  /**
   * Dinosaur Impact Scene 2 (Meteor Entry): high-atmosphere ignition & distant roar.
   */
  public playImpactMeteorEntry(rarity: RarityId, durationMs = 2500): void {
    if (!this.soundEnabled) {
      return;
    }
    const sec = Math.max(0.8, durationMs / 1000);
    this.playFilteredNoiseSweep({
      durationSec: sec,
      startFreq: 340,
      endFreq: rarity === 'legendary' || rarity === 'mythic' ? 1650 : 1100,
      q: 1.2,
      peakGain: 0.045,
      filterType: 'bandpass',
    });
    this.playEnergyBuildup(rarity, durationMs);
  }

  /**
   * Dinosaur Impact Scene 3 (Descent): accelerating atmospheric dive & pressure rise.
   */
  public playImpactDescent(rarity: RarityId, durationMs = 1900): void {
    if (!this.soundEnabled) {
      return;
    }
    const sec = Math.max(0.6, durationMs / 1000);
    this.playFilteredNoiseSweep({
      durationSec: sec,
      startFreq: 980,
      endFreq: 260,
      q: 0.9,
      peakGain: rarity === 'legendary' || rarity === 'mythic' ? 0.068 : 0.05,
      filterType: 'lowpass',
    });
    this.playTone(196, sec * 0.85, 0.035, 0.08, 'sawtooth', true);
    this.playTone(293.66, sec * 0.7, 0.028, 0.35, 'triangle', true);
  }

  /**
   * Dinosaur Impact Scene 4 (Impact): seismic sub-bass slam, shockwave & golden resonance.
   */
  public playImpactStrike(rarity: RarityId): void {
    if (!this.soundEnabled) {
      return;
    }
    const ctx = this.getAudioContext();
    if (ctx) {
      try {
        const start = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(145, start);
        osc.frequency.exponentialRampToValueAtTime(34, start + 0.68);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.11, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.05);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 1.08);
        const entry = {
          stop: () => osc.stop(),
          disconnect: () => {
            osc.disconnect();
            gain.disconnect();
          },
        };
        this.activeOpeningNodes.push(entry);
        osc.onended = () => {
          this.activeOpeningNodes = this.activeOpeningNodes.filter((n) => n !== entry);
        };
      } catch {
        // Ignore audio errors
      }
    }

    this.playFilteredNoiseSweep({
      durationSec: 1.25,
      startFreq: 1850,
      endFreq: 110,
      q: 0.8,
      peakGain: rarity === 'legendary' || rarity === 'mythic' ? 0.09 : 0.065,
      filterType: 'lowpass',
    });
    this.playTone(220, 0.85, 0.036, 0.04, 'triangle', true);
    this.playTone(440, 0.95, 0.032, 0.14, 'sine', true);
  }

  /**
   * Dinosaur Impact Reveal Phase C (Materialize): subtle warm golden resonance as
   * the card forms from crater embers before final presentation fanfare.
   */
  public playImpactRevealAwaken(rarity: RarityId): void {
    if (!this.soundEnabled) {
      return;
    }
    this.playFilteredNoiseSweep({
      durationSec: 1.35,
      startFreq: 420,
      endFreq: rarity === 'legendary' || rarity === 'mythic' ? 1420 : 980,
      q: 2.2,
      peakGain: 0.022,
      filterType: 'bandpass',
    });
    this.playTone(220, 1.15, 0.026, 0, 'sine', true);
    this.playTone(329.63, 1.05, 0.02, 0.22, 'triangle', true);
    this.playTone(587.33, 0.9, 0.018, 0.48, 'sine', true);
  }

  /**
   * Mythic Apocalypse muted-video fallback cue 1: deep crimson eclipse drone.
   */
  public playMythicEclipseHum(durationMs = 1900): void {
    if (!this.soundEnabled) {
      return;
    }
    this.stopOpeningAudio();
    const sec = Math.max(0.7, durationMs / 1000);
    this.playFilteredNoiseSweep({
      durationSec: sec,
      startFreq: 130,
      endFreq: 310,
      q: 1.8,
      peakGain: 0.036,
      filterType: 'bandpass',
    });
    this.playTone(55.0, sec * 0.95, 0.044, 0, 'sine', true);
    this.playTone(110.0, sec * 0.85, 0.024, 0.18, 'triangle', true);
  }

  /**
   * Mythic Apocalypse muted-video fallback cue 2: crimson lightning sky fracture.
   */
  public playMythicSkyFracture(durationMs = 2600): void {
    if (!this.soundEnabled) {
      return;
    }
    const sec = Math.max(0.8, durationMs / 1000);
    this.playFilteredNoiseSweep({
      durationSec: sec,
      startFreq: 420,
      endFreq: 2150,
      q: 1.5,
      peakGain: 0.052,
      filterType: 'bandpass',
    });
    this.playTone(146.83, sec * 0.9, 0.042, 0.05, 'sawtooth', true);
    this.playTone(293.66, sec * 0.75, 0.03, 0.35, 'triangle', true);
    this.playTone(622.25, 0.45, 0.025, 0.65, 'sine', true);
  }

  /**
   * Mythic Apocalypse muted-video fallback cue 3: obsidian apocalpyse crater strike.
   */
  public playMythicApocalypseImpact(): void {
    if (!this.soundEnabled) {
      return;
    }
    const ctx = this.getAudioContext();
    if (ctx) {
      try {
        const start = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(125, start);
        osc.frequency.exponentialRampToValueAtTime(28, start + 0.85);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.125, start + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 1.28);
        const entry = {
          stop: () => osc.stop(),
          disconnect: () => {
            osc.disconnect();
            gain.disconnect();
          },
        };
        this.activeOpeningNodes.push(entry);
        osc.onended = () => {
          this.activeOpeningNodes = this.activeOpeningNodes.filter((n) => n !== entry);
        };
      } catch {
        // Ignore audio errors
      }
    }
    this.playFilteredNoiseSweep({
      durationSec: 1.45,
      startFreq: 2100,
      endFreq: 85,
      q: 0.75,
      peakGain: 0.095,
      filterType: 'lowpass',
    });
    this.playTone(110.0, 1.1, 0.042, 0.05, 'sawtooth', true);
    this.playTone(220.0, 1.0, 0.036, 0.14, 'triangle', true);
  }

  /**
   * Mythic Apocalypse Three.js handoff cue: deep obsidian resonance & rose-gold shimmer
   * as the 2:3 silhouette traces and materializes from the crater.
   */
  public playMythicMaterializeResonance(): void {
    if (!this.soundEnabled) {
      return;
    }
    this.playFilteredNoiseSweep({
      durationSec: 1.85,
      startFreq: 320,
      endFreq: 1750,
      q: 2.4,
      peakGain: 0.026,
      filterType: 'bandpass',
    });
    this.playTone(73.42, 1.75, 0.038, 0, 'sine', true);
    this.playTone(196.0, 1.45, 0.028, 0.14, 'triangle', true);
    this.playTone(392.0, 1.25, 0.022, 0.36, 'sine', true);
    this.playTone(783.99, 1.05, 0.018, 0.62, 'sine', true);
  }

  /**
   * Mythic Apocalypse climax cue: rose-gold cosmic energy pulse + majestic reveal fanfare.
   */
  public playMythicApocalypseFanfare(isNew: boolean): void {
    if (!this.soundEnabled) {
      return;
    }
    this.playTone(82.41, 0.95, 0.068, 0, 'triangle', true);
    this.playTone(246.94, 0.65, 0.052, 0.05, 'sawtooth', true);
    this.playTone(392.0, 0.72, 0.054, 0.14, 'sine', true);
    this.playTone(587.33, 0.85, 0.058, 0.24, 'sine', true);
    this.playTone(987.77, 0.95, 0.05, 0.34, 'sine', true);
    this.playTone(1318.51, 1.05, 0.038, 0.44, 'sine', true);
    if (isNew) {
      this.playTone(1567.98, 0.42, 0.03, 0.52, 'sine', true);
    } else {
      this.playTone(293.66, 0.3, 0.026, 0.48, 'triangle', true);
    }
  }

  public playQuizResult(isCorrect: boolean): void {
    if (isCorrect) {
      this.playTone(440, 0.14, 0.04, 0, 'sine');
      this.playTone(554.37, 0.22, 0.04, 0.08, 'sine');
    } else {
      this.playTone(246.94, 0.18, 0.035, 0, 'triangle');
      this.playTone(220, 0.24, 0.035, 0.1, 'triangle');
    }
  }

  public startAmbientMusic(): void {
    if (!this.musicEnabled || this.musicOscillators.length > 0) {
      return;
    }
    const ctx = this.getAudioContext();
    if (!ctx) {
      return;
    }
    try {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.012, ctx.currentTime + 1.2);
      gain.connect(ctx.destination);

      const freqs = [146.83, 220.0]; // Soft museum D3 + A3 fifth drone
      const oscs = freqs.map((f) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, ctx.currentTime);
        osc.connect(gain);
        osc.start();
        return osc;
      });

      this.musicGain = gain;
      this.musicOscillators = oscs;
    } catch {
      this.musicOscillators = [];
      this.musicGain = null;
    }
  }

  public stopAmbientMusic(): void {
    for (const osc of this.musicOscillators) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore already stopped oscillators
      }
    }
    if (this.musicGain) {
      try {
        this.musicGain.disconnect();
      } catch {
        // Ignore disconnect error
      }
    }
    this.musicOscillators = [];
    this.musicGain = null;
  }

  public dispose(): void {
    this.stopOpeningAudio();
    this.stopAmbientMusic();
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}
