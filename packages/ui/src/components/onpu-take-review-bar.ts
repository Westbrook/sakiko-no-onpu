import {
  explainNoteEvaluation,
  type Locale,
  type NoteEvaluation,
  type NoteEvaluationStatus,
  summarizeTakeBreakdown,
} from '@sakiko/pedagogy';
import { css, html, LitElement } from 'lit';
import type { StarCount } from '../store.ts';
import { onpuControlStyles } from '../styles/controls.ts';
import { defineOnpuRubyText } from './onpu-ruby-text.ts';
import { resolvePrintedEventEvaluation } from './onpu-score-stage.ts';

export interface OnpuReviewSelectEventDetail {
  readonly eventIndex: number;
}

export interface OnpuReviewHearMeasureDetail {
  readonly measureIndex: number;
}

type BreakdownCategory = 'correct' | 'timing' | 'restOrTie' | 'pitch' | 'missed';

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

function matchesCategory(status: NoteEvaluationStatus, category: BreakdownCategory): boolean {
  switch (category) {
    case 'correct':
      return status === 'correct';
    case 'timing':
      return status === 'early' || status === 'late';
    case 'restOrTie':
      return status === 'false-attack';
    case 'pitch':
      return status === 'wrong-pitch';
    case 'missed':
      return status === 'missed';
  }
}

/**
 * `<onpu-take-review-bar>`
 *
 * Compact, Precure gold-trimmed In-Stage Record Inspector displayed right inside
 * the single-page Game Arena after dismissing/minimizing the Victory Popover.
 * Lets the student jump directly to timing/pitch/rest/missed spots, read concrete
 * per-note coaching via `explainNoteEvaluation()`, and compare against bar audio
 * or their own recording.
 *
 * 100% SSR + DSD safe with zero browser globals.
 */
export class OnpuTakeReviewBar extends LitElement {
  static override properties = {
    locale: { type: String, reflect: true },
    furigana: { type: Boolean, reflect: true },
    embedded: { type: Boolean, reflect: true },
    showFingerings: { type: Boolean, attribute: 'show-fingerings' },
    evaluations: { attribute: false },
    selectedEventIndex: { attribute: 'selected-event-index', converter: nullableNumberConverter },
    stars: { type: Number },
    accuracyPercent: { type: Number, attribute: 'accuracy-percent' },
    hasRecording: { type: Boolean, attribute: 'has-recording' },
    playingRecording: { type: Boolean, attribute: 'playing-recording' },
    playingMeasure: { type: Boolean, attribute: 'playing-measure' },
  };

  declare locale: Locale;
  declare furigana: boolean;
  declare embedded: boolean;
  declare showFingerings: boolean;
  declare evaluations: readonly NoteEvaluation[];
  declare selectedEventIndex: number | null;
  declare stars: StarCount;
  declare accuracyPercent: number;
  declare hasRecording: boolean;
  declare playingRecording: boolean;
  declare playingMeasure: boolean;

  constructor() {
    super();
    this.locale = 'ja';
    this.furigana = true;
    this.embedded = false;
    this.showFingerings = true;
    this.evaluations = [];
    this.selectedEventIndex = null;
    this.stars = 0;
    this.accuracyPercent = 0;
    this.hasRecording = false;
    this.playingRecording = false;
    this.playingMeasure = false;
  }

