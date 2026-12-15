import { PRISM_FANFARE_PACK } from '@sakiko/content-prism-fanfare';
import { describe, expect, it } from 'vitest';
import { auditContentPack, classifyDifficultyTier } from '../src/audit';

describe('auditContentPack — content, quality & difficulty progression', () => {
  it('audits all 3 worlds, 15 stages, and 6 rhythm etudes in PRISM_FANFARE_PACK', () => {
    const report = auditContentPack(PRISM_FANFARE_PACK);

    expect(report.packId).toBe('prism-fanfare');
    expect(report.validation.valid).toBe(true);
    expect(report.totalWorlds).toBe(3);
    expect(report.totalStages).toBe(15);
    expect(report.totalExercises).toBe(36);
    expect(report.overallQualityScore).toBeGreaterThanOrEqual(80);
    expect(report.summary.errorCount).toBe(0);

    for (const world of report.worlds) {
      expect(world.stages).toHaveLength(5);
      expect(world.difficultyCurve).toHaveLength(5);
      expect(world.summary.errorCount).toBe(0);

      for (let i = 0; i < world.stages.length; i += 1) {
        const st = world.stages[i];
        expect(st.stage).toBe(i + 1);
        expect(st.rhythm.metrics.printedMeasures).toBeGreaterThan(0);
        expect(st.rhythm.metrics.attackCount).toBeGreaterThan(0);
        expect(st.trumpet.metrics.printedMeasures).toBeGreaterThan(0);
        expect(st.trumpet.metrics.withinStageBounds).toBe(true);
        expect(st.trumpet.metrics.minWrittenPitch).not.toBeNull();
        expect(st.trumpet.metrics.maxWrittenPitch).not.toBeNull();
        expect(st.combinedDifficulty).toBeGreaterThan(0);
        expect(st.combinedDifficulty).toBeLessThanOrEqual(100);
        if (i === 0) {
          expect(st.deltaFromPrevious).toBeNull();
        } else {
          expect(st.deltaFromPrevious).not.toBeNull();
        }
      }

      // Stage 5 should be harder than Stage 1 in every world
      expect(world.stages[4].combinedDifficulty).toBeGreaterThan(
        world.stages[0].combinedDifficulty,
      );
    }

    expect(report.etudes).toHaveLength(6);
    for (const etude of report.etudes) {
      expect(etude.metrics.printedMeasures).toBeGreaterThan(0);
      expect(etude.status).not.toBe('error');
    }
  });

  it('flags missing NoFingerings variant and steep tempo jumps when pack content is degraded', () => {
    const baseWorld = PRISM_FANFARE_PACK.throughLines[0];
    const brokenPack = {
      ...PRISM_FANFARE_PACK,
      throughLines: [
        {
          ...baseWorld,
          stages: [
            baseWorld.stages[0],
            {
              ...baseWorld.stages[1],
              trumpetExercise: {
                ...baseWorld.stages[1].trumpetExercise,
                tempoBpm: baseWorld.stages[0].trumpetExercise.tempoBpm + 30,
                coachTip: {
                  ja: 'ピストン (1-2) を押して吹こう！',
                  en: 'Press valve (1-2) to play E4!',
                },
                coachTipNoFingerings: undefined,
              },
            },
            baseWorld.stages[2],
            baseWorld.stages[3],
            baseWorld.stages[4],
          ] as typeof baseWorld.stages,
        },
      ],
    };

    const report = auditContentPack(brokenPack);
    const stage2 = report.worlds[0].stages[1];
    expect(
      stage2.trumpet.checks.some(
        (c) => c.id.endsWith(':fingering-hygiene') && c.status === 'warning',
      ),
    ).toBe(true);
    expect(stage2.checks.some((c) => c.id.endsWith(':tempo-spike') && c.status === 'warning')).toBe(
      true,
    );
    expect(stage2.checks.some((c) => c.id.endsWith(':tempo-sync') && c.status === 'warning')).toBe(
      true,
    );
  });

  it('passes the Bilingual Copy & Furigana check for every exercise in PRISM_FANFARE_PACK', () => {
    const report = auditContentPack(PRISM_FANFARE_PACK);
    const exerciseAudits = [
      ...report.worlds.flatMap((world) =>
        world.stages.flatMap((stage) => [stage.rhythm, stage.trumpet]),
      ),
      ...report.etudes,
    ];
    expect(exerciseAudits).toHaveLength(report.totalExercises);

    const furiganaChecks = exerciseAudits.map((audit) => ({
      exerciseId: audit.exercise.id,
      check: audit.checks.find((c) => c.id === `${audit.exercise.id}:bilingual-furigana`),
    }));
    for (const { exerciseId, check } of furiganaChecks) {
      expect(check, exerciseId).toBeDefined();
      expect({ exerciseId, status: check?.status }).toEqual({ exerciseId, status: 'pass' });
    }
  });

  it('warns on Bilingual Copy & Furigana when a title has a kanji segment without a reading', () => {
    const baseWorld = PRISM_FANFARE_PACK.throughLines[0];
    const baseExercise = baseWorld.stages[0].rhythmExercise;
    const partialPack = {
      ...PRISM_FANFARE_PACK,
      throughLines: [
        {
          ...baseWorld,
          stages: [
            {
              ...baseWorld.stages[0],
              rhythmExercise: {
                ...baseExercise,
                title: {
                  ja: '基本の手拍子',
                  jaRuby: [{ text: '基本' }, { text: 'の' }, { text: '手拍子', rt: 'てびょうし' }],
                  en: 'Basic Claps',
                },
              },
            },
            baseWorld.stages[1],
            baseWorld.stages[2],
            baseWorld.stages[3],
            baseWorld.stages[4],
          ] as typeof baseWorld.stages,
        },
      ],
    };

    const report = auditContentPack(partialPack);
    const check = report.worlds[0].stages[0].rhythm.checks.find(
      (c) => c.id === `${baseExercise.id}:bilingual-furigana`,
    );
    expect(check?.status).toBe('warning');
  });

  it('classifies difficulty tiers cleanly across boundaries', () => {
    expect(classifyDifficultyTier(15)).toBe('beginner');
    expect(classifyDifficultyTier(35)).toBe('developing');
    expect(classifyDifficultyTier(55)).toBe('intermediate');
    expect(classifyDifficultyTier(72)).toBe('advanced');
    expect(classifyDifficultyTier(90)).toBe('master');
  });
});
