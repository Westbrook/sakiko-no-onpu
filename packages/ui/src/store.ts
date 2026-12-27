import {
  buildPracticeQueue,
  type ContentPack,
  computeRetrievability,
  createInitialFsrsCard,
  createSkillDagForPack,
  type ExerciseSpec,
  type FsrsCardState,
  type FsrsRating,
  getStageModalityProfile,
  type InstrumentId,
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

export type StarCount = 0 | 1 | 2 | 3;

export interface LearnerRankInfo {
  readonly level: number;
  readonly titleJa: string;
  readonly titleEn: string;
  readonly nextLevelXp: number;
  readonly levelProgressPercent: number;
}

export interface TakeRewardInput {
  readonly key: string;
  readonly kind: 'song-stage' | 'etude';
  readonly accuracyScore: number;
  readonly restOrTieErrors: number;
  readonly maxCombo: number;
  readonly nowIso?: string;
}

export interface TakeRewardResult {
  readonly stars: StarCount;
  readonly isNewBestStars: boolean;
  readonly xpEarned: number;
  readonly streakIncremented: boolean;
}

export interface StageStarBreakdown {
  readonly rhythm: StarCount;
  readonly trumpet: StarCount;
  readonly best: StarCount;
}

export interface SongStarsSummary {
  readonly earned: number;
  readonly max: number;
  readonly byStage: Record<ThroughLineStage, StageStarBreakdown>;
}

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
  readonly initialStageStars?: Readonly<Record<string, StarCount>>;
  readonly initialEtudeStars?: Readonly<Record<string, StarCount>>;
  readonly initialPrismXp?: number;
  readonly initialDailyXp?: number;
  readonly initialDailyXpGoal?: number;
  readonly initialStreakDays?: number;
  readonly initialLastPracticeDate?: string | null;
  readonly initialShowPlayhead?: boolean;
  readonly initialMetronomeEnabled?: boolean;
  readonly initialMetronomeFlashEnabled?: boolean;
  readonly initialDismissedTipIds?: readonly string[];
  readonly initialInstrument?: InstrumentId;
  readonly nowIso?: () => string;
}

export interface PracticeStore {
  readonly pack: ContentPack;
  readonly dag: SkillDag;

  // Writable reactive state signals
  readonly locale: Signal.State<Locale>;
  readonly instrument: Signal.State<InstrumentId>;
  readonly furiganaEnabled: Signal.State<boolean>;
  readonly concertPitchHz: Signal.State<442 | 440>;
  readonly showConcertBadge: Signal.State<boolean>;
  readonly showFingerings: Signal.State<boolean>;
  readonly showRhythmSyllables: Signal.State<boolean>;
  readonly showPlayhead: Signal.State<boolean>;
  readonly metronomeEnabled: Signal.State<boolean>;
  readonly metronomeFlashEnabled: Signal.State<boolean>;
  readonly modality: Signal.State<PracticeModality>;
  readonly scopeFilter: Signal.State<ScopeFilter>;
  readonly selectedSongId: Signal.State<string>;
  readonly selectedStage: Signal.State<ThroughLineStage>;
  readonly selectedEtudeId: Signal.State<string | null>;
  readonly tempoScale: Signal.State<number>;
  readonly disappearingMetronome: Signal.State<boolean>;

  // Angry Birds × Duolingo progression signals
  readonly stageStars: SignalMap<string, StarCount>;
  readonly etudeStars: SignalMap<string, StarCount>;
  readonly prismXp: Signal.State<number>;
  readonly dailyXp: Signal.State<number>;
  readonly dailyXpGoal: Signal.State<number>;
  readonly streakDays: Signal.State<number>;
  readonly lastPracticeDate: Signal.State<string | null>;

  // Reactive collections
  readonly fsrsCards: SignalMap<string, FsrsCardState>;
  readonly completedStages: SignalMap<string, readonly ThroughLineStage[]>;
  readonly completedRhythmStages: SignalMap<string, readonly ThroughLineStage[]>;
  readonly completedTrumpetStages: SignalMap<string, readonly ThroughLineStage[]>;
  readonly keepsakes: SignalArray<KeepsakeRecord>;
  readonly dismissedTipIds: SignalArray<string>;

