// ============================================================================
// NULLWALL — Pure Web Audio API 4-Stem Adaptive Synthwave & Procedural SFX Engine
// Zero external audio files; safe autoplay unlock; anti-clipping master limiter
// ============================================================================

import type { AudioEvent, ElementType, GameSnapshot } from '../types/contracts.ts';

export interface SynthAudioState {
  unlocked: boolean;
  playing: boolean;
  muted: boolean;
  musicMuted: boolean;
  sfxMuted: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  combatSfxVolume: number;
  alertsVolume: number;
  uiSfxVolume: number;
  monoAudio: boolean;
  nightMode: boolean;
}

type VoiceTier = 'music' | 'tier1' | 'tier2' | 'tier3';

const VOICE_CAPS: Record<VoiceTier, number> = {
  music: 10,
  tier1: 4,
  tier2: 6,
  tier3: 12,
};

type AudioContextCtor = typeof AudioContext;

// D-minor Synthwave progression (4 bars x 16 steps = 64 steps at 124 BPM)
// Bars: Dm (D2), Bb (Bb1), F (F2), C (C2)
const BASS_ROOTS_HZ: readonly number[] = [73.42, 58.27, 87.31, 65.41];

// 16-step arpeggio intervals (semitones above bar root + 2 octaves)
const ARP_PATTERNS: readonly (readonly number[])[] = [
  [0, 3, 7, 12, 7, 3, 10, 7, 0, 3, 7, 12, 15, 12, 7, 3], // Dm
  [0, 4, 7, 12, 7, 4, 11, 7, 0, 4, 7, 12, 14, 12, 7, 4], // Bb
  [0, 4, 7, 12, 7, 4, 9, 7, 0, 4, 7, 12, 16, 12, 7, 4],  // F
  [0, 4, 7, 12, 7, 4, 10, 7, 0, 4, 7, 11, 12, 11, 7, 4], // C
];

// Overdrive lead melody (MIDI-like semitone offsets above D4 = 293.66 Hz; null = rest)
const LEAD_PATTERN: readonly (number | null)[] = [
  12, null, 15, null, 14, null, 12, 10, 12, null, null, 7, 10, null, 7, null,
  10, null, 14, null, 12, null, 10, 7, 10, null, null, 5, 7, null, 5, null,
  12, null, 17, null, 15, null, 14, 12, 15, null, null, 12, 14, null, 12, null,
  16, null, 19, null, 17, null, 15, 14, 12, null, 14, null, 15, null, 19, null,
];

const D4_HZ = 293.66;

