import type {
  HarmonicPartialGroup,
  Locale,
  RubyText,
  ThroughLineStage,
  ValveCombination,
  ValveLabel,
} from './types';

/** Standard Japanese school brass band tuning (A4 = 442 Hz). */
export const DEFAULT_TUNING_HZ = 442;
/** International concert pitch alternative (A4 = 440 Hz). */
export const ALTERNATE_TUNING_HZ = 440;
/** B-flat trumpet sounds a major second (2 semitones) below written pitch. */
export const BB_TRUMPET_TRANSPOSE_SEMITONES = -2;

/** Engine embouchure-safe written MIDI bounds: F#3 (54) to G5 (79). */
export const MIN_WRITTEN_MIDI = 54; // F#3
export const MAX_WRITTEN_MIDI = 79; // G5

const PITCH_CLASS_TO_SEMITONE: Readonly<Record<string, number>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

const SEMITONE_TO_SHARP_NAME: readonly string[] = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
];

const SEMITONE_TO_FLAT_NAME: readonly string[] = [
  'C',
  'Db',
  'D',
  'Eb',
  'E',
  'F',
  'Gb',
  'G',
  'Ab',
  'A',
  'Bb',
  'B',
];

const SEMITONE_TO_JA_SOLFEGE: readonly string[] = [
  'ド',
  'ド♯',
  'レ',
  'ミ♭',
  'ミ',
  'ファ',
  'ファ♯',
  'ソ',
  'ソ♯',
  'ラ',
  'シ♭',
  'シ',
];

/**
 * Japanese brass-band (suisougaku / kinkangakubu) German concert-pitch names.
 * Indexed by sounding concert pitch class (0 = C .. 11 = B).
 */
const SEMITONE_TO_JA_GERMAN_CONCERT: readonly string[] = [
  'ツェー', // C
  'チス', // C# / Db
  'デー', // D
  'エス', // Eb
  'エー', // E
  'エフ', // F
  'フィス', // F#
  'ゲー', // G
  'アス', // Ab
  'アー', // A
  'ベー', // Bb
  'ハー', // B
];

export interface ParsedPitch {
  readonly letter: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';
  readonly accidental: -2 | -1 | 0 | 1 | 2;
  readonly octave: number;
  readonly midi: number;
  readonly canonical: string;
}

/**
 * Parse a scientific pitch string (e.g., "C4", "F#3", "Bb4", "E♭4") into MIDI.
 * Returns null if invalid.
 */
