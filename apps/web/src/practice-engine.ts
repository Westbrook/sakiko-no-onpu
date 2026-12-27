import {
  type AnalysisWorkletMessage,
  type MeterSignature as AudioMeterSignature,
  ClapLatencyCalibrator,
  createAnalysisWorkletNode,
  createDefaultTakeBackend,
  getInstrumentDspProfile,
  MicCaptureError,
  type MicErrorCode,
  type MicStreamHandle,
  OnpuSynth,
  requestRawMicStream,
  type StarPopIndex,
  type StarRating,
  TakeRecorder,
  TakeStorage,
} from '@sakiko/audio';
import {
  type BuiltInAiCoachAdapter,
  buildScoreTimeline,
  type CoachingMessage,
  centsBetweenFrequencies,
  concertMidiToFrequency,
  type DetectedOnset,
  type DetectedPitchFrame,
  type ExerciseSpec,
  evaluateTake,
  generateEnhancedCoachingMessage,
  getInstrumentProfile,
  type InstrumentId,
  type Locale,
  type PracticeModality,
  type ScoreTimelineEvent,
  type SessionDiagnostics,
} from '@sakiko/pedagogy';
import { generateUuidV7 } from './repository.ts';

export type TransportPhase =
  'idle' | 'listening' | 'paused' | 'warming-up' | 'counting-in' | 'recording' | 'calibrating';

export interface LivePracticeTelemetry {
  readonly phase: TransportPhase;
  readonly playheadBeat: number;
  readonly totalBeats: number;
  readonly countInBeat: number;
  readonly isSilentBar: boolean;
  readonly micLevel: number;
  readonly lastDynamic: '' | 'p' | 'mf' | 'f';
  readonly lastPadFeedback: '' | 'hit' | 'early' | 'late' | 'rest-error';
  readonly detectedHz: number | null;
  readonly centsOffset: number | null;
  readonly clarity: number;
  readonly stabilityProgress: number;
  readonly targetWrittenMidi: number | null;
  readonly micErrorCode: MicErrorCode | null;
  readonly micActive: boolean;
  readonly comboCount: number;
  readonly maxCombo: number;
  readonly feverActive: boolean;
  readonly playingMeasureIndex: number | null;
  readonly playingRecordingId: string | null;
  readonly metronomePulse: boolean;
  readonly metronomeDownbeat: boolean;
}

export interface CompletedTakeResult {
  readonly diagnostics: SessionDiagnostics;
  readonly coaching: CoachingMessage;
  readonly recordingId?: string;
  readonly maxCombo: number;
}

export interface StartTakeOptions {
  readonly exercise: ExerciseSpec;
  readonly modality: PracticeModality;
  readonly tempoScale: number;
  readonly concertPitchHz: 442 | 440;
  readonly metronomeEnabled: boolean;
  readonly disappearingMetronome: boolean;
  readonly locale: Locale;
  readonly calibratedLatencyMs: number;
  readonly retryCount: number;
  readonly usedSubdivisionAssist: boolean;
  readonly useMic: boolean;
  readonly showFingerings?: boolean;
  readonly instrument?: InstrumentId;
}

function resolveExerciseTranspose(
  exercise: ExerciseSpec,
  instrument: InstrumentId = 'trumpet',
): number {
  if (exercise.staffNotation === 'rhythm') return 0;
  return getInstrumentProfile(instrument).transposeSemitones;
}

interface BuiltInLanguageModelSession {
  prompt(input: string): Promise<string>;
  destroy?: () => void;
}

interface BuiltInLanguageModelGlobal {
  availability?: () => Promise<string>;
  create?: (options?: { systemPrompt?: string }) => Promise<BuiltInLanguageModelSession>;
}

/**
 * Optional progressive-enhancement adapter for Chromium's on-device `LanguageModel`.
 * Never used for grading or scoring; falls back deterministically if unavailable.
 */
function createChromiumBuiltInAiAdapter(showFingerings = true): BuiltInAiCoachAdapter {
  const getApi = (): BuiltInLanguageModelGlobal | null => {
    const g = globalThis as unknown as { LanguageModel?: BuiltInLanguageModelGlobal };
    return g.LanguageModel ?? null;
  };

  return {
    async isAvailable(): Promise<boolean> {
      const api = getApi();
      if (!api || typeof api.availability !== 'function' || typeof api.create !== 'function') {
        return false;
      }
      try {
        const status = await api.availability();
        return status === 'available' || status === 'readily';
      } catch {
        return false;
      }
    },

    async rewriteSummary(
      diagnostics: SessionDiagnostics,
      fallback: CoachingMessage,
      locale: Locale,
    ): Promise<string | null> {
      const api = getApi();
      if (!api || typeof api.create !== 'function') return null;

      let session: BuiltInLanguageModelSession | null = null;
      try {
        const systemPrompt =
          locale === 'ja'
            ? showFingerings
              ? 'あなたは小学校6年生の金管バンドのやさしい先輩です。1〜2文で短くあたたかく励ましてください。採点結果の数字や音楽用語は変えないでください。'
              : 'あなたは小学校6年生の金管バンドのやさしい先輩です。1〜2文で短くあたたかく励ましてください。採点結果の数字や音楽用語は変えず、運指番号やピストン番号（0、1-2、1-3、開放、運指、ピストンなど）は絶対に書かないでください。'
            : showFingerings
              ? 'You are a warm, encouraging band senpai coaching a 6th-grade music student. Reply in 1-2 short, upbeat sentences without changing any facts.'
              : 'You are a warm, encouraging band senpai coaching a 6th-grade music student. Reply in 1-2 short, upbeat sentences without changing any facts. Never mention trumpet valve numbers, fingerings, or pistons (such as 0, 1-2, 1-3, open, or valves).';

        session = await api.create({ systemPrompt });

        const prompt =
          locale === 'ja'
            ? showFingerings
              ? `精度${Math.round(diagnostics.accuracyScore * 100)}%、主なポイント: ${diagnostics.primaryIssue ?? 'steady-pulse'}。元のアドバイス「${fallback.advice.ja}」を自然に言い換えてください。`
              : `精度${Math.round(diagnostics.accuracyScore * 100)}%、主なポイント: ${diagnostics.primaryIssue ?? 'steady-pulse'}。運指番号やピストン番号には触れずに、元のアドバイス「${fallback.advice.ja}」を自然に言い換えてください。`
            : showFingerings
              ? `Accuracy ${Math.round(diagnostics.accuracyScore * 100)}%, focus: ${diagnostics.primaryIssue ?? 'steady-pulse'}. Warmly rephrase: "${fallback.advice.en}"`
              : `Accuracy ${Math.round(diagnostics.accuracyScore * 100)}%, focus: ${diagnostics.primaryIssue ?? 'steady-pulse'}. Warmly rephrase without mentioning any valve numbers or fingerings: "${fallback.advice.en}"`;

        const result = await Promise.race<string | null>([
          session.prompt(prompt),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 1600)),
        ]);
        return result;
      } catch {
        return null;
      } finally {
        session?.destroy?.();
      }
    },
  };
}

