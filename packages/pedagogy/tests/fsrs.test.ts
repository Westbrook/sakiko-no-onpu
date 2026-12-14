import { describe, expect, it } from 'vitest';
import {
  computeRetrievability,
  createInitialFsrsCard,
  gradeFromPerformance,
  isCardDue,
  scheduleCard,
} from '../src/fsrs';

describe('FSRS v5 scheduler & performance grading', () => {
  const T0 = '2026-12-01T09:00:00.000Z';

  it('schedules initial reviews deterministically across ratings 1..4', () => {
    const card = createInitialFsrsCard('rhythm:quarter-pulse', T0);

    const again = scheduleCard(card, 1, T0);
    const hard = scheduleCard(card, 2, T0);
    const good = scheduleCard(card, 3, T0);
    const easy = scheduleCard(card, 4, T0);

    expect(again.triggerMicroRepair).toBe(true);
    expect(again.nextState.lapses).toBe(1);
    expect(again.nextState.scheduledDays).toBeLessThan(0.02);

    expect(hard.triggerMicroRepair).toBe(false);
    expect(good.nextState.stability).toBeGreaterThan(hard.nextState.stability);
    expect(easy.nextState.stability).toBeGreaterThan(good.nextState.stability);
    expect(easy.nextState.scheduledDays).toBeGreaterThan(good.nextState.scheduledDays);
    expect(easy.nextState.difficulty).toBeLessThan(good.nextState.difficulty);
  });

  it('grows stability on spaced successful recall and decays stability on lapse', () => {
    const card0 = createInitialFsrsCard('pitch:c4-open', T0);
    const rev1 = scheduleCard(card0, 3, T0).nextState;

    const after3Days = '2026-12-04T09:00:00.000Z';
    const r = computeRetrievability(3, rev1.stability);
    expect(r).toBeGreaterThan(0.85);
    expect(r).toBeLessThan(0.95);

    const rev2 = scheduleCard(rev1, 3, after3Days);
    expect(rev2.nextState.stability).toBeGreaterThan(rev1.stability);
    expect(rev2.nextState.reps).toBe(2);

    const after10Days = '2026-12-14T09:00:00.000Z';
    const lapse = scheduleCard(rev2.nextState, 1, after10Days);
    expect(lapse.triggerMicroRepair).toBe(true);
    expect(lapse.nextState.state).toBe('relearning');
    expect(lapse.nextState.stability).toBeLessThan(rev2.nextState.stability);
    expect(lapse.nextState.lapses).toBe(1);
  });

  it('grades performance metrics into objective FSRS ratings 1..4', () => {
    expect(
      gradeFromPerformance({
        accuracyScore: 0.96,
        tempoRatio: 1.0,
        restViolations: 0,
        tieViolations: 0,
        recallLatencyMs: 650,
      }),
    ).toBe(4);

    expect(
      gradeFromPerformance({
        accuracyScore: 0.85,
        tempoRatio: 1.0,
        restViolations: 0,
        tieViolations: 0,
      }),
    ).toBe(3);

    expect(
      gradeFromPerformance({
        accuracyScore: 0.91,
        tempoRatio: 0.85,
        restViolations: 0,
        tieViolations: 0,
      }),
    ).toBe(3);

    expect(
      gradeFromPerformance({
        accuracyScore: 0.82,
        tempoRatio: 0.7,
        restViolations: 0,
        tieViolations: 0,
        usedSubdivisionAssist: true,
      }),
    ).toBe(2);

    expect(
      gradeFromPerformance({
        accuracyScore: 0.85,
        tempoRatio: 1.0,
        restViolations: 2,
        tieViolations: 0,
      }),
    ).toBe(1);
  });

  it('checks due timestamps accurately', () => {
    const card = createInitialFsrsCard('rhythm:quarter-rest', T0);
    const next = scheduleCard(card, 3, T0).nextState;
    expect(isCardDue(next, T0)).toBe(false);
    expect(isCardDue(next, '2026-12-10T09:00:00.000Z')).toBe(true);
  });
});
