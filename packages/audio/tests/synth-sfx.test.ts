import { describe, expect, it } from 'vitest';
import {
  COMBO_CHIME_PENTATONIC_MIDI,
  getComboChimeMidi,
  getStarPopMidi,
  midiToHz,
  OnpuSynth,
  STAR_POP_MIDI,
  type StarPopIndex,
  type StarRating,
} from '../src/index.js';

interface ParamEvent {
  method:
    | 'setValueAtTime'
    | 'linearRampToValueAtTime'
    | 'exponentialRampToValueAtTime'
    | 'setTargetAtTime';
  value: number;
  time: number;
}

class MockAudioParam {
  value = 0;
  readonly events: ParamEvent[] = [];

  setValueAtTime(value: number, startTime: number): MockAudioParam {
    this.events.push({ method: 'setValueAtTime', value, time: startTime });
    this.value = value;
    return this;
  }

  linearRampToValueAtTime(value: number, endTime: number): MockAudioParam {
    this.events.push({ method: 'linearRampToValueAtTime', value, time: endTime });
    this.value = value;
    return this;
  }

  exponentialRampToValueAtTime(value: number, endTime: number): MockAudioParam {
    if (value <= 0) {
      throw new RangeError(`exponentialRampToValueAtTime requires positive value, got ${value}`);
    }
    this.events.push({ method: 'exponentialRampToValueAtTime', value, time: endTime });
    this.value = value;
    return this;
  }

  setTargetAtTime(target: number, startTime: number, _timeConstant: number): MockAudioParam {
    this.events.push({ method: 'setTargetAtTime', value: target, time: startTime });
    this.value = target;
    return this;
  }
}

class MockAudioNode {
  readonly connections: unknown[] = [];

  connect(destination: unknown): unknown {
    this.connections.push(destination);
    return destination;
  }
}

class MockGainNode extends MockAudioNode {
  readonly gain = new MockAudioParam();
}

class MockOscillatorNode extends MockAudioNode {
  type: OscillatorType = 'sine';
  readonly frequency = new MockAudioParam();
  readonly detune = new MockAudioParam();
  periodicWave: PeriodicWave | null = null;
  startedAt: number | null = null;
  stoppedAt: number | null = null;

  setPeriodicWave(wave: PeriodicWave): void {
    this.periodicWave = wave;
    this.type = 'custom';
  }

  start(when = 0): void {
    this.startedAt = when;
  }

  stop(when = 0): void {
    this.stoppedAt = when;
  }
}

class MockBiquadFilterNode extends MockAudioNode {
  type: BiquadFilterType = 'lowpass';
  readonly frequency = new MockAudioParam();
  readonly Q = new MockAudioParam();
}

class MockAudioBufferSourceNode extends MockAudioNode {
  buffer: AudioBuffer | null = null;
  startedAt: number | null = null;
  stoppedAt: number | null = null;

  start(when = 0): void {
    this.startedAt = when;
  }

  stop(when = 0): void {
    this.stoppedAt = when;
  }
}

interface MockAudioContextHarness {
  readonly ctx: AudioContext;
  readonly oscillators: MockOscillatorNode[];
  readonly gains: MockGainNode[];
  readonly filters: MockBiquadFilterNode[];
  readonly bufferSources: MockAudioBufferSourceNode[];
  setCurrentTime: (time: number) => void;
  clearRecordedNodes: () => void;
}

