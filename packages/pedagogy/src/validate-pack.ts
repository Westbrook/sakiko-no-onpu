import { createSkillDagForPack, type SkillDag } from './dag';
import { meterQuarterBeats, type ParsedScore, parseScoreHtml } from './roadmap';
import { getStageWrittenRange, parsePitchName } from './transposition';
import type { ContentPack, ExerciseSpec, RubyText } from './types';

export interface PackValidationIssue {
  readonly path: string;
  readonly severity: 'error' | 'warning';
  readonly message: string;
}

export interface PackValidationResult {
  readonly valid: boolean;
  readonly issues: readonly PackValidationIssue[];
}

function checkRubyText(
  value: RubyText | undefined,
  path: string,
  issues: PackValidationIssue[],
): void {
  if (!value) {
    issues.push({ path, severity: 'error', message: 'Missing bilingual RubyText object' });
    return;
  }
  if (!value.ja || value.ja.trim().length === 0) {
    issues.push({
      path: `${path}.ja`,
      severity: 'error',
      message: 'Japanese text (ja) must be non-empty',
    });
  }
  if (!value.en || value.en.trim().length === 0) {
    issues.push({
      path: `${path}.en`,
      severity: 'error',
      message: 'English text (en) must be non-empty',
    });
  }
}

function validateExercise(
  exercise: ExerciseSpec,
  path: string,
  validAtomIds: ReadonlySet<string>,
  issues: PackValidationIssue[],
): void {
  if (!exercise.id || exercise.id.trim().length === 0) {
    issues.push({
      path: `${path}.id`,
      severity: 'error',
      message: 'Exercise id must be non-empty',
    });
  }
  checkRubyText(exercise.title, `${path}.title`, issues);
  if (exercise.subtitleNoFingerings) {
    checkRubyText(exercise.subtitleNoFingerings, `${path}.subtitleNoFingerings`, issues);
  }
  checkRubyText(exercise.coachTip, `${path}.coachTip`, issues);
  if (exercise.coachTipNoFingerings) {
    checkRubyText(exercise.coachTipNoFingerings, `${path}.coachTipNoFingerings`, issues);
  }

  if (exercise.tempoBpm < 40 || exercise.tempoBpm > 220) {
    issues.push({
      path: `${path}.tempoBpm`,
      severity: 'error',
      message: `Tempo ${exercise.tempoBpm} BPM is outside [40, 220]`,
    });
  }

  if (exercise.skillAtomIds.length === 0) {
    issues.push({
      path: `${path}.skillAtomIds`,
      severity: 'error',
      message: 'Exercise must reference at least one SkillAtom',
    });
  }
  for (const atomId of exercise.skillAtomIds) {
    if (!validAtomIds.has(atomId)) {
      issues.push({
        path: `${path}.skillAtomIds`,
        severity: 'error',
        message: `Unknown SkillAtom id "${atomId}"`,
      });
    }
  }

  if (!exercise.scoreHtml?.includes('<music-staff')) {
    issues.push({
      path: `${path}.scoreHtml`,
      severity: 'error',
      message: 'scoreHtml must contain a <music-staff> element',
    });
    return;
  }

  let parsed: ParsedScore;
  try {
    parsed = parseScoreHtml(exercise.scoreHtml);
  } catch (err) {
    issues.push({
      path: `${path}.scoreHtml`,
      severity: 'error',
      message: `Failed to parse scoreHtml: ${err instanceof Error ? err.message : String(err)}`,
    });
    return;
  }

  if (parsed.measures.length === 0) {
    issues.push({
      path: `${path}.scoreHtml`,
      severity: 'error',
      message: 'Score must contain at least one <music-measure>',
    });
    return;
  }

  const expectedBeats = meterQuarterBeats(exercise.meter);
  const stageBounds = getStageWrittenRange(exercise.stage);

  for (const measure of parsed.measures) {
    if (!measure.isPickup && Math.abs(measure.totalBeats - expectedBeats) > 0.001) {
      issues.push({
        path: `${path}.scoreHtml.measure[${measure.index}]`,
        severity: 'error',
        message: `Measure ${measure.index + 1} has ${measure.totalBeats} quarter beats, expected ${expectedBeats} for ${exercise.meter.beats}/${exercise.meter.beatType}`,
      });
    }

    for (const ev of measure.events) {
      if (ev.kind === 'note') {
        if (!ev.writtenPitch) {
          issues.push({
            path: `${path}.scoreHtml.measure[${measure.index}]`,
            severity: 'error',
            message: 'Pitched <music-note> is missing a pitch attribute',
          });
          continue;
        }
        const parsedPitch = parsePitchName(ev.writtenPitch);
        if (!parsedPitch) {
          issues.push({
            path: `${path}.scoreHtml.measure[${measure.index}]`,
            severity: 'error',
            message: `Invalid pitch "${ev.writtenPitch}"`,
          });
          continue;
        }
        if (parsedPitch.midi < stageBounds.minMidi || parsedPitch.midi > stageBounds.maxMidi) {
          issues.push({
            path: `${path}.scoreHtml.measure[${measure.index}]`,
            severity: 'error',
            message: `Written pitch ${ev.writtenPitch} (MIDI ${parsedPitch.midi}) is outside embouchure-safe Stage ${exercise.stage} bounds [${stageBounds.minMidi}, ${stageBounds.maxMidi}]`,
          });
        }
      }
    }
  }
}

