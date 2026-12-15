/**
 * Pure TypeScript McLeod Pitch Method (MPM / NSDF) fundamental pitch detector
 * and spectral-flux / pitch-step onset tracker tuned for B♭ trumpet
 * (Concert E3..F5, ~150–780 Hz).
 *
 * Zero DOM / browser globals: safe for SSR, AudioWorklet, and Vitest.
 */

export interface MpmOptions {
  /** Sample rate in Hz (default 48000). */
  sampleRate?: number;
  /** Analysis window length in samples (default 2048). */
  windowSize?: number;
  /** Minimum detectable fundamental frequency in Hz (default 150, below Concert E3). */
  minFreqHz?: number;
  /** Maximum detectable fundamental frequency in Hz (default 780, above Concert F5). */
  maxFreqHz?: number;
  /** Minimum NSDF clarity to accept a pitched frame (default 0.88). */
  clarityThreshold?: number;
  /** Relative peak cutoff (k) for MPM key-maximum selection (default 0.95 for brass weak fundamentals). */
  cutoff?: number;
  /** Minimum RMS level in dBFS to attempt pitch detection (default -50). */
  silenceThresholdDb?: number;
}

export interface MpmResult {
  /** Detected fundamental frequency in Hz, or null if unvoiced/silent/unclear. */
  f0Hz: number | null;
  /** NSDF clarity in [0, 1]. */
  clarity: number;
  /** Frame RMS level in dBFS. */
  rmsDb: number;
}

export type TrumpetOnsetType = 'none' | 'tongued' | 'slurred';

export interface TrumpetFrame {
  /** Timestamp of frame center/end in milliseconds from stream start. */
  timestampMs: number;
  /** Detected fundamental frequency in Hz, or null when unvoiced/silent. */
  f0Hz: number | null;
  /** NSDF clarity score in [0, 1]. */
  clarity: number;
  /** Frame RMS level in dBFS. */
  rmsDb: number;
  /** Normalized onset impulse strength in [0, 1]. */
  onsetImpulse: number;
  /** Classified articulation onset type. */
  onsetType: TrumpetOnsetType;
}

export interface TrumpetAnalyzerOptions extends MpmOptions {
  /** Hop interval in milliseconds between emitted frames (default 10 ms). */
  hopMs?: number;
  /** Minimum dB rise in high-frequency / broadband energy for a tongued onset (default 6 dB). */
  tongueFluxThresholdDb?: number;
  /** Minimum pitch step in semitones for a slurred onset (default 0.75). */
  slurSemitoneThreshold?: number;
  /** Minimum interval in ms between consecutive onset detections (default 55 ms). */
  onsetRefractoryMs?: number;
  /** Rolling median filter length for smoothing vibrato in voiced f0 frames (default 1 = off; 5 for voice). */
  pitchMedianWindow?: number;
}

export interface InstrumentDspProfile {
  readonly instrument: 'trumpet' | 'trombone' | 'harp' | 'voice';
  readonly minFreqHz: number;
  readonly maxFreqHz: number;
  readonly clarityThreshold: number;
  readonly silenceThresholdDb: number;
  readonly tongueFluxThresholdDb: number;
  readonly pitchMedianWindow: number;
}

const INSTRUMENT_DSP_PROFILES: Readonly<
  Record<'trumpet' | 'trombone' | 'harp' | 'voice', InstrumentDspProfile>
