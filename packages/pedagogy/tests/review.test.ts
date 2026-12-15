import { describe, expect, it } from 'vitest';
import {
  buildDeterministicCoaching,
  buildScoreTimeline,
  type DiagnosticTag,
  type ExerciseSpec,
  evaluateTake,
  explainNoteEvaluation,
  generateCoachingMessage,
  generateEnhancedCoachingMessage,
  type NoteEvaluation,
  type NoteReviewExplanation,
  type RubyText,
  resolveExerciseCoachTip,
  resolveExerciseSubtitle,
  resolveStageStoryBeat,
  type ScoreTimelineEvent,
  type SessionDiagnostics,
  summarizeTakeBreakdown,
  type ThroughLineStageSpec,
  writtenMidiToSoundingFrequency,
} from '../src/index';
import type { DetectedOnset, DetectedPitchFrame } from '../src/types';

function makeEvent(overrides: Partial<ScoreTimelineEvent> = {}): ScoreTimelineEvent {
  return {
    id: 'ev-0-0',
    measureIndex: 1,
    expandedMeasureIndex: 1,
    eventIndexInMeasure: 2,
    printedEventIndex: 6,
    beatInMeasure: 2,
    onsetBeats: 6,
    durationBeats: 1,
    onsetMs: 3000,
    durationMs: 500,
    kind: 'rhythm',
    tie: 'none',
    isTiedContinuation: false,
    dotted: false,
    isSilentMetronomeBar: false,
    ...overrides,
  };
}

function makeEvaluation(
  overrides: Partial<NoteEvaluation> = {},
  eventOverrides: Partial<ScoreTimelineEvent> = {},
): NoteEvaluation {
  const expected = overrides.expected ?? makeEvent(eventOverrides);
  return {
    eventId: expected.id,
    expected,
    status: 'correct',
    tags: [],
    ...overrides,
  };
}

function expectValidRubyText(rt: RubyText): void {
  expect(rt.ja.length).toBeGreaterThan(0);
  expect(rt.en.length).toBeGreaterThan(0);
  expect(rt.jaRuby).toBeDefined();
  expect(rt.jaRuby?.length).toBeGreaterThan(0);
  const joined = (rt.jaRuby ?? []).map((seg) => seg.text).join('');
  expect(joined).toBe(rt.ja);
}

function expectValidExplanation(exp: NoteReviewExplanation): void {
  expectValidRubyText(exp.statusLabel);
  expectValidRubyText(exp.locationLabel);
  expectValidRubyText(exp.detailText);
  expectValidRubyText(exp.fixTip);
}

describe('summarizeTakeBreakdown', () => {
  it('returns zeroed counts and empty issueEventIndices for an empty take', () => {
    expect(summarizeTakeBreakdown([])).toEqual({
      total: 0,
      correct: 0,
      timing: 0,
      pitch: 0,
      restOrTie: 0,
      missed: 0,
      issueEventIndices: [],
    });
  });

  it('counts every status accurately and orders + deduplicates issueEventIndices', () => {
    const evaluations: NoteEvaluation[] = [
      makeEvaluation({ status: 'correct', tags: ['steady-pulse'] }, { printedEventIndex: 0 }),
      makeEvaluation({ status: 'early', onsetDeltaMs: -65 }, { printedEventIndex: 4 }),
      makeEvaluation({ status: 'late', onsetDeltaMs: 55 }, { printedEventIndex: 2 }),
      makeEvaluation({ status: 'wrong-pitch', centsMean: 42 }, { printedEventIndex: 3 }),
      makeEvaluation({ status: 'missed', tags: ['missed-note'] }, { printedEventIndex: 5 }),
      // Simulate repeat pass hitting printedEventIndex 2 again
      makeEvaluation({ status: 'late', onsetDeltaMs: 70 }, { printedEventIndex: 2 }),
      // False attacks appended at the end of evaluateTake with earlier printedEventIndex
      makeEvaluation(
        { status: 'false-attack', tags: ['clapped-during-rest'] },
        { printedEventIndex: 1, kind: 'rest' },
      ),
    ];

    const summary = summarizeTakeBreakdown(evaluations);
    expect(summary).toEqual({
      total: 7,
      correct: 1,
      timing: 3,
      pitch: 1,
      restOrTie: 1,
      missed: 1,
      issueEventIndices: [1, 2, 3, 4, 5],
    });
  });

  it('flags correct notes carrying diagnostic issue tags in issueEventIndices', () => {
    const evaluations: NoteEvaluation[] = [
      makeEvaluation({ status: 'correct', tags: ['centered-pitch'] }, { printedEventIndex: 0 }),
      makeEvaluation(
        { status: 'correct', centsMean: 28, tags: ['d4-1-3-sharp-tendency'] },
        {
          printedEventIndex: 1,
          kind: 'note',
          writtenPitch: 'D4',
          writtenMidi: 62,
          concertMidi: 60,
        },
      ),
      makeEvaluation(
        { status: 'correct', durationRatio: 0.55, tags: ['hold-duration-short'] },
        { printedEventIndex: 2 },
      ),
    ];

    const summary = summarizeTakeBreakdown(evaluations);
    expect(summary.total).toBe(3);
    expect(summary.correct).toBe(3);
    expect(summary.timing).toBe(0);
    expect(summary.issueEventIndices).toEqual([1, 2]);
  });

  it('integrates cleanly with evaluateTake output including rest and tie false attacks', () => {
    const scoreHtml = `
      <music-staff notation="rhythm" time="4/4" tempo="120">
        <music-measure>
          <music-rhythm duration="quarter"></music-rhythm>
          <music-rest duration="quarter"></music-rest>
          <music-rhythm duration="quarter" tie="start"></music-rhythm>
          <music-rhythm duration="quarter" tie="end"></music-rhythm>
        </music-measure>
      </music-staff>
    `;
    const timeline = buildScoreTimeline(scoreHtml, { tempoBpm: 120, transposeSemitones: 0 });
    const onsets: DetectedOnset[] = [
      { onsetMs: 5, source: 'mic-clap' },
      { onsetMs: 510, source: 'mic-clap' },
      { onsetMs: 1005, source: 'mic-clap' },
      { onsetMs: 1505, source: 'mic-clap' },
    ];
    const diag = evaluateTake(timeline, onsets, [], {
      exerciseId: 'review-rest-tie',
      modality: 'clap-read',
      stage: 3,
    });

    const summary = summarizeTakeBreakdown(diag.evaluations);
    expect(summary.total).toBe(4);
    expect(summary.correct).toBe(2);
    expect(summary.restOrTie).toBe(2);
    expect(summary.issueEventIndices).toEqual([1, 3]);
  });
});

