import {
  BB_TRUMPET_TRANSPOSE_SEMITONES,
  parsePitchName,
  writtenToConcertMidi,
} from './transposition';
import type {
  ArticulationKind,
  DisappearingMetronomeConfig,
  DynamicLevel,
  MeterSignature,
  ScoreTimelineEvent,
  TieRole,
} from './types';

export type NavMarkerKind = 'segno' | 'coda' | 'fine' | 'to-coda';
export type NavJumpKind =
  'dc' | 'dc-al-fine' | 'dc-al-coda' | 'ds' | 'ds-al-fine' | 'ds-al-coda' | 'to-coda' | 'fine';

export interface ParsedMeasureEvent {
  readonly kind: 'note' | 'rhythm' | 'rest';
  readonly durationName: string;
  readonly durationBeats: number;
  readonly dots: number;
  readonly writtenPitch?: string;
  readonly tie: TieRole;
  readonly tuplet?: {
    readonly actual: number;
    readonly normal: number;
  };
  readonly dynamic?: DynamicLevel;
  readonly articulation?: ArticulationKind;
  readonly accidental?: 'sharp' | 'flat' | 'natural';
}

export interface ParsedMeasure {
  readonly index: number;
  readonly events: readonly ParsedMeasureEvent[];
  readonly totalBeats: number;
  readonly repeatStart: boolean;
  readonly repeatEnd: boolean;
  readonly repeatCount: number;
  readonly ending: number | null;
  readonly navMarker: NavMarkerKind | null;
  readonly navJump: NavJumpKind | null;
  readonly isPickup: boolean;
}

export interface ParsedScore {
  readonly notation: 'rhythm' | 'treble';
  readonly key: string;
  readonly meter: MeterSignature;
  readonly tempoBpm: number;
  readonly measures: readonly ParsedMeasure[];
}

const DURATION_TO_QUARTER_BEATS: Readonly<Record<string, number>> = {
  whole: 4,
  '1': 4,
  w: 4,
  half: 2,
  '2': 2,
  h: 2,
  quarter: 1,
  '4': 1,
  q: 1,
  eighth: 0.5,
  '8': 0.5,
  sixteenth: 0.25,
  '16': 0.25,
  '32nd': 0.125,
  '32': 0.125,
};

/** Compute rational duration in quarter-note beats from duration name, dot count, and optional tuplet ratio. */
export function durationToQuarterBeats(
  durationName: string,
  dots = 0,
  tuplet?: { readonly actual: number; readonly normal: number },
): number {
  const normalized = durationName.trim().toLowerCase();
  const base = DURATION_TO_QUARTER_BEATS[normalized];
  if (base === undefined) {
    throw new Error(`Unsupported duration value: "${durationName}"`);
  }
  let dottedMultiplier = 1;
  let add = 0.5;
  for (let i = 0; i < dots; i += 1) {
    dottedMultiplier += add;
    add /= 2;
  }
  let total = base * dottedMultiplier;
  if (tuplet && tuplet.actual > 0 && tuplet.normal > 0) {
    total = (total * tuplet.normal) / tuplet.actual;
  }
  return Math.round(total * 1_000_000) / 1_000_000;
}

/** Expected total quarter-note beats for a given meter signature. */
export function meterQuarterBeats(meter: MeterSignature): number {
  return (meter.beats * 4) / meter.beatType;
}

function parseAttributes(rawAttrs: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z0-9_-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const match of rawAttrs.matchAll(attrRegex)) {
    const key = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? 'true';
    attrs[key] = val;
  }
  return attrs;
}

function getAttr(attrs: Record<string, string>, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const val = attrs[key.toLowerCase()];
    if (val !== undefined) return val;
  }
  return undefined;
}

function hasBoolAttr(attrs: Record<string, string>, ...keys: string[]): boolean {
  const val = getAttr(attrs, ...keys);
  return val !== undefined && val !== 'false' && val !== '0';
}

function parseMeterString(raw: string | undefined): MeterSignature {
  if (!raw) return { beats: 4, beatType: 4 };
  const parts = raw.trim().split('/');
  if (parts.length !== 2) return { beats: 4, beatType: 4 };
  const beats = Number(parts[0]);
  const beatType = Number(parts[1]);
  if (Number.isFinite(beats) && beats > 0 && (beatType === 2 || beatType === 4 || beatType === 8)) {
    return { beats, beatType };
  }
  return { beats: 4, beatType: 4 };
}

