import { gradeFromPerformance } from './fsrs';
import {
  BB_TRUMPET_TRANSPOSE_SEMITONES,
  centsBetweenFrequencies,
  concertMidiToFrequency,
  concertToWrittenMidi,
  DEFAULT_TUNING_HZ,
  frequencyToConcertMidi,
  getValveFingering,
  isSameHarmonicPartialGroup,
} from './transposition';
import type {
  DetectedOnset,
  DetectedPitchFrame,
  DiagnosticTag,
  FalseAttackReport,
  InstrumentId,
  NoteEvaluation,
  PracticeModality,
  ScoreTimelineEvent,
  SessionDiagnostics,
  ThroughLineStage,
} from './types';

export interface ScoringOptions {
  readonly exerciseId: string;
  readonly modality: PracticeModality;
  readonly stage: ThroughLineStage;
  readonly tempoRatio?: number;
  /** Effective tempo in BPM (used to scale onset windows proportionally to beat duration). */
  readonly tempoBpm?: number;
  /** Featured instrument (enables voice vibrato tolerance & harp post-attack pitch window). */
  readonly instrument?: InstrumentId;
  readonly a4ReferenceHz?: number;
  readonly transposeSemitones?: number;
  readonly recallLatencyMs?: number;
  readonly retryCount?: number;
  readonly usedSubdivisionAssist?: boolean;
}

export interface ToleranceWindow {
  readonly onsetMs: number;
  readonly cents: number;
}

/**
 * Beginner tolerance (Stage 1-3): ±75ms onset, ±35 cents (at 100 BPM baseline).
 * Advanced tolerance (Stage 4-5): ±40ms onset, ±20 cents (at 100 BPM baseline).
 * When `tempoBpm` is provided, onset tolerance scales smoothly with beat duration
 * so slow tempos aren't unfairly strict and fast tempos don't cross-match neighbors.
 * Voice adds +12 cents tolerance for natural child vocal vibrato.
 */
export function getToleranceWindow(
  stage: ThroughLineStage,
  tempoBpm?: number,
  instrument?: InstrumentId,
): ToleranceWindow {
  const baseOnset = stage <= 3 ? 75 : 40;
  const baseCents = stage <= 3 ? 35 : 20;
  const tempoScale =
    tempoBpm && Number.isFinite(tempoBpm) && tempoBpm > 0
      ? Math.max(0.75, Math.min(1.3, 100 / tempoBpm))
      : 1;
  const minOnset = stage <= 3 ? 50 : 32;
  const maxOnset = stage <= 3 ? 95 : 58;
  const onsetMs = Math.round(Math.max(minOnset, Math.min(maxOnset, baseOnset * tempoScale)));
  const cents = baseCents + (instrument === 'voice' ? 12 : 0);
  return { onsetMs, cents };
}

interface AlignmentMatch {
  readonly expectedIndex: number;
  readonly detectedIndex: number;
  readonly deltaMs: number;
}

/**
 * Deterministic Dynamic Time Warping (DTW) monotonic sequence aligner between
 * expected attack events and detected onsets.
 */