describe('explainNoteEvaluation', () => {
  it('formats bar and beat location labels for downbeats, offbeats, and subdivisions', () => {
    const downbeat = explainNoteEvaluation(
      makeEvaluation({ status: 'correct', onsetDeltaMs: 4 }, { measureIndex: 1, beatInMeasure: 2 }),
    );
    expect(downbeat.locationLabel.ja).toBe('2小節め・3拍め');
    expect(downbeat.locationLabel.en).toBe('Bar 2, Beat 3');
    expectValidExplanation(downbeat);

    const offbeat = explainNoteEvaluation(
      makeEvaluation(
        { status: 'correct', onsetDeltaMs: 0 },
        { measureIndex: 0, beatInMeasure: 1.5 },
      ),
    );
    expect(offbeat.locationLabel.ja).toBe('1小節め・2拍めのうら');
    expect(offbeat.locationLabel.en).toBe('Bar 1, Beat 2 &');
    expectValidExplanation(offbeat);

    const sixteenth = explainNoteEvaluation(
      makeEvaluation(
        { status: 'correct', onsetDeltaMs: 2 },
        { measureIndex: 2, beatInMeasure: 0.25 },
      ),
    );
    expect(sixteenth.locationLabel.ja).toBe('3小節め・1.25拍め');
    expect(sixteenth.locationLabel.en).toBe('Bar 3, Beat 1.25');
    expectValidExplanation(sixteenth);
  });

  it('celebrates spotless correct rhythm and pitched treble notes with natural timing badges', () => {
    const rhythmExp = explainNoteEvaluation(
      makeEvaluation({ status: 'correct', onsetDeltaMs: -8 }, { kind: 'rhythm' }),
      'ja',
    );
    expect(rhythmExp.status).toBe('correct');
    expect(rhythmExp.statusLabel.ja).toBe('ピッタリ！');
    expect(rhythmExp.statusLabel.en).toBe('Spot On!');
    expect(rhythmExp.timingBadge).toBe('ピッタリ！');
    expect(rhythmExp.detailText.ja).not.toContain('ms');
    expect(rhythmExp.detailText.en).not.toContain('ms');
    expect(rhythmExp.pitchBadge).toBeNull();
    expect(rhythmExp.valveBadge).toBeNull();
    expectValidExplanation(rhythmExp);

    const trebleExp = explainNoteEvaluation(
      makeEvaluation(
        { status: 'correct', onsetDeltaMs: 6, centsMean: -4 },
        { kind: 'note', writtenPitch: 'C4', writtenMidi: 60, concertMidi: 58 },
      ),
      'en',
    );
    expect(trebleExp.timingBadge).toBe('Spot on');
    expect(trebleExp.pitchBadge).toBe('±4¢ in tune');
    expect(trebleExp.valveBadge).toBe('C4 · 0');
    expect(trebleExp.detailText.en).toContain('C4');
    expect(trebleExp.detailText.en).not.toContain('ms');
    expectValidExplanation(trebleExp);
  });

  it('explains early, late, and cut-short timing in JA and EN with natural phrases instead of milliseconds', () => {
    const earlyJa = explainNoteEvaluation(
      makeEvaluation({ status: 'early', onsetDeltaMs: -62 }),
      'ja',
    );
    expect(earlyJa.timingBadge).toBe('早め');
    expect(earlyJa.detailText.ja).not.toContain('ms');
    expectValidExplanation(earlyJa);

    const earlyEn = explainNoteEvaluation(
      makeEvaluation({ status: 'early', onsetDeltaMs: -62 }),
      'en',
    );
    expect(earlyEn.timingBadge).toBe('Early');
    expect(earlyEn.detailText.en).toContain('early');
    expect(earlyEn.detailText.en).not.toContain('ms');

    const veryEarlyEn = explainNoteEvaluation(
      makeEvaluation({ status: 'early', onsetDeltaMs: -145 }),
      'en',
    );
    expect(veryEarlyEn.timingBadge).toBe('Very early');
    expect(veryEarlyEn.detailText.en).toContain('very early');

    const compressedDotted = explainNoteEvaluation(
      makeEvaluation(
        { status: 'early', onsetDeltaMs: -85, tags: ['compressed-dotted-rhythm'] },
        { dotted: false },
      ),
      'ja',
    );
    expect(compressedDotted.detailText.ja).toContain('付点音符');
    expect(compressedDotted.detailText.ja).not.toContain('ms');
    expect(compressedDotted.fixTip.en).toContain('eighth-note');
    expectValidExplanation(compressedDotted);

    const rushingSilent = explainNoteEvaluation(
      makeEvaluation(
        { status: 'early', onsetDeltaMs: -55, tags: ['rushing-silent-bar'] },
        { isSilentMetronomeBar: true },
      ),
      'ja',
    );
    expect(rushingSilent.detailText.ja).toContain('消えるメトロノーム');
    expect(rushingSilent.detailText.en).toContain('silent-metronome');
    expect(rushingSilent.detailText.en).not.toContain('ms');
    expectValidExplanation(rushingSilent);

    const lateJa = explainNoteEvaluation(
      makeEvaluation(
        { status: 'late', onsetDeltaMs: 48 },
        { kind: 'note', writtenPitch: 'E4', writtenMidi: 64, concertMidi: 62 },
      ),
      'ja',
    );
    expect(lateJa.timingBadge).toBe('すこし遅い');
    expect(lateJa.valveBadge).toBe('E4 · 1-2');
    expect(lateJa.fixTip.ja).toContain('1-2');
    expectValidExplanation(lateJa);

    const lateEn = explainNoteEvaluation(
      makeEvaluation({ status: 'late', onsetDeltaMs: 48 }),
      'en',
    );
    expect(lateEn.timingBadge).toBe('Slightly late');
    expect(lateEn.detailText.en).toContain('slightly late');
    expectValidExplanation(lateEn);

    const cutShortEn = explainNoteEvaluation(
      makeEvaluation({ status: 'correct', tags: ['hold-duration-short'], durationRatio: 0.5 }),
      'en',
    );
    expect(cutShortEn.timingBadge).toBe('Not quite long enough');

    const draggingSilent = explainNoteEvaluation(
      makeEvaluation(
        { status: 'late', onsetDeltaMs: 64, tags: ['dragging-silent-bar'] },
        { isSilentMetronomeBar: true },
      ),
      'en',
    );
    expect(draggingSilent.detailText.en).toContain('dragged');
    expect(draggingSilent.detailText.en).not.toContain('ms');
    expect(draggingSilent.fixTip.ja).toContain('行進');
    expectValidExplanation(draggingSilent);
  });

  it('explains missed notes for both rhythm and pitched treble notes', () => {
    const missedRhythm = explainNoteEvaluation(
      makeEvaluation({ status: 'missed', tags: ['missed-note'] }, { kind: 'rhythm' }),
    );
    expect(missedRhythm.timingBadge).toBeNull();
    expect(missedRhythm.pitchBadge).toBeNull();
    expect(missedRhythm.valveBadge).toBeNull();
    expect(missedRhythm.statusLabel.en).toBe('Missed');
    expectValidExplanation(missedRhythm);

    const missedNote = explainNoteEvaluation(
      makeEvaluation(
        { status: 'missed', tags: ['missed-note'] },
        { kind: 'note', writtenPitch: 'G4', writtenMidi: 67, concertMidi: 65 },
      ),
    );
    expect(missedNote.valveBadge).toBe('G4 · 0');
    expect(missedNote.detailText.en).toContain('G4');
    expect(missedNote.fixTip.ja).toContain('75%');
    expectValidExplanation(missedNote);
  });

  it('distinguishes rest false-attacks from tied-continuation false-attacks', () => {
    const restAttack = explainNoteEvaluation(
      makeEvaluation(
        { status: 'false-attack', tags: ['clapped-during-rest'] },
        { kind: 'rest', tie: 'none', isTiedContinuation: false },
      ),
    );
    expect(restAttack.statusLabel.ja).toBe('休符で鳴った');
    expect(restAttack.statusLabel.en).toBe('Played on Rest');
    expect(restAttack.fixTip.ja).toContain('ウン');
    expectValidExplanation(restAttack);

    const tieAttack = explainNoteEvaluation(
      makeEvaluation(
        { status: 'false-attack', tags: ['reclapped-tied-note'] },
        { kind: 'rhythm', tie: 'end', isTiedContinuation: true },
      ),
    );
    expect(tieAttack.statusLabel.ja).toBe('タイで叩き直し');
    expect(tieAttack.statusLabel.en).toBe('Re-attacked Tie');
    expect(tieAttack.detailText.en).toContain('tie');
    expectValidExplanation(tieAttack);
  });

  it('distinguishes D4 1-3 sharp tendency, wrong harmonic partial, accidental slip, sharp, flat, and unclear pitch', () => {
    const d4WrongPitchJa = explainNoteEvaluation(
      makeEvaluation(
        { status: 'wrong-pitch', centsMean: 28, tags: ['d4-1-3-sharp-tendency'] },
        { kind: 'note', writtenPitch: 'D4', writtenMidi: 62, concertMidi: 60 },
      ),
      'ja',
    );
    expect(d4WrongPitchJa.pitchBadge).toBe('+28¢ (高め)');
    expect(d4WrongPitchJa.valveBadge).toBe('D4 · 1-3');
    expect(d4WrongPitchJa.fixTip.ja).toContain('3番抜差管');
    expectValidExplanation(d4WrongPitchJa);

    const d4WrongPitchEn = explainNoteEvaluation(
      makeEvaluation(
        { status: 'wrong-pitch', centsMean: 28, tags: ['d4-1-3-sharp-tendency'] },
        { kind: 'note', writtenPitch: 'D4', writtenMidi: 62, concertMidi: 60 },
      ),
      'en',
    );
    expect(d4WrongPitchEn.pitchBadge).toBe('+28¢ sharp');
    expect(d4WrongPitchEn.fixTip.en).toContain('3rd valve slide');

    // Wrong harmonic partial: expected C4 (written 60, concert 58), played G4 (written 67, concert 65)
    const highPartial = explainNoteEvaluation(
      makeEvaluation(
        {
          status: 'wrong-pitch',
          detectedConcertMidi: 65,
          centsMean: 700,
          tags: ['wrong-harmonic-partial'],
        },
        { kind: 'note', writtenPitch: 'C4', writtenMidi: 60, concertMidi: 58 },
      ),
      'ja',
    );
    expect(highPartial.statusLabel.en).toBe('Wrong Partial');
    expect(highPartial.valveBadge).toBe('C4 · 0');
    expect(highPartial.detailText.en).toContain('higher harmonic partial');
    expect(highPartial.detailText.en).toContain('G4');
    expectValidExplanation(highPartial);

    // Wrong harmonic partial: expected G4 (written 67, concert 65), played C4 (written 60, concert 58)
    const lowPartial = explainNoteEvaluation(
      makeEvaluation(
        {
          status: 'wrong-pitch',
          detectedConcertMidi: 58,
          centsMean: -700,
          tags: ['wrong-harmonic-partial'],
        },
        { kind: 'note', writtenPitch: 'G4', writtenMidi: 67, concertMidi: 65 },
      ),
      'en',
    );
    expect(lowPartial.detailText.en).toContain('lower harmonic partial');
    expect(lowPartial.detailText.en).toContain('C4');
    expect(lowPartial.fixTip.en).toContain('speed up');
    expectValidExplanation(lowPartial);

    // In-bar accidental slip
    const accidentalSlip = explainNoteEvaluation(
      makeEvaluation(
        {
          status: 'wrong-pitch',
          detectedConcertMidi: 63,
          centsMean: -100,
          tags: ['in-bar-accidental-slip'],
        },
        {
          kind: 'note',
          writtenPitch: 'F#4',
          writtenMidi: 66,
          concertMidi: 64,
          inBarAccidental: 'sharp',
        },
      ),
    );
    expect(accidentalSlip.statusLabel.en).toBe('Accidental Slip');
    expect(accidentalSlip.valveBadge).toBe('F#4 · 2');
    expect(accidentalSlip.detailText.ja).toContain('臨時記号');
    expectValidExplanation(accidentalSlip);

    // General sharp wrong-pitch
    const sharpPitch = explainNoteEvaluation(
      makeEvaluation(
        { status: 'wrong-pitch', centsMean: 46, detectedConcertMidi: 63 },
        { kind: 'note', writtenPitch: 'E4', writtenMidi: 64, concertMidi: 62 },
      ),
      'en',
    );
    expect(sharpPitch.pitchBadge).toBe('+46¢ sharp');
    expect(sharpPitch.detailText.en).toContain('too sharp');
    expectValidExplanation(sharpPitch);

    // General flat wrong-pitch
    const flatPitch = explainNoteEvaluation(
      makeEvaluation(
        { status: 'wrong-pitch', centsMean: -42, detectedConcertMidi: 61 },
        { kind: 'note', writtenPitch: 'E4', writtenMidi: 64, concertMidi: 62 },
      ),
      'ja',
    );
    expect(flatPitch.pitchBadge).toBe('−42¢ (低め)');
    expect(flatPitch.detailText.ja).toContain('低め');
    expectValidExplanation(flatPitch);

    // Unclear pitch (no detected pitch frames)
    const unclearPitch = explainNoteEvaluation(
      makeEvaluation(
        { status: 'wrong-pitch' },
        { kind: 'note', writtenPitch: 'F4', writtenMidi: 65, concertMidi: 63 },
      ),
    );
    expect(unclearPitch.pitchBadge).toBeNull();
    expect(unclearPitch.valveBadge).toBe('F4 · 1');
    expect(unclearPitch.detailText.en).toContain('steady pitch');
    expectValidExplanation(unclearPitch);
  });

  it('handles duration and context nuance tags on correct evaluations', () => {
    const shortHold = explainNoteEvaluation(
      makeEvaluation({
        status: 'correct',
        onsetDeltaMs: 5,
        durationRatio: 0.55,
        tags: ['hold-duration-short'],
      }),
    );
    expect(shortHold.statusLabel.en).toBe('Good · Held Short');
    expect(shortHold.detailText.ja).toContain('すこし短め');
    expect(shortHold.detailText.en).toContain('not quite long enough');
    expect(shortHold.detailText.en).not.toContain('%');
    expectValidExplanation(shortHold);

    const longHold = explainNoteEvaluation(
      makeEvaluation({
        status: 'correct',
        onsetDeltaMs: -4,
        durationRatio: 1.48,
        tags: ['hold-duration-long'],
      }),
    );
    expect(longHold.statusLabel.en).toBe('Good · Held Long');
    expect(longHold.detailText.ja).toContain('かなり長め');
    expect(longHold.detailText.en).toContain('much longer than written');
    expect(longHold.detailText.en).not.toContain('%');
    expectValidExplanation(longHold);

    const breathCut = explainNoteEvaluation(
      makeEvaluation(
        {
          status: 'correct',
          onsetDeltaMs: 10,
          durationRatio: 0.52,
          tags: ['early-breath-cut'],
        },
        { kind: 'note', writtenPitch: 'C4', writtenMidi: 60, concertMidi: 58 },
      ),
    );
    expect(breathCut.statusLabel.en).toBe('Good · Short Breath');
    expect(breathCut.detailText.ja).toContain('息が途中で切れて');
    expect(breathCut.detailText.en).toContain('not quite long enough');
    expect(breathCut.detailText.en).not.toContain('%');
    expectValidExplanation(breathCut);

    const dottedCorrect = explainNoteEvaluation(
      makeEvaluation({ status: 'correct', tags: ['compressed-dotted-rhythm'] }),
    );
    expect(dottedCorrect.statusLabel.en).toBe('Tight Dotted');
    expectValidExplanation(dottedCorrect);

    const rushingCorrect = explainNoteEvaluation(
      makeEvaluation({ status: 'correct', tags: ['rushing-silent-bar'] }),
    );
    expect(rushingCorrect.statusLabel.en).toBe('Rushing Silent Bar');
    expectValidExplanation(rushingCorrect);

    const draggingCorrect = explainNoteEvaluation(
      makeEvaluation({ status: 'correct', tags: ['dragging-silent-bar'] }),
    );
    expect(draggingCorrect.statusLabel.en).toBe('Dragging Silent Bar');
    expectValidExplanation(draggingCorrect);
  });

  it('explains real trumpet evaluateTake output for wrong harmonic partial and D4 sharp tendency', () => {
    const scoreHtml = `
      <music-staff instrument="trumpet" clef="treble" key="C" time="4/4" tempo="120">
        <music-measure>
          <music-note pitch="C4" duration="half"></music-note>
          <music-note pitch="D4" duration="half"></music-note>
        </music-measure>
      </music-staff>
    `;
    const timeline = buildScoreTimeline(scoreHtml, { tempoBpm: 120 });
    const g4Hz = writtenMidiToSoundingFrequency(67, 442);
    const d4SharpHz = writtenMidiToSoundingFrequency(62, 442) * 2 ** (32 / 1200);

    const frames: DetectedPitchFrame[] = [];
    for (let t = 30; t <= 900; t += 20) {
      frames.push({ timeMs: t, f0Hz: g4Hz, clarity: 0.95, rmsDb: -12 });
    }
    for (let t = 1030; t <= 1450; t += 20) {
      frames.push({ timeMs: t, f0Hz: d4SharpHz, clarity: 0.95, rmsDb: -12 });
    }

    const diag = evaluateTake(
      timeline,
      [
        { onsetMs: 0, source: 'trumpet-mic' },
        { onsetMs: 1000, source: 'trumpet-mic' },
      ],
      frames,
      { exerciseId: 'trumpet-review-e2e', modality: 'trumpet-mic', stage: 3, a4ReferenceHz: 442 },
    );

    const summary = summarizeTakeBreakdown(diag.evaluations);
    expect(summary.total).toBe(2);
    expect(summary.pitch).toBe(1);
    expect(summary.issueEventIndices).toEqual([0, 1]);

    const c4Exp = explainNoteEvaluation(diag.evaluations[0], 'ja');
    expect(c4Exp.status).toBe('wrong-pitch');
    expect(c4Exp.statusLabel.en).toBe('Wrong Partial');
    expect(c4Exp.valveBadge).toBe('C4 · 0');
    expectValidExplanation(c4Exp);

    const d4Exp = explainNoteEvaluation(diag.evaluations[1], 'ja');
    expect(d4Exp.status).toBe('correct');
    expect(d4Exp.valveBadge).toBe('D4 · 1-3');
    expect(d4Exp.pitchBadge).toBe('+32¢ (高め)');
    expect(d4Exp.fixTip.ja).toContain('3番抜差管');
    expectValidExplanation(d4Exp);
  });
});