> = {
  trumpet: {
    instrument: 'trumpet',
    minFreqHz: 150,
    maxFreqHz: 1050,
    clarityThreshold: 0.84,
    silenceThresholdDb: -48,
    tongueFluxThresholdDb: 6,
    pitchMedianWindow: 1,
  },
  trombone: {
    instrument: 'trombone',
    minFreqHz: 75,
    maxFreqHz: 580,
    clarityThreshold: 0.82,
    silenceThresholdDb: -48,
    tongueFluxThresholdDb: 5.5,
    pitchMedianWindow: 2,
  },
  harp: {
    instrument: 'harp',
    minFreqHz: 220,
    maxFreqHz: 1200,
    clarityThreshold: 0.74,
    silenceThresholdDb: -50,
    tongueFluxThresholdDb: 4.5,
    pitchMedianWindow: 1,
  },
  voice: {
    instrument: 'voice',
    minFreqHz: 170,
    maxFreqHz: 1050,
    clarityThreshold: 0.76,
    silenceThresholdDb: -50,
    tongueFluxThresholdDb: 3.5,
    pitchMedianWindow: 5,
  },
};

export function getInstrumentDspProfile(
  instrument: 'trumpet' | 'trombone' | 'harp' | 'voice' = 'trumpet',
): InstrumentDspProfile {
  return INSTRUMENT_DSP_PROFILES[instrument] ?? INSTRUMENT_DSP_PROFILES.trumpet;
}

const EPSILON = 1e-12;

export function linearToDb(amplitude: number): number {
  return 20 * Math.log10(Math.max(amplitude, 1e-9));
}

export function computeRms(
  samples: Float32Array,
  start = 0,
  length = samples.length - start,
): number {
  if (length <= 0) return 0;
  let sumSq = 0;
  const end = start + length;
  for (let i = start; i < end; i++) {
    const s = samples[i] ?? 0;
    sumSq += s * s;
  }
  return Math.sqrt(sumSq / length);
}

/**
 * Parabolic interpolation around a discrete local maximum at index `tau`.
 * Returns the interpolated peak position and peak value.
 */
function parabolicInterpolate(values: Float64Array, tau: number): { lag: number; value: number } {
  const yMinus = values[tau - 1] ?? 0;
  const yZero = values[tau] ?? 0;
  const yPlus = values[tau + 1] ?? 0;
  const denom = 2 * (yMinus - 2 * yZero + yPlus);
  if (Math.abs(denom) < EPSILON) {
    return { lag: tau, value: yZero };
  }
  const delta = (yMinus - yPlus) / denom;
  const clampedDelta = Math.max(-0.5, Math.min(0.5, delta));
  const value = yZero - 0.25 * (yMinus - yPlus) * clampedDelta;
  return { lag: tau + clampedDelta, value };
}

/**
 * Detect fundamental pitch on a single window of PCM samples using the
 * McLeod Pitch Method (MPM) with Normalized Square Difference Function (NSDF)
 * and parabolic peak interpolation.
 */