  // Pure Signal.Computed derivations
  readonly selectedSong: Signal.Computed<ThroughLineSong | null>;
  readonly selectedStageSpec: Signal.Computed<ThroughLineStageSpec | null>;
  readonly dueQueue: Signal.Computed<readonly ScheduledAtomItem[]>;
  readonly activeExercise: Signal.Computed<ExerciseSpec | null>;
  readonly throughLineProgress: Signal.Computed<ThroughLineProgressSummary>;
  readonly readingFluencyScore: Signal.Computed<number>;
  readonly trumpetFluencyScore: Signal.Computed<number>;
  readonly totalStars: Signal.Computed<number>;
  readonly maxStars: Signal.Computed<number>;
  readonly dailyGoalPercent: Signal.Computed<number>;
  readonly learnerRank: Signal.Computed<LearnerRankInfo>;

  // State transition actions
  setLocale(next: Locale): void;
  toggleLocale(): void;
  setInstrument(next: InstrumentId): void;
  setModality(next: PracticeModality): void;
  setScopeFilter(next: ScopeFilter): void;
  selectSong(songId: string, stage?: ThroughLineStage): void;
  selectStage(stage: ThroughLineStage): void;
  selectEtude(etudeId: string | null): void;
  setTempoScale(scale: number): void;
  dismissTip(tipId: string): void;
  restoreAllTips(): void;
  isTipDismissed(tipId: string): boolean;
  isStageUnlocked(songId: string, stage: ThroughLineStage): boolean;
  isWorldUnlocked(songId: string): boolean;
  /** Highest playable stage for a world (contiguous clears + 1, capped at 5). */
  getUnlockedStage(songId: string): ThroughLineStage;
  readonly unlockedWorlds: Signal.Computed<Record<string, boolean>>;
  recordAtomReview(atomId: string, rating: FsrsRating, nowIso?: string): FsrsCardState;
  markStageCompleted(
    songId: string,
    stage: ThroughLineStage,
    pillar: 'rhythm-reading' | 'trumpet-pitch' | 'both',
  ): void;
  recordTakeReward(input: TakeRewardInput): TakeRewardResult;
  getSongStars(songId: string): SongStarsSummary;
  addKeepsake(record: KeepsakeRecord): void;
  toggleKeepsakePin(id: string): void;
}

interface RankTier {
  readonly level: number;
  readonly minXp: number;
  readonly nextLevelXp: number;
  readonly titleJa: string;
  readonly titleEn: string;
}

const LEARNER_RANK_TIERS: readonly RankTier[] = [
  {
    level: 1,
    minXp: 0,
    nextLevelXp: 80,
    titleJa: '見習いフェアリー',
    titleEn: 'Apprentice Fairy',
  },
  {
    level: 2,
    minXp: 80,
    nextLevelXp: 200,
    titleJa: 'きらめきリズム星',
    titleEn: 'Sparkle Rhythm Star',
  },
  {
    level: 3,
    minXp: 200,
    nextLevelXp: 400,
    titleJa: 'メロディ・ガーディアン',
    titleEn: 'Melody Guardian',
  },
  {
    level: 4,
    minXp: 400,
    nextLevelXp: 700,
    titleJa: 'ファンファーレ・スター',
    titleEn: 'Fanfare Star',
  },
  {
    level: 5,
    minXp: 700,
    nextLevelXp: 700,
    titleJa: 'プリズム・マエストロ',
    titleEn: 'Prism Maestro',
  },
];

const STAGES_LIST: readonly ThroughLineStage[] = [1, 2, 3, 4, 5];

/**
 * Pure Angry Birds 3-star scoring rubric:
 * - 3 stars: accuracy >= 92% AND zero rest/tie violations
 * - 2 stars: accuracy >= 80%
 * - 1 star:  accuracy >= 60%
 * - 0 stars: below 60%
 */
export function computeStarsFromTake(accuracyScore: number, restOrTieErrors: number): StarCount {
  const safeAccuracy = Number.isFinite(accuracyScore) ? accuracyScore : 0;
  const safeErrors = Number.isFinite(restOrTieErrors) ? Math.max(0, restOrTieErrors) : 0;
  if (safeAccuracy >= 0.92 && safeErrors === 0) return 3;
  if (safeAccuracy >= 0.8) return 2;
  if (safeAccuracy >= 0.6) return 1;
  return 0;
}

function clampStarCount(value: number): StarCount {
  if (value >= 3) return 3;
  if (value >= 2) return 2;
  if (value >= 1) return 1;
  return 0;
}

