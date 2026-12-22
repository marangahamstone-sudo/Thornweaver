export type MusicIntensity = 'title' | 'exploration' | 'combat' | 'boss';
export type BiomeId = 'mossy_grotto' | 'whispering_foundry' | 'weeping_aqueducts' | 'pale_citadel';

export interface MusicStateParams {
  intensity: MusicIntensity;
  paused: boolean;
  bossPhase2?: boolean;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private duckGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private ambienceBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbReturn: GainNode | null = null;

  // Biome & State
  private currentBiome: BiomeId = 'mossy_grotto';
  private targetBiome: BiomeId = 'mossy_grotto';
  private biomeCrossfadeGain: GainNode | null = null;
  private isBenchResting = false;
  private masterVolume = 0.85;
  private musicVolume = 0.42;
  private choirVolume = 0.45;
  private sfxVolume = 0.92;

  // Dynamic music & ambient nodes
  private musicSchedulerId: number | null = null;
  private nextNoteTime = 0;
  private stepIdx = 0;
  private musicIntensity: MusicIntensity = 'title';
  private combatMix = 0;
  private bossPhase2 = false;
  private paused = false;

  // Continuous ambient nodes
  private ambientNoiseSource: AudioBufferSourceNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientGain: GainNode | null = null;

  // Continuous lantern hum nodes
  private lanternHumGain: GainNode | null = null;
  private lanternTarget = 0;

  // Reusable noise buffer & cooldowns
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private initialized = false;
  private listenersAttached = false;
  private lastBrambleRustleAt = 0;

  constructor() {
    this.attachUnlockListeners();
  }

  private attachUnlockListeners(): void {
    if (typeof window === 'undefined' || this.listenersAttached) return;
    this.listenersAttached = true;

    const unlockHandler = () => {
      this.unlock();
    };

    window.addEventListener('keydown', unlockHandler, { capture: true, passive: true });
    window.addEventListener('pointerdown', unlockHandler, { capture: true, passive: true });
    window.addEventListener('mousedown', unlockHandler, { capture: true, passive: true });
    window.addEventListener('touchstart', unlockHandler, { capture: true, passive: true });
  }