export function detectPitchMpm(samples: Float32Array, options: MpmOptions = {}): MpmResult {
  const sampleRate = options.sampleRate ?? 48000;
  const minFreqHz = options.minFreqHz ?? 150;
  const maxFreqHz = options.maxFreqHz ?? 780;
  const clarityThreshold = options.clarityThreshold ?? 0.88;
  const cutoff = options.cutoff ?? 0.95;
  const silenceThresholdDb = options.silenceThresholdDb ?? -50;

  const w = samples.length;
  if (w < 64) {
    return { f0Hz: null, clarity: 0, rmsDb: -180 };
  }

  // Remove DC offset and compute RMS simultaneously.
  let mean = 0;
  for (let i = 0; i < w; i++) {
    mean += samples[i] ?? 0;
  }
  mean /= w;

  const centered = new Float64Array(w);
  let energyTotal = 0;
  for (let i = 0; i < w; i++) {
    const v = (samples[i] ?? 0) - mean;
    centered[i] = v;
    energyTotal += v * v;
  }

  const rms = Math.sqrt(energyTotal / w);
  const rmsDb = linearToDb(rms);
  if (rmsDb < silenceThresholdDb || energyTotal < EPSILON) {
    return { f0Hz: null, clarity: 0, rmsDb };
  }

  const minTau = Math.max(2, Math.floor(sampleRate / maxFreqHz));
  const maxTau = Math.min(w - 2, Math.ceil(sampleRate / minFreqHz) + 2);
  if (maxTau <= minTau + 2) {
    return { f0Hz: null, clarity: 0, rmsDb };
  }

  // Compute NSDF n'(tau) = 2 * r(tau) / m(tau) for tau in [0..maxTau].
  // m(tau) is maintained incrementally in O(1) per lag.
  const nsdf = new Float64Array(maxTau + 1);
  let mTau = 2 * energyTotal;
  nsdf[0] = 1;

  for (let tau = 1; tau <= maxTau; tau++) {
    const left = centered[tau - 1] ?? 0;
    const right = centered[w - tau] ?? 0;
    mTau -= left * left + right * right;

    if (mTau <= EPSILON) {
      nsdf[tau] = 0;
      continue;
    }

    let rTau = 0;
    const limit = w - tau;
    for (let j = 0; j < limit; j++) {
      rTau += (centered[j] ?? 0) * (centered[j + tau] ?? 0);
    }
    nsdf[tau] = (2 * rTau) / mTau;
  }

  // MPM key-maximum picking:
  // 1. Skip past the initial positive lobe until the first non-positive crossing.
  let tau = 1;
  while (tau < maxTau && (nsdf[tau] ?? 0) > 0) {
    tau++;
  }

  // 2. Collect the maximum within each subsequent positive lobe.
  const keyMaxima: Array<{ tau: number; value: number }> = [];
  let maxKeyValue = 0;

  while (tau < maxTau) {
    // Advance while <= 0
    while (tau < maxTau && (nsdf[tau] ?? 0) <= 0) {
      tau++;
    }
    if (tau >= maxTau) break;

    let bestTau = tau;
    let bestVal = nsdf[tau] ?? 0;
    while (tau < maxTau && (nsdf[tau] ?? 0) > 0) {
      const val = nsdf[tau] ?? 0;
      if (val > bestVal) {
        bestVal = val;
        bestTau = tau;
      }
      tau++;
    }

    if (bestTau >= minTau && bestTau <= maxTau - 1 && bestVal > 0) {
      keyMaxima.push({ tau: bestTau, value: bestVal });
      if (bestVal > maxKeyValue) {
        maxKeyValue = bestVal;
      }
    }
  }

  if (keyMaxima.length === 0 || maxKeyValue < clarityThreshold) {
    return { f0Hz: null, clarity: Math.max(0, Math.min(1, maxKeyValue)), rmsDb };
  }

  // 3. Select the FIRST key maximum whose height >= cutoff * maxKeyValue.
  // With cutoff = 0.95, half-period sub-peaks caused by weak brass fundamentals
  // fall below threshold while the true fundamental T0 still beats 2*T0.
  const threshold = cutoff * maxKeyValue;
  let chosen = keyMaxima[0];
  for (const peak of keyMaxima) {
    if (peak.value >= threshold) {
      chosen = peak;
      break;
    }
  }

  if (!chosen) {
    return { f0Hz: null, clarity: 0, rmsDb };
  }

  const interp = parabolicInterpolate(nsdf, chosen.tau);
  const clarity = Math.max(0, Math.min(1, interp.value));
  if (clarity < clarityThreshold || interp.lag <= 0) {
    return { f0Hz: null, clarity, rmsDb };
  }

  const f0Hz = sampleRate / interp.lag;
  if (f0Hz < minFreqHz || f0Hz > maxFreqHz) {
    return { f0Hz: null, clarity, rmsDb };
  }

  return { f0Hz, clarity, rmsDb };
}

/**
 * Stateful streaming trumpet pitch + onset analyzer.
 * Accepts arbitrary PCM chunks (e.g. 128-sample AudioWorklet blocks)
 * and emits structured frames every `hopMs` (default 10 ms).
 */
