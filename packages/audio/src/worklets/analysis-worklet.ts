/**
 * Dual-mode AudioWorkletProcessor ('clap-read' | 'trumpet-mic') and SSR-safe
 * inline-Blob loader helper.
 *
 * Never touches window, AudioContext, or AudioWorkletProcessor at module
 * evaluation time unless running inside an actual AudioWorkletGlobalScope.
 */

import {
  type ClapDetectorOptions,
  ClapOnsetDetector,
  type ClapOnsetEvent,
} from '../clap-detector.js';
import { TrumpetAnalyzer, type TrumpetAnalyzerOptions, type TrumpetFrame } from '../mpm.js';

export const ANALYSIS_PROCESSOR_NAME = 'onpu-analysis-processor';

export type AnalysisMode = 'clap-read' | 'trumpet-mic';

export type AnalysisWorkletCommand =
  | {
      type: 'configure';
      mode?: AnalysisMode;
      referenceClapDb?: number;
      clarityThreshold?: number;
      minFreqHz?: number;
      maxFreqHz?: number;
      refractoryMs?: number;
    }
  | {
      type: 'reset';
    };

export type AnalysisWorkletMessage =
  | {
      type: 'clap';
      event: ClapOnsetEvent;
    }
  | {
      type: 'pitch-frame';
      frame: TrumpetFrame;
    }
  | {
      type: 'level';
      rmsDb: number;
      timestampMs: number;
    };

export interface AnalysisEngineOptions {
  mode?: AnalysisMode;
  sampleRate?: number;
  clapOptions?: ClapDetectorOptions;
  trumpetOptions?: TrumpetAnalyzerOptions;
  /** Interval in ms between level meter updates in clap-read mode (default 40 ms). */
  levelIntervalMs?: number;
}

/**
 * Pure-TS dual-mode DSP engine used inside both OnpuAnalysisProcessor
 * and deterministic Vitest benchmarks.
 */
export class OnpuAnalysisEngine {
  private mode: AnalysisMode;
  private readonly sampleRate: number;
  private clapDetector: ClapOnsetDetector;
  private trumpetAnalyzer: TrumpetAnalyzer;
  private readonly levelIntervalSamples: number;
  private samplesSinceLevel = 0;
  private totalSamples = 0;

  constructor(options: AnalysisEngineOptions = {}) {
    this.mode = options.mode ?? 'clap-read';
    this.sampleRate = options.sampleRate ?? 48000;
    this.clapDetector = new ClapOnsetDetector({
      sampleRate: this.sampleRate,
      ...options.clapOptions,
    });
    this.trumpetAnalyzer = new TrumpetAnalyzer({
      sampleRate: this.sampleRate,
      ...options.trumpetOptions,
    });
    const levelIntervalMs = options.levelIntervalMs ?? 40;
    this.levelIntervalSamples = Math.max(
      128,
      Math.round((this.sampleRate * levelIntervalMs) / 1000),
    );
  }

  getMode(): AnalysisMode {
    return this.mode;
  }

  applyCommand(command: AnalysisWorkletCommand): void {
    if (command.type === 'reset') {
      this.reset();
      return;
    }

    if (command.mode && command.mode !== this.mode) {
      this.mode = command.mode;
      this.reset();
    }

    if (typeof command.referenceClapDb === 'number') {
      this.clapDetector.setReferenceClapDb(command.referenceClapDb);
    }

    if (
      typeof command.refractoryMs === 'number' ||
      typeof command.clarityThreshold === 'number' ||
      typeof command.minFreqHz === 'number' ||
      typeof command.maxFreqHz === 'number'
    ) {
      this.clapDetector = new ClapOnsetDetector({
        sampleRate: this.sampleRate,
        referenceClapDb: command.referenceClapDb ?? this.clapDetector.getReferenceClapDb(),
        refractoryMs: command.refractoryMs,
      });
      this.trumpetAnalyzer = new TrumpetAnalyzer({
        sampleRate: this.sampleRate,
        clarityThreshold: command.clarityThreshold,
        minFreqHz: command.minFreqHz,
        maxFreqHz: command.maxFreqHz,
      });
    }
  }

  reset(): void {
    this.clapDetector.reset();
    this.trumpetAnalyzer.reset();
    this.samplesSinceLevel = 0;
    this.totalSamples = 0;
  }

