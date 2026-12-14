/**
 * Pure TypeScript broadband percussive hand-clap & tap transient detector.
 *
 * Pipeline:
 * 1. 4th-order Butterworth high-pass (1 kHz) + 2nd-order low-pass (8 kHz)
 *    to isolate percussive clap energy and reject speech/hum & 220 Hz speaker thud.
 * 2. 128-sample frame (~2.67 ms @ 48 kHz) log-RMS envelope & positive derivative.
 * 3. 256-point Hann-windowed FFT spectral flatness (> 0.55) across 1–8 kHz.
 * 4. 70 ms room-echo refractory window to reject slapback reflections.
 * 5. Calibrated relative dynamic velocity estimation ('p' | 'mf' | 'f' | 'accent').
 *
 * Zero DOM / browser globals: runs identically in AudioWorklet and Vitest.
 */

export type ClapDynamicLevel = 'p' | 'mf' | 'f' | 'accent';

export interface ClapOnsetEvent {
  /** Detected onset timestamp in milliseconds from stream start. */
  onsetMs: number;
  /** Peak 1–8 kHz band RMS level in dBFS. */
  velocityDb: number;
  /** Velocity relative to the calibrated normal clap level in dB. */
  relativeVelocityDb: number;
  /** Classified musical dynamic level. */
  dynamicLevel: ClapDynamicLevel;
  /** Spectral flatness (Wiener entropy) across 1–8 kHz in [0, 1]. */
  spectralFlatness: number;
  /** Positive log-RMS derivative (dB jump) at onset. */
  onsetFluxDb: number;
}

export interface ClapDetectorOptions {
  /** Sample rate in Hz (default 48000). */
  sampleRate?: number;
  /** Lower band-pass cutoff in Hz (default 1000). */
  bandLowHz?: number;
  /** Upper band-pass cutoff in Hz (default 8000). */
  bandHighHz?: number;
  /** Minimum spectral flatness in [0, 1] to accept as percussive noise (default 0.55). */
  spectralFlatnessThreshold?: number;
  /** Refractory window in milliseconds after an onset to reject room echoes (default 70). */
  refractoryMs?: number;
  /** Minimum positive log-RMS frame jump in dB to trigger transient detection (default 6). */
  minOnsetFluxDb?: number;
  /** Minimum absolute 1–8 kHz band RMS level in dBFS (default -42). */
  minLevelDb?: number;
  /** Minimum SNR above adaptive background floor in dB (default 10). */
  minSnrDb?: number;
  /** Calibrated normal ('mf') clap peak level in dBFS (default -18). */
  referenceClapDb?: number;
}

interface BiquadState {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
  z1: number;
  z2: number;
}

function createHighPassBiquad(sampleRate: number, cutoffHz: number, q: number): BiquadState {
  const w0 = (2 * Math.PI * cutoffHz) / sampleRate;
  const cosW0 = Math.cos(w0);
  const sinW0 = Math.sin(w0);
  const alpha = sinW0 / (2 * q);
  const a0 = 1 + alpha;
  return {
    b0: (1 + cosW0) / 2 / a0,
    b1: -(1 + cosW0) / a0,
    b2: (1 + cosW0) / 2 / a0,
    a1: (-2 * cosW0) / a0,
    a2: (1 - alpha) / a0,
    z1: 0,
    z2: 0,
  };
}

function createLowPassBiquad(sampleRate: number, cutoffHz: number, q: number): BiquadState {
  const clampedCutoff = Math.min(cutoffHz, sampleRate * 0.45);
  const w0 = (2 * Math.PI * clampedCutoff) / sampleRate;
  const cosW0 = Math.cos(w0);
  const sinW0 = Math.sin(w0);
  const alpha = sinW0 / (2 * q);
  const a0 = 1 + alpha;
  return {
    b0: (1 - cosW0) / 2 / a0,
    b1: (1 - cosW0) / a0,
    b2: (1 - cosW0) / 2 / a0,
    a1: (-2 * cosW0) / a0,
    a2: (1 - alpha) / a0,
    z1: 0,
    z2: 0,
  };
}

