/**
 * Procedural Web Audio synthesizer for `sakiko-no-onpu`:
 * - Bright, warm B♭ trumpet voice (harmonic PeriodicWave + brass lip-attack filter
 *   + subtle breath transient + gentle delayed vibrato) in Concert B♭ (writtenMidi - 2 @ 442/440 Hz).
 * - Crisp hand-clap & woodblock reference rhythm voices for rhythm-only etudes.
 * - Upbeat Pretty Cure-inspired Concert B♭ backing-track groove (sparkly FM bell/chime
 *   arpeggio, pop-march bass, light snare/hi-hat) with -18 dB mic ducking.
 * - Disappearing Metronome supporting audible/silent bar cycles and a 220 Hz soft-thud
 *   speaker mode that stays outside the 1–8 kHz clap detector band.
 * - Joyful, magical-girl / Nintendo-grade procedural SFX voices (Concert B♭ pentatonic
 *   combo chimes, muffled wood-marimba rest boop, ascending star-pop celesta chimes,
 *   tiered Concert B♭ victory fanfares, and subtle 45 ms candy button pop).
 *
 * 100% SSR-safe: never accesses window or AudioContext at module evaluation time.
 */

export type TuningReferenceHz = 442 | 440;
export type MeterSignature = '4/4' | '3/4' | '2/4' | '6/8';
export type MetronomeSoundMode = 'low-thud' | 'woodblock';
export type DynamicMarking = 'p' | 'mp' | 'mf' | 'f' | 'accent';
export type StarRating = 0 | 1 | 2 | 3;
export type StarPopIndex = 1 | 2 | 3;
export type InstrumentTimbre = 'trumpet' | 'trombone' | 'harp' | 'voice';

export interface OnpuSynthOptions {
  /** Concert tuning reference in Hz (default 442). */
  a4Hz?: TuningReferenceHz;
  /** Whether game-juice SFX voices are enabled (default true). */
  sfxEnabled?: boolean;
  /** Whether all synth output (including SFX) is muted (default false). */
  muted?: boolean;
}

export interface TrumpetNoteOptions {
  /** Velocity in [0, 1] or musical dynamic marking (default 'mf'). */
  dynamic?: DynamicMarking | number;
  /** Articulation style (default 'normal'). */
  articulation?: 'normal' | 'staccato' | 'tenuto' | 'slurred' | 'accent';
  /** Concert tuning reference in Hz (default 442). */
  a4Hz?: TuningReferenceHz;
  /** Instrument transposition in semitones (default -2 for B♭ trumpet, 0 for harp/voice). */
  transposeSemitones?: number;
}

export interface DisappearingMetronomeConfig {
  /** Number of consecutive audible bars (default 2). */
  audibleBars: number;
  /** Number of consecutive silent bars following audible bars (default 2). */
  silentBars: number;
  /** Sound mode: 'low-thud' (220 Hz sine thud for open speakers) or 'woodblock'. */
  soundMode: MetronomeSoundMode;
  /** Whether to repeat the audible/silent cycle (default true). */
  repeating?: boolean;
}

export interface ScheduledBeatInfo {
  barIndex: number;
  beatIndex: number;
  beatsPerBar: number;
  isDownbeat: boolean;
  isAudible: boolean;
  scheduledTime: number;
}

export interface BackingBarOptions {
  /** 0-based bar index to select chord from the 4-bar progression. */
  barIndex: number;
  /** Start time in AudioContext seconds. */
  startTime: number;
  /** Tempo in beats per minute (quarter note for 4/4, 3/4, 2/4; dotted-quarter for 6/8). */
  bpm: number;
  /** Meter signature (default '4/4'). */
  meter?: MeterSignature;
  /** Concert tuning reference in Hz (default 442). */
  a4Hz?: TuningReferenceHz;
  /** Instrument transposition in semitones (-2 = Concert B♭ for trumpet; 0 = Concert C for harp/voice). */
  transposeSemitones?: number;
  /** Include sparkly FM bell arpeggio (default true). */
  includeSparkle?: boolean;
  /** Include pop-march bassline (default true). */
  includeBass?: boolean;
  /** Include light snare/hi-hat percussion (default true). */
  includeDrums?: boolean;
}

/**
 * Pure MIDI-to-Hz conversion using configurable A4 reference (default 442 Hz).
 */
export function midiToHz(midi: number, a4Hz: number = 442): number {
  return a4Hz * 2 ** ((midi - 69) / 12);
}

/**
 * Convert a written B♭ trumpet MIDI note to its sounding Concert B♭ frequency.
 */
export function writtenMidiToSoundingHz(
  writtenMidi: number,
  a4Hz: number = 442,
  transposeSemitones: number = -2,
): number {
  return midiToHz(writtenMidi + transposeSemitones, a4Hz);
}

/**
 * Resolve a dynamic marking or numeric velocity to a normalized gain in [0.2, 1.0].
 */
export function resolveDynamicGain(dynamic: DynamicMarking | number = 'mf'): number {
  if (typeof dynamic === 'number') {
    return Math.max(0.1, Math.min(1, dynamic));
  }
  switch (dynamic) {
    case 'p':
      return 0.38;
    case 'mp':
      return 0.56;
    case 'mf':
      return 0.74;
    case 'f':
      return 0.92;
    case 'accent':
      return 1.0;
  }
}

/**
 * Pure helper determining whether a 0-based bar index should produce audible
 * metronome clicks under a Disappearing Metronome configuration.
 */
export function isBarAudibleInDisappearingPattern(
  barIndex: number,
  audibleBars: number,
  silentBars: number,
  repeating = true,
): boolean {
  if (barIndex < 0) return true;
  if (silentBars <= 0) return true;
  if (audibleBars <= 0) return false;
  if (!repeating) {
    return barIndex < audibleBars;
  }
  const cycleLength = audibleBars + silentBars;
  return barIndex % cycleLength < audibleBars;
}

export function getBeatsPerBar(meter: MeterSignature): number {
  switch (meter) {
    case '4/4':
      return 4;
    case '3/4':
      return 3;
    case '2/4':
      return 2;
    case '6/8':
      return 2; // 2 dotted-quarter macro beats (6 eighth subdivisions)
  }
}

// Concert B♭ Major upbeat anime-OP 4-bar chord progression (MIDI note numbers):
// Bar 0: B♭ major (Bb2 bass, Bb4-D5-F5-Bb5 sparkle)
// Bar 1: F major  (F2 bass,  A4-C5-F5-A5 sparkle)
// Bar 2: G minor  (G2 bass,  Bb4-D5-G5-Bb5 sparkle)
// Bar 3: E♭ major -> F7 turnaround (Eb2 bass, G4-Bb4-Eb5-F5 sparkle)
const CONCERT_BB_CHORDS: ReadonlyArray<{
  bassRoot: number;
  bassFifth: number;
  arpeggio: readonly [number, number, number, number];
}> = [
  { bassRoot: 46, bassFifth: 53, arpeggio: [70, 74, 77, 82] }, // Bb
  { bassRoot: 41, bassFifth: 48, arpeggio: [69, 72, 77, 81] }, // F
  { bassRoot: 43, bassFifth: 50, arpeggio: [70, 74, 79, 82] }, // Gm
  { bassRoot: 39, bassFifth: 46, arpeggio: [67, 70, 75, 77] }, // Eb
];