  processBlock(monoSamples: Float32Array): AnalysisWorkletMessage[] {
    const messages: AnalysisWorkletMessage[] = [];
    this.totalSamples += monoSamples.length;

    if (this.mode === 'clap-read') {
      const events = this.clapDetector.processBlock(monoSamples);
      for (const event of events) {
        messages.push({ type: 'clap', event });
      }
      this.samplesSinceLevel += monoSamples.length;
      if (this.samplesSinceLevel >= this.levelIntervalSamples) {
        this.samplesSinceLevel = 0;
        messages.push({
          type: 'level',
          rmsDb: this.clapDetector.getLatestRmsDb(),
          timestampMs: (this.totalSamples / this.sampleRate) * 1000,
        });
      }
    } else {
      const frames = this.trumpetAnalyzer.processBlock(monoSamples);
      for (const frame of frames) {
        messages.push({ type: 'pitch-frame', frame });
      }
    }

    return messages;
  }

  flush(): AnalysisWorkletMessage[] {
    if (this.mode === 'clap-read') {
      return this.clapDetector.flush().map((event) => ({ type: 'clap', event }));
    }
    return [];
  }
}

// Ambient declarations for AudioWorkletGlobalScope without polluting SSR types.
interface WorkletProcessorBase {
  readonly port: MessagePort;
  process(
    inputs: Float32Array[][],
    outputs: Float32Array[][],
    parameters: Record<string, Float32Array>,
  ): boolean;
}

interface WorkletProcessorCtor {
  new (options?: { processorOptions?: AnalysisEngineOptions }): WorkletProcessorBase;
}

interface WorkletGlobalScope {
  AudioWorkletProcessor?: WorkletProcessorCtor;
  registerProcessor?: (name: string, ctor: WorkletProcessorCtor) => void;
  sampleRate?: number;
}

const workletScope = globalThis as unknown as WorkletGlobalScope;

if (
  typeof workletScope.AudioWorkletProcessor === 'function' &&
  typeof workletScope.registerProcessor === 'function'
) {
  const BaseProcessor = workletScope.AudioWorkletProcessor;

  class OnpuAnalysisProcessor extends BaseProcessor {
    private readonly engine: OnpuAnalysisEngine;

    constructor(options?: { processorOptions?: AnalysisEngineOptions }) {
      super(options);
      const sr = workletScope.sampleRate ?? options?.processorOptions?.sampleRate ?? 48000;
      this.engine = new OnpuAnalysisEngine({
        ...options?.processorOptions,
        sampleRate: sr,
      });

      this.port.onmessage = (event: MessageEvent<AnalysisWorkletCommand>) => {
        if (event.data && typeof event.data === 'object' && 'type' in event.data) {
          this.engine.applyCommand(event.data);
        }
      };
    }

    override process(inputs: Float32Array[][]): boolean {
      const input = inputs[0];
      const channel0 = input?.[0];
      if (!channel0 || channel0.length === 0) {
        return true;
      }

      const messages = this.engine.processBlock(channel0);
      for (const msg of messages) {
        this.port.postMessage(msg);
      }
      return true;
    }
  }

  workletScope.registerProcessor(ANALYSIS_PROCESSOR_NAME, OnpuAnalysisProcessor);
}

/**
 * Self-contained ES module source for loading `onpu-analysis-processor` via a
 * Blob URL so `audioContext.audioWorklet.addModule(...)` works without external
 * asset-copying steps across Vite dev, production builds, and browsers.
 */
