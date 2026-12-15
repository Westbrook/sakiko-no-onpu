import { describe, expect, it } from 'vitest';
import { buildDeterministicCoaching, generateCoachingMessage } from '../src/coach';
import { buildScoreTimeline } from '../src/roadmap';
import { evaluateTake } from '../src/scoring';
import { writtenMidiToSoundingFrequency } from '../src/transposition';
import type { DetectedOnset, DetectedPitchFrame } from '../src/types';

describe('DTW scoring & dual-pillar diagnostic rules', () => {
  it('detects clapping during a rest and re-clapping a tied note', () => {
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
    // Expected attacks: 0ms and 1000ms. Rest at 500ms, tied continuation at 1500ms.
    const onsets: DetectedOnset[] = [
      { onsetMs: 5, source: 'mic-clap' },
      { onsetMs: 510, source: 'mic-clap' }, // false clap during rest!
      { onsetMs: 1005, source: 'mic-clap' },
      { onsetMs: 1505, source: 'mic-clap' }, // false re-clap on tied note!
    ];

    const diag = evaluateTake(timeline, onsets, [], {
      exerciseId: 'test-rest-tie',
      modality: 'clap-read',
      stage: 3,
    });

    expect(diag.restViolations).toBe(1);
    expect(diag.tieViolations).toBe(1);
    expect(diag.tags).toContain('clapped-during-rest');
    expect(diag.tags).toContain('reclapped-tied-note');
    expect(diag.suggestedRating).toBe(1);
    expect(diag.needsMicroRepair).toBe(true);
    expect(diag.repairMeasureIndex).toBe(0);
  });

  it('detects compressed dotted rhythm, rushing in silent bars, and flat dynamic contrast', () => {
    const scoreHtml = `
      <music-staff notation="rhythm" time="4/4" tempo="120">
        <music-measure>
          <music-dynamics value="p"></music-dynamics>
          <music-rhythm duration="quarter" dots="1"></music-rhythm>
          <music-rhythm duration="eighth"></music-rhythm>
          <music-dynamics value="f"></music-dynamics>
          <music-rhythm duration="quarter"></music-rhythm>
          <music-rhythm duration="quarter"></music-rhythm>
        </music-measure>
        <music-measure>
          <music-rhythm duration="quarter"></music-rhythm>
          <music-rhythm duration="quarter"></music-rhythm>
          <music-rhythm duration="quarter"></music-rhythm>
          <music-rhythm duration="quarter"></music-rhythm>
        </music-measure>
      </music-staff>
    `;
    const timeline = buildScoreTimeline(scoreHtml, {
      tempoBpm: 120,
      transposeSemitones: 0,
      disappearingMetronome: { audibleBars: 1, silentBars: 1 },
    });

    // Bar 1: dotted quarter (0ms) + eighth (expected 750ms, played compressed at 600ms), flat velocities ~1.0
    // Bar 2 (silent): expected 2000, 2500, 3000, 3500 -> rushed by -55ms each
    const onsets: DetectedOnset[] = [
      { onsetMs: 0, normalizedVelocity: 0.95, source: 'mic-clap' },
      { onsetMs: 600, normalizedVelocity: 0.95, source: 'mic-clap' },
      { onsetMs: 1000, normalizedVelocity: 1.0, source: 'mic-clap' },
      { onsetMs: 1500, normalizedVelocity: 1.0, source: 'mic-clap' },
      { onsetMs: 1945, normalizedVelocity: 1.0, source: 'mic-clap' },
      { onsetMs: 2445, normalizedVelocity: 1.0, source: 'mic-clap' },
      { onsetMs: 2945, normalizedVelocity: 1.0, source: 'mic-clap' },
      { onsetMs: 3445, normalizedVelocity: 1.0, source: 'mic-clap' },
    ];

    const diag = evaluateTake(timeline, onsets, [], {
      exerciseId: 'test-dotted-silent',
      modality: 'clap-read',
      stage: 4,
    });

    expect(diag.tags).toContain('compressed-dotted-rhythm');
    expect(diag.tags).toContain('rushing-silent-bar');
    expect(diag.tags).toContain('flat-dynamic-contrast');
  });

  it('detects wrong harmonic partial (C4 vs G4) and 1-3 D4 sharp tendency on trumpet', () => {
    const scoreHtml = `
      <music-staff instrument="trumpet" clef="treble" key="C" time="4/4" tempo="120">
        <music-measure>
          <music-note pitch="C4" duration="half"></music-note>
          <music-note pitch="D4" duration="half"></music-note>
        </music-measure>
      </music-staff>
    `;
    const timeline = buildScoreTimeline(scoreHtml, { tempoBpm: 120 });

    const onsets: DetectedOnset[] = [
      { onsetMs: 0, source: 'trumpet-mic' },
      { onsetMs: 1000, source: 'trumpet-mic' },
    ];

    // Note 1 expects C4 (open 0), student accidentally lands on G4 (open 0 upper partial!)
    const g4Hz = writtenMidiToSoundingFrequency(67, 442);
    // Note 2 expects D4 (1-3), student plays D4 +32 cents sharp and cuts breath early
    const d4SharpHz = writtenMidiToSoundingFrequency(62, 442) * 2 ** (32 / 1200);

    const frames: DetectedPitchFrame[] = [];
    for (let t = 30; t <= 900; t += 20) {
      frames.push({ timeMs: t, f0Hz: g4Hz, clarity: 0.95, rmsDb: -12 });
    }
    for (let t = 1030; t <= 1450; t += 20) {
      frames.push({ timeMs: t, f0Hz: d4SharpHz, clarity: 0.95, rmsDb: -12 });
    }

    const diag = evaluateTake(timeline, onsets, frames, {
      exerciseId: 'test-trumpet-rules',
      modality: 'trumpet-mic',
      stage: 3,
      a4ReferenceHz: 442,
    });

    expect(diag.tags).toContain('wrong-harmonic-partial');
    expect(diag.tags).toContain('d4-1-3-sharp-tendency');
    expect(diag.tags).toContain('early-breath-cut');

    const coach = buildDeterministicCoaching(diag);
    expect(coach.source).toBe('deterministic');
    expect(coach.headline.ja.length).toBeGreaterThan(0);
    expect(coach.headline.en.length).toBeGreaterThan(0);
  });

  it('falls back safely to deterministic coaching if browser AI adapter throws', async () => {
    const scoreHtml = `
      <music-staff notation="rhythm" time="4/4" tempo="120">
        <music-measure>
          <music-rhythm duration="half"></music-rhythm>
          <music-rhythm duration="half"></music-rhythm>
        </music-measure>
      </music-staff>
    `;
    const timeline = buildScoreTimeline(scoreHtml, { tempoBpm: 120, transposeSemitones: 0 });
    const diag = evaluateTake(
      timeline,
      [
        { onsetMs: 0, durationMs: 950, source: 'sustain-pad' },
        { onsetMs: 1000, durationMs: 950, source: 'sustain-pad' },
      ],
      [],
      { exerciseId: 'test-clean', modality: 'clap-read', stage: 1 },
    );

    expect(diag.suggestedRating).toBe(4);

    const msg = await generateCoachingMessage(diag, 'ja', {
      isAvailable: async () => true,
      rewriteSummary: async () => {
        throw new Error('simulated failure');
      },
    });
    expect(msg.source).toBe('deterministic');
  });

  it('scales onset tolerance by tempo, grants voice vibrato tolerance, and scores Quiet Tap valve & note inputs', async () => {
    const { getToleranceWindow, getStageModalityProfile } = await import('../src/index');

    // Tempo-relative scaling: slow tempo (66 BPM) is wider than fast tempo (124 BPM)
    const slowTol = getToleranceWindow(2, 66, 'trumpet');
    const fastTol = getToleranceWindow(2, 124, 'trumpet');
    expect(slowTol.onsetMs).toBeGreaterThan(fastTol.onsetMs);

    // Voice receives +12c vibrato tolerance over trumpet
    const voiceTol = getToleranceWindow(2, 100, 'voice');
    const trumpetTol = getToleranceWindow(2, 100, 'trumpet');
    expect(voiceTol.cents).toBe(trumpetTol.cents + 12);

    // Stage specialization policy: Stage 1 Rhythm, Stage 2/4/5 Instrument, Stage 3 Dual
    expect(getStageModalityProfile(1).allowClap).toBe(true);
    expect(getStageModalityProfile(1).allowInstrument).toBe(false);
    expect(getStageModalityProfile(2).allowClap).toBe(false);
    expect(getStageModalityProfile(2).allowInstrument).toBe(true);
    expect(getStageModalityProfile(3).allowClap).toBe(true);
    expect(getStageModalityProfile(3).allowInstrument).toBe(true);

    // Scored Quiet Tap Mode: Harp/Voice direct note tap scores right vs wrong written MIDI
    const melodyHtml = `
      <music-staff instrument="trumpet" clef="treble" key="C" time="4/4" tempo="120">
        <music-measure>
          <music-note pitch="C4" duration="half"></music-note>
          <music-note pitch="D4" duration="half"></music-note>
        </music-measure>
      </music-staff>
    `;
    const harpTimeline = buildScoreTimeline(melodyHtml, { tempoBpm: 120, transposeSemitones: 0 });
    const harpDiag = evaluateTake(
      harpTimeline,
      [
        { onsetMs: 0, durationMs: 450, tappedWrittenMidi: 60, source: 'silent-valve' }, // C4 correct
        { onsetMs: 1000, durationMs: 450, tappedWrittenMidi: 64, source: 'silent-valve' }, // E4 wrong (expected D4)
      ],
      [],
      {
        exerciseId: 'harp-quiet-test',
        modality: 'silent-valve',
        stage: 2,
        tempoBpm: 120,
        instrument: 'harp',
        transposeSemitones: 0,
      },
    );
    expect(harpDiag.evaluations[0]?.status).toBe('correct');
    expect(harpDiag.evaluations[1]?.status).toBe('wrong-pitch');

    // Scored Quiet Valve Mode: Trumpet scores valve combination (open 0 for C4, 1-3 for D4) ignoring partial
    const trumpetTimeline = buildScoreTimeline(melodyHtml, {
      tempoBpm: 120,
      transposeSemitones: -2,
    });
    const trumpetDiag = evaluateTake(
      trumpetTimeline,
      [
        { onsetMs: 0, durationMs: 450, pressedValves: [], source: 'silent-valve' }, // open 0 for C4 -> correct
        { onsetMs: 1000, durationMs: 450, pressedValves: [1, 3], source: 'silent-valve' }, // 1-3 for D4 -> correct
      ],
      [],
      {
        exerciseId: 'trumpet-quiet-test',
        modality: 'silent-valve',
        stage: 2,
        tempoBpm: 120,
        instrument: 'trumpet',
        transposeSemitones: -2,
      },
    );
    expect(trumpetDiag.evaluations[0]?.status).toBe('correct');
    expect(trumpetDiag.evaluations[1]?.status).toBe('correct');
    expect(trumpetDiag.pitchAccuracy).toBe(1);
  });
});
