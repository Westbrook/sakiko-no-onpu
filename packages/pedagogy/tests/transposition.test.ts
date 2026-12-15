import { describe, expect, it } from 'vitest';
import {
  ALTERNATE_TUNING_HZ,
  centsBetweenFrequencies,
  concertMidiToFrequency,
  concertToWrittenMidi,
  DEFAULT_TUNING_HZ,
  frequencyToConcertMidi,
  getHarmonicPartialGroup,
  getPitchDisplayLabels,
  getRhythmSyllable,
  getStageWrittenRange,
  getValveFingering,
  isSameHarmonicPartialGroup,
  midiToPitchName,
  parsePitchName,
  writtenMidiToSoundingFrequency,
  writtenToConcertMidi,
} from '../src/transposition';

describe('transposition & Bb trumpet physics', () => {
  it('parses scientific pitch names including sharps, flats, and unicode symbols', () => {
    expect(parsePitchName('C4')?.midi).toBe(60);
    expect(parsePitchName('F#3')?.midi).toBe(54);
    expect(parsePitchName('Bb4')?.midi).toBe(70);
    expect(parsePitchName('E♭4')?.midi).toBe(63);
    expect(parsePitchName('F♯4')?.midi).toBe(66);
    expect(parsePitchName('invalid')).toBeNull();
  });

  it('transposes written C Major to sounding Concert Bb Major (-2 semitones)', () => {
    expect(writtenToConcertMidi(60)).toBe(58); // C4 -> Concert Bb3
    expect(writtenToConcertMidi(62)).toBe(60); // D4 -> Concert C4
    expect(writtenToConcertMidi(71)).toBe(69); // B4 -> Concert A4
    expect(writtenToConcertMidi(72)).toBe(70); // C5 -> Concert Bb4
    expect(concertToWrittenMidi(58)).toBe(60);
    expect(midiToPitchName(58, true)).toBe('Bb3');
  });

  it('computes exact sounding frequencies for A4 = 442 Hz (default) and 440 Hz', () => {
    expect(writtenMidiToSoundingFrequency(60, DEFAULT_TUNING_HZ)).toBeCloseTo(234.14, 1);
    expect(writtenMidiToSoundingFrequency(62, DEFAULT_TUNING_HZ)).toBeCloseTo(262.81, 1);
    expect(writtenMidiToSoundingFrequency(67, DEFAULT_TUNING_HZ)).toBeCloseTo(350.82, 1);
    expect(writtenMidiToSoundingFrequency(71, DEFAULT_TUNING_HZ)).toBeCloseTo(442.0, 2);
    expect(writtenMidiToSoundingFrequency(72, DEFAULT_TUNING_HZ)).toBeCloseTo(468.28, 1);

    expect(writtenMidiToSoundingFrequency(71, ALTERNATE_TUNING_HZ)).toBeCloseTo(440.0, 2);
    expect(concertMidiToFrequency(69, ALTERNATE_TUNING_HZ)).toBeCloseTo(440.0, 2);
  });

  it('converts between frequency and MIDI and computes exact cents', () => {
    const hz = writtenMidiToSoundingFrequency(60, 442);
    expect(frequencyToConcertMidi(hz, 442)).toBeCloseTo(58, 5);
    expect(centsBetweenFrequencies(hz * 2 ** (25 / 1200), hz)).toBeCloseTo(25, 2);
    expect(centsBetweenFrequencies(hz * 2 ** (-18 / 1200), hz)).toBeCloseTo(-18, 2);
  });

  it('maps written pitches F#3..G5 to standard Bb trumpet piston valves and harmonic partial groups', () => {
    expect(getValveFingering(54)?.label).toBe('1-2-3'); // F#3
    expect(getValveFingering(60)?.label).toBe('0'); // C4
    expect(getValveFingering(62)?.label).toBe('1-3'); // D4
    expect(getValveFingering(62)?.sharpTendency).toBe(true);
    expect(getValveFingering(64)?.label).toBe('1-2'); // E4
    expect(getValveFingering(65)?.label).toBe('1'); // F4
    expect(getValveFingering(67)?.label).toBe('0'); // G4
    expect(getValveFingering(69)?.label).toBe('1-2'); // A4
    expect(getValveFingering(71)?.label).toBe('2'); // B4
    expect(getValveFingering(72)?.label).toBe('0'); // C5
    expect(getValveFingering(79)?.label).toBe('0'); // G5

    const openPartials = getHarmonicPartialGroup('0');
    expect(openPartials).toEqual([60, 67, 72, 76, 79]);

    expect(isSameHarmonicPartialGroup(60, 67)).toBe(true); // C4 & G4
    expect(isSameHarmonicPartialGroup(64, 69)).toBe(true); // E4 & A4
    expect(isSameHarmonicPartialGroup(60, 62)).toBe(false); // C4 & D4
  });

  it('provides localized Japanese Fixed-Do + German concert badges and rhythm syllables', () => {
    const c4Labels = getPitchDisplayLabels(60);
    expect(c4Labels.writtenJa).toBe('ド');
    expect(c4Labels.writtenEn).toBe('C4');
    expect(c4Labels.concertEn).toBe('Bb3');
    expect(c4Labels.concertGermanJa).toBe('ベー');
    expect(c4Labels.valveLabel).toBe('0');

    expect(getRhythmSyllable('quarter', 'ja')).toBe('タン');
    expect(getRhythmSyllable('eighth-pair', 'ja')).toBe('タタ');
    expect(getRhythmSyllable('quarter-rest', 'ja')).toBe('ウン');
    expect(getRhythmSyllable('eighth-pair', 'en')).toBe('1 &');

    expect(getStageWrittenRange(2)).toEqual({ minMidi: 60, maxMidi: 67 });
    expect(getStageWrittenRange(3)).toEqual({ minMidi: 60, maxMidi: 72 });
  });

  it('provides instrument profiles for trumpet, trombone, harp, and voice and suppresses valve tips for non-trumpet instruments', async () => {
    const {
      SUPPORTED_INSTRUMENTS,
      getInstrumentProfile,
      isInstrumentId,
      resolveExerciseCoachTip,
      buildDeterministicCoaching,
    } = await import('../src/index');

    expect(SUPPORTED_INSTRUMENTS).toEqual(['trumpet', 'trombone', 'harp', 'voice']);
    expect(isInstrumentId('trumpet')).toBe(true);
    expect(isInstrumentId('trombone')).toBe(true);
    expect(isInstrumentId('harp')).toBe(true);
    expect(isInstrumentId('voice')).toBe(true);
    expect(isInstrumentId('kazoo')).toBe(false);

    const trumpet = getInstrumentProfile('trumpet');
    const trombone = getInstrumentProfile('trombone');
    const harp = getInstrumentProfile('harp');
    const voice = getInstrumentProfile('voice');

    expect(trumpet.transposeSemitones).toBe(-2);
    expect(trumpet.concertKey).toBe('Bb');
    expect(trumpet.supportsFingerings).toBe(true);

    expect(trombone.transposeSemitones).toBe(-12);
    expect(trombone.concertKey).toBe('C');
    expect(trombone.supportsFingerings).toBe(false);
    expect(trombone.isTransposing).toBe(false);

    expect(harp.transposeSemitones).toBe(0);
    expect(harp.concertKey).toBe('C');
    expect(harp.supportsFingerings).toBe(false);

    expect(voice.transposeSemitones).toBe(0);
    expect(voice.concertKey).toBe('C');
    expect(voice.supportsFingerings).toBe(false);

    const sampleExercise = {
      id: 'ex-d4-test',
      title: { ja: 'レのれんしゅう', en: 'D4 Practice' },
      pillar: 'trumpet-pitch' as const,
      runner: 'trumpet-play' as const,
      modalities: ['trumpet-mic' as const],
      stage: 2 as const,
      meter: { beats: 4 as const, beatType: 4 as const },
      tempoBpm: 96,
      writtenKey: 'C' as const,
      transposeSemitones: -2,
      staffNotation: 'treble' as const,
      scoreHtml:
        '<music-staff instrument="trumpet" clef="treble" key="C" meter="4/4"><music-measure><music-note pitch="D4" duration="4"></music-note></music-measure></music-staff>',
      skillAtomIds: ['pitch:d4-13'],
      coachTip: {
        ja: 'レ(D4)は1・3番ピストンで吹こう！',
        en: 'Play D4 with valves 1-3!',
      },
      coachTipNoFingerings: {
        ja: 'レ(D4)をきれいな音程で響かせよう！',
        en: 'Ring D4 with a clear, steady tone!',
      },
    };

    expect(resolveExerciseCoachTip(sampleExercise, true, 'trumpet').en).toContain('1-3');
    expect(resolveExerciseCoachTip(sampleExercise, true, 'harp').en).not.toContain('1-3');
    expect(resolveExerciseCoachTip(sampleExercise, true, 'voice').en).not.toContain('1-3');

    const harpCoaching = buildDeterministicCoaching(
      {
        exerciseId: 'ex-d4-test',
        modality: 'trumpet-mic',
        stage: 2,
        tempoRatio: 1,
        accuracyScore: 0.55,
        rhythmAccuracy: 0.8,
        pitchAccuracy: 0.4,
        restViolations: 0,
        tieViolations: 0,
        meanAbsOnsetErrorMs: 28,
        meanCentsOffset: 24,
        evaluations: [],
        falseAttacks: [],
        tags: ['d4-1-3-sharp-tendency'],
        primaryIssue: 'd4-1-3-sharp-tendency',
        suggestedRating: 2,
        needsMicroRepair: true,
        repairMeasureIndex: 0,
      },
      { showFingerings: true, instrument: 'harp' },
    );
    expect(harpCoaching.advice.en).not.toContain('1-3');
    expect(harpCoaching.advice.en).not.toContain('valve');
  });
});