export function getAnalysisWorkletSource(): string {
  return `
const EPSILON = 1e-12;
const FRAME_HOP = 128;
const FFT_SIZE = 256;

function linearToDb(amplitude) {
  return 20 * Math.log10(Math.max(amplitude, 1e-9));
}

function parabolicInterpolate(values, tau) {
  const yMinus = values[tau - 1] ?? 0;
  const yZero = values[tau] ?? 0;
  const yPlus = values[tau + 1] ?? 0;
  const denom = 2 * (yMinus - 2 * yZero + yPlus);
  if (Math.abs(denom) < EPSILON) return { lag: tau, value: yZero };
  const delta = Math.max(-0.5, Math.min(0.5, (yMinus - yPlus) / denom));
  return { lag: tau + delta, value: yZero - 0.25 * (yMinus - yPlus) * delta };
}

function detectPitchMpm(samples, opts) {
  const sampleRate = opts.sampleRate ?? 48000;
  const minFreqHz = opts.minFreqHz ?? 150;
  const maxFreqHz = opts.maxFreqHz ?? 780;
  const clarityThreshold = opts.clarityThreshold ?? 0.88;
  const cutoff = opts.cutoff ?? 0.95;
  const silenceThresholdDb = opts.silenceThresholdDb ?? -50;

  const w = samples.length;
  let mean = 0;
  for (let i = 0; i < w; i++) mean += samples[i];
  mean /= w;

  const centered = new Float64Array(w);
  let energyTotal = 0;
  for (let i = 0; i < w; i++) {
    const v = samples[i] - mean;
    centered[i] = v;
    energyTotal += v * v;
  }

  const rmsDb = linearToDb(Math.sqrt(energyTotal / w));
  if (rmsDb < silenceThresholdDb || energyTotal < EPSILON) {
    return { f0Hz: null, clarity: 0, rmsDb };
  }

  const minTau = Math.max(2, Math.floor(sampleRate / maxFreqHz));
  const maxTau = Math.min(w - 2, Math.ceil(sampleRate / minFreqHz) + 2);
  const nsdf = new Float64Array(maxTau + 1);
  let mTau = 2 * energyTotal;
  nsdf[0] = 1;

  for (let tau = 1; tau <= maxTau; tau++) {
    const left = centered[tau - 1];
    const right = centered[w - tau];
    mTau -= left * left + right * right;
    if (mTau <= EPSILON) { nsdf[tau] = 0; continue; }
    let rTau = 0;
    const limit = w - tau;
    for (let j = 0; j < limit; j++) rTau += centered[j] * centered[j + tau];
    nsdf[tau] = (2 * rTau) / mTau;
  }

  let tau = 1;
  while (tau < maxTau && nsdf[tau] > 0) tau++;
  const keyMaxima = [];
  let maxKeyValue = 0;
  while (tau < maxTau) {
    while (tau < maxTau && nsdf[tau] <= 0) tau++;
    if (tau >= maxTau) break;
    let bestTau = tau;
    let bestVal = nsdf[tau];
    while (tau < maxTau && nsdf[tau] > 0) {
      if (nsdf[tau] > bestVal) { bestVal = nsdf[tau]; bestTau = tau; }
      tau++;
    }
    if (bestTau >= minTau && bestTau <= maxTau - 1 && bestVal > 0) {
      keyMaxima.push({ tau: bestTau, value: bestVal });
      if (bestVal > maxKeyValue) maxKeyValue = bestVal;
    }
  }

  if (keyMaxima.length === 0 || maxKeyValue < clarityThreshold) {
    return { f0Hz: null, clarity: Math.max(0, Math.min(1, maxKeyValue)), rmsDb };
  }

  const threshold = cutoff * maxKeyValue;
  let chosen = keyMaxima[0];
  for (const peak of keyMaxima) {
    if (peak.value >= threshold) { chosen = peak; break; }
  }

  const interp = parabolicInterpolate(nsdf, chosen.tau);
  const clarity = Math.max(0, Math.min(1, interp.value));
  if (clarity < clarityThreshold || interp.lag <= 0) return { f0Hz: null, clarity, rmsDb };
  const f0Hz = sampleRate / interp.lag;
  if (f0Hz < minFreqHz || f0Hz > maxFreqHz) return { f0Hz: null, clarity, rmsDb };
  return { f0Hz, clarity, rmsDb };
}

function createHighPassBiquad(sr, fc, q) {
  const w0 = (2 * Math.PI * fc) / sr;
  const cosW0 = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha;
  return { b0: (1 + cosW0) / 2 / a0, b1: -(1 + cosW0) / a0, b2: (1 + cosW0) / 2 / a0, a1: (-2 * cosW0) / a0, a2: (1 - alpha) / a0, z1: 0, z2: 0 };
}

function createLowPassBiquad(sr, fc, q) {
  const w0 = (2 * Math.PI * Math.min(fc, sr * 0.45)) / sr;
  const cosW0 = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const a0 = 1 + alpha;
  return { b0: (1 - cosW0) / 2 / a0, b1: (1 - cosW0) / a0, b2: (1 - cosW0) / 2 / a0, a1: (-2 * cosW0) / a0, a2: (1 - alpha) / a0, z1: 0, z2: 0 };
}

function stepBiquad(s, x) {
  const y = s.b0 * x + s.z1;
  s.z1 = s.b1 * x - s.a1 * y + s.z2;
  s.z2 = s.b2 * x - s.a2 * y;
  return y;
}

function fftRadix2(re, im) {
  const n = re.length;
  let j = 0;
  for (let i = 1; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) { j ^= bit; bit >>= 1; }
    j ^= bit;
    if (i < j) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const ang = (-2 * Math.PI) / len;
    const wsr = Math.cos(ang), wsi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wr = 1, wi = 0;
      for (let k = 0; k < half; k++) {
        const u = i + k, v = u + half;
        const tr = re[v] * wr - im[v] * wi;
        const ti = re[v] * wi + im[v] * wr;
        re[u] += tr; im[u] += ti;
        re[v] = re[u] - 2 * tr; im[v] = im[u] - 2 * ti;
        const nwr = wr * wsr - wi * wsi;
        wi = wr * wsi + wi * wsr;
        wr = nwr;
      }
    }
  }
}

function computeSpectralFlatness(samples, sr, lowHz, highHz) {
  const re = new Float64Array(FFT_SIZE);
  const im = new Float64Array(FFT_SIZE);
  for (let i = 0; i < FFT_SIZE; i++) {
    re[i] = (samples[i] ?? 0) * 0.5 * (1 - Math.cos((2 * Math.PI * i) / (FFT_SIZE - 1)));
  }
  fftRadix2(re, im);
  const minBin = Math.max(1, Math.ceil((lowHz * FFT_SIZE) / sr));
  const maxBin = Math.min(FFT_SIZE / 2 - 1, Math.floor((Math.min(highHz, sr / 2 - 1) * FFT_SIZE) / sr));
  const count = maxBin - minBin + 1;
  if (count <= 0) return 0;
  let logSum = 0, arithSum = 0;
  for (let k = minBin; k <= maxBin; k++) {
    const p = re[k] * re[k] + im[k] * im[k] + 1e-18;
    logSum += Math.log(p);
    arithSum += p;
  }
  const arithMean = arithSum / count;
  if (arithMean <= 2e-18) return 0;
  return Math.max(0, Math.min(1, Math.exp(logSum / count) / arithMean));
}

function classifyDynamic(relDb) {
  if (relDb < -6) return 'p';
  if (relDb < 3.5) return 'mf';
  if (relDb < 8) return 'f';
  return 'accent';
}

class OnpuAnalysisProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super(options);
    const po = options?.processorOptions ?? {};
    this.mode = po.mode ?? 'clap-read';
    this.sr = sampleRate;
    this.referenceClapDb = po.clapOptions?.referenceClapDb ?? -18;
    this.refractoryMs = po.clapOptions?.refractoryMs ?? 70;
    this.mpmOpts = {
      sampleRate: this.sr,
      minFreqHz: po.trumpetOptions?.minFreqHz ?? 150,
      maxFreqHz: po.trumpetOptions?.maxFreqHz ?? 780,
      clarityThreshold: po.trumpetOptions?.clarityThreshold ?? 0.88,
      cutoff: 0.95,
      silenceThresholdDb: -50,
    };
    this._initState();
    this.port.onmessage = (e) => {
      const cmd = e.data;
      if (!cmd) return;
      if (cmd.type === 'reset') { this._initState(); return; }
      if (cmd.type === 'configure') {
        if (cmd.mode && cmd.mode !== this.mode) { this.mode = cmd.mode; this._initState(); }
        if (typeof cmd.referenceClapDb === 'number') this.referenceClapDb = cmd.referenceClapDb;
        if (typeof cmd.refractoryMs === 'number') this.refractoryMs = cmd.refractoryMs;
        if (typeof cmd.clarityThreshold === 'number') this.mpmOpts.clarityThreshold = cmd.clarityThreshold;
        if (typeof cmd.minFreqHz === 'number') this.mpmOpts.minFreqHz = cmd.minFreqHz;
        if (typeof cmd.maxFreqHz === 'number') this.mpmOpts.maxFreqHz = cmd.maxFreqHz;
      }
    };
  }

  _initState() {
    this.hp1 = createHighPassBiquad(this.sr, 1000, 0.5411961);
    this.hp2 = createHighPassBiquad(this.sr, 1000, 1.306563);
    this.lp1 = createLowPassBiquad(this.sr, 8000, Math.SQRT1_2);
    this.filteredWin = new Float32Array(FFT_SIZE);
    this.hopBuf = new Float32Array(FRAME_HOP);
    this.hopIdx = 0;
    this.totalSamples = 0;
    this.prevBandDb = -90;
    this.noiseFloorDb = -75;
    this.lastClapMs = -Infinity;
    this.pendingClap = null;
    this.levelCounter = 0;
    this.levelInterval = Math.max(128, Math.round(this.sr * 0.04));

    this.windowSize = 2048;
    this.hopSamples = Math.max(1, Math.round(this.sr * 0.01));
    this.ring = new Float32Array(this.windowSize);
    this.win = new Float32Array(this.windowSize);
    this.ringIdx = 0;
    this.sinceHop = 0;
    const rc = 1 / (2 * Math.PI * 1800);
    this.hpAlpha = rc / (rc + 1 / this.sr);
    this.hpPrevX = 0; this.hpPrevY = 0;
    this.hopHfSq = 0; this.hopBbSq = 0; this.hopCount = 0;
    this.prevHfDb = -100; this.prevRmsDb = -100;
    this.prevVoicedF0 = null; this.lastOnsetMs = -Infinity;
  }

  process(inputs) {
    const ch0 = inputs[0]?.[0];
    if (!ch0 || ch0.length === 0) return true;
    if (this.mode === 'clap-read') {
      this._processClap(ch0);
    } else {
      this._processTrumpet(ch0);
    }
    return true;
  }

  _processClap(samples) {
    for (let i = 0; i < samples.length; i++) {
      const bp = stepBiquad(this.lp1, stepBiquad(this.hp2, stepBiquad(this.hp1, samples[i])));
      this.hopBuf[this.hopIdx++] = bp;
      this.totalSamples++;
      this.levelCounter++;
      if (this.hopIdx >= FRAME_HOP) {
        this.hopIdx = 0;
        this.filteredWin.copyWithin(0, FRAME_HOP);
        this.filteredWin.set(this.hopBuf, FFT_SIZE - FRAME_HOP);
        let sq = 0;
        for (let k = 0; k < FRAME_HOP; k++) sq += this.hopBuf[k] * this.hopBuf[k];
        const bandDb = linearToDb(Math.sqrt(sq / FRAME_HOP));
        const frameStartMs = ((this.totalSamples - FRAME_HOP) / this.sr) * 1000;
        const fluxDb = bandDb - this.prevBandDb;

        if (this.pendingClap) {
          if (bandDb > this.pendingClap.peakVelocityDb) this.pendingClap.peakVelocityDb = bandDb;
          const flat = computeSpectralFlatness(this.filteredWin, this.sr, 1000, 8000);
          if (flat > this.pendingClap.spectralFlatness) this.pendingClap.spectralFlatness = flat;
          this.pendingClap.framesRemaining--;
          if (this.pendingClap.framesRemaining <= 0) {
            if (this.pendingClap.spectralFlatness >= 0.55) {
              this.lastClapMs = this.pendingClap.onsetMs;
              const rel = this.pendingClap.peakVelocityDb - this.referenceClapDb;
              this.port.postMessage({
                type: 'clap',
                event: {
                  onsetMs: this.pendingClap.onsetMs,
                  velocityDb: this.pendingClap.peakVelocityDb,
                  relativeVelocityDb: rel,
                  dynamicLevel: classifyDynamic(rel),
                  spectralFlatness: this.pendingClap.spectralFlatness,
                  onsetFluxDb: this.pendingClap.onsetFluxDb,
                },
              });
            }
            this.pendingClap = null;
          }
        } else if (
          frameStartMs - this.lastClapMs >= this.refractoryMs &&
          bandDb >= -42 &&
          bandDb - this.noiseFloorDb >= 10 &&
          fluxDb >= 6
        ) {
          const flat = computeSpectralFlatness(this.filteredWin, this.sr, 1000, 8000);
          this.pendingClap = { onsetMs: frameStartMs, peakVelocityDb: bandDb, spectralFlatness: flat, onsetFluxDb: fluxDb, framesRemaining: 2 };
        }

        if (bandDb < this.noiseFloorDb) {
          this.noiseFloorDb = 0.85 * this.noiseFloorDb + 0.15 * bandDb;
        } else if (fluxDb < 6) {
          this.noiseFloorDb = 0.992 * this.noiseFloorDb + 0.008 * Math.min(bandDb, this.noiseFloorDb + 6);
        }
        this.prevBandDb = bandDb;
        if (this.levelCounter >= this.levelInterval) {
          this.levelCounter = 0;
          this.port.postMessage({ type: 'level', rmsDb: bandDb, timestampMs: (this.totalSamples / this.sr) * 1000 });
        }
      }
    }
  }

  _processTrumpet(samples) {
    for (let i = 0; i < samples.length; i++) {
      const x = samples[i];
      this.ring[this.ringIdx] = x;
      this.ringIdx = (this.ringIdx + 1) % this.windowSize;
      this.totalSamples++;
      this.sinceHop++;
      const y = this.hpAlpha * (this.hpPrevY + x - this.hpPrevX);
      this.hpPrevX = x; this.hpPrevY = y;
      this.hopHfSq += y * y;
      this.hopBbSq += x * x;
      this.hopCount++;
      if (this.sinceHop >= this.hopSamples) {
        this.sinceHop = 0;
        if (this.totalSamples >= this.windowSize) {
          const tail = this.windowSize - this.ringIdx;
          this.win.set(this.ring.subarray(this.ringIdx), 0);
          if (this.ringIdx > 0) this.win.set(this.ring.subarray(0, this.ringIdx), tail);
          const ts = (this.totalSamples / this.sr) * 1000;
          const mpm = detectPitchMpm(this.win, this.mpmOpts);
          const n = Math.max(1, this.hopCount);
          const hfDb = linearToDb(Math.sqrt(this.hopHfSq / n));
          const hopRmsDb = linearToDb(Math.sqrt(this.hopBbSq / n));
          const hfDelta = hfDb - this.prevHfDb;
          const rmsDelta = hopRmsDb - this.prevRmsDb;
          let onsetType = 'none', onsetImpulse = 0;
          if (ts - this.lastOnsetMs >= 55 && hopRmsDb > -46) {
            if (hfDelta >= 6 || rmsDelta >= 8) {
              onsetType = 'tongued';
              onsetImpulse = Math.min(1, Math.max(hfDelta, rmsDelta) / 24);
              this.lastOnsetMs = ts;
            } else if (mpm.f0Hz !== null && this.prevVoicedF0 !== null) {
              const semi = Math.abs(12 * Math.log2(mpm.f0Hz / this.prevVoicedF0));
              if (semi >= 0.75) {
                onsetType = 'slurred';
                onsetImpulse = Math.min(1, semi / 12);
                this.lastOnsetMs = ts;
              }
            }
          }
          this.prevHfDb = hfDb;
          this.prevRmsDb = hopRmsDb;
          if (mpm.f0Hz !== null) this.prevVoicedF0 = mpm.f0Hz;
          else if (hopRmsDb < -50) this.prevVoicedF0 = null;
          this.port.postMessage({
            type: 'pitch-frame',
            frame: { timestampMs: ts, f0Hz: mpm.f0Hz, clarity: mpm.clarity, rmsDb: mpm.rmsDb, onsetImpulse, onsetType },
          });
        }
        this.hopHfSq = 0; this.hopBbSq = 0; this.hopCount = 0;
      }
    }
  }
}

registerProcessor('${ANALYSIS_PROCESSOR_NAME}', OnpuAnalysisProcessor);
`;
}

