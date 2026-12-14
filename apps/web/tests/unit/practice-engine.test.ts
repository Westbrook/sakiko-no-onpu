import { PRISM_FANFARE_PACK } from '@sakiko/content-prism-fanfare';
import { describe, expect, it } from 'vitest';
import { type LivePracticeTelemetry, PracticeSessionEngine } from '../../src/practice-engine.ts';

describe('PracticeSessionEngine combo, fever & SFX controls', () => {
  it('initializes with zero combo, fever inactive, and SFX enabled by default', () => {
    const snapshots: LivePracticeTelemetry[] = [];
    const engine = new PracticeSessionEngine((t) => snapshots.push(t));

    expect(engine.isSfxEnabled()).toBe(true);
    expect(engine.getTelemetry().comboCount).toBe(0);
    expect(engine.getTelemetry().maxCombo).toBe(0);
    expect(engine.getTelemetry().feverActive).toBe(false);

    engine.setSfxEnabled(false);
    expect(engine.isSfxEnabled()).toBe(false);
  });

  it('handles playButtonPop and playStarCelebration safely in SSR/Node without AudioContext', async () => {
    const engine = new PracticeSessionEngine(() => {});
    await expect(engine.playButtonPop(442)).resolves.toBeUndefined();
    await expect(engine.playStarCelebration(3, 442)).resolves.toBeUndefined();
    await expect(engine.playStarCelebration(0, 440)).resolves.toBeUndefined();
  });

  it('tracks comboCount, maxCombo, and feverActive across on-beat pad hits and rest errors', async () => {
    const snapshots: LivePracticeTelemetry[] = [];
    const engine = new PracticeSessionEngine((t) => snapshots.push(t));
    const exercise = PRISM_FANFARE_PACK.throughLines[0]?.stages[0]?.rhythmExercise;
    expect(exercise).toBeDefined();
    if (!exercise) return;

    await engine.startTake({
      exercise,
      modality: 'clap-read',
      tempoScale: 1,
      concertPitchHz: 442,
      metronomeEnabled: false,
      disappearingMetronome: false,
      locale: 'ja',
      calibratedLatencyMs: 0,
      retryCount: 0,
      usedSubdivisionAssist: true,
      useMic: false,
    });

    // Align takeOriginPerfMs so consecutive hits match timeline onsets (quarter notes at exercise BPM)
    const beatMs = 60_000 / exercise.tempoBpm;
    const internal = engine as unknown as {
      takeOriginPerfMs: number;
      activeTimeline: ReadonlyArray<{ kind: string; isTiedContinuation: boolean; onsetMs: number }>;
    };
    const playableOnsets = internal.activeTimeline
      .filter((ev) => ev.kind !== 'rest' && !ev.isTiedContinuation)
      .slice(0, 4);
    expect(playableOnsets.length).toBeGreaterThanOrEqual(4);

    for (let i = 0; i < 4; i += 1) {
      const target = playableOnsets[i];
      if (!target) continue;
      internal.takeOriginPerfMs = performance.now() - target.onsetMs;
      engine.recordPadDown();
      engine.recordPadUp();
    }

    const duringFever = engine.getTelemetry();
    expect(duringFever.comboCount).toBe(4);
    expect(duringFever.maxCombo).toBe(4);
    expect(duringFever.feverActive).toBe(true);

    // Trigger an early miss well before beat 1 to reset combo while preserving maxCombo
    internal.takeOriginPerfMs = performance.now() + beatMs * 2;
    engine.recordPadDown();
    engine.recordPadUp();
    expect(engine.getTelemetry().comboCount).toBe(0);
    expect(engine.getTelemetry().maxCombo).toBe(4);
    expect(engine.getTelemetry().feverActive).toBe(false);

    const result = await engine.stopAndScoreTake();
    expect(result).not.toBeNull();
    expect(result?.maxCombo).toBe(4);
    expect(engine.getTelemetry().comboCount).toBe(0);
    expect(engine.getTelemetry().maxCombo).toBe(0);
  });

  it('supports pauseReference/resumeReference, exposes getActiveTimeline, and calls synth.stopAllPlayback on stop()', async () => {
    const engine = new PracticeSessionEngine(() => {});
    const exercise = PRISM_FANFARE_PACK.throughLines[0]?.stages[0]?.rhythmExercise;
    expect(exercise).toBeDefined();
    if (!exercise) return;

    let stopAllCalls = 0;
    let suspendCalls = 0;
    let resumeCalls = 0;
    const mockCtx = {
      state: 'running' as AudioContextState,
      currentTime: 1,
      suspend: async () => {
        suspendCalls += 1;
        mockCtx.state = 'suspended';
      },
      resume: async () => {
        resumeCalls += 1;
        mockCtx.state = 'running';
      },
    };
    const mockSynth = {
      stopAllPlayback: () => {
        stopAllCalls += 1;
      },
      setTuningReference: () => {},
      setSfxEnabled: () => {},
      setBackingDucking: () => {},
      playWoodblock: () => {},
      scheduleMetronomeBar: () => {},
      scheduleBackingBar: () => {},
      playTrumpetNote: () => {},
      playReferenceClap: () => {},
    };

    const internal = engine as unknown as {
      audioCtx: unknown;
      synth: unknown;
      takeOriginPerfMs: number;
    };
    internal.audioCtx = mockCtx;
    internal.synth = mockSynth;

    await engine.playReference(exercise, {
      tempoScale: 1,
      concertPitchHz: 442,
      metronomeEnabled: false,
      disappearingMetronome: false,
    });

    expect(engine.getTelemetry().phase).toBe('listening');
    expect(engine.getActiveTimeline().length).toBeGreaterThan(0);
    expect(stopAllCalls).toBe(1);

    const originBeforePause = internal.takeOriginPerfMs;
    engine.pauseReference();
    expect(engine.getTelemetry().phase).toBe('paused');
    expect(suspendCalls).toBe(1);

    engine.resumeReference();
    expect(engine.getTelemetry().phase).toBe('listening');
    expect(resumeCalls).toBe(1);
    expect(internal.takeOriginPerfMs).toBeGreaterThanOrEqual(originBeforePause);

    // Stopping while paused must call stopAllPlayback and resume suspended AudioContext
    engine.pauseReference();
    expect(mockCtx.state).toBe('suspended');
    engine.stop();
    expect(engine.getTelemetry().phase).toBe('idle');
    expect(stopAllCalls).toBe(2);
    expect(resumeCalls).toBe(2);
  });
});
