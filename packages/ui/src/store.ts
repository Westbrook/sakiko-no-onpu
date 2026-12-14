import {
  buildPracticeQueue,
  type ContentPack,
  computeRetrievability,
  createInitialFsrsCard,
  createSkillDagForPack,
  type ExerciseSpec,
  type FsrsCardState,
  type FsrsRating,
  type Locale,
  type PracticeModality,
  type PracticeScopeMode,
  type ScheduledAtomItem,
  type SkillDag,
  scheduleCard,
  type ThroughLineSong,
  type ThroughLineStage,
  type ThroughLineStageSpec,
} from '@sakiko/pedagogy';
import { Signal } from 'signal-polyfill';
import { SignalArray } from 'signal-utils/array';
import { SignalMap } from 'signal-utils/map';

export type ScopeFilter = 'through-line' | 'rhythm-only' | 'all';

export interface KeepsakeRecord {
  readonly id: string;
  readonly exerciseId: string;
  readonly titleJa: string;
  readonly titleEn: string;
  readonly modality: PracticeModality;
  readonly stage: ThroughLineStage;
  readonly accuracyScore: number;
  readonly createdAt: string;
  readonly pinned: boolean;
  readonly recordingId?: string;
}

export interface ThroughLineProgressSummary {
  readonly songId: string;
  readonly completedStages: readonly ThroughLineStage[];
  readonly completedCount: number;
  readonly totalStages: 5;
  readonly percent: number;
  readonly unlockedStage: ThroughLineStage;
  readonly rhythmSeeds: number;
  readonly trumpetSeeds: number;
}

export interface CreatePracticeStoreOptions {
  readonly initialLocale?: Locale;
  readonly initialFurigana?: boolean;
  readonly initialConcertPitchHz?: 442 | 440;
  readonly initialModality?: PracticeModality;
  readonly initialScopeFilter?: ScopeFilter;
  readonly initialSongId?: string;
  readonly initialStage?: ThroughLineStage;
  readonly initialFsrsCards?: readonly FsrsCardState[];
  readonly initialKeepsakes?: readonly KeepsakeRecord[];
  readonly nowIso?: () => string;
}

export interface PracticeStore {
  readonly pack: ContentPack;
  readonly dag: SkillDag;

  // Writable reactive state signals
  readonly locale: Signal.State<Locale>;
  readonly furiganaEnabled: Signal.State<boolean>;
  readonly concertPitchHz: Signal.State<442 | 440>;
  readonly showConcertBadge: Signal.State<boolean>;
  readonly showFingerings: Signal.State<boolean>;
  readonly showRhythmSyllables: Signal.State<boolean>;
  readonly modality: Signal.State<PracticeModality>;
  readonly scopeFilter: Signal.State<ScopeFilter>;
  readonly selectedSongId: Signal.State<string>;
  readonly selectedStage: Signal.State<ThroughLineStage>;
  readonly selectedEtudeId: Signal.State<string | null>;
  readonly tempoScale: Signal.State<number>;
  readonly disappearingMetronome: Signal.State<boolean>;

  // Reactive collections
  readonly fsrsCards: SignalMap<string, FsrsCardState>;
  readonly completedStages: SignalMap<string, readonly ThroughLineStage[]>;
  readonly completedRhythmStages: SignalMap<string, readonly ThroughLineStage[]>;
  readonly completedTrumpetStages: SignalMap<string, readonly ThroughLineStage[]>;
  readonly keepsakes: SignalArray<KeepsakeRecord>;

  // Pure Signal.Computed derivations
  readonly selectedSong: Signal.Computed<ThroughLineSong | null>;
  readonly selectedStageSpec: Signal.Computed<ThroughLineStageSpec | null>;
  readonly dueQueue: Signal.Computed<readonly ScheduledAtomItem[]>;
  readonly activeExercise: Signal.Computed<ExerciseSpec | null>;
  readonly throughLineProgress: Signal.Computed<ThroughLineProgressSummary>;
  readonly readingFluencyScore: Signal.Computed<number>;
  readonly trumpetFluencyScore: Signal.Computed<number>;

  // State transition actions
  setLocale(next: Locale): void;
  toggleLocale(): void;
  setModality(next: PracticeModality): void;
  setScopeFilter(next: ScopeFilter): void;
  selectSong(songId: string, stage?: ThroughLineStage): void;
  selectStage(stage: ThroughLineStage): void;
  selectEtude(etudeId: string | null): void;
  setTempoScale(scale: number): void;
  recordAtomReview(atomId: string, rating: FsrsRating, nowIso?: string): FsrsCardState;
  markStageCompleted(
    songId: string,
    stage: ThroughLineStage,
    pillar: 'rhythm-reading' | 'trumpet-pitch' | 'both',
  ): void;
  addKeepsake(record: KeepsakeRecord): void;
  toggleKeepsakePin(id: string): void;
}

function toPedagogyScopeMode(filter: ScopeFilter): PracticeScopeMode {
  return filter === 'all' ? 'all-unlocked' : filter;
}