export class SynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicDuckGain: GainNode | null = null;
  private sfxCombatBus: GainNode | null = null;
  private sfxCombatEq: BiquadFilterNode | null = null;
  private alertsBus: GainNode | null = null;
  private uiSfxBus: GainNode | null = null;
  private nightHpf: BiquadFilterNode | null = null;
  private nightHighShelf: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  // 4 Adaptive Music Stems + Low-Pass Ducking Filter
  private musicFilter: BiquadFilterNode | null = null;
  private bassStem: GainNode | null = null;
  private arpStem: GainNode | null = null;
  private percStem: GainNode | null = null;
  private leadStem: GainNode | null = null;

  // Reusable white-noise buffer for snares/hats/impacts
  private noiseBuffer: AudioBuffer | null = null;

  // Scheduler state
  private readonly bpm = 124;
  private readonly stepSec = 60 / 124 / 4; // 16th note
  private schedulerTimer: ReturnType<typeof setInterval> | null = null;
  private nextStepTime = 0;
  private currentStep = 0;

  // Adaptive mix state
  private enemyDensity = 0;
  private overdriveActive = false;
  private duckReleaseTimer: ReturnType<typeof setTimeout> | null = null;

  // 32-Voice hardware oscillator budget counter (10 music + 4 tier1 + 6 tier2 + 12 tier3 = 32)
  private readonly tierVoices: Record<VoiceTier, number> = {
    music: 0,
    tier1: 0,
    tier2: 0,
    tier3: 0,
  };

  // User settings (5 independent buses + Mono + Night Mode)
  private playing = false;
  private muted = false;
  private musicMuted = false;
  private sfxMuted = false;
  private masterVolume = 0.72;
  private musicVolume = 0.58;
  private combatSfxVolume = 0.82;
  private alertsVolume = 0.88;
  private uiSfxVolume = 0.78;
  private monoAudio = false;
  private nightMode = false;

  // Per-event throttle timestamps (ms) to keep dense swarms crisp
  private readonly lastSfxTimeMs = new Map<string, number>();

  // Auto-unlock listener cleanup
  private unlockCleanup: (() => void) | null = null;

  constructor(autoAttachUnlock = true) {
    if (autoAttachUnlock) {
      this.attachAutoUnlock();
    }
  }

  /**
   * Attaches safe one-time gesture listeners so browser autoplay policies
   * unlock Web Audio cleanly on the first tap, click, or key press.
   */
  public attachAutoUnlock(): void {
    if (typeof window === 'undefined' || this.unlockCleanup) return;

    const onGesture = (): void => {
      this.unlock();
      if (this.unlockCleanup) {
        this.unlockCleanup();
        this.unlockCleanup = null;
      }
    };

    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });

    this.unlockCleanup = () => {
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
    };
  }

  /**
   * Lazily initializes or resumes the AudioContext. Safe to call repeatedly.
   */
  public unlock(): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Ignore browser autoplay rejections prior to user gesture
      });
    }
    this.syncBusGains();
    return ctx.state === 'running';
  }

  public startMusic(): void {
    this.playing = true;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    this.syncBusGains();
    if (this.schedulerTimer === null) {
      this.nextStepTime = ctx.currentTime + 0.05;
      this.schedulerTimer = setInterval(() => this.schedulerTick(), 25);
    }
  }

  public stopMusic(): void {
    this.playing = false;
    if (this.schedulerTimer !== null) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  public setMasterVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    this.syncBusGains();
  }

  public setMusicVolume(vol: number): void {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    this.syncBusGains();
  }

  public setSfxVolume(vol: number): void {
    const v = Math.max(0, Math.min(1, vol));
    this.combatSfxVolume = v;
    this.alertsVolume = v;
    this.uiSfxVolume = v;
    this.syncBusGains();
  }

  public setCombatSfxVolume(vol: number): void {
    this.combatSfxVolume = Math.max(0, Math.min(1, vol));
    this.syncBusGains();
  }

  public setAlertsVolume(vol: number): void {
    this.alertsVolume = Math.max(0, Math.min(1, vol));
    this.syncBusGains();
  }

  public setUiSfxVolume(vol: number): void {
    this.uiSfxVolume = Math.max(0, Math.min(1, vol));
    this.syncBusGains();
  }

  public setMonoAudio(enabled: boolean): void {
    this.monoAudio = enabled;
    if (this.masterGain) {
      this.masterGain.channelCountMode = enabled ? 'explicit' : 'max';
      this.masterGain.channelCount = enabled ? 1 : 2;
    }
    this.syncBusGains();
  }

  public setNightMode(enabled: boolean): void {
    this.nightMode = enabled;
    this.syncNightModeDsp();
  }

  public getActiveVoiceCount(): number {
    return (
      this.tierVoices.music +
      this.tierVoices.tier1 +
      this.tierVoices.tier2 +
      this.tierVoices.tier3
    );
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncBusGains();
  }

  public setMusicMuted(muted: boolean): void {
    this.musicMuted = muted;
    this.syncBusGains();
  }

  public setSfxMuted(muted: boolean): void {
    this.sfxMuted = muted;
    this.syncBusGains();
  }

  public getState(): SynthAudioState {
    return {
      unlocked: this.ctx !== null && this.ctx.state === 'running',
      playing: this.playing,
      muted: this.muted,
      musicMuted: this.musicMuted,
      sfxMuted: this.sfxMuted,
      masterVolume: this.masterVolume,
      musicVolume: this.musicVolume,
      sfxVolume: this.combatSfxVolume,
      combatSfxVolume: this.combatSfxVolume,
      alertsVolume: this.alertsVolume,
      uiSfxVolume: this.uiSfxVolume,
      monoAudio: this.monoAudio,
      nightMode: this.nightMode,
    };
  }

  private paused = false;
  private ducked = false;

  public setPaused(paused: boolean): void {
    this.paused = paused;
    this.updateMusicFilter(paused || this.ducked);
  }

  /**
   * Smoothly adapts the 4 Synthwave stems, ducks the music low-pass filter
   * to 650 Hz during pause/shop (opening to 18,000 Hz in active combat),
   * and triggers drained combat SFX once.
   */
  public updateFromSnapshot(
    snapshot: GameSnapshot,
    events?: readonly AudioEvent[],
    paused?: boolean
  ): void {
    if (paused !== undefined) {
      this.paused = paused;
    }
    this.ducked = snapshot.phase === 'shop' || snapshot.phase === 'victory' || snapshot.phase === 'defeat';
    this.updateMusicFilter(this.paused || this.ducked);

    this.enemyDensity = Math.max(0, Math.min(1, snapshot.enemyDensityRatio));
    this.overdriveActive = snapshot.overdriveActiveSec > 0;
    this.updateStemMix();

    // Dynamic 3.6 kHz Peaking EQ on sfxCombatBus driven by vfxLod (-6 dB * lod)
    const ctx = this.ctx;
    if (ctx && this.sfxCombatEq) {
      const lod = Math.max(0, Math.min(1, snapshot.vfxLod ?? 0));
      this.sfxCombatEq.gain.setTargetAtTime(-6 * lod, ctx.currentTime, 0.12);
    }

    if (this.paused) return;

    const queue = events !== undefined ? events : snapshot.audioQueue;
    if (queue.length > 0) {
      this.processQueue(queue);
    }
  }

  private updateMusicFilter(shouldDuck: boolean): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicFilter) return;
    // Shop / Pause LPF: 800 Hz (Q = 0.707) + -4 dB attenuation
    const targetHz = shouldDuck ? 800 : 18000;
    this.musicFilter.frequency.setTargetAtTime(targetHz, ctx.currentTime, 0.14);
    this.musicFilter.Q.setTargetAtTime(0.707, ctx.currentTime, 0.05);
    this.syncBusGains();
  }

  private duckMusic(db: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicDuckGain) return;
    const linear = Math.pow(10, db / 20);
    this.musicDuckGain.gain.setTargetAtTime(linear, ctx.currentTime, 0.008);
    if (this.duckReleaseTimer !== null) {
      clearTimeout(this.duckReleaseTimer);
    }
    this.duckReleaseTimer = setTimeout(() => {
      if (this.ctx && this.musicDuckGain) {
        this.musicDuckGain.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.2);
      }
      this.duckReleaseTimer = null;
    }, 180);
  }

  public processQueue(events: ReadonlyArray<AudioEvent>): void {
    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev) this.playEvent(ev);
    }
  }

  public playEvent(ev: AudioEvent): void {
    if (this.muted || this.sfxMuted) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const throttleKey = ev.kind === 'fire' ? `fire:${ev.element ?? 'kinetic'}` : ev.kind;
    const minGapMs =
      ev.kind === 'fire' ? 42 : ev.kind === 'hit' ? 48 : ev.kind === 'crit' ? 65 : 20;
    const prevMs = this.lastSfxTimeMs.get(throttleKey) ?? 0;
    if (nowMs - prevMs < minGapMs) return;
    this.lastSfxTimeMs.set(throttleKey, nowMs);

    const intensity = Math.max(0.25, Math.min(1.5, ev.intensity ?? 1));
    const t = ctx.currentTime;
    const combatBus = this.sfxCombatBus;
    const alertsBus = this.alertsBus;
    const uiBus = this.uiSfxBus;

    switch (ev.kind) {
      case 'fire':
        if (combatBus) this.sfxFire(ctx, combatBus, t, ev.element ?? 'kinetic', intensity);
        break;
      case 'hit':
        if (combatBus) this.sfxHit(ctx, combatBus, t, intensity);
        break;
      case 'crit':
        this.duckMusic(-4);
        if (combatBus) this.sfxCrit(ctx, combatBus, t, intensity);
        break;
      case 'combo':
        this.duckMusic(-4);
        if (alertsBus) this.sfxCombo(ctx, alertsBus, t, intensity);
        break;
      case 'overdrive':
        this.duckMusic(-6);
        if (alertsBus) this.sfxOverdrive(ctx, alertsBus, t);
        break;
      case 'wall_hit':
        this.duckMusic(-6);
        if (alertsBus) this.sfxWallHit(ctx, alertsBus, t, intensity);
        break;
      case 'wave_clear':
        if (alertsBus) this.sfxWaveClear(ctx, alertsBus, t);
        break;
      case 'boss_warn':
        this.duckMusic(-6);
        if (alertsBus) this.sfxBossWarn(ctx, alertsBus, t);
        break;
      case 'shop_buy':
        if (uiBus) this.sfxShopBuy(ctx, uiBus, t);
        break;
    }
  }

  public dispose(): void {
    this.stopMusic();
    if (this.duckReleaseTimer !== null) {
      clearTimeout(this.duckReleaseTimer);
      this.duckReleaseTimer = null;
    }
    if (this.unlockCleanup) {
      this.unlockCleanup();
      this.unlockCleanup = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.masterGain = null;
    this.musicBus = null;
    this.musicDuckGain = null;
    this.musicFilter = null;
    this.sfxCombatBus = null;
    this.sfxCombatEq = null;
    this.alertsBus = null;
    this.uiSfxBus = null;
    this.nightHpf = null;
    this.nightHighShelf = null;
    this.compressor = null;
    this.bassStem = null;
    this.arpStem = null;
    this.percStem = null;
    this.leadStem = null;
    this.noiseBuffer = null;
    this.tierVoices.music = 0;
    this.tierVoices.tier1 = 0;
    this.tierVoices.tier2 = 0;
    this.tierVoices.tier3 = 0;
  }

  // --------------------------------------------------------------------------
  // Audio Graph Setup
  // --------------------------------------------------------------------------

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;

    const w = globalThis as unknown as {
      AudioContext?: AudioContextCtor;
      webkitAudioContext?: AudioContextCtor;
    };
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) return null;

    const ctx = new Ctor();
    this.ctx = ctx;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = this.nightMode ? -24 : -12;
    compressor.knee.value = 18;
    compressor.ratio.value = this.nightMode ? 10 : 6;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.14;
    compressor.connect(ctx.destination);
    this.compressor = compressor;

    // Night Mode DSP chain (95 Hz HPF + 5.2 kHz -3.5 dB High-Shelf)
    const nightHighShelf = ctx.createBiquadFilter();
    nightHighShelf.type = 'highshelf';
    nightHighShelf.frequency.value = 5200;
    nightHighShelf.gain.value = this.nightMode ? -3.5 : 0;
    nightHighShelf.connect(compressor);
    this.nightHighShelf = nightHighShelf;

    const nightHpf = ctx.createBiquadFilter();
    nightHpf.type = 'highpass';
    nightHpf.frequency.value = this.nightMode ? 95 : 18;
    nightHpf.Q.value = 0.707;
    nightHpf.connect(nightHighShelf);
    this.nightHpf = nightHpf;

    const masterGain = ctx.createGain();
    masterGain.channelCountMode = this.monoAudio ? 'explicit' : 'max';
    masterGain.channelCount = this.monoAudio ? 1 : 2;
    masterGain.gain.value = this.muted ? 0 : this.masterVolume * (this.monoAudio ? 0.7079 : 1);
    masterGain.connect(nightHpf);
    this.masterGain = masterGain;

    const musicFilter = ctx.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = this.paused || this.ducked ? 800 : 18000;
    musicFilter.Q.value = 0.707;
    musicFilter.connect(masterGain);
    this.musicFilter = musicFilter;

    const musicDuckGain = ctx.createGain();
    musicDuckGain.gain.value = 1.0;
    musicDuckGain.connect(musicFilter);
    this.musicDuckGain = musicDuckGain;

    const musicBus = ctx.createGain();
    musicBus.gain.value = this.musicMuted ? 0 : this.musicVolume;
    musicBus.connect(musicDuckGain);
    this.musicBus = musicBus;

    // Combat SFX Bus with 3.6 kHz Dynamic Peaking EQ
    const sfxCombatEq = ctx.createBiquadFilter();
    sfxCombatEq.type = 'peaking';
    sfxCombatEq.frequency.value = 3600;
    sfxCombatEq.Q.value = 1.2;
    sfxCombatEq.gain.value = 0;
    sfxCombatEq.connect(masterGain);
    this.sfxCombatEq = sfxCombatEq;

    const sfxCombatBus = ctx.createGain();
    sfxCombatBus.gain.value = this.sfxMuted ? 0 : this.combatSfxVolume;
    sfxCombatBus.connect(sfxCombatEq);
    this.sfxCombatBus = sfxCombatBus;

    const alertsBus = ctx.createGain();
    alertsBus.gain.value = this.sfxMuted ? 0 : this.alertsVolume;
    alertsBus.connect(masterGain);
    this.alertsBus = alertsBus;

    const uiSfxBus = ctx.createGain();
    uiSfxBus.gain.value = this.sfxMuted ? 0 : this.uiSfxVolume;
    uiSfxBus.connect(masterGain);
    this.uiSfxBus = uiSfxBus;

    // 4 Stems
    const bassStem = ctx.createGain();
    bassStem.gain.value = 0.62;
    bassStem.connect(musicBus);
    this.bassStem = bassStem;

    const arpStem = ctx.createGain();
    arpStem.gain.value = 0.08;
    arpStem.connect(musicBus);
    this.arpStem = arpStem;

    const percStem = ctx.createGain();
    percStem.gain.value = 0.15;
    percStem.connect(musicBus);
    this.percStem = percStem;

    const leadStem = ctx.createGain();
    leadStem.gain.value = 0.0;
    leadStem.connect(musicBus);
    this.leadStem = leadStem;

    // Pre-generate 1 second white-noise buffer
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;

    this.updateStemMix();
    return ctx;
  }

  private syncNightModeDsp(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    if (this.nightHpf) {
      this.nightHpf.frequency.setTargetAtTime(this.nightMode ? 95 : 18, now, 0.05);
    }
    if (this.nightHighShelf) {
      this.nightHighShelf.gain.setTargetAtTime(this.nightMode ? -3.5 : 0, now, 0.05);
    }
    if (this.compressor) {
      this.compressor.threshold.setTargetAtTime(this.nightMode ? -24 : -12, now, 0.05);
      this.compressor.ratio.setTargetAtTime(this.nightMode ? 10 : 6, now, 0.05);
    }
  }

  private syncBusGains(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    const monoComp = this.monoAudio ? 0.7079 : 1.0; // -3 dB mono compensation
    const shopDuckGain = this.paused || this.ducked ? 0.631 : 1.0; // -4 dB in shop/pause
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume * monoComp, now, 0.03);
    }
    if (this.musicBus) {
      this.musicBus.gain.setTargetAtTime(this.musicMuted ? 0 : this.musicVolume * shopDuckGain, now, 0.05);
    }
    if (this.sfxCombatBus) {
      this.sfxCombatBus.gain.setTargetAtTime(this.sfxMuted ? 0 : this.combatSfxVolume, now, 0.02);
    }
    if (this.alertsBus) {
      this.alertsBus.gain.setTargetAtTime(this.sfxMuted ? 0 : this.alertsVolume, now, 0.02);
    }
    if (this.uiSfxBus) {
      this.uiSfxBus.gain.setTargetAtTime(this.sfxMuted ? 0 : this.uiSfxVolume, now, 0.02);
    }
  }

  private tryTrackVoice(tier: VoiceTier, node: OscillatorNode | AudioBufferSourceNode): boolean {
    if (this.tierVoices[tier] >= VOICE_CAPS[tier] || this.getActiveVoiceCount() >= 32) {
      return false;
    }
    this.tierVoices[tier] += 1;
    node.onended = () => {
      this.tierVoices[tier] = Math.max(0, this.tierVoices[tier] - 1);
    };
    return true;
  }

  private updateStemMix(): void {
    const ctx = this.ctx;
    if (!ctx || !this.bassStem || !this.arpStem || !this.percStem || !this.leadStem) return;
    const now = ctx.currentTime;
    const d = this.enemyDensity;

    const bassTarget = 0.58 + d * 0.18;
    const arpTarget = this.overdriveActive ? 0.42 : Math.max(0.05, Math.min(0.42, (d - 0.1) * 0.65));
    const percTarget = this.overdriveActive ? 0.62 : Math.max(0.12, Math.min(0.58, d * 0.72));
    const leadTarget = this.overdriveActive ? 0.48 : d > 0.78 ? (d - 0.78) * 0.55 : 0.0;

    this.bassStem.gain.setTargetAtTime(bassTarget, now, 0.22);
    this.arpStem.gain.setTargetAtTime(arpTarget, now, 0.22);
    this.percStem.gain.setTargetAtTime(percTarget, now, 0.22);
    this.leadStem.gain.setTargetAtTime(leadTarget, now, 0.16);
  }

  // --------------------------------------------------------------------------
  // 4-Stem Synthwave Lookahead Sequencer
  // --------------------------------------------------------------------------

  private schedulerTick(): void {
    const ctx = this.ctx;
    if (!this.playing || !ctx || ctx.state !== 'running') return;

    const scheduleAheadSec = 0.11;
    while (this.nextStepTime < ctx.currentTime + scheduleAheadSec) {
      this.scheduleStep(ctx, this.currentStep, this.nextStepTime);
      this.nextStepTime += this.stepSec;
      this.currentStep = (this.currentStep + 1) % 64;
    }
  }

  private scheduleStep(ctx: AudioContext, step: number, time: number): void {
    const bar = Math.floor(step / 16) % 4;
    const stepInBar = step % 16;
    const rootHz = BASS_ROOTS_HZ[bar] ?? 73.42;

    // 1. BASS STEM: Driving 16th-note octave synthwave bass
    if (this.bassStem) {
      const octaveBoost = stepInBar % 4 === 2 ? 2 : 1;
      this.triggerBassNote(ctx, this.bassStem, time, rootHz * octaveBoost, this.stepSec * 0.85);
    }

    // 2. ARP STEM: Shimmering 16th-note cyberpunk arpeggio
    if (this.arpStem && (this.enemyDensity > 0.08 || this.overdriveActive)) {
      const pattern = ARP_PATTERNS[bar];
      const semi = pattern ? (pattern[stepInBar] ?? 0) : 0;
      const arpHz = rootHz * 4 * Math.pow(2, semi / 12);
      this.triggerArpNote(ctx, this.arpStem, time, arpHz, this.stepSec * 0.72);
    }

    // 3. PERCUSSION STEM: Kick (0, 4, 8, 12), Snare (4, 12), Hi-hat (8ths/16ths)
    if (this.percStem) {
      if (stepInBar === 0 || stepInBar === 4 || stepInBar === 8 || stepInBar === 12) {
        this.triggerKick(ctx, this.percStem, time);
      }
      if (stepInBar === 4 || stepInBar === 12) {
        this.triggerSnare(ctx, this.percStem, time);
      }
      if (stepInBar % 2 === 1 || (this.enemyDensity > 0.5 && stepInBar % 2 === 0)) {
        this.triggerHat(ctx, this.percStem, time, stepInBar % 2 === 1 ? 0.16 : 0.08);
      }
    }

    // 4. OVERDRIVE LEAD STEM: Soaring detuned supersaw melody
    if (this.leadStem && (this.overdriveActive || this.enemyDensity > 0.78)) {
      const semi = LEAD_PATTERN[step];
      if (semi !== null && semi !== undefined) {
        const leadHz = D4_HZ * Math.pow(2, semi / 12);
        this.triggerLeadNote(ctx, this.leadStem, time, leadHz, this.stepSec * 1.85);
      }
    }
  }

  private triggerBassNote(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    freq: number,
    dur: number
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(520 + this.enemyDensity * 550, time);
    filter.frequency.exponentialRampToValueAtTime(160, time + dur);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.28, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private triggerArpNote(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    freq: number,
    dur: number
  ): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(Math.min(4800, freq * 2.2), time);
    filter.Q.value = 1.6;

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.22, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private triggerLeadNote(
    ctx: AudioContext,
    dest: AudioNode,
    time: number,
    freq: number,
    dur: number
  ): void {
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    oscA.type = 'sawtooth';
    oscB.type = 'sawtooth';
    oscA.frequency.setValueAtTime(freq, time);
    oscB.frequency.setValueAtTime(freq * 1.007, time); // detuned supersaw width

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3400, time);
    filter.frequency.exponentialRampToValueAtTime(1100, time + dur);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.14, time + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    oscA.start(time);
    oscB.start(time);
    oscA.stop(time + dur + 0.03);
    oscB.stop(time + dur + 0.03);
  }

  private triggerKick(ctx: AudioContext, dest: AudioNode, time: number): void {
    const osc = ctx.createOscillator();
    if (!this.tryTrackVoice('music', osc)) return;
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

    gain.gain.setValueAtTime(0.45, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + 0.16);
  }

  private triggerSnare(ctx: AudioContext, dest: AudioNode, time: number): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    if (!this.tryTrackVoice('music', src)) return;
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1650, time);
    filter.Q.value = 0.9;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.13);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(time);
    src.stop(time + 0.15);
  }

  private triggerHat(ctx: AudioContext, dest: AudioNode, time: number, level: number): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    if (!this.tryTrackVoice('music', src)) return;
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(7500, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.035);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(time);
    src.stop(time + 0.045);
  }

  // --------------------------------------------------------------------------
  // Procedural SFX Synthesizers (All 9 AudioEvent Kinds)
  // --------------------------------------------------------------------------

  private sfxFire(
    ctx: AudioContext,
    dest: AudioNode,
    t: number,
    element: ElementType,
    intensity: number
  ): void {
    const osc = ctx.createOscillator();
    if (!this.tryTrackVoice('tier3', osc)) return;
    const gain = ctx.createGain();
    const vol = 0.09 * intensity;

    switch (element) {
      case 'kinetic':
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(280, t);
        osc.frequency.exponentialRampToValueAtTime(95, t + 0.045);
        gain.gain.setValueAtTime(vol, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
        osc.connect(gain);
        gain.connect(dest);
        break;
      case 'thermal':
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(190, t);
        osc.frequency.exponentialRampToValueAtTime(75, t + 0.09);
        gain.gain.setValueAtTime(vol * 0.9, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
        osc.connect(gain);
        gain.connect(dest);
        break;
      case 'voltaic':
        osc.type = 'square';
        osc.frequency.setValueAtTime(1320, t);
        osc.frequency.exponentialRampToValueAtTime(410, t + 0.055);
        gain.gain.setValueAtTime(vol * 0.72, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        osc.connect(gain);
        gain.connect(dest);
        break;
      case 'photonic':
        osc.type = 'sine';
        osc.frequency.setValueAtTime(920, t);
        osc.frequency.exponentialRampToValueAtTime(1840, t + 0.07);
        gain.gain.setValueAtTime(vol * 0.8, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
        osc.connect(gain);
        gain.connect(dest);
        break;
      case 'graviton': {
        // Sub-bass + Missing-Fundamental 180-460 Hz harmonic layer for mobile/handheld speakers
        osc.type = 'sine';
        osc.frequency.setValueAtTime(115, t);
        osc.frequency.exponentialRampToValueAtTime(58, t + 0.11);
        gain.gain.setValueAtTime(vol * 1.05, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        osc.connect(gain);
        gain.connect(dest);

        const harm = ctx.createOscillator();
        if (this.tryTrackVoice('tier3', harm)) {
          const harmGain = ctx.createGain();
          harm.type = 'triangle';
          harm.frequency.setValueAtTime(420, t);
          harm.frequency.exponentialRampToValueAtTime(190, t + 0.11);
          harmGain.gain.setValueAtTime(vol * 0.55, t);
          harmGain.gain.exponentialRampToValueAtTime(0.001, t + 0.115);
          harm.connect(harmGain);
          harmGain.connect(dest);
          harm.start(t);
          harm.stop(t + 0.125);
        }
        break;
      }
      case 'cryo': {
        // Crystal chime with 7.5 kHz low-pass ceiling to prevent ear fatigue
        const lpf = ctx.createBiquadFilter();
        lpf.type = 'lowpass';
        lpf.frequency.setValueAtTime(7500, t);
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(2100, t);
        osc.frequency.exponentialRampToValueAtTime(1320, t + 0.065);
        gain.gain.setValueAtTime(vol * 0.78, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
        osc.connect(lpf);
        lpf.connect(gain);
        gain.connect(dest);
        break;
      }
    }

    osc.start(t);
    osc.stop(t + 0.13);
  }

  private sfxHit(ctx: AudioContext, dest: AudioNode, t: number, intensity: number): void {
    const osc = ctx.createOscillator();
    if (!this.tryTrackVoice('tier3', osc)) return;
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.03);
    gain.gain.setValueAtTime(0.055 * intensity, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  private sfxCrit(ctx: AudioContext, dest: AudioNode, t: number, intensity: number): void {
    // Sub-bass thump
    const sub = ctx.createOscillator();
    if (this.tryTrackVoice('tier2', sub)) {
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(110, t);
      sub.frequency.exponentialRampToValueAtTime(38, t + 0.14);
      subGain.gain.setValueAtTime(0.32 * intensity, t);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      sub.connect(subGain);
      subGain.connect(dest);
      sub.start(t);
      sub.stop(t + 0.17);
    }

    // Crisp harmonic ping
    const ping = ctx.createOscillator();
    if (this.tryTrackVoice('tier2', ping)) {
      const pingGain = ctx.createGain();
      ping.type = 'triangle';
      ping.frequency.setValueAtTime(1480, t);
      ping.frequency.exponentialRampToValueAtTime(880, t + 0.08);
      pingGain.gain.setValueAtTime(0.11 * intensity, t);
      pingGain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      ping.connect(pingGain);
      pingGain.connect(dest);
      ping.start(t);
      ping.stop(t + 0.1);
    }
  }

  private sfxCombo(ctx: AudioContext, dest: AudioNode, t: number, intensity: number): void {
    // D Natural Minor arpeggio (D5, F5, A5, C6, E6) — zero major/minor clash
    const freqs = [587.33, 698.46, 880.0, 1046.5, 1318.51];
    for (let i = 0; i < freqs.length; i++) {
      const f = freqs[i];
      if (!f) continue;
      const start = t + i * 0.042;
      const osc = ctx.createOscillator();
      if (!this.tryTrackVoice('tier1', osc)) continue;
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.14 * intensity, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + 0.26);
    }
  }

  private sfxOverdrive(ctx: AudioContext, dest: AudioNode, t: number): void {
    // Dramatic rising siren swell + sub impact
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    oscA.type = 'sawtooth';
    oscB.type = 'sawtooth';
    oscA.frequency.setValueAtTime(220, t);
    oscA.frequency.exponentialRampToValueAtTime(880, t + 0.45);
    oscB.frequency.setValueAtTime(223, t);
    oscB.frequency.exponentialRampToValueAtTime(892, t + 0.45);

    filter.type = 'lowpass';
    filter.Q.value = 4.0;
    filter.frequency.setValueAtTime(400, t);
    filter.frequency.exponentialRampToValueAtTime(4200, t + 0.42);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.24, t + 0.28);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.56);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(dest);

    oscA.start(t);
    oscB.start(t);
    oscA.stop(t + 0.58);
    oscB.stop(t + 0.58);
  }

  private sfxWallHit(ctx: AudioContext, dest: AudioNode, t: number, intensity: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(125, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.18);

    gain.gain.setValueAtTime(0.28 * intensity, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  private sfxWaveClear(ctx: AudioContext, dest: AudioNode, t: number): void {
    const notes = [587.33, 880.0, 1174.66]; // D5 -> A5 -> D6
    for (let i = 0; i < notes.length; i++) {
      const f = notes[i];
      if (!f) continue;
      const start = t + i * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.18, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + 0.36);
    }
  }

  private sfxBossWarn(ctx: AudioContext, dest: AudioNode, t: number): void {
    // Two ominous low brassy warning blasts
    for (let blast = 0; blast < 2; blast++) {
      const start = t + blast * 0.36;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(73.42, start); // D2
      osc2.frequency.setValueAtTime(77.78, start); // Eb2 dissonance

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, start);
      filter.Q.value = 2.5;

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.26, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + 0.32);
      osc2.stop(start + 0.32);
    }
  }

  private sfxShopBuy(ctx: AudioContext, dest: AudioNode, t: number): void {
    const tones = [1046.5, 1567.98]; // C6 -> G6
    for (let i = 0; i < tones.length; i++) {
      const f = tones[i];
      if (!f) continue;
      const start = t + i * 0.048;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.14, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.09);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + 0.1);
    }
  }
}