function createMockAudioContext(initialTime = 1.0): MockAudioContextHarness {
  let currentTime = initialTime;
  const oscillators: MockOscillatorNode[] = [];
  const gains: MockGainNode[] = [];
  const filters: MockBiquadFilterNode[] = [];
  const bufferSources: MockAudioBufferSourceNode[] = [];
  const destination = new MockAudioNode();

  const mock = {
    sampleRate: 48000,
    get currentTime(): number {
      return currentTime;
    },
    destination,
    createGain(): MockGainNode {
      const node = new MockGainNode();
      gains.push(node);
      return node;
    },
    createOscillator(): MockOscillatorNode {
      const node = new MockOscillatorNode();
      oscillators.push(node);
      return node;
    },
    createBiquadFilter(): MockBiquadFilterNode {
      const node = new MockBiquadFilterNode();
      filters.push(node);
      return node;
    },
    createBufferSource(): MockAudioBufferSourceNode {
      const node = new MockAudioBufferSourceNode();
      bufferSources.push(node);
      return node;
    },
    createPeriodicWave(_real: Float32Array, _imag: Float32Array): PeriodicWave {
      return {} as PeriodicWave;
    },
    createBuffer(_channels: number, length: number, _sampleRate: number): AudioBuffer {
      const channel = new Float32Array(length);
      return {
        getChannelData: () => channel,
      } as unknown as AudioBuffer;
    },
  };

  return {
    ctx: mock as unknown as AudioContext,
    oscillators,
    gains,
    filters,
    bufferSources,
    setCurrentTime(time: number): void {
      currentTime = time;
    },
    clearRecordedNodes(): void {
      oscillators.length = 0;
      filters.length = 0;
      bufferSources.length = 0;
    },
  };
}

