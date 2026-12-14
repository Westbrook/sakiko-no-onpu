import type { Locale } from '@sakiko/pedagogy';
import { css, html, LitElement } from 'lit';

export type RhythmPadMode = 'clap' | 'hold' | 'roadmap';
export type RhythmDynamicLabel = '' | 'p' | 'mf' | 'f';
export type RhythmPadFeedback = '' | 'hit' | 'early' | 'late' | 'rest-error';

export interface OnpuRhythmDownDetail {
  readonly timestampMs: number;
  readonly source: 'pointer' | 'keyboard';
}

export interface OnpuRhythmUpDetail {
  readonly timestampMs: number;
  readonly durationMs: number;
  readonly source: 'pointer' | 'keyboard';
}

/**
 * `<onpu-rhythm-pad>`
 *
 * Dual-purpose tactile rhythm surface:
 * 1. Live microphone hand-clap burst visualizer (dynamic ring + p/mf/f indicator)
 * 2. Zero-delay pointerdown/pointerup & Spacebar hold-duration pad for practicing
 *    sustained note lengths, ties across beats/barlines, and disciplined silence on rests.
 */
export class OnpuRhythmPad extends LitElement {
  static override properties = {
    locale: { type: String, reflect: true },
    mode: { type: String, reflect: true },
    active: { type: Boolean, reflect: true },
    micLevel: { type: Number, attribute: 'mic-level' },
    lastDynamic: { type: String, attribute: 'last-dynamic' },
    lastFeedback: { type: String, attribute: 'last-feedback', reflect: true },
    disabled: { type: Boolean, reflect: true },
    _pressed: { state: true },
    _lastHoldMs: { state: true },
  };

  declare locale: Locale;
  declare mode: RhythmPadMode;
  declare active: boolean;
  declare micLevel: number;
  declare lastDynamic: RhythmDynamicLabel;
  declare lastFeedback: RhythmPadFeedback;
  declare disabled: boolean;
  declare _pressed: boolean;
  declare _lastHoldMs: number | null;

  private downTimestampMs: number | null = null;
  private activePointerId: number | null = null;
  private keyboardHeld = false;

  constructor() {
    super();
    this.locale = 'ja';
    this.mode = 'hold';
    this.active = false;
    this.micLevel = 0;
    this.lastDynamic = '';
    this.lastFeedback = '';
    this.disabled = false;
    this._pressed = false;
    this._lastHoldMs = null;
  }

