import { describe, expect, it } from 'vitest';
import {
  buildScoreTimeline,
  evaluateTake,
  explainNoteEvaluation,
  type NoteEvaluation,
  type NoteReviewExplanation,
  type RubyText,
  type ScoreTimelineEvent,
  summarizeTakeBreakdown,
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

  it('celebrates spotless correct rhythm and pitched treble notes with badges', () => {
    const rhythmExp = explainNoteEvaluation(
      makeEvaluation({ status: 'correct', onsetDeltaMs: -8 }, { kind: 'rhythm' }),
      'ja',
    );
    expect(rhythmExp.status).toBe('correct');
    expect(rhythmExp.statusLabel.ja).toBe('ピッタリ！');
    expect(rhythmExp.statusLabel.en).toBe('Spot On!');
    expect(rhythmExp.timingBadge).toBe('±8ms');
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
    expect(trebleExp.timingBadge).toBe('±6ms');
    expect(trebleExp.pitchBadge).toBe('±4¢ in tune');
    expect(trebleExp.valveBadge).toBe('C4 · 0');
    expect(trebleExp.detailText.en).toContain('C4');
    expectValidExplanation(trebleExp);
  });

  it('explains early and late timing in JA and EN, including dotted and silent-bar contexts', () => {
    const earlyJa = explainNoteEvaluation(
      makeEvaluation({ status: 'early', onsetDeltaMs: -62 }),
      'ja',
    );
    expect(earlyJa.timingBadge).toBe('−62ms (早い)');
    expect(earlyJa.detailText.ja).toContain('62ms');
    expectValidExplanation(earlyJa);

    const earlyEn = explainNoteEvaluation(
      makeEvaluation({ status: 'early', onsetDeltaMs: -62 }),
      'en',
    );
    expect(earlyEn.timingBadge).toBe('−62ms (Early)');
    expect(earlyEn.detailText.en).toContain('62ms');

    const compressedDotted = explainNoteEvaluation(
      makeEvaluation(
        { status: 'early', onsetDeltaMs: -85, tags: ['compressed-dotted-rhythm'] },
        { dotted: false },
      ),
      'ja',
    );
    expect(compressedDotted.detailText.ja).toContain('付点音符');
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
    expectValidExplanation(rushingSilent);

    const lateJa = explainNoteEvaluation(
      makeEvaluation(
        { status: 'late', onsetDeltaMs: 48 },
        { kind: 'note', writtenPitch: 'E4', writtenMidi: 64, concertMidi: 62 },
      ),
      'ja',
    );
    expect(lateJa.timingBadge).toBe('+48ms (遅い)');
    expect(lateJa.valveBadge).toBe('E4 · 1-2');
    expect(lateJa.fixTip.ja).toContain('1-2');
    expectValidExplanation(lateJa);

    const lateEn = explainNoteEvaluation(
      makeEvaluation({ status: 'late', onsetDeltaMs: 48 }),
      'en',
    );
    expect(lateEn.timingBadge).toBe('+48ms (Late)');
    expectValidExplanation(lateEn);

    const draggingSilent = explainNoteEvaluation(
      makeEvaluation(
        { status: 'late', onsetDeltaMs: 64, tags: ['dragging-silent-bar'] },
        { isSilentMetronomeBar: true },
      ),
      'en',
    );
    expect(draggingSilent.detailText.en).toContain('dragged');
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
    expect(shortHold.detailText.ja).toContain('55%');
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
    expect(longHold.detailText.en).toContain('148%');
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