describe('OnpuSynth procedural game-juice SFX', () => {
  it('steps playComboChime up the Concert B♭ major pentatonic scale (1..6+) with <= 180 ms decay', () => {
    const harness = createMockAudioContext(2.0);
    const synth = new OnpuSynth(harness.ctx, { a4Hz: 442 });

    expect(COMBO_CHIME_PENTATONIC_MIDI).toEqual([82, 84, 86, 89, 91, 94]);
    expect(getComboChimeMidi(0)).toBe(82);
    expect(getComboChimeMidi(1)).toBe(82);
    expect(getComboChimeMidi(6)).toBe(94);
    expect(getComboChimeMidi(15)).toBe(94);
    expect(getComboChimeMidi(Number.NaN)).toBe(82);

    const observedCarrierFreqs: number[] = [];

    for (let combo = 1; combo <= 7; combo++) {
      harness.clearRecordedNodes();
      const startTime = 2.0 + combo * 0.25;
      synth.playComboChime(combo, startTime);

      expect(harness.oscillators.length).toBeGreaterThanOrEqual(2);
      const carrier = harness.oscillators[0];
      const mod = harness.oscillators[1];
      expect(carrier?.type).toBe('sine');
      expect(mod?.type).toBe('sine');

      const expectedMidi = getComboChimeMidi(combo);
      const expectedHz = midiToHz(expectedMidi, 442);
      const carrierFreq = carrier?.frequency.events[0]?.value ?? 0;
      const modFreq = mod?.frequency.events[0]?.value ?? 0;

      expect(carrierFreq).toBeCloseTo(expectedHz, 2);
      expect(modFreq).toBeCloseTo(expectedHz * 2, 2);
      observedCarrierFreqs.push(carrierFreq);

      // Every oscillator in combo chime must finish within <= 180 ms
      for (const osc of harness.oscillators) {
        expect(osc.startedAt).not.toBeNull();
        expect(osc.stoppedAt).not.toBeNull();
        expect((osc.stoppedAt ?? 0) - startTime).toBeLessThanOrEqual(0.18);
      }
    }

    // Strictly ascending through combos 1..6, then clamped at B♭6 for 7+
    for (let i = 1; i < 6; i++) {
      expect(observedCarrierFreqs[i]).toBeGreaterThan(observedCarrierFreqs[i - 1] ?? 0);
    }
    expect(observedCarrierFreqs[6]).toBeCloseTo(observedCarrierFreqs[5] ?? 0, 4);
  });

  it('plays playRestBoop as a friendly muffled wood-marimba low double-tick (never harsh buzzer)', () => {
    const harness = createMockAudioContext(1.0);
    const synth = new OnpuSynth(harness.ctx, { a4Hz: 442 });
    harness.clearRecordedNodes();

    synth.playRestBoop(1.5);

    expect(harness.oscillators).toHaveLength(2);
    expect(harness.filters).toHaveLength(2);

    const [tick1, tick2] = harness.oscillators;
    const [filter1, filter2] = harness.filters;

    // Warm triangle oscillators through lowpass muffling filters (never sawtooth/square)
    expect(tick1?.type).toBe('triangle');
    expect(tick2?.type).toBe('triangle');
    expect(filter1?.type).toBe('lowpass');
    expect(filter2?.type).toBe('lowpass');
    expect(filter1?.frequency.value).toBeLessThan(600);
    expect(filter2?.frequency.value).toBeLessThan(600);

    // Double-tick timing & gentle descending low wood interval (F3 -> D3)
    expect(tick1?.startedAt).toBeCloseTo(1.5, 4);
    expect(tick2?.startedAt).toBeGreaterThan(tick1?.startedAt ?? 0);
    const tick1TargetFreq = tick1?.frequency.events[1]?.value ?? 0;
    const tick2TargetFreq = tick2?.frequency.events[1]?.value ?? 0;
    expect(tick1TargetFreq).toBeCloseTo(midiToHz(53, 442), 2);
    expect(tick2TargetFreq).toBeCloseTo(midiToHz(50, 442), 2);
    expect(tick2TargetFreq).toBeLessThan(tick1TargetFreq);
  });

  it('plays playStarPop ascending across B♭5, D6, F6 with octave shimmer on star 3', () => {
    const harness = createMockAudioContext(0.5);
    const synth = new OnpuSynth(harness.ctx, { a4Hz: 440 });

    expect(STAR_POP_MIDI).toEqual({ 1: 82, 2: 86, 3: 89 });

    const counts: number[] = [];
    const primaryFreqs: number[] = [];

    for (const star of [1, 2, 3] as const satisfies readonly StarPopIndex[]) {
      harness.clearRecordedNodes();
      synth.playStarPop(star, 1.0);
      counts.push(harness.oscillators.length);

      const carrierFreq = harness.oscillators[0]?.frequency.events[0]?.value ?? 0;
      const expectedFreq = midiToHz(getStarPopMidi(star), 440);
      expect(carrierFreq).toBeCloseTo(expectedFreq, 2);
      primaryFreqs.push(carrierFreq);

      if (star === 3) {
        // Octave shimmer (F7 = MIDI 101) must be present on star 3
        const octaveHz = midiToHz(89 + 12, 440);
        const hasOctaveShimmer = harness.oscillators.some((osc) => {
          const f = osc.frequency.events[0]?.value ?? 0;
          return Math.abs(f - octaveHz) < 1;
        });
        expect(hasOctaveShimmer).toBe(true);
      }
    }

    expect(primaryFreqs[1]).toBeGreaterThan(primaryFreqs[0] ?? 0);
    expect(primaryFreqs[2]).toBeGreaterThan(primaryFreqs[1] ?? 0);
    // Star 3 spawns extra shimmer oscillators compared to stars 1 & 2
    expect(counts[2]).toBeGreaterThan(counts[0] ?? 0);
    expect(counts[2]).toBeGreaterThan(counts[1] ?? 0);
  });

  it('plays playVictoryFanfare across 0..3 stars strictly under 1.1 s with expected Concert B♭ voicings', () => {
    const harness = createMockAudioContext(3.0);
    const synth = new OnpuSynth(harness.ctx, { a4Hz: 442 });

    for (const stars of [0, 1, 2, 3] as const satisfies readonly StarRating[]) {
      harness.clearRecordedNodes();
      const startTime = 3.0;
      synth.playVictoryFanfare(stars, startTime);

      expect(harness.oscillators.length).toBeGreaterThan(0);

      // Every oscillator across every tier must finish strictly under 1.1 s
      const maxStop = Math.max(...harness.oscillators.map((osc) => osc.stoppedAt ?? 0));
      expect(maxStop - startTime).toBeLessThan(1.1);

      const brassOscs = harness.oscillators.filter((osc) => osc.periodicWave !== null);
      if (stars === 3) {
        // B♭4 (70), D5 (74), F5 (77), B♭5 (82) arpeggio + supporting fifth
        const brassFreqs = brassOscs.map((osc) => osc.frequency.events[0]?.value ?? 0);
        for (const midi of [70, 74, 77, 82]) {
          const targetHz = midiToHz(midi, 442);
          expect(brassFreqs.some((f) => Math.abs(f - targetHz) < 0.5)).toBe(true);
        }
      } else if (stars === 2 || stars === 1) {
        // Warm 3-note brass cadence
        expect(brassOscs).toHaveLength(3);
      } else {
        // Gentle encouraging two-note sparkle chime (no brass)
        expect(brassOscs).toHaveLength(0);
        // 2 FM sparkle bells => 4 sine oscillators (2 carriers + 2 modulators)
        expect(harness.oscillators).toHaveLength(4);
      }
    }
  });

  it('plays playButtonPop as an ultra-subtle 45 ms crisp pop-click', () => {
    const harness = createMockAudioContext(4.0);
    const synth = new OnpuSynth(harness.ctx);
    harness.clearRecordedNodes();

    synth.playButtonPop(4.0);

    expect(harness.oscillators).toHaveLength(1);
    const osc = harness.oscillators[0];
    expect(osc?.type).toBe('sine');
    expect(osc?.startedAt).toBeCloseTo(4.0, 4);
    expect((osc?.stoppedAt ?? 0) - 4.0).toBeCloseTo(0.045, 4);

    // Upward candy bubble sweep (520 Hz -> 880 Hz)
    const startFreq = osc?.frequency.events[0]?.value ?? 0;
    const endFreq = osc?.frequency.events[1]?.value ?? 0;
    expect(endFreq).toBeGreaterThan(startFreq);
  });

  it('respects sfxEnabled and muted constructor options and runtime setters cleanly', () => {
    // 1. sfxEnabled: false at construction suppresses all SFX while allowing trumpet playback
    const disabledHarness = createMockAudioContext(1.0);
    const disabledSynth = new OnpuSynth(disabledHarness.ctx, { sfxEnabled: false });
    expect(disabledSynth.sfxEnabled).toBe(false);
    expect(disabledSynth.isSfxEnabled()).toBe(false);

    disabledHarness.clearRecordedNodes();
    disabledSynth.playComboChime(3);
    disabledSynth.playRestBoop();
    disabledSynth.playStarPop(3);
    disabledSynth.playVictoryFanfare(3);
    disabledSynth.playButtonPop();
    expect(disabledHarness.oscillators).toHaveLength(0);
    expect(disabledHarness.filters).toHaveLength(0);

    // Reference trumpet note still plays when only SFX are disabled
    disabledSynth.playTrumpetNote(60, 1.0, 0.3);
    expect(disabledHarness.oscillators.length).toBeGreaterThan(0);

    // 2. Runtime setSfxEnabled toggle works both ways
    disabledHarness.clearRecordedNodes();
    disabledSynth.setSfxEnabled(true);
    expect(disabledSynth.sfxEnabled).toBe(true);
    disabledSynth.playComboChime(1);
    expect(disabledHarness.oscillators.length).toBeGreaterThan(0);

    disabledHarness.clearRecordedNodes();
    disabledSynth.setSfxEnabled(false);
    disabledSynth.playStarPop(2);
    expect(disabledHarness.oscillators).toHaveLength(0);

    // 3. muted: true suppresses all SFX and preserves master volume until unmuted
    const mutedHarness = createMockAudioContext(2.0);
    const mutedSynth = new OnpuSynth(mutedHarness.ctx, { muted: true });
    expect(mutedSynth.muted).toBe(true);
    expect(mutedSynth.isMuted()).toBe(true);
    expect(mutedHarness.gains[0]?.gain.value).toBe(0);

    mutedHarness.clearRecordedNodes();
    mutedSynth.playComboChime(5);
    mutedSynth.playRestBoop();
    mutedSynth.playStarPop(1);
    mutedSynth.playVictoryFanfare(2);
    mutedSynth.playButtonPop();
    expect(mutedHarness.oscillators).toHaveLength(0);

    // Updating volume while muted should not raise master gain prematurely
    mutedSynth.setMasterVolume(0.5);
    expect(mutedHarness.gains[0]?.gain.value).toBe(0);

    // Unmuting restores the stored master volume and re-enables SFX
    mutedSynth.setMuted(false);
    expect(mutedSynth.muted).toBe(false);
    expect(mutedHarness.gains[0]?.gain.value).toBeCloseTo(0.5, 4);
    mutedSynth.playButtonPop();
    expect(mutedHarness.oscillators).toHaveLength(1);
  });
});