  static override styles = css`
    :host {
      display: block;
      user-select: none;
      -webkit-user-select: none;
    }

    .pad-shell {
      position: relative;
      display: grid;
      grid-template-columns: 1fr auto;
      align-items: center;
      gap: 14px;
      min-height: 112px;
      padding-block: 16px;
      padding-inline: 20px;
      border-radius: var(--onpu-radius-lg, 24px);
      border: 2px solid var(--onpu-border, #eadee6);
      background: var(--onpu-surface, #ffffff);
      box-shadow: var(--onpu-shadow-sm, 0 1px 2px rgba(31, 27, 46, 0.06), 0 2px 6px rgba(31, 27, 46, 0.04));
      color: var(--onpu-ink, #1f1b2e);
      cursor: pointer;
      touch-action: manipulation;
      text-align: start;
      width: 100%;
      font-family: inherit;
      transition:
        transform var(--onpu-duration-instant, 90ms) var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)),
        border-color var(--onpu-duration-instant, 90ms) ease-out,
        background-color var(--onpu-duration-instant, 90ms) ease-out;
    }

    @media (hover: hover) and (pointer: fine) {
      .pad-shell:not(:disabled):hover {
        border-color: var(--onpu-coral, #e8437c);
      }
    }

    .pad-shell:focus-visible {
      outline: 3px solid var(--onpu-sky, #12a8d8);
      outline-offset: 3px;
    }

    .pad-shell[data-pressed='true'] {
      transform: scale(0.96);
      border-color: var(--onpu-coral, #e8437c);
      background: rgba(232, 67, 124, 0.08);
    }

    .pad-shell:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }

    :host([last-feedback='hit']) .pad-shell {
      border-color: var(--onpu-mint, #16a36e);
    }

    :host([last-feedback='early']) .pad-shell,
    :host([last-feedback='late']) .pad-shell {
      border-color: var(--onpu-gold, #e5a91a);
    }

    :host([last-feedback='rest-error']) .pad-shell {
      border-color: var(--onpu-coral-strong, #c7245e);
    }

    .copy {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .title {
      font-size: 1.05rem;
      font-weight: 700;
      line-height: 1.3;
    }

    .hint {
      font-size: 0.85rem;
      color: var(--onpu-ink-muted, #5c5470);
    }

    .telemetry {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-block-start: 4px;
      font-size: 0.8rem;
      font-variant-numeric: tabular-nums;
      color: var(--onpu-ink-muted, #5c5470);
    }

    .dynamic-pill {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 32px;
      min-height: 24px;
      padding-inline: 8px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-gold-soft, rgba(229, 169, 26, 0.16));
      color: var(--onpu-gold-strong, #b8800b);
      font-style: italic;
      font-weight: 800;
    }

    .feedback-pill {
      padding-block: 2px;
      padding-inline: 8px;
      border-radius: var(--onpu-radius-pill, 9999px);
      font-weight: 700;
      font-size: 0.78rem;
    }

    .feedback-pill[data-kind='hit'] {
      background: var(--onpu-mint-soft, rgba(22, 163, 110, 0.14));
      color: #0e7a50;
    }

    .feedback-pill[data-kind='early'],
    .feedback-pill[data-kind='late'] {
      background: var(--onpu-gold-soft, rgba(229, 169, 26, 0.16));
      color: #966607;
    }

    .feedback-pill[data-kind='rest-error'] {
      background: var(--onpu-coral-soft, rgba(232, 67, 124, 0.12));
      color: var(--onpu-coral-strong, #c7245e);
    }

    .ring-meter {
      position: relative;
      display: grid;
      place-items: center;
      width: 68px;
      height: 68px;
      border-radius: 50%;
      background: var(--onpu-paper, #fffdf8);
      border: 2px solid var(--onpu-border, #eadee6);
      flex-shrink: 0;
    }

    .ring-pulse {
      position: absolute;
      inset: 4px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(232, 67, 124, 0.35), rgba(18, 168, 216, 0.15));
      transform: scale(var(--pulse-scale, 0.45));
      opacity: var(--pulse-opacity, 0.2);
      transition:
        transform 70ms linear,
        opacity 70ms linear;
      pointer-events: none;
    }

    .ring-label {
      position: relative;
      font-size: 0.78rem;
      font-weight: 800;
      color: var(--onpu-coral-strong, #c7245e);
      font-variant-numeric: tabular-nums;
    }

    @media (prefers-reduced-motion: reduce) {
      .pad-shell,
      .ring-pulse {
        transition: none;
      }
    }
  `;