/**
 * Runtime validator for ContentPack manifests.
 * Checks bilingual copy completeness, SkillAtom DAG references, 5-stage telescoping structure,
 * exact measure beat totals matching meter, and embouchure-safe pitch bounds.
 */
export function validateContentPack(pack: ContentPack): PackValidationResult {
  const issues: PackValidationIssue[] = [];

  if (!pack.id || pack.id.trim().length === 0) {
    issues.push({ path: 'id', severity: 'error', message: 'Pack id must be non-empty' });
  }
  if (!pack.version || pack.version.trim().length === 0) {
    issues.push({ path: 'version', severity: 'error', message: 'Pack version must be non-empty' });
  }
  checkRubyText(pack.name, 'name', issues);
  checkRubyText(pack.description, 'description', issues);

  let dag: SkillDag;
  try {
    dag = createSkillDagForPack(pack);
  } catch (err) {
    issues.push({
      path: 'customAtoms',
      severity: 'error',
      message: err instanceof Error ? err.message : String(err),
    });
    return { valid: false, issues };
  }

  const validAtomIds = new Set(dag.getAllAtoms().map((a) => a.id));
  const seenExerciseIds = new Set<string>();

  const trackExerciseId = (id: string, path: string): void => {
    if (seenExerciseIds.has(id)) {
      issues.push({
        path,
        severity: 'error',
        message: `Duplicate exercise id "${id}"`,
      });
    }
    seenExerciseIds.add(id);
  };

  if (pack.throughLines.length === 0) {
    issues.push({
      path: 'throughLines',
      severity: 'error',
      message: 'ContentPack must contain at least one ThroughLineSong',
    });
  }

  for (let sIdx = 0; sIdx < pack.throughLines.length; sIdx += 1) {
    const song = pack.throughLines[sIdx];
    const songPath = `throughLines[${sIdx}]`;
    checkRubyText(song.title, `${songPath}.title`, issues);
    checkRubyText(song.subtitle, `${songPath}.subtitle`, issues);

    if (song.stages.length !== 5) {
      issues.push({
        path: `${songPath}.stages`,
        severity: 'error',
        message: `ThroughLineSong "${song.id}" must have exactly 5 stages`,
      });
    }

    for (let stIdx = 0; stIdx < song.stages.length; stIdx += 1) {
      const stageSpec = song.stages[stIdx];
      const stagePath = `${songPath}.stages[${stIdx}]`;
      if (stageSpec.stage !== stIdx + 1) {
        issues.push({
          path: `${stagePath}.stage`,
          severity: 'error',
          message: `Expected stage ${stIdx + 1}, received ${stageSpec.stage}`,
        });
      }
      checkRubyText(stageSpec.name, `${stagePath}.name`, issues);
      checkRubyText(stageSpec.storyBeat, `${stagePath}.storyBeat`, issues);
      if (stageSpec.storyBeatNoFingerings) {
        checkRubyText(
          stageSpec.storyBeatNoFingerings,
          `${stagePath}.storyBeatNoFingerings`,
          issues,
        );
      }

      if (stageSpec.rhythmExercise.pillar !== 'rhythm-reading') {
        issues.push({
          path: `${stagePath}.rhythmExercise.pillar`,
          severity: 'error',
          message: 'rhythmExercise must belong to the "rhythm-reading" pillar',
        });
      }

      trackExerciseId(stageSpec.rhythmExercise.id, `${stagePath}.rhythmExercise.id`);
      validateExercise(
        stageSpec.rhythmExercise,
        `${stagePath}.rhythmExercise`,
        validAtomIds,
        issues,
      );

      trackExerciseId(stageSpec.trumpetExercise.id, `${stagePath}.trumpetExercise.id`);
      validateExercise(
        stageSpec.trumpetExercise,
        `${stagePath}.trumpetExercise`,
        validAtomIds,
        issues,
      );
    }
  }

  for (let eIdx = 0; eIdx < pack.rhythmEtudes.length; eIdx += 1) {
    const etude = pack.rhythmEtudes[eIdx];
    const etudePath = `rhythmEtudes[${eIdx}]`;
    checkRubyText(etude.title, `${etudePath}.title`, issues);
    checkRubyText(etude.focusLabel, `${etudePath}.focusLabel`, issues);

    if (etude.exercise.pillar !== 'rhythm-reading') {
      issues.push({
        path: `${etudePath}.exercise.pillar`,
        severity: 'error',
        message: 'Standalone RhythmEtude exercise must belong to the "rhythm-reading" pillar',
      });
    }

    trackExerciseId(etude.exercise.id, `${etudePath}.exercise.id`);
    validateExercise(etude.exercise, `${etudePath}.exercise`, validAtomIds, issues);
  }

  return {
    valid: issues.every((i) => i.severity !== 'error'),
    issues,
  };
}