function normalizeNavMarker(raw: string | undefined): NavMarkerKind | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase().replace(/\s+/g, '-');
  if (v === 'segno') return 'segno';
  if (v === 'coda') return 'coda';
  if (v === 'fine') return 'fine';
  if (v === 'to-coda' || v === 'tocoda') return 'to-coda';
  return null;
}

function normalizeNavJump(raw: string | undefined): NavJumpKind | null {
  if (!raw) return null;
  const v = raw
    .trim()
    .toLowerCase()
    .replace(/[.\s]+/g, '-');
  if (v.includes('ds') && v.includes('coda')) return 'ds-al-coda';
  if (v.includes('ds') && v.includes('fine')) return 'ds-al-fine';
  if (v === 'ds' || v === 'd-s') return 'ds';
  if (v.includes('dc') && v.includes('coda')) return 'dc-al-coda';
  if (v.includes('dc') && v.includes('fine')) return 'dc-al-fine';
  if (v === 'dc' || v === 'd-c') return 'dc';
  if (v === 'to-coda' || v === 'tocoda') return 'to-coda';
  if (v === 'fine') return 'fine';
  return null;
}

function normalizeTie(raw: string | undefined): TieRole {
  if (!raw) return 'none';
  const v = raw.trim().toLowerCase();
  if (v === 'start' || v === 'continue' || v === 'end') return v;
  return 'none';
}

function normalizeDynamic(raw: string | undefined): DynamicLevel | undefined {
  if (!raw) return undefined;
  const v = raw.trim().toLowerCase();
  if (v === 'pp' || v === 'p' || v === 'mp' || v === 'mf' || v === 'f' || v === 'ff') {
    return v;
  }
  return undefined;
}

function normalizeArticulation(raw: string | undefined): ArticulationKind | undefined {
  if (!raw) return undefined;
  const v = raw.trim().toLowerCase();
  if (v === 'accent' || v === 'staccato' || v === 'tenuto' || v === 'marcato') {
    return v;
  }
  return undefined;
}

function parseEventsInsideMeasure(measureInnerHtml: string): ParsedMeasureEvent[] {
  const events: ParsedMeasureEvent[] = [];
  const tokenRegex = /<(\/?)([a-zA-Z0-9-]+)([^>]*)>/g;
  let currentTuplet: { readonly actual: number; readonly normal: number } | undefined;
  let currentDynamic: DynamicLevel | undefined;
  let pendingArticulation: ArticulationKind | undefined;
  for (const match of measureInnerHtml.matchAll(tokenRegex)) {
    const isClosing = match[1] === '/';
    const tag = match[2].toLowerCase();
    const attrs = isClosing ? {} : parseAttributes(match[3] ?? '');

    if (tag === 'music-tuplet') {
      if (isClosing) {
        currentTuplet = undefined;
      } else {
        const actual = Number(getAttr(attrs, 'actual', 'num-notes', 'numnotes') ?? '3');
        const normal = Number(getAttr(attrs, 'normal', 'notes-occupied', 'notesoccupied') ?? '2');
        currentTuplet = {
          actual: Number.isFinite(actual) && actual > 0 ? actual : 3,
          normal: Number.isFinite(normal) && normal > 0 ? normal : 2,
        };
      }
      continue;
    }

    if (isClosing) continue;

    if (tag === 'music-dynamics') {
      const dyn = normalizeDynamic(getAttr(attrs, 'value', 'level', 'marking', 'type'));
      if (dyn) currentDynamic = dyn;
      continue;
    }

    if (tag === 'music-articulation') {
      const art = normalizeArticulation(getAttr(attrs, 'type', 'value'));
      if (art) {
        // Attach to immediately preceding event if nested inside a note/rhythm, otherwise apply to next event.
        if (
          events.length > 0 &&
          measureInnerHtml.slice(0, match.index).lastIndexOf('<music-note') >
            measureInnerHtml.slice(0, match.index).lastIndexOf('</music-note')
        ) {
          const prev = events[events.length - 1];
          events[events.length - 1] = { ...prev, articulation: art };
        } else if (
          events.length > 0 &&
          measureInnerHtml.slice(0, match.index).lastIndexOf('<music-rhythm') >
            measureInnerHtml.slice(0, match.index).lastIndexOf('</music-rhythm')
        ) {
          const prev = events[events.length - 1];
          events[events.length - 1] = { ...prev, articulation: art };
        } else {
          pendingArticulation = art;
        }
      }
      continue;
    }

    if (tag === 'music-note' || tag === 'music-rhythm' || tag === 'music-rest') {
      const durationName = getAttr(attrs, 'duration') ?? 'quarter';
      const dotsAttr = getAttr(attrs, 'dots', 'dot');
      const dots =
        dotsAttr === 'true'
          ? 1
          : dotsAttr !== undefined && Number.isFinite(Number(dotsAttr))
            ? Number(dotsAttr)
            : 0;
      const durationBeats = durationToQuarterBeats(durationName, dots, currentTuplet);
      const writtenPitch = tag === 'music-note' ? getAttr(attrs, 'pitch') : undefined;
      const tie = normalizeTie(getAttr(attrs, 'tie'));
      const dynOverride = normalizeDynamic(getAttr(attrs, 'dynamic', 'dynamics'));
      const artOverride = normalizeArticulation(getAttr(attrs, 'articulation'));
      const accRaw = getAttr(attrs, 'accidental');
      const accidental =
        accRaw === 'sharp' || accRaw === 'flat' || accRaw === 'natural' ? accRaw : undefined;

      events.push({
        kind: tag === 'music-note' ? 'note' : tag === 'music-rhythm' ? 'rhythm' : 'rest',
        durationName,
        durationBeats,
        dots,
        writtenPitch,
        tie,
        tuplet: currentTuplet,
        dynamic: dynOverride ?? currentDynamic,
        articulation: artOverride ?? pendingArticulation,
        accidental,
      });
      pendingArticulation = undefined;
    }
  }

  return events;
}

