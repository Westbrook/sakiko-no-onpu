import {
  getInstrumentProfile,
  type InstrumentId,
  type Locale,
  type NoteEvaluation,
  type NoteEvaluationStatus,
  type ScoreTimelineEvent,
} from '@sakiko/pedagogy';
import { css, html, LitElement, nothing, svg } from 'lit';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import type {
  EventGeometry,
  LayoutGeometry,
  MeasureGeometry,
  MusicStaff,
  RenderedProjection,
  StaffGeometry,
  SystemGeometry,
} from 'music-notes';

export interface ScoreSlurSpan {
  readonly startIndex: number;
  readonly endIndex: number;
}

export interface OnpuScoreReadyDetail {
  readonly eventCount: number;
  readonly measureCount: number;
}

export interface OnpuEventSelectDetail {
  readonly sourceId: string;
  readonly eventIndex: number;
  readonly measureIndex: number;
}

const nullableNumberConverter = {
  fromAttribute(value: string | null): number | null {
    if (value === null || value.trim() === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  },
  toAttribute(value: number | null): string | null {
    return value === null || !Number.isFinite(value) ? null : String(value);
  },
};

function getEvaluationSeverity(status: NoteEvaluationStatus): number {
  switch (status) {
    case 'false-attack':
      return 4;
    case 'missed':
      return 3;
    case 'wrong-pitch':
      return 2;
    case 'early':
    case 'late':
      return 1;
    case 'correct':
      return 0;
  }
}

/**
 * Resolves the evaluation to display for a printed score event index.
 * Matches by `ev.expected.printedEventIndex === printedIndex` (falling back to
 * `evaluations[printedIndex]` when `expected?.printedEventIndex` is absent).
 * When a printed note was played multiple times (e.g. repeat barline / volta),
 * prefers the worst status (`false-attack` > `missed` > `wrong-pitch` > `early`/`late` > `correct`).
 */
export function resolvePrintedEventEvaluation(
  evaluations: readonly NoteEvaluation[],
  printedIndex: number,
): NoteEvaluation | undefined {
  if (evaluations.length === 0) return undefined;
  let best: NoteEvaluation | undefined;
  let hasExplicitPrintedIndices = false;

  for (const ev of evaluations) {
    const printedIdx = ev.expected?.printedEventIndex;
    if (typeof printedIdx === 'number') {
      hasExplicitPrintedIndices = true;
      if (printedIdx === printedIndex) {
        if (!best || getEvaluationSeverity(ev.status) > getEvaluationSeverity(best.status)) {
          best = ev;
        }
      }
    }
  }

  if (best) return best;
  if (!hasExplicitPrintedIndices) {
    return evaluations[printedIndex];
  }
  const fallback = evaluations[printedIndex];
  if (fallback && typeof fallback.expected?.printedEventIndex !== 'number') {
    return fallback;
  }
  return undefined;
}

export interface OverlayEventPin {
  readonly index: number;
  readonly sourceId: string;
  readonly measureIndex: number;
  readonly eventIndexInMeasure: number;
  readonly x: number;
  readonly y: number;
  readonly staffBottom: number;
  readonly staffTop: number;
  readonly syllable?: string;
  readonly fingering?: string;
  readonly evaluation?: NoteEvaluation;
}

export interface ProjectedSystemOverlay {
  readonly systemIndex: number;
  readonly top: number;
  readonly left: number;
  readonly width: number;
  readonly height: number;
  readonly viewBoxWidth: number;
  readonly viewBoxHeight: number;
  readonly viewBoxX: number;
  readonly viewBoxY: number;
  readonly staffTop: number;
  readonly staffBottom: number;
  readonly measures: readonly MeasureGeometry[];
  readonly pins: readonly OverlayEventPin[];
}

export interface PlayheadPosition {
  readonly systemIndex: number;
  readonly x: number;
}

type TimelineEventWithPrintHints = ScoreTimelineEvent & {
  readonly printedEventIndex?: number;
  readonly eventIndexInMeasure?: number;
};

/**
 * Pure piecewise-linear playhead locator supporting uneven note spacing,
 * multi-system scores, and expanded roadmaps (repeats, voltas, D.S., D.C.).
 */
export function computePlayheadPosition(
  systems: readonly ProjectedSystemOverlay[],
  timeline: readonly ScoreTimelineEvent[],
  playheadBeat: number,
  totalBeats: number,
  showPlayhead: boolean,
): PlayheadPosition | null {
  if (!showPlayhead || playheadBeat < 0 || systems.length === 0) {
    return null;
  }

  if (timeline.length > 0) {
    const lastIdx = timeline.length - 1;
    let activeIdx = -1;

    if (playheadBeat < timeline[0].onsetBeats) {
      activeIdx = 0;
    } else {
      for (let i = 0; i < timeline.length; i += 1) {
        const candidate = timeline[i];
        if (
          playheadBeat >= candidate.onsetBeats &&
          playheadBeat < candidate.onsetBeats + candidate.durationBeats
        ) {
          activeIdx = i;
          break;
        }
        if (playheadBeat >= candidate.onsetBeats) {
          activeIdx = i;
        }
      }
      if (activeIdx === -1) {
        activeIdx = lastIdx;
      }
    }

    const ev = timeline[activeIdx] as TimelineEventWithPrintHints;
    const lastEv = timeline[lastIdx];
    const lastEnd = lastEv.onsetBeats + lastEv.durationBeats;
    const localProgress =
      playheadBeat >= lastEnd
        ? 1
        : ev.durationBeats > 0
          ? Math.min(1, Math.max(0, (playheadBeat - ev.onsetBeats) / ev.durationBeats))
          : 0;

    let targetSys: ProjectedSystemOverlay | undefined;
    let activePin: OverlayEventPin | undefined;
    let activePinIdxInSys = -1;

    // 1. Primary lookup: printedEventIndex if provided on the timeline event
    if (typeof ev.printedEventIndex === 'number') {
      for (const sys of systems) {
        const idx = sys.pins.findIndex((p) => p.index === ev.printedEventIndex);
        if (idx !== -1) {
          targetSys = sys;
          activePin = sys.pins[idx];
          activePinIdxInSys = idx;
          break;
        }
      }
    }

    // 2. Fallback lookup: (measureIndex, eventIndexInMeasure)
    if (!activePin || !targetSys) {
      let eventIdxInMeasure = ev.eventIndexInMeasure;
      if (typeof eventIdxInMeasure !== 'number') {
        let count = 0;
        for (let i = activeIdx - 1; i >= 0; i -= 1) {
          if (timeline[i].expandedMeasureIndex === ev.expandedMeasureIndex) {
            count += 1;
          } else {
            break;
          }
        }
        eventIdxInMeasure = count;
      }

      for (const sys of systems) {
        const idx = sys.pins.findIndex(
          (p) => p.measureIndex === ev.measureIndex && p.eventIndexInMeasure === eventIdxInMeasure,
        );
        if (idx !== -1) {
          targetSys = sys;
          activePin = sys.pins[idx];
          activePinIdxInSys = idx;
          break;
        }
      }

      // Secondary fallback: nth pin belonging to ev.measureIndex
      if (!activePin || !targetSys) {
        for (const sys of systems) {
          const measurePins = sys.pins.filter((p) => p.measureIndex === ev.measureIndex);
          if (measurePins.length > 0) {
            const clamped = Math.min(measurePins.length - 1, Math.max(0, eventIdxInMeasure));
            activePin = measurePins[clamped];
            targetSys = sys;
            activePinIdxInSys = sys.pins.indexOf(activePin);
            break;
          }
        }
      }
    }

    if (targetSys && activePin) {
      const x0 = activePin.x;
      const nextPin = activePinIdxInSys >= 0 ? targetSys.pins[activePinIdxInSys + 1] : undefined;
      let x1: number;
      if (nextPin && nextPin.measureIndex === activePin.measureIndex) {
        x1 = nextPin.x;
      } else {
        const measure = targetSys.measures.find((m) => m.measureIndex === activePin.measureIndex);
        x1 = measure ? measure.noteEndX : Math.max(x0, targetSys.viewBoxWidth - 20);
      }
      const playheadX = x0 + (x1 - x0) * localProgress;
      return {
        systemIndex: targetSys.systemIndex,
        x: playheadX,
      };
    }

    // Measure-level fallback if the measure had no engraved pins
    for (const sys of systems) {
      const measure = sys.measures.find((m) => m.measureIndex === ev.measureIndex);
      if (measure) {
        const x = measure.noteStartX + (measure.noteEndX - measure.noteStartX) * localProgress;
        return {
          systemIndex: sys.systemIndex,
          x,
        };
      }
    }
  }

  // Graceful fallback when timeline is empty: measure-linear interpolation across all systems
  if (totalBeats <= 0) {
    return null;
  }

  const allMeasures: { readonly sys: ProjectedSystemOverlay; readonly measure: MeasureGeometry }[] =
    [];
  for (const sys of systems) {
    for (const measure of sys.measures) {
      allMeasures.push({ sys, measure });
    }
  }

  const progress = Math.min(1, Math.max(0, playheadBeat / totalBeats));
  if (allMeasures.length > 0) {
    const scaled = progress * allMeasures.length;
    const mIdx =
      progress >= 1 ? allMeasures.length - 1 : Math.min(allMeasures.length - 1, Math.floor(scaled));
    const mLocal = progress >= 1 ? 1 : Math.min(1, Math.max(0, scaled - mIdx));
    const entry = allMeasures[mIdx];
    const x =
      entry.measure.noteStartX + (entry.measure.noteEndX - entry.measure.noteStartX) * mLocal;
    return {
      systemIndex: entry.sys.systemIndex,
      x,
    };
  }

  const firstSys = systems[0];
  const startX = 40;
  const endX = Math.max(startX + 40, firstSys.viewBoxWidth - 20);
  return {
    systemIndex: firstSys.systemIndex,
    x: startX + (endX - startX) * progress,
  };
}

let musicNotesImportPromise: Promise<unknown> | null = null;

function loadMusicNotesClient(): Promise<unknown> {
  if (!musicNotesImportPromise) {
    musicNotesImportPromise = import('music-notes');
  }
  return musicNotesImportPromise;
}

/**
 * `<onpu-score-stage>`
 *
 * Calm Operate-mode notation surface wrapping `<music-staff>` (1-line rhythm staves
 * and 5-line treble staves) with a non-mutating, coordinate-synced SVG/HTML sibling
 * overlay driven by `getRenderedProjection()` / `getLayoutGeometry()`.
 *
 * SSR-Safe Guarantee:
 * - Never accesses `window`, `document`, `ResizeObserver`, or `import('music-notes')`
 *   at module evaluation time or during `render()`.
 * - Renders semantic `<music-staff>...</music-staff>` declaratively on the server,
 *   then lazily loads `music-notes` inside client `firstUpdated()`.
 */
export class OnpuScoreStage extends LitElement {
  static override properties = {
    scoreHtml: { type: String, attribute: 'score-html' },
    locale: { type: String, reflect: true },
    instrument: { type: String, reflect: true },
    notation: { type: String, reflect: true },
    title: { type: String },
    playheadBeat: { type: Number, attribute: 'playhead-beat' },
    totalBeats: { type: Number, attribute: 'total-beats' },
    showPlayhead: { type: Boolean, attribute: 'show-playhead' },
    timeline: { attribute: false },
    countInBeat: { type: Number, attribute: 'count-in-beat' },
    isSilentBar: { type: Boolean, attribute: 'is-silent-bar', reflect: true },
    showRhythmSyllables: { type: Boolean, attribute: 'show-rhythm-syllables' },
    showFingerings: { type: Boolean, attribute: 'show-fingerings' },
    rhythmSyllables: { attribute: false },
    fingerings: { attribute: false },
    evaluations: { attribute: false },
    selectedEventIndex: { attribute: 'selected-event-index', converter: nullableNumberConverter },
    highlightMeasureIndex: {
      attribute: 'highlight-measure-index',
      converter: nullableNumberConverter,
    },
    phraseSlurs: { attribute: false },
    breathMarks: { attribute: false },
    accessibleSummary: { type: String, attribute: 'accessible-summary' },
    compact: { type: Boolean, reflect: true },
    _systems: { state: true },
    _hydrated: { state: true },
  };

  declare scoreHtml: string;
  declare locale: Locale;
  declare instrument: InstrumentId;
  declare notation: 'rhythm' | 'treble';
  declare title: string;
  declare playheadBeat: number;
  declare totalBeats: number;
  declare showPlayhead: boolean;
  declare timeline: readonly ScoreTimelineEvent[];
  declare countInBeat: number;
  declare isSilentBar: boolean;
  declare showRhythmSyllables: boolean;
  declare showFingerings: boolean;
  declare rhythmSyllables: readonly string[];
  declare fingerings: readonly string[];
  declare evaluations: readonly NoteEvaluation[];
  declare selectedEventIndex: number | null;
  declare highlightMeasureIndex: number | null;
  declare phraseSlurs: readonly ScoreSlurSpan[];
  declare breathMarks: readonly number[];
  declare accessibleSummary: string;
  declare compact: boolean;
  declare _systems: readonly ProjectedSystemOverlay[];
  declare _hydrated: boolean;

  private resizeObserver: ResizeObserver | null = null;
  private boundStaffEl: MusicStaff | null = null;
  private readonly handleViewportChange = (): void => {
    void this.syncProjection();
  };

  constructor() {
    super();
    this.scoreHtml = '';
    this.locale = 'ja';
    this.instrument = 'trumpet';
    this.notation = 'treble';
    this.title = '';
    this.playheadBeat = -1;
    this.totalBeats = 16;
    this.showPlayhead = true;
    this.timeline = [];
    this.countInBeat = 0;
    this.isSilentBar = false;
    this.showRhythmSyllables = true;
    this.showFingerings = true;
    this.rhythmSyllables = [];
    this.fingerings = [];
    this.evaluations = [];
    this.selectedEventIndex = null;
    this.highlightMeasureIndex = null;
    this.phraseSlurs = [];
    this.breathMarks = [];
    this.accessibleSummary = '';
    this.compact = false;
    this._systems = [];
    this._hydrated = false;
  }

  static override styles = css`
    :host {
      display: block;
      font-family: var(--onpu-font-sans, 'Zen Maru Gothic', system-ui, sans-serif);
    }

    music-staff::part(transcript),
    ::part(transcript) {
      display: none;
    }

    .stage-paper {
      position: relative;
      padding-block: 22px 24px;
      padding-inline: 22px;
      border-radius: var(--onpu-radius-lg, 26px);
      border: 2.5px solid var(--onpu-gold-rim, #d49514);
      background: var(--onpu-score-paper, #fffbf4);
      box-shadow:
        inset 0 0 0 3px var(--onpu-score-paper, #fffbf4),
        inset 0 0 0 4.5px rgba(212, 149, 20, 0.38),
        var(--onpu-shadow-md, 0 3px 6px rgba(61, 38, 56, 0.07), 0 10px 24px rgba(196, 29, 114, 0.1));
      color: var(--onpu-ink-on-light, #3d2638);
      overflow: hidden;
    }

    :host([compact]) .stage-paper {
      padding-block: 8px 8px;
      padding-inline: 12px;
      border-radius: 20px;
    }

    .stage-paper::before {
      content: '';
      position: absolute;
      inset-block-start: 0;
      inset-inline: 0;
      height: 6px;
      background: var(
        --onpu-rainbow-pill,
        linear-gradient(90deg, #ffe44d 0%, #7cefd4 34%, #82b6ff 67%, #ff72b6 100%)
      );
      pointer-events: none;
    }

    .corner-ornaments {
      position: absolute;
      inset: 6px 0 0 0;
      width: 100%;
      height: calc(100% - 6px);
      pointer-events: none;
      z-index: 0;
    }

    .stage-header {
      position: relative;
      z-index: 1;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-block-end: 14px;
      padding-block-end: 10px;
      border-bottom: 1.5px dashed rgba(212, 149, 20, 0.32);
    }

    :host([compact]) .stage-header {
      gap: 6px;
      margin-block-end: 5px;
      padding-block-end: 5px;
    }

    .stage-title {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding-block: 4px;
      padding-inline: 13px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background-color: #fff4b8;
      background-image: var(
        --onpu-rainbow-pill,
        linear-gradient(90deg, #ffe44d 0%, #7cefd4 34%, #82b6ff 67%, #ff72b6 100%)
      );
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.72);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.94rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      color: var(--onpu-ink-on-rainbow, #3d2638);
    }

    :host([compact]) .stage-title {
      padding-block: 2px;
      padding-inline: 10px;
      font-size: 0.8rem;
    }

    .stage-pills {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }

    .pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding-block: 4px;
      padding-inline: 11px;
      border-radius: var(--onpu-radius-pill, 9999px);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.76rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }

    :host([compact]) .pill {
      padding-block: 2px;
      padding-inline: 8px;
      font-size: 0.7rem;
    }

    .pill-notation {
      background: var(--onpu-brick-lavender, #f7f1ff);
      border: 1.5px solid rgba(142, 86, 242, 0.25);
      color: var(--onpu-orchid-strong, #6930c3);
    }

    .pill-countin {
      background: var(--onpu-pink-strong, #c41d72);
      color: #ffffff;
      box-shadow: 0 2px 8px rgba(196, 29, 114, 0.3);
    }

    .pill-silent {
      background: var(--onpu-sky-soft, rgba(22, 184, 229, 0.15));
      border: 1.5px solid rgba(10, 122, 158, 0.3);
      color: var(--onpu-cyan-strong, #0a7a9e);
    }

    .canvas-wrap {
      position: relative;
      z-index: 1;
      min-height: 124px;
      padding-block-end: 10px;
      border-radius: 16px;
      background: var(--onpu-score-paper, #fffbf4);
    }

    :host([compact]) .canvas-wrap {
      min-height: 88px;
      padding-block-end: 2px;
    }

    .staff-host {
      position: relative;
      z-index: 1;
      mix-blend-mode: multiply;
    }

    .overlay-layer {
      position: absolute;
      inset: 0;
      z-index: 2;
      pointer-events: none;
    }

    .system-overlay {
      position: absolute;
      overflow: visible;
    }

    .playhead-line {
      stroke: var(--onpu-pink, #f54ea2);
      stroke-width: 3;
      stroke-linecap: round;
      transition: transform 40ms linear;
    }

    .playhead-cap {
      fill: var(--onpu-gold, #f2b729);
      stroke: var(--onpu-pink-strong, #c41d72);
      stroke-width: 1.4;
      transition: transform 40ms linear;
    }

    .slur-path {
      fill: none;
      stroke: var(--onpu-ink-on-light, #3d2638);
      stroke-width: 1.8;
      stroke-linecap: round;
    }

    .breath-mark {
      font-size: 16px;
      font-weight: 800;
      fill: var(--onpu-cyan-strong, #0a7a9e);
    }

    .lane-syllable {
      font-size: 9.5px;
      font-weight: 800;
      letter-spacing: -0.01em;
      fill: var(--onpu-ink-muted, #6b5066);
      text-anchor: middle;
    }

    .lane-fingering {
      font-size: 10px;
      font-weight: 800;
      fill: var(--onpu-gold-strong, #966400);
      text-anchor: middle;
    }

    .fallback-lane {
      position: relative;
      z-index: 1;
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-block-start: 10px;
    }

    .lane-chip {
      padding-block: 3px;
      padding-inline: 10px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-brick-lavender, #f7f1ff);
      border: 1px solid rgba(142, 86, 242, 0.22);
      color: var(--onpu-ink, #3d2638);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.78rem;
      font-weight: 800;
    }

    .lane-chip-valve {
      background: var(--onpu-brick-buttercream, #fff8e6);
      border-color: rgba(212, 149, 20, 0.4);
      color: var(--onpu-gold-strong, #966400);
      font-variant-numeric: tabular-nums;
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }

    .measure-spotlight {
      pointer-events: none;
    }

    .eval-pin-btn {
      pointer-events: auto;
      cursor: pointer;
      outline: none;
    }

    .eval-pin-btn:focus-visible {
      outline: 2.5px solid var(--onpu-cyan, #16b8e5);
      outline-offset: 2px;
    }

    .eval-pin-badge {
      transition: opacity var(--onpu-duration-instant, 90ms) ease-out;
    }

    @media (hover: hover) and (pointer: fine) {
      .eval-pin-btn:hover .eval-pin-hover-ring {
        opacity: 1;
      }
    }

    .eval-pin-hover-ring {
      opacity: 0;
      transition: opacity var(--onpu-duration-instant, 90ms) ease-out;
    }

    .eval-selected-notehead-ring {
      fill: rgba(242, 183, 41, 0.22);
      stroke: var(--onpu-pink, #f54ea2);
      stroke-width: 2.4;
      filter: drop-shadow(0 0 4px rgba(245, 78, 162, 0.45));
    }

    .eval-selected-badge-ring {
      fill: none;
      stroke: var(--onpu-pink-strong, #c41d72);
      stroke-width: 2.2;
    }

    .eval-selected-badge-halo {
      fill: none;
      stroke: var(--onpu-gold, #f2b729);
      stroke-width: 1.6;
    }

    @media (prefers-reduced-motion: reduce) {
      .playhead-line,
      .playhead-cap,
      .eval-pin-badge,
      .eval-pin-hover-ring {
        transition: none;
      }
    }
  `;

  protected override async firstUpdated(): Promise<void> {
    if (typeof window === 'undefined') return;
    await loadMusicNotesClient();
    this._hydrated = true;

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        void this.syncProjection();
      });
      this.resizeObserver.observe(this);
    }

    await this.syncProjection();
  }

  protected override updated(changed: Map<PropertyKey, unknown>): void {
    if (
      this._hydrated &&
      (changed.has('scoreHtml') ||
        changed.has('rhythmSyllables') ||
        changed.has('fingerings') ||
        changed.has('evaluations'))
    ) {
      void this.syncProjection();
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.boundStaffEl) {
      this.boundStaffEl.removeEventListener('notation-viewport-change', this.handleViewportChange);
      this.boundStaffEl = null;
    }
  }

  private async syncProjection(): Promise<void> {
    if (typeof window === 'undefined') return;
    const staff = this.renderRoot.querySelector('music-staff') as MusicStaff | null;
    if (!staff) {
      this._systems = [];
      return;
    }

    if (this.boundStaffEl !== staff) {
      if (this.boundStaffEl) {
        this.boundStaffEl.removeEventListener(
          'notation-viewport-change',
          this.handleViewportChange,
        );
      }
      staff.diagnosticsPresentation = 'errors';
      staff.addEventListener('notation-viewport-change', this.handleViewportChange);
      this.boundStaffEl = staff;
    }

    if (staff.renderComplete) {
      await staff.renderComplete;
    }

    const projection: RenderedProjection | undefined = staff.getRenderedProjection?.();
    const layout: LayoutGeometry | undefined = projection?.layout ?? staff.getLayoutGeometry?.();
    const wrap = this.renderRoot.querySelector('.canvas-wrap');
    if (!layout || !wrap) {
      this._systems = [];
      return;
    }

    const wrapRect = wrap.getBoundingClientRect();
    let globalEventIdx = 0;
    const projected: ProjectedSystemOverlay[] = [];

    layout.systems.forEach((sys: SystemGeometry, sysIdx: number) => {
      const frame = projection?.frames[sysIdx];
      const svgRect = frame?.svg?.getBoundingClientRect();
      const top = svgRect ? svgRect.top - wrapRect.top : 0;
      const left = svgRect ? svgRect.left - wrapRect.left : 0;
      const width = svgRect ? svgRect.width : sys.width;
      const height = svgRect ? svgRect.height : sys.height;
      const primaryStaff: StaffGeometry | undefined = sys.staves[0];
      const staffTop = primaryStaff?.topLine ?? 20;
      const staffBottom = primaryStaff?.bottomLine ?? Math.max(60, sys.height - 24);

      const measureById = new Map<string, MeasureGeometry>();
      for (const m of sys.measures) {
        if (m.sourceId) {
          measureById.set(m.sourceId, m);
        }
      }
      const fallbackCountByMeasure = new Map<number, number>();

      const pins: OverlayEventPin[] = sys.events.map((ev: EventGeometry) => {
        const idx = globalEventIdx++;
        const head = ev.noteheads?.[0];
        const x = head ? head.centerX : ev.anchorX;
        const y = head ? head.centerY : ev.anchorY;

        let resolvedMeasure = ev.measureId ? measureById.get(ev.measureId) : undefined;
        if (!resolvedMeasure && sys.measures.length > 0) {
          resolvedMeasure =
            sys.measures.find((m) => x >= m.noteStartX - 8 && x <= m.noteEndX + 8) ??
            sys.measures.reduce((best, candidate) => {
              const bestMid = (best.noteStartX + best.noteEndX) / 2;
              const candMid = (candidate.noteStartX + candidate.noteEndX) / 2;
              return Math.abs(x - candMid) < Math.abs(x - bestMid) ? candidate : best;
            }, sys.measures[0]);
        }
        const measureIndex = resolvedMeasure?.measureIndex ?? 0;
        const fallbackInMeasure = fallbackCountByMeasure.get(measureIndex) ?? 0;
        fallbackCountByMeasure.set(measureIndex, fallbackInMeasure + 1);
        const eventIndexInMeasure =
          typeof ev.eventIndex === 'number' ? ev.eventIndex : fallbackInMeasure;

        return {
          index: idx,
          sourceId: ev.sourceId,
          measureIndex,
          eventIndexInMeasure,
          x,
          y,
          staffTop,
          staffBottom,
          syllable: this.rhythmSyllables[idx],
          fingering: this.fingerings[idx],
          evaluation: resolvePrintedEventEvaluation(this.evaluations, idx),
        };
      });

      projected.push({
        systemIndex: sysIdx,
        top,
        left,
        width,
        height,
        viewBoxX: sys.viewBox.x,
        viewBoxY: sys.viewBox.y,
        viewBoxWidth: sys.viewBox.width || sys.width || 1,
        viewBoxHeight: sys.viewBox.height || sys.height || 1,
        staffTop,
        staffBottom,
        measures: sys.measures,
        pins,
      });
    });

    this._systems = projected;
    this.dispatchEvent(
      new CustomEvent<OnpuScoreReadyDetail>('onpu-score-ready', {
        detail: {
          eventCount: globalEventIdx,
          measureCount: layout.systems.reduce((acc, s) => acc + s.measures.length, 0),
        },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private emitEventSelect(pin: OverlayEventPin): void {
    this.dispatchEvent(
      new CustomEvent<OnpuEventSelectDetail>('onpu-event-select', {
        detail: {
          sourceId: pin.sourceId,
          eventIndex: pin.index,
          measureIndex: pin.measureIndex,
        },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private handlePinKeydown(event: KeyboardEvent, pin: OverlayEventPin): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.emitEventSelect(pin);
    }
  }

  private getEvaluationAriaLabel(pin: OverlayEventPin, ev: NoteEvaluation): string {
    const isJa = this.locale === 'ja';
    const barNum = (ev.expected?.measureIndex ?? pin.measureIndex) + 1;
    const beatRaw = ev.expected?.beatInMeasure;
    const beatNum = typeof beatRaw === 'number' ? Math.floor(beatRaw) + 1 : null;

    let statusText: string;
    switch (ev.status) {
      case 'correct':
        statusText = isJa ? 'バッチリ' : 'Correct';
        break;
      case 'early':
        statusText = isJa ? '少し早い' : 'Early';
        break;
      case 'late':
        statusText = isJa ? '少し遅い' : 'Late';
        break;
      case 'false-attack':
        statusText = isJa ? '休符またはタイで鳴った' : 'Rest or tie error';
        break;
      case 'wrong-pitch':
        statusText =
          (ev.centsMean ?? 0) >= 0
            ? isJa
              ? '音が高め'
              : 'Pitch sharp'
            : isJa
              ? '音が低め'
              : 'Pitch flat';
        break;
      case 'missed':
        statusText = isJa ? 'ぬけた音' : 'Missed note';
        break;
    }

    if (isJa) {
      return beatNum !== null
        ? `${barNum}小節め ${beatNum}拍め・${statusText}`
        : `${barNum}小節め・${statusText}`;
    }
    return beatNum !== null
      ? `Bar ${barNum}, Beat ${beatNum}: ${statusText}`
      : `Bar ${barNum}: ${statusText}`;
  }

  private renderEvaluationBadgeGraphic(ev: NoteEvaluation) {
    switch (ev.status) {
      case 'correct':
        return svg`
          <circle r="7.5" fill="#19B87A" opacity="0.2" />
          <text y="3.5" text-anchor="middle" font-size="11" font-weight="800" fill="#0E7D52">★</text>
        `;
      case 'early':
        return svg`
          <circle r="7.5" fill="#F2B729" opacity="0.22" />
          <text y="3.5" text-anchor="middle" font-size="11" font-weight="800" fill="#966400">←</text>
        `;
      case 'late':
        return svg`
          <circle r="7.5" fill="#F2B729" opacity="0.22" />
          <text y="3.5" text-anchor="middle" font-size="11" font-weight="800" fill="#966400">→</text>
        `;
      case 'false-attack':
        return svg`
          <circle r="7.5" fill="#F54EA2" opacity="0.24" />
          <text y="3.5" text-anchor="middle" font-size="10.5" font-weight="800" fill="#C41D72">!</text>
        `;
      case 'wrong-pitch': {
        const isSharp = (ev.centsMean ?? 0) >= 0;
        return svg`
          <circle r="7.5" fill="#8E56F2" opacity="0.18" />
          <text y="3.5" text-anchor="middle" font-size="11" font-weight="800" fill="#6930C3">
            ${isSharp ? '♯' : '♭'}
          </text>
        `;
      }
      case 'missed':
        return svg`
          <circle r="7.5" fill="#FFE8F3" opacity="0.7" />
          <circle r="4.5" fill="none" stroke="#C41D72" stroke-width="1.8" />
        `;
    }
  }

  private renderEvaluationPin(pin: OverlayEventPin) {
    const ev = pin.evaluation;
    if (!ev) return null;
    const badgeY = Math.max(10, pin.staffTop - 14);
    const isSelected = this.selectedEventIndex !== null && pin.index === this.selectedEventIndex;
    const ariaLabel = this.getEvaluationAriaLabel(pin, ev);
    const px = pin.x.toFixed(1);
    const py = pin.y.toFixed(1);
    const by = badgeY.toFixed(1);

    return svg`
      <g
        class="eval-pin-btn"
        style="pointer-events: auto; cursor: pointer;"
        role="button"
        tabindex="0"
        data-event-index=${pin.index}
        data-status=${ev.status}
        data-selected=${isSelected ? 'true' : 'false'}
        aria-label=${ariaLabel}
        @click=${() => this.emitEventSelect(pin)}
        @keydown=${(event: KeyboardEvent) => this.handlePinKeydown(event, pin)}
      >
        <circle cx=${px} cy=${by} r="15" fill="transparent" />
        <circle cx=${px} cy=${py} r="15" fill="transparent" />
        ${
          isSelected
            ? svg`
              <circle
                class="eval-selected-notehead-ring"
                cx=${px}
                cy=${py}
                r="12"
              />
            `
            : null
        }
        <g class="eval-pin-badge" transform="translate(${px}, ${by})">
          <circle
            class="eval-pin-hover-ring"
            r="10.5"
            fill="none"
            stroke="#D49514"
            stroke-width="1.6"
          />
          ${
            isSelected
              ? svg`
                <circle class="eval-selected-badge-halo" r="12.5" />
                <circle class="eval-selected-badge-ring" r="10.2" />
              `
              : null
          }
          ${this.renderEvaluationBadgeGraphic(ev)}
        </g>
      </g>
    `;
  }

  private renderSystemOverlay(
    sys: ProjectedSystemOverlay,
    activePlayhead: PlayheadPosition | null,
  ) {
    const isJa = this.locale === 'ja';
    const showPlayheadOnSys =
      activePlayhead !== null && activePlayhead.systemIndex === sys.systemIndex;
    const playheadX = showPlayheadOnSys ? activePlayhead.x : 0;
    const hasInteractivePins = sys.pins.some((p) => Boolean(p.evaluation));

    const pinByIndex = new Map<number, OverlayEventPin>();
    for (const pin of sys.pins) {
      pinByIndex.set(pin.index, pin);
    }

    const highlightedMeasure =
      this.highlightMeasureIndex !== null
        ? sys.measures.find((m) => m.measureIndex === this.highlightMeasureIndex)
        : undefined;

    return html`
      <svg
        class="system-overlay"
        style="top: ${sys.top}px; left: ${sys.left}px; width: ${sys.width}px; height: ${sys.height}px;"
        viewBox="${sys.viewBoxX} ${sys.viewBoxY} ${sys.viewBoxWidth} ${sys.viewBoxHeight}"
        aria-hidden=${hasInteractivePins ? nothing : 'true'}
        role=${hasInteractivePins ? 'group' : nothing}
        aria-label=${
          hasInteractivePins ? (isJa ? '演奏の判定ピン' : 'Performance review pins') : nothing
        }
      >
        ${
          highlightedMeasure
            ? svg`
              <rect
                class="measure-spotlight"
                data-measure-index=${highlightedMeasure.measureIndex}
                x=${Math.max(sys.viewBoxX, highlightedMeasure.x - 4).toFixed(1)}
                y=${Math.max(sys.viewBoxY, sys.staffTop - 24).toFixed(1)}
                width=${(highlightedMeasure.width + 8).toFixed(1)}
                height=${Math.max(
                  highlightedMeasure.height + 36,
                  sys.staffBottom - sys.staffTop + 44,
                ).toFixed(1)}
                rx="8"
                fill="rgba(242, 183, 41, 0.14)"
                stroke="rgba(212, 149, 20, 0.45)"
                stroke-width="1.5"
              />
            `
            : null
        }

        ${
          showPlayheadOnSys
            ? svg`
              <g transform="translate(${playheadX.toFixed(1)}, 0)" aria-hidden="true">
                <line
                  class="playhead-line"
                  x1="0"
                  y1=${(sys.staffTop - 10).toFixed(1)}
                  x2="0"
                  y2=${(sys.staffBottom + 14).toFixed(1)}
                />
                <polygon
                  class="playhead-cap"
                  points="0,${(sys.staffTop - 17).toFixed(1)} 5,${(sys.staffTop - 11).toFixed(1)} 0,${(sys.staffTop - 5).toFixed(1)} -5,${(sys.staffTop - 11).toFixed(1)}"
                />
              </g>
            `
            : null
        }

        ${this.phraseSlurs.map((slur) => {
          const startPin = pinByIndex.get(slur.startIndex);
          const endPin = pinByIndex.get(slur.endIndex);
          if (!startPin || !endPin) return null;
          const midX = (startPin.x + endPin.x) / 2;
          const topY = Math.min(startPin.y, endPin.y) - 18;
          return svg`
            <path
              class="slur-path"
              aria-hidden="true"
              d="M ${startPin.x.toFixed(1)} ${(startPin.y - 8).toFixed(1)} Q ${midX.toFixed(1)} ${topY.toFixed(1)} ${endPin.x.toFixed(1)} ${(endPin.y - 8).toFixed(1)}"
            />
          `;
        })}

        ${this.breathMarks.map((idx) => {
          const pin = pinByIndex.get(idx);
          if (!pin) return null;
          return svg`
            <text
              class="breath-mark"
              aria-hidden="true"
              x=${(pin.x + 14).toFixed(1)}
              y=${(pin.staffTop - 6).toFixed(1)}
            >,</text>
          `;
        })}

        ${sys.pins.map((pin) => {
          const syllableOffset = this.notation === 'rhythm' ? 30 : 20;
          const fingeringOffset = this.showRhythmSyllables ? syllableOffset + 15 : syllableOffset;
          return svg`
            ${this.renderEvaluationPin(pin)}
            ${
              this.showRhythmSyllables && pin.syllable
                ? svg`
                  <text
                    class="lane-syllable"
                    aria-hidden="true"
                    x=${pin.x.toFixed(1)}
                    y=${(pin.staffBottom + syllableOffset).toFixed(1)}
                  >${pin.syllable}</text>
                `
                : null
            }
            ${
              this.showFingerings &&
              getInstrumentProfile(this.instrument).supportsFingerings &&
              pin.fingering
                ? svg`
                  <text
                    class="lane-fingering"
                    aria-hidden="true"
                    x=${pin.x.toFixed(1)}
                    y=${(pin.staffBottom + fingeringOffset).toFixed(1)}
                  >${pin.fingering}</text>
                `
                : null
            }
          `;
        })}
      </svg>
    `;
  }

  private getAccessibleDescription(): string {
    if (this.accessibleSummary) return this.accessibleSummary;
    const isJa = this.locale === 'ja';
    const profile = getInstrumentProfile(this.instrument);
    if (isJa) {
      const kindLabel =
        this.notation === 'rhythm' ? '1線リズム譜（手拍子用）' : profile.staffAriaDescription.ja;
      return `${this.title ? `${this.title}：` : ''}${kindLabel}`;
    }
    const kindLabel =
      this.notation === 'rhythm'
        ? '1-line rhythm staff for clapping'
        : profile.staffAriaDescription.en;
    return `${this.title ? `${this.title}: ` : ''}${kindLabel}`;
  }

  override render() {
    const isJa = this.locale === 'ja';
    const profile = getInstrumentProfile(this.instrument);
    const hasProjectedOverlay = this._systems.length > 0;
    const description = this.getAccessibleDescription();
    const activePlayhead = hasProjectedOverlay
      ? computePlayheadPosition(
          this._systems,
          this.timeline,
          this.playheadBeat,
          this.totalBeats,
          this.showPlayhead,
        )
      : null;

    return html`
      <section class="stage-paper" role="region" aria-label=${description}>
        <!-- Subtle pastel stained-glass corner prism triangles -->
        <svg
          class="corner-ornaments"
          viewBox="0 0 800 260"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polygon points="0,0 44,0 0,34" fill="#FFE8F3" opacity="0.85" />
          <polygon points="800,0 756,0 800,34" fill="#E4F8FD" opacity="0.85" />
          <polygon points="0,260 40,260 0,228" fill="#FFF4C8" opacity="0.85" />
          <polygon points="800,260 760,260 800,228" fill="#F1E8FF" opacity="0.85" />
        </svg>

        <div class="stage-header">
          <span class="stage-title">${this.title || (isJa ? '楽譜ステージ' : 'Score Stage')}</span>
          <div class="stage-pills">
            ${
              this.countInBeat > 0
                ? html`<span class="pill pill-countin" role="status" aria-live="polite">
                  ${isJa ? `カウント ${this.countInBeat}` : `Count-in ${this.countInBeat}`}
                </span>`
                : this.isSilentBar
                  ? html`<span class="pill pill-silent" role="status">
                    ${isJa ? '体内テンポ区間' : 'Internal Pulse Bar'}
                  </span>`
                  : html`<span class="pill pill-notation">
                    ${
                      this.notation === 'rhythm'
                        ? isJa
                          ? '1線リズム譜'
                          : '1-Line Rhythm'
                        : isJa
                          ? profile.staffBadge.ja
                          : profile.staffBadge.en
                    }
                  </span>`
            }
          </div>
        </div>

        <p class="sr-only">${description}</p>

        <div class="canvas-wrap">
          <div class="staff-host">
            ${this.scoreHtml ? unsafeHTML(this.scoreHtml) : html`<slot></slot>`}
          </div>

          ${
            hasProjectedOverlay
              ? html`
                <div class="overlay-layer">
                  ${this._systems.map((sys) => this.renderSystemOverlay(sys, activePlayhead))}
                </div>
              `
              : null
          }
        </div>

        ${
          !hasProjectedOverlay &&
          (
            (this.showRhythmSyllables && this.rhythmSyllables.length > 0) ||
              (this.showFingerings && this.fingerings.length > 0)
          )
            ? html`
              <div class="fallback-lane" aria-label=${isJa ? 'リズム言葉と運指ガイド' : 'Rhythm syllables and fingerings'}>
                ${
                  this.showRhythmSyllables
                    ? this.rhythmSyllables.map((s) => html`<span class="lane-chip">${s}</span>`)
                    : null
                }
                ${
                  this.showFingerings
                    ? this.fingerings.map(
                        (f) => html`<span class="lane-chip lane-chip-valve">${f}</span>`,
                      )
                    : null
                }
              </div>
            `
            : null
        }
      </section>
    `;
  }
}

export function defineOnpuScoreStage(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-score-stage')) {
    customElements.define('onpu-score-stage', OnpuScoreStage);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'onpu-score-stage': OnpuScoreStage;
  }
}