export function alignOnsetsDtw(
  expectedEvents: readonly ScoreTimelineEvent[],
  detectedOnsets: readonly DetectedOnset[],
  maxMatchWindowMs: number,
): {
  readonly matches: readonly AlignmentMatch[];
  readonly unmatchedDetectedIndices: readonly number[];
} {
  const n = expectedEvents.length;
  const m = detectedOnsets.length;
  if (n === 0) {
    return {
      matches: [],
      unmatchedDetectedIndices: detectedOnsets.map((_, idx) => idx),
    };
  }
  if (m === 0) {
    return { matches: [], unmatchedDetectedIndices: [] };
  }

  const skipExpectedPenalty = maxMatchWindowMs * 1.15;
  const skipDetectedPenalty = maxMatchWindowMs * 1.15;

  // dp[i][j] = min cost aligning first i expected events with first j detected onsets
  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    new Array<number>(m + 1).fill(Number.POSITIVE_INFINITY),
  );
  const back: ('match' | 'skip-exp' | 'skip-det')[][] = Array.from({ length: n + 1 }, () =>
    new Array<'match' | 'skip-exp' | 'skip-det'>(m + 1).fill('skip-exp'),
  );

  dp[0][0] = 0;
  for (let i = 1; i <= n; i += 1) {
    dp[i][0] = dp[i - 1][0] + skipExpectedPenalty;
    back[i][0] = 'skip-exp';
  }
  for (let j = 1; j <= m; j += 1) {
    dp[0][j] = dp[0][j - 1] + skipDetectedPenalty;
    back[0][j] = 'skip-det';
  }

  for (let i = 1; i <= n; i += 1) {
    for (let j = 1; j <= m; j += 1) {
      const absDelta = Math.abs(detectedOnsets[j - 1].onsetMs - expectedEvents[i - 1].onsetMs);
      const matchCost =
        absDelta <= maxMatchWindowMs ? dp[i - 1][j - 1] + absDelta : Number.POSITIVE_INFINITY;
      const skipExpCost = dp[i - 1][j] + skipExpectedPenalty;
      const skipDetCost = dp[i][j - 1] + skipDetectedPenalty;

      if (matchCost <= skipExpCost && matchCost <= skipDetCost) {
        dp[i][j] = matchCost;
        back[i][j] = 'match';
      } else if (skipExpCost <= skipDetCost) {
        dp[i][j] = skipExpCost;
        back[i][j] = 'skip-exp';
      } else {
        dp[i][j] = skipDetCost;
        back[i][j] = 'skip-det';
      }
    }
  }

  const matches: AlignmentMatch[] = [];
  const matchedDetected = new Set<number>();
  let i = n;
  let j = m;

  while (i > 0 || j > 0) {
    const step = back[i][j];
    if (i > 0 && j > 0 && step === 'match') {
      const deltaMs = detectedOnsets[j - 1].onsetMs - expectedEvents[i - 1].onsetMs;
      matches.push({ expectedIndex: i - 1, detectedIndex: j - 1, deltaMs });
      matchedDetected.add(j - 1);
      i -= 1;
      j -= 1;
    } else if (i > 0 && (j === 0 || step === 'skip-exp')) {
      i -= 1;
    } else {
      j -= 1;
    }
  }

  matches.reverse();
  const unmatchedDetectedIndices: number[] = [];
  for (let idx = 0; idx < m; idx += 1) {
    if (!matchedDetected.has(idx)) unmatchedDetectedIndices.push(idx);
  }

  return { matches, unmatchedDetectedIndices };
}

function summarizePitchForWindow(
  frames: readonly DetectedPitchFrame[],
  startMs: number,
  endMs: number,
  targetConcertMidi: number,
  a4ReferenceHz: number,
): {
  readonly detectedConcertMidi: number;
  readonly centsMean: number;
  readonly sustainedRatio: number;
} | null {
  const windowFrames = frames.filter(
    (f): f is DetectedPitchFrame & { readonly f0Hz: number } =>
      f.timeMs >= startMs && f.timeMs <= endMs && f.f0Hz !== null && f.clarity >= 0.85,
  );
  if (windowFrames.length === 0) return null;

  const targetHz = concertMidiToFrequency(targetConcertMidi, a4ReferenceHz);
  const midiSamples = windowFrames.map((f) => frequencyToConcertMidi(f.f0Hz, a4ReferenceHz));
  const sortedMidi = [...midiSamples].sort((a, b) => a - b);
  const medianMidi = sortedMidi[Math.floor(sortedMidi.length / 2)];
  const roundedConcertMidi = Math.round(medianMidi);

  const centsSamples = windowFrames.map((f) => centsBetweenFrequencies(f.f0Hz, targetHz));
  const centsMean = centsSamples.reduce((sum, c) => sum + c, 0) / Math.max(1, centsSamples.length);

  const firstTime = windowFrames[0].timeMs;
  const lastTime = windowFrames[windowFrames.length - 1].timeMs;
  const expectedDur = Math.max(1, endMs - startMs);
  const sustainedRatio = Math.min(1.5, Math.max(0, (lastTime - firstTime + 10) / expectedDur));

  return {
    detectedConcertMidi: roundedConcertMidi,
    centsMean: Math.round(centsMean * 10) / 10,
    sustainedRatio: Math.round(sustainedRatio * 100) / 100,
  };
}

