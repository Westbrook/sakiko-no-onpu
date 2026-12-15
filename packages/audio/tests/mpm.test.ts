import { describe, expect, it } from 'vitest';
import { detectPitchMpm, TrumpetAnalyzer, writtenMidiToSoundingHz } from '../src/index.js';

const SAMPLE_RATE = 48000;

function centsError(detectedHz: number, expectedHz: number): number {
  return 1200 * Math.log2(detectedHz / expectedHz);
}

/**
 * Synthesize a deterministic brass-like harmonic waveform with configurable
 * harmonic amplitudes and optional vibrato.
 */
function synthesizeBrassTone(options: {
  freqHz: number;
  durationSec: number;
  sampleRate?: number;
  harmonics?: readonly number[];
  amplitude?: number;
  vibratoRateHz?: number;
  vibratoCents?: number;
}): Float32Array {
  const sr = options.sampleRate ?? SAMPLE_RATE;
  const len = Math.floor(sr * options.durationSec);
  const out = new Float32Array(len);
  const harmonics = options.harmonics ?? [0.7, 1.0, 0.85, 0.55, 0.35, 0.2];
  const amp = options.amplitude ?? 0.35;
  const vibRate = options.vibratoRateHz ?? 0;
  const vibCents = options.vibratoCents ?? 0;

  let norm = 0;
  for (const h of harmonics) norm += Math.abs(h);
  const scale = amp / (norm || 1);

  let phase = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const freqFactor =
      vibCents > 0 ? 2 ** ((vibCents * Math.sin(2 * Math.PI * vibRate * t)) / 1200) : 1;
    const instFreq = options.freqHz * freqFactor;
    phase += (2 * Math.PI * instFreq) / sr;

    let sample = 0;
    for (let k = 0; k < harmonics.length; k++) {
      const weight = harmonics[k] ?? 0;
      if (weight !== 0) {
        sample += weight * Math.sin((k + 1) * phase);
      }
    }
    out[i] = sample * scale;
  }

  return out;
}