  static override styles = [
    onpuControlStyles,
    css`
    :host {
      display: block;
      color: var(--onpu-ink, #3d2638);
      font-family: var(--onpu-font-sans, 'Zen Maru Gothic', system-ui, sans-serif);
    }

    .review-bar {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 14px 16px;
      border-radius: 20px;
      border: 1.5px solid var(--onpu-border, #e7cde0);
      background: var(--onpu-surface, #fffbf4);
      box-shadow: var(--onpu-shadow-sm, 0 4px 16px rgba(61, 38, 56, 0.08));
    }

    :host([embedded]) .review-bar {
      gap: 9px;
      padding: 11px 14px;
      border-radius: 18px;
    }

    .review-top-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px 10px;
    }

    .legend-cluster {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px;
    }

    .score-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-height: 28px;
      padding: 2px 8px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: #fff4c9;
      border: 1px solid #d49514;
      color: #6b4600;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.72rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .chip-btn {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      min-height: 34px;
      padding: 4px 11px;
      border-radius: var(--onpu-radius-pill, 9999px);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.76rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      line-height: 1.15;
      white-space: nowrap;
      cursor: pointer;
      touch-action: manipulation;
      user-select: none;
      -webkit-user-select: none;
      transition:
        transform var(--onpu-duration-instant, 90ms) var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)),
        border-color var(--onpu-duration-instant, 90ms) ease-out,
        background-color var(--onpu-duration-instant, 90ms) ease-out;
    }

    /* Expand touch hit target to >= 44px while keeping compact visual height */
    .chip-btn::after {
      content: '';
      position: absolute;
      inset-block: -5px;
      inset-inline: -2px;
    }

    .chip-btn {
      min-height: 28px;
      padding: 2px 7px;
      gap: 3px;
      font-size: 0.72rem;
    }

    .chip-btn:disabled {
      opacity: 0.55;
      cursor: default;
      background: var(--onpu-surface-soft, #f3edf7);
      border: 1px solid var(--onpu-border, #e2d5eb);
      color: var(--onpu-ink-muted, #6b5066);
    }

    .chip-correct {
      background: #e6f9f0;
      border: 1px solid #19b87a;
      color: #0b5d3c;
    }

    .chip-timing {
      background: #fff4d4;
      border: 1px solid #d49514;
      color: #7a4f00;
    }

    .chip-rest-tie {
      background: #ffe8f3;
      border: 1px solid #f54ea2;
      color: #a81660;
    }

    .chip-pitch {
      background: #f3ebff;
      border: 1px solid #8e56f2;
      color: #5a24b0;
    }

    .chip-missed {
      background: #fde8f2;
      border: 1px solid #c41d72;
      color: #9e1359;
    }

    .chip-btn[data-active='true'] {
      box-shadow: 0 0 0 2px var(--onpu-ink, #3d2638);
    }

    .nav-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }

    /* Primary accent button (single surface, no triple border) */
    .btn-next-issue {
      background: linear-gradient(180deg, #ff5aa5 0%, #c41d72 100%);
      color: #ffffff;
      border: 1px solid transparent;
      box-shadow: 0 3px 10px rgba(196, 29, 114, 0.28);
      padding-inline: 13px;
    }

    /* Unified calm secondary buttons */
    .btn-ghost-gold,
    .btn-hear-bar,
    .btn-recording,
    .btn-slow {
      background: var(--onpu-pill-bg, #ffffff);
      color: var(--onpu-ink, #3d2638);
      border: 1.5px solid var(--onpu-border, #e7cde0);
    }

    .btn-hear-bar[data-playing='true'],
    .btn-recording[data-playing='true'] {
      background: var(--onpu-cyan-strong, #0a7a9e);
      border-color: var(--onpu-cyan, #16b8e5);
      color: #ffffff;
    }

    .review-detail-row {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding-top: 10px;
      border-top: 1px solid var(--onpu-border, #ead8eb);
    }

    .note-inspector {
      display: flex;
      flex-direction: column;
      gap: 7px;
      min-width: 0;
    }

    .meta-badges {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }

    .meta-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 9px;
      border-radius: var(--onpu-radius-pill, 9999px);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.72rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      line-height: 1.35;
    }

    .meta-location {
      background: var(--onpu-brick-lavender, #f7f1ff);
      border: 1px solid rgba(105, 48, 195, 0.3);
      color: var(--onpu-orchid-strong, #6930c3);
    }

    .meta-status[data-status='correct'] {
      background: #e6f9f0;
      border: 1px solid #19b87a;
      color: #0b5d3c;
    }

    .meta-status[data-status='early'],
    .meta-status[data-status='late'] {
      background: #fff4d4;
      border: 1px solid #d49514;
      color: #7a4f00;
    }

    .meta-status[data-status='false-attack'] {
      background: #ffe8f3;
      border: 1px solid #f54ea2;
      color: #a81660;
    }

    .meta-status[data-status='wrong-pitch'] {
      background: #f3ebff;
      border: 1px solid #8e56f2;
      color: #5a24b0;
    }

    .meta-status[data-status='missed'] {
      background: #fde8f2;
      border: 1px solid #c41d72;
      color: #9e1359;
    }

    .meta-metric {
      background: var(--onpu-surface-soft, #f6f0fa);
      border: 1px solid var(--onpu-border, #dfd0e8);
      color: var(--onpu-ink, #3d2638);
    }

    .meta-valve {
      background: var(--onpu-brick-buttercream, #fff8e6);
      border: 1px solid rgba(212, 149, 20, 0.55);
      color: #7a4f00;
    }

    .detail-copy {
      margin: 0;
      font-size: 0.84rem;
      line-height: 1.52;
      color: var(--onpu-ink, #3d2638);
      text-wrap: pretty;
    }

    .detail-sep {
      margin-inline: 5px;
      color: var(--onpu-ink-muted, #6b5066);
      font-weight: 800;
    }

    .detail-tip {
      color: var(--onpu-orchid-strong, #6930c3);
      font-weight: 700;
    }

    .audio-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 7px;
      flex-shrink: 0;
    }

    @media (hover: hover) and (pointer: fine) {
      .chip-btn:not(:disabled):hover,
      .action-btn:not(:disabled):hover {
        border-color: var(--onpu-pink, #f54ea2);
      }

      .btn-next-issue:not(:disabled):hover {
        filter: brightness(1.06);
      }
    }

    .chip-btn:not(:disabled):active,
    .action-btn:not(:disabled):active {
      transform: scale(0.97);
    }

    .chip-btn:focus-visible,
    .action-btn:focus-visible {
      outline: 2px solid var(--onpu-focus, #fff4fa);
      box-shadow: 0 0 0 2px var(--onpu-focus-gap, #1c1228);
      outline-offset: 2px;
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

    @media (prefers-color-scheme: dark) {
      .review-bar {
        background: #1f1530;
        border-color: #493663;
        box-shadow: 0 8px 24px rgba(5, 2, 12, 0.42);
      }

      .review-detail-row {
        border-top-color: #3d2c56;
      }

      .score-pill {
        background: #362812;
        border-color: #d49514;
        color: #ffe394;
      }

      .chip-btn:disabled {
        background: #271b3b;
        border-color: #43325c;
        color: #c6b6dc;
        opacity: 0.72;
      }

      .chip-correct,
      .meta-status[data-status='correct'] {
        background: #123327;
        border-color: #2fb885;
        color: #9bf2cc;
      }

      .chip-timing,
      .meta-status[data-status='early'],
      .meta-status[data-status='late'],
      .meta-valve {
        background: #382711;
        border-color: #d49514;
        color: #ffe394;
      }

      .chip-rest-tie,
      .meta-status[data-status='false-attack'] {
        background: #3b1c32;
        border-color: #f54ea2;
        color: #ffc2e2;
      }

      .chip-pitch,
      .meta-status[data-status='wrong-pitch'] {
        background: #2b1d47;
        border-color: #a47dff;
        color: #e0ceff;
      }

      .chip-missed,
      .meta-status[data-status='missed'] {
        background: #3d182d;
        border-color: #e04d97;
        color: #ffc7e4;
      }

      .meta-location {
        background: #2b1d47;
        border-color: #5b4385;
        color: #decbff;
      }

      .meta-metric {
        background: #2a1e3e;
        border-color: #513e6e;
        color: #efe3ff;
      }

      .btn-ghost-gold,
      .btn-hear-bar,
      .btn-recording,
      .btn-slow {
        background: #2b1e42;
        border-color: #574175;
        color: #f5ecff;
      }

      .btn-hear-bar[data-playing='true'],
      .btn-recording[data-playing='true'] {
        background: #116f8f;
        border-color: #4dd2f7;
        color: #ffffff;
      }

      .detail-copy {
        color: #f2e8ff;
      }

      .detail-tip {
        color: #cfadff;
      }
    }

    @media (min-width: 760px) {
      .review-detail-row {
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
      }

      .note-inspector {
        flex: 1 1 320px;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .chip-btn,
      .action-btn {
        transition: none;
      }
    }
  `,
  ];