/**
 * Evaluate a full performance take (Clap & Read, Sustain Pad, Silent Valve, or Trumpet Mic)
 * against a `ScoreTimelineEvent[]` using DTW alignment and deterministic dual-pillar rules.
 */
export function evaluateTake(
  timeline: readonly ScoreTimelineEvent[],
  detectedOnsets: readonly DetectedOnset[],
  pitchFrames: readonly DetectedPitchFrame[],
  options: ScoringOptions,
): SessionDiagnostics {
  const {
    exerciseId,
    modality,
    stage,
    tempoRatio = 1,
    tempoBpm,
    instrument = 'trumpet',
    a4ReferenceHz = DEFAULT_TUNING_HZ,
    transposeSemitones = BB_TRUMPET_TRANSPOSE_SEMITONES,
    recallLatencyMs,
    retryCount = 0,
    usedSubdivisionAssist = false,
  } = options;

  const tolerance = getToleranceWindow(stage, tempoBpm, instrument);
  const maxMatchWindowMs = Math.max(tolerance.onsetMs * 2.5, 180);

  // Expected attack events exclude rests and tied continuations (which must NOT be re-attacked).
  const expectedAttacks = timeline.filter((ev) => ev.kind !== 'rest' && !ev.isTiedContinuation);
  const forbiddenEvents = timeline.filter((ev) => ev.kind === 'rest' || ev.isTiedContinuation);

  // Compute total tied duration for each attack event (summing any contiguous tied continuations).
  const effectiveDurationMsById = new Map<string, number>();
  for (let i = 0; i < timeline.length; i += 1) {
    const ev = timeline[i];
    if (ev.kind === 'rest' || ev.isTiedContinuation) continue;
    let totalDur = ev.durationMs;
    let k = i + 1;
    while (k < timeline.length && timeline[k].isTiedContinuation) {
      totalDur += timeline[k].durationMs;
      k += 1;
    }
    effectiveDurationMsById.set(ev.id, totalDur);
  }

  const { matches, unmatchedDetectedIndices } = alignOnsetsDtw(
    expectedAttacks,
    detectedOnsets,
    maxMatchWindowMs,
  );

  const matchByExpectedIndex = new Map<number, AlignmentMatch>();
  for (const m of matches) {
    matchByExpectedIndex.set(m.expectedIndex, m);
  }

  const falseAttacks: FalseAttackReport[] = [];
  let restViolations = 0;
  let tieViolations = 0;

  // Classify unmatched detected onsets against rests and tied continuations.
  for (const detIdx of unmatchedDetectedIndices) {
    const onset = detectedOnsets[detIdx];
    const hitForbidden = forbiddenEvents.find((ev) => {
      const margin = ev.kind === 'rest' ? 35 : 60;
      return (
        onset.onsetMs >= ev.onsetMs - margin && onset.onsetMs <= ev.onsetMs + ev.durationMs - 20
      );
    });
    if (hitForbidden) {
      const reason = hitForbidden.kind === 'rest' ? 'rest' : 'tie';
      if (reason === 'rest') restViolations += 1;
      else tieViolations += 1;
      falseAttacks.push({
        onsetMs: onset.onsetMs,
        eventId: hitForbidden.id,
        measureIndex: hitForbidden.measureIndex,
        reason,
      });
    }
  }

  const evaluations: NoteEvaluation[] = [];
  const allTags = new Set<DiagnosticTag>();
  const silentBarDeltas: number[] = [];
  const softVelocities: number[] = [];
  const loudVelocities: number[] = [];
  const absOnsetErrors: number[] = [];
  const centsOffsets: number[] = [];
  const measureErrorCounts = new Map<number, number>();

  let rhythmHits = 0;
  let pitchEvaluatedCount = 0;
  let pitchHits = 0;

  const recordMeasureError = (measureIndex: number): void => {
    measureErrorCounts.set(measureIndex, (measureErrorCounts.get(measureIndex) ?? 0) + 1);
  };

  for (let i = 0; i < expectedAttacks.length; i += 1) {
    const ev = expectedAttacks[i];
    const match = matchByExpectedIndex.get(i);
    const noteTags: DiagnosticTag[] = [];

    if (!match) {
      noteTags.push('missed-note');
      allTags.add('missed-note');
      recordMeasureError(ev.measureIndex);
      evaluations.push({
        eventId: ev.id,
        expected: ev,
        status: 'missed',
        tags: noteTags,
      });
      continue;
    }

    const det = detectedOnsets[match.detectedIndex];
    const deltaMs = Math.round(match.deltaMs * 10) / 10;
    const absDelta = Math.abs(deltaMs);
    absOnsetErrors.push(absDelta);

    if (ev.isSilentMetronomeBar) {
      silentBarDeltas.push(deltaMs);
    }

    if (det.normalizedVelocity !== undefined) {
      if (ev.dynamic === 'p' || ev.dynamic === 'pp' || ev.dynamic === 'mp') {
        softVelocities.push(det.normalizedVelocity);
      } else if (
        ev.dynamic === 'f' ||
        ev.dynamic === 'ff' ||
        ev.articulation === 'accent' ||
        ev.articulation === 'marcato'
      ) {
        loudVelocities.push(det.normalizedVelocity);
      }
    }

    const rhythmInWindow = absDelta <= tolerance.onsetMs;
    if (rhythmInWindow) rhythmHits += 1;
    else recordMeasureError(ev.measureIndex);

    // Check Sustain-Pad hold duration when releaseMs/durationMs is available.
    const expectedTotalDurMs = effectiveDurationMsById.get(ev.id) ?? ev.durationMs;
    let durationRatio: number | undefined;
    if (det.source === 'sustain-pad' && det.durationMs !== undefined && expectedTotalDurMs > 0) {
      durationRatio = Math.round((det.durationMs / expectedTotalDurMs) * 100) / 100;
      if (durationRatio < 0.72) {
        noteTags.push('hold-duration-short');
        allTags.add('hold-duration-short');
        recordMeasureError(ev.measureIndex);
      } else if (durationRatio > 1.32) {
        noteTags.push('hold-duration-long');
        allTags.add('hold-duration-long');
        recordMeasureError(ev.measureIndex);
      }
    }

    let status: NoteEvaluation['status'] = rhythmInWindow
      ? 'correct'
      : deltaMs < 0
        ? 'early'
        : 'late';

    let detectedConcertMidi: number | undefined;
    let centsMean: number | undefined;

    // Acoustic pitch evaluation when pitched note + mic modality + frames available.
    if (
      modality === 'trumpet-mic' &&
      ev.kind === 'note' &&
      ev.concertMidi !== undefined &&
      ev.writtenMidi !== undefined
    ) {
      pitchEvaluatedCount += 1;
      const windowStartMs = det.onsetMs + (instrument === 'harp' ? 25 : 15);
      const windowEndMs =
        instrument === 'harp'
          ? Math.min(det.onsetMs + expectedTotalDurMs, det.onsetMs + 220)
          : det.onsetMs + expectedTotalDurMs;
      const pitchInfo = summarizePitchForWindow(
        pitchFrames,
        windowStartMs,
        Math.max(windowStartMs + 40, windowEndMs),
        ev.concertMidi,
        a4ReferenceHz,
      );

      if (pitchInfo) {
        detectedConcertMidi = pitchInfo.detectedConcertMidi;
        centsMean = pitchInfo.centsMean;
        durationRatio = durationRatio ?? pitchInfo.sustainedRatio;

        const detectedWrittenMidi = concertToWrittenMidi(detectedConcertMidi, transposeSemitones);

        if (detectedConcertMidi === ev.concertMidi) {
          centsOffsets.push(centsMean);
          // Flag 1-3 D4 sharp tendency specifically on B♭ trumpet whenever > +18 cents sharp.
          if (instrument === 'trumpet' && ev.writtenMidi === 62 && centsMean > 18) {
            noteTags.push('d4-1-3-sharp-tendency');
            allTags.add('d4-1-3-sharp-tendency');
          }
          if (Math.abs(centsMean) <= tolerance.cents) {
            pitchHits += 1;
          } else {
            recordMeasureError(ev.measureIndex);
          }
        } else {
          status = 'wrong-pitch';
          recordMeasureError(ev.measureIndex);
          // Check in-bar accidental slip (1 semitone off on an accidental note)
          if (
            ev.inBarAccidental !== undefined &&
            Math.abs(detectedWrittenMidi - ev.writtenMidi) === 1
          ) {
            noteTags.push('in-bar-accidental-slip');
            allTags.add('in-bar-accidental-slip');
          } else if (
            instrument === 'trumpet' &&
            isSameHarmonicPartialGroup(ev.writtenMidi, detectedWrittenMidi)
          ) {
            noteTags.push('wrong-harmonic-partial');
            allTags.add('wrong-harmonic-partial');
          }
        }

        // Check early breath cut on longer sustained notes (>= 1.5 beats; harps naturally decay)
        if (instrument !== 'harp' && ev.durationBeats >= 1.5 && pitchInfo.sustainedRatio < 0.65) {
          noteTags.push('early-breath-cut');
          allTags.add('early-breath-cut');
          recordMeasureError(ev.measureIndex);
        }
      } else {
        status = 'wrong-pitch';
        recordMeasureError(ev.measureIndex);
      }
    } else if (modality === 'silent-valve' && ev.kind === 'note' && ev.writtenMidi !== undefined) {
      // Quiet Tap Mode: score direct note tap (Harp / Voice) or piston valve combo (Trumpet, ignoring partial)
      if (det.tappedWrittenMidi !== undefined) {
        pitchEvaluatedCount += 1;
        detectedConcertMidi = det.tappedWrittenMidi + transposeSemitones;
        if (det.tappedWrittenMidi === ev.writtenMidi) {
          pitchHits += 1;
        } else {
          status = 'wrong-pitch';
          recordMeasureError(ev.measureIndex);
        }
      } else if (det.pressedValves !== undefined && instrument === 'trumpet') {
        const expectedFingering = getValveFingering(ev.writtenMidi);
        if (expectedFingering) {
          pitchEvaluatedCount += 1;
          const actualSorted = [...det.pressedValves].sort((a, b) => a - b).join('-');
          const expectedSorted = [...expectedFingering.valves].sort((a, b) => a - b).join('-');
          if (actualSorted === expectedSorted) {
            pitchHits += 1;
          } else {
            status = 'wrong-pitch';
            recordMeasureError(ev.measureIndex);
          }
        }
      }
    }

    evaluations.push({
      eventId: ev.id,
      expected: ev,
      status,
      matchedOnsetMs: det.onsetMs,
      onsetDeltaMs: deltaMs,
      durationRatio,
      detectedConcertMidi,
      centsMean,
      velocityRatio: det.normalizedVelocity,
      tags: noteTags,
    });
  }

  // Add rest / tie violation tags and evaluations
  if (restViolations > 0) {
    allTags.add('clapped-during-rest');
    for (const fa of falseAttacks) {
      if (fa.reason === 'rest') {
        recordMeasureError(fa.measureIndex);
        const ev = timeline.find((e) => e.id === fa.eventId);
        if (ev) {
          evaluations.push({
            eventId: ev.id,
            expected: ev,
            status: 'false-attack',
            matchedOnsetMs: fa.onsetMs,
            tags: ['clapped-during-rest'],
          });
        }
      }
    }
  } else if (timeline.some((e) => e.kind === 'rest')) {
    allTags.add('clean-rests');
  }

  if (tieViolations > 0) {
    allTags.add('reclapped-tied-note');
    for (const fa of falseAttacks) {
      if (fa.reason === 'tie') {
        recordMeasureError(fa.measureIndex);
        const ev = timeline.find((e) => e.id === fa.eventId);
        if (ev) {
          evaluations.push({
            eventId: ev.id,
            expected: ev,
            status: 'false-attack',
            matchedOnsetMs: fa.onsetMs,
            tags: ['reclapped-tied-note'],
          });
        }
      }
    }
  }

  // Rule: Compressed Dotted Rhythm (e.g. dotted-quarter + eighth compressed from 3:1 toward 2:1 triplet)
  for (let i = 0; i < expectedAttacks.length - 1; i += 1) {
    const curr = expectedAttacks[i];
    const next = expectedAttacks[i + 1];
    if (!curr.dotted || curr.durationBeats <= next.durationBeats) continue;
    const mCurr = matchByExpectedIndex.get(i);
    const mNext = matchByExpectedIndex.get(i + 1);
    if (!mCurr || !mNext) continue;

    const expectedIoi = next.onsetMs - curr.onsetMs;
    const actualIoi =
      detectedOnsets[mNext.detectedIndex].onsetMs - detectedOnsets[mCurr.detectedIndex].onsetMs;
    if (expectedIoi > 0 && actualIoi / expectedIoi < 0.84) {
      allTags.add('compressed-dotted-rhythm');
      recordMeasureError(curr.measureIndex);
    }
  }

  // Rule: Rushing or dragging during Disappearing-Metronome silent bars
  if (silentBarDeltas.length >= 2) {
    const meanSilentDelta = silentBarDeltas.reduce((sum, d) => sum + d, 0) / silentBarDeltas.length;
    if (meanSilentDelta < -35) {
      allTags.add('rushing-silent-bar');
    } else if (meanSilentDelta > 45) {
      allTags.add('dragging-silent-bar');
    }
  }

  // Rule: Dynamic clap contrast (p vs f / accent)
  if (softVelocities.length > 0 && loudVelocities.length > 0) {
    const meanSoft = softVelocities.reduce((s, v) => s + v, 0) / softVelocities.length;
    const meanLoud = loudVelocities.reduce((s, v) => s + v, 0) / loudVelocities.length;
    if (meanLoud - meanSoft < 0.25) {
      allTags.add('flat-dynamic-contrast');
    }
  }

  const rhythmAccuracy =
    expectedAttacks.length > 0
      ? Math.max(0, (rhythmHits - 0.5 * (restViolations + tieViolations)) / expectedAttacks.length)
      : 1;
  const pitchAccuracy = pitchEvaluatedCount > 0 ? pitchHits / pitchEvaluatedCount : null;

  const accuracyScore =
    pitchAccuracy !== null
      ? Math.round((rhythmAccuracy * 0.5 + pitchAccuracy * 0.5) * 1000) / 1000
      : Math.round(rhythmAccuracy * 1000) / 1000;

  const meanAbsOnsetErrorMs =
    absOnsetErrors.length > 0
      ? Math.round((absOnsetErrors.reduce((s, e) => s + e, 0) / absOnsetErrors.length) * 10) / 10
      : 0;

  const meanCentsOffset =
    centsOffsets.length > 0
      ? Math.round((centsOffsets.reduce((s, c) => s + c, 0) / centsOffsets.length) * 10) / 10
      : null;

  if (rhythmAccuracy >= 0.9 && meanAbsOnsetErrorMs <= tolerance.onsetMs * 0.6) {
    allTags.add('steady-pulse');
  }
  if (pitchAccuracy !== null && pitchAccuracy >= 0.9) {
    allTags.add('centered-pitch');
  }

  const issuePriority: readonly DiagnosticTag[] = [
    'clapped-during-rest',
    'reclapped-tied-note',
    'wrong-harmonic-partial',
    'in-bar-accidental-slip',
    'd4-1-3-sharp-tendency',
    'compressed-dotted-rhythm',
    'rushing-silent-bar',
    'dragging-silent-bar',
    'hold-duration-short',
    'hold-duration-long',
    'early-breath-cut',
    'flat-dynamic-contrast',
    'missed-note',
  ];

  const primaryIssue = issuePriority.find((tag) => allTags.has(tag)) ?? null;

  const suggestedRating = gradeFromPerformance({
    accuracyScore,
    tempoRatio,
    restViolations,
    tieViolations,
    recallLatencyMs,
    retryCount,
    usedSubdivisionAssist,
  });

  let repairMeasureIndex: number | null = null;
  let maxErr = 0;
  for (const [mIdx, count] of measureErrorCounts.entries()) {
    if (count > maxErr) {
      maxErr = count;
      repairMeasureIndex = mIdx;
    }
  }

  return {
    exerciseId,
    modality,
    stage,
    tempoRatio,
    accuracyScore,
    rhythmAccuracy: Math.round(rhythmAccuracy * 1000) / 1000,
    pitchAccuracy: pitchAccuracy !== null ? Math.round(pitchAccuracy * 1000) / 1000 : null,
    restViolations,
    tieViolations,
    meanAbsOnsetErrorMs,
    meanCentsOffset,
    recallLatencyMs,
    evaluations,
    falseAttacks,
    tags: Array.from(allTags),
    primaryIssue,
    suggestedRating,
    needsMicroRepair: suggestedRating === 1,
    repairMeasureIndex: suggestedRating === 1 ? repairMeasureIndex : null,
  };
}
