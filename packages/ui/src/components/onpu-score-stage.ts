import type { Locale, NoteEvaluation } from '@sakiko/pedagogy';
import { css, html, LitElement, svg } from 'lit';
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
}

interface OverlayEventPin {
  readonly index: number;
  readonly sourceId: string;
  readonly x: number;
  readonly y: number;
  readonly staffBottom: number;
  readonly staffTop: number;
  readonly syllable?: string;
  readonly fingering?: string;
  readonly evaluation?: NoteEvaluation;
}

interface ProjectedSystemOverlay {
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
    notation: { type: String, reflect: true },
    title: { type: String },
    playheadBeat: { type: Number, attribute: 'playhead-beat' },
    totalBeats: { type: Number, attribute: 'total-beats' },
    countInBeat: { type: Number, attribute: 'count-in-beat' },
    isSilentBar: { type: Boolean, attribute: 'is-silent-bar', reflect: true },
    showRhythmSyllables: { type: Boolean, attribute: 'show-rhythm-syllables' },
    showFingerings: { type: Boolean, attribute: 'show-fingerings' },
    rhythmSyllables: { attribute: false },
    fingerings: { attribute: false },
    evaluations: { attribute: false },
    phraseSlurs: { attribute: false },
    breathMarks: { attribute: false },
    accessibleSummary: { type: String, attribute: 'accessible-summary' },
    _systems: { state: true },
    _hydrated: { state: true },
  };

  declare scoreHtml: string;
  declare locale: Locale;
  declare notation: 'rhythm' | 'treble';
  declare title: string;
  declare playheadBeat: number;
  declare totalBeats: number;
  declare countInBeat: number;
  declare isSilentBar: boolean;
  declare showRhythmSyllables: boolean;
  declare showFingerings: boolean;
  declare rhythmSyllables: readonly string[];
  declare fingerings: readonly string[];
  declare evaluations: readonly NoteEvaluation[];
  declare phraseSlurs: readonly ScoreSlurSpan[];
  declare breathMarks: readonly number[];
  declare accessibleSummary: string;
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
    this.notation = 'treble';
    this.title = '';
    this.playheadBeat = -1;
    this.totalBeats = 16;
    this.countInBeat = 0;
    this.isSilentBar = false;
    this.showRhythmSyllables = true;
    this.showFingerings = true;
    this.rhythmSyllables = [];
    this.fingerings = [];
    this.evaluations = [];
    this.phraseSlurs = [];
    this.breathMarks = [];
    this.accessibleSummary = '';
    this._systems = [];
    this._hydrated = false;
  }

  static override styles = css`
    :host {
      display: block;
      font-family: var(--onpu-font-sans, 'Zen Maru Gothic', system-ui, sans-serif);
    }

    .stage-paper {
      position: relative;
      padding-block: 22px 24px;
      padding-inline: 22px;
      border-radius: var(--onpu-radius-lg, 26px);
      border: 2.5px solid var(--onpu-gold-rim, #d49514);
      background: var(--onpu-paper, #fffbf4);
      box-shadow:
        inset 0 0 0 3px var(--onpu-paper, #fffbf4),
        inset 0 0 0 4.5px rgba(212, 149, 20, 0.38),
        var(--onpu-shadow-md, 0 3px 6px rgba(61, 38, 56, 0.07), 0 10px 24px rgba(196, 29, 114, 0.1));
      color: var(--onpu-ink, #3d2638);
      overflow: hidden;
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
      color: var(--onpu-ink, #3d2638);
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
      background: var(--onpu-paper, #fffbf4);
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
      stroke: var(--onpu-ink, #3d2638);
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

    @media (prefers-reduced-motion: reduce) {
      .playhead-line,
      .playhead-cap {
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

      const pins: OverlayEventPin[] = sys.events.map((ev: EventGeometry) => {
        const idx = globalEventIdx++;
        const head = ev.noteheads?.[0];
        return {
          index: idx,
          sourceId: ev.sourceId,
          x: head ? head.centerX : ev.anchorX,
          y: head ? head.centerY : ev.anchorY,
          staffTop,
          staffBottom,
          syllable: this.rhythmSyllables[idx],
          fingering: this.fingerings[idx],
          evaluation: this.evaluations[idx],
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

  private renderEvaluationPin(pin: OverlayEventPin) {
    const ev = pin.evaluation;
    if (!ev) return null;
    const badgeY = Math.max(10, pin.staffTop - 14);
    switch (ev.status) {
      case 'correct':
        return svg`
          <g transform="translate(${pin.x.toFixed(1)}, ${badgeY.toFixed(1)})">
            <circle r="7.5" fill="#19B87A" opacity="0.2" />
            <text y="3.5" text-anchor="middle" font-size="11" font-weight="800" fill="#0E7D52">★</text>
          </g>
        `;
      case 'early':
        return svg`
          <g transform="translate(${pin.x.toFixed(1)}, ${badgeY.toFixed(1)})">
            <text y="3.5" text-anchor="middle" font-size="11" font-weight="800" fill="#966400">←</text>
          </g>
        `;
      case 'late':
        return svg`
          <g transform="translate(${pin.x.toFixed(1)}, ${badgeY.toFixed(1)})">
            <text y="3.5" text-anchor="middle" font-size="11" font-weight="800" fill="#966400">→</text>
          </g>
        `;
      case 'false-attack':
        return svg`
          <g transform="translate(${pin.x.toFixed(1)}, ${badgeY.toFixed(1)})">
            <circle r="7.5" fill="#F54EA2" opacity="0.22" />
            <text y="3.5" text-anchor="middle" font-size="10.5" font-weight="800" fill="#C41D72">!</text>
          </g>
        `;
      case 'wrong-pitch': {
        const isSharp = (ev.centsMean ?? 0) >= 0;
        return svg`
          <g transform="translate(${pin.x.toFixed(1)}, ${badgeY.toFixed(1)})">
            <text y="3.5" text-anchor="middle" font-size="11" font-weight="800" fill="#C41D72">
              ${isSharp ? '♯' : '♭'}
            </text>
          </g>
        `;
      }
      case 'missed':
        return svg`
          <g transform="translate(${pin.x.toFixed(1)}, ${badgeY.toFixed(1)})">
            <circle r="4.5" fill="none" stroke="#C41D72" stroke-width="1.6" />
          </g>
        `;
    }
  }

  private renderSystemOverlay(sys: ProjectedSystemOverlay) {
    const firstMeasure = sys.measures[0];
    const lastMeasure = sys.measures[sys.measures.length - 1];
    const startX = firstMeasure?.noteStartX ?? 40;
    const endX = lastMeasure?.noteEndX ?? Math.max(startX + 40, sys.viewBoxWidth - 20);
    const showPlayhead = this.playheadBeat >= 0 && this.totalBeats > 0 && sys.systemIndex === 0;
    const progress = showPlayhead
      ? Math.min(1, Math.max(0, this.playheadBeat / this.totalBeats))
      : 0;
    const playheadX = startX + (endX - startX) * progress;

    const pinByIndex = new Map<number, OverlayEventPin>();
    for (const pin of sys.pins) {
      pinByIndex.set(pin.index, pin);
    }

    return html`
      <svg
        class="system-overlay"
        style="top: ${sys.top}px; left: ${sys.left}px; width: ${sys.width}px; height: ${sys.height}px;"
        viewBox="${sys.viewBoxX} ${sys.viewBoxY} ${sys.viewBoxWidth} ${sys.viewBoxHeight}"
        aria-hidden="true"
      >
        ${
          showPlayhead
            ? svg`
              <g transform="translate(${playheadX.toFixed(1)}, 0)">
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
                    x=${pin.x.toFixed(1)}
                    y=${(pin.staffBottom + syllableOffset).toFixed(1)}
                  >${pin.syllable}</text>
                `
                : null
            }
            ${
              this.showFingerings && pin.fingering
                ? svg`
                  <text
                    class="lane-fingering"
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
    if (isJa) {
      const kindLabel =
        this.notation === 'rhythm' ? '1線リズム譜（手拍子用）' : 'ト音記号5線譜（記譜C・実音B♭）';
      return `${this.title ? `${this.title}：` : ''}${kindLabel}`;
    }
    const kindLabel =
      this.notation === 'rhythm'
        ? '1-line rhythm staff for clapping'
        : 'Treble staff (written C, sounding Concert Bb)';
    return `${this.title ? `${this.title}: ` : ''}${kindLabel}`;
  }

  override render() {
    const isJa = this.locale === 'ja';
    const hasProjectedOverlay = this._systems.length > 0;
    const description = this.getAccessibleDescription();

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
            <span class="pill pill-notation">
              ${
                this.notation === 'rhythm'
                  ? isJa
                    ? '1線リズム譜'
                    : '1-Line Rhythm'
                  : isJa
                    ? 'ト音記号 · 記譜C / 実音B♭'
                    : 'Treble · Written C / Concert Bb'
              }
            </span>
            ${
              this.countInBeat > 0
                ? html`<span class="pill pill-countin" role="status" aria-live="polite">
                  ${isJa ? `カウント ${this.countInBeat}` : `Count-in ${this.countInBeat}`}
                </span>`
                : null
            }
            ${
              this.isSilentBar
                ? html`<span class="pill pill-silent" role="status">
                  ${isJa ? '体内テンポ区間' : 'Internal Pulse Bar'}
                </span>`
                : null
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
                  ${this._systems.map((sys) => this.renderSystemOverlay(sys))}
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
