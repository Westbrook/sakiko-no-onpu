import { describe, expect, it } from 'vitest';
import { ClapOnsetDetector, OnpuAnalysisEngine } from '../src/index.js';

const SAMPLE_RATE = 48000;

/**
 * Deterministic PRNG for reproducible synthetic clap impulses.
 */
function createSeededRng(seed = 0x12345678): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state / 0xffffffff) * 2 - 1;
  };
}

/**
 * Mix a broadband percussive hand-clap impulse into `buffer` at `onsetMs`.
 */
function addSyntheticClap(
  buffer: Float32Array,
  onsetMs: number,
  amplitude: number,
  rng: () => number,
  sampleRate = SAMPLE_RATE,
): void {
  const startSample = Math.floor((onsetMs / 1000) * sampleRate);
  const durSamples = Math.floor(0.018 * sampleRate); // 18 ms percussive burst
  const attackSamples = Math.floor(0.0015 * sampleRate);

  for (let i = 0; i < durSamples; i++) {
    const idx = startSample + i;
    if (idx < 0 || idx >= buffer.length) continue;
    const env =
      i < attackSamples
        ? i / Math.max(1, attackSamples)
        : Math.exp(-(i - attackSamples) / (0.0045 * sampleRate));
    buffer[idx] = (buffer[idx] ?? 0) + rng() * amplitude * env;
  }
}

/**
 * Mix low-frequency speech-like formants (160 Hz + harmonics), 60 Hz room hum,
 * and periodic 220 Hz soft-thud speaker metronome pulses into `buffer`.
 */
function addSpeechHumAndLowThuds(
  buffer: Float32Array,
  thudTimesMs: readonly number[],
  sampleRate = SAMPLE_RATE,
): void {
  for (let i = 0; i < buffer.length; i++) {
    const t = i / sampleRate;
    const hum = 0.02 * Math.sin(2 * Math.PI * 60 * t);
    // Low-frequency voiced speech / humming (< 600 Hz)
    const speechEnv = 0.5 + 0.5 * Math.sin(2 * Math.PI * 3.2 * t);
    const speech =
      0.06 *
      speechEnv *
      (Math.sin(2 * Math.PI * 190 * t) +
        0.7 * Math.sin(2 * Math.PI * 380 * t) +
        0.35 * Math.sin(2 * Math.PI * 570 * t));
    buffer[i] = (buffer[i] ?? 0) + hum + speech;
  }

  for (const thudMs of thudTimesMs) {
    const start = Math.floor((thudMs / 1000) * sampleRate);
    const dur = Math.floor(0.06 * sampleRate);
    let phase = 0;
    for (let i = 0; i < dur; i++) {
      const idx = start + i;
      if (idx < 0 || idx >= buffer.length) continue;
      const frac = i / dur;
      const freq = 220 - 80 * frac;
      phase += (2 * Math.PI * freq) / sampleRate;
      const env = Math.min(1, i / (0.005 * sampleRate)) * Math.exp(-frac * 4.5);
      buffer[idx] = (buffer[idx] ?? 0) + 0.25 * env * Math.sin(phase);
    }
  }
}