function resolveLearnerRank(xp: number): LearnerRankInfo {
  const safeXp = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0));
  let tier = LEARNER_RANK_TIERS[0];
  for (const candidate of LEARNER_RANK_TIERS) {
    if (safeXp >= candidate.minXp) {
      tier = candidate;
    }
  }
  const span = tier.nextLevelXp - tier.minXp;
  const levelProgressPercent =
    span <= 0 ? 100 : Math.max(0, Math.min(100, Math.round(((safeXp - tier.minXp) / span) * 100)));

  return {
    level: tier.level,
    titleJa: tier.titleJa,
    titleEn: tier.titleEn,
    nextLevelXp: tier.nextLevelXp,
    levelProgressPercent,
  };
}

function calendarDayDiff(prevDate: string, nextDate: string): number {
  const prevMs = Date.parse(`${prevDate}T00:00:00.000Z`);
  const nextMs = Date.parse(`${nextDate}T00:00:00.000Z`);
  if (!Number.isFinite(prevMs) || !Number.isFinite(nextMs)) return 0;
  return Math.round((nextMs - prevMs) / 86_400_000);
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
  const instrument = new Signal.State<InstrumentId>(options.initialInstrument ?? 'trumpet');
  const furiganaEnabled = new Signal.State<boolean>(options.initialFurigana ?? true);
  const concertPitchHz = new Signal.State<442 | 440>(options.initialConcertPitchHz ?? 442);
  const showConcertBadge = new Signal.State<boolean>(true);
  const showFingerings = new Signal.State<boolean>(true);
  const showRhythmSyllables = new Signal.State<boolean>(true);
  const showPlayhead = new Signal.State<boolean>(options.initialShowPlayhead ?? true);
  const metronomeEnabled = new Signal.State<boolean>(options.initialMetronomeEnabled ?? true);
  const metronomeFlashEnabled = new Signal.State<boolean>(
    options.initialMetronomeFlashEnabled ?? true,
  );
  const modality = new Signal.State<PracticeModality>(options.initialModality ?? 'clap-read');
  const scopeFilter = new Signal.State<ScopeFilter>(options.initialScopeFilter ?? 'through-line');
  const selectedSongId = new Signal.State<string>(defaultSongId);
  const selectedStage = new Signal.State<ThroughLineStage>(options.initialStage ?? 1);
  const selectedEtudeId = new Signal.State<string | null>(null);
  const tempoScale = new Signal.State<number>(1.0);
  const disappearingMetronome = new Signal.State<boolean>(false);

  const stageStars = new SignalMap<string, StarCount>(
    Object.entries(options.initialStageStars ?? {}).map(
      ([k, v]) => [k, clampStarCount(v)] as const,
    ),
  );
  const etudeStars = new SignalMap<string, StarCount>(
    Object.entries(options.initialEtudeStars ?? {}).map(
      ([k, v]) => [k, clampStarCount(v)] as const,
    ),
  );
  const prismXp = new Signal.State<number>(Math.max(0, options.initialPrismXp ?? 0));
  const dailyXp = new Signal.State<number>(Math.max(0, options.initialDailyXp ?? 0));
  const dailyXpGoal = new Signal.State<number>(Math.max(1, options.initialDailyXpGoal ?? 50));
  const streakDays = new Signal.State<number>(Math.max(0, options.initialStreakDays ?? 0));
  const lastPracticeDate = new Signal.State<string | null>(options.initialLastPracticeDate ?? null);

  const fsrsCards = new SignalMap<string, FsrsCardState>(
    (options.initialFsrsCards ?? []).map((card) => [card.atomId, card] as const),
  );
  const completedStages = new SignalMap<string, readonly ThroughLineStage[]>();
  const completedRhythmStages = new SignalMap<string, readonly ThroughLineStage[]>();
  const completedTrumpetStages = new SignalMap<string, readonly ThroughLineStage[]>();
  const keepsakes = new SignalArray<KeepsakeRecord>([...(options.initialKeepsakes ?? [])]);
  const dismissedTipIds = new SignalArray<string>([
    ...new Set((options.initialDismissedTipIds ?? []).filter((id) => id.trim().length > 0)),
  ]);

  /**
   * Number of stages cleared contiguously from Stage 1. A learner who somehow
   * holds Stage 3 without Stage 2 only counts as having cleared Stage 1, so
   * progression can never skip a stage.
   */
  function getContiguousClearedCount(songId: string): number {
    const completed = completedStages.get(songId) ?? [];
    let count = 0;
    while (count < 5 && completed.includes((count + 1) as ThroughLineStage)) {
      count += 1;
    }
    return count;
  }

  function getUnlockedStageForSong(songId: string): ThroughLineStage {
    return Math.min(5, getContiguousClearedCount(songId) + 1) as ThroughLineStage;
  }

  /** A world is cleared only when every one of its five stages is cleared. */
  function isWorldCleared(songId: string): boolean {
    return getContiguousClearedCount(songId) >= 5;
  }

  /**
   * World N is unlocked only when every earlier world is unlocked *and*
   * fully cleared — the whole chain must be complete.
   */
  function checkWorldUnlocked(songId: string): boolean {
    const idx = pack.throughLines.findIndex((s) => s.id === songId);
    if (idx < 0) return false;
    for (let i = 0; i < idx; i += 1) {
      const prior = pack.throughLines[i];
      if (prior && !isWorldCleared(prior.id)) return false;
    }
    return true;
  }

  const unlockedWorlds = new Signal.Computed<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    for (const song of pack.throughLines) {
      map[song.id] = checkWorldUnlocked(song.id);
    }
    return map;
  });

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
    const unlockedStage = getUnlockedStageForSong(songId);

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

  const totalStars = new Signal.Computed<number>(() => {
    let sum = 0;
    for (const stars of stageStars.values()) {
      sum += stars;
    }
    for (const stars of etudeStars.values()) {
      sum += stars;
    }
    return sum;
  });

  const maxStars = new Signal.Computed<number>(
    () => pack.throughLines.length * 5 * 2 * 3 + pack.rhythmEtudes.length * 3,
  );

  const dailyGoalPercent = new Signal.Computed<number>(() => {
    const goal = Math.max(1, dailyXpGoal.get());
    const earned = Math.max(0, dailyXp.get());
    return Math.max(0, Math.min(100, Math.round((earned / goal) * 100)));
  });

  const learnerRank = new Signal.Computed<LearnerRankInfo>(() => resolveLearnerRank(prismXp.get()));

  return {
    pack,
    dag,
    locale,
    instrument,
    furiganaEnabled,
    concertPitchHz,
    showConcertBadge,
    showFingerings,
    showRhythmSyllables,
    showPlayhead,
    metronomeEnabled,
    metronomeFlashEnabled,
    modality,
    scopeFilter,
    selectedSongId,
    selectedStage,
    selectedEtudeId,
    tempoScale,
    disappearingMetronome,
    stageStars,
    etudeStars,
    prismXp,
    dailyXp,
    dailyXpGoal,
    streakDays,
    lastPracticeDate,
    fsrsCards,
    completedStages,
    completedRhythmStages,
    completedTrumpetStages,
    keepsakes,
    dismissedTipIds,
    selectedSong,
    selectedStageSpec,
    dueQueue,
    activeExercise,
    throughLineProgress,
    readingFluencyScore,
    trumpetFluencyScore,
    totalStars,
    maxStars,
    dailyGoalPercent,
    learnerRank,
    unlockedWorlds,

    setLocale(next: Locale): void {
      locale.set(next);
    },

    toggleLocale(): void {
      locale.set(locale.get() === 'ja' ? 'en' : 'ja');
    },

    setInstrument(next: InstrumentId): void {
      instrument.set(next);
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
      if (!checkWorldUnlocked(songId)) {
        return;
      }
      selectedEtudeId.set(null);
      selectedSongId.set(songId);
      const unlocked = getUnlockedStageForSong(songId);
      const targetStage = (
        stage !== undefined ? Math.min(stage, unlocked) : Math.min(selectedStage.get(), unlocked)
      ) as ThroughLineStage;
      selectedStage.set(targetStage);
      if (scopeFilter.get() === 'rhythm-only') {
        modality.set('clap-read');
      } else {
        const policy = getStageModalityProfile(targetStage);
        const cur = modality.get();
        if (policy.allowInstrument && !policy.allowClap && cur === 'clap-read') {
          modality.set('trumpet-mic');
        } else if (policy.allowClap && !policy.allowInstrument && cur !== 'clap-read') {
          modality.set('clap-read');
        }
      }
    },

    selectStage(stage: ThroughLineStage): void {
      const songId = selectedSongId.get();
      if (!checkWorldUnlocked(songId)) {
        return;
      }
      const unlocked = getUnlockedStageForSong(songId);
      if (stage > unlocked) {
        return;
      }
      selectedEtudeId.set(null);
      selectedStage.set(stage);
      if (scopeFilter.get() === 'rhythm-only') {
        modality.set('clap-read');
      } else {
        const policy = getStageModalityProfile(stage);
        const cur = modality.get();
        if (policy.allowInstrument && !policy.allowClap && cur === 'clap-read') {
          modality.set('trumpet-mic');
        } else if (policy.allowClap && !policy.allowInstrument && cur !== 'clap-read') {
          modality.set('clap-read');
        }
      }
    },

    selectEtude(etudeId: string | null): void {
      selectedEtudeId.set(etudeId);
    },

    setTempoScale(scale: number): void {
      const clamped = Math.min(1.15, Math.max(0.55, Math.round(scale * 100) / 100));
      tempoScale.set(clamped);
    },

    dismissTip(tipId: string): void {
      const trimmed = tipId.trim();
      if (!trimmed) return;
      if (!dismissedTipIds.includes(trimmed)) {
        dismissedTipIds.push(trimmed);
      }
    },

    restoreAllTips(): void {
      if (dismissedTipIds.length > 0) {
        dismissedTipIds.splice(0, dismissedTipIds.length);
      }
    },

    isTipDismissed(tipId: string): boolean {
      return dismissedTipIds.includes(tipId);
    },

    isStageUnlocked(songId: string, stage: ThroughLineStage): boolean {
      if (!checkWorldUnlocked(songId)) return false;
      return stage === 1 || stage <= getUnlockedStageForSong(songId);
    },

    isWorldUnlocked(songId: string): boolean {
      return checkWorldUnlocked(songId);
    },

    getUnlockedStage(songId: string): ThroughLineStage {
      return getUnlockedStageForSong(songId);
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
      // Never record progress for a stage that is still locked — this keeps
      // the stage/world chain strictly sequential regardless of entry point.
      if (!checkWorldUnlocked(songId) || stage > getUnlockedStageForSong(songId)) {
        return;
      }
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

    recordTakeReward(input: TakeRewardInput): TakeRewardResult {
      const stars = computeStarsFromTake(input.accuracyScore, input.restOrTieErrors);
      const targetMap = input.kind === 'song-stage' ? stageStars : etudeStars;
      const previousBest = targetMap.get(input.key) ?? 0;
      const isNewBestStars = stars > previousBest;
      if (isNewBestStars) {
        targetMap.set(input.key, stars);
      }

      const baseXp = stars === 3 ? 25 : stars === 2 ? 18 : stars === 1 ? 12 : 5;
      const newStarBonus = isNewBestStars ? (stars - previousBest) * 5 : 0;
      const comboBonus = Math.min(15, Math.max(0, Math.floor((input.maxCombo || 0) / 2)));
      const xpEarned = baseXp + newStarBonus + comboBonus;

      const timestamp = input.nowIso ?? getNowIso();
      const today = timestamp.slice(0, 10);
      const prevDate = lastPracticeDate.get();
      let streakIncremented = false;

      if (prevDate === null) {
        streakDays.set(Math.max(1, streakDays.get() + 1));
        dailyXp.set(xpEarned);
        lastPracticeDate.set(today);
        streakIncremented = true;
      } else if (prevDate === today) {
        dailyXp.set(dailyXp.get() + xpEarned);
      } else {
        const diff = calendarDayDiff(prevDate, today);
        if (diff === 1) {
          streakDays.set(streakDays.get() + 1);
          dailyXp.set(xpEarned);
          lastPracticeDate.set(today);
          streakIncremented = true;
        } else if (diff > 1) {
          streakDays.set(1);
          dailyXp.set(xpEarned);
          lastPracticeDate.set(today);
          streakIncremented = true;
        } else {
          dailyXp.set(dailyXp.get() + xpEarned);
        }
      }

      prismXp.set(prismXp.get() + xpEarned);

      return {
        stars,
        isNewBestStars,
        xpEarned,
        streakIncremented,
      };
    },

    getSongStars(songId: string): SongStarsSummary {
      let earned = 0;
      const byStage = {} as Record<ThroughLineStage, StageStarBreakdown>;
      for (const stage of STAGES_LIST) {
        const rhythm = stageStars.get(`${songId}:${stage}:rhythm`) ?? 0;
        const trumpet = stageStars.get(`${songId}:${stage}:trumpet`) ?? 0;
        const best = Math.max(rhythm, trumpet) as StarCount;
        byStage[stage] = { rhythm, trumpet, best };
        earned += rhythm + trumpet;
      }
      return {
        earned,
        max: STAGES_LIST.length * 2 * 3,
        byStage,
      };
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