const FORBIDDEN_FINGERING_TOKENS_JA = [
  '1-2',
  '1-3',
  '2-3',
  '1-2-3',
  '（0）',
  '(0)',
  '開放',
  '運指',
  'ピストン',
  '3番抜差管',
  '同じ指',
  '指使い',
] as const;

const FORBIDDEN_FINGERING_TOKENS_EN = [
  '1-2',
  '1-3',
  '2-3',
  '1-2-3',
  '(0)',
  'open 0',
  'open (0)',
  'valves',
  'valve',
  'fingering',
  'finger ',
] as const;

function expectNoFingeringLeak(rt: RubyText, context: string): void {
  expectValidRubyText(rt);
  for (const token of FORBIDDEN_FINGERING_TOKENS_JA) {
    expect(rt.ja, `${context}.ja should not contain "${token}"`).not.toContain(token);
  }
  const lowerEn = rt.en.toLowerCase();
  for (const token of FORBIDDEN_FINGERING_TOKENS_EN) {
    expect(lowerEn, `${context}.en should not contain "${token}"`).not.toContain(token);
  }
}

function makeDiagnostics(primaryIssue: DiagnosticTag | null): SessionDiagnostics {
  return {
    exerciseId: 'fingering-test',
    modality: 'trumpet-mic',
    stage: 2,
    tempoRatio: 1,
    accuracyScore: primaryIssue ? 0.6 : 0.98,
    rhythmAccuracy: 0.9,
    pitchAccuracy: primaryIssue ? 0.5 : 0.98,
    restViolations: 0,
    tieViolations: 0,
    meanAbsOnsetErrorMs: 12,
    meanCentsOffset: primaryIssue === 'd4-1-3-sharp-tendency' ? 28 : 4,
    evaluations: [],
    falseAttacks: [],
    tags: primaryIssue ? [primaryIssue] : ['centered-pitch'],
    primaryIssue,
    suggestedRating: primaryIssue ? 2 : 4,
    needsMicroRepair: primaryIssue !== null,
    repairMeasureIndex: primaryIssue ? 0 : null,
  };
}