function addUniqueStage(
  existing: readonly ThroughLineStage[] | undefined,
  stage: ThroughLineStage,
): readonly ThroughLineStage[] {
  const set = new Set<ThroughLineStage>(existing ?? []);
  set.add(stage);
  return Array.from(set).sort((a, b) => a - b);
}

function computePillarFluency(
  dag: SkillDag,
  cards: ReadonlyMap<string, FsrsCardState>,
  pillar: 'rhythm-reading' | 'trumpet-pitch',
  nowIso: string,
): number {
  const atoms = dag.getAllAtoms().filter((atom) => atom.pillar === pillar);
  if (atoms.length === 0) return 0;

  let totalScore = 0;
  for (const atom of atoms) {
    const card = cards.get(atom.id);
    if (!card || card.reps === 0) continue;
    const elapsedDays = card.lastReviewAt
      ? Math.max(0, (Date.parse(nowIso) - Date.parse(card.lastReviewAt)) / 86_400_000)
      : 0;
    const retrievability = computeRetrievability(elapsedDays, card.stability);
    const stabilityFactor = Math.min(1, card.stability / 14);
    totalScore += 0.55 * retrievability + 0.45 * stabilityFactor;
  }

  return Math.round((totalScore / atoms.length) * 100);
}

/**
 * Per-request SSR-safe practice store factory using signal-polyfill + signal-utils.
 * Never stores mutable state at module scope so concurrent SSR requests stay isolated.
 */