describe('MPM pitch detection for B♭ trumpet', () => {
  // Written C4 (60) through E5 (76) -> Concert Bb3 (58) through D5 (74) @ A4=442 Hz
  const writtenNotes = [
    { name: 'C4 (Concert Bb3)', writtenMidi: 60 },
    { name: 'D4 (Concert C4)', writtenMidi: 62 },
    { name: 'E4 (Concert D4)', writtenMidi: 64 },
    { name: 'F4 (Concert Eb4)', writtenMidi: 65 },
    { name: 'G4 (Concert F4)', writtenMidi: 67 },
    { name: 'A4 (Concert G4)', writtenMidi: 69 },
    { name: 'B4 (Concert A4)', writtenMidi: 71 },
    { name: 'C5 (Concert Bb4)', writtenMidi: 72 },
    { name: 'D5 (Concert C5)', writtenMidi: 74 },
    { name: 'E5 (Concert D5)', writtenMidi: 76 },
  ];

  it('tracks standard trumpet tones across Concert Bb3..D5 within ±3 cents with zero octave jumps', () => {
    for (const note of writtenNotes) {
      const expectedHz = writtenMidiToSoundingHz(note.writtenMidi, 442, -2);
      const pcm = synthesizeBrassTone({ freqHz: expectedHz, durationSec: 0.08 });
      const window = pcm.subarray(0, 2048);
      const result = detectPitchMpm(window, { sampleRate: SAMPLE_RATE });

      expect(result.f0Hz, `Expected voiced pitch for ${note.name}`).not.toBeNull();
      expect(result.clarity).toBeGreaterThanOrEqual(0.88);
      if (result.f0Hz === null) continue;
      const errCents = Math.abs(centsError(result.f0Hz, expectedHz));
      expect(errCents, `${note.name} error ${errCents.toFixed(2)} cents`).toBeLessThanOrEqual(3);
    }
  });

  it('defeats weak-fundamental octave jumps on low written C4/D4/E4', () => {
    // Realistic brass low register where 2nd & 3rd partials dominate the fundamental
    const weakFundamentalHarmonics = [0.22, 1.0, 0.85, 0.6, 0.4, 0.25];
    const lowWrittenMidis = [60, 62, 64]; // Concert Bb3, C4, D4

    for (const writtenMidi of lowWrittenMidis) {
      const expectedHz = writtenMidiToSoundingHz(writtenMidi, 442, -2);
      const pcm = synthesizeBrassTone({
        freqHz: expectedHz,
        durationSec: 0.08,
        harmonics: weakFundamentalHarmonics,
      });
      const result = detectPitchMpm(pcm.subarray(0, 2048), { sampleRate: SAMPLE_RATE });

      expect(result.f0Hz).not.toBeNull();
      if (result.f0Hz === null) continue;
      const errCents = Math.abs(centsError(result.f0Hz, expectedHz));
      expect(errCents).toBeLessThanOrEqual(3);
    }
  });

  it('tracks ±25 cent detuned trumpet tones accurately within ±3 cents', () => {
    const baseHz = writtenMidiToSoundingHz(62, 442, -2); // Written D4 (1-3 sharp tendency)
    for (const detuneCents of [-25, 25]) {
      const targetHz = baseHz * 2 ** (detuneCents / 1200);
      const pcm = synthesizeBrassTone({ freqHz: targetHz, durationSec: 0.08 });
      const result = detectPitchMpm(pcm.subarray(0, 2048), { sampleRate: SAMPLE_RATE });

      expect(result.f0Hz).not.toBeNull();
      if (result.f0Hz === null) continue;
      expect(Math.abs(centsError(result.f0Hz, targetHz))).toBeLessThanOrEqual(3);
    }
  });

  it('tracks tones with vibrato (±15 cents @ 5.4 Hz) without octave jumps', () => {
    const expectedHz = writtenMidiToSoundingHz(67, 442, -2); // Written G4 / Concert F4
    const pcm = synthesizeBrassTone({
      freqHz: expectedHz,
      durationSec: 0.6,
      vibratoRateHz: 5.4,
      vibratoCents: 15,
    });

    const analyzer = new TrumpetAnalyzer({ sampleRate: SAMPLE_RATE });
    const detectedHz: number[] = [];
    for (let offset = 0; offset < pcm.length; offset += 128) {
      const frames = analyzer.processBlock(
        pcm.subarray(offset, Math.min(offset + 128, pcm.length)),
      );
      for (const frame of frames) {
        if (frame.f0Hz !== null) {
          detectedHz.push(frame.f0Hz);
        }
      }
    }

    expect(detectedHz.length).toBeGreaterThan(40);
    // Every single frame must stay within the vibrato envelope (zero octave jumps)
    for (const hz of detectedHz) {
      expect(Math.abs(centsError(hz, expectedHz))).toBeLessThan(25);
    }
    const meanHz = detectedHz.reduce((a, b) => a + b, 0) / detectedHz.length;
    expect(Math.abs(centsError(meanHz, expectedHz))).toBeLessThanOrEqual(3);
  });

  it('returns null f0Hz for silence', () => {
    const silence = new Float32Array(2048);
    const result = detectPitchMpm(silence, { sampleRate: SAMPLE_RATE });
    expect(result.f0Hz).toBeNull();
  });

  it('detects both tongued attacks and slurred pitch transitions in streaming TrumpetAnalyzer', () => {
    // 100 ms silence -> 250 ms Concert Bb3 (tongued) -> 250 ms Concert F4 (slurred)
    const silenceLen = Math.floor(SAMPLE_RATE * 0.1);
    const note1 = synthesizeBrassTone({
      freqHz: writtenMidiToSoundingHz(60, 442, -2),
      durationSec: 0.25,
    });
    const note2 = synthesizeBrassTone({
      freqHz: writtenMidiToSoundingHz(67, 442, -2),
      durationSec: 0.25,
    });

    const combined = new Float32Array(silenceLen + note1.length + note2.length);
    combined.set(note1, silenceLen);
    combined.set(note2, silenceLen + note1.length);

    const analyzer = new TrumpetAnalyzer({ sampleRate: SAMPLE_RATE });
    const onsets: Array<{ type: string; ms: number }> = [];

    for (let offset = 0; offset < combined.length; offset += 128) {
      const frames = analyzer.processBlock(
        combined.subarray(offset, Math.min(offset + 128, combined.length)),
      );
      for (const f of frames) {
        if (f.onsetType !== 'none') {
          onsets.push({ type: f.onsetType, ms: f.timestampMs });
        }
      }
    }

    expect(onsets.some((o) => o.type === 'tongued')).toBe(true);
    expect(onsets.some((o) => o.type === 'slurred')).toBe(true);
  });

  it('provides instrument-specific DSP profiles (trumpet, harp, voice) with vocal median pitch smoothing', async () => {
    const { getInstrumentDspProfile } = await import('../src/mpm.js');
    const trumpet = getInstrumentDspProfile('trumpet');
    const harp = getInstrumentDspProfile('harp');
    const voice = getInstrumentDspProfile('voice');

    expect(trumpet.pitchMedianWindow).toBe(1);
    expect(harp.minFreqHz).toBeGreaterThan(trumpet.minFreqHz);
    expect(harp.clarityThreshold).toBeLessThan(trumpet.clarityThreshold);
    expect(voice.pitchMedianWindow).toBe(5);
    expect(voice.tongueFluxThresholdDb).toBeLessThan(trumpet.tongueFluxThresholdDb);

    // Confirm TrumpetAnalyzer with voice profile detects steady Concert C4 smoothly
    const c4Tone = synthesizeBrassTone({
      freqHz: writtenMidiToSoundingHz(60, 442, 0),
      durationSec: 0.3,
    });
    const voiceAnalyzer = new TrumpetAnalyzer({
      sampleRate: SAMPLE_RATE,
      minFreqHz: voice.minFreqHz,
      maxFreqHz: voice.maxFreqHz,
      clarityThreshold: voice.clarityThreshold,
      pitchMedianWindow: voice.pitchMedianWindow,
    });
    const voiced: number[] = [];
    for (let offset = 0; offset < c4Tone.length; offset += 128) {
      const frames = voiceAnalyzer.processBlock(
        c4Tone.subarray(offset, Math.min(offset + 128, c4Tone.length)),
      );
      for (const f of frames) {
        if (f.f0Hz !== null) voiced.push(f.f0Hz);
      }
    }
    expect(voiced.length).toBeGreaterThan(5);
    const expectedHz = writtenMidiToSoundingHz(60, 442, 0);
    expect(voiced[voiced.length - 1]).toBeCloseTo(expectedHz, 0);

    // Confirm trombone DSP profile tracks low-brass Concert C3 (~131 Hz) accurately
    const trombone = getInstrumentDspProfile('trombone');
    expect(trombone.minFreqHz).toBeLessThanOrEqual(80);
    expect(trombone.maxFreqHz).toBeGreaterThanOrEqual(550);
    const c3Hz = writtenMidiToSoundingHz(60, 442, -12);
    const c3Tone = synthesizeBrassTone({ freqHz: c3Hz, durationSec: 0.3 });
    const tromboneAnalyzer = new TrumpetAnalyzer({
      sampleRate: SAMPLE_RATE,
      minFreqHz: trombone.minFreqHz,
      maxFreqHz: trombone.maxFreqHz,
      clarityThreshold: trombone.clarityThreshold,
      pitchMedianWindow: trombone.pitchMedianWindow,
    });
    const tromboneVoiced: number[] = [];
    for (let offset = 0; offset < c3Tone.length; offset += 128) {
      const frames = tromboneAnalyzer.processBlock(
        c3Tone.subarray(offset, Math.min(offset + 128, c3Tone.length)),
      );
      for (const f of frames) {
        if (f.f0Hz !== null) tromboneVoiced.push(f.f0Hz);
      }
    }
    expect(tromboneVoiced.length).toBeGreaterThan(5);
    expect(tromboneVoiced[tromboneVoiced.length - 1]).toBeCloseTo(c3Hz, 0);
  });
});