function stepBiquad(state: BiquadState, x: number): number {
  const y = state.b0 * x + state.z1;
  state.z1 = state.b1 * x - state.a1 * y + state.z2;
  state.z2 = state.b2 * x - state.a2 * y;
  return y;
}

function resetBiquad(state: BiquadState): void {
  state.z1 = 0;
  state.z2 = 0;
}

/**
 * In-place radix-2 Cooley-Tukey FFT on power-of-2 arrays `re` and `im`.
 */
function fftRadix2(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  // Bit-reversal permutation
  let j = 0;
  for (let i = 1; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tmpRe = re[i] ?? 0;
      re[i] = re[j] ?? 0;
      re[j] = tmpRe;
      const tmpIm = im[i] ?? 0;
      im[i] = im[j] ?? 0;
      im[j] = tmpIm;
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const halfLen = len >> 1;
    const angle = (-2 * Math.PI) / len;
    const wStepRe = Math.cos(angle);
    const wStepIm = Math.sin(angle);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      for (let k = 0; k < halfLen; k++) {
        const uIdx = i + k;
        const vIdx = uIdx + halfLen;
        const uRe = re[uIdx] ?? 0;
        const uIm = im[uIdx] ?? 0;
        const vRe = re[vIdx] ?? 0;
        const vIm = im[vIdx] ?? 0;
        const tRe = vRe * wRe - vIm * wIm;
        const tIm = vRe * wIm + vIm * wRe;
        re[uIdx] = uRe + tRe;
        im[uIdx] = uIm + tIm;
        re[vIdx] = uRe - tRe;
        im[vIdx] = uIm - tIm;
        const nextWRe = wRe * wStepRe - wIm * wStepIm;
        wIm = wRe * wStepIm + wIm * wStepRe;
        wRe = nextWRe;
      }
    }
  }
}

/**
 * Compute spectral flatness (Wiener entropy) over [lowHz, highHz] for a 256-sample frame.
 */
export function computeSpectralFlatness(
  samples: Float32Array,
  sampleRate: number,
  lowHz = 1000,
  highHz = 8000,
): number {
  const n = 256;
  const re = new Float64Array(n);
  const im = new Float64Array(n);

  const copyLen = Math.min(n, samples.length);
  for (let i = 0; i < copyLen; i++) {
    // Hann window to minimize spectral leakage
    const win = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
    re[i] = (samples[i] ?? 0) * win;
  }

  fftRadix2(re, im);

  const nyquist = sampleRate / 2;
  const clampedHigh = Math.min(highHz, nyquist - 1);
  const minBin = Math.max(1, Math.ceil((lowHz * n) / sampleRate));
  const maxBin = Math.min(n / 2 - 1, Math.floor((clampedHigh * n) / sampleRate));
  const binCount = maxBin - minBin + 1;
  if (binCount <= 0) return 0;

  let logSum = 0;
  let arithSum = 0;
  const floorPower = 1e-18;

  for (let k = minBin; k <= maxBin; k++) {
    const r = re[k] ?? 0;
    const imVal = im[k] ?? 0;
    const power = r * r + imVal * imVal + floorPower;
    logSum += Math.log(power);
    arithSum += power;
  }

  const arithMean = arithSum / binCount;
  if (arithMean <= floorPower * 2) return 0;

  const geomMean = Math.exp(logSum / binCount);
  return Math.max(0, Math.min(1, geomMean / arithMean));
}

export function classifyClapDynamic(relativeVelocityDb: number): ClapDynamicLevel {
  if (relativeVelocityDb < -6) return 'p';
  if (relativeVelocityDb < 3.5) return 'mf';
  if (relativeVelocityDb < 8) return 'f';
  return 'accent';
}

const FRAME_HOP = 128;
const FFT_SIZE = 256;