/**
 * Pure, DOM-free parser for declarative `<music-staff>...</music-staff>` HTML markup.
 * Works identically in Node SSR, Web Workers, and browsers.
 */
export function parseScoreHtml(scoreHtml: string): ParsedScore {
  const staffMatch = /<music-staff([^>]*)>/i.exec(scoreHtml);
  const staffAttrs = staffMatch ? parseAttributes(staffMatch[1] ?? '') : {};

  const notation: 'rhythm' | 'treble' =
    getAttr(staffAttrs, 'notation')?.toLowerCase() === 'rhythm' ? 'rhythm' : 'treble';
  const key = getAttr(staffAttrs, 'key') ?? 'C';
  const meter = parseMeterString(getAttr(staffAttrs, 'time', 'meter'));
  const tempoAttr = Number(getAttr(staffAttrs, 'tempo', 'bpm') ?? '100');
  const tempoBpm = Number.isFinite(tempoAttr) && tempoAttr > 0 ? tempoAttr : 100;

  const measures: ParsedMeasure[] = [];
  const measureRegex = /<music-measure([^>]*)>([\s\S]*?)<\/music-measure>/gi;
  let index = 0;

  for (const mMatch of scoreHtml.matchAll(measureRegex)) {
    const mAttrs = parseAttributes(mMatch[1] ?? '');
    const innerHtml = mMatch[2] ?? '';
    const events = parseEventsInsideMeasure(innerHtml);
    const totalBeats =
      Math.round(events.reduce((sum, ev) => sum + ev.durationBeats, 0) * 1_000_000) / 1_000_000;

    const repeatCountRaw = Number(getAttr(mAttrs, 'repeat-count', 'repeatcount') ?? '2');
    const endingRaw = getAttr(mAttrs, 'ending', 'volta');
    const endingNum = endingRaw !== undefined ? Number(endingRaw) : null;
    const endBar = getAttr(mAttrs, 'end-bar', 'endbar')?.trim().toLowerCase();

    measures.push({
      index,
      events,
      totalBeats,
      repeatStart: hasBoolAttr(mAttrs, 'repeat-start', 'repeatstart'),
      repeatEnd: hasBoolAttr(mAttrs, 'repeat-end', 'repeatend') || endBar === 'repeat-end',
      repeatCount: Number.isFinite(repeatCountRaw) && repeatCountRaw >= 2 ? repeatCountRaw : 2,
      ending: endingNum !== null && Number.isFinite(endingNum) ? endingNum : null,
      navMarker: normalizeNavMarker(getAttr(mAttrs, 'nav-marker', 'navmarker')),
      navJump: normalizeNavJump(getAttr(mAttrs, 'nav-jump', 'navjump')),
      isPickup: hasBoolAttr(mAttrs, 'pickup', 'anacrusis'),
    });
    index += 1;
  }

  return {
    notation,
    key,
    meter,
    tempoBpm,
    measures,
  };
}

