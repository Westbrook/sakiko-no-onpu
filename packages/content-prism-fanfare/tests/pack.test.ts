import {
  createSkillDagForPack,
  getStageWrittenRange,
  meterQuarterBeats,
  parsePitchName,
  parseScoreHtml,
  type RubyText,
  resolveExerciseCoachTip,
  resolveExerciseSubtitle,
  resolveStageStoryBeat,
  validateContentPack,
} from '@sakiko/pedagogy';
import { describe, expect, it } from 'vitest';
import {
  getAllPackExercises,
  PRISM_FANFARE_PACK,
  PRISM_RHYTHM_ETUDES,
  PRISM_THEME_PALETTE,
  PRISM_THROUGH_LINES,
} from '../src/index.js';

function assertBilingualRubyText(value: RubyText, label: string): void {
  expect(value.ja.trim().length, `${label}.ja should be non-empty`).toBeGreaterThan(0);
  expect(value.en.trim().length, `${label}.en should be non-empty`).toBeGreaterThan(0);
  if (value.jaRuby) {
    const joined = value.jaRuby.map((seg) => seg.text).join('');
    expect(joined, `${label}.jaRuby segments should reconstruct ja exactly`).toBe(value.ja);
  }
}

describe('@sakiko/content-prism-fanfare pack validation', () => {
  it('passes @sakiko/pedagogy validateContentPack with zero errors', () => {
    const result = validateContentPack(PRISM_FANFARE_PACK);
    expect(result.issues).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('provides 3 complete 5-stage Through-Line songs in Concert Bb (written C major)', () => {
    expect(PRISM_THROUGH_LINES).toHaveLength(3);
    expect(PRISM_THROUGH_LINES.map((s) => s.id)).toEqual([
      'sparkling-prism-march',
      'duet-courage-fanfare',
      'starlight-ribbon-waltz',
    ]);

    for (const song of PRISM_THROUGH_LINES) {
      expect(song.writtenKey).toBe('C');
      expect(song.concertKey).toBe('Bb');
      expect(song.transposeSemitones).toBe(-2);
      expect(song.stages).toHaveLength(5);
      expect(song.backingTrack.concertKey).toBe('Bb');
      expect(song.backingTrack.chords.length).toBeGreaterThanOrEqual(8);

      for (let i = 0; i < 5; i += 1) {
        const stageSpec = song.stages[i];
        expect(stageSpec.stage).toBe(i + 1);
        expect(stageSpec.rhythmExercise.pillar).toBe('rhythm-reading');
        expect(stageSpec.rhythmExercise.transposeSemitones).toBe(0);
        expect(stageSpec.rhythmExercise.throughLineId).toBe(song.id);
        expect(stageSpec.trumpetExercise.pillar).toBe('trumpet-pitch');
        expect(stageSpec.trumpetExercise.writtenKey).toBe('C');
        expect(stageSpec.trumpetExercise.transposeSemitones).toBe(-2);
        expect(stageSpec.trumpetExercise.throughLineId).toBe(song.id);
      }
    }
  });

  it('provides 6 standalone progressive horn-free rhythm & reading etudes', () => {
    expect(PRISM_RHYTHM_ETUDES).toHaveLength(6);
    expect(PRISM_RHYTHM_ETUDES.map((e) => e.order)).toEqual([1, 2, 3, 4, 5, 6]);

    for (const etude of PRISM_RHYTHM_ETUDES) {
      expect(etude.exercise.pillar).toBe('rhythm-reading');
      expect(etude.exercise.transposeSemitones).toBe(0);
      expect(etude.exercise.modalities).toContain('clap-read');
    }

    // Verify Etude 5 includes disappearing metronome configuration
    const etude5 = PRISM_RHYTHM_ETUDES[4];
    expect(etude5.exercise.disappearingMetronome).toBeDefined();
    expect(etude5.exercise.disappearingMetronome?.silentBars).toBeGreaterThanOrEqual(2);

    // Verify Etude 6 includes volta endings & D.S. al Coda navigation
    const etude6Parsed = parseScoreHtml(PRISM_RHYTHM_ETUDES[5].exercise.scoreHtml);
    expect(etude6Parsed.measures.some((m) => m.ending === 1)).toBe(true);
    expect(etude6Parsed.measures.some((m) => m.ending === 2)).toBe(true);
    expect(etude6Parsed.measures.some((m) => m.navMarker === 'segno')).toBe(true);
    expect(etude6Parsed.measures.some((m) => m.navJump === 'ds-al-coda')).toBe(true);
    expect(etude6Parsed.measures.some((m) => m.navMarker === 'coda')).toBe(true);
  });

  it('ensures every measure rational duration matches its declared meter', () => {
    const exercises = getAllPackExercises(PRISM_FANFARE_PACK);
    expect(exercises).toHaveLength(36); // 3 songs * 5 stages * 2 + 6 etudes

    for (const ex of exercises) {
      const parsed = parseScoreHtml(ex.scoreHtml);
      const expectedBeats = meterQuarterBeats(ex.meter);
      expect(parsed.measures.length, `${ex.id} should have measures`).toBeGreaterThan(0);

      for (const measure of parsed.measures) {
        if (!measure.isPickup) {
          expect(
            measure.totalBeats,
            `${ex.id} measure ${measure.index + 1} should total ${expectedBeats} beats`,
          ).toBeCloseTo(expectedBeats, 5);
        }
      }
    }
  });

  it('keeps every written trumpet pitch within embouchure-safe stage bounds', () => {
    const exercises = getAllPackExercises(PRISM_FANFARE_PACK);

    for (const ex of exercises) {
      const parsed = parseScoreHtml(ex.scoreHtml);
      const bounds = getStageWrittenRange(ex.stage);
      const explicitMin = ex.minWrittenPitch ? parsePitchName(ex.minWrittenPitch)?.midi : undefined;
      const explicitMax = ex.maxWrittenPitch ? parsePitchName(ex.maxWrittenPitch)?.midi : undefined;

      for (const measure of parsed.measures) {
        for (const ev of measure.events) {
          if (ev.kind === 'note' && ev.writtenPitch) {
            const pitch = parsePitchName(ev.writtenPitch);
            expect(pitch, `${ex.id} invalid pitch ${ev.writtenPitch}`).not.toBeNull();
            if (pitch) {
              expect(
                pitch.midi,
                `${ex.id} pitch ${ev.writtenPitch} below stage ${ex.stage} min`,
              ).toBeGreaterThanOrEqual(bounds.minMidi);
              expect(
                pitch.midi,
                `${ex.id} pitch ${ev.writtenPitch} above stage ${ex.stage} max`,
              ).toBeLessThanOrEqual(bounds.maxMidi);

              if (explicitMin !== undefined) {
                expect(pitch.midi).toBeGreaterThanOrEqual(explicitMin);
              }
              if (explicitMax !== undefined) {
                expect(pitch.midi).toBeLessThanOrEqual(explicitMax);
              }
            }
          }
        }
      }
    }
  });

  it('references only valid SkillAtom IDs present in the pedagogy DAG', () => {
    const dag = createSkillDagForPack(PRISM_FANFARE_PACK);
    const validIds = new Set(dag.getAllAtoms().map((a) => a.id));

    for (const song of PRISM_THROUGH_LINES) {
      for (const stage of song.stages) {
        for (const atomId of stage.targetAtoms) {
          expect(
            validIds.has(atomId),
            `Unknown targetAtom "${atomId}" on ${song.id} s${stage.stage}`,
          ).toBe(true);
        }
      }
    }

    for (const ex of getAllPackExercises(PRISM_FANFARE_PACK)) {
      expect(ex.skillAtomIds.length).toBeGreaterThan(0);
      for (const atomId of ex.skillAtomIds) {
        expect(validIds.has(atomId), `Unknown skillAtomId "${atomId}" on ${ex.id}`).toBe(true);
      }
    }
  });

  it('provides complete bilingual ja/en copy and consistent <ruby> metadata everywhere', () => {
    assertBilingualRubyText(PRISM_FANFARE_PACK.name, 'pack.name');
    assertBilingualRubyText(PRISM_FANFARE_PACK.description, 'pack.description');

    for (const song of PRISM_THROUGH_LINES) {
      assertBilingualRubyText(song.title, `${song.id}.title`);
      assertBilingualRubyText(song.subtitle, `${song.id}.subtitle`);
      for (const stage of song.stages) {
        assertBilingualRubyText(stage.name, `${song.id}.s${stage.stage}.name`);
        assertBilingualRubyText(stage.storyBeat, `${song.id}.s${stage.stage}.storyBeat`);
        if (stage.storyBeatNoFingerings) {
          assertBilingualRubyText(
            stage.storyBeatNoFingerings,
            `${song.id}.s${stage.stage}.storyBeatNoFingerings`,
          );
        }
      }
    }

    for (const etude of PRISM_RHYTHM_ETUDES) {
      assertBilingualRubyText(etude.title, `${etude.id}.title`);
      assertBilingualRubyText(etude.focusLabel, `${etude.id}.focusLabel`);
    }

    for (const ex of getAllPackExercises(PRISM_FANFARE_PACK)) {
      assertBilingualRubyText(ex.title, `${ex.id}.title`);
      if (ex.subtitle) {
        assertBilingualRubyText(ex.subtitle, `${ex.id}.subtitle`);
      }
      if (ex.subtitleNoFingerings) {
        assertBilingualRubyText(ex.subtitleNoFingerings, `${ex.id}.subtitleNoFingerings`);
      }
      assertBilingualRubyText(ex.coachTip, `${ex.id}.coachTip`);
      if (ex.coachTipNoFingerings) {
        assertBilingualRubyText(ex.coachTipNoFingerings, `${ex.id}.coachTipNoFingerings`);
      }
    }
  });

  it('never leaks trumpet valve numbers or fingering terms in resolved copy when showFingerings is false', () => {
    const forbiddenJa = [
      '1-2',
      '1-3',
      '2-3',
      '1-2-3',
      '（0）',
      '（1）',
      '（2）',
      '(0)',
      '(1)',
      '(2)',
      '開放',
      '運指',
      'ピストン',
      '1番、',
      '・1番',
    ] as const;

    const forbiddenEn = [
      '1-2',
      '1-3',
      '2-3',
      '1-2-3',
      '(0)',
      '(1)',
      '(2)',
      'open 0',
      'open (0)',
      'open-valve',
      'open high',
      'valves',
      'valve',
      'fingering',
    ] as const;

    const assertNoValveLeak = (value: RubyText, label: string): void => {
      assertBilingualRubyText(value, label);
      for (const token of forbiddenJa) {
        expect(value.ja, `${label}.ja should not contain "${token}"`).not.toContain(token);
      }
      const lowerEn = value.en.toLowerCase();
      for (const token of forbiddenEn) {
        expect(lowerEn, `${label}.en should not contain "${token}"`).not.toContain(token);
      }
    };

    for (const song of PRISM_THROUGH_LINES) {
      for (const stage of song.stages) {
        assertNoValveLeak(
          resolveStageStoryBeat(stage, false),
          `${song.id}.s${stage.stage}.storyBeat`,
        );
      }
    }

    for (const ex of getAllPackExercises(PRISM_FANFARE_PACK)) {
      assertNoValveLeak(resolveExerciseCoachTip(ex, false), `${ex.id}.coachTip`);
      const resolvedSubtitle = resolveExerciseSubtitle(ex, false);
      if (resolvedSubtitle) {
        assertNoValveLeak(resolvedSubtitle, `${ex.id}.subtitle`);
      }
    }

    // Spot-check Stage 1 trumpet in Sparkling Prism March
    const marchStage1Trumpet = PRISM_THROUGH_LINES[0].stages[0].trumpetExercise;
    expect(resolveExerciseCoachTip(marchStage1Trumpet, true).en).toContain('(open 0)');
    expect(resolveExerciseCoachTip(marchStage1Trumpet, true).en).toContain('(1-2)');
    expect(resolveExerciseCoachTip(marchStage1Trumpet, false).en).toBe(
      'Just two friendly notes—written C4 and E4. Blow a warm, steady airstream!',
    );
    expect(resolveExerciseSubtitle(marchStage1Trumpet, false)?.en).toBe(
      'Ride the march pulse using just C4 and E4',
    );
  });

  it('exports a cohesive light-mode-first Prism theme palette with @en-reve token mappings', () => {
    expect(PRISM_THEME_PALETTE.stagePaper).toBe('#fffcf7');
    expect(PRISM_THEME_PALETTE.primary).toBe('#d9386b');
    expect(PRISM_THEME_PALETTE.secondary).toBe('#0b7fa8');
    expect(PRISM_THEME_PALETTE.accent).toBe('#b87b00');
    expect(PRISM_THEME_PALETTE.tokens?.['--onpu-stage-paper']).toBe('#fffcf7');
    expect(PRISM_THEME_PALETTE.tokens?.['--en-color-primary']).toBeUndefined();
    expect(PRISM_THEME_PALETTE.tokens?.['--en-color-background']).toBeUndefined();
  });

  it('maintains a smooth 3-world difficulty curve and explicit Duet with Pipon framing', () => {
    const [world1, world2, world3] = PRISM_THROUGH_LINES;

    // World 1 (Beginner): stays comfortably in C4 (60) - G4 (67) across all 5 stages
    expect(world1.subtitle.ja).toContain('入門');
    expect(world1.subtitle.en).toContain('Beginner');
    for (const stage of world1.stages) {
      const parsed = parseScoreHtml(stage.trumpetExercise.scoreHtml);
      for (const m of parsed.measures) {
        for (const ev of m.events) {
          if (ev.kind === 'note' && ev.writtenPitch) {
            const midi = parsePitchName(ev.writtenPitch)?.midi ?? 0;
            expect(midi).toBeGreaterThanOrEqual(60);
            expect(midi).toBeLessThanOrEqual(67);
          }
        }
      }
    }

    // World 2 (Elementary): explicitly Duet with Pipon, staying in C4 (60) - C5 (72)
    expect(world2.title.ja).toContain('ピポン');
    expect(world2.title.en).toContain('Pipon');
    expect(world2.subtitle.ja).toContain('基礎');
    expect(world2.subtitle.en).toContain('Elementary');
    for (const stage of world2.stages) {
      const parsed = parseScoreHtml(stage.trumpetExercise.scoreHtml);
      for (const m of parsed.measures) {
        for (const ev of m.events) {
          if (ev.kind === 'note' && ev.writtenPitch) {
            const midi = parsePitchName(ev.writtenPitch)?.midi ?? 0;
            expect(midi).toBeGreaterThanOrEqual(60);
            expect(midi).toBeLessThanOrEqual(72);
          }
        }
      }
    }

    // World 3 (Intermediate): 3/4 waltz across A3 (57) - D5 (74) with volta + D.S. al Coda finale
    expect(world3.subtitle.ja).toContain('中級');
    expect(world3.subtitle.en).toContain('Intermediate');
    for (const stage of world3.stages) {
      const parsed = parseScoreHtml(stage.trumpetExercise.scoreHtml);
      for (const m of parsed.measures) {
        for (const ev of m.events) {
          if (ev.kind === 'note' && ev.writtenPitch) {
            const midi = parsePitchName(ev.writtenPitch)?.midi ?? 0;
            expect(midi).toBeGreaterThanOrEqual(57);
            expect(midi).toBeLessThanOrEqual(74);
          }
        }
      }
    }

    const w3Finale = parseScoreHtml(world3.stages[4].trumpetExercise.scoreHtml);
    expect(w3Finale.measures.some((m) => m.ending === 1 && m.repeatEnd)).toBe(true);
    expect(w3Finale.measures.some((m) => m.ending === 2 && m.navJump === 'ds-al-coda')).toBe(true);
    expect(w3Finale.measures.some((m) => m.navMarker === 'coda')).toBe(true);
  });
});