  private emitSelectEvent(eventIndex: number): void {
    this.dispatchEvent(
      new CustomEvent<OnpuReviewSelectEventDetail>('onpu-review-select-event', {
        detail: { eventIndex },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private emitHearMeasure(measureIndex: number): void {
    this.dispatchEvent(
      new CustomEvent<OnpuReviewHearMeasureDetail>('onpu-review-hear-measure', {
        detail: { measureIndex },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private emitSimple(
    name:
      | 'onpu-review-open-popover'
      | 'onpu-review-clear'
      | 'onpu-review-play-recording'
      | 'onpu-review-slow-practice',
  ): void {
    this.dispatchEvent(
      new CustomEvent(name, {
        bubbles: true,
        composed: true,
      }),
    );
  }

  private getIndicesForCategory(category: BreakdownCategory): number[] {
    const seen = new Set<number>();
    const indices: number[] = [];
    for (let i = 0; i < this.evaluations.length; i += 1) {
      const ev = this.evaluations[i];
      if (!matchesCategory(ev.status, category)) continue;
      const printedIdx =
        typeof ev.expected?.printedEventIndex === 'number' ? ev.expected.printedEventIndex : i;
      if (!seen.has(printedIdx)) {
        seen.add(printedIdx);
        indices.push(printedIdx);
      }
    }
    return indices;
  }

  private jumpToCategory(category: BreakdownCategory, activeEventIndex: number | null): void {
    const indices = this.getIndicesForCategory(category);
    if (indices.length === 0) return;
    if (activeEventIndex !== null) {
      const curPos = indices.indexOf(activeEventIndex);
      if (curPos !== -1) {
        this.emitSelectEvent(indices[(curPos + 1) % indices.length]);
        return;
      }
    }
    this.emitSelectEvent(indices[0]);
  }

  private jumpToNextIssue(issueIndices: readonly number[], activeEventIndex: number | null): void {
    if (issueIndices.length === 0) return;
    if (activeEventIndex !== null) {
      const curPos = issueIndices.indexOf(activeEventIndex);
      if (curPos !== -1) {
        this.emitSelectEvent(issueIndices[(curPos + 1) % issueIndices.length]);
        return;
      }
    }
    this.emitSelectEvent(issueIndices[0]);
  }

  private resolveActiveEvaluation(issueIndices: readonly number[]): {
    readonly evaluation: NoteEvaluation | null;
    readonly eventIndex: number | null;
  } {
    if (this.evaluations.length === 0) {
      return { evaluation: null, eventIndex: null };
    }

    if (this.selectedEventIndex !== null) {
      const resolved = resolvePrintedEventEvaluation(this.evaluations, this.selectedEventIndex);
      if (resolved) {
        return {
          evaluation: resolved,
          eventIndex: resolved.expected?.printedEventIndex ?? this.selectedEventIndex,
        };
      }
    }

    if (issueIndices.length > 0) {
      const firstIssueIdx = issueIndices[0];
      const resolved = resolvePrintedEventEvaluation(this.evaluations, firstIssueIdx);
      if (resolved) {
        return {
          evaluation: resolved,
          eventIndex: firstIssueIdx,
        };
      }
    }

    const first = this.evaluations[0];
    return {
      evaluation: first,
      eventIndex: first.expected?.printedEventIndex ?? 0,
    };
  }

  override render() {
    const isJa = this.locale === 'ja';
    const breakdown = summarizeTakeBreakdown(this.evaluations);
    const safeStars = Math.max(0, Math.min(3, Math.round(this.stars || 0)));
    const safeAccuracy = Math.max(0, Math.min(100, Math.round(this.accuracyPercent || 0)));
    const { evaluation: activeEval, eventIndex: activeEventIndex } = this.resolveActiveEvaluation(
      breakdown.issueEventIndices,
    );
    const explanation = activeEval
      ? explainNoteEvaluation(activeEval, this.locale, { showFingerings: this.showFingerings })
      : null;
    const activeStatus = activeEval?.status ?? null;

    return html`
      <section
        class="review-bar"
        role="region"
        aria-label=${isJa ? '演奏きろくのくわしい確認バー' : 'In-stage take review bar'}
      >
        <div class="review-top-row">
          <div class="legend-cluster">
            ${
              !this.embedded
                ? html`
                  <span class="score-pill">
                    <span aria-hidden="true">★</span>
                    ${safeStars}/3 · ${safeAccuracy}%
                  </span>
                `
                : null
            }

            <button
              type="button"
              class="chip-btn chip-correct"
              data-testid="review-chip-correct"
              data-active=${activeStatus === 'correct' ? 'true' : 'false'}
              ?disabled=${breakdown.correct === 0}
              @click=${() => this.jumpToCategory('correct', activeEventIndex)}
            >
              <span aria-hidden="true">★</span>
              <span>${breakdown.correct}</span>
              <span class="sr-only">${isJa ? 'バッチリ' : 'Correct'}</span>
            </button>

            <button
              type="button"
              class="chip-btn chip-timing"
              data-testid="review-chip-timing"
              data-active=${activeStatus === 'early' || activeStatus === 'late' ? 'true' : 'false'}
              ?disabled=${breakdown.timing === 0}
              @click=${() => this.jumpToCategory('timing', activeEventIndex)}
            >
              <span aria-hidden="true">←/→</span>
              <span>${breakdown.timing}</span>
              <span class="sr-only">${isJa ? 'タイミングのずれ' : 'Timing early or late'}</span>
            </button>

            <button
              type="button"
              class="chip-btn chip-rest-tie"
              data-testid="review-chip-rest-tie"
              data-active=${activeStatus === 'false-attack' ? 'true' : 'false'}
              ?disabled=${breakdown.restOrTie === 0}
              @click=${() => this.jumpToCategory('restOrTie', activeEventIndex)}
            >
              <span aria-hidden="true">!</span>
              <span>${breakdown.restOrTie}</span>
              <span class="sr-only">${isJa ? '休符・タイのミス' : 'Rest or tie error'}</span>
            </button>

            <button
              type="button"
              class="chip-btn chip-pitch"
              data-testid="review-chip-pitch"
              data-active=${activeStatus === 'wrong-pitch' ? 'true' : 'false'}
              ?disabled=${breakdown.pitch === 0}
              @click=${() => this.jumpToCategory('pitch', activeEventIndex)}
            >
              <span aria-hidden="true">♯/♭</span>
              <span>${breakdown.pitch}</span>
              <span class="sr-only">${isJa ? '音程のずれ' : 'Pitch off'}</span>
            </button>

            <button
              type="button"
              class="chip-btn chip-missed"
              data-testid="review-chip-missed"
              data-active=${activeStatus === 'missed' ? 'true' : 'false'}
              ?disabled=${breakdown.missed === 0}
              @click=${() => this.jumpToCategory('missed', activeEventIndex)}
            >
              <span aria-hidden="true">○</span>
              <span>${breakdown.missed}</span>
              <span class="sr-only">${isJa ? 'ぬけた音' : 'Missed notes'}</span>
            </button>
          </div>

          <div class="nav-actions">
            ${
              breakdown.issueEventIndices.length > 0
                ? html`
                  <en-button
                    variant="secondary"
                    class="onpu-btn-compact action-btn btn-next-issue"
                    data-testid="review-next-issue"
                    @click=${() =>
                      this.jumpToNextIssue(breakdown.issueEventIndices, activeEventIndex)}
                  >
                    <span slot="label">${isJa ? 'つぎの直しポイント →' : 'Next Fix →'}</span>
                  </en-button>
                `
                : null
            }

            ${
              !this.embedded
                ? html`
                  <en-button
                    variant="secondary"
                    class="onpu-btn-compact action-btn btn-ghost-gold"
                    data-testid="review-open-popover"
                    @click=${() => this.emitSimple('onpu-review-open-popover')}
                  >
                    <span slot="label">${isJa ? '結果を見る' : 'Summary'}</span>
                  </en-button>
                `
                : null
            }

            <en-button
              variant="secondary"
              class="onpu-btn-compact action-btn btn-ghost-gold"
              data-testid="review-clear"
              @click=${() => this.emitSimple('onpu-review-clear')}
            >
              <span slot="label">${isJa ? 'おわる' : 'Done'}</span>
            </en-button>
          </div>
        </div>

        <div class="review-detail-row">
          <div class="note-inspector">
            ${
              explanation && activeEval
                ? html`
                  <div class="meta-badges">
                    <span class="meta-pill meta-location">
                      <onpu-ruby-text
                        .text=${explanation.locationLabel}
                        locale=${this.locale}
                        ?furigana=${this.furigana}
                      ></onpu-ruby-text>
                    </span>

                    <span class="meta-pill meta-status" data-status=${explanation.status}>
                      <onpu-ruby-text
                        .text=${explanation.statusLabel}
                        locale=${this.locale}
                        ?furigana=${this.furigana}
                      ></onpu-ruby-text>
                    </span>

                    ${
                      explanation.timingBadge
                        ? html`<span class="meta-pill meta-metric">${explanation.timingBadge}</span>`
                        : null
                    }

                    ${
                      explanation.pitchBadge
                        ? html`<span class="meta-pill meta-metric">${explanation.pitchBadge}</span>`
                        : null
                    }

                    ${
                      explanation.valveBadge
                        ? html`<span class="meta-pill meta-valve">${explanation.valveBadge}</span>`
                        : null
                    }
                  </div>

                  <p class="detail-copy">
                    <onpu-ruby-text
                      .text=${explanation.detailText}
                      locale=${this.locale}
                      ?furigana=${this.furigana}
                    ></onpu-ruby-text>
                    <span class="detail-sep" aria-hidden="true">·</span>
                    <span class="detail-tip">
                      <onpu-ruby-text
                        .text=${explanation.fixTip}
                        locale=${this.locale}
                        ?furigana=${this.furigana}
                      ></onpu-ruby-text>
                    </span>
                  </p>
                `
                : html`
                  <p class="detail-copy">
                    ${
                      isJa
                        ? '楽譜の上のピンをタップすると、1音ずつのアドバイスが見られるよ！'
                        : 'Tap any pin on the score to inspect note-by-note coaching!'
                    }
                  </p>
                `
            }
          </div>

          <div class="audio-actions">
            <en-button
              variant="secondary"
              class="onpu-btn-compact action-btn btn-hear-bar"
              data-testid="review-hear-bar"
              data-playing=${this.playingMeasure ? 'true' : 'false'}
              aria-pressed=${this.playingMeasure ? 'true' : 'false'}
              .pressed=${this.playingMeasure}
              ?disabled=${!activeEval}
              @click=${() => {
                if (activeEval) {
                  this.emitHearMeasure(activeEval.expected.measureIndex);
                }
              }}
            >
              <span slot="label">
                ${
                  this.playingMeasure
                    ? isJa
                      ? '小節を再生中…'
                      : 'Playing Bar…'
                    : isJa
                      ? 'この小節をきく'
                      : 'Hear Bar'
                }
              </span>
            </en-button>

            ${
              this.hasRecording
                ? html`
                  <en-button
                    variant="secondary"
                    class="onpu-btn-compact action-btn btn-recording"
                    data-testid="review-play-recording"
                    data-playing=${this.playingRecording ? 'true' : 'false'}
                    aria-pressed=${this.playingRecording ? 'true' : 'false'}
                    .pressed=${this.playingRecording}
                    @click=${() => this.emitSimple('onpu-review-play-recording')}
                  >
                    <span slot="label">
                      ${
                        this.playingRecording
                          ? isJa
                            ? '録音を再生中…'
                            : 'Playing…'
                          : isJa
                            ? 'じぶんの録音'
                            : 'My Recording'
                      }
                    </span>
                  </en-button>
                `
                : null
            }

            <en-button
              variant="secondary"
              class="onpu-btn-compact action-btn btn-slow"
              data-testid="review-slow-practice"
              @click=${() => this.emitSimple('onpu-review-slow-practice')}
            >
              <span slot="label">${isJa ? '75%で練習' : 'Slow 75%'}</span>
            </en-button>
          </div>
        </div>
      </section>
    `;
  }
}

export function defineOnpuTakeReviewBar(): void {
  defineOnpuRubyText();
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-take-review-bar')) {
    customElements.define('onpu-take-review-bar', OnpuTakeReviewBar);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'onpu-take-review-bar': OnpuTakeReviewBar;
  }
}