  private nowMs(): number {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  private beginPress(source: 'pointer' | 'keyboard'): void {
    if (this.disabled || this._pressed) return;
    const ts = this.nowMs();
    this.downTimestampMs = ts;
    this._pressed = true;
    this.dispatchEvent(
      new CustomEvent<OnpuRhythmDownDetail>('onpu-rhythm-down', {
        detail: { timestampMs: ts, source },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private endPress(source: 'pointer' | 'keyboard'): void {
    if (!this._pressed) return;
    const ts = this.nowMs();
    const durationMs =
      this.downTimestampMs !== null ? Math.max(0, Math.round(ts - this.downTimestampMs)) : 0;
    this._pressed = false;
    this.downTimestampMs = null;
    this._lastHoldMs = durationMs;
    this.dispatchEvent(
      new CustomEvent<OnpuRhythmUpDetail>('onpu-rhythm-up', {
        detail: { timestampMs: ts, durationMs, source },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private handlePointerDown(event: PointerEvent): void {
    if (this.disabled) return;
    event.preventDefault();
    this.activePointerId = event.pointerId;
    this.beginPress('pointer');
  }

  private handlePointerUp(event: PointerEvent): void {
    if (this.activePointerId !== null && event.pointerId !== this.activePointerId) return;
    this.activePointerId = null;
    this.endPress('pointer');
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (this.disabled) return;
    if (event.code !== 'Space' && event.code !== 'Enter') return;
    event.preventDefault();
    if (event.repeat || this.keyboardHeld) return;
    this.keyboardHeld = true;
    this.beginPress('keyboard');
  }

  private handleKeyUp(event: KeyboardEvent): void {
    if (event.code !== 'Space' && event.code !== 'Enter') return;
    event.preventDefault();
    if (!this.keyboardHeld) return;
    this.keyboardHeld = false;
    this.endPress('keyboard');
  }

  private getFeedbackText(): string {
    if (!this.lastFeedback) return '';
    if (this.locale === 'ja') {
      switch (this.lastFeedback) {
        case 'hit':
          return 'ぴったり！';
        case 'early':
          return 'すこし早い';
        case 'late':
          return 'すこし遅い';
        case 'rest-error':
          return '休符はおやすみ！';
      }
    }
    switch (this.lastFeedback) {
      case 'hit':
        return 'Right on beat!';
      case 'early':
        return 'Slightly early';
      case 'late':
        return 'Slightly late';
      case 'rest-error':
        return 'Rest = silence!';
    }
  }

  override render() {
    const isJa = this.locale === 'ja';
    const clampedLevel = Math.max(0, Math.min(1, this.micLevel || 0));
    const visualLevel = this._pressed ? Math.max(0.85, clampedLevel) : clampedLevel;
    const pulseScale = (0.45 + visualLevel * 0.55).toFixed(2);
    const pulseOpacity = (0.18 + visualLevel * 0.72).toFixed(2);

    const heading =
      this.mode === 'clap'
        ? isJa
          ? '手拍子クラップ ＆ タップパッド'
          : 'Hand-Clap & Tap Pad'
        : this.mode === 'roadmap'
          ? isJa
            ? '楽譜ロードマップ・タップ'
            : 'Score Roadmap Tap'
          : isJa
            ? '音の長さホールドパッド（Spaceキー対応）'
            : 'Duration Hold Pad (Spacebar Ready)';

    const sub =
      this.mode === 'clap'
        ? isJa
          ? 'マイクに向かって手拍子するか、ここをタップ！'
          : 'Clap into the mic or tap here in tempo!'
        : isJa
          ? '音符の長さだけ押しつづけよう（タイは離さず、休符は離す！）'
          : 'Hold for exact note lengths (keep holding ties, release on rests!)';

    const feedbackText = this.getFeedbackText();

    return html`
      <button
        type="button"
        class="pad-shell"
        ?disabled=${this.disabled}
        data-pressed=${this._pressed ? 'true' : 'false'}
        aria-pressed=${this._pressed ? 'true' : 'false'}
        @pointerdown=${this.handlePointerDown}
        @pointerup=${this.handlePointerUp}
        @pointercancel=${this.handlePointerUp}
        @keydown=${this.handleKeyDown}
        @keyup=${this.handleKeyUp}
      >
        <span class="copy">
          <span class="title">${heading}</span>
          <span class="hint">${sub}</span>
          <span class="telemetry">
            ${
              this.lastDynamic
                ? html`<span class="dynamic-pill" aria-label="Dynamic ${this.lastDynamic}"
                  >${this.lastDynamic}</span
                >`
                : null
            }
            ${
              feedbackText
                ? html`<span class="feedback-pill" data-kind=${this.lastFeedback}
                  >${feedbackText}</span
                >`
                : null
            }
            ${
              this._lastHoldMs !== null
                ? html`<span>${isJa ? '長さ' : 'Hold'}: ${this._lastHoldMs} ms</span>`
                : html`<span>${isJa ? 'Space / タッチ' : 'Space / Touch'}</span>`
            }
          </span>
        </span>

        <span
          class="ring-meter"
          style="--pulse-scale: ${pulseScale}; --pulse-opacity: ${pulseOpacity};"
          aria-hidden="true"
        >
          <span class="ring-pulse"></span>
          <span class="ring-label">${this._pressed ? 'HOLD' : this.active ? 'MIC' : 'TAP'}</span>
        </span>
      </button>
    `;
  }
}

export function defineOnpuRhythmPad(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-rhythm-pad')) {
    customElements.define('onpu-rhythm-pad', OnpuRhythmPad);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'onpu-rhythm-pad': OnpuRhythmPad;
  }
}