export function parsePitchName(pitch: string): ParsedPitch | null {
  const trimmed = pitch.trim();
  const match = /^([A-Ga-g])(##|bb|[#♯b♭]?)(-?\d)$/.exec(trimmed);
  if (!match) return null;

  const letter = match[1].toUpperCase() as ParsedPitch['letter'];
  const accToken = match[2];
  const octave = Number(match[3]);

  let accidental: ParsedPitch['accidental'] = 0;
  if (accToken === '#' || accToken === '♯') accidental = 1;
  else if (accToken === 'b' || accToken === '♭') accidental = -1;
  else if (accToken === '##') accidental = 2;
  else if (accToken === 'bb') accidental = -2;

  const semitone = PITCH_CLASS_TO_SEMITONE[letter];
  if (semitone === undefined || Number.isNaN(octave)) return null;

  const midi = (octave + 1) * 12 + semitone + accidental;
  const canonicalAcc =
    accidental === 1
      ? '#'
      : accidental === -1
        ? 'b'
        : accidental === 2
          ? '##'
          : accidental === -2
            ? 'bb'
            : '';

  return {
    letter,
    accidental,
    octave,
    midi,
    canonical: `${letter}${canonicalAcc}${octave}`,
  };
}

/** Convert a MIDI note number to scientific pitch notation. */
export function midiToPitchName(midi: number, preferFlats = true): string {
  const rounded = Math.round(midi);
  const pc = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  const names = preferFlats ? SEMITONE_TO_FLAT_NAME : SEMITONE_TO_SHARP_NAME;
  return `${names[pc]}${octave}`;
}

/** Convert written MIDI pitch to sounding concert MIDI pitch (default: Bb trumpet = -2). */
export function writtenToConcertMidi(
  writtenMidi: number,
  transposeSemitones = BB_TRUMPET_TRANSPOSE_SEMITONES,
): number {
  return writtenMidi + transposeSemitones;
}

/** Convert sounding concert MIDI pitch back to written MIDI pitch. */
export function concertToWrittenMidi(
  concertMidi: number,
  transposeSemitones = BB_TRUMPET_TRANSPOSE_SEMITONES,
): number {
  return concertMidi - transposeSemitones;
}

/** Convert a sounding concert MIDI note number to frequency in Hz. */
export function concertMidiToFrequency(
  concertMidi: number,
  a4ReferenceHz = DEFAULT_TUNING_HZ,
): number {
  return a4ReferenceHz * 2 ** ((concertMidi - 69) / 12);
}

/** Convert a written pitch MIDI number directly to sounding frequency in Hz. */
export function writtenMidiToSoundingFrequency(
  writtenMidi: number,
  a4ReferenceHz = DEFAULT_TUNING_HZ,
  transposeSemitones = BB_TRUMPET_TRANSPOSE_SEMITONES,
): number {
  return concertMidiToFrequency(
    writtenToConcertMidi(writtenMidi, transposeSemitones),
    a4ReferenceHz,
  );
}

/** Convert a frequency in Hz to fractional sounding concert MIDI note number. */
export function frequencyToConcertMidi(
  frequencyHz: number,
  a4ReferenceHz = DEFAULT_TUNING_HZ,
): number {
  if (frequencyHz <= 0) {
    throw new RangeError(`Frequency must be positive, received ${frequencyHz}`);
  }
  return 69 + 12 * Math.log2(frequencyHz / a4ReferenceHz);
}

/**
 * Signed cent deviation between a detected frequency and a target sounding frequency.
 * Positive = sharp, negative = flat.
 */
export function centsBetweenFrequencies(detectedHz: number, targetHz: number): number {
  if (detectedHz <= 0 || targetHz <= 0) {
    throw new RangeError('Frequencies must be positive for cent calculation');
  }
  return 1200 * Math.log2(detectedHz / targetHz);
}

/**
 * Standard B-flat trumpet piston valve fingerings indexed by WRITTEN MIDI pitch (F#3 = 54 .. G5 = 79).
 */
const WRITTEN_MIDI_TO_VALVES: Readonly<Record<number, ValveCombination>> = {
  54: [1, 2, 3], // F#3 / Gb3
  55: [1, 3], // G3
  56: [2, 3], // G#3 / Ab3
  57: [1, 2], // A3
  58: [1], // A#3 / Bb3
  59: [2], // B3
  60: [], // C4 (Open 0)
  61: [1, 2, 3], // C#4 / Db4
  62: [1, 3], // D4 (naturally sharp tendency)
  63: [2, 3], // D#4 / Eb4
  64: [1, 2], // E4
  65: [1], // F4
  66: [2], // F#4 / Gb4
  67: [], // G4 (Open 0)
  68: [2, 3], // G#4 / Ab4
  69: [1, 2], // A4
  70: [1], // A#4 / Bb4
  71: [2], // B4
  72: [], // C5 (Open 0)
  73: [1, 2], // C#5 / Db5
  74: [1], // D5
  75: [2], // D#5 / Eb5
  76: [], // E5 (Open 0)
  77: [1], // F5
  78: [2], // F#5 / Gb5
  79: [], // G5 (Open 0)
};

export interface ValveFingeringInfo {
  readonly writtenMidi: number;
  readonly writtenPitch: string;
  readonly concertMidi: number;
  readonly concertPitch: string;
  readonly valves: ValveCombination;
  readonly label: ValveLabel;
  readonly partialGroup: HarmonicPartialGroup;
  readonly sharpTendency: boolean;
}

export function formatValveCombination(valves: ValveCombination): ValveLabel {
  if (valves.length === 0) return '0';
  return [...valves].sort((a, b) => a - b).join('-') as ValveLabel;
}

/** Look up standard B-flat trumpet valve fingering for a written MIDI note (F#3..G5). */
export function getValveFingering(
  writtenMidi: number,
  transposeSemitones = BB_TRUMPET_TRANSPOSE_SEMITONES,
): ValveFingeringInfo | null {
  const rounded = Math.round(writtenMidi);
  const valves = WRITTEN_MIDI_TO_VALVES[rounded];
  if (!valves) return null;

  const label = formatValveCombination(valves);
  const concertMidi = writtenToConcertMidi(rounded, transposeSemitones);

  return {
    writtenMidi: rounded,
    writtenPitch: midiToPitchName(rounded, false),
    concertMidi,
    concertPitch: midiToPitchName(concertMidi, true),
    valves,
    label,
    partialGroup: label,
    // Low D4 (1-3) and C#4 (1-2-3) are acoustically sharp on B-flat trumpet without slide extension.
    sharpTendency: rounded === 61 || rounded === 62,
  };
}

/** Return all written MIDI pitches within F#3..G5 that share a given valve combination (harmonic partial group). */
export function getHarmonicPartialGroup(group: HarmonicPartialGroup): readonly number[] {
  const result: number[] = [];
  for (let midi = MIN_WRITTEN_MIDI; midi <= MAX_WRITTEN_MIDI; midi += 1) {
    const valves = WRITTEN_MIDI_TO_VALVES[midi];
    if (valves && formatValveCombination(valves) === group) {
      result.push(midi);
    }
  }
  return result;
}

/**
 * Check whether two distinct written MIDI pitches share the exact same valve fingering
 * (meaning a pitch error is a harmonic partial miss rather than a fingering error).
 */
export function isSameHarmonicPartialGroup(writtenMidiA: number, writtenMidiB: number): boolean {
  const a = WRITTEN_MIDI_TO_VALVES[Math.round(writtenMidiA)];
  const b = WRITTEN_MIDI_TO_VALVES[Math.round(writtenMidiB)];
  if (!a || !b) return false;
  return formatValveCombination(a) === formatValveCombination(b);
}

/** Embouchure-safe written MIDI range bounds per Through-Line stage. */
export function getStageWrittenRange(stage: ThroughLineStage): {
  readonly minMidi: number;
  readonly maxMidi: number;
} {
  switch (stage) {
    case 1:
      return { minMidi: 60, maxMidi: 67 }; // C4 - G4
    case 2:
      return { minMidi: 60, maxMidi: 67 }; // C4 - G4
    case 3:
      return { minMidi: 60, maxMidi: 72 }; // C4 - C5
    case 4:
      return { minMidi: 57, maxMidi: 74 }; // A3 - D5
    case 5:
      return { minMidi: 55, maxMidi: 79 }; // G3 - G5 (climax peaks E5/G5)
  }
}

export interface PitchDisplayLabels {
  readonly writtenJa: string;
  readonly writtenEn: string;
  readonly concertJa: string;
  readonly concertGermanJa: string;
  readonly concertEn: string;
  readonly bandBadge: RubyText;
  readonly valveLabel: ValveLabel | null;
}

/**
 * Localized pitch labels for Japanese Fixed-Do katakana + German brass-band concert badges
 * and English scientific note names.
 */
export function getPitchDisplayLabels(
  writtenMidi: number,
  transposeSemitones = BB_TRUMPET_TRANSPOSE_SEMITONES,
): PitchDisplayLabels {
  const rounded = Math.round(writtenMidi);
  const writtenPc = ((rounded % 12) + 12) % 12;
  const writtenOctave = Math.floor(rounded / 12) - 1;
  const concertMidi = writtenToConcertMidi(rounded, transposeSemitones);
  const concertPc = ((concertMidi % 12) + 12) % 12;

  const writtenJaBase = SEMITONE_TO_JA_SOLFEGE[writtenPc] ?? 'ド';
  const writtenJa =
    writtenOctave >= 5
      ? `高い${writtenJaBase}`
      : writtenOctave <= 3
        ? `低い${writtenJaBase}`
        : writtenJaBase;
  const writtenEn = midiToPitchName(rounded, false);
  const concertEn = midiToPitchName(concertMidi, true);
  const concertGermanJa = SEMITONE_TO_JA_GERMAN_CONCERT[concertPc] ?? 'ベー';
  const concertJa = `${concertEn} (${concertGermanJa})`;
  const fingering = getValveFingering(rounded, transposeSemitones);

  return {
    writtenJa,
    writtenEn,
    concertJa,
    concertGermanJa,
    concertEn,
    valveLabel: fingering?.label ?? null,
    bandBadge: {
      ja: `記譜 ${writtenJa} = 実音 ${concertEn}（${concertGermanJa}）`,
      jaRuby: [
        { text: '記譜', rt: 'きふ' },
        { text: ` ${writtenJa} = ` },
        { text: '実音', rt: 'じつおん' },
        { text: ` ${concertEn}（${concertGermanJa}）` },
      ],
      en: `Written ${writtenEn} (Sounds Concert ${concertEn})`,
    },
  };
}

export type RhythmPatternKind =
  | 'whole'
  | 'dotted-half'
  | 'half'
  | 'dotted-quarter'
  | 'quarter'
  | 'eighth-pair'
  | 'eighth-single'
  | 'dotted-eighth-sixteenth'
  | 'triplet'
  | 'quarter-rest'
  | 'half-rest'
  | 'whole-rest'
  | 'eighth-rest';

const RHYTHM_SYLLABLE_MAP: Readonly<
  Record<RhythmPatternKind, { readonly ja: string; readonly en: string }>
> = {
  whole: { ja: 'ターーーー', en: '1 - 2 - 3 - 4' },
  'dotted-half': { ja: 'ターーー', en: '1 - 2 - 3' },
  half: { ja: 'ターー', en: '1 - 2' },
  'dotted-quarter': { ja: 'ターン', en: '1 - &' },
  quarter: { ja: 'タン', en: '1' },
  'eighth-pair': { ja: 'タタ', en: '1 &' },
  'eighth-single': { ja: 'タ', en: '&' },
  'dotted-eighth-sixteenth': { ja: 'タッカ', en: '1 - a' },
  triplet: { ja: 'タタタ', en: '1 & a' },
  'quarter-rest': { ja: 'ウン', en: '(rest)' },
  'half-rest': { ja: 'ウン・ウン', en: '(rest 2)' },
  'whole-rest': { ja: 'ウン・ウン・ウン・ウン', en: '(rest 4)' },
  'eighth-rest': { ja: 'ウ', en: '(r)' },
};

export function getRhythmSyllable(kind: RhythmPatternKind, locale: Locale): string {
  return RHYTHM_SYLLABLE_MAP[kind][locale];
}