export interface RoadmapMeasureNode {
  readonly index: number;
  readonly repeatStart?: boolean;
  readonly repeatEnd?: boolean;
  readonly repeatCount?: number;
  readonly ending?: number | null;
  readonly navMarker?: NavMarkerKind | null;
  readonly navJump?: NavJumpKind | null;
}

/**
 * Expand a score's measure roadmap into the exact performed sequence of 0-based measure indices.
 * Supports:
 * - Repeat barlines (`repeatStart` / `repeatEnd` / `repeatCount`)
 * - 1st / 2nd (and Nth) volta endings (`ending="1"`, `"2"`)
 * - `D.S. al Coda`, `D.S. al Fine`, `D.C. al Coda`, `D.C. al Fine`, `Fine`, `Segno`, `To Coda`, `Coda`
 */
export function expandScoreRoadmap(
  measures: readonly RoadmapMeasureNode[],
  maxExpandedMeasures = 256,
): readonly number[] {
  if (measures.length === 0) return [];

  const segnoIndex = measures.findIndex((m) => m.navMarker === 'segno');
  const codaIndex = measures.findIndex((m) => m.navMarker === 'coda');

  const result: number[] = [];
  const repeatPassCount = new Map<number, number>();
  let activeRepeatStart = 0;
  let currentPass = 1;
  let inDaSegnoOrCapo = false;
  let dsJumpUsed = false;
  let i = 0;

  while (i < measures.length && result.length < maxExpandedMeasures) {
    const m = measures[i];

    if (m.repeatStart) {
      if (activeRepeatStart !== i) {
        activeRepeatStart = i;
        currentPass = 1;
      }
    }

    // Handle volta endings: skip measures tagged for a different pass number.
    if (m.ending !== null && m.ending !== undefined && !inDaSegnoOrCapo) {
      if (m.ending !== currentPass) {
        i += 1;
        continue;
      }
    }

    // Skip coda section during the initial pass before D.S. / D.C. jump unless we jumped into it.
    if (
      m.navMarker === 'coda' &&
      !inDaSegnoOrCapo &&
      dsJumpUsed === false &&
      measures.some((x) => x.navJump === 'ds-al-coda' || x.navJump === 'dc-al-coda')
    ) {
      i += 1;
      continue;
    }

    result.push(m.index);

    // Check Fine stop when returning via D.S. al Fine / D.C. al Fine
    if (inDaSegnoOrCapo && (m.navMarker === 'fine' || m.navJump === 'fine')) {
      break;
    }

    // Check To Coda jump during D.S. al Coda / D.C. al Coda return
    if (
      inDaSegnoOrCapo &&
      (m.navMarker === 'to-coda' || m.navJump === 'to-coda') &&
      codaIndex >= 0
    ) {
      i = codaIndex;
      continue;
    }

    // Check repeat end (only on initial pass, not during D.S./D.C. return)
    if (m.repeatEnd && !inDaSegnoOrCapo) {
      const targetPasses = m.repeatCount ?? 2;
      const donePasses = (repeatPassCount.get(i) ?? 0) + 1;
      repeatPassCount.set(i, donePasses);
      if (donePasses < targetPasses) {
        currentPass = donePasses + 1;
        i = activeRepeatStart;
        continue;
      } else {
        currentPass = 1;
      }
    }

    // Check D.S. / D.C. jumps
    if (
      !dsJumpUsed &&
      (m.navJump === 'ds' ||
        m.navJump === 'ds-al-coda' ||
        m.navJump === 'ds-al-fine' ||
        m.navJump === 'dc' ||
        m.navJump === 'dc-al-coda' ||
        m.navJump === 'dc-al-fine')
    ) {
      dsJumpUsed = true;
      inDaSegnoOrCapo = true;
      currentPass = 1;
      if (m.navJump === 'ds' || m.navJump === 'ds-al-coda' || m.navJump === 'ds-al-fine') {
        i = Math.max(segnoIndex, 0);
      } else {
        i = 0;
      }
      continue;
    }

    i += 1;
  }

  return result;
}