const loadedContexts = new WeakSet<BaseAudioContext>();

/**
 * Load the dual-mode analysis AudioWorkletProcessor into an AudioContext
 * using a self-contained Blob URL. Safe to call multiple times per context.
 */
export async function loadAnalysisWorklet(audioContext: BaseAudioContext): Promise<void> {
  if (loadedContexts.has(audioContext)) return;
  if (typeof Blob === 'undefined' || typeof URL === 'undefined' || !audioContext.audioWorklet) {
    throw new Error('AudioWorklet is not supported in this runtime environment.');
  }

  const blob = new Blob([getAnalysisWorkletSource()], { type: 'application/javascript' });
  const url = URL.createObjectURL(blob);
  try {
    await audioContext.audioWorklet.addModule(url);
    loadedContexts.add(audioContext);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Create a configured `AudioWorkletNode` running `onpu-analysis-processor`.
 */
export async function createAnalysisWorkletNode(
  audioContext: BaseAudioContext,
  options: AnalysisEngineOptions = {},
): Promise<AudioWorkletNode> {
  await loadAnalysisWorklet(audioContext);
  if (typeof AudioWorkletNode === 'undefined') {
    throw new Error('AudioWorkletNode is not supported in this runtime environment.');
  }
  return new AudioWorkletNode(audioContext, ANALYSIS_PROCESSOR_NAME, {
    numberOfInputs: 1,
    numberOfOutputs: 0,
    channelCount: 1,
    processorOptions: options,
  });
}