export function createPracticeStore(
  pack: ContentPack,
  options: CreatePracticeStoreOptions = {},
): PracticeStore {
  const dag = createSkillDagForPack(pack);
  const getNowIso = options.nowIso ?? (() => new Date().toISOString());
  const defaultSongId = options.initialSongId ?? pack.throughLines[0]?.id ?? '';

  const locale = new Signal.State<Locale>(options.initialLocale ?? 'ja');
  const furiganaEnabled = new Signal.State<boolean>(options.initialFurigana ?? true);
  const concertPitchHz = new Signal.State<442 | 440>(options.initialConcertPitchHz ?? 442);
  const showConcertBadge = new Signal.State<boolean>(true);
  const showFingerings = new Signal.State<boolean>(true);
  const showRhythmSyllables = new Signal.State<boolean>(true);
  const modality = new Signal.State<PracticeModality>(options.initialModality ?? 'clap-read');
  const scopeFilter = new Signal.State<ScopeFilter>(options.initialScopeFilter ?? 'through-line');
  const selectedSongId = new Signal.State<string>(defaultSongId);
  const selectedStage = new Signal.State<ThroughLineStage>(options.initialStage ?? 1);
  const selectedEtudeId = new Signal.State<string | null>(null);
  const tempoScale = new Signal.State<number>(1.0);
  const disappearingMetronome = new Signal.State<boolean>(false);

  const fsrsCards = new SignalMap<string, FsrsCardState>(
    (options.initialFsrsCards ?? []).map((card) => [card.atomId, card] as const),
  );
  const completedStages = new SignalMap<string, readonly ThroughLineStage[]>();
  const completedRhythmStages = new SignalMap<string, readonly ThroughLineStage[]>();
  const completedTrumpetStages = new SignalMap<string, readonly ThroughLineStage[]>();
  const keepsakes = new SignalArray<KeepsakeRecord>([...(options.initialKeepsakes ?? [])]);

  const selectedSong = new Signal.Computed<ThroughLineSong | null>(() => {
    const id = selectedSongId.get();
    return pack.throughLines.find((song) => song.id === id) ?? pack.throughLines[0] ?? null;
  });

  const selectedStageSpec = new Signal.Computed<ThroughLineStageSpec | null>(() => {
    const song = selectedSong.get();
    if (!song) return null;
    const stageNum = selectedStage.get();
    return song.stages.find((s) => s.stage === stageNum) ?? song.stages[0];
  });

  const activeExercise = new Signal.Computed<ExerciseSpec | null>(() => {
    const etudeId = selectedEtudeId.get();
    if (etudeId) {
      const etude = pack.rhythmEtudes.find((e) => e.id === etudeId);
      if (etude) return etude.exercise;
    }

    const stageSpec = selectedStageSpec.get();
    if (!stageSpec) return pack.rhythmEtudes[0]?.exercise ?? null;

    const currentScope = scopeFilter.get();
    const currentModality = modality.get();
    if (currentScope === 'rhythm-only' || currentModality === 'clap-read') {
      return stageSpec.rhythmExercise;
    }
    return stageSpec.trumpetExercise;
  });

  const dueQueue = new Signal.Computed<readonly ScheduledAtomItem[]>(() => {
    // Snapshot reactive SignalMap into a plain Map so Signal tracking is triggered cleanly
    const snapshot = new Map<string, FsrsCardState>();
    for (const [atomId, card] of fsrsCards.entries()) {
      snapshot.set(atomId, card);
    }
    return buildPracticeQueue(dag, snapshot, {
      scopeMode: toPedagogyScopeMode(scopeFilter.get()),
      modality: modality.get(),
      nowIso: getNowIso(),
      throughLineId: selectedSongId.get() || null,
      pack,
      maxStage: 5,
      limit: 10,
    });
  });

  const throughLineProgress = new Signal.Computed<ThroughLineProgressSummary>(() => {
    const songId = selectedSongId.get();
    const completed = completedStages.get(songId) ?? [];
    const rhythmList = completedRhythmStages.get(songId) ?? [];
    const trumpetList = completedTrumpetStages.get(songId) ?? [];
    const highest = completed.length > 0 ? Math.max(...completed) : 0;
    const unlockedStage = Math.min(5, highest + 1) as ThroughLineStage;

    return {
      songId,
      completedStages: completed,
      completedCount: completed.length,
      totalStages: 5,
      percent: Math.round((completed.length / 5) * 100),
      unlockedStage,
      rhythmSeeds: Math.min(5, rhythmList.length),
      trumpetSeeds: Math.min(5, trumpetList.length),
    };
  });

  const readingFluencyScore = new Signal.Computed<number>(() => {
    const snapshot = new Map<string, FsrsCardState>();
    for (const [atomId, card] of fsrsCards.entries()) {
      snapshot.set(atomId, card);
    }
    return computePillarFluency(dag, snapshot, 'rhythm-reading', getNowIso());
  });

  const trumpetFluencyScore = new Signal.Computed<number>(() => {
    const snapshot = new Map<string, FsrsCardState>();
    for (const [atomId, card] of fsrsCards.entries()) {
      snapshot.set(atomId, card);
    }
    return computePillarFluency(dag, snapshot, 'trumpet-pitch', getNowIso());
  });

  return {
    pack,
    dag,
    locale,
    furiganaEnabled,
    concertPitchHz,
    showConcertBadge,
    showFingerings,
    showRhythmSyllables,
    modality,
    scopeFilter,
    selectedSongId,
    selectedStage,
    selectedEtudeId,
    tempoScale,
    disappearingMetronome,
    fsrsCards,
    completedStages,
    completedRhythmStages,
    completedTrumpetStages,
    keepsakes,
    selectedSong,
    selectedStageSpec,
    dueQueue,
    activeExercise,
    throughLineProgress,
    readingFluencyScore,
    trumpetFluencyScore,

    setLocale(next: Locale): void {
      locale.set(next);
    },

    toggleLocale(): void {
      locale.set(locale.get() === 'ja' ? 'en' : 'ja');
    },

    setModality(next: PracticeModality): void {
      modality.set(next);
    },

    setScopeFilter(next: ScopeFilter): void {
      scopeFilter.set(next);
      if (next === 'rhythm-only' && modality.get() === 'trumpet-mic') {
        modality.set('clap-read');
      }
    },

    selectSong(songId: string, stage?: ThroughLineStage): void {
      selectedEtudeId.set(null);
      selectedSongId.set(songId);
      if (stage !== undefined) {
        selectedStage.set(stage);
      }
    },

    selectStage(stage: ThroughLineStage): void {
      selectedEtudeId.set(null);
      selectedStage.set(stage);
    },

    selectEtude(etudeId: string | null): void {
      selectedEtudeId.set(etudeId);
    },

    setTempoScale(scale: number): void {
      const clamped = Math.min(1.15, Math.max(0.55, Math.round(scale * 100) / 100));
      tempoScale.set(clamped);
    },

    recordAtomReview(atomId: string, rating: FsrsRating, nowIso?: string): FsrsCardState {
      const timestamp = nowIso ?? getNowIso();
      const existing = fsrsCards.get(atomId) ?? createInitialFsrsCard(atomId, timestamp);
      const { nextState } = scheduleCard(existing, rating, timestamp);
      fsrsCards.set(atomId, nextState);
      return nextState;
    },

    markStageCompleted(
      songId: string,
      stage: ThroughLineStage,
      pillar: 'rhythm-reading' | 'trumpet-pitch' | 'both',
    ): void {
      if (pillar === 'rhythm-reading' || pillar === 'both') {
        completedRhythmStages.set(songId, addUniqueStage(completedRhythmStages.get(songId), stage));
      }
      if (pillar === 'trumpet-pitch' || pillar === 'both') {
        completedTrumpetStages.set(
          songId,
          addUniqueStage(completedTrumpetStages.get(songId), stage),
        );
      }
      // Stage 1 can be cleared purely by clapping; Stages 2-5 mark overall stage progress too
      completedStages.set(songId, addUniqueStage(completedStages.get(songId), stage));
    },

    addKeepsake(record: KeepsakeRecord): void {
      keepsakes.unshift(record);
    },

    toggleKeepsakePin(id: string): void {
      const idx = keepsakes.findIndex((item) => item.id === id);
      if (idx === -1) return;
      const current = keepsakes[idx];
      if (!current) return;
      keepsakes.splice(idx, 1, { ...current, pinned: !current.pinned });
    },
  };
}
