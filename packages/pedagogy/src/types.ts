/**
 * Core content-agnostic types for @sakiko/pedagogy.
 * Pure TypeScript with zero DOM or browser globals so it runs identically
 * in Node SSR, Web Workers, AudioWorklets, and browsers.
 */

export type Locale = 'ja' | 'en';

export interface RubySegment {
  readonly text: string;
  readonly rt?: string;
}

export interface RubyText {
  /** Plain Japanese display text (also used for accessible labels without ruby stutter). */
  readonly ja: string;
  /** Optional structured furigana segments for semantic <ruby> rendering in Japanese. */
  readonly jaRuby?: readonly RubySegment[];
  /** English display text. */
  readonly en: string;
}

export type PracticeModality = 'clap-read' | 'trumpet-mic' | 'silent-valve';

export type InstrumentId = 'trumpet' | 'harp' | 'voice';

export type SkillPillar = 'rhythm-reading' | 'trumpet-pitch';

export type ThroughLineStage = 1 | 2 | 3 | 4 | 5;

export type PracticeScopeMode = 'through-line' | 'rhythm-only' | 'all-unlocked';

export type SkillCategory =
  | 'rhythm-pulse'
  | 'rhythm-subdivision'
  | 'rhythm-rest-tie'
  | 'rhythm-dynamics'
  | 'roadmap-reading'
  | 'staff-reading'
  | 'pitch-core'
  | 'valve-mechanics'
  | 'harmonic-partial'
  | 'intonation'
  | 'articulation';

export interface MeterSignature {
  readonly beats: number;
  readonly beatType: 2 | 4 | 8;
}

export type ValveNumber = 1 | 2 | 3;

export type ValveCombination = readonly ValveNumber[];

export type ValveLabel = '0' | '2' | '1' | '1-2' | '2-3' | '1-3' | '1-2-3';

export type HarmonicPartialGroup = ValveLabel;

export interface SkillAtom {
  readonly id: string;
  readonly pillar: SkillPillar;
  readonly category: SkillCategory;
  readonly name: RubyText;
  readonly description: RubyText;
  readonly prerequisites: readonly string[];
  readonly stageTier: ThroughLineStage;
  readonly modalities: readonly PracticeModality[];
  readonly targetRecallMs?: number;
}

/** 1 = Again, 2 = Hard, 3 = Good, 4 = Easy */
export type FsrsRating = 1 | 2 | 3 | 4;

export type FsrsLifecycleState = 'new' | 'learning' | 'review' | 'relearning';

export interface FsrsCardState {
  readonly atomId: string;
  readonly state: FsrsLifecycleState;
  /** Memory stability in days (time for retrievability to decay from 100% to 90%). */
  readonly stability: number;
  /** Difficulty in [1, 10]. */
  readonly difficulty: number;
  readonly elapsedDays: number;
  readonly scheduledDays: number;
  readonly reps: number;
  readonly lapses: number;
  readonly lastReviewAt: string | null;
  readonly dueAt: string;
}

export type ExerciseRunnerKind =
  'mic-clap' | 'sustain-pad' | 'roadmap-read' | 'audiate-valve' | 'trumpet-play';

export interface DisappearingMetronomeConfig {
  readonly audibleBars: number;
  readonly silentBars: number;
  readonly startSilentAtMeasure?: number;
}

export interface ExerciseSpec {
  readonly id: string;
  readonly title: RubyText;
  readonly subtitle?: RubyText;
  readonly subtitleNoFingerings?: RubyText;
  readonly pillar: SkillPillar;
  readonly runner: ExerciseRunnerKind;
  readonly modalities: readonly PracticeModality[];
  readonly stage: ThroughLineStage;
  readonly meter: MeterSignature;
  readonly tempoBpm: number;
  /** Written key signature (e.g., 'C' for natural B-flat trumpet reading). */
  readonly writtenKey: string;
  /** Semitone offset from written pitch to sounding concert pitch (-2 for Bb trumpet, 0 for rhythm). */
  readonly transposeSemitones: number;
  readonly staffNotation: 'rhythm' | 'treble';
  /** Declarative <music-staff>...</music-staff> markup. */
  readonly scoreHtml: string;
  readonly skillAtomIds: readonly string[];
  readonly throughLineId?: string;
  readonly rhythmSyllablesJa?: readonly string[];
  readonly rhythmCountsEn?: readonly string[];
  readonly disappearingMetronome?: DisappearingMetronomeConfig;
  readonly coachTip: RubyText;
  readonly coachTipNoFingerings?: RubyText;
  readonly minWrittenPitch?: string;
  readonly maxWrittenPitch?: string;
}