export interface TimelineBuildOptions {
  readonly tempoBpm?: number;
  readonly transposeSemitones?: number;
  readonly disappearingMetronome?: DisappearingMetronomeConfig;
}

function isSilentBar(expandedMeasureIndex: number, config?: DisappearingMetronomeConfig): boolean {
  if (!config || config.silentBars <= 0) return false;
  const startAt = config.startSilentAtMeasure ?? config.audibleBars;
  if (expandedMeasureIndex < startAt) return false;
  const cycle = config.audibleBars + config.silentBars;
  if (cycle <= 0) return false;
  const offset = (expandedMeasureIndex - startAt) % cycle;
  return offset < config.silentBars;
}

/**
 * Parse score HTML, expand its roadmap (repeats, voltas, D.S. al Coda), and emit
 * a flat deterministic `ScoreTimelineEvent[]` with exact millisecond timings and Concert B♭ MIDI.
 */
export function buildScoreTimeline(
  scoreHtml: string,
  options: TimelineBuildOptions = {},
): readonly ScoreTimelineEvent[] {
  const parsed = parseScoreHtml(scoreHtml);
  const tempoBpm = options.tempoBpm ?? parsed.tempoBpm;
  const transposeSemitones =
    options.transposeSemitones ??
    (parsed.notation === 'rhythm' ? 0 : BB_TRUMPET_TRANSPOSE_SEMITONES);
  const msPerBeat = 60_000 / tempoBpm;

  const expandedOrder = expandScoreRoadmap(parsed.measures);
  const timeline: ScoreTimelineEvent[] = [];

  const measurePrintedOffsets: number[] = [];
  let printedOffset = 0;
  for (const m of parsed.measures) {
    measurePrintedOffsets.push(printedOffset);
    printedOffset += m.events.length;
  }

  let cumulativeBeats = 0;
  let eventCounter = 0;

  for (let expIdx = 0; expIdx < expandedOrder.length; expIdx += 1) {
    const origMeasureIndex = expandedOrder[expIdx];
    const measure = parsed.measures[origMeasureIndex];
    if (!measure) continue;

    const silentBar = isSilentBar(expIdx, options.disappearingMetronome);
    const basePrintedIndex = measurePrintedOffsets[origMeasureIndex] ?? 0;
    let beatInMeasure = 0;

    for (let evIdx = 0; evIdx < measure.events.length; evIdx += 1) {
      const ev = measure.events[evIdx];
      const parsedPitch = ev.writtenPitch ? parsePitchName(ev.writtenPitch) : null;
      const writtenMidi = parsedPitch?.midi;
      const concertMidi =
        writtenMidi !== undefined
          ? writtenToConcertMidi(writtenMidi, transposeSemitones)
          : undefined;

      const inBarAccidental =
        ev.accidental ??
        (parsedPitch && parsedPitch.accidental === 1
          ? 'sharp'
          : parsedPitch && parsedPitch.accidental === -1
            ? 'flat'
            : undefined);

      const onsetBeats = Math.round(cumulativeBeats * 1_000_000) / 1_000_000;
      const onsetMs = Math.round(onsetBeats * msPerBeat * 100) / 100;
      const durationMs = Math.round(ev.durationBeats * msPerBeat * 100) / 100;

      timeline.push({
        id: `ev-${expIdx}-${eventCounter}`,
        measureIndex: origMeasureIndex,
        expandedMeasureIndex: expIdx,
        eventIndexInMeasure: evIdx,
        printedEventIndex: basePrintedIndex + evIdx,
        beatInMeasure: Math.round(beatInMeasure * 1_000_000) / 1_000_000,
        onsetBeats,
        durationBeats: ev.durationBeats,
        onsetMs,
        durationMs,
        kind: ev.kind,
        writtenPitch: parsedPitch?.canonical ?? ev.writtenPitch,
        writtenMidi,
        concertMidi,
        tie: ev.tie,
        isTiedContinuation: ev.tie === 'continue' || ev.tie === 'end',
        dotted: ev.dots > 0,
        tuplet: ev.tuplet,
        dynamic: ev.dynamic,
        articulation: ev.articulation,
        isSilentMetronomeBar: silentBar,
        inBarAccidental,
      });

      cumulativeBeats += ev.durationBeats;
      beatInMeasure += ev.durationBeats;
      eventCounter += 1;
    }
  }

  return timeline;
}
