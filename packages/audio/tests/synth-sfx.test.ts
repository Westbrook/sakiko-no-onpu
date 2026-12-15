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
    | 'setTargetAtTime'
    | 'cancelScheduledValues';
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

  cancelScheduledValues(cancelTime: number): MockAudioParam {
    this.events.push({ method: 'cancelScheduledValues', value: this.value, time: cancelTime });
    return this;
  }
}

class MockAudioNode {
  readonly connections: unknown[] = [];
  disconnected = false;

  connect(destination: unknown): unknown {
    this.connections.push(destination);
    return destination;
  }

  disconnect(): void {
    this.disconnected = true;
    this.connections.length = 0;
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
  stopCalls: number[] = [];
  throwOnExtraStop = false;
  onended: ((event: Event) => void) | null = null;

  setPeriodicWave(wave: PeriodicWave): void {
    this.periodicWave = wave;
    this.type = 'custom';
  }

  start(when = 0): void {
    this.startedAt = when;
  }

  stop(when = 0): void {
    if (this.throwOnExtraStop && this.stopCalls.length > 0) {
      throw new Error('InvalidStateError: already stopped');
    }
    this.stoppedAt = when;
    this.stopCalls.push(when);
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
  stopCalls: number[] = [];
  throwOnExtraStop = false;
  onended: ((event: Event) => void) | null = null;

  start(when = 0): void {
    this.startedAt = when;
  }

  stop(when = 0): void {
    if (this.throwOnExtraStop && this.stopCalls.length > 0) {
      throw new Error('InvalidStateError: already stopped');
    }
    this.stoppedAt = when;
    this.stopCalls.push(when);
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

describe('OnpuSynth playback bus & stopAllPlayback', () => {
  it('stops all tracked musical playback sources across trumpet, rhythm, metronome, and backing while leaving SFX untouched', () => {
    const harness = createMockAudioContext(1.0);
    const synth = new OnpuSynth(harness.ctx, { a4Hz: 442 });

    // Gain nodes created in constructor:
    // [0] masterGain, [1] playbackBus, [2] trumpetBus, [3] backingBus, [4] metronomeBus, [5] sfxBus
    const masterGain = harness.gains[0];
    const initialPlaybackBus = harness.gains[1];
    const sfxBus = harness.gains[5];
    expect(initialPlaybackBus?.connections).toContain(masterGain);
    expect(sfxBus?.connections).toContain(masterGain);

    // Schedule musical playback across every musical voice
    harness.clearRecordedNodes();
    synth.playTrumpetNote(60, 1.1, 0.6, { articulation: 'normal' }); // main osc + vibrato osc + breath buffer
    synth.playReferenceClap(1.2); // 3 buffer sources
    synth.playWoodblock(1.3, true); // 1 osc
    synth.playLowThudPulse(1.4, false); // 1 osc
    synth.scheduleMetronomeBar(0, 1.5, 120, '4/4', {
      audibleBars: 2,
      silentBars: 2,
      soundMode: 'woodblock',
    }); // 4 oscs
    synth.scheduleBackingBar({ barIndex: 0, startTime: 2.0, bpm: 120, meter: '4/4' });

    const playbackOscs = [...harness.oscillators];
    const playbackBuffers = [...harness.bufferSources];
    const totalPlaybackSources = playbackOscs.length + playbackBuffers.length;
    expect(totalPlaybackSources).toBeGreaterThan(20);
    expect(synth.activePlaybackSourceCount).toBe(totalPlaybackSources);

    // Trigger SFX voices (must NOT be tracked or stopped by stopAllPlayback)
    const oscCountBeforeSfx = harness.oscillators.length;
    synth.playButtonPop(1.05);
    synth.playComboChime(2, 1.08);
    const sfxOscs = harness.oscillators.slice(oscCountBeforeSfx);
    expect(sfxOscs.length).toBeGreaterThanOrEqual(3);
    expect(synth.activePlaybackSourceCount).toBe(totalPlaybackSources);

    // Stop all musical playback
    const gainCountBeforeStop = harness.gains.length;
    harness.setCurrentTime(1.25);
    synth.stopAllPlayback();

    // Old playbackBus was ramped down and disconnected; sfxBus stays connected
    expect(initialPlaybackBus?.disconnected).toBe(true);
    expect(initialPlaybackBus?.gain.value).toBe(0);
    expect(sfxBus?.disconnected).toBe(false);
    expect(sfxBus?.connections).toContain(masterGain);

    // Every tracked musical oscillator and buffer source received an immediate stop() call
    for (const osc of playbackOscs) {
      expect(osc.stopCalls.length).toBe(2);
      expect(osc.stoppedAt).toBe(0);
    }
    for (const src of playbackBuffers) {
      expect(src.stopCalls.length).toBe(2);
      expect(src.stoppedAt).toBe(0);
    }

    // SFX oscillators were NOT stopped again
    for (const sfxOsc of sfxOscs) {
      expect(sfxOsc.stopCalls.length).toBe(1);
    }

    // Tracked set is cleared and fresh playbackBus is connected to masterGain
    expect(synth.activePlaybackSourceCount).toBe(0);
    const freshPlaybackBus = harness.gains[gainCountBeforeStop];
    expect(freshPlaybackBus).toBeDefined();
    expect(freshPlaybackBus).not.toBe(initialPlaybackBus);
    expect(freshPlaybackBus?.disconnected).toBe(false);
    expect(freshPlaybackBus?.connections).toContain(masterGain);
  });

  it('auto-removes ended sources via onended and safely ignores throwing stop() calls', () => {
    const harness = createMockAudioContext(2.0);
    const synth = new OnpuSynth(harness.ctx);
    harness.clearRecordedNodes();

    synth.playWoodblock(2.0, true);
    synth.playLowThudPulse(2.5, false);
    expect(harness.oscillators).toHaveLength(2);
    expect(synth.activePlaybackSourceCount).toBe(2);

    const [firstOsc, secondOsc] = harness.oscillators;
    // Simulate first oscillator finishing naturally
    firstOsc?.onended?.(new Event('ended'));
    expect(synth.activePlaybackSourceCount).toBe(1);

    // Simulate second oscillator throwing on stop() (e.g. InvalidStateError)
    if (secondOsc) {
      secondOsc.throwOnExtraStop = true;
    }

    expect(() => synth.stopAllPlayback()).not.toThrow();
    expect(synth.activePlaybackSourceCount).toBe(0);
    // First osc was already removed by onended so stop() was not called again
    expect(firstOsc?.stopCalls.length).toBe(1);
  });

  it('allows subsequent playback after stopAllPlayback() and preserves setBackingDucking()', () => {
    const harness = createMockAudioContext(1.0);
    const synth = new OnpuSynth(harness.ctx);

    // Enable ducking before stopping playback
    synth.setBackingDucking(true);
    const expectedDuckedGain = 0.45 * 10 ** (-18 / 20);
    const initialBackingBus = harness.gains[3];
    expect(initialBackingBus?.gain.value).toBeCloseTo(expectedDuckedGain, 5);

    synth.playTrumpetNote(62, 1.1, 0.5);
    synth.scheduleBackingBar({ barIndex: 1, startTime: 1.1, bpm: 100, meter: '3/4' });

    const gainCountBeforeStop = harness.gains.length;
    synth.stopAllPlayback();

    // Fresh backingBus (gainCountBeforeStop + 2) inherits the ducked gain
    const freshBackingBus = harness.gains[gainCountBeforeStop + 2];
    expect(freshBackingBus).toBeDefined();
    expect(freshBackingBus).not.toBe(initialBackingBus);
    expect(freshBackingBus?.gain.value).toBeCloseTo(expectedDuckedGain, 5);

    // Runtime setBackingDucking(false) updates the fresh backingBus cleanly
    synth.setBackingDucking(false);
    expect(freshBackingBus?.gain.value).toBeCloseTo(0.45, 5);

    // Subsequent playback schedules cleanly on the fresh playbackBus and can be stopped again
    harness.clearRecordedNodes();
    synth.playTrumpetNote(67, 2.0, 0.4);
    synth.playReferenceClap(2.2);
    expect(harness.oscillators.length).toBeGreaterThan(0);
    expect(harness.bufferSources.length).toBeGreaterThan(0);
    expect(synth.activePlaybackSourceCount).toBe(
      harness.oscillators.length + harness.bufferSources.length,
    );

    const secondBatchOscs = [...harness.oscillators];
    synth.stopAllPlayback();
    expect(synth.activePlaybackSourceCount).toBe(0);
    for (const osc of secondBatchOscs) {
      expect(osc.stopCalls.length).toBe(2);
    }
  });

  it('synthesizes harp and voice notes at Concert C (0 semitones) vs trumpet at Concert Bb (-2) and transposes backing tracks', () => {
    const harness = createMockAudioContext(1.0);
    const synth = new OnpuSynth(harness.ctx);
    harness.clearRecordedNodes();

    // Trumpet written C4 (MIDI 60) -> Concert Bb3 (MIDI 58) at A4=442 Hz
    synth.playInstrumentNote('trumpet', 60, 1.1, 0.4, { a4Hz: 442, transposeSemitones: -2 });
    const trumpetHz = midiToHz(58, 442);
    expect(
      harness.oscillators.some(
        (osc) => Math.abs((osc.frequency.events[0]?.value ?? 0) - trumpetHz) < 0.2,
      ),
    ).toBe(true);

    // Harp written C4 (MIDI 60) -> Concert C4 (MIDI 60) at A4=442 Hz
    harness.clearRecordedNodes();
    synth.playInstrumentNote('harp', 60, 1.2, 0.5, { a4Hz: 442, transposeSemitones: 0 });
    const concertC4Hz = midiToHz(60, 442);
    expect(harness.oscillators.length).toBeGreaterThanOrEqual(2);
    expect(
      harness.oscillators.some(
        (osc) => Math.abs((osc.frequency.events[0]?.value ?? 0) - concertC4Hz) < 0.2,
      ),
    ).toBe(true);

    // Voice written C4 (MIDI 60) -> Concert C4 (MIDI 60) with gentle vibrato LFO
    harness.clearRecordedNodes();
    synth.playInstrumentNote('voice', 60, 1.3, 0.6, { a4Hz: 442, transposeSemitones: 0 });
    expect(harness.oscillators.length).toBeGreaterThanOrEqual(3);
    expect(
      harness.oscillators.some(
        (osc) => Math.abs((osc.frequency.events[0]?.value ?? 0) - concertC4Hz) < 0.2,
      ),
    ).toBe(true);

    // Backing bar shifts Concert Bb (Bb2 = MIDI 46) up +2 semitones to Concert C (C3 = MIDI 48) when transposeSemitones = 0
    harness.clearRecordedNodes();
    synth.scheduleBackingBar({
      barIndex: 0,
      startTime: 2.0,
      bpm: 120,
      meter: '4/4',
      a4Hz: 442,
      transposeSemitones: 0,
    });
    const concertC3Hz = midiToHz(48, 442);
    expect(
      harness.oscillators.some(
        (osc) => Math.abs((osc.frequency.events[0]?.value ?? 0) - concertC3Hz) < 0.2,
      ),
    ).toBe(true);

    // stopAllPlayback cleans up harp/voice/backing sources cleanly
    expect(synth.activePlaybackSourceCount).toBeGreaterThan(0);
    synth.stopAllPlayback();
    expect(synth.activePlaybackSourceCount).toBe(0);
  });

  it('adjusts per-channel audio levels (playback, backing, metronome, sfx) and preserves them across stopAllPlayback()', () => {
    const harness = createMockAudioContext(1.0);
    const synth = new OnpuSynth(harness.ctx);

    synth.setChannelLevels({ playback: 0.5, backing: 0.25, metronome: 0.8, sfx: 0.4 });
    expect(synth.getChannelLevels()).toEqual({
      playback: 0.5,
      backing: 0.25,
      metronome: 0.8,
      sfx: 0.4,
    });

    // Gains indices: 0=master, 1=playbackBus, 2=trumpetBus, 3=backingBus, 4=metronomeBus, 5=sfxBus
    expect(harness.gains[2]?.gain.value).toBeCloseTo(0.72 * 0.5, 4);
    expect(harness.gains[3]?.gain.value).toBeCloseTo(0.45 * 0.25, 4);
    expect(harness.gains[4]?.gain.value).toBeCloseTo(0.75 * 0.8, 4);
    expect(harness.gains[5]?.gain.value).toBeCloseTo(0.65 * 0.4, 4);

    // stopAllPlayback recreates playback buses preserving custom channel multipliers
    const beforeCount = harness.gains.length;
    synth.stopAllPlayback();
    expect(harness.gains[beforeCount + 1]?.gain.value).toBeCloseTo(0.72 * 0.5, 4);
    expect(harness.gains[beforeCount + 2]?.gain.value).toBeCloseTo(0.45 * 0.25, 4);
    expect(harness.gains[beforeCount + 3]?.gain.value).toBeCloseTo(0.75 * 0.8, 4);
  });
});
