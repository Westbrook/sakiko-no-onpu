import type { FsrsCardState, FsrsRating } from './types';

/**
 * Pure deterministic FSRS v5 spaced-repetition scheduler.
 * Default weights correspond to FSRS-5 standard parameters, with target retention R = 0.90.
 */
export const FSRS_DEFAULT_RETENTION = 0.9;
export const FSRS_DECAY = -0.5;
export const FSRS_FACTOR = 19 / 81;

/** Standard FSRS v5 19-parameter weight vector. */
export const FSRS_V5_WEIGHTS: readonly number[] = [
  0.40255, // w0: initial stability for Again
  1.18385, // w1: initial stability for Hard
  3.173, // w2: initial stability for Good
  15.69105, // w3: initial stability for Easy
  7.1949, // w4: initial difficulty base
  0.5345, // w5: initial difficulty slope
  1.4604, // w6: difficulty update rate
  0.0046, // w7: mean reversion weight
  1.54575, // w8: stability recall growth
  0.1192, // w9: stability recall decay power
  1.01925, // w10: retrievability recall factor
  1.9395, // w11: forget stability base
  0.11, // w12: forget difficulty power
  0.29605, // w13: forget stability power
  2.2698, // w14: forget retrievability factor
  0.2315, // w15: hard penalty
  2.9898, // w16: easy bonus
  0.51655, // w17: same-day review factor
  0.6621, // w18: same-day review exponent
];

const MS_PER_DAY = 86_400_000;

export interface FsrsScheduleOptions {
  readonly targetRetention?: number;
  readonly weights?: readonly number[];
  readonly maxIntervalDays?: number;
}

export interface FsrsScheduleResult {
  readonly nextState: FsrsCardState;
  readonly retrievability: number;
  readonly triggerMicroRepair: boolean;
}