  public unlock(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.buildAudioGraph(this.ctx);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.startMusicScheduler();
      return this.ctx;
    } catch {
      return null;
    }
  }

  private buildAudioGraph(ctx: AudioContext): void {
    if (this.initialized) return;
    this.initialized = true;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.muted ? 0 : this.masterVolume, ctx.currentTime);
    this.masterGain.connect(ctx.destination);

    this.duckGain = ctx.createGain();
    this.duckGain.gain.setValueAtTime(1.0, ctx.currentTime);
    this.duckGain.connect(this.masterGain);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.setValueAtTime(
      this.paused ? this.musicVolume * this.choirVolume * 0.35 : this.musicVolume * this.choirVolume,
      ctx.currentTime
    );
    this.musicBus.connect(this.duckGain);

    this.biomeCrossfadeGain = ctx.createGain();
    this.biomeCrossfadeGain.gain.setValueAtTime(1.0, ctx.currentTime);
    this.biomeCrossfadeGain.connect(this.musicBus);

    this.ambienceBus = ctx.createGain();
    this.ambienceBus.gain.setValueAtTime(0.32 * this.choirVolume, ctx.currentTime);
    this.ambienceBus.connect(this.duckGain);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.setValueAtTime(this.sfxVolume, ctx.currentTime);
    this.sfxBus.connect(this.masterGain);

    // Pre-generate 2.0s white noise buffer
    const sampleRate = ctx.sampleRate || 44100;
    const noiseLen = Math.floor(sampleRate * 2.0);
    const nBuf = ctx.createBuffer(1, noiseLen, sampleRate);
    const nData = nBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      nData[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = nBuf;

    // Generate 2.4s stereo cavern impulse response
    const irLen = Math.floor(sampleRate * 2.4);
    const irBuf = ctx.createBuffer(2, irLen, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const chData = irBuf.getChannelData(ch);
      for (let i = 0; i < irLen; i++) {
        const t = i / irLen;
        const decay = Math.pow(1 - t, 2.75);
        const earlyTap =
          i === Math.floor(sampleRate * 0.032) || i === Math.floor(sampleRate * 0.068) ? 0.45 : 0;
        chData[i] = ((Math.random() * 2 - 1) * decay * 0.45 + earlyTap) * (ch === 0 ? 1 : 0.96);
      }
    }
    this.reverbNode = ctx.createConvolver();
    this.reverbNode.buffer = irBuf;

    this.reverbReturn = ctx.createGain();
    this.reverbReturn.gain.setValueAtTime(0.38, ctx.currentTime);
    this.reverbNode.connect(this.reverbReturn);
    this.reverbReturn.connect(this.duckGain);

    // Continuous Biome Ambience Generator (Pink/Brown noise filter loop)
    this.ambientNoiseSource = this.createNoiseSource(ctx);
    if (this.ambientNoiseSource) {
      this.ambientFilter = ctx.createBiquadFilter();
      this.ambientFilter.type = 'bandpass';
      this.ambientFilter.frequency.setValueAtTime(320, ctx.currentTime);
      this.ambientFilter.Q.setValueAtTime(1.2, ctx.currentTime);

      this.ambientGain = ctx.createGain();
      this.ambientGain.gain.setValueAtTime(0.22, ctx.currentTime);

      this.ambientNoiseSource.connect(this.ambientFilter).connect(this.ambientGain).connect(this.ambienceBus);
      this.ambientNoiseSource.start(ctx.currentTime);
    }

    // Continuous lantern hum
    this.lanternHumGain = ctx.createGain();
    this.lanternHumGain.gain.setValueAtTime(0, ctx.currentTime);

    const humFilter = ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.setValueAtTime(270, ctx.currentTime);

    const humOsc1 = ctx.createOscillator();
    humOsc1.type = 'triangle';
    humOsc1.frequency.setValueAtTime(110, ctx.currentTime);

    const humOsc2 = ctx.createOscillator();
    humOsc2.type = 'sine';
    humOsc2.frequency.setValueAtTime(164.81, ctx.currentTime);

    const humOsc2Gain = ctx.createGain();
    humOsc2Gain.gain.setValueAtTime(0.35, ctx.currentTime);

    humOsc1.connect(humFilter);
    humOsc2.connect(humOsc2Gain).connect(humFilter);
    humFilter.connect(this.lanternHumGain).connect(this.ambienceBus);
    humOsc1.start(ctx.currentTime);
    humOsc2.start(ctx.currentTime);
  }

  public setBiome(biome: BiomeId): void {
    if (this.currentBiome === biome) return;
    this.targetBiome = biome;
    const ctx = this.ctx;
    if (ctx && this.biomeCrossfadeGain && this.ambientFilter) {
      const now = ctx.currentTime;
      // Smooth 1.5s exponential gain crossfade ramp
      this.biomeCrossfadeGain.gain.cancelScheduledValues(now);
      this.biomeCrossfadeGain.gain.setValueAtTime(this.biomeCrossfadeGain.gain.value, now);
      this.biomeCrossfadeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);

      window.setTimeout(() => {
        this.currentBiome = this.targetBiome;
        if (!this.ctx || !this.biomeCrossfadeGain) return;
        const cNow = this.ctx.currentTime;
        this.biomeCrossfadeGain.gain.cancelScheduledValues(cNow);
        this.biomeCrossfadeGain.gain.setValueAtTime(0.001, cNow);
        this.biomeCrossfadeGain.gain.exponentialRampToValueAtTime(1.0, cNow + 0.75);

        // Update ambient filter frequency for new biome
        if (this.ambientFilter) {
          const fHz =
            biome === 'mossy_grotto'
              ? 380
              : biome === 'whispering_foundry'
                ? 180
                : biome === 'weeping_aqueducts'
                  ? 850
                  : 1400;
          this.ambientFilter.frequency.setTargetAtTime(fHz, cNow, 0.5);
        }
      }, 750);
    } else {
      this.currentBiome = biome;
    }
  }

  public setBenchResting(resting: boolean): void {
    this.isBenchResting = resting;
    if (this.ctx && this.ambienceBus) {
      const now = this.ctx.currentTime;
      const base = resting ? 0.12 : 0.32;
      this.ambienceBus.gain.setTargetAtTime(base * this.choirVolume, now, 0.4);
    }
  }

  public setMasterVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, now, 0.04);
    }
  }

  public setChoirVolume(vol: number): void {
    this.choirVolume = Math.max(0, Math.min(1, vol));
    this.applyChoirBusGains(0.05);
  }

  public setMusicVolume(vol: number): void {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    this.applyChoirBusGains(0.05);
  }

  public setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.sfxBus) {
      const now = this.ctx.currentTime;
      this.sfxBus.gain.setTargetAtTime(this.sfxVolume, now, 0.05);
    }
  }

  private applyChoirBusGains(timeConstant: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.musicBus) {
      const intensityMult = this.paused
        ? 0.35
        : this.musicIntensity === 'title'
          ? 0.7
          : this.musicIntensity === 'boss'
            ? 1.2
            : 1.0;
      const targetMusic = this.musicVolume * this.choirVolume * intensityMult * 1.45;
      this.musicBus.gain.setTargetAtTime(targetMusic, now, timeConstant);
    }
    if (this.ambienceBus) {
      const baseAmb = this.isBenchResting ? 0.12 : 0.32;
      this.ambienceBus.gain.setTargetAtTime(baseAmb * this.choirVolume * 1.6, now, timeConstant);
    }
  }

  private ensureReady(): AudioContext | null {
    const ctx = this.unlock();
    if (!ctx || !this.sfxBus) return null;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.masterVolume, now, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isUnlocked(): boolean {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  public getBusState(): {
    initialized: boolean;
    muted: boolean;
    intensity: MusicIntensity;
    biome: BiomeId;
    contextState: AudioContextState | 'uninitialized';
  } {
    return {
      initialized: this.initialized,
      muted: this.muted,
      intensity: this.musicIntensity,
      biome: this.currentBiome,
      contextState: this.ctx ? this.ctx.state : 'uninitialized',
    };
  }

  public setMusicState(params: MusicStateParams): void {
    this.musicIntensity = params.intensity;
    this.paused = params.paused;
    this.bossPhase2 = Boolean(params.bossPhase2);

    this.applyChoirBusGains(0.35);
  }

  public updateLanternHum(proximity: number): void {
    const clamped = Math.max(0, Math.min(1, proximity));
    this.lanternTarget = clamped;
    if (this.ctx && this.lanternHumGain) {
      const now = this.ctx.currentTime;
      const gainVal = this.paused ? 0 : clamped * 0.055;
      this.lanternHumGain.gain.setTargetAtTime(gainVal, now, 0.18);
    }
  }

  private randPitch(base: number, variance = 0.08): number {
    return base * (1 + (Math.random() * 2 - 1) * variance);
  }

  private duckAudio(depth = 0.22, recoverySeconds = 0.42): void {
    if (!this.ctx || !this.duckGain) return;
    const now = this.ctx.currentTime;
    this.duckGain.gain.cancelScheduledValues(now);
    this.duckGain.gain.setValueAtTime(this.duckGain.gain.value, now);
    this.duckGain.gain.linearRampToValueAtTime(depth, now + 0.025);
    this.duckGain.gain.exponentialRampToValueAtTime(1.0, now + recoverySeconds);
  }

  private createNoiseSource(ctx: AudioContext): AudioBufferSourceNode | null {
    if (!this.noiseBuffer) return null;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    return src;
  }

  // ==================== PROCEDURAL BIOME MUSIC & SCHEDULER ====================
  private startMusicScheduler(): void {
    if (typeof window === 'undefined' || !this.ctx || this.musicSchedulerId !== null) return;
    this.nextNoteTime = this.ctx.currentTime + 0.06;

    this.musicSchedulerId = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.paused) {
        if (this.ctx) this.nextNoteTime = this.ctx.currentTime + 0.08;
        return;
      }
      if (typeof document !== 'undefined' && document.hidden) {
        this.nextNoteTime = this.ctx.currentTime + 0.08;
        return;
      }
      const targetCombat =
        this.musicIntensity === 'boss'
          ? 1.0
          : this.musicIntensity === 'combat'
            ? 0.58
            : 0.0;
      this.combatMix += (targetCombat - this.combatMix) * 0.18;

      const stepDur = this.musicIntensity === 'boss' && this.bossPhase2 ? 0.32 : 0.4;
      while (this.nextNoteTime < this.ctx.currentTime + 0.36) {
        this.scheduleMusicStep(this.nextNoteTime, this.stepIdx, stepDur);
        this.nextNoteTime += stepDur;
        this.stepIdx = (this.stepIdx + 1) % 32;
      }
    }, 140);
  }

  private scheduleMusicStep(t: number, step: number, stepDur: number): void {
    if (!this.ctx || !this.biomeCrossfadeGain) return;
    const ctx = this.ctx;
    const biome = this.currentBiome;
    const benchRest = this.isBenchResting;

    // Biome-specific scale and chord progressions
    let chordFreqs: number[] = [];
    let leadType: OscillatorType = 'triangle';

    if (biome === 'mossy_grotto') {
      // D Dorian (nostalgic plucked harp & flute)
      const grottoChords = [
        [146.83, 220.0, 261.63, 329.63], // Dm9
        [164.81, 246.94, 293.66, 369.99], // Em7
        [130.81, 196.0, 246.94, 329.63], // Cmaj7
        [146.83, 220.0, 261.63, 392.0], // Dsus
      ];
      chordFreqs = grottoChords[Math.floor(step / 8) % grottoChords.length];
      leadType = 'sine';
    } else if (biome === 'whispering_foundry') {
      // C Phrygian (low resonant metallic bass & anvil FM chimes)
      const foundryChords = [
        [130.81, 138.59, 164.81, 207.65], // Csus2/Cmin
        [116.54, 123.47, 155.56, 185.0], // Bb min
        [98.0, 103.83, 130.81, 155.56], // G dim
        [130.81, 138.59, 174.61, 207.65], // C minor
      ];
      chordFreqs = foundryChords[Math.floor(step / 8) % foundryChords.length];
      leadType = 'sawtooth';
    } else if (biome === 'weeping_aqueducts') {
      // A Minor (melancholic city of tears strings & piano arpeggios)
      const aqueductChords = [
        [220.0, 261.63, 329.63, 392.0], // Am7
        [174.61, 220.0, 261.63, 349.23], // Fmaj7
        [130.81, 164.81, 196.0, 246.94], // Cmaj7
        [164.81, 207.65, 246.94, 311.13], // E7
      ];
      chordFreqs = aqueductChords[Math.floor(step / 8) % aqueductChords.length];
      leadType = 'triangle';
    } else {
      // E Minor / Lydian (ethereal choral pads & crystalline bell harmonics)
      const citadelChords = [
        [164.81, 196.0, 246.94, 329.63], // Em9
        [185.0, 220.0, 277.18, 369.99], // F#m
        [146.83, 185.0, 220.0, 293.66], // Dmaj7
        [164.81, 246.94, 329.63, 493.88], // E lydian
      ];
      chordFreqs = citadelChords[Math.floor(step / 8) % citadelChords.length];
      leadType = 'sine';
    }

    const beatInBar = step % 8;

    // 1. Warm atmospheric pad on bar start (or soothing music-box variation when resting on bench)
    if (beatInBar === 0) {
      const padFreqs = benchRest ? [chordFreqs[0] * 2, chordFreqs[2] * 2] : [chordFreqs[0], chordFreqs[1], chordFreqs[3]];
      padFreqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const filt = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = benchRest ? 'sine' : leadType;
        osc.frequency.setValueAtTime(freq, t);
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(benchRest ? 600 : 420 + this.combatMix * 300, t);

        const level = benchRest ? 0.035 : this.musicIntensity === 'title' ? 0.055 : 0.075;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(level / (idx * 0.35 + 1), t + 0.65);
        g.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 8.2);

        osc.connect(filt).connect(g);
        g.connect(this.biomeCrossfadeGain!);
        if (this.reverbNode) g.connect(this.reverbNode);
        osc.start(t);
        osc.stop(t + stepDur * 8.4);
      });
    }

    // 2. Plucked arpeggio / melodic voice
    const playArp = benchRest ? beatInBar % 2 === 0 : (beatInBar === 0 || beatInBar === 3 || beatInBar === 5 || beatInBar === 7 || this.combatMix > 0.25);
    if (playArp) {
      const arpIdx = (beatInBar * 2) % chordFreqs.length;
      const noteFreq = chordFreqs[arpIdx] * (benchRest ? 2 : 1);
      const osc = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = benchRest ? 'sine' : leadType;
      osc.frequency.setValueAtTime(noteFreq, t);

      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(1600 + this.combatMix * 800, t);
      filt.frequency.exponentialRampToValueAtTime(450, t + stepDur * 1.5);

      const amp = (benchRest ? 0.03 : 0.06) * (0.8 + this.combatMix * 0.5);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(amp, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + stepDur * 1.8);

      osc.connect(filt).connect(g);
      g.connect(this.biomeCrossfadeGain!);
      if (this.reverbNode) g.connect(this.reverbNode);
      osc.start(t);
      osc.stop(t + stepDur * 2.0);
    }
  }

  // ==================== ALL EXISTING SFX METHODS PRESERVED ====================
  public playSlash(pogo = false): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;

    const noise = this.createNoiseSource(ctx);
    if (noise) {
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(pogo ? 1400 : 950, now);
      hp.frequency.exponentialRampToValueAtTime(pogo ? 3200 : 2100, now + 0.11);

      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.14, now + 0.015);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      noise.connect(hp).connect(ng).connect(this.sfxBus);
      noise.start(now);
      noise.stop(now + 0.13);
    }

    const blade = ctx.createOscillator();
    const bg = ctx.createGain();
    blade.type = pogo ? 'triangle' : 'sine';
    const f0 = this.randPitch(pogo ? 740 : 540);
    blade.frequency.setValueAtTime(f0, now);
    blade.frequency.exponentialRampToValueAtTime(f0 * 0.38, now + 0.11);
    bg.gain.setValueAtTime(0.12, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    blade.connect(bg).connect(this.sfxBus);
    blade.start(now);
    blade.stop(now + 0.13);

    if (pogo) {
      const harm = ctx.createOscillator();
      const hg = ctx.createGain();
      harm.type = 'sine';
      harm.frequency.setValueAtTime(this.randPitch(880, 0.04), now);
      harm.frequency.exponentialRampToValueAtTime(1480, now + 0.1);
      hg.gain.setValueAtTime(0.07, now);
      hg.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      harm.connect(hg).connect(this.sfxBus);
      harm.start(now);
      harm.stop(now + 0.12);
    }
  }

  public playPogoClang(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const partials = [
      { start: 640, end: 1120, amp: 0.11, type: 'triangle' as OscillatorType },
      { start: 960, end: 1680, amp: 0.08, type: 'sine' as OscillatorType },
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(this.randPitch(p.start, 0.03), now);
      osc.frequency.exponentialRampToValueAtTime(p.end, now + 0.14);
      g.gain.setValueAtTime(p.amp, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g).connect(this.sfxBus);
      if (this.reverbNode) g.connect(this.reverbNode);
      osc.start(now);
      osc.stop(now + 0.19);
    }
  }

  public playHit(heavy = false): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(this.randPitch(heavy ? 175 : 265), now);
    osc.frequency.exponentialRampToValueAtTime(52, now + (heavy ? 0.16 : 0.095));
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(heavy ? 950 : 1400, now);
    g.gain.setValueAtTime(heavy ? 0.22 : 0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.18 : 0.1));
    osc.connect(lp).connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playBellChime(pitchMult = 1, strength = 1): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const ampScale = Math.max(0.45, Math.min(1.45, strength));
    const fundamental = this.randPitch(587.33 * pitchMult, 0.025);
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const env = ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(fundamental, now);
    mod.type = 'sine';
    mod.frequency.setValueAtTime(fundamental * 2.414, now);
    modGain.gain.setValueAtTime(fundamental * 1.15 * ampScale, now);
    modGain.gain.exponentialRampToValueAtTime(fundamental * 0.05, now + 0.45);
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.16 * ampScale, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.001, now + 1.15);

    mod.connect(modGain).connect(carrier.frequency);
    carrier.connect(env).connect(this.sfxBus);
    if (this.reverbNode) env.connect(this.reverbNode);
    carrier.start(now);
    mod.start(now);
    carrier.stop(now + 1.2);
    mod.stop(now + 1.2);
  }

  public playJump(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.randPitch(215), now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playFootstep(surface: 'stone' | 'moss' = 'stone'): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const noise = this.createNoiseSource(ctx);
    if (noise) {
      const filt = ctx.createBiquadFilter();
      filt.type = surface === 'moss' ? 'lowpass' : 'bandpass';
      filt.frequency.setValueAtTime(this.randPitch(surface === 'moss' ? 720 : 520, 0.16), now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(surface === 'moss' ? 0.045 : 0.06, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      noise.connect(filt).connect(ng).connect(this.sfxBus);
      noise.start(now);
      noise.stop(now + 0.065);
    }
  }

  public playLand(surface: 'stone' | 'moss' = 'stone'): void {
    this.playFootstep(surface);
  }

  public playBrambleRustle(speedRatio = 1): void {
    const nowMs = performance.now();
    if (nowMs - this.lastBrambleRustleAt < 140) return;
    this.lastBrambleRustleAt = nowMs;
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const noise = this.createNoiseSource(ctx);
    if (!noise) return;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1900, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.032 * Math.max(0.35, speedRatio), now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    noise.connect(hp).connect(ng).connect(this.sfxBus);
    noise.start(now);
    noise.stop(now + 0.07);
  }

  public playDash(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(150, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.15);
    sg.gain.setValueAtTime(0.18, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    sub.connect(sg).connect(this.sfxBus);
    sub.start(now);
    sub.stop(now + 0.17);
  }

  public playHarpoon(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const noise = this.createNoiseSource(ctx);
    if (noise) {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600, now);
      bp.frequency.exponentialRampToValueAtTime(4100, now + 0.09);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.12, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      noise.connect(bp).connect(ng).connect(this.sfxBus);
      noise.start(now);
      noise.stop(now + 0.12);
    }
  }

  public playWakeResonance(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    [587.33, 880, 1174.66].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.08 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      osc.connect(g).connect(this.sfxBus!);
      if (this.reverbNode) g.connect(this.reverbNode);
      osc.start(now);
      osc.stop(now + 0.96);
    });
  }

  public playBindStart(duration = 0.65): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    [293.66, 440, 587.33].forEach((f) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.05, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(g).connect(this.sfxBus!);
      if (this.reverbNode) g.connect(this.reverbNode);
      osc.start(now);
      osc.stop(now + duration + 0.05);
    });
  }

  public playBindHeal(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    [587.33, 739.99, 880].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.05;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.095, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      osc.connect(g).connect(this.sfxBus!);
      if (this.reverbNode) g.connect(this.reverbNode);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  public playHurt(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    this.duckAudio(0.18, 0.48);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.25);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playTelegraph(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.linearRampToValueAtTime(540, now + 0.18);
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playVictory(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    [392, 493.88, 587.33, 783.99].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.11;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(g).connect(this.sfxBus!);
      if (this.reverbNode) g.connect(this.reverbNode);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  public playShardPickup(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1046.5, now);
    osc.frequency.exponentialRampToValueAtTime(1400, now + 0.08);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playSpellLance(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(150, now + 0.24);
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  public playDiveStart(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.2);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  public playDiveSlam(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.34);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(g).connect(this.sfxBus);
    if (this.reverbNode) g.connect(this.reverbNode);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playStagger(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    [220, 330, 523.25].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.14 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.connect(g).connect(this.sfxBus!);
      osc.start(now);
      osc.stop(now + 0.56);
    });
  }

  public playBenchChord(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    [293.66, 349.23, 440.0, 523.25].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.14;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.9);
      osc.connect(g).connect(this.sfxBus!);
      if (this.reverbNode) g.connect(this.reverbNode);
      osc.start(t);
      osc.stop(t + 1.95);
    });
  }

  public playWardenRoar(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.7);
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.78);
  }

  public playStalactiteCrack(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(390, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playStalactiteShatter(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    [220, 310, 470].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.02);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.18 + i * 0.02);
      g.gain.setValueAtTime(0.1, now + i * 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2 + i * 0.02);
      osc.connect(g).connect(this.sfxBus!);
      osc.start(now + i * 0.02);
      osc.stop(now + 0.21 + i * 0.02);
    });
  }

  public playHornetCue(cue: 'entrance' | 'lunge' | 'dive' | 'storm' | 'throw' | 'recall'): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(330, now + 0.3);
    g.gain.setValueAtTime(0.1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playPinThrow(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1650, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.08);
    g.gain.setValueAtTime(0.085, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playStingShardDeploy(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playStingShardDetonate(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.18);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playFleaBrew(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    [392, 523.25, 659.25].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g).connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  public playCrestEquip(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    [329.63, 493.88, 659.25].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.04;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.085, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g).connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playWallCrack(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.12);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playWallShatter(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.25);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.27);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playLeverGate(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(130, now);
    osc.frequency.linearRampToValueAtTime(290, now + 0.35);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  public playShieldClank(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    [540, 890].forEach((f) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.095, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g).connect(this.sfxBus!);
      osc.start(now);
      osc.stop(now + 0.17);
    });
  }

  public playParry(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    // Crisp high-harmonic metallic blade ring
    const freqs = [1320, 2180, 3140];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.94, now + 0.34);
      const peak = idx === 0 ? 0.14 : idx === 1 ? 0.1 : 0.06;
      g.gain.setValueAtTime(peak, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.32 + idx * 0.05);
      osc.connect(g).connect(this.sfxBus!);
      osc.start(now);
      osc.stop(now + 0.38 + idx * 0.05);
    });
    // Sharp white-steel transient click
    const click = ctx.createOscillator();
    const cg = ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(2800, now);
    click.frequency.exponentialRampToValueAtTime(620, now + 0.045);
    cg.gain.setValueAtTime(0.11, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    click.connect(cg).connect(this.sfxBus!);
    click.start(now);
    click.stop(now + 0.055);
  }

  public playGloomScreech(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1250, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.24);
    g.gain.setValueAtTime(0.095, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  public playRosaryClink(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480, now);
    g.gain.setValueAtTime(0.085, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g).connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playShardCollect(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.08;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
      osc.connect(g).connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.54);
    });
  }

  public playIntermissionBench(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.sfxBus || this.muted) return;
    const now = ctx.currentTime;
    [392, 493.88, 587.33].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.09;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
      osc.connect(g).connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.85);
    });
  }
}

export const soundEngine = new SoundEngine();
export const soundSynth = soundEngine;