interface PendingClap {
  onsetMs: number;
  peakVelocityDb: number;
  spectralFlatness: number;
  onsetFluxDb: number;
  framesRemaining: number;
}

/**
 * Stateful streaming percussive hand-clap detector.
 */
export class ClapOnsetDetector {
  private readonly sampleRate: number;
  private readonly bandLowHz: number;
  private readonly bandHighHz: number;
  private readonly spectralFlatnessThreshold: number;
  private readonly refractoryMs: number;
  private readonly minOnsetFluxDb: number;
  private readonly minLevelDb: number;
  private readonly minSnrDb: number;
  private referenceClapDb: number;

  // 4th-order Butterworth HPF (2 cascaded biquads) + 2nd-order Butterworth LPF
  private readonly hp1: BiquadState;
  private readonly hp2: BiquadState;
  private readonly lp1: BiquadState;

  private readonly filteredWindow = new Float32Array(FFT_SIZE);
  private hopBuffer = new Float32Array(FRAME_HOP);
  private hopWriteIndex = 0;
  private totalSamples = 0;

  private prevBandDb = -90;
  private noiseFloorDb = -75;
  private lastClapMs = -Infinity;
  private pendingClap: PendingClap | null = null;
  private latestRmsDb = -90;

  constructor(options: ClapDetectorOptions = {}) {
    this.sampleRate = options.sampleRate ?? 48000;
    this.bandLowHz = options.bandLowHz ?? 1000;
    this.bandHighHz = options.bandHighHz ?? 8000;
    this.spectralFlatnessThreshold = options.spectralFlatnessThreshold ?? 0.55;
    this.refractoryMs = options.refractoryMs ?? 70;
    this.minOnsetFluxDb = options.minOnsetFluxDb ?? 6;
    this.minLevelDb = options.minLevelDb ?? -42;
    this.minSnrDb = options.minSnrDb ?? 10;
    this.referenceClapDb = options.referenceClapDb ?? -18;

    this.hp1 = createHighPassBiquad(this.sampleRate, this.bandLowHz, 0.5411961);
    this.hp2 = createHighPassBiquad(this.sampleRate, this.bandLowHz, 1.306563);
    this.lp1 = createLowPassBiquad(this.sampleRate, this.bandHighHz, Math.SQRT1_2);
  }

  setReferenceClapDb(db: number): void {
    this.referenceClapDb = db;
  }

  getReferenceClapDb(): number {
    return this.referenceClapDb;
  }

  getLatestRmsDb(): number {
    return this.latestRmsDb;
  }

  reset(): void {
    resetBiquad(this.hp1);
    resetBiquad(this.hp2);
    resetBiquad(this.lp1);
    this.filteredWindow.fill(0);
    this.hopBuffer.fill(0);
    this.hopWriteIndex = 0;
    this.totalSamples = 0;
    this.prevBandDb = -90;
    this.noiseFloorDb = -75;
    this.lastClapMs = -Infinity;
    this.pendingClap = null;
    this.latestRmsDb = -90;
  }

  /**
   * Process a block of PCM samples and return any newly detected clap events.
   */
  processBlock(samples: Float32Array): ClapOnsetEvent[] {
    const events: ClapOnsetEvent[] = [];

    for (let i = 0; i < samples.length; i++) {
      const raw = samples[i] ?? 0;
      const bp = stepBiquad(this.lp1, stepBiquad(this.hp2, stepBiquad(this.hp1, raw)));
      this.hopBuffer[this.hopWriteIndex] = bp;
      this.hopWriteIndex++;
      this.totalSamples++;

      if (this.hopWriteIndex >= FRAME_HOP) {
        this.hopWriteIndex = 0;
        const event = this.processHop();
        if (event !== null) {
          events.push(event);
        }
      }
    }

    return events;
  }