describe('ClapOnsetDetector percussive transient detection', () => {
  it('detects every true clap within ±10 ms and rejects 25 ms room-echo slapback', () => {
    const durationSec = 2.4;
    const buffer = new Float32Array(Math.floor(SAMPLE_RATE * durationSec));
    const rng = createSeededRng(42);

    // Quarter notes + fast 16th-note pair (125 ms apart @ 120 BPM)
    const expectedClapsMs = [250, 750, 1250, 1375, 1750];

    for (const ms of expectedClapsMs) {
      // True clap
      addSyntheticClap(buffer, ms, 0.55, rng);
      // Simulated 25 ms classroom wall slapback echo (-6 dB)
      addSyntheticClap(buffer, ms + 25, 0.28, rng);
    }

    const detector = new ClapOnsetDetector({ sampleRate: SAMPLE_RATE });
    const detected = [];
    for (let offset = 0; offset < buffer.length; offset += 128) {
      detected.push(
        ...detector.processBlock(buffer.subarray(offset, Math.min(offset + 128, buffer.length))),
      );
    }
    detected.push(...detector.flush());

    expect(detected).toHaveLength(expectedClapsMs.length);
    for (let i = 0; i < expectedClapsMs.length; i++) {
      const deltaMs = Math.abs((detected[i]?.onsetMs ?? 0) - (expectedClapsMs[i] ?? 0));
      expect(deltaMs, `Clap #${i} timing delta ${deltaMs.toFixed(2)} ms`).toBeLessThanOrEqual(10);
      expect(detected[i]?.spectralFlatness ?? 0).toBeGreaterThanOrEqual(0.55);
    }
  });

  it('rejects speech, 60 Hz room hum, and 220 Hz low-thud speaker metronome pulses', () => {
    const buffer = new Float32Array(Math.floor(SAMPLE_RATE * 2.0));
    addSpeechHumAndLowThuds(buffer, [200, 700, 1200, 1700]);

    const detector = new ClapOnsetDetector({ sampleRate: SAMPLE_RATE });
    const detected = [];
    for (let offset = 0; offset < buffer.length; offset += 128) {
      detected.push(
        ...detector.processBlock(buffer.subarray(offset, Math.min(offset + 128, buffer.length))),
      );
    }
    detected.push(...detector.flush());

    expect(detected).toHaveLength(0);
  });

  it('detects claps accurately on top of speech/hum + 220 Hz metronome thuds', () => {
    const buffer = new Float32Array(Math.floor(SAMPLE_RATE * 2.0));
    const rng = createSeededRng(99);
    addSpeechHumAndLowThuds(buffer, [200, 700, 1200, 1700]);

    const expectedClapsMs = [450, 950, 1450];
    for (const ms of expectedClapsMs) {
      addSyntheticClap(buffer, ms, 0.5, rng);
      addSyntheticClap(buffer, ms + 25, 0.22, rng);
    }

    const detector = new ClapOnsetDetector({ sampleRate: SAMPLE_RATE });
    const detected = [];
    for (let offset = 0; offset < buffer.length; offset += 128) {
      detected.push(
        ...detector.processBlock(buffer.subarray(offset, Math.min(offset + 128, buffer.length))),
      );
    }
    detected.push(...detector.flush());

    expect(detected).toHaveLength(expectedClapsMs.length);
    for (let i = 0; i < expectedClapsMs.length; i++) {
      expect(Math.abs((detected[i]?.onsetMs ?? 0) - (expectedClapsMs[i] ?? 0))).toBeLessThanOrEqual(
        10,
      );
    }
  });

  it('distinguishes soft (p), normal (mf), loud (f), and accented claps', () => {
    const buffer = new Float32Array(Math.floor(SAMPLE_RATE * 2.2));
    const rng = createSeededRng(777);

    // 4 claps spaced 450 ms apart at increasing amplitudes
    addSyntheticClap(buffer, 250, 0.08, rng); // soft (p)
    addSyntheticClap(buffer, 700, 0.25, rng); // normal (mf)
    addSyntheticClap(buffer, 1150, 0.52, rng); // loud (f)
    addSyntheticClap(buffer, 1600, 0.92, rng); // accent

    // First pass to measure the normal (mf) clap velocityDb so we calibrate accurately
    const probe = new ClapOnsetDetector({ sampleRate: SAMPLE_RATE });
    const probeEvents = [...probe.processBlock(buffer), ...probe.flush()];
    expect(probeEvents).toHaveLength(4);

    const normalClapDb = probeEvents[1]?.velocityDb ?? -18;
    const calibrated = new ClapOnsetDetector({
      sampleRate: SAMPLE_RATE,
      referenceClapDb: normalClapDb,
    });
    const events = [...calibrated.processBlock(buffer), ...calibrated.flush()];

    expect(events).toHaveLength(4);
    const [e0, e1, e2, e3] = events;
    expect(e0).toBeDefined();
    expect(e1).toBeDefined();
    expect(e2).toBeDefined();
    expect(e3).toBeDefined();
    if (!e0 || !e1 || !e2 || !e3) return;

    expect(e0.velocityDb).toBeLessThan(e1.velocityDb);
    expect(e1.velocityDb).toBeLessThan(e2.velocityDb);
    expect(e2.velocityDb).toBeLessThan(e3.velocityDb);

    expect(e0.dynamicLevel).toBe('p');
    expect(e1.dynamicLevel).toBe('mf');
    expect(e2.dynamicLevel).toBe('f');
    expect(e3.dynamicLevel).toBe('accent');
  });

  it('runs cleanly inside OnpuAnalysisEngine in clap-read mode and switches to trumpet-mic mode', () => {
    const engine = new OnpuAnalysisEngine({ mode: 'clap-read', sampleRate: SAMPLE_RATE });
    const buffer = new Float32Array(Math.floor(SAMPLE_RATE * 0.6));
    const rng = createSeededRng(101);
    addSyntheticClap(buffer, 200, 0.5, rng);

    const messages = [];
    for (let i = 0; i < buffer.length; i += 128) {
      messages.push(...engine.processBlock(buffer.subarray(i, Math.min(i + 128, buffer.length))));
    }
    messages.push(...engine.flush());

    const clapMessages = messages.filter((m) => m.type === 'clap');
    expect(clapMessages).toHaveLength(1);

    engine.applyCommand({ type: 'configure', mode: 'trumpet-mic' });
    expect(engine.getMode()).toBe('trumpet-mic');
  });
});