/**
 * Concert B♭ major pentatonic MIDI progression for combo chimes:
 * B♭5 (82), C6 (84), D6 (86), F6 (89), G6 (91), B♭6 (94).
 */
export const COMBO_CHIME_PENTATONIC_MIDI = [82, 84, 86, 89, 91, 94] as const;

/**
 * Ascending Concert B♭ triad MIDI pitches for 1★ -> 2★ -> 3★ pop-in chimes:
 * B♭5 (82), D6 (86), F6 (89).
 */
export const STAR_POP_MIDI: Readonly<Record<StarPopIndex, number>> = {
  1: 82,
  2: 86,
  3: 89,
};

/**
 * Resolve a 1-based combo count to its Concert B♭ major pentatonic MIDI note
 * (clamped to B♭5..B♭6 for combos 1..6+).
 */
export function getComboChimeMidi(comboCount: number): number {
  const normalized = Number.isFinite(comboCount) ? Math.floor(comboCount) : 1;
  const clampedIndex = Math.max(
    0,
    Math.min(COMBO_CHIME_PENTATONIC_MIDI.length - 1, normalized - 1),
  );
  return COMBO_CHIME_PENTATONIC_MIDI[clampedIndex] ?? 82;
}

/**
 * Resolve a star pop index (1 | 2 | 3) to its base Concert B♭ triad MIDI note.
 */
export function getStarPopMidi(starIndex: StarPopIndex): number {
  return STAR_POP_MIDI[starIndex];
}

/**
 * Procedural Web Audio synthesizer managing trumpet, rhythm reference,
 * Concert B♭ backing track, Disappearing Metronome, and game-juice SFX voices.
 */
export interface AudioChannelLevels {
  /** Reference instrument / clap playback gain multiplier in [0, 1]. */
  readonly playback: number;
  /** Accompaniment backing track gain multiplier in [0, 1]. */
  readonly backing: number;
  /** Metronome count-off & beat click gain multiplier in [0, 1]. */
  readonly metronome: number;
  /** UI & game-juice sound effects gain multiplier in [0, 1]. */
  readonly sfx: number;
}

export const DEFAULT_AUDIO_CHANNEL_LEVELS: AudioChannelLevels = {
  playback: 1,
  backing: 1,
  metronome: 1,
  sfx: 1,
};

function clampUnitGain(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(0, Math.min(1, value));
}

export class OnpuSynth {
  private static readonly TRUMPET_BUS_GAIN = 0.72;
  private static readonly BACKING_BUS_GAIN = 0.45;
  private static readonly METRONOME_BUS_GAIN = 0.75;
  private static readonly SFX_BUS_GAIN = 0.65;

  private readonly ctx: AudioContext;
  private readonly masterGain: GainNode;
  private playbackBus: GainNode;
  private trumpetBus: GainNode;
  private backingBus: GainNode;
  private metronomeBus: GainNode;
  private readonly sfxBus: GainNode;
  private readonly activePlaybackSources = new Set<AudioScheduledSourceNode>();
  private readonly trumpetWave: PeriodicWave;
  private readonly noiseBuffer: AudioBuffer;
  private a4Hz: TuningReferenceHz;
  private masterVolume = 0.85;
  private backingDucked = false;
  private sfxEnabledState: boolean;
  private mutedState: boolean;
  private channelLevels: AudioChannelLevels = { ...DEFAULT_AUDIO_CHANNEL_LEVELS };

  constructor(audioContext: AudioContext, options: OnpuSynthOptions = {}) {
    this.ctx = audioContext;
    this.a4Hz = options.a4Hz ?? 442;
    this.sfxEnabledState = options.sfxEnabled ?? true;
    this.mutedState = options.muted ?? false;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.mutedState ? 0 : this.masterVolume;
    this.masterGain.connect(this.ctx.destination);

    const buses = this.createPlaybackBuses();
    this.playbackBus = buses.playbackBus;
    this.trumpetBus = buses.trumpetBus;
    this.backingBus = buses.backingBus;
    this.metronomeBus = buses.metronomeBus;

    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = this.getSfxBusGain();
    this.sfxBus.connect(this.masterGain);

    this.trumpetWave = this.buildTrumpetPeriodicWave();
    this.noiseBuffer = this.buildNoiseBuffer(0.5);
  }

  get audioContext(): AudioContext {
    return this.ctx;
  }

  get sfxEnabled(): boolean {
    return this.sfxEnabledState;
  }

  get muted(): boolean {
    return this.mutedState;
  }

  get activePlaybackSourceCount(): number {
    return this.activePlaybackSources.size;
  }

  setTuningReference(a4Hz: TuningReferenceHz): void {
    this.a4Hz = a4Hz;
  }

  getTuningReference(): TuningReferenceHz {
    return this.a4Hz;
  }

  isSfxEnabled(): boolean {
    return this.sfxEnabledState;
  }

  setSfxEnabled(enabled: boolean): void {
    this.sfxEnabledState = enabled;
    const target = this.getSfxBusGain();
    this.sfxBus.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
  }

  getChannelLevels(): AudioChannelLevels {
    return { ...this.channelLevels };
  }

  setChannelLevels(levels: Partial<AudioChannelLevels>): void {
    const next: AudioChannelLevels = {
      playback:
        levels.playback !== undefined
          ? clampUnitGain(levels.playback)
          : this.channelLevels.playback,
      backing:
        levels.backing !== undefined ? clampUnitGain(levels.backing) : this.channelLevels.backing,
      metronome:
        levels.metronome !== undefined
          ? clampUnitGain(levels.metronome)
          : this.channelLevels.metronome,
      sfx: levels.sfx !== undefined ? clampUnitGain(levels.sfx) : this.channelLevels.sfx,
    };
    this.channelLevels = next;
    const now = this.ctx.currentTime;
    this.trumpetBus.gain.setTargetAtTime(OnpuSynth.TRUMPET_BUS_GAIN * next.playback, now, 0.02);
    this.backingBus.gain.setTargetAtTime(this.getBackingBusGain(), now, 0.02);
    this.metronomeBus.gain.setTargetAtTime(
      OnpuSynth.METRONOME_BUS_GAIN * next.metronome,
      now,
      0.02,
    );
    this.sfxBus.gain.setTargetAtTime(this.getSfxBusGain(), now, 0.02);
  }

  isMuted(): boolean {
    return this.mutedState;
  }

  setMuted(muted: boolean): void {
    this.mutedState = muted;
    const target = muted ? 0 : this.masterVolume;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
  }

  setMasterVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.masterVolume = clamped;
    if (!this.mutedState) {
      this.masterGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.02);
    }
  }

  /**
   * Duck the backing track by -18 dB when the microphone is actively recording
   * so acoustic bleed never masks the student's trumpet or claps.
   */
  setBackingDucking(ducked: boolean): void {
    this.backingDucked = ducked;
    const target = this.getBackingBusGain();
    this.backingBus.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
  }

  /**
   * Immediately silence and cancel all scheduled musical playback (trumpet,
   * reference claps/woodblock, metronome, and backing track) while leaving
   * UI/game-juice SFX on `sfxBus` uninterrupted.
   */
  stopAllPlayback(): void {
    const now = this.ctx.currentTime;
    const oldPlaybackBus = this.playbackBus;

    try {
      if (typeof oldPlaybackBus.gain.cancelScheduledValues === 'function') {
        oldPlaybackBus.gain.cancelScheduledValues(now);
      }
      oldPlaybackBus.gain.setValueAtTime(oldPlaybackBus.gain.value, now);
      oldPlaybackBus.gain.linearRampToValueAtTime(0, now + 0.008);
    } catch {
      // Best-effort ramp-down; disconnecting below still guarantees silence.
    }

    try {
      oldPlaybackBus.disconnect();
    } catch {
      // Ignore if already disconnected.
    }

    for (const source of this.activePlaybackSources) {
      source.onended = null;
      try {
        source.stop();
      } catch {
        // Ignore sources that already ended or failed to start.
      }
    }
    this.activePlaybackSources.clear();

    const buses = this.createPlaybackBuses();
    this.playbackBus = buses.playbackBus;
    this.trumpetBus = buses.trumpetBus;
    this.backingBus = buses.backingBus;
    this.metronomeBus = buses.metronomeBus;
  }

  /**
   * Play a bright, warm B♭ trumpet note (sounding Concert B♭ = writtenMidi - 2).
   */
  playTrumpetNote(
    writtenMidi: number,
    startTime: number,
    durationSec: number,
    options: TrumpetNoteOptions = {},
  ): void {
    const a4Hz = options.a4Hz ?? this.a4Hz;
    const transpose = options.transposeSemitones ?? -2;
    const articulation = options.articulation ?? 'normal';
    const gainLevel = resolveDynamicGain(
      articulation === 'accent' ? 'accent' : (options.dynamic ?? 'mf'),
    );

    const freqHz = writtenMidiToSoundingHz(writtenMidi, a4Hz, transpose);
    const effectiveDur =
      articulation === 'staccato'
        ? Math.max(0.06, durationSec * 0.55)
        : articulation === 'tenuto'
          ? durationSec * 0.98
          : Math.max(0.08, durationSec * 0.9);
    const endTime = startTime + effectiveDur;

    // Main brass harmonic oscillator
    const osc = this.trackPlaybackSource(this.ctx.createOscillator());
    osc.setPeriodicWave(this.trumpetWave);
    osc.frequency.setValueAtTime(freqHz, startTime);

    // Subtle lip-attack pitch scoop (+10 cents settling in 25 ms on tongued starts)
    if (articulation !== 'slurred') {
      osc.detune.setValueAtTime(-12, startTime);
      osc.detune.exponentialRampToValueAtTime(0.01, startTime + 0.028);
    }

    // Gentle delayed vibrato (~5.4 Hz, ±11 cents) on sustained tones > 0.38 s
    let vibOsc: OscillatorNode | null = null;
    if (effectiveDur > 0.38) {
      vibOsc = this.trackPlaybackSource(this.ctx.createOscillator());
      const vibGain = this.ctx.createGain();
      vibOsc.frequency.setValueAtTime(5.4, startTime);
      vibGain.gain.setValueAtTime(0, startTime);
      vibGain.gain.setValueAtTime(0, startTime + 0.24);
      vibGain.gain.linearRampToValueAtTime(11, startTime + Math.min(effectiveDur, 0.55));
      vibOsc.connect(vibGain);
      vibGain.connect(osc.detune);
      vibOsc.start(startTime);
      vibOsc.stop(endTime + 0.06);
    }

    // Brass lip-attack low-pass filter envelope
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(1.4, startTime);
    const peakCutoff = 2200 + gainLevel * 2200;
    const sustainCutoff = 1600 + gainLevel * 1400;
    filter.frequency.setValueAtTime(520, startTime);
    filter.frequency.exponentialRampToValueAtTime(peakCutoff, startTime + 0.045);
    filter.frequency.exponentialRampToValueAtTime(
      sustainCutoff,
      startTime + Math.min(0.18, effectiveDur * 0.5),
    );

    // Amplitude envelope
    const env = this.ctx.createGain();
    const attackSec = articulation === 'slurred' ? 0.04 : 0.022;
    const releaseSec = 0.045;
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gainLevel, startTime + attackSec);
    env.gain.setValueAtTime(
      gainLevel * 0.92,
      Math.max(startTime + attackSec, endTime - releaseSec),
    );
    env.gain.exponentialRampToValueAtTime(0.0001, endTime + releaseSec);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.trumpetBus);

    osc.start(startTime);
    osc.stop(endTime + releaseSec + 0.02);

    // Subtle filtered breath/tongue transient on non-slurred attacks
    if (articulation !== 'slurred') {
      const breath = this.trackPlaybackSource(this.ctx.createBufferSource());
      breath.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2400, startTime);
      bp.Q.setValueAtTime(1.8, startTime);

      const breathEnv = this.ctx.createGain();
      breathEnv.gain.setValueAtTime(0.0001, startTime);
      breathEnv.gain.linearRampToValueAtTime(gainLevel * 0.08, startTime + 0.004);
      breathEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.022);

      breath.connect(bp);
      bp.connect(breathEnv);
      breathEnv.connect(this.trumpetBus);
      breath.start(startTime);
      breath.stop(startTime + 0.03);
    }
  }

  /**
   * Play a sparkling plucked concert harp note (default Concert C: transposeSemitones = 0).
   */
  playHarpNote(
    writtenMidi: number,
    startTime: number,
    durationSec: number,
    options: TrumpetNoteOptions = {},
  ): void {
    const a4Hz = options.a4Hz ?? this.a4Hz;
    const transpose = options.transposeSemitones ?? 0;
    const articulation = options.articulation ?? 'normal';
    const gainLevel = resolveDynamicGain(
      articulation === 'accent' ? 'accent' : (options.dynamic ?? 'mf'),
    );

    const freqHz = writtenMidiToSoundingHz(writtenMidi, a4Hz, transpose);
    const ringSec =
      articulation === 'staccato'
        ? Math.max(0.18, durationSec * 0.65)
        : Math.max(0.55, durationSec + 0.45);
    const endTime = startTime + ringSec;

    // Warm plucked string body (triangle fundamental + shimmering sine octave overtone)
    const bodyOsc = this.trackPlaybackSource(this.ctx.createOscillator());
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(freqHz, startTime);

    const overtoneOsc = this.trackPlaybackSource(this.ctx.createOscillator());
    overtoneOsc.type = 'sine';
    overtoneOsc.frequency.setValueAtTime(freqHz * 2, startTime);

    const overtoneGain = this.ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.28, startTime);
    overtoneGain.gain.exponentialRampToValueAtTime(0.02, startTime + Math.min(0.45, ringSec * 0.7));

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(1.1, startTime);
    filter.frequency.setValueAtTime(4800, startTime);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(720, freqHz * 2.2),
      startTime + Math.min(0.32, ringSec * 0.55),
    );

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gainLevel * 0.95, startTime + 0.008);
    env.gain.exponentialRampToValueAtTime(
      Math.max(0.0001, gainLevel * 0.22),
      startTime + Math.min(0.42, ringSec * 0.5),
    );
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    bodyOsc.connect(filter);
    overtoneOsc.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(env);
    env.connect(this.trumpetBus);

    bodyOsc.start(startTime);
    overtoneOsc.start(startTime);
    bodyOsc.stop(endTime + 0.03);
    overtoneOsc.stop(endTime + 0.03);
  }

  /**
   * Play a warm treble singing voice note with vowel formants and gentle vibrato (default Concert C: transposeSemitones = 0).
   */
  playVoiceNote(
    writtenMidi: number,
    startTime: number,
    durationSec: number,
    options: TrumpetNoteOptions = {},
  ): void {
    const a4Hz = options.a4Hz ?? this.a4Hz;
    const transpose = options.transposeSemitones ?? 0;
    const articulation = options.articulation ?? 'normal';
    const gainLevel = resolveDynamicGain(
      articulation === 'accent' ? 'accent' : (options.dynamic ?? 'mf'),
    );

    const freqHz = writtenMidiToSoundingHz(writtenMidi, a4Hz, transpose);
    const effectiveDur =
      articulation === 'staccato'
        ? Math.max(0.08, durationSec * 0.6)
        : Math.max(0.12, durationSec * 0.94);
    const endTime = startTime + effectiveDur;

    // Soft sawtooth/triangle blend sculpted through bright "ah/la" vocal formants
    const osc = this.trackPlaybackSource(this.ctx.createOscillator());
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freqHz, startTime);

    const warmSine = this.trackPlaybackSource(this.ctx.createOscillator());
    warmSine.type = 'sine';
    warmSine.frequency.setValueAtTime(freqHz, startTime);

    if (effectiveDur > 0.32) {
      const vib = this.trackPlaybackSource(this.ctx.createOscillator());
      const vibGain = this.ctx.createGain();
      vib.frequency.setValueAtTime(5.6, startTime);
      vibGain.gain.setValueAtTime(0, startTime);
      vibGain.gain.setValueAtTime(0, startTime + 0.22);
      vibGain.gain.linearRampToValueAtTime(12, startTime + Math.min(effectiveDur, 0.52));
      vib.connect(vibGain);
      vibGain.connect(osc.detune);
      vibGain.connect(warmSine.detune);
      vib.start(startTime);
      vib.stop(endTime + 0.06);
    }

    const formant1 = this.ctx.createBiquadFilter();
    formant1.type = 'bandpass';
    formant1.frequency.setValueAtTime(740, startTime);
    formant1.Q.setValueAtTime(2.6, startTime);

    const formant2 = this.ctx.createBiquadFilter();
    formant2.type = 'bandpass';
    formant2.frequency.setValueAtTime(1380, startTime);
    formant2.Q.setValueAtTime(3.2, startTime);

    const fundamentalMix = this.ctx.createGain();
    fundamentalMix.gain.setValueAtTime(0.55, startTime);

    const env = this.ctx.createGain();
    const attackSec = articulation === 'slurred' ? 0.055 : 0.04;
    const releaseSec = 0.06;
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gainLevel * 0.9, startTime + attackSec);
    env.gain.setValueAtTime(
      gainLevel * 0.85,
      Math.max(startTime + attackSec, endTime - releaseSec),
    );
    env.gain.exponentialRampToValueAtTime(0.0001, endTime + releaseSec);

    osc.connect(formant1);
    osc.connect(formant2);
    formant1.connect(env);
    formant2.connect(env);
    warmSine.connect(fundamentalMix);
    fundamentalMix.connect(env);
    env.connect(this.trumpetBus);

    osc.start(startTime);
    warmSine.start(startTime);
    osc.stop(endTime + releaseSec + 0.03);
    warmSine.stop(endTime + releaseSec + 0.03);
  }

  /**
   * Play a warm, rich tenor trombone note (sawtooth brass core + mellow low-pass
   * bell resonance + soft sub-fundamental warmth).
   */
  playTromboneNote(
    writtenMidi: number,
    startTime: number,
    durationSec: number,
    options: TrumpetNoteOptions = {},
  ): void {
    const transpose = options.transposeSemitones ?? -12;
    const a4Hz = options.a4Hz ?? this.a4Hz;
    const freqHz = writtenMidiToSoundingHz(writtenMidi, a4Hz, transpose);
    const level = resolveDynamicGain(options.dynamic ?? 'mf');
    const articulation = options.articulation ?? 'normal';

    const effectiveDur =
      articulation === 'staccato'
        ? Math.max(0.09, durationSec * 0.62)
        : articulation === 'tenuto'
          ? Math.max(0.14, durationSec * 0.98)
          : Math.max(0.11, durationSec * 0.9);

    const endTime = startTime + effectiveDur;
    const attackSec = articulation === 'accent' ? 0.022 : 0.036;
    const releaseSec = 0.06;

    const saw = this.trackPlaybackSource(this.ctx.createOscillator());
    saw.type = 'sawtooth';
    saw.frequency.setValueAtTime(freqHz, startTime);

    const bodySine = this.trackPlaybackSource(this.ctx.createOscillator());
    bodySine.type = 'sine';
    bodySine.frequency.setValueAtTime(freqHz, startTime);

    const bellFilter = this.ctx.createBiquadFilter();
    bellFilter.type = 'lowpass';
    bellFilter.Q.setValueAtTime(1.4, startTime);
    bellFilter.frequency.setValueAtTime(Math.max(320, freqHz * 2.1), startTime);
    bellFilter.frequency.exponentialRampToValueAtTime(
      Math.max(540, freqHz * (articulation === 'accent' ? 4.4 : 3.5)),
      startTime + attackSec + 0.04,
    );
    bellFilter.frequency.exponentialRampToValueAtTime(
      Math.max(380, freqHz * 2.5),
      Math.max(startTime + attackSec + 0.06, endTime),
    );

    const sawGain = this.ctx.createGain();
    sawGain.gain.setValueAtTime(0.62, startTime);

    const bodyGain = this.ctx.createGain();
    bodyGain.gain.setValueAtTime(0.45, startTime);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(
      level * (articulation === 'accent' ? 0.56 : 0.44),
      startTime + attackSec,
    );
    env.gain.setValueAtTime(level * 0.4, Math.max(startTime + attackSec, endTime - releaseSec));
    env.gain.exponentialRampToValueAtTime(0.0001, endTime + releaseSec);

    saw.connect(bellFilter);
    bellFilter.connect(sawGain);
    sawGain.connect(env);
    bodySine.connect(bodyGain);
    bodyGain.connect(env);
    env.connect(this.trumpetBus);

    saw.start(startTime);
    bodySine.start(startTime);
    saw.stop(endTime + releaseSec + 0.03);
    bodySine.stop(endTime + releaseSec + 0.03);
  }

  /**
   * Play a gentle, short pre-roll "Ready Tone" chime to wake up audio output
   * hardware (Bluetooth/speakers/OS HAL) before beat 1 of the count-in begins.
   */
  playReadyTone(startTime: number, freqHz = 523.25): void {
    const osc = this.trackPlaybackSource(this.ctx.createOscillator());
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqHz, startTime);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(0.14, startTime + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.14);

    osc.connect(env);
    env.connect(this.metronomeBus);

    osc.start(startTime);
    osc.stop(startTime + 0.16);
  }

  /**
   * Play a melody note using the selected featured instrument timbre (`trumpet`, `trombone`, `harp`, or `voice`).
   */
  playInstrumentNote(
    instrument: InstrumentTimbre,
    writtenMidi: number,
    startTime: number,
    durationSec: number,
    options: TrumpetNoteOptions = {},
  ): void {
    if (instrument === 'trombone') {
      this.playTromboneNote(writtenMidi, startTime, durationSec, options);
      return;
    }
    if (instrument === 'harp') {
      this.playHarpNote(writtenMidi, startTime, durationSec, options);
      return;
    }
    if (instrument === 'voice') {
      this.playVoiceNote(writtenMidi, startTime, durationSec, options);
      return;
    }
    this.playTrumpetNote(writtenMidi, startTime, durationSec, options);
  }

  /**
   * Play a crisp multi-tap procedural hand-clap reference sound for rhythm etudes.
   */
  playReferenceClap(startTime: number, dynamic: DynamicMarking | number = 'mf'): void {
    const level = resolveDynamicGain(dynamic);
    const tapOffsets = [0, 0.009, 0.018];

    for (let i = 0; i < tapOffsets.length; i++) {
      const t = startTime + (tapOffsets[i] ?? 0);
      const isFinal = i === tapOffsets.length - 1;
      const src = this.trackPlaybackSource(this.ctx.createBufferSource());
      src.buffer = this.noiseBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1750 + i * 220, t);
      bp.Q.setValueAtTime(1.1, t);

      const env = this.ctx.createGain();
      const peak = level * (isFinal ? 0.85 : 0.55);
      const decay = isFinal ? 0.065 : 0.018;
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(peak, t + 0.002);
      env.gain.exponentialRampToValueAtTime(0.0001, t + decay);

      src.connect(bp);
      bp.connect(env);
      env.connect(this.metronomeBus);
      src.start(t);
      src.stop(t + decay + 0.01);
    }
  }

  /**
   * Play a crisp woodblock reference pulse.
   */
  playWoodblock(
    startTime: number,
    isDownbeat: boolean,
    dynamic: DynamicMarking | number = 'mf',
  ): void {
    const level = resolveDynamicGain(dynamic);
    const osc = this.trackPlaybackSource(this.ctx.createOscillator());
    osc.type = 'triangle';
    const baseFreq = isDownbeat ? 920 : 680;
    osc.frequency.setValueAtTime(baseFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.78, startTime + 0.032);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(level * (isDownbeat ? 0.85 : 0.62), startTime + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.048);

    osc.connect(env);
    env.connect(this.metronomeBus);
    osc.start(startTime);
    osc.stop(startTime + 0.055);
  }

  /**
   * Play a low-frequency 220 Hz soft-thud metronome pulse.
   * Pure sine pitch-drop with zero energy in the 1–8 kHz clap detector band,
   * allowing open-speaker clapping without metronome self-triggering.
   */
  playLowThudPulse(startTime: number, isDownbeat: boolean): void {
    const osc = this.trackPlaybackSource(this.ctx.createOscillator());
    osc.type = 'sine';
    const startFreq = isDownbeat ? 220 : 185;
    const endFreq = isDownbeat ? 135 : 120;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + 0.045);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(isDownbeat ? 0.75 : 0.52, startTime + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.065);

    osc.connect(env);
    env.connect(this.metronomeBus);
    osc.start(startTime);
    osc.stop(startTime + 0.075);
  }

  /**
   * Schedule one bar of the Disappearing Metronome.
   * Audio is emitted only on audible bars; returns beat metadata for ALL bars
   * so visual beat indicators stay synchronized through silent bars.
   */
  scheduleMetronomeBar(
    barIndex: number,
    startTime: number,
    bpm: number,
    meter: MeterSignature,
    config: DisappearingMetronomeConfig,
    onBeatScheduled?: (beat: ScheduledBeatInfo) => void,
  ): ScheduledBeatInfo[] {
    const beatsPerBar = getBeatsPerBar(meter);
    const beatSec = 60 / bpm;
    const isAudible = isBarAudibleInDisappearingPattern(
      barIndex,
      config.audibleBars,
      config.silentBars,
      config.repeating ?? true,
    );

    const beats: ScheduledBeatInfo[] = [];
    for (let b = 0; b < beatsPerBar; b++) {
      const scheduledTime = startTime + b * beatSec;
      const isDownbeat = b === 0;
      if (isAudible) {
        if (config.soundMode === 'low-thud') {
          this.playLowThudPulse(scheduledTime, isDownbeat);
        } else {
          this.playWoodblock(scheduledTime, isDownbeat);
        }
      }
      const info: ScheduledBeatInfo = {
        barIndex,
        beatIndex: b,
        beatsPerBar,
        isDownbeat,
        isAudible,
        scheduledTime,
      };
      beats.push(info);
      onBeatScheduled?.(info);
    }

    return beats;
  }

  /**
   * Schedule one bar of the upbeat Pretty Cure-inspired Concert B♭ backing groove:
   * sparkly FM bell/chime arpeggio, pop-march bass, and light snare/hi-hat.
   */
  scheduleBackingBar(options: BackingBarOptions): void {
    const meter = options.meter ?? '4/4';
    const a4Hz = options.a4Hz ?? this.a4Hz;
    const beatSec = 60 / options.bpm;
    const beatsPerBar = getBeatsPerBar(meter);
    const chord = CONCERT_BB_CHORDS[Math.abs(options.barIndex) % CONCERT_BB_CHORDS.length];
    if (!chord) return;

    // Base chord table is voiced in Concert B♭ (transposeSemitones = -2).
    // For Concert C instruments (harp, voice -> transposeSemitones = 0), shift +2 semitones.
    const chordShift = (options.transposeSemitones ?? -2) - -2;
    const bassRoot = chord.bassRoot + chordShift;
    const bassFifth = chord.bassFifth + chordShift;

    const includeSparkle = options.includeSparkle ?? true;
    const includeBass = options.includeBass ?? true;
    const includeDrums = options.includeDrums ?? true;

    // 1. Pop-march bassline
    if (includeBass) {
      if (meter === '3/4') {
        this.playPopBass(bassRoot, options.startTime, beatSec * 0.85, a4Hz, 0.72);
        this.playPopBass(bassFifth, options.startTime + beatSec, beatSec * 0.55, a4Hz, 0.45);
        this.playPopBass(bassFifth, options.startTime + beatSec * 2, beatSec * 0.55, a4Hz, 0.42);
      } else if (meter === '6/8') {
        this.playPopBass(bassRoot, options.startTime, beatSec * 0.75, a4Hz, 0.72);
        this.playPopBass(bassFifth, options.startTime + beatSec, beatSec * 0.75, a4Hz, 0.58);
      } else {
        for (let b = 0; b < beatsPerBar; b++) {
          const midi = b % 2 === 0 ? bassRoot : bassFifth;
          this.playPopBass(
            midi,
            options.startTime + b * beatSec,
            beatSec * 0.72,
            a4Hz,
            b === 0 ? 0.75 : 0.56,
          );
        }
      }
    }

    // 2. Sparkly FM bell/chime arpeggio
    if (includeSparkle) {
      const steps = meter === '6/8' ? 6 : beatsPerBar * 2;
      const stepSec = (beatsPerBar * beatSec) / steps;
      for (let s = 0; s < steps; s++) {
        const arpMidi = (chord.arpeggio[s % chord.arpeggio.length] ?? 70) + chordShift;
        const accent = s === 0 ? 0.34 : s % 2 === 0 ? 0.24 : 0.16;
        this.playSparkleBell(
          arpMidi,
          options.startTime + s * stepSec,
          stepSec * 1.35,
          a4Hz,
          accent,
        );
      }
    }

    // 3. Light snare & hi-hat groove
    if (includeDrums) {
      const eighthCount = meter === '6/8' ? 6 : beatsPerBar * 2;
      const eighthSec = (beatsPerBar * beatSec) / eighthCount;
      for (let e = 0; e < eighthCount; e++) {
        const t = options.startTime + e * eighthSec;
        this.playHiHat(t, e % 2 === 0 ? 0.22 : 0.12);
      }

      if (meter === '4/4') {
        this.playLightSnare(options.startTime + beatSec, 0.35);
        this.playLightSnare(options.startTime + beatSec * 3, 0.38);
      } else if (meter === '2/4') {
        this.playLightSnare(options.startTime + beatSec, 0.34);
      } else if (meter === '3/4') {
        this.playLightSnare(options.startTime + beatSec, 0.22);
        this.playLightSnare(options.startTime + beatSec * 2, 0.2);
      } else {
        // 6/8 gentle snare on beat 2
        this.playLightSnare(options.startTime + beatSec, 0.28);
      }
    }
  }

  /**
   * Play a bright, sparkly FM chime/bell ping stepping up the Concert B♭ major
   * pentatonic scale (B♭5, C6, D6, F6, G6, B♭6) as comboCount rises (1..6+).
   * Kept light, crisp, and non-fatiguing (<= 180 ms decay).
   */
  playComboChime(comboCount: number, startTime?: number): void {
    if (!this.canPlaySfx()) return;
    const t = this.resolveStartTime(startTime);
    const normalized = Number.isFinite(comboCount) ? Math.floor(comboCount) : 1;
    const stepIndex = Math.max(0, Math.min(COMBO_CHIME_PENTATONIC_MIDI.length - 1, normalized - 1));
    const midi = COMBO_CHIME_PENTATONIC_MIDI[stepIndex] ?? 82;
    const carrierFreq = midiToHz(midi, this.a4Hz);

    const decaySec = 0.165;
    const stopTime = t + 0.178;
    const peakGain = 0.22 + stepIndex * 0.012;

    const carrier = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const env = this.ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(carrierFreq, t);

    // 2:1 harmonic FM ping for crystalline bell transient without ear fatigue
    mod.type = 'sine';
    mod.frequency.setValueAtTime(carrierFreq * 2, t);
    modGain.gain.setValueAtTime(carrierFreq * (0.75 + stepIndex * 0.08), t);
    modGain.gain.exponentialRampToValueAtTime(0.01, t + 0.055);

    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(peakGain, t + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t + decaySec);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(env);
    env.connect(this.sfxBus);

    mod.start(t);
    carrier.start(t);
    mod.stop(stopTime);
    carrier.stop(stopTime);

    // Subtle pixie-dust octave glint for 4+ combo streaks (still well under 180 ms)
    if (stepIndex >= 3) {
      const glint = this.ctx.createOscillator();
      const glintEnv = this.ctx.createGain();
      const glintStart = t + 0.012;

      glint.type = 'sine';
      glint.frequency.setValueAtTime(carrierFreq * 2, glintStart);

      glintEnv.gain.setValueAtTime(0.0001, glintStart);
      glintEnv.gain.linearRampToValueAtTime(0.05, glintStart + 0.006);
      glintEnv.gain.exponentialRampToValueAtTime(0.0001, glintStart + 0.105);

      glint.connect(glintEnv);
      glintEnv.connect(this.sfxBus);

      glint.start(glintStart);
      glint.stop(glintStart + 0.115);
    }
  }

  /**
   * Play a gentle, friendly muffled wood-marimba low double-tick
   * for clapping/tapping during a rest or tied hold (never a harsh buzzer).
   */
  playRestBoop(startTime?: number): void {
    if (!this.canPlaySfx()) return;
    const t = this.resolveStartTime(startTime);

    // Warm Concert B♭ major 5 -> 3 low marimba double-tick (F3 -> D3)
    const ticks: ReadonlyArray<{
      offsetSec: number;
      midi: number;
      cutoffHz: number;
      peakGain: number;
      decaySec: number;
    }> = [
      { offsetSec: 0, midi: 53, cutoffHz: 460, peakGain: 0.34, decaySec: 0.068 },
      { offsetSec: 0.072, midi: 50, cutoffHz: 390, peakGain: 0.26, decaySec: 0.085 },
    ];

    for (const tick of ticks) {
      const tickStart = t + tick.offsetSec;
      const baseFreq = midiToHz(tick.midi, this.a4Hz);

      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq * 1.07, tickStart);
      osc.frequency.exponentialRampToValueAtTime(baseFreq, tickStart + 0.018);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(tick.cutoffHz, tickStart);
      lp.Q.setValueAtTime(1.1, tickStart);

      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, tickStart);
      env.gain.linearRampToValueAtTime(tick.peakGain, tickStart + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, tickStart + tick.decaySec);

      osc.connect(lp);
      lp.connect(env);
      env.connect(this.sfxBus);

      osc.start(tickStart);
      osc.stop(tickStart + tick.decaySec + 0.012);
    }
  }

  /**
   * Play an ascending sparkling celesta/harp chime for 1★ -> 2★ -> 3★ pop-in
   * (B♭5, D6, F6 + sparkling octave shimmer on star 3).
   */
  playStarPop(starIndex: StarPopIndex, startTime?: number): void {
    if (!this.canPlaySfx()) return;
    const t = this.resolveStartTime(startTime);
    const midi = getStarPopMidi(starIndex);
    const baseFreq = midiToHz(midi, this.a4Hz);
    const decaySec = starIndex === 3 ? 0.46 : starIndex === 2 ? 0.38 : 0.34;
    const peakGain = starIndex === 3 ? 0.34 : starIndex === 2 ? 0.3 : 0.26;
    const fmFactor = starIndex === 3 ? 1.1 : 0.9;

    // 1. Primary celesta FM shimmer bell
    this.playSfxSparkleBell(midi, t, decaySec, peakGain, fmFactor);

    // 2. Soft plucked harp warmth layer
    const harp = this.ctx.createOscillator();
    harp.type = 'triangle';
    harp.frequency.setValueAtTime(baseFreq, t);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(4200, t);
    lp.Q.setValueAtTime(0.8, t);

    const harpEnv = this.ctx.createGain();
    harpEnv.gain.setValueAtTime(0.0001, t);
    harpEnv.gain.linearRampToValueAtTime(0.09, t + 0.004);
    harpEnv.gain.exponentialRampToValueAtTime(0.0001, t + 0.165);

    harp.connect(lp);
    lp.connect(harpEnv);
    harpEnv.connect(this.sfxBus);
    harp.start(t);
    harp.stop(t + 0.18);

    // 3. Star 3 crystalline octave shimmer (F7 = F6 + 12 semitones + gentle chorus twin)
    if (starIndex === 3) {
      const octaveMidi = midi + 12;
      this.playSfxSparkleBell(octaveMidi, t + 0.025, 0.36, 0.18, 0.85);

      const twinStart = t + 0.055;
      const twinFreq = midiToHz(octaveMidi, this.a4Hz) * 2 ** (7 / 1200);
      const twin = this.ctx.createOscillator();
      twin.type = 'sine';
      twin.frequency.setValueAtTime(twinFreq, twinStart);

      const twinEnv = this.ctx.createGain();
      twinEnv.gain.setValueAtTime(0.0001, twinStart);
      twinEnv.gain.linearRampToValueAtTime(0.11, twinStart + 0.01);
      twinEnv.gain.exponentialRampToValueAtTime(0.0001, twinStart + 0.33);

      twin.connect(twinEnv);
      twinEnv.connect(this.sfxBus);
      twin.start(twinStart);
      twin.stop(twinStart + 0.345);
    }
  }

  /**
   * Play a short (< 1.1 s), celebratory Concert B♭ brass + sparkle-bell fanfare:
   * - 3★: Heroic B♭4-D5-F5-B♭5 brass + octave sparkle-bell arpeggio
   * - 2★: Bright 3-note B♭4-D5-F5 brass + bell cadence
   * - 1★: Warm 3-note F4-A4-B♭4 resolving cadence
   * - 0★: Gentle encouraging two-note F5->B♭5 sparkle chime
   */
  playVictoryFanfare(stars: StarRating, startTime?: number): void {
    if (!this.canPlaySfx()) return;
    const t = this.resolveStartTime(startTime);

    switch (stars) {
      case 3: {
        const brassNotes: ReadonlyArray<{
          midi: number;
          offsetSec: number;
          durationSec: number;
          gain: number;
        }> = [
          { midi: 70, offsetSec: 0, durationSec: 0.13, gain: 0.42 }, // B♭4
          { midi: 74, offsetSec: 0.13, durationSec: 0.13, gain: 0.46 }, // D5
          { midi: 77, offsetSec: 0.26, durationSec: 0.14, gain: 0.5 }, // F5
          { midi: 82, offsetSec: 0.4, durationSec: 0.46, gain: 0.56 }, // B♭5
          { midi: 77, offsetSec: 0.4, durationSec: 0.44, gain: 0.28 }, // F5 chord warmth
        ];
        for (const note of brassNotes) {
          this.playSfxBrassNote(note.midi, t + note.offsetSec, note.durationSec, note.gain);
        }

        const bells: ReadonlyArray<{
          midi: number;
          offsetSec: number;
          durationSec: number;
          gain: number;
        }> = [
          { midi: 82, offsetSec: 0.01, durationSec: 0.18, gain: 0.2 }, // B♭5
          { midi: 86, offsetSec: 0.14, durationSec: 0.18, gain: 0.22 }, // D6
          { midi: 89, offsetSec: 0.27, durationSec: 0.2, gain: 0.24 }, // F6
          { midi: 94, offsetSec: 0.41, durationSec: 0.44, gain: 0.28 }, // B♭6
          { midi: 89, offsetSec: 0.56, durationSec: 0.26, gain: 0.14 }, // F6 twinkle
          { midi: 94, offsetSec: 0.64, durationSec: 0.32, gain: 0.18 }, // B♭6 twinkle
        ];
        for (const bell of bells) {
          this.playSfxSparkleBell(bell.midi, t + bell.offsetSec, bell.durationSec, bell.gain, 1.0);
        }
        break;
      }

      case 2: {
        const cadence: ReadonlyArray<{
          brassMidi: number;
          bellMidi: number;
          offsetSec: number;
          durationSec: number;
          brassGain: number;
          bellGain: number;
        }> = [
          {
            brassMidi: 70,
            bellMidi: 82,
            offsetSec: 0,
            durationSec: 0.14,
            brassGain: 0.38,
            bellGain: 0.18,
          }, // B♭4 / B♭5
          {
            brassMidi: 74,
            bellMidi: 86,
            offsetSec: 0.15,
            durationSec: 0.14,
            brassGain: 0.42,
            bellGain: 0.2,
          }, // D5 / D6
          {
            brassMidi: 77,
            bellMidi: 89,
            offsetSec: 0.3,
            durationSec: 0.42,
            brassGain: 0.48,
            bellGain: 0.24,
          }, // F5 / F6
        ];
        for (const step of cadence) {
          this.playSfxBrassNote(
            step.brassMidi,
            t + step.offsetSec,
            step.durationSec,
            step.brassGain,
          );
          this.playSfxSparkleBell(
            step.bellMidi,
            t + step.offsetSec + 0.01,
            Math.max(0.18, step.durationSec),
            step.bellGain,
            0.9,
          );
        }
        break;
      }

      case 1: {
        const cadence: ReadonlyArray<{
          brassMidi: number;
          bellMidi: number;
          offsetSec: number;
          durationSec: number;
          brassGain: number;
          bellGain: number;
        }> = [
          {
            brassMidi: 65,
            bellMidi: 77,
            offsetSec: 0,
            durationSec: 0.14,
            brassGain: 0.34,
            bellGain: 0.16,
          }, // F4 / F5
          {
            brassMidi: 69,
            bellMidi: 81,
            offsetSec: 0.15,
            durationSec: 0.14,
            brassGain: 0.38,
            bellGain: 0.18,
          }, // A4 / A5
          {
            brassMidi: 70,
            bellMidi: 82,
            offsetSec: 0.3,
            durationSec: 0.38,
            brassGain: 0.44,
            bellGain: 0.22,
          }, // B♭4 / B♭5
        ];
        for (const step of cadence) {
          this.playSfxBrassNote(
            step.brassMidi,
            t + step.offsetSec,
            step.durationSec,
            step.brassGain,
          );
          this.playSfxSparkleBell(
            step.bellMidi,
            t + step.offsetSec + 0.01,
            Math.max(0.18, step.durationSec),
            step.bellGain,
            0.85,
          );
        }
        break;
      }

      case 0: {
        // Gentle encouraging two-note ascending chime (F5 -> B♭5)
        this.playSfxSparkleBell(77, t, 0.22, 0.2, 0.7);
        this.playSfxSparkleBell(82, t + 0.18, 0.34, 0.24, 0.75);
        break;
      }
    }
  }

  /**
   * Play an ultra-subtle 45 ms crisp candy pop-click for tactile button feedback.
   */
  playButtonPop(startTime?: number): void {
    if (!this.canPlaySfx()) return;
    const t = this.resolveStartTime(startTime);

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.022);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(0.11, t + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);

    osc.connect(env);
    env.connect(this.sfxBus);

    osc.start(t);
    osc.stop(t + 0.045);
  }

  private canPlaySfx(): boolean {
    return this.sfxEnabledState && !this.mutedState;
  }

  private resolveStartTime(startTime?: number): number {
    return Math.max(0, startTime ?? this.ctx.currentTime);
  }

  private playSfxSparkleBell(
    midi: number,
    startTime: number,
    durationSec: number,
    gainLevel: number,
    fmFactor: number,
  ): void {
    const carrierFreq = midiToHz(midi, this.a4Hz);
    const carrier = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const env = this.ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(carrierFreq, startTime);

    mod.type = 'sine';
    mod.frequency.setValueAtTime(carrierFreq * 2, startTime);
    modGain.gain.setValueAtTime(carrierFreq * fmFactor, startTime);
    modGain.gain.exponentialRampToValueAtTime(0.01, startTime + Math.min(0.09, durationSec * 0.5));

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gainLevel, startTime + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(env);
    env.connect(this.sfxBus);

    mod.start(startTime);
    carrier.start(startTime);
    mod.stop(startTime + durationSec + 0.015);
    carrier.stop(startTime + durationSec + 0.015);
  }

  private playSfxBrassNote(
    concertMidi: number,
    startTime: number,
    durationSec: number,
    gainLevel: number,
  ): void {
    const freqHz = midiToHz(concertMidi, this.a4Hz);
    const effectiveDur = Math.max(0.06, durationSec);
    const attackSec = 0.018;
    const releaseSec = 0.055;
    const endTime = startTime + effectiveDur;
    const sustainPoint = Math.max(startTime + attackSec + 0.005, endTime - releaseSec);

    const osc = this.ctx.createOscillator();
    osc.setPeriodicWave(this.trumpetWave);
    osc.frequency.setValueAtTime(freqHz, startTime);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(1.3, startTime);
    filter.frequency.setValueAtTime(620, startTime);
    filter.frequency.exponentialRampToValueAtTime(3400, startTime + 0.035);
    filter.frequency.exponentialRampToValueAtTime(
      2200,
      startTime + Math.max(0.05, Math.min(0.16, effectiveDur * 0.6)),
    );

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gainLevel, startTime + attackSec);
    env.gain.setValueAtTime(gainLevel * 0.9, sustainPoint);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime + releaseSec);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.sfxBus);

    osc.start(startTime);
    osc.stop(endTime + releaseSec + 0.015);
  }

  private playSparkleBell(
    midi: number,
    startTime: number,
    durationSec: number,
    a4Hz: number,
    gainLevel: number,
  ): void {
    const carrierFreq = midiToHz(midi, a4Hz);
    const carrier = this.trackPlaybackSource(this.ctx.createOscillator());
    const mod = this.trackPlaybackSource(this.ctx.createOscillator());
    const modGain = this.ctx.createGain();
    const env = this.ctx.createGain();

    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(carrierFreq, startTime);

    // 2:1 harmonic FM ratio for bright anime bell shimmer
    mod.type = 'sine';
    mod.frequency.setValueAtTime(carrierFreq * 2, startTime);
    modGain.gain.setValueAtTime(carrierFreq * 1.1, startTime);
    modGain.gain.exponentialRampToValueAtTime(0.01, startTime + Math.min(0.18, durationSec));

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gainLevel, startTime + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(env);
    env.connect(this.backingBus);

    mod.start(startTime);
    carrier.start(startTime);
    mod.stop(startTime + durationSec + 0.02);
    carrier.stop(startTime + durationSec + 0.02);
  }

  private playPopBass(
    midi: number,
    startTime: number,
    durationSec: number,
    a4Hz: number,
    gainLevel: number,
  ): void {
    const osc = this.trackPlaybackSource(this.ctx.createOscillator());
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToHz(midi, a4Hz), startTime);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(540, startTime);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gainLevel * 0.55, startTime + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

    osc.connect(lp);
    lp.connect(env);
    env.connect(this.backingBus);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  }

  private playLightSnare(startTime: number, gainLevel: number): void {
    const src = this.trackPlaybackSource(this.ctx.createBufferSource());
    src.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1600, startTime);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gainLevel * 0.45, startTime + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.075);

    src.connect(hp);
    hp.connect(env);
    env.connect(this.backingBus);
    src.start(startTime);
    src.stop(startTime + 0.085);
  }

  private playHiHat(startTime: number, gainLevel: number): void {
    const src = this.trackPlaybackSource(this.ctx.createBufferSource());
    src.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(6800, startTime);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gainLevel * 0.3, startTime + 0.001);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.028);

    src.connect(hp);
    hp.connect(env);
    env.connect(this.backingBus);
    src.start(startTime);
    src.stop(startTime + 0.035);
  }

  private getSfxBusGain(): number {
    return this.sfxEnabledState ? OnpuSynth.SFX_BUS_GAIN * this.channelLevels.sfx : 0;
  }

  private getBackingBusGain(): number {
    const base = OnpuSynth.BACKING_BUS_GAIN * this.channelLevels.backing;
    return this.backingDucked ? base * 10 ** (-18 / 20) : base;
  }

  private createPlaybackBuses(): {
    playbackBus: GainNode;
    trumpetBus: GainNode;
    backingBus: GainNode;
    metronomeBus: GainNode;
  } {
    const playbackBus = this.ctx.createGain();
    playbackBus.gain.value = 1;
    playbackBus.connect(this.masterGain);

    const trumpetBus = this.ctx.createGain();
    trumpetBus.gain.value = OnpuSynth.TRUMPET_BUS_GAIN * this.channelLevels.playback;
    trumpetBus.connect(playbackBus);

    const backingBus = this.ctx.createGain();
    backingBus.gain.value = this.getBackingBusGain();
    backingBus.connect(playbackBus);

    const metronomeBus = this.ctx.createGain();
    metronomeBus.gain.value = OnpuSynth.METRONOME_BUS_GAIN * this.channelLevels.metronome;
    metronomeBus.connect(playbackBus);

    return { playbackBus, trumpetBus, backingBus, metronomeBus };
  }

  private trackPlaybackSource<T extends AudioScheduledSourceNode>(source: T): T {
    this.activePlaybackSources.add(source);
    const prevOnEnded = source.onended;
    source.onended = (event: Event) => {
      this.activePlaybackSources.delete(source);
      if (typeof prevOnEnded === 'function') {
        prevOnEnded.call(source, event);
      }
    };
    return source;
  }

  private buildTrumpetPeriodicWave(): PeriodicWave {
    // Rich brass harmonic profile: warm fundamental + strong 2nd–5th partials
    const harmonics = 14;
    const real = new Float32Array(harmonics + 1);
    const imag = new Float32Array(harmonics + 1);
    const weights = [
      0, 0.85, 1.0, 0.82, 0.62, 0.45, 0.3, 0.2, 0.14, 0.09, 0.06, 0.04, 0.025, 0.015, 0.01,
    ];
    for (let k = 1; k <= harmonics; k++) {
      imag[k] = weights[k] ?? 0;
    }
    return this.ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  }

  private buildNoiseBuffer(durationSec: number): AudioBuffer {
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * durationSec));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Deterministic LCG PRNG for reproducible noise texture
    let seed = 0x5a17c0de;
    for (let i = 0; i < length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = (seed / 0xffffffff) * 2 - 1;
    }
    return buffer;
  }
}
