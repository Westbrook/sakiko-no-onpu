/**
 * Procedural Web Audio synthesizer for `sakiko-no-onpu`:
 * - Bright, warm B♭ trumpet voice (harmonic PeriodicWave + brass lip-attack filter
 *   + subtle breath transient + gentle delayed vibrato) in Concert B♭ (writtenMidi - 2 @ 442/440 Hz).
 * - Crisp hand-clap & woodblock reference rhythm voices for rhythm-only etudes.
 * - Upbeat Pretty Cure-inspired Concert B♭ backing-track groove (sparkly FM bell/chime
 *   arpeggio, pop-march bass, light snare/hi-hat) with -18 dB mic ducking.
 * - Disappearing Metronome supporting audible/silent bar cycles and a 220 Hz soft-thud
 *   speaker mode that stays outside the 1–8 kHz clap detector band.
 *
 * 100% SSR-safe: never accesses window or AudioContext at module evaluation time.
 */

export type TuningReferenceHz = 442 | 440;
export type MeterSignature = '4/4' | '3/4' | '2/4' | '6/8';
export type MetronomeSoundMode = 'low-thud' | 'woodblock';
export type DynamicMarking = 'p' | 'mp' | 'mf' | 'f' | 'accent';

export interface TrumpetNoteOptions {
  /** Velocity in [0, 1] or musical dynamic marking (default 'mf'). */
  dynamic?: DynamicMarking | number;
  /** Articulation style (default 'normal'). */
  articulation?: 'normal' | 'staccato' | 'tenuto' | 'slurred' | 'accent';
  /** Concert tuning reference in Hz (default 442). */
  a4Hz?: TuningReferenceHz;
  /** Instrument transposition in semitones (default -2 for B♭ trumpet). */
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
  /** 0-based bar index to select chord from the 4-bar Concert B♭ progression. */
  barIndex: number;
  /** Start time in AudioContext seconds. */
  startTime: number;
  /** Tempo in beats per minute (quarter note for 4/4, 3/4, 2/4; dotted-quarter for 6/8). */
  bpm: number;
  /** Meter signature (default '4/4'). */
  meter?: MeterSignature;
  /** Concert tuning reference in Hz (default 442). */
  a4Hz?: TuningReferenceHz;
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
 * Procedural Web Audio synthesizer managing trumpet, rhythm reference,
 * Concert B♭ backing track, and Disappearing Metronome voices.
 */
export class OnpuSynth {
  private readonly ctx: AudioContext;
  private readonly masterGain: GainNode;
  private readonly trumpetBus: GainNode;
  private readonly backingBus: GainNode;
  private readonly metronomeBus: GainNode;
  private readonly trumpetWave: PeriodicWave;
  private readonly noiseBuffer: AudioBuffer;
  private a4Hz: TuningReferenceHz;

  constructor(audioContext: AudioContext, options: { a4Hz?: TuningReferenceHz } = {}) {
    this.ctx = audioContext;
    this.a4Hz = options.a4Hz ?? 442;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.85;
    this.masterGain.connect(this.ctx.destination);

    this.trumpetBus = this.ctx.createGain();
    this.trumpetBus.gain.value = 0.72;
    this.trumpetBus.connect(this.masterGain);

    this.backingBus = this.ctx.createGain();
    this.backingBus.gain.value = 0.45;
    this.backingBus.connect(this.masterGain);

    this.metronomeBus = this.ctx.createGain();
    this.metronomeBus.gain.value = 0.75;
    this.metronomeBus.connect(this.masterGain);

    this.trumpetWave = this.buildTrumpetPeriodicWave();
    this.noiseBuffer = this.buildNoiseBuffer(0.5);
  }

  get audioContext(): AudioContext {
    return this.ctx;
  }

  setTuningReference(a4Hz: TuningReferenceHz): void {
    this.a4Hz = a4Hz;
  }

  getTuningReference(): TuningReferenceHz {
    return this.a4Hz;
  }

  setMasterVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.masterGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.02);
  }

  /**
   * Duck the backing track by -18 dB when the microphone is actively recording
   * so acoustic bleed never masks the student's trumpet or claps.
   */
  setBackingDucking(ducked: boolean): void {
    const target = ducked ? 0.45 * 10 ** (-18 / 20) : 0.45;
    this.backingBus.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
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
    const osc = this.ctx.createOscillator();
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
      vibOsc = this.ctx.createOscillator();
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
      const breath = this.ctx.createBufferSource();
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
   * Play a crisp multi-tap procedural hand-clap reference sound for rhythm etudes.
   */
  playReferenceClap(startTime: number, dynamic: DynamicMarking | number = 'mf'): void {
    const level = resolveDynamicGain(dynamic);
    const tapOffsets = [0, 0.009, 0.018];

    for (let i = 0; i < tapOffsets.length; i++) {
      const t = startTime + (tapOffsets[i] ?? 0);
      const isFinal = i === tapOffsets.length - 1;
      const src = this.ctx.createBufferSource();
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
    const osc = this.ctx.createOscillator();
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
    const osc = this.ctx.createOscillator();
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

    const includeSparkle = options.includeSparkle ?? true;
    const includeBass = options.includeBass ?? true;
    const includeDrums = options.includeDrums ?? true;

    // 1. Pop-march bassline
    if (includeBass) {
      if (meter === '3/4') {
        this.playPopBass(chord.bassRoot, options.startTime, beatSec * 0.85, a4Hz, 0.72);
        this.playPopBass(chord.bassFifth, options.startTime + beatSec, beatSec * 0.55, a4Hz, 0.45);
        this.playPopBass(
          chord.bassFifth,
          options.startTime + beatSec * 2,
          beatSec * 0.55,
          a4Hz,
          0.42,
        );
      } else if (meter === '6/8') {
        this.playPopBass(chord.bassRoot, options.startTime, beatSec * 0.75, a4Hz, 0.72);
        this.playPopBass(chord.bassFifth, options.startTime + beatSec, beatSec * 0.75, a4Hz, 0.58);
      } else {
        for (let b = 0; b < beatsPerBar; b++) {
          const midi = b % 2 === 0 ? chord.bassRoot : chord.bassFifth;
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
        const arpMidi = chord.arpeggio[s % chord.arpeggio.length] ?? 70;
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

  private playSparkleBell(
    midi: number,
    startTime: number,
    durationSec: number,
    a4Hz: number,
    gainLevel: number,
  ): void {
    const carrierFreq = midiToHz(midi, a4Hz);
    const carrier = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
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
    const osc = this.ctx.createOscillator();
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
    const src = this.ctx.createBufferSource();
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
    const src = this.ctx.createBufferSource();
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