describe('showFingerings setting consistency', () => {
  it('resolves coachTip, subtitle, and storyBeat according to showFingerings with clean fallback', () => {
    const exerciseWithAlt: ExerciseSpec = {
      id: 'ex-with-alt',
      title: { ja: 'テスト', en: 'Test' },
      subtitle: { ja: 'ド（運指 0）とミ（1-2）', en: 'C4 (0) and E4 (1-2)' },
      subtitleNoFingerings: { ja: 'ドとミの2音', en: 'C4 and E4' },
      pillar: 'trumpet-pitch',
      runner: 'trumpet-play',
      modalities: ['trumpet-mic'],
      stage: 1,
      meter: { beats: 4, beatType: 4 },
      tempoBpm: 92,
      writtenKey: 'C',
      transposeSemitones: -2,
      staffNotation: 'treble',
      scoreHtml: '<music-staff></music-staff>',
      skillAtomIds: ['pitch:c4-open'],
      coachTip: { ja: 'ド（開放0）とミ（1-2）', en: 'C4 (open 0) and E4 (1-2)' },
      coachTipNoFingerings: { ja: 'ドとミだけ', en: 'Just C4 and E4' },
    };

    const exerciseWithoutAlt: ExerciseSpec = {
      ...exerciseWithAlt,
      id: 'ex-no-alt',
      subtitleNoFingerings: undefined,
      coachTipNoFingerings: undefined,
    };

    const stageWithAlt: ThroughLineStageSpec = {
      stage: 2,
      name: { ja: 'ステージ2', en: 'Stage 2' },
      storyBeat: { ja: '開放倍音ジャンプ', en: 'Open-valve harmonic leap' },
      storyBeatNoFingerings: { ja: '倍音ジャンプ', en: 'Harmonic leap' },
      rhythmExercise: exerciseWithoutAlt,
      trumpetExercise: exerciseWithAlt,
      targetAtoms: [],
    };

    const stageWithoutAlt: ThroughLineStageSpec = {
      ...stageWithAlt,
      storyBeatNoFingerings: undefined,
    };

    expect(resolveExerciseCoachTip(exerciseWithAlt, true)).toBe(exerciseWithAlt.coachTip);
    expect(resolveExerciseCoachTip(exerciseWithAlt, false)).toBe(
      exerciseWithAlt.coachTipNoFingerings,
    );
    expect(resolveExerciseCoachTip(exerciseWithoutAlt, false)).toBe(exerciseWithoutAlt.coachTip);

    expect(resolveExerciseSubtitle(exerciseWithAlt, true)).toBe(exerciseWithAlt.subtitle);
    expect(resolveExerciseSubtitle(exerciseWithAlt, false)).toBe(
      exerciseWithAlt.subtitleNoFingerings,
    );
    expect(resolveExerciseSubtitle(exerciseWithoutAlt, false)).toBe(exerciseWithoutAlt.subtitle);

    expect(resolveStageStoryBeat(stageWithAlt, true)).toBe(stageWithAlt.storyBeat);
    expect(resolveStageStoryBeat(stageWithAlt, false)).toBe(stageWithAlt.storyBeatNoFingerings);
    expect(resolveStageStoryBeat(stageWithoutAlt, false)).toBe(stageWithoutAlt.storyBeat);
  });

  it('omits all valve numbers and fingering hints across every diagnostic tag when showFingerings is false', async () => {
    const allTags: readonly DiagnosticTag[] = [
      'clapped-during-rest',
      'reclapped-tied-note',
      'compressed-dotted-rhythm',
      'rushing-silent-bar',
      'dragging-silent-bar',
      'flat-dynamic-contrast',
      'hold-duration-short',
      'hold-duration-long',
      'missed-note',
      'wrong-harmonic-partial',
      'd4-1-3-sharp-tendency',
      'in-bar-accidental-slip',
      'early-breath-cut',
      'steady-pulse',
      'clean-rests',
      'centered-pitch',
    ];

    const unavailableAdapter = {
      isAvailable: async () => false,
      rewriteSummary: async () => null,
    };

    for (const tag of allTags) {
      const diag = makeDiagnostics(tag);

      const deterministic = buildDeterministicCoaching(diag, { showFingerings: false });
      expectNoFingeringLeak(deterministic.headline, `deterministic(${tag}).headline`);
      expectNoFingeringLeak(deterministic.advice, `deterministic(${tag}).advice`);
      expectNoFingeringLeak(deterministic.nextStep, `deterministic(${tag}).nextStep`);

      const directAsync = await generateCoachingMessage(diag, 'en', { showFingerings: false });
      expect(directAsync).toEqual(deterministic);

      const adapterAsync = await generateCoachingMessage(diag, 'ja', unavailableAdapter, {
        showFingerings: false,
      });
      expect(adapterAsync).toEqual(deterministic);

      const enhanced = await generateEnhancedCoachingMessage(diag, 'en', unavailableAdapter, {
        showFingerings: false,
      });
      expect(enhanced).toEqual(deterministic);
    }

    // Confirm showFingerings: true (default) still keeps valve tips for trumpet tags
    const d4Default = await generateCoachingMessage(makeDiagnostics('d4-1-3-sharp-tendency'), 'en');
    expect(d4Default.headline.en).toContain('1-3');
    expect(d4Default.advice.ja).toContain('3番抜差管');

    const partialDefault = await generateCoachingMessage(
      makeDiagnostics('wrong-harmonic-partial'),
      'ja',
    );
    expect(partialDefault.headline.ja).toContain('運指');
    expect(partialDefault.headline.en).toContain('valves');
  });

  it('sets valveBadge to null and emits valve-free detailText & fixTip in explainNoteEvaluation when showFingerings is false', () => {
    const scenarios: ReadonlyArray<{
      readonly label: string;
      readonly evaluation: NoteEvaluation;
    }> = [
      {
        label: 'missed pitched note',
        evaluation: makeEvaluation(
          { status: 'missed', tags: ['missed-note'] },
          { kind: 'note', writtenPitch: 'G4', writtenMidi: 67, concertMidi: 65 },
        ),
      },
      {
        label: 'wrong-pitch D4 sharp tendency',
        evaluation: makeEvaluation(
          { status: 'wrong-pitch', centsMean: 30, tags: ['d4-1-3-sharp-tendency'] },
          { kind: 'note', writtenPitch: 'D4', writtenMidi: 62, concertMidi: 60 },
        ),
      },
      {
        label: 'wrong-pitch higher harmonic partial',
        evaluation: makeEvaluation(
          {
            status: 'wrong-pitch',
            detectedConcertMidi: 65,
            centsMean: 700,
            tags: ['wrong-harmonic-partial'],
          },
          { kind: 'note', writtenPitch: 'C4', writtenMidi: 60, concertMidi: 58 },
        ),
      },
      {
        label: 'wrong-pitch lower harmonic partial',
        evaluation: makeEvaluation(
          {
            status: 'wrong-pitch',
            detectedConcertMidi: 58,
            centsMean: -700,
            tags: ['wrong-harmonic-partial'],
          },
          { kind: 'note', writtenPitch: 'G4', writtenMidi: 67, concertMidi: 65 },
        ),
      },
      {
        label: 'wrong-pitch accidental slip',
        evaluation: makeEvaluation(
          {
            status: 'wrong-pitch',
            detectedConcertMidi: 63,
            centsMean: -100,
            tags: ['in-bar-accidental-slip'],
          },
          {
            kind: 'note',
            writtenPitch: 'F#4',
            writtenMidi: 66,
            concertMidi: 64,
            inBarAccidental: 'sharp',
          },
        ),
      },
      {
        label: 'wrong-pitch sharp',
        evaluation: makeEvaluation(
          { status: 'wrong-pitch', centsMean: 46, detectedConcertMidi: 63 },
          { kind: 'note', writtenPitch: 'E4', writtenMidi: 64, concertMidi: 62 },
        ),
      },
      {
        label: 'wrong-pitch flat',
        evaluation: makeEvaluation(
          { status: 'wrong-pitch', centsMean: -42, detectedConcertMidi: 61 },
          { kind: 'note', writtenPitch: 'E4', writtenMidi: 64, concertMidi: 62 },
        ),
      },
      {
        label: 'wrong-pitch unclear',
        evaluation: makeEvaluation(
          { status: 'wrong-pitch' },
          { kind: 'note', writtenPitch: 'F4', writtenMidi: 65, concertMidi: 63 },
        ),
      },
      {
        label: 'late pitched note',
        evaluation: makeEvaluation(
          { status: 'late', onsetDeltaMs: 52 },
          { kind: 'note', writtenPitch: 'E4', writtenMidi: 64, concertMidi: 62 },
        ),
      },
      {
        label: 'early pitched note',
        evaluation: makeEvaluation(
          { status: 'early', onsetDeltaMs: -50 },
          { kind: 'note', writtenPitch: 'C4', writtenMidi: 60, concertMidi: 58 },
        ),
      },
      {
        label: 'correct D4 sharp tendency',
        evaluation: makeEvaluation(
          { status: 'correct', centsMean: 28, tags: ['d4-1-3-sharp-tendency'] },
          { kind: 'note', writtenPitch: 'D4', writtenMidi: 62, concertMidi: 60 },
        ),
      },
      {
        label: 'correct spotless pitched note',
        evaluation: makeEvaluation(
          { status: 'correct', onsetDeltaMs: 4, centsMean: -3 },
          { kind: 'note', writtenPitch: 'C4', writtenMidi: 60, concertMidi: 58 },
        ),
      },
    ];

    for (const { label, evaluation } of scenarios) {
      for (const locale of ['ja', 'en'] as const) {
        const exp = explainNoteEvaluation(evaluation, locale, { showFingerings: false });
        expect(exp.valveBadge, `${label} (${locale}) valveBadge should be null`).toBeNull();
        expectValidExplanation(exp);
        expectNoFingeringLeak(exp.detailText, `${label} (${locale}).detailText`);
        expectNoFingeringLeak(exp.fixTip, `${label} (${locale}).fixTip`);
      }
    }
  });
});
