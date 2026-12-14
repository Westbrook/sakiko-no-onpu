import { describe, expect, it } from 'vitest';
import {
  buildRawAudioConstraints,
  ClapLatencyCalibrator,
  classifyMicError,
  getAnalysisWorkletSource,
  isBarAudibleInDisappearingPattern,
  MemoryBlobBackend,
  TakeStorage,
  writtenMidiToSoundingHz,
} from '../src/index.js';

describe('Audio utilities, calibration, synth math & take storage', () => {
  it('computes Concert Bb sounding frequencies for written B♭ trumpet notes @ 442/440 Hz', () => {
    // Written C4 (60) -> Concert Bb3 (58) @ A4=442 Hz ≈ 234.14 Hz
    expect(writtenMidiToSoundingHz(60, 442, -2)).toBeCloseTo(234.14, 1);
    // Written B4 (71) -> Concert A4 (69) @ A4=442 Hz = 442.00 Hz
    expect(writtenMidiToSoundingHz(71, 442, -2)).toBeCloseTo(442.0, 2);
    // Written B4 (71) -> Concert A4 (69) @ A4=440 Hz = 440.00 Hz
    expect(writtenMidiToSoundingHz(71, 440, -2)).toBeCloseTo(440.0, 2);
  });

  it('computes Disappearing Metronome audible/silent bar schedules accurately', () => {
    // 2 audible bars, 2 silent bars, repeating
    const repeating = [0, 1, 2, 3, 4, 5, 6, 7].map((bar) =>
      isBarAudibleInDisappearingPattern(bar, 2, 2, true),
    );
    expect(repeating).toEqual([true, true, false, false, true, true, false, false]);

    // Non-repeating: 2 audible count-in bars, then silent forever
    const nonRepeating = [0, 1, 2, 3, 4].map((bar) =>
      isBarAudibleInDisappearingPattern(bar, 2, 2, false),
    );
    expect(nonRepeating).toEqual([true, true, false, false, false]);
  });

  it('disables echoCancellation, noiseSuppression, and autoGainControl in getUserMedia constraints', () => {
    const constraints = buildRawAudioConstraints({ sampleRate: 48000 });
    expect(constraints.video).toBe(false);
    const audio = constraints.audio as MediaTrackConstraints;
    expect(audio.echoCancellation).toBe(false);
    expect(audio.noiseSuppression).toBe(false);
    expect(audio.autoGainControl).toBe(false);
  });

  it('classifies browser microphone errors into typed MicErrorCode values', () => {
    expect(classifyMicError({ name: 'NotAllowedError', message: 'denied' }).code).toBe(
      'permission-denied',
    );
    expect(classifyMicError({ name: 'NotFoundError', message: 'missing' }).code).toBe(
      'no-hardware',
    );
    expect(classifyMicError({ name: 'NotReadableError', message: 'busy' }).code).toBe(
      'hardware-busy',
    );
  });

  it('calibrates 3-clap latency offset and reference dynamic level accurately', () => {
    const calibrator = new ClapLatencyCalibrator([600, 1200, 1800]);
    // Simulated 42 ms audio round-trip latency with slight human jitter
    calibrator.recordClap({ onsetMs: 638, velocityDb: -17.5 });
    calibrator.recordClap({ onsetMs: 1242, velocityDb: -16.0 });
    calibrator.recordClap({ onsetMs: 1846, velocityDb: -16.8 });

    const result = calibrator.computeResult();
    expect(result.isReliable).toBe(true);
    expect(result.matchedCount).toBe(3);
    expect(result.latencyMs).toBeCloseTo(42, 1);
    expect(result.jitterMs).toBeLessThanOrEqual(5);
    expect(result.referenceClapDb).toBeCloseTo(-16.8, 1);
  });

  it('prunes unpinned takes beyond 20 while preserving all pinned Keepsake takes', async () => {
    const backend = new MemoryBlobBackend();
    const storage = new TakeStorage(backend, { maxUnpinned: 20 });

    // Save 3 pinned Keepsake takes first (oldest timestamps)
    for (let i = 1; i <= 3; i++) {
      await storage.saveTake({
        id: `pinned-${i}`,
        blob: new Blob([`pinned-${i}`], { type: 'audio/webm' }),
        durationMs: 4000,
        modality: 'trumpet-mic',
        pinned: true,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
      });
    }

    // Save 25 unpinned practice takes
    for (let i = 1; i <= 25; i++) {
      await storage.saveTake({
        id: `practice-${i}`,
        blob: new Blob([`practice-${i}`], { type: 'audio/webm' }),
        durationMs: 3000,
        modality: 'clap-read',
        pinned: false,
        createdAt: new Date(Date.UTC(2026, 0, 2, 0, i)).toISOString(),
      });
    }

    const takes = await storage.listTakes();
    expect(takes).toHaveLength(23); // 3 pinned + 20 newest unpinned

    // All 3 pinned takes remain with their blobs intact
    for (let i = 1; i <= 3; i++) {
      expect(await storage.getTakeBlob(`pinned-${i}`)).not.toBeNull();
    }
    // Oldest 5 unpinned takes (1..5) were pruned along with their blobs
    for (let i = 1; i <= 5; i++) {
      expect(await storage.getTakeBlob(`practice-${i}`)).toBeNull();
    }
    // Newest 20 unpinned takes (6..25) remain
    for (let i = 6; i <= 25; i++) {
      expect(await storage.getTakeBlob(`practice-${i}`)).not.toBeNull();
    }
  });

  it('generates non-empty inline AudioWorklet processor source safely in SSR/Node', () => {
    const source = getAnalysisWorkletSource();
    expect(source.length).toBeGreaterThan(500);
  });
});