export class TrumpetAnalyzer {
  private readonly sampleRate: number;
  private readonly windowSize: number;
  private readonly hopSamples: number;
  private readonly mpmOptions: MpmOptions;
  private readonly tongueFluxThresholdDb: number;
  private readonly slurSemitoneThreshold: number;
  private readonly onsetRefractoryMs: number;
  private readonly pitchMedianWindow: number;
  private readonly recentVoicedF0s: number[] = [];

  private readonly ringBuffer: Float32Array;
  private readonly analysisWindow: Float32Array;
  private ringWriteIndex = 0;
  private totalSamplesReceived = 0;
  private samplesSinceLastHop = 0;

  // High-pass filter state (~1.8 kHz 1st-order) for tongue-attack spectral flux
  private hpAlpha: number;
  private hpPrevX = 0;
  private hpPrevY = 0;
  private hopHfEnergySq = 0;
  private hopBroadbandSq = 0;
  private hopCount = 0;

  private prevHfDb = -100;
  private prevRmsDb = -100;
  private prevVoicedF0Hz: number | null = null;
  private lastOnsetMs = -Infinity;

  constructor(options: TrumpetAnalyzerOptions = {}) {
    this.sampleRate = options.sampleRate ?? 48000;
    this.windowSize = options.windowSize ?? 2048;
    const hopMs = options.hopMs ?? 10;
    this.hopSamples = Math.max(1, Math.round((this.sampleRate * hopMs) / 1000));
    this.tongueFluxThresholdDb = options.tongueFluxThresholdDb ?? 6;
    this.slurSemitoneThreshold = options.slurSemitoneThreshold ?? 0.75;
    this.onsetRefractoryMs = options.onsetRefractoryMs ?? 55;
    this.pitchMedianWindow = Math.max(1, Math.round(options.pitchMedianWindow ?? 1));

    this.mpmOptions = {
      sampleRate: this.sampleRate,
      windowSize: this.windowSize,
      minFreqHz: options.minFreqHz ?? 150,
      maxFreqHz: options.maxFreqHz ?? 780,
      clarityThreshold: options.clarityThreshold ?? 0.88,
      cutoff: options.cutoff ?? 0.95,
      silenceThresholdDb: options.silenceThresholdDb ?? -50,
    };

    this.ringBuffer = new Float32Array(this.windowSize);
    this.analysisWindow = new Float32Array(this.windowSize);

    // 1st-order high-pass RC filter at 1800 Hz for breath/tongue transient flux
    const fc = 1800;
    const rc = 1 / (2 * Math.PI * fc);
    const dt = 1 / this.sampleRate;
    this.hpAlpha = rc / (rc + dt);
  }

  reset(): void {
    this.ringBuffer.fill(0);
    this.analysisWindow.fill(0);
    this.ringWriteIndex = 0;
    this.totalSamplesReceived = 0;
    this.samplesSinceLastHop = 0;
    this.hpPrevX = 0;
    this.hpPrevY = 0;
    this.hopHfEnergySq = 0;
    this.hopBroadbandSq = 0;
    this.hopCount = 0;
    this.prevHfDb = -100;
    this.prevRmsDb = -100;
    this.prevVoicedF0Hz = null;
    this.lastOnsetMs = -Infinity;
    this.recentVoicedF0s.length = 0;
  }

  /**
   * Push a PCM block and return any newly emitted 10ms frames.
   */
  processBlock(samples: Float32Array): TrumpetFrame[] {
    const frames: TrumpetFrame[] = [];

    for (let i = 0; i < samples.length; i++) {
      const x = samples[i] ?? 0;
      this.ringBuffer[this.ringWriteIndex] = x;
      this.ringWriteIndex = (this.ringWriteIndex + 1) % this.windowSize;
      this.totalSamplesReceived++;
      this.samplesSinceLastHop++;

      // Update high-pass energy for tongue-attack flux
      const y = this.hpAlpha * (this.hpPrevY + x - this.hpPrevX);
      this.hpPrevX = x;
      this.hpPrevY = y;
      this.hopHfEnergySq += y * y;
      this.hopBroadbandSq += x * x;
      this.hopCount++;

      if (this.samplesSinceLastHop >= this.hopSamples) {
        this.samplesSinceLastHop = 0;
        if (this.totalSamplesReceived >= this.windowSize) {
          frames.push(this.analyzeCurrentWindow());
        }
        this.hopHfEnergySq = 0;
        this.hopBroadbandSq = 0;
        this.hopCount = 0;
      }
    }

    return frames;
  }

