/**
 * SSR-safe microphone capture wrapper with voice-processing disabled
 * (echoCancellation: false, noiseSuppression: false, autoGainControl: false),
 * typed permission/hardware/noisy-room error states, and a 3-clap latency &
 * dynamic-level calibrator.
 */

export type MicErrorCode =
  'unsupported' | 'permission-denied' | 'no-hardware' | 'hardware-busy' | 'noisy-room' | 'unknown';

export interface MicCaptureErrorDetails {
  code: MicErrorCode;
  message: string;
  cause?: unknown;
  ambientDb?: number;
}

export class MicCaptureError extends Error {
  readonly code: MicErrorCode;
  readonly ambientDb?: number;

  constructor(details: MicCaptureErrorDetails) {
    super(details.message, details.cause !== undefined ? { cause: details.cause } : undefined);
    this.name = 'MicCaptureError';
    this.code = details.code;
    this.ambientDb = details.ambientDb;
  }
}

export type MicPermissionState =
  | 'idle'
  | 'requesting'
  | 'active'
  | 'permission-denied'
  | 'no-hardware'
  | 'hardware-busy'
  | 'noisy-room'
  | 'unsupported'
  | 'error';

export interface RawMicConstraints extends MediaTrackConstraints {
  latency?: number;
}

export interface RequestMicOptions {
  /** Optional specific audio input deviceId. */
  deviceId?: string;
  /** Optional target sample rate (e.g. 48000). */
  sampleRate?: number;
}

export interface MicStreamHandle {
  stream: MediaStream;
  track: MediaStreamTrack;
  settings: MediaTrackSettings;
  stop: () => void;
}

/**
 * Returns the exact raw-audio getUserMedia constraints required so WebRTC
 * voice processing never suppresses sustained trumpet tones or sharp hand claps.
 */
export function buildRawAudioConstraints(options: RequestMicOptions = {}): MediaStreamConstraints {
  const audio: RawMicConstraints = {
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
    latency: 0,
    channelCount: 1,
  };

  if (options.deviceId) {
    audio.deviceId = { exact: options.deviceId };
  }
  if (options.sampleRate) {
    audio.sampleRate = { ideal: options.sampleRate };
  }

  return { audio, video: false };
}

/**
 * Map a browser `getUserMedia` exception to a typed `MicCaptureError`.
 */
export function classifyMicError(err: unknown): MicCaptureError {
  if (err instanceof MicCaptureError) return err;

  const domName =
    typeof err === 'object' && err !== null && 'name' in err
      ? String((err as { name: unknown }).name)
      : '';
  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : 'Microphone capture failed';

  switch (domName) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return new MicCaptureError({
        code: 'permission-denied',
        message: 'Microphone permission was denied.',
        cause: err,
      });
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return new MicCaptureError({
        code: 'no-hardware',
        message: 'No compatible microphone input device was found.',
        cause: err,
      });
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return new MicCaptureError({
        code: 'hardware-busy',
        message: 'Microphone is currently in use by another application.',
        cause: err,
      });
    default:
      return new MicCaptureError({
        code: 'unknown',
        message,
        cause: err,
      });
  }
}

/**
 * Request a raw microphone MediaStream with voice processing explicitly disabled.
 */
export async function requestRawMicStream(
  options: RequestMicOptions = {},
): Promise<MicStreamHandle> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getUserMedia !== 'function'
  ) {
    throw new MicCaptureError({
      code: 'unsupported',
      message: 'Microphone capture (navigator.mediaDevices.getUserMedia) is unavailable.',
    });
  }

  try {
    const constraints = buildRawAudioConstraints(options);
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    const [track] = stream.getAudioTracks();
    if (!track) {
      for (const t of stream.getTracks()) t.stop();
      throw new MicCaptureError({
        code: 'no-hardware',
        message: 'Microphone stream returned no audio track.',
      });
    }

    const settings = typeof track.getSettings === 'function' ? track.getSettings() : {};
    return {
      stream,
      track,
      settings,
      stop: () => {
        for (const t of stream.getTracks()) {
          t.stop();
        }
      },
    };
  } catch (err) {
    throw classifyMicError(err);
  }
}

export interface RoomNoiseCheckResult {
  ambientDb: number;
  isNoisy: boolean;
  thresholdDb: number;
}

/**
 * Measure ambient room noise floor over `durationMs` (default 600 ms) using
 * an AnalyserNode. Flags `isNoisy: true` when ambient RMS exceeds `maxAmbientDb`
 * (default -32 dBFS).
 */
