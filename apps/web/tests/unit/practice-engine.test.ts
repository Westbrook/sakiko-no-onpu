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

  it('schedules only first-pass events of the target measure in playMeasureReference while keeping the full timeline', async () => {
    const engine = new PracticeSessionEngine(() => {});
    const trumpetExercise = PRISM_FANFARE_PACK.throughLines[0]?.stages[1]?.trumpetExercise;
    expect(trumpetExercise).toBeDefined();
    if (!trumpetExercise) return;

    let stopAllCalls = 0;
    const woodblockTimes: number[] = [];
    const metronomeBars: number[] = [];
    const scheduledNotes: Array<{ midi: number; startTime: number; durationSec: number }> = [];
    const scheduledClaps: number[] = [];

    const mockCtx = {
      state: 'running' as AudioContextState,
      currentTime: 2.0,
      suspend: async () => {},
      resume: async () => {},
    };
    const mockSynth = {
      stopAllPlayback: () => {
        stopAllCalls += 1;
      },
      setTuningReference: () => {},
      setSfxEnabled: () => {},
      setBackingDucking: () => {},
      playWoodblock: (time: number) => {
        woodblockTimes.push(time);
      },
      playLowThudPulse: () => {},
      scheduleMetronomeBar: (barIndex: number) => {
        metronomeBars.push(barIndex);
      },
      scheduleBackingBar: () => {},
      playTrumpetNote: (midi: number, startTime: number, durationSec: number) => {
        scheduledNotes.push({ midi, startTime, durationSec });
      },
      playReferenceClap: (startTime: number) => {
        scheduledClaps.push(startTime);
      },
    };

    const internal = engine as unknown as {
      audioCtx: unknown;
      synth: unknown;
      playheadStartBeat: number;
      playheadEndBeat: number;
    };
    internal.audioCtx = mockCtx;
    internal.synth = mockSynth;

    await engine.playMeasureReference(trumpetExercise, 1, {
      tempoScale: 1,
      concertPitchHz: 442,
      metronomeEnabled: true,
    });

    const fullTimeline = engine.getActiveTimeline();
    expect(fullTimeline.length).toBeGreaterThan(4);

    const firstPassMatch = fullTimeline.find((ev) => ev.measureIndex === 1);
    expect(firstPassMatch).toBeDefined();
    if (!firstPassMatch) return;

    const targetMeasureEvents = fullTimeline.filter(
      (ev) =>
        ev.measureIndex === 1 && ev.expandedMeasureIndex === firstPassMatch.expandedMeasureIndex,
    );
    const expectedPlayableNotes = targetMeasureEvents.filter(
      (ev) => ev.kind === 'note' && !ev.isTiedContinuation && ev.writtenMidi !== undefined,
    );
    const expectedFirstBeat = targetMeasureEvents[0]?.onsetBeats ?? 0;
    const lastMeasureEv = targetMeasureEvents[targetMeasureEvents.length - 1];
    const expectedEndBeat = lastMeasureEv
      ? lastMeasureEv.onsetBeats + lastMeasureEv.durationBeats
      : 0;

    expect(stopAllCalls).toBe(1);
    expect(woodblockTimes).toHaveLength(2);
    expect(metronomeBars).toEqual([0]);
    expect(scheduledNotes).toHaveLength(expectedPlayableNotes.length);
    expect(scheduledNotes.map((n) => n.midi)).toEqual(
      expectedPlayableNotes.map((ev) => ev.writtenMidi),
    );
    expect(scheduledClaps).toHaveLength(0);

    // Playhead bounds match only measure 1, while activeTimeline remains the full score
    const telemetry = engine.getTelemetry();
    expect(telemetry.phase).toBe('listening');
    expect(telemetry.playingMeasureIndex).toBe(1);
    expect(telemetry.playheadBeat).toBe(expectedFirstBeat);
    expect(internal.playheadStartBeat).toBe(expectedFirstBeat);
    expect(internal.playheadEndBeat).toBe(expectedEndBeat);

    engine.stop();
    expect(engine.getTelemetry().phase).toBe('idle');
    expect(engine.getTelemetry().playingMeasureIndex).toBeNull();
    expect(engine.getTelemetry().playheadBeat).toBe(-1);
  });

  it('toggles and stops saved recording playback cleanly without overlap', async () => {
    const engine = new PracticeSessionEngine(() => {});
    let pauseCalls = 0;
    let playCalls = 0;
    let revokedUrls = 0;

    class MockAudio {
      currentTime = 0;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      readonly src: string;
      constructor(src: string) {
        this.src = src;
      }
      async play(): Promise<void> {
        playCalls += 1;
      }
      pause(): void {
        pauseCalls += 1;
      }
    }

    const origAudio = globalThis.Audio;
    const origCreateObjectURL = URL.createObjectURL;
    const origRevokeObjectURL = URL.revokeObjectURL;

    (globalThis as unknown as { Audio: unknown }).Audio = MockAudio;
    URL.createObjectURL = () => 'blob:mock-take-1';
    URL.revokeObjectURL = () => {
      revokedUrls += 1;
    };

    const internal = engine as unknown as {
      takeStoragePromise: Promise<{ getTakeBlob: (id: string) => Promise<Blob | null> }>;
    };
    internal.takeStoragePromise = Promise.resolve({
      getTakeBlob: async (id: string) =>
        id === 'rec-1' ? new Blob(['audio'], { type: 'audio/webm' }) : null,
    });

    try {
      const started = await engine.playSavedRecording('rec-1');
      expect(started).toBe(true);
      expect(playCalls).toBe(1);
      expect(engine.getTelemetry().playingRecordingId).toBe('rec-1');

      // Calling again with the same recordingId toggles playback off cleanly
      const toggledOff = await engine.playSavedRecording('rec-1');
      expect(toggledOff).toBe(false);
      expect(pauseCalls).toBe(1);
      expect(revokedUrls).toBe(1);
      expect(engine.getTelemetry().playingRecordingId).toBeNull();

      // Calling stop() while playing also stops and revokes cleanly
      await engine.playSavedRecording('rec-1');
      expect(engine.getTelemetry().playingRecordingId).toBe('rec-1');
      engine.stop();
      expect(pauseCalls).toBe(2);
      expect(revokedUrls).toBe(2);
      expect(engine.getTelemetry().playingRecordingId).toBeNull();
    } finally {
      (globalThis as unknown as { Audio: unknown }).Audio = origAudio;
      URL.createObjectURL = origCreateObjectURL;
      URL.revokeObjectURL = origRevokeObjectURL;
    }
  });

  it('respects showFingerings: false when scoring a take and guards Chromium Built-in AI prompts against valve numbers', async () => {
    const engine = new PracticeSessionEngine(() => {});
    const trumpetExercise = PRISM_FANFARE_PACK.throughLines[0]?.stages[0]?.trumpetExercise;
    expect(trumpetExercise).toBeDefined();
    if (!trumpetExercise) return;

    const capturedSystemPrompts: string[] = [];
    const capturedPrompts: string[] = [];
    const origLanguageModel = (globalThis as unknown as { LanguageModel?: unknown }).LanguageModel;

    (globalThis as unknown as { LanguageModel?: unknown }).LanguageModel = {
      availability: async () => 'available',
      create: async (opts?: { systemPrompt?: string }) => {
        if (opts?.systemPrompt) capturedSystemPrompts.push(opts.systemPrompt);
        return {
          prompt: async (input: string) => {
            capturedPrompts.push(input);
            return 'Keep a warm, steady airstream and listen closely for a centered tone!';
          },
          destroy: () => {},
        };
      },
    };

    try {
      await engine.startTake({
        exercise: trumpetExercise,
        modality: 'trumpet-mic',
        tempoScale: 1,
        concertPitchHz: 442,
        metronomeEnabled: false,
        disappearingMetronome: false,
        locale: 'en',
        calibratedLatencyMs: 0,
        retryCount: 0,
        usedSubdivisionAssist: true,
        useMic: false,
        showFingerings: false,
      });

      const result = await engine.stopAndScoreTake();
      expect(result).not.toBeNull();
      expect(capturedSystemPrompts).toHaveLength(1);
      expect(capturedPrompts).toHaveLength(1);
      expect(capturedSystemPrompts[0]).toContain('Never mention trumpet valve numbers');
      expect(capturedPrompts[0]).toContain('without mentioning any valve numbers or fingerings');
      expect(result?.coaching.source).toBe('browser-ai');
      expect(result?.coaching.advice.en).toContain('warm, steady airstream');
    } finally {
      (globalThis as unknown as { LanguageModel?: unknown }).LanguageModel = origLanguageModel;
    }
  });

  it('preserves combo on post-rest claps (exact, slightly early, slightly late) while still catching mid-rest claps', async () => {
    const engine = new PracticeSessionEngine(() => {});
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
      locale: 'en',
      calibratedLatencyMs: 0,
      retryCount: 0,
      usedSubdivisionAssist: true,
      useMic: false,
    });

    const timeline = engine.getActiveTimeline();
    // Locate a rest immediately followed by a playable attack (e.g. rest at end of measure -> beat 1 of next measure)
    const postRestIndex = timeline.findIndex(
      (ev, idx) =>
        idx > 0 &&
        ev.kind !== 'rest' &&
        !ev.isTiedContinuation &&
        timeline[idx - 1]?.kind === 'rest',
    );
    expect(postRestIndex).toBeGreaterThan(0);

    const internal = engine as unknown as { takeOriginPerfMs: number };

    // Test exact (0ms), slightly early (-45ms inside preceding rest tail), and slightly late (+45ms) on every post-rest attack
    for (const postRestOffsetMs of [0, -45, 45]) {
      await engine.startTake({
        exercise,
        modality: 'clap-read',
        tempoScale: 1,
        concertPitchHz: 442,
        metronomeEnabled: false,
        disappearingMetronome: false,
        locale: 'en',
        calibratedLatencyMs: 0,
        retryCount: 0,
        usedSubdivisionAssist: true,
        useMic: false,
      });

      const currentTimeline = engine.getActiveTimeline();
      let expectedCombo = 0;

      for (let i = 0; i < currentTimeline.length; i += 1) {
        const ev = currentTimeline[i];
        if (!ev || ev.kind === 'rest' || ev.isTiedContinuation) continue;
        const followsRest = i > 0 && currentTimeline[i - 1]?.kind === 'rest';
        const delta = followsRest ? postRestOffsetMs : 0;

        internal.takeOriginPerfMs = performance.now() - (ev.onsetMs + delta);
        engine.recordPadDown();
        expectedCombo += 1;

        const telemetry = engine.getTelemetry();
        expect(telemetry.lastPadFeedback).toBe('hit');
        expect(telemetry.comboCount).toBe(expectedCombo);

        internal.takeOriginPerfMs = performance.now() - (ev.onsetMs + delta + 40);
        engine.recordPadUp();
      }

      const scored = await engine.stopAndScoreTake();
      expect(scored).not.toBeNull();
      expect(scored?.maxCombo).toBe(expectedCombo);
      expect(scored?.diagnostics.restViolations).toBe(0);
      expect(scored?.diagnostics.accuracyScore).toBe(1);
    }

    // Confirm a clap right in the middle of a rest STILL triggers 'rest-error' and resets combo
    await engine.startTake({
      exercise,
      modality: 'clap-read',
      tempoScale: 1,
      concertPitchHz: 442,
      metronomeEnabled: false,
      disappearingMetronome: false,
      locale: 'en',
      calibratedLatencyMs: 0,
      retryCount: 0,
      usedSubdivisionAssist: true,
      useMic: false,
    });
    const freshTimeline = engine.getActiveTimeline();
    const firstAttack = freshTimeline.find((ev) => ev.kind !== 'rest' && !ev.isTiedContinuation);
    const firstRest = freshTimeline.find((ev) => ev.kind === 'rest');
    expect(firstAttack).toBeDefined();
    expect(firstRest).toBeDefined();
    if (!firstAttack || !firstRest) return;

    internal.takeOriginPerfMs = performance.now() - firstAttack.onsetMs;
    engine.recordPadDown();
    engine.recordPadUp();
    expect(engine.getTelemetry().comboCount).toBe(1);

    internal.takeOriginPerfMs = performance.now() - (firstRest.onsetMs + firstRest.durationMs / 2);
    engine.recordPadDown();
    engine.recordPadUp();
    expect(engine.getTelemetry().lastPadFeedback).toBe('rest-error');
    expect(engine.getTelemetry().comboCount).toBe(0);
    engine.stop();
  });

  it('uses Concert C (0 semitones) for harp and voice takes vs Concert Bb (-2) for trumpet takes', async () => {
    const engine = new PracticeSessionEngine(() => {});
    const pitchedExercise = PRISM_FANFARE_PACK.throughLines[0]?.stages[0]?.trumpetExercise;
    expect(pitchedExercise).toBeDefined();
    if (!pitchedExercise) return;

    // Trumpet take: written C4 (60) -> concert Bb3 (58)
    await engine.startTake({
      exercise: pitchedExercise,
      modality: 'trumpet-mic',
      instrument: 'trumpet',
      tempoScale: 1,
      concertPitchHz: 442,
      metronomeEnabled: false,
      disappearingMetronome: false,
      locale: 'en',
      calibratedLatencyMs: 0,
      retryCount: 0,
      usedSubdivisionAssist: true,
      useMic: false,
    });
    const trumpetNote = engine.getActiveTimeline().find((ev) => ev.kind === 'note');
    expect(trumpetNote?.writtenMidi).toBe(60);
    expect(trumpetNote?.concertMidi).toBe(58);
    engine.stop();

    // Harp take: written C4 (60) -> concert C4 (60)
    await engine.startTake({
      exercise: pitchedExercise,
      modality: 'trumpet-mic',
      instrument: 'harp',
      tempoScale: 1,
      concertPitchHz: 442,
      metronomeEnabled: false,
      disappearingMetronome: false,
      locale: 'en',
      calibratedLatencyMs: 0,
      retryCount: 0,
      usedSubdivisionAssist: true,
      useMic: false,
    });
    const harpNote = engine.getActiveTimeline().find((ev) => ev.kind === 'note');
    expect(harpNote?.writtenMidi).toBe(60);
    expect(harpNote?.concertMidi).toBe(60);
    engine.stop();

    // Voice take: written C4 (60) -> concert C4 (60)
    await engine.startTake({
      exercise: pitchedExercise,
      modality: 'trumpet-mic',
      instrument: 'voice',
      tempoScale: 1,
      concertPitchHz: 442,
      metronomeEnabled: false,
      disappearingMetronome: false,
      locale: 'en',
      calibratedLatencyMs: 0,
      retryCount: 0,
      usedSubdivisionAssist: true,
      useMic: false,
    });
    const voiceNote = engine.getActiveTimeline().find((ev) => ev.kind === 'note');
    expect(voiceNote?.writtenMidi).toBe(60);
    expect(voiceNote?.concertMidi).toBe(60);
    engine.stop();
  });
});