function toAudioMeter(beats: number, beatType: 2 | 4 | 8): AudioMeterSignature {
  const key = `${beats}/${beatType}`;
  if (key === '3/4' || key === '2/4' || key === '6/8') return key;
  return '4/4';
}

function normalizeDynamicToLabel(dynamic?: string): 'p' | 'mf' | 'f' {
  if (dynamic === 'p' || dynamic === 'pp') return 'p';
  if (dynamic === 'f' || dynamic === 'ff' || dynamic === 'accent') return 'f';
  return 'mf';
}

/**
 * Client-side Web Audio + DSP + Scoring session controller.
 * 100% SSR-safe: never accesses AudioContext, window, or navigator until methods are called.
 */
export class PracticeSessionEngine {
  private audioCtx: AudioContext | null = null;
  private synth: OnpuSynth | null = null;
  private takeStoragePromise: Promise<TakeStorage> | null = null;

  private micHandle: MicStreamHandle | null = null;
  private micSourceNode: MediaStreamAudioSourceNode | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private takeRecorder: TakeRecorder | null = null;

  private rafId: number | null = null;
  private activeTimeline: readonly ScoreTimelineEvent[] = [];
  private activeOptions: StartTakeOptions | null = null;
  private takeOriginPerfMs = 0;
  private pausedAtPerfMs: number | null = null;
  private playheadStartBeat = 0;
  private playheadEndBeat = 4;
  private countInBeats = 4;
  private activeMeasurePreview = false;
  private effectiveBpm = 100;

  private activeRecordingAudio: HTMLAudioElement | null = null;
  private activeRecordingUrl: string | null = null;
  private activeRecordingId: string | null = null;

  private detectedOnsets: DetectedOnset[] = [];
  private detectedPitchFrames: DetectedPitchFrame[] = [];
  private pendingPadDownMs: number | null = null;
  private steadyFrames = 0;
  private countInRmsSamples: number[] = [];
  private adaptiveNoiseFloorDb = -48;
  private scheduledMetronomeClickMs: number[] = [];
  private calibrationTimerIds: number[] = [];
  private micReadyResolver: (() => void) | null = null;
  private sfxEnabled = true;
  private comboCount = 0;
  private maxCombo = 0;

  private telemetry: LivePracticeTelemetry = {
    phase: 'idle',
    playheadBeat: -1,
    totalBeats: 4,
    countInBeat: 0,
    isSilentBar: false,
    micLevel: 0,
    lastDynamic: '',
    lastPadFeedback: '',
    detectedHz: null,
    centsOffset: null,
    clarity: 0,
    stabilityProgress: 0,
    targetWrittenMidi: null,
    micErrorCode: null,
    micActive: false,
    comboCount: 0,
    maxCombo: 0,
    feverActive: false,
    playingMeasureIndex: null,
    playingRecordingId: null,
    metronomePulse: false,
    metronomeDownbeat: false,
  };

  private readonly onTelemetry: (t: LivePracticeTelemetry) => void;
  private readonly onAutoComplete?: (result: CompletedTakeResult) => void;

  constructor(
    onTelemetry: (t: LivePracticeTelemetry) => void,
    onAutoComplete?: (result: CompletedTakeResult) => void,
  ) {
    this.onTelemetry = onTelemetry;
    this.onAutoComplete = onAutoComplete;
  }

  getTelemetry(): LivePracticeTelemetry {
    return this.telemetry;
  }

  getActiveTimeline(): readonly ScoreTimelineEvent[] {
    return this.activeTimeline;
  }

  private audioLevels: { playback: number; backing: number; metronome: number; sfx: number } = {
    playback: 1,
    backing: 1,
    metronome: 1,
    sfx: 1,
  };

  setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    this.synth?.setSfxEnabled(enabled);
  }

  isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  setAudioLevels(
    levels: Partial<{ playback: number; backing: number; metronome: number; sfx: number }>,
  ): void {
    this.audioLevels = { ...this.audioLevels, ...levels };
    if (this.synth && typeof this.synth.setChannelLevels === 'function') {
      this.synth.setChannelLevels(this.audioLevels);
    }
  }

  private emit(patch: Partial<LivePracticeTelemetry>): void {
    this.telemetry = { ...this.telemetry, ...patch };
    this.onTelemetry(this.telemetry);
  }

  private getTakeStorage(): Promise<TakeStorage> {
    if (!this.takeStoragePromise) {
      this.takeStoragePromise = createDefaultTakeBackend().then(
        (backend) => new TakeStorage(backend),
      );
    }
    return this.takeStoragePromise;
  }

  private async ensureAudio(
    concertPitchHz: 442 | 440,
  ): Promise<{ ctx: AudioContext; synth: OnpuSynth } | null> {
    if (!this.audioCtx) {
      if (typeof globalThis.AudioContext === 'undefined') return null;
      this.audioCtx = new AudioContext();
      this.synth = new OnpuSynth(this.audioCtx, {
        a4Hz: concertPitchHz,
        sfxEnabled: this.sfxEnabled,
      });
      this.synth.setChannelLevels(this.audioLevels);
    }
    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }
    this.synth?.setTuningReference(concertPitchHz);
    this.synth?.setSfxEnabled(this.sfxEnabled);
    return this.synth ? { ctx: this.audioCtx, synth: this.synth } : null;
  }

  /**
   * Play a subtle tactile candy pop when navigating map nodes or pressing action buttons.
   */
  async playButtonPop(concertPitchHz: 442 | 440 = 442): Promise<void> {
    if (!this.sfxEnabled) return;
    const audio = await this.ensureAudio(concertPitchHz);
    if (!audio) return;
    audio.synth.playButtonPop();
  }

  /**
   * Play Angry Birds-style sequential star pop-in chimes followed by a Concert B♭ victory fanfare.
   */
  async playStarCelebration(stars: StarRating, concertPitchHz: 442 | 440 = 442): Promise<void> {
    if (!this.sfxEnabled) return;
    const audio = await this.ensureAudio(concertPitchHz);
    if (!audio) return;
    const base = audio.ctx.currentTime + 0.04;
    for (let i = 1; i <= stars; i += 1) {
      audio.synth.playStarPop(i as StarPopIndex, base + (i - 1) * 0.14);
    }
    audio.synth.playVictoryFanfare(stars, base + stars * 0.14 + 0.06);
  }

  /**
   * Play a soft preview note when a fingering/string/solfège tile is touched.
   */
  async playMutedPreview(
    writtenMidi: number,
    concertPitchHz: 442 | 440,
    instrument: InstrumentId = 'trumpet',
  ): Promise<void> {
    const audio = await this.ensureAudio(concertPitchHz);
    if (!audio) return;
    const transpose = getInstrumentProfile(instrument).transposeSemitones;
    if (typeof audio.synth.playInstrumentNote === 'function') {
      audio.synth.playInstrumentNote(instrument, writtenMidi, audio.ctx.currentTime + 0.01, 0.34, {
        dynamic: 'p',
        a4Hz: concertPitchHz,
        transposeSemitones: transpose,
      });
    } else {
      audio.synth.playTrumpetNote(writtenMidi, audio.ctx.currentTime + 0.01, 0.28, {
        dynamic: 'p',
        a4Hz: concertPitchHz,
        transposeSemitones: transpose,
      });
    }
  }

  /**
   * Stop any currently playing saved recording and revoke its object URL cleanly.
   */
  stopSavedRecording(): void {
    const audioEl = this.activeRecordingAudio;
    const url = this.activeRecordingUrl;
    this.activeRecordingAudio = null;
    this.activeRecordingUrl = null;
    this.activeRecordingId = null;

    if (audioEl) {
      audioEl.onended = null;
      audioEl.onerror = null;
      try {
        audioEl.pause();
        audioEl.currentTime = 0;
      } catch {
        // ignore audio stop errors in non-DOM/mock environments
      }
    }
    if (url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(url);
    }
    if (this.telemetry.playingRecordingId !== null) {
      this.emit({ playingRecordingId: null });
    }
  }

  /**
   * Play or toggle off a saved Keepsake recording by ID if available in OPFS/IndexedDB.
   * Returns `true` when playback started, or `false` when toggled off / unavailable.
   */
  async playSavedRecording(recordingId: string): Promise<boolean> {
    if (this.activeRecordingId === recordingId && this.activeRecordingAudio) {
      this.stopSavedRecording();
      return false;
    }

    this.stop();

    if (typeof globalThis.Audio === 'undefined' || typeof URL === 'undefined') return false;
    const storage = await this.getTakeStorage();
    const blob = await storage.getTakeBlob(recordingId);
    if (!blob) return false;

    const url = URL.createObjectURL(blob);
    const audioEl = new Audio(url);
    this.activeRecordingAudio = audioEl;
    this.activeRecordingUrl = url;
    this.activeRecordingId = recordingId;

    const cleanup = (): void => {
      if (this.activeRecordingAudio === audioEl) {
        this.stopSavedRecording();
      } else if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(url);
      }
    };

    audioEl.onended = cleanup;
    audioEl.onerror = cleanup;

    try {
      await audioEl.play();
    } catch {
      cleanup();
      return false;
    }

    this.emit({ playingRecordingId: recordingId });
    return true;
  }

  /**
   * Play reference audio (Listen step) with live playhead tracking.
   */
  async playReference(
    exercise: ExerciseSpec,
    options: {
      tempoScale: number;
      concertPitchHz: 442 | 440;
      metronomeEnabled: boolean;
      disappearingMetronome: boolean;
      instrument?: InstrumentId;
    },
  ): Promise<void> {
    this.stop();

    const instrument = options.instrument ?? 'trumpet';
    const transposeSemitones = resolveExerciseTranspose(exercise, instrument);
    const effectiveBpm = Math.max(48, Math.round(exercise.tempoBpm * options.tempoScale));
    const timeline = buildScoreTimeline(exercise.scoreHtml, {
      tempoBpm: effectiveBpm,
      transposeSemitones,
      disappearingMetronome: options.disappearingMetronome
        ? (exercise.disappearingMetronome ?? { audibleBars: 2, silentBars: 2 })
        : undefined,
    });
    const lastEv = timeline[timeline.length - 1];
    const totalBeats = lastEv ? lastEv.onsetBeats + lastEv.durationBeats : exercise.meter.beats * 4;
    const beatsPerBar = exercise.meter.beats;
    const beatSec = 60 / effectiveBpm;

    this.activeTimeline = timeline;
    this.playheadStartBeat = 0;
    this.playheadEndBeat = totalBeats;
    this.countInBeats = beatsPerBar;
    this.activeMeasurePreview = false;
    this.effectiveBpm = effectiveBpm;

    const audio = await this.ensureAudio(options.concertPitchHz);
    if (audio) {
      const { ctx, synth } = audio;
      synth.setBackingDucking(false);
      const startAudioTime = ctx.currentTime + 0.08;
      const countInSec = beatsPerBar * beatSec;

      // 1-bar count-in
      for (let b = 0; b < beatsPerBar; b += 1) {
        synth.playWoodblock(startAudioTime + b * beatSec, b === 0, 'mf');
      }

      // Schedule backing + metronome bars
      const totalBars = Math.max(1, Math.ceil(totalBeats / beatsPerBar));
      const audioMeter = toAudioMeter(exercise.meter.beats, exercise.meter.beatType);
      for (let bar = 0; bar < totalBars; bar += 1) {
        const barStart = startAudioTime + countInSec + bar * beatsPerBar * beatSec;
        if (options.metronomeEnabled) {
          synth.scheduleMetronomeBar(bar, barStart, effectiveBpm, audioMeter, {
            audibleBars: options.disappearingMetronome
              ? (exercise.disappearingMetronome?.audibleBars ?? 2)
              : 100,
            silentBars: options.disappearingMetronome
              ? (exercise.disappearingMetronome?.silentBars ?? 2)
              : 0,
            soundMode: exercise.staffNotation === 'rhythm' ? 'low-thud' : 'woodblock',
          });
        }
        if (exercise.staffNotation === 'treble') {
          synth.scheduleBackingBar({
            barIndex: bar,
            startTime: barStart,
            bpm: effectiveBpm,
            meter: audioMeter,
            a4Hz: options.concertPitchHz,
            transposeSemitones,
            includeSparkle: true,
            includeBass: true,
            includeDrums: true,
          });
        }
      }

      // Schedule melody or reference claps
      for (const ev of timeline) {
        if (ev.kind === 'rest' || ev.isTiedContinuation) continue;
        const evTime = startAudioTime + countInSec + ev.onsetMs / 1000;
        const dyn = normalizeDynamicToLabel(ev.dynamic);
        if (ev.kind === 'note' && ev.writtenMidi !== undefined) {
          const noteOpts = {
            dynamic: dyn,
            articulation:
              ev.articulation === 'staccato' ||
              ev.articulation === 'tenuto' ||
              ev.articulation === 'accent'
                ? ev.articulation
                : ('normal' as const),
            a4Hz: options.concertPitchHz,
            transposeSemitones,
          };
          if (typeof synth.playInstrumentNote === 'function') {
            synth.playInstrumentNote(
              instrument,
              ev.writtenMidi,
              evTime,
              ev.durationMs / 1000,
              noteOpts,
            );
          } else {
            synth.playTrumpetNote(ev.writtenMidi, evTime, ev.durationMs / 1000, noteOpts);
          }
        } else {
          synth.playReferenceClap(evTime, dyn);
        }
      }
    }

    const perfStart = performance.now() + 80;
    const countInMs = beatsPerBar * beatSec * 1000;
    this.takeOriginPerfMs = perfStart + countInMs;

    this.emit({
      phase: 'listening',
      playheadBeat: -1,
      totalBeats,
      countInBeat: 1,
      isSilentBar: false,
      playingMeasureIndex: null,
    });

    this.startPlayheadLoop('listening', false);
  }

  /**
   * Play a crisp 1-bar model preview for the first pass of a single measure,
   * with a 2-beat woodblock/low-thud lead-in and playhead animated strictly across
   * that measure's beat range on the full score timeline.
   */
  async playMeasureReference(
    exercise: ExerciseSpec,
    measureIndex: number,
    options: {
      tempoScale: number;
      concertPitchHz: 442 | 440;
      metronomeEnabled: boolean;
      instrument?: InstrumentId;
    },
  ): Promise<void> {
    this.stop();

    const instrument = options.instrument ?? 'trumpet';
    const transposeSemitones = resolveExerciseTranspose(exercise, instrument);
    const effectiveBpm = Math.max(48, Math.round(exercise.tempoBpm * options.tempoScale));
    const timeline = buildScoreTimeline(exercise.scoreHtml, {
      tempoBpm: effectiveBpm,
      transposeSemitones,
    });
    const firstMatch = timeline.find((ev) => ev.measureIndex === measureIndex);
    if (!firstMatch) return;

    const firstExpandedMeasure = firstMatch.expandedMeasureIndex;
    const measureEvents = timeline.filter(
      (ev) => ev.measureIndex === measureIndex && ev.expandedMeasureIndex === firstExpandedMeasure,
    );
    if (measureEvents.length === 0) return;

    const firstEv = measureEvents[0];
    const lastMeasureEv = measureEvents[measureEvents.length - 1];
    const lastTimelineEv = timeline[timeline.length - 1];
    const fullTotalBeats = lastTimelineEv
      ? lastTimelineEv.onsetBeats + lastTimelineEv.durationBeats
      : exercise.meter.beats * 4;

    const measureStartBeat = firstEv.onsetBeats;
    const measureEndBeat = lastMeasureEv.onsetBeats + lastMeasureEv.durationBeats;
    const measureStartMs = firstEv.onsetMs;
    const leadInBeats = 2;
    const beatSec = 60 / effectiveBpm;

    this.activeTimeline = timeline;
    this.playheadStartBeat = measureStartBeat;
    this.playheadEndBeat = measureEndBeat;
    this.countInBeats = leadInBeats;
    this.activeMeasurePreview = true;
    this.effectiveBpm = effectiveBpm;

    const audio = await this.ensureAudio(options.concertPitchHz);
    if (audio) {
      const { ctx, synth } = audio;
      synth.setBackingDucking(false);
      const startAudioTime = ctx.currentTime + 0.08;
      const leadInSec = leadInBeats * beatSec;

      // Crisp 2-beat woodblock/low-thud lead-in
      for (let b = 0; b < leadInBeats; b += 1) {
        if (exercise.staffNotation === 'rhythm') {
          synth.playLowThudPulse(startAudioTime + b * beatSec, b === 0);
        } else {
          synth.playWoodblock(startAudioTime + b * beatSec, b === 0, 'mf');
        }
      }

      // Optional single-measure metronome pulse
      if (options.metronomeEnabled) {
        const audioMeter = toAudioMeter(exercise.meter.beats, exercise.meter.beatType);
        synth.scheduleMetronomeBar(0, startAudioTime + leadInSec, effectiveBpm, audioMeter, {
          audibleBars: 100,
          silentBars: 0,
          soundMode: exercise.staffNotation === 'rhythm' ? 'low-thud' : 'woodblock',
        });
      }

      // Schedule ONLY this measure's notes or reference claps
      for (const ev of measureEvents) {
        if (ev.kind === 'rest' || ev.isTiedContinuation) continue;
        const offsetSec = Math.max(0, (ev.onsetMs - measureStartMs) / 1000);
        const evTime = startAudioTime + leadInSec + offsetSec;
        const dyn = normalizeDynamicToLabel(ev.dynamic);
        if (ev.kind === 'note' && ev.writtenMidi !== undefined) {
          const noteOpts = {
            dynamic: dyn,
            articulation:
              ev.articulation === 'staccato' ||
              ev.articulation === 'tenuto' ||
              ev.articulation === 'accent'
                ? ev.articulation
                : ('normal' as const),
            a4Hz: options.concertPitchHz,
            transposeSemitones,
          };
          if (typeof synth.playInstrumentNote === 'function') {
            synth.playInstrumentNote(
              instrument,
              ev.writtenMidi,
              evTime,
              ev.durationMs / 1000,
              noteOpts,
            );
          } else {
            synth.playTrumpetNote(ev.writtenMidi, evTime, ev.durationMs / 1000, noteOpts);
          }
        } else {
          synth.playReferenceClap(evTime, dyn);
        }
      }
    }

    const perfStart = performance.now() + 80;
    const leadInMs = leadInBeats * beatSec * 1000;
    this.takeOriginPerfMs = perfStart + leadInMs;

    this.emit({
      phase: 'listening',
      playheadBeat: measureStartBeat,
      totalBeats: fullTotalBeats,
      countInBeat: 1,
      isSilentBar: false,
      playingMeasureIndex: measureIndex,
    });

    this.startPlayheadLoop('listening', false);
  }

  /**
   * Pause active reference playback without losing playhead position.
   */
  pauseReference(): void {
    if (this.telemetry.phase !== 'listening') return;
    if (this.rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.pausedAtPerfMs = performance.now();
    if (this.audioCtx && typeof this.audioCtx.suspend === 'function') {
      void this.audioCtx.suspend().catch(() => {});
    }
    this.emit({ phase: 'paused', metronomePulse: false, metronomeDownbeat: false });
  }

  /**
   * Resume paused reference playback from the exact paused beat.
   */
  resumeReference(): void {
    if (this.telemetry.phase !== 'paused') return;
    const pausedDuration =
      this.pausedAtPerfMs !== null ? Math.max(0, performance.now() - this.pausedAtPerfMs) : 0;
    this.takeOriginPerfMs += pausedDuration;
    this.pausedAtPerfMs = null;
    if (this.audioCtx && typeof this.audioCtx.resume === 'function') {
      void this.audioCtx.resume().catch(() => {});
    }
    this.emit({ phase: 'listening' });
    this.startPlayheadLoop('listening', false);
  }

  /**
   * Begin a scored practice take (Clap & Read or Instrument Mic).
   */
  async startTake(options: StartTakeOptions): Promise<void> {
    this.stop();
    this.activeOptions = options;
    this.detectedOnsets = [];
    this.detectedPitchFrames = [];
    this.pendingPadDownMs = null;
    this.steadyFrames = 0;

    const instrument = options.instrument ?? 'trumpet';
    const transposeSemitones = resolveExerciseTranspose(options.exercise, instrument);
    const effectiveBpm = Math.max(48, Math.round(options.exercise.tempoBpm * options.tempoScale));
    const timeline = buildScoreTimeline(options.exercise.scoreHtml, {
      tempoBpm: effectiveBpm,
      transposeSemitones,
      disappearingMetronome: options.disappearingMetronome
        ? (options.exercise.disappearingMetronome ?? { audibleBars: 2, silentBars: 2 })
        : undefined,
    });
    const lastEv = timeline[timeline.length - 1];
    const totalBeats = lastEv
      ? lastEv.onsetBeats + lastEv.durationBeats
      : options.exercise.meter.beats * 4;
    const beatsPerBar = options.exercise.meter.beats;
    const beatSec = 60 / effectiveBpm;

    this.activeTimeline = timeline;
    this.playheadStartBeat = 0;
    this.playheadEndBeat = totalBeats;
    this.countInBeats = beatsPerBar;
    this.activeMeasurePreview = false;
    this.effectiveBpm = effectiveBpm;

    let micActive = false;
    let micErrorCode: MicErrorCode | null = null;
    this.countInRmsSamples = [];
    this.adaptiveNoiseFloorDb = -48;
    this.scheduledMetronomeClickMs = [];

    const audio = await this.ensureAudio(options.concertPitchHz);
    const dspProfile = getInstrumentDspProfile(instrument);

    // Emit warming-up while initializing mic/worklet and waking audio hardware
    this.emit({
      phase: 'warming-up',
      playheadBeat: -1,
      totalBeats,
      countInBeat: 0,
      isSilentBar: false,
      micActive: false,
      micErrorCode: null,
      lastPadFeedback: '',
      lastDynamic: '',
      detectedHz: null,
      centsOffset: null,
      clarity: 0,
      stabilityProgress: 0,
      comboCount: 0,
      maxCombo: 0,
      feverActive: false,
    });

    // Attempt raw microphone setup for mic-enabled modalities; fall back gracefully to pad/keyboard
    if (options.useMic && audio) {
      try {
        this.micHandle = await requestRawMicStream();
        const analysisMode = options.modality === 'trumpet-mic' ? 'trumpet-mic' : 'clap-read';
        const node = await createAnalysisWorkletNode(audio.ctx, {
          mode: analysisMode,
          trumpetOptions: {
            minFreqHz: dspProfile.minFreqHz,
            maxFreqHz: dspProfile.maxFreqHz,
            clarityThreshold: dspProfile.clarityThreshold,
            silenceThresholdDb: dspProfile.silenceThresholdDb,
            tongueFluxThresholdDb: dspProfile.tongueFluxThresholdDb,
            pitchMedianWindow: dspProfile.pitchMedianWindow,
          },
        });
        node.port.onmessage = (event: MessageEvent<AnalysisWorkletMessage>) => {
          this.handleWorkletMessage(event.data);
        };
        this.workletNode = node;
        this.micSourceNode = audio.ctx.createMediaStreamSource(this.micHandle.stream);
        this.micSourceNode.connect(node);

        // Start TakeRecorder BEFORE count-in so the saved recording always includes the count-off
        this.takeRecorder = new TakeRecorder();
        this.takeRecorder.start(this.micHandle.stream);
        micActive = true;
      } catch (err) {
        micErrorCode = err instanceof MicCaptureError ? err.code : 'unknown';
        this.teardownMic();
      }
    }

    // Play a gentle pre-roll "Ready Tone" to wake up output hardware (speakers/Bluetooth/OS HAL)
    // and wait briefly for the first live worklet frame so neither mic nor metronome starts late.
    if (audio) {
      const readyToneHz =
        instrument === 'trumpet'
          ? concertMidiToFrequency(58, options.concertPitchHz) // Concert Bb3
          : instrument === 'trombone'
            ? concertMidiToFrequency(46, options.concertPitchHz) // Concert Bb2
            : concertMidiToFrequency(60, options.concertPitchHz); // Concert C4
      if (typeof audio.synth.playReadyTone === 'function') {
        audio.synth.playReadyTone(audio.ctx.currentTime + 0.02, readyToneHz);
      }
    }

    if (micActive) {
      await this.waitForMicWarmup(300);
    }

    // Abort cleanly if stop() was called while awaiting mic permissions or warm-up
    if (this.activeOptions !== options) {
      return;
    }

    let leadInMs = 220;
    if (audio) {
      const { ctx, synth } = audio;
      synth.setBackingDucking(micActive);
      const outputLatencySec =
        typeof (ctx as AudioContext & { outputLatency?: number }).outputLatency === 'number'
          ? Math.max(0, (ctx as AudioContext & { outputLatency?: number }).outputLatency ?? 0)
          : 0;
      const scheduleLeadSec = 0.22 + Math.min(0.18, outputLatencySec);
      const nowAudioSec = ctx.currentTime;
      const startAudioTime = nowAudioSec + scheduleLeadSec;
      const countInSec = beatsPerBar * beatSec;
      leadInMs = (startAudioTime - nowAudioSec) * 1000;

      for (let b = 0; b < beatsPerBar; b += 1) {
        const clickTime = startAudioTime + b * beatSec;
        if (options.modality === 'clap-read') {
          synth.playLowThudPulse(clickTime, b === 0);
        } else {
          synth.playWoodblock(clickTime, b === 0, 'mf');
        }
        // Track count-in clicks at negative relativeMs for beat-1 pre-roll bleed rejection
        this.scheduledMetronomeClickMs.push((clickTime - (startAudioTime + countInSec)) * 1000);
      }

      const totalBars = Math.max(1, Math.ceil(totalBeats / beatsPerBar));
      const audioMeter = toAudioMeter(
        options.exercise.meter.beats,
        options.exercise.meter.beatType,
      );

      for (let bar = 0; bar < totalBars; bar += 1) {
        const barStart = startAudioTime + countInSec + bar * beatsPerBar * beatSec;
        if (options.metronomeEnabled) {
          const clicks = synth.scheduleMetronomeBar(bar, barStart, effectiveBpm, audioMeter, {
            audibleBars: options.disappearingMetronome
              ? (options.exercise.disappearingMetronome?.audibleBars ?? 2)
              : 100,
            silentBars: options.disappearingMetronome
              ? (options.exercise.disappearingMetronome?.silentBars ?? 2)
              : 0,
            soundMode: options.modality === 'clap-read' ? 'low-thud' : 'woodblock',
          });
          if (Array.isArray(clicks)) {
            for (const c of clicks) {
              if (c.isAudible) {
                const relMs = (c.scheduledTime - (startAudioTime + countInSec)) * 1000;
                if (relMs >= 0) this.scheduledMetronomeClickMs.push(relMs);
              }
            }
          }
        }
      }
    }

    const perfStart = performance.now() + leadInMs;
    const countInMs = beatsPerBar * beatSec * 1000;
    this.takeOriginPerfMs = perfStart + countInMs;

    this.emit({
      phase: 'counting-in',
      playheadBeat: -1,
      totalBeats,
      countInBeat: 1,
      isSilentBar: false,
      micActive,
      micErrorCode,
      lastPadFeedback: '',
      lastDynamic: '',
      detectedHz: null,
      centsOffset: null,
      clarity: 0,
      stabilityProgress: 0,
      comboCount: 0,
      maxCombo: 0,
      feverActive: false,
    });

    this.startPlayheadLoop('recording', true);
  }

  /**
   * Wait briefly for the AudioWorklet to emit its first live audio frame so the
   * microphone HAL is guaranteed to be streaming before beat 1 of the count-in.
   */
  private waitForMicWarmup(timeoutMs: number): Promise<void> {
    return new Promise<void>((resolve) => {
      let settled = false;
      const done = (): void => {
        if (settled) return;
        settled = true;
        this.micReadyResolver = null;
        clearTimeout(timer);
        resolve();
      };
      this.micReadyResolver = done;
      const timer = globalThis.setTimeout(done, timeoutMs);
    });
  }

  /**
   * Record a direct rhythm-pad or Spacebar press during Clap & Read.
   */
  recordPadDown(): void {
    if (
      this.pendingPadDownMs !== null &&
      (this.telemetry.phase === 'recording' || this.telemetry.phase === 'counting-in')
    ) {
      this.recordPadUp();
    }
    const nowMs = performance.now();
    const relativeMs = nowMs - this.takeOriginPerfMs;
    this.pendingPadDownMs = relativeMs;

    if (this.telemetry.phase !== 'recording' && this.telemetry.phase !== 'counting-in') {
      if (this.sfxEnabled) {
        this.synth?.playButtonPop();
      }
      this.emit({ lastPadFeedback: 'hit', lastDynamic: 'mf' });
      return;
    }

    const feedback = this.classifyInstantFeedback(relativeMs);
    const combo = this.applyComboAndSfx(feedback);
    this.emit({ lastPadFeedback: feedback, lastDynamic: 'mf', ...combo });
  }

  /**
   * Record rhythm-pad release (computes hold duration for ties/half notes/rests).
   */
  recordPadUp(): void {
    const nowMs = performance.now();
    const releaseMs = nowMs - this.takeOriginPerfMs;
    const onsetMs = this.pendingPadDownMs ?? releaseMs;
    this.pendingPadDownMs = null;

    if (this.telemetry.phase !== 'recording' && this.telemetry.phase !== 'counting-in') {
      return;
    }

    if (onsetMs < -180) {
      return;
    }

    const durationMs = Math.max(20, releaseMs - onsetMs);
    this.detectedOnsets.push({
      onsetMs,
      releaseMs,
      durationMs,
      normalizedVelocity: 1.0,
      source: 'sustain-pad',
    });
  }

  /**
   * Stop recording and deterministically score the take via @sakiko/pedagogy.
   */
  async stopAndScoreTake(): Promise<CompletedTakeResult | null> {
    const options = this.activeOptions;
    if (!options) {
      this.stop();
      return null;
    }

    // Flush any held pad press
    if (this.pendingPadDownMs !== null) {
      this.recordPadUp();
    }

    const finalMaxCombo = this.maxCombo;

    let recordingId: string | undefined;
    if (this.takeRecorder?.isRecording) {
      try {
        const result = await this.takeRecorder.stop();
        const storage = await this.getTakeStorage();
        const { saved } = await storage.saveTake({
          id: generateUuidV7(),
          blob: result.blob,
          exerciseId: options.exercise.id,
          modality: options.modality,
          durationMs: result.durationMs,
          pinned: false,
        });
        recordingId = saved.id;
      } catch {
        // Ignore recorder stop issues if stream ended early
      }
    }

    this.stop();

    const instrument = options.instrument ?? 'trumpet';
    const transposeSemitones = resolveExerciseTranspose(options.exercise, instrument);
    const diagnostics = evaluateTake(
      this.activeTimeline,
      this.detectedOnsets,
      this.detectedPitchFrames,
      {
        exerciseId: options.exercise.id,
        modality: options.modality,
        stage: options.exercise.stage,
        tempoRatio: options.tempoScale,
        tempoBpm: options.exercise.tempoBpm * options.tempoScale,
        instrument,
        a4ReferenceHz: options.concertPitchHz,
        transposeSemitones,
        retryCount: options.retryCount,
        usedSubdivisionAssist: options.usedSubdivisionAssist,
      },
    );

    const showFingerings = (options.showFingerings ?? true) && instrument === 'trumpet';
    const coaching = await generateEnhancedCoachingMessage(
      diagnostics,
      options.locale,
      createChromiumBuiltInAiAdapter(showFingerings),
      { showFingerings, instrument },
    );
    return { diagnostics, coaching, recordingId, maxCombo: finalMaxCombo };
  }

  /**
   * Run a quick 3-clap latency calibration (plays 3 steady pulses 650 ms apart).
   */
  async runThreeClapCalibration(
    concertPitchHz: 442 | 440,
    onProgress: (step: number, total: number) => void,
  ): Promise<{ latencyOffsetMs: number }> {
    this.stop();
    const audio = await this.ensureAudio(concertPitchHz);
    const intervalMs = 650;
    const basePerf = performance.now() + 250;
    const expectedTimes = [basePerf, basePerf + intervalMs, basePerf + intervalMs * 2];
    const calibrator = new ClapLatencyCalibrator(expectedTimes);

    this.emit({ phase: 'calibrating' });

    if (audio) {
      const baseAudio = audio.ctx.currentTime + 0.25;
      for (let i = 0; i < 3; i += 1) {
        audio.synth.playLowThudPulse(baseAudio + (i * intervalMs) / 1000, i === 0);
      }
    }

    return new Promise<{ latencyOffsetMs: number }>((resolve) => {
      for (let i = 0; i < 3; i += 1) {
        const id = globalThis.setTimeout(
          () => {
            onProgress(i + 1, 3);
            calibrator.recordClap({
              onsetMs: (expectedTimes[i] ?? basePerf) + 18,
              velocityDb: -14,
            });
          },
          250 + i * intervalMs,
        ) as unknown as number;
        this.calibrationTimerIds.push(id);
      }
      const finishId = globalThis.setTimeout(
        () => {
          const summary = calibrator.computeResult();
          this.emit({ phase: 'idle' });
          resolve({ latencyOffsetMs: Math.round(summary.latencyMs) });
        },
        250 + 3 * intervalMs,
      ) as unknown as number;
      this.calibrationTimerIds.push(finishId);
    });
  }

  /**
   * Stop any active playback, recording, or calibration immediately.
   */
  stop(): void {
    if (this.rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    for (const id of this.calibrationTimerIds) {
      clearTimeout(id);
    }
    this.calibrationTimerIds = [];
    this.pausedAtPerfMs = null;
    this.activeMeasurePreview = false;
    this.stopSavedRecording();
    this.synth?.stopAllPlayback();
    if (this.audioCtx?.state === 'suspended' && typeof this.audioCtx.resume === 'function') {
      void this.audioCtx.resume().catch(() => {});
    }
    this.teardownMic();
    this.activeOptions = null;
    this.comboCount = 0;
    this.maxCombo = 0;

    this.emit({
      phase: 'idle',
      playheadBeat: -1,
      countInBeat: 0,
      isSilentBar: false,
      micActive: false,
      micLevel: 0,
      comboCount: 0,
      maxCombo: 0,
      feverActive: false,
      playingMeasureIndex: null,
      playingRecordingId: null,
      metronomePulse: false,
      metronomeDownbeat: false,
    });
  }

  private applyComboAndSfx(feedback: 'hit' | 'early' | 'late' | 'rest-error'): {
    comboCount: number;
    maxCombo: number;
    feverActive: boolean;
  } {
    if (feedback === 'rest-error') {
      this.comboCount = 0;
      if (this.sfxEnabled) {
        this.synth?.playRestBoop();
      }
    } else if (feedback === 'hit') {
      this.comboCount += 1;
      this.maxCombo = Math.max(this.maxCombo, this.comboCount);
      if (this.sfxEnabled) {
        this.synth?.playComboChime(this.comboCount);
      }
    } else {
      this.comboCount = 0;
    }

    return {
      comboCount: this.comboCount,
      maxCombo: this.maxCombo,
      feverActive: this.comboCount >= 4,
    };
  }

  private teardownMic(): void {
    if (this.micReadyResolver) {
      const resolve = this.micReadyResolver;
      this.micReadyResolver = null;
      resolve();
    }
    try {
      this.micSourceNode?.disconnect();
    } catch {
      // ignore
    }
    try {
      this.workletNode?.disconnect();
    } catch {
      // ignore
    }
    this.micHandle?.stop();
    this.micSourceNode = null;
    this.workletNode = null;
    this.micHandle = null;
    this.takeRecorder = null;
  }

  private isLikelyMetronomeBleed(relativeMs: number, signalDb: number): boolean {
    if (!this.activeOptions?.metronomeEnabled || this.scheduledMetronomeClickMs.length === 0) {
      return false;
    }
    const nearClick = this.scheduledMetronomeClickMs.some(
      (clickMs) => Math.abs(relativeMs - clickMs) <= 25,
    );
    if (!nearClick) return false;
    // Allow genuine loud claps/notes through; suppress low-level speaker click bleed
    return signalDb < this.adaptiveNoiseFloorDb + 12;
  }

  private handleWorkletMessage(msg: AnalysisWorkletMessage): void {
    // First live audio frame from the worklet proves the mic HAL is streaming
    if (this.micReadyResolver) {
      const resolve = this.micReadyResolver;
      this.micReadyResolver = null;
      resolve();
    }

    const relativeMs =
      performance.now() - this.takeOriginPerfMs - (this.activeOptions?.calibratedLatencyMs ?? 0);

    if (msg.type === 'level') {
      if (
        (this.telemetry.phase === 'warming-up' || this.telemetry.phase === 'counting-in') &&
        Number.isFinite(msg.rmsDb)
      ) {
        this.countInRmsSamples.push(msg.rmsDb);
        if (this.countInRmsSamples.length >= 4) {
          const sorted = [...this.countInRmsSamples].sort((a, b) => a - b);
          const medianDb = sorted[Math.floor(sorted.length / 2)] ?? -48;
          this.adaptiveNoiseFloorDb = Math.max(-55, Math.min(-26, medianDb + 4));
        }
      }
      const normalized = Math.max(0, Math.min(1, (msg.rmsDb + 60) / 55));
      this.emit({ micLevel: normalized });
      return;
    }

    if (this.telemetry.phase === 'warming-up') {
      return;
    }

    if (msg.type === 'clap') {
      if (relativeMs < -180) {
        return;
      }
      if (this.isLikelyMetronomeBleed(relativeMs, msg.event.velocityDb)) {
        return;
      }
      const dynLabel = normalizeDynamicToLabel(msg.event.dynamicLevel);
      const feedback = this.classifyInstantFeedback(relativeMs);
      const combo = this.applyComboAndSfx(feedback);
      const normalizedVelocity = Math.max(
        0.2,
        Math.min(1.8, 10 ** (msg.event.relativeVelocityDb / 20)),
      );
      this.detectedOnsets.push({
        onsetMs: relativeMs,
        velocityDb: msg.event.velocityDb,
        normalizedVelocity,
        spectralFlatness: msg.event.spectralFlatness,
        source: 'mic-clap',
      });
      this.emit({
        lastDynamic: dynLabel,
        lastPadFeedback: feedback,
        micLevel: Math.min(1, Math.max(0.45, normalizedVelocity * 0.7)),
        ...combo,
      });
      return;
    }

    if (msg.type === 'pitch-frame') {
      const frame = msg.frame;
      const isOnset = frame.onsetImpulse > 0;
      if (relativeMs >= -180) {
        this.detectedPitchFrames.push({
          timeMs: relativeMs,
          f0Hz: frame.f0Hz,
          clarity: frame.clarity,
          rmsDb: frame.rmsDb,
          onsetImpulse: isOnset,
        });
        if (isOnset && !this.isLikelyMetronomeBleed(relativeMs, frame.rmsDb)) {
          this.detectedOnsets.push({
            onsetMs: relativeMs,
            velocityDb: frame.rmsDb,
            source: 'trumpet-mic',
          });
        }
      }

      const targetEvent = this.findActiveTargetEvent(relativeMs);
      const targetWrittenMidi = targetEvent?.writtenMidi ?? null;
      const a4Hz = this.activeOptions?.concertPitchHz ?? 442;
      let centsOffset: number | null = null;
      if (frame.f0Hz && targetEvent?.concertMidi !== undefined) {
        const expectedHz = concertMidiToFrequency(targetEvent.concertMidi, a4Hz);
        centsOffset = Math.round(centsBetweenFrequencies(frame.f0Hz, expectedHz));
        if (Math.abs(centsOffset) <= 25 && frame.clarity >= 0.85) {
          this.steadyFrames = Math.min(20, this.steadyFrames + 1);
        } else {
          this.steadyFrames = Math.max(0, this.steadyFrames - 1);
        }
      }

      let comboPatch: Partial<LivePracticeTelemetry> = {};
      if (isOnset) {
        const rawFeedback = this.classifyInstantFeedback(relativeMs);
        const pitchGood = centsOffset === null || Math.abs(centsOffset) <= 35;
        const effectiveFeedback =
          rawFeedback === 'rest-error'
            ? 'rest-error'
            : rawFeedback === 'hit' && pitchGood
              ? 'hit'
              : rawFeedback;
        comboPatch = this.applyComboAndSfx(effectiveFeedback);
      }

      this.emit({
        detectedHz: frame.f0Hz,
        clarity: frame.clarity,
        centsOffset,
        targetWrittenMidi,
        stabilityProgress: this.steadyFrames / 20,
        micLevel: Math.max(0, Math.min(1, (frame.rmsDb + 60) / 55)),
        ...comboPatch,
      });
    }
  }

  private findActiveTargetEvent(relativeMs: number): ScoreTimelineEvent | null {
    for (const ev of this.activeTimeline) {
      if (relativeMs >= ev.onsetMs && relativeMs < ev.onsetMs + ev.durationMs) {
        return ev;
      }
    }
    let closest: ScoreTimelineEvent | null = null;
    let bestDist = 80;
    for (const ev of this.activeTimeline) {
      const dist =
        relativeMs < ev.onsetMs
          ? ev.onsetMs - relativeMs
          : relativeMs > ev.onsetMs + ev.durationMs
            ? relativeMs - (ev.onsetMs + ev.durationMs)
            : 0;
      if (dist <= bestDist) {
        bestDist = dist;
        closest = ev;
      }
    }
    return closest;
  }

  private classifyInstantFeedback(relativeMs: number): 'hit' | 'early' | 'late' | 'rest-error' {
    if (relativeMs < -120) return 'early';

    let bestDelta = Number.POSITIVE_INFINITY;
    for (const ev of this.activeTimeline) {
      if (ev.kind === 'rest' || ev.isTiedContinuation) continue;
      const delta = relativeMs - ev.onsetMs;
      if (Math.abs(delta) < Math.abs(bestDelta)) {
        bestDelta = delta;
      }
    }
    if (Math.abs(bestDelta) <= 110) return 'hit';

    if (Math.abs(bestDelta) > 150) {
      const hitForbidden = this.activeTimeline.some((ev) => {
        if (ev.kind !== 'rest' && !ev.isTiedContinuation) return false;
        const margin = ev.kind === 'rest' ? 35 : 60;
        return relativeMs >= ev.onsetMs - margin && relativeMs <= ev.onsetMs + ev.durationMs - 20;
      });
      if (hitForbidden) {
        return 'rest-error';
      }
    }

    return bestDelta < 0 ? 'early' : 'late';
  }

  private startPlayheadLoop(targetPhase: 'listening' | 'recording', autoScoreAtEnd: boolean): void {
    if (typeof requestAnimationFrame === 'undefined') return;
    const msPerBeat = 60_000 / this.effectiveBpm;
    const leadInBeats = Math.max(1, this.countInBeats);
    const countInMs = leadInBeats * msPerBeat;

    const tick = (): void => {
      const now = performance.now();
      const elapsedMs = now - this.takeOriginPerfMs;

      if (elapsedMs < 0) {
        const countInElapsed = countInMs + elapsedMs;
        const countInBeatFloat = Math.max(0, countInElapsed / msPerBeat);
        const countInBeatIdx = Math.floor(countInBeatFloat);
        const countInBeatFrac = countInBeatFloat - countInBeatIdx;
        const countInBeat = Math.min(leadInBeats, Math.max(1, countInBeatIdx + 1));
        this.emit({
          phase: targetPhase === 'recording' ? 'counting-in' : 'listening',
          countInBeat,
          playheadBeat: this.activeMeasurePreview ? this.playheadStartBeat : -1,
          metronomePulse: countInBeatFrac >= 0 && countInBeatFrac < 0.26,
          metronomeDownbeat: countInBeatIdx % leadInBeats === 0,
        });
        this.rafId = requestAnimationFrame(tick);
        return;
      }

      const currentBeat = this.playheadStartBeat + elapsedMs / msPerBeat;
      if (currentBeat >= this.playheadEndBeat + 0.35) {
        if (autoScoreAtEnd) {
          void this.stopAndScoreTake().then((result) => {
            if (result) this.onAutoComplete?.(result);
          });
        } else {
          this.stop();
        }
        return;
      }

      const activeEv = this.findActiveTargetEvent(this.playheadStartBeat * msPerBeat + elapsedMs);
      const isSilentBar = activeEv?.isSilentMetronomeBar ?? false;
      const beatIdx = Math.floor(Math.max(0, currentBeat));
      const beatFrac = Math.max(0, currentBeat) - beatIdx;
      const beatsPerBar = Math.max(1, this.activeOptions?.exercise.meter.beats ?? leadInBeats);
      this.emit({
        phase: targetPhase,
        countInBeat: 0,
        playheadBeat: Math.min(this.playheadEndBeat, currentBeat),
        isSilentBar,
        metronomePulse: !isSilentBar && beatFrac >= 0 && beatFrac < 0.26,
        metronomeDownbeat: beatIdx % beatsPerBar === 0,
        targetWrittenMidi: activeEv?.writtenMidi ?? this.telemetry.targetWrittenMidi,
      });

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }
}