export async function measureAmbientNoiseFloor(
  audioContext: AudioContext,
  stream: MediaStream,
  options: { durationMs?: number; maxAmbientDb?: number } = {},
): Promise<RoomNoiseCheckResult> {
  const durationMs = options.durationMs ?? 600;
  const maxAmbientDb = options.maxAmbientDb ?? -32;

  const source = audioContext.createMediaStreamSource(stream);
  const analyser = audioContext.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);

  const timeDomain = new Float32Array(analyser.fftSize);
  const samplesDb: number[] = [];

  try {
    const startMs = performance.now();
    while (performance.now() - startMs < durationMs) {
      analyser.getFloatTimeDomainData(timeDomain);
      let sq = 0;
      for (let i = 0; i < timeDomain.length; i++) {
        const s = timeDomain[i] ?? 0;
        sq += s * s;
      }
      const rms = Math.sqrt(sq / timeDomain.length);
      samplesDb.push(20 * Math.log10(Math.max(rms, 1e-9)));
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
  } finally {
    source.disconnect();
    analyser.disconnect();
  }

  const ambientDb = samplesDb.length > 0 ? computeMedian(samplesDb) : -90;
  return {
    ambientDb,
    isNoisy: ambientDb > maxAmbientDb,
    thresholdDb: maxAmbientDb,
  };
}

export interface CalibrationClapSample {
  onsetMs: number;
  velocityDb: number;
}

export interface ClapCalibrationResult {
  /** Estimated audio input/output round-trip latency offset in milliseconds. */
  latencyMs: number;
  /** Maximum deviation from the median offset across matched claps (ms). */
  jitterMs: number;
  /** Median peak clap level in dBFS for calibrating p/mf/f/accent dynamics. */
  referenceClapDb: number;
  /** Number of expected beats successfully matched. */
  matchedCount: number;
  /** Total expected calibration beats (normally 3). */
  expectedCount: number;
  /** True when all beats matched with acceptable consistency (jitter <= 65 ms). */
  isReliable: boolean;
}

export function computeMedian(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid] ?? 0;
  }
  return ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

/**
 * Pure 3-clap latency and reference-velocity calibrator.
 *
 * Schedule 3 reference clicks at `expectedBeatTimesMs` (e.g. [600, 1200, 1800]),
 * feed each detected clap into `recordClap(...)`, then call `computeResult()`.
 */
export class ClapLatencyCalibrator {
  private readonly expectedBeatTimesMs: number[];
  private readonly maxMatchWindowMs: number;
  private readonly minLatencyMs: number;
  private readonly maxLatencyMs: number;
  private readonly claps: CalibrationClapSample[] = [];

  constructor(
    expectedBeatTimesMs: readonly number[],
    options: { maxMatchWindowMs?: number; minLatencyMs?: number; maxLatencyMs?: number } = {},
  ) {
    this.expectedBeatTimesMs = [...expectedBeatTimesMs].sort((a, b) => a - b);
    this.maxMatchWindowMs = options.maxMatchWindowMs ?? 260;
    this.minLatencyMs = options.minLatencyMs ?? -60;
    this.maxLatencyMs = options.maxLatencyMs ?? 250;
  }

  recordClap(sample: CalibrationClapSample): void {
    this.claps.push(sample);
  }

  getRecordedCount(): number {
    return this.claps.length;
  }

  reset(): void {
    this.claps.length = 0;
  }

  computeResult(): ClapCalibrationResult {
    const usedClaps = new Set<number>();
    const offsets: number[] = [];
    const velocities: number[] = [];

    for (const expectedMs of this.expectedBeatTimesMs) {
      let bestIdx = -1;
      let bestAbsDiff = Infinity;
      for (let i = 0; i < this.claps.length; i++) {
        if (usedClaps.has(i)) continue;
        const clap = this.claps[i];
        if (!clap) continue;
        const diff = clap.onsetMs - expectedMs;
        const absDiff = Math.abs(diff);
        if (absDiff <= this.maxMatchWindowMs && absDiff < bestAbsDiff) {
          bestAbsDiff = absDiff;
          bestIdx = i;
        }
      }

      if (bestIdx !== -1) {
        usedClaps.add(bestIdx);
        const clap = this.claps[bestIdx];
        if (clap) {
          offsets.push(clap.onsetMs - expectedMs);
          velocities.push(clap.velocityDb);
        }
      }
    }

    if (offsets.length === 0) {
      return {
        latencyMs: 0,
        jitterMs: Infinity,
        referenceClapDb: -18,
        matchedCount: 0,
        expectedCount: this.expectedBeatTimesMs.length,
        isReliable: false,
      };
    }

    const rawMedian = computeMedian(offsets);
    const latencyMs = Math.max(this.minLatencyMs, Math.min(this.maxLatencyMs, rawMedian));
    let maxDev = 0;
    for (const off of offsets) {
      maxDev = Math.max(maxDev, Math.abs(off - rawMedian));
    }

    const referenceClapDb = computeMedian(velocities);
    const isReliable = offsets.length === this.expectedBeatTimesMs.length && maxDev <= 65;

    return {
      latencyMs,
      jitterMs: maxDev,
      referenceClapDb,
      matchedCount: offsets.length,
      expectedCount: this.expectedBeatTimesMs.length,
      isReliable,
    };
  }
}