export interface ThroughLineStageSpec {
  readonly stage: ThroughLineStage;
  readonly name: RubyText;
  readonly storyBeat: RubyText;
  readonly storyBeatNoFingerings?: RubyText;
  /** Mandatory horn-free rhythm-clapping / score-reading exercise for this stage. */
  readonly rhythmExercise: ExerciseSpec;
  /** Pitched trumpet / silent-valve exercise for this stage. */
  readonly trumpetExercise: ExerciseSpec;
  readonly targetAtoms: readonly string[];
}

export interface BackingChordEvent {
  readonly measure: number;
  readonly beat: number;
  readonly durationBeats: number;
  readonly chordSymbol: string;
  readonly concertMidiNotes: readonly number[];
}

export interface BackingTrackSpec {
  readonly style: 'prism-march' | 'heroic-fanfare' | 'ribbon-waltz' | 'metronome-groove';
  readonly concertKey: string;
  readonly tempoBpm: number;
  readonly meter: MeterSignature;
  readonly chords: readonly BackingChordEvent[];
}

export interface ThroughLineSong {
  readonly id: string;
  readonly trackNumber: number;
  readonly title: RubyText;
  readonly subtitle: RubyText;
  readonly motifColor: string;
  readonly meter: MeterSignature;
  readonly tempoBpm: number;
  readonly writtenKey: string;
  readonly concertKey: string;
  readonly transposeSemitones: number;
  readonly backingTrack: BackingTrackSpec;
  readonly stages: readonly [
    ThroughLineStageSpec,
    ThroughLineStageSpec,
    ThroughLineStageSpec,
    ThroughLineStageSpec,
    ThroughLineStageSpec,
  ];
}

export interface RhythmEtude {
  readonly id: string;
  readonly order: number;
  readonly title: RubyText;
  readonly focusLabel: RubyText;
  readonly exercise: ExerciseSpec;
}

export interface PackThemePalette {
  readonly name: string;
  readonly stagePaper: string;
  readonly primary: string;
  readonly secondary: string;
  readonly accent: string;
  readonly ink: string;
  readonly mutedInk: string;
  readonly surface: string;
  readonly border: string;
  readonly tokens?: Readonly<Record<string, string>>;
}

export interface ContentPack {
  readonly id: string;
  readonly version: string;
  readonly name: RubyText;
  readonly description: RubyText;
  readonly theme: PackThemePalette;
  readonly throughLines: readonly ThroughLineSong[];
  readonly rhythmEtudes: readonly RhythmEtude[];
  readonly customAtoms?: readonly SkillAtom[];
}

export type DynamicLevel = 'pp' | 'p' | 'mp' | 'mf' | 'f' | 'ff';

export type ArticulationKind = 'accent' | 'staccato' | 'tenuto' | 'marcato';

export type TieRole = 'none' | 'start' | 'continue' | 'end';

export interface ScoreTimelineEvent {
  readonly id: string;
  readonly measureIndex: number;
  readonly expandedMeasureIndex: number;
  /** 0-based event index within the original printed measure `measureIndex`. */
  readonly eventIndexInMeasure: number;
  /** 0-based flat index of this event in the original printed score before repeat/volta/D.S. expansion. */
  readonly printedEventIndex: number;
  readonly beatInMeasure: number;
  /** Cumulative quarter-note beats from the beginning of the expanded score. */
  readonly onsetBeats: number;
  /** Duration in quarter-note beats. */
  readonly durationBeats: number;
  readonly onsetMs: number;
  readonly durationMs: number;
  readonly kind: 'note' | 'rhythm' | 'rest';
  readonly writtenPitch?: string;
  readonly writtenMidi?: number;
  readonly concertMidi?: number;
  readonly tie: TieRole;
  readonly isTiedContinuation: boolean;
  readonly dotted: boolean;
  readonly tuplet?: {
    readonly actual: number;
    readonly normal: number;
  };
  readonly dynamic?: DynamicLevel;
  readonly articulation?: ArticulationKind;
  readonly isSilentMetronomeBar: boolean;
  readonly inBarAccidental?: 'sharp' | 'flat' | 'natural';
}

export interface DetectedOnset {
  readonly onsetMs: number;
  readonly releaseMs?: number;
  readonly durationMs?: number;
  readonly velocityDb?: number;
  /** Relative velocity normalized around 1.0 = calibrated normal clap (0.3 = soft p, 1.5 = strong f/accent). */
  readonly normalizedVelocity?: number;
  readonly spectralFlatness?: number;
  /** Pressed trumpet piston valves at onset time (for scored Quiet Valve mode, ignoring harmonic partial). */
  readonly pressedValves?: readonly ValveNumber[];
  /** Tapped written MIDI note (for scored Harp string or Voice solfège Quiet Tap mode). */
  readonly tappedWrittenMidi?: number;
  readonly source: 'mic-clap' | 'sustain-pad' | 'trumpet-mic' | 'silent-valve';
}