  private analyzeCurrentWindow(): TrumpetFrame {
    // Linearize ring buffer oldest -> newest
    const tailLen = this.windowSize - this.ringWriteIndex;
    this.analysisWindow.set(this.ringBuffer.subarray(this.ringWriteIndex), 0);
    if (this.ringWriteIndex > 0) {
      this.analysisWindow.set(this.ringBuffer.subarray(0, this.ringWriteIndex), tailLen);
    }

    const timestampMs = (this.totalSamplesReceived / this.sampleRate) * 1000;
    const mpm = detectPitchMpm(this.analysisWindow, this.mpmOptions);

    const hopCountSafe = Math.max(1, this.hopCount);
    const hfRms = Math.sqrt(this.hopHfEnergySq / hopCountSafe);
    const hopRms = Math.sqrt(this.hopBroadbandSq / hopCountSafe);
    const hfDb = linearToDb(hfRms);
    const hopRmsDb = linearToDb(hopRms);

    const hfDeltaDb = hfDb - this.prevHfDb;
    const rmsDeltaDb = hopRmsDb - this.prevRmsDb;
    const canFireOnset = timestampMs - this.lastOnsetMs >= this.onsetRefractoryMs;

    let onsetType: TrumpetOnsetType = 'none';
    let onsetImpulse = 0;

    if (canFireOnset && hopRmsDb > (this.mpmOptions.silenceThresholdDb ?? -50) + 4) {
      if (hfDeltaDb >= this.tongueFluxThresholdDb || rmsDeltaDb >= this.tongueFluxThresholdDb + 2) {
        onsetType = 'tongued';
        onsetImpulse = Math.min(1, Math.max(hfDeltaDb, rmsDeltaDb) / 24);
        this.lastOnsetMs = timestampMs;
      } else if (mpm.f0Hz !== null && this.prevVoicedF0Hz !== null) {
        const semitoneDelta = Math.abs(12 * Math.log2(mpm.f0Hz / this.prevVoicedF0Hz));
        if (semitoneDelta >= this.slurSemitoneThreshold) {
          onsetType = 'slurred';
          onsetImpulse = Math.min(1, semitoneDelta / 12);
          this.lastOnsetMs = timestampMs;
        }
      }
    }

    this.prevHfDb = hfDb;
    this.prevRmsDb = hopRmsDb;

    let smoothedF0Hz = mpm.f0Hz;
    if (mpm.f0Hz !== null) {
      if (this.pitchMedianWindow > 1) {
        this.recentVoicedF0s.push(mpm.f0Hz);
        if (this.recentVoicedF0s.length > this.pitchMedianWindow) {
          this.recentVoicedF0s.shift();
        }
        const sorted = [...this.recentVoicedF0s].sort((a, b) => a - b);
        smoothedF0Hz = sorted[Math.floor(sorted.length / 2)] ?? mpm.f0Hz;
      }
      this.prevVoicedF0Hz = smoothedF0Hz;
    } else if (hopRmsDb < (this.mpmOptions.silenceThresholdDb ?? -50)) {
      this.prevVoicedF0Hz = null;
      this.recentVoicedF0s.length = 0;
    }

    return {
      timestampMs,
      f0Hz: smoothedF0Hz,
      clarity: mpm.clarity,
      rmsDb: mpm.rmsDb,
      onsetImpulse,
      onsetType,
    };
  }
}