export interface PerformanceGradeInput {
  /** Overall normalized accuracy in [0, 1]. */
  readonly accuracyScore: number;
  /** Ratio of performed tempo to target tempo (e.g. 1.0 = 100%, 0.85 = 85%, 0.7 = 70%). */
  readonly tempoRatio: number;
  /** Number of false attacks during rests. */
  readonly restViolations: number;
  /** Number of false re-attacks on tied note continuations. */
  readonly tieViolations: number;
  /** Optional recall latency in milliseconds (e.g. sight-reading / flashcard response). */
  readonly recallLatencyMs?: number;
  /** Optional retry count in this attempt (0 = first take). */
  readonly retryCount?: number;
  /** Optional subdivision assist active during the take. */
  readonly usedSubdivisionAssist?: boolean;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function addDaysIso(isoTimestamp: string, days: number): string {
  const baseMs = Date.parse(isoTimestamp);
  return new Date(baseMs + days * MS_PER_DAY).toISOString();
}

/** Create an initial FSRS card state for an unreviewed SkillAtom. */
export function createInitialFsrsCard(
  atomId: string,
  nowIso: string = new Date().toISOString(),
): FsrsCardState {
  return {
    atomId,
    state: 'new',
    stability: 0,
    difficulty: 5.0,
    elapsedDays: 0,
    scheduledDays: 0,
    reps: 0,
    lapses: 0,
    lastReviewAt: null,
    dueAt: nowIso,
  };
}

/**
 * Compute FSRS v5 retrievability R(t, S) in [0, 1].
 * Returns 1 when stability <= 0 or elapsedDays <= 0.
 */
export function computeRetrievability(elapsedDays: number, stability: number): number {
  if (stability <= 0 || elapsedDays <= 0) return 1;
  return (1 + FSRS_FACTOR * (elapsedDays / stability)) ** FSRS_DECAY;
}

/** Compute next interval in days for a given stability and target retention. */
export function computeIntervalDays(
  stability: number,
  targetRetention = FSRS_DEFAULT_RETENTION,
  maxIntervalDays = 365,
): number {
  const safeRetention = clamp(targetRetention, 0.7, 0.99);
  const raw = (stability / FSRS_FACTOR) * (safeRetention ** (1 / FSRS_DECAY) - 1);
  return clamp(Math.round(raw * 100) / 100, 0.01, maxIntervalDays);
}

function initialStability(rating: FsrsRating, w: readonly number[]): number {
  return Math.max(0.1, w[rating - 1]);
}

function initialDifficulty(rating: FsrsRating, w: readonly number[]): number {
  const d0 = w[4] - Math.exp(w[5] * (rating - 1)) + 1;
  return clamp(d0, 1, 10);
}

function nextDifficulty(
  currentDifficulty: number,
  rating: FsrsRating,
  w: readonly number[],
): number {
  const d0Easy = initialDifficulty(4, w);
  const deltaD = -w[6] * (rating - 3);
  const linearD = currentDifficulty + (deltaD * (10 - currentDifficulty)) / 9;
  const reverted = w[7] * d0Easy + (1 - w[7]) * linearD;
  return clamp(reverted, 1, 10);
}

function nextRecallStability(
  difficulty: number,
  stability: number,
  retrievability: number,
  rating: FsrsRating,
  w: readonly number[],
): number {
  const hardPenalty = rating === 2 ? w[15] : 1;
  const easyBonus = rating === 4 ? w[16] : 1;
  const factor =
    Math.exp(w[8]) *
    (11 - difficulty) *
    stability ** -w[9] *
    (Math.exp((1 - retrievability) * w[10]) - 1) *
    hardPenalty *
    easyBonus;
  return Math.max(0.1, stability * (1 + factor));
}

function nextForgetStability(
  difficulty: number,
  stability: number,
  retrievability: number,
  w: readonly number[],
): number {
  const next =
    w[11] *
    difficulty ** -w[12] *
    ((stability + 1) ** w[13] - 1) *
    Math.exp((1 - retrievability) * w[14]);
  return Math.max(0.1, Math.min(next, stability));
}

function sameDayStability(stability: number, rating: FsrsRating, w: readonly number[]): number {
  return Math.max(0.1, stability * Math.exp(w[17] * (rating - 3 + w[18])));
}

/**
 * Pure deterministic FSRS v5 scheduler.
 * Updates stability, difficulty, scheduled interval, and flags `triggerMicroRepair` when rating === 1.
 */
export function scheduleCard(
  card: FsrsCardState,
  rating: FsrsRating,
  nowIso: string,
  options: FsrsScheduleOptions = {},
): FsrsScheduleResult {
  const w = options.weights ?? FSRS_V5_WEIGHTS;
  const targetRetention = options.targetRetention ?? FSRS_DEFAULT_RETENTION;
  const maxIntervalDays = options.maxIntervalDays ?? 365;

  const elapsedDays =
    card.lastReviewAt === null
      ? 0
      : Math.max(0, (Date.parse(nowIso) - Date.parse(card.lastReviewAt)) / MS_PER_DAY);

  const retrievability =
    card.state === 'new' ? 1 : computeRetrievability(elapsedDays, card.stability);

  let nextStability: number;
  let nextDiff: number;
  let nextLifecycle: FsrsCardState['state'];
  let lapses = card.lapses;

  if (card.state === 'new') {
    nextStability = initialStability(rating, w);
    nextDiff = initialDifficulty(rating, w);
    nextLifecycle = rating === 1 ? 'learning' : 'review';
    if (rating === 1) lapses += 1;
  } else {
    nextDiff = nextDifficulty(card.difficulty, rating, w);
    if (rating === 1) {
      nextStability = nextForgetStability(nextDiff, card.stability, retrievability, w);
      nextLifecycle = 'relearning';
      lapses += 1;
    } else if (elapsedDays < 1) {
      nextStability = sameDayStability(card.stability, rating, w);
      nextLifecycle = 'review';
    } else {
      nextStability = nextRecallStability(nextDiff, card.stability, retrievability, rating, w);
      nextLifecycle = 'review';
    }
  }

  let scheduledDays: number;
  if (rating === 1) {
    // Short-interval re-consolidation (10 minutes = ~0.007 days) after Micro-Repair Loop
    scheduledDays = Math.round((10 / (24 * 60)) * 10000) / 10000;
  } else if (card.state === 'new' && rating === 2) {
    // Hard on first attempt: review again within ~12 hours
    scheduledDays = 0.5;
  } else {
    scheduledDays = Math.max(
      1,
      Math.round(computeIntervalDays(nextStability, targetRetention, maxIntervalDays)),
    );
  }

  const nextState: FsrsCardState = {
    atomId: card.atomId,
    state: nextLifecycle,
    stability: Math.round(nextStability * 10000) / 10000,
    difficulty: Math.round(nextDiff * 10000) / 10000,
    elapsedDays: Math.round(elapsedDays * 10000) / 10000,
    scheduledDays,
    reps: card.reps + 1,
    lapses,
    lastReviewAt: nowIso,
    dueAt: addDaysIso(nowIso, scheduledDays),
  };

  return {
    nextState,
    retrievability: Math.round(retrievability * 10000) / 10000,
    triggerMicroRepair: rating === 1,
  };
}

/**
 * Objective Auto-Grading Rubric -> FSRS Rating (1..4):
 * - 4 (Easy): >=92% accuracy at >=100% target tempo, zero rest/tie violations, first take, fast recall (<900ms if measured).
 * - 3 (Good): >=80% accuracy at >=95% target tempo (or >=90% at >=85% tempo scaffold) with <=1 minor violation.
 * - 2 (Hard): >=65% accuracy, or completed with tempo step-down (70% BPM), subdivision assist, or retries.
 * - 1 (Again): Rhythm/pitch breakdown (<65% accuracy or >=2 rest/tie violations) -> triggers Micro-Repair Loop.
 */
export function gradeFromPerformance(input: PerformanceGradeInput): FsrsRating {
  const {
    accuracyScore,
    tempoRatio,
    restViolations,
    tieViolations,
    recallLatencyMs,
    retryCount = 0,
    usedSubdivisionAssist = false,
  } = input;

  const totalViolations = restViolations + tieViolations;

  if (accuracyScore < 0.65 || totalViolations >= 2) {
    return 1;
  }

  const fastRecall = recallLatencyMs === undefined || recallLatencyMs <= 900;
  if (
    accuracyScore >= 0.92 &&
    tempoRatio >= 0.99 &&
    totalViolations === 0 &&
    retryCount === 0 &&
    !usedSubdivisionAssist &&
    fastRecall
  ) {
    return 4;
  }

  if (
    totalViolations <= 1 &&
    retryCount <= 1 &&
    !usedSubdivisionAssist &&
    ((accuracyScore >= 0.8 && tempoRatio >= 0.95) || (accuracyScore >= 0.9 && tempoRatio >= 0.85))
  ) {
    return 3;
  }

  return 2;
}

/** Helper to check whether a card is currently due for review. */
export function isCardDue(card: FsrsCardState, nowIso: string): boolean {
  return Date.parse(card.dueAt) <= Date.parse(nowIso);
}