export interface DetectedPitchFrame {
  readonly timeMs: number;
  readonly f0Hz: number | null;
  readonly clarity: number;
  readonly rmsDb: number;
  readonly onsetImpulse?: boolean;
  readonly valvePressed?: ValveLabel;
}

export type DiagnosticTag =
  | 'clapped-during-rest'
  | 'reclapped-tied-note'
  | 'compressed-dotted-rhythm'
  | 'rushing-silent-bar'
  | 'dragging-silent-bar'
  | 'flat-dynamic-contrast'
  | 'hold-duration-short'
  | 'hold-duration-long'
  | 'missed-note'
  | 'wrong-harmonic-partial'
  | 'd4-1-3-sharp-tendency'
  | 'in-bar-accidental-slip'
  | 'early-breath-cut'
  | 'steady-pulse'
  | 'clean-rests'
  | 'centered-pitch';

export type NoteEvaluationStatus =
  'correct' | 'early' | 'late' | 'missed' | 'wrong-pitch' | 'false-attack';

export interface NoteEvaluation {
  readonly eventId: string;
  readonly expected: ScoreTimelineEvent;
  readonly status: NoteEvaluationStatus;
  readonly matchedOnsetMs?: number;
  /** Positive means late, negative means early. */
  readonly onsetDeltaMs?: number;
  /** Actual held/sustained duration divided by expected duration. */
  readonly durationRatio?: number;
  readonly detectedConcertMidi?: number;
  readonly centsMean?: number;
  readonly velocityRatio?: number;
  readonly tags: readonly DiagnosticTag[];
}

export interface FalseAttackReport {
  readonly onsetMs: number;
  readonly eventId: string;
  readonly measureIndex: number;
  readonly reason: 'rest' | 'tie';
}

export interface SessionDiagnostics {
  readonly exerciseId: string;
  readonly modality: PracticeModality;
  readonly stage: ThroughLineStage;
  readonly tempoRatio: number;
  readonly accuracyScore: number;
  readonly rhythmAccuracy: number;
  readonly pitchAccuracy: number | null;
  readonly restViolations: number;
  readonly tieViolations: number;
  readonly meanAbsOnsetErrorMs: number;
  readonly meanCentsOffset: number | null;
  readonly recallLatencyMs?: number;
  readonly evaluations: readonly NoteEvaluation[];
  readonly falseAttacks: readonly FalseAttackReport[];
  readonly tags: readonly DiagnosticTag[];
  readonly primaryIssue: DiagnosticTag | null;
  readonly suggestedRating: FsrsRating;
  readonly needsMicroRepair: boolean;
  readonly repairMeasureIndex: number | null;
}

export interface PracticeEventBase {
  /** Time-ordered UUIDv7 string for idempotent sync/merge. */
  readonly id: string;
  readonly learnerId: string;
  readonly deviceId: string;
  readonly occurredAt: string;
  readonly schemaVersion: 1;
}

export interface ReviewLoggedEvent extends PracticeEventBase {
  readonly type: 'ReviewLogged';
  readonly atomId: string;
  readonly rating: FsrsRating;
  readonly modality: PracticeModality;
  readonly throughLineId?: string;
  readonly nextState: FsrsCardState;
}

export interface TakeScoredEvent extends PracticeEventBase {
  readonly type: 'TakeScored';
  readonly exerciseId: string;
  readonly modality: PracticeModality;
  readonly accuracyScore: number;
  readonly tempoRatio: number;
  readonly rating: FsrsRating;
  readonly tags: readonly DiagnosticTag[];
  readonly recordingId?: string;
}

export interface StageUnlockedEvent extends PracticeEventBase {
  readonly type: 'StageUnlocked';
  readonly throughLineId: string;
  readonly stage: ThroughLineStage;
}

export interface PreferenceUpdatedEvent extends PracticeEventBase {
  readonly type: 'PreferenceUpdated';
  readonly locale?: Locale;
  readonly tuningReferenceHz?: 442 | 440;
  readonly showFurigana?: boolean;
  readonly showConcertPitchBadge?: boolean;
  readonly selectedThroughLineId?: string | null;
  readonly scopeMode?: PracticeScopeMode;
}

export type PracticeEvent =
  ReviewLoggedEvent | TakeScoredEvent | StageUnlockedEvent | PreferenceUpdatedEvent;
