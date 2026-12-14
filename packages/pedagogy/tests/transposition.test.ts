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
});