  /**
   * Flush any pending peak-hold clap at the end of an offline buffer.
   */
  flush(): ClapOnsetEvent[] {
    if (!this.pendingClap) return [];
    const pending = this.pendingClap;
    this.pendingClap = null;
    if (pending.spectralFlatness < this.spectralFlatnessThreshold) {
      return [];
    }
    return [this.finalizePendingClap(pending)];
  }

  private processHop(): ClapOnsetEvent | null {
    // Shift sliding 256-sample filtered window by 128 samples
    this.filteredWindow.copyWithin(0, FRAME_HOP);
    this.filteredWindow.set(this.hopBuffer, FFT_SIZE - FRAME_HOP);

    // Compute band-pass RMS over the newest 128-sample hop
    let sumSq = 0;
    for (let i = 0; i < FRAME_HOP; i++) {
      const v = this.hopBuffer[i] ?? 0;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / FRAME_HOP);
    const bandDb = 20 * Math.log10(Math.max(rms, 1e-9));
    this.latestRmsDb = bandDb;

    const frameStartMs = ((this.totalSamples - FRAME_HOP) / this.sampleRate) * 1000;
    const fluxDb = bandDb - this.prevBandDb;

    let emitted: ClapOnsetEvent | null = null;

    // Handle 2-frame (~5.3 ms) peak-hold confirmation for velocity & centered-window flatness
    if (this.pendingClap !== null) {
      if (bandDb > this.pendingClap.peakVelocityDb) {
        this.pendingClap.peakVelocityDb = bandDb;
      }
      const flatness = computeSpectralFlatness(
        this.filteredWindow,
        this.sampleRate,
        this.bandLowHz,
        this.bandHighHz,
      );
      if (flatness > this.pendingClap.spectralFlatness) {
        this.pendingClap.spectralFlatness = flatness;
      }
      this.pendingClap.framesRemaining--;
      if (this.pendingClap.framesRemaining <= 0) {
        if (this.pendingClap.spectralFlatness >= this.spectralFlatnessThreshold) {
          this.lastClapMs = this.pendingClap.onsetMs;
          emitted = this.finalizePendingClap(this.pendingClap);
        }
        this.pendingClap = null;
      }
    } else {
      const outsideRefractory = frameStartMs - this.lastClapMs >= this.refractoryMs;
      const aboveLevel = bandDb >= this.minLevelDb;
      const aboveFloor = bandDb - this.noiseFloorDb >= this.minSnrDb;
      const sharpAttack = fluxDb >= this.minOnsetFluxDb;

      if (outsideRefractory && aboveLevel && aboveFloor && sharpAttack) {
        const flatness = computeSpectralFlatness(
          this.filteredWindow,
          this.sampleRate,
          this.bandLowHz,
          this.bandHighHz,
        );
        this.pendingClap = {
          onsetMs: frameStartMs,
          peakVelocityDb: bandDb,
          spectralFlatness: flatness,
          onsetFluxDb: fluxDb,
          framesRemaining: 2,
        };
      }
    }

    // Update adaptive background noise floor slowly (faster downwards, very slow upwards)
    if (bandDb < this.noiseFloorDb) {
      this.noiseFloorDb = 0.85 * this.noiseFloorDb + 0.15 * bandDb;
    } else if (fluxDb < this.minOnsetFluxDb) {
      this.noiseFloorDb =
        0.992 * this.noiseFloorDb + 0.008 * Math.min(bandDb, this.noiseFloorDb + 6);
    }

    this.prevBandDb = bandDb;
    return emitted;
  }

  private finalizePendingClap(pending: PendingClap): ClapOnsetEvent {
    const relativeVelocityDb = pending.peakVelocityDb - this.referenceClapDb;
    return {
      onsetMs: pending.onsetMs,
      velocityDb: pending.peakVelocityDb,
      relativeVelocityDb,
      dynamicLevel: classifyClapDynamic(relativeVelocityDb),
      spectralFlatness: pending.spectralFlatness,
      onsetFluxDb: pending.onsetFluxDb,
    };
  }
}
