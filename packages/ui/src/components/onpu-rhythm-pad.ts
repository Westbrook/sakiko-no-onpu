import type { Locale } from '@sakiko/pedagogy';
import { css, html, LitElement, svg } from 'lit';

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
 * Dual-purpose glossy candy star-drum tactile rhythm surface:
 * 1. Live microphone hand-clap burst visualizer (star-burst ripple + p/mf/f indicator)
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
    comboCount: { type: Number, attribute: 'combo-count' },
    disabled: { type: Boolean, reflect: true },
    variant: { type: String, reflect: true },
    _pressed: { state: true },
    _lastHoldMs: { state: true },
  };

  declare locale: Locale;
  declare mode: RhythmPadMode;
  declare active: boolean;
  declare micLevel: number;
  declare lastDynamic: RhythmDynamicLabel;
  declare lastFeedback: RhythmPadFeedback;
  declare comboCount: number;
  declare disabled: boolean;
  declare variant: 'card' | 'orb';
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
    this.comboCount = 0;
    this.disabled = false;
    this.variant = 'card';
    this._pressed = false;
    this._lastHoldMs = null;
  }

  static override styles = css`
    :host {
      display: block;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
      -webkit-tap-highlight-color: transparent;
      font-family: var(--onpu-font-sans, 'Zen Maru Gothic', system-ui, sans-serif);
    }

    .pad-shell {
      position: relative;
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: center;
      gap: 14px;
      min-height: 118px;
      padding-block: 18px 16px;
      padding-inline: 22px;
      border-radius: var(--onpu-radius-lg, 26px);
      border: 2.5px solid #e7b9d2;
      background-color: var(--onpu-surface, #ffffff);
      background-image: var(
        --onpu-card-gradient,
        linear-gradient(180deg, #ffffff 0%, #fff4fa 65%, #fce4f2 100%)
      );
      box-shadow:
        inset 0 2px 0 rgba(255, 255, 255, 0.92),
        0 6px 0 #d59aba,
        var(--onpu-shadow-md, 0 3px 6px rgba(61, 38, 56, 0.07), 0 10px 24px rgba(196, 29, 114, 0.1));
      color: var(--onpu-ink, #3d2638);
      cursor: pointer;
      touch-action: manipulation;
      text-align: start;
      width: 100%;
      font-family: inherit;
      overflow: hidden;
      transition:
        transform var(--onpu-duration-instant, 90ms) var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)),
        box-shadow var(--onpu-duration-instant, 90ms) ease-out,
        border-color var(--onpu-duration-instant, 90ms) ease-out;
    }

    /* Top candy gloss sheen */
    .pad-shell::before {
      content: '';
      position: absolute;
      top: 4px;
      left: 16px;
      right: 16px;
      height: 28%;
      border-radius: 9999px;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.58) 0%, rgba(255, 255, 255, 0) 100%);
      pointer-events: none;
    }

    :host([active]) .pad-shell {
      border-color: #ffffff;
      background-color: #c41d72;
      background-image: linear-gradient(180deg, #f54ea2 0%, #d92682 54%, #9e35d8 100%);
      color: #ffffff;
      box-shadow:
        0 0 0 2.5px var(--onpu-gold-rim, #d49514),
        0 6px 0 #8b1455,
        0 14px 28px rgba(196, 29, 114, 0.3);
    }

    @media (hover: hover) and (pointer: fine) {
      :host(:not([variant='orb'])) .pad-shell:not(:disabled):hover {
        border-color: var(--onpu-pink, #f54ea2);
        transform: translateY(-1px);
      }

      :host(:not([variant='orb'])[active]) .pad-shell:not(:disabled):hover {
        border-color: #ffffff;
        transform: translateY(-2px);
      }

      :host([variant='orb']) .pad-shell:not(:disabled):hover {
        filter: brightness(1.06);
      }
    }

    .pad-shell:focus-visible {
      outline: 2px solid var(--onpu-focus, #fff4fa);
      box-shadow: 0 0 0 2px var(--onpu-focus-gap, #1c1228);
      outline-offset: 4px;
    }

    .pad-shell[data-pressed='true'] {
      transform: translateY(4px) scale(0.97);
      border-color: #ffffff;
      background-color: #c41d72;
      background-image: linear-gradient(180deg, #f54ea2 0%, #c41d72 56%, #8e56f2 100%);
      color: #ffffff;
      box-shadow:
        0 0 0 2.5px var(--onpu-gold-rim, #d49514),
        0 2px 0 #8b1455,
        0 6px 14px rgba(196, 29, 114, 0.28);
    }

    .pad-shell:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }

    :host([last-feedback='hit']) .pad-shell {
      border-color: var(--onpu-mint, #19b87a);
    }

    :host([last-feedback='early']) .pad-shell,
    :host([last-feedback='late']) .pad-shell {
      border-color: var(--onpu-gold, #f2b729);
    }

    :host([last-feedback='rest-error']) .pad-shell {
      border-color: var(--onpu-pink-strong, #c41d72);
    }

    .copy {
      position: relative;
      z-index: 1;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .title-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .title {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 1.06rem;
      font-weight: 800;
      line-height: 1.3;
    }

    .combo-sticker {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding-block: 2px;
      padding-inline: 10px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: linear-gradient(135deg, #fff3b0 0%, #f2b729 65%, #ff85c0 100%);
      border: 2px solid #ffffff;
      color: #3d2638;
      box-shadow: 0 3px 8px rgba(196, 29, 114, 0.26);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.78rem;
      font-weight: 900;
      font-variant-numeric: tabular-nums;
      letter-spacing: 0.02em;
    }

    .hint {
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--onpu-ink-muted, #6b5066);
    }

    :host([active]) .hint,
    .pad-shell[data-pressed='true'] .hint {
      color: rgba(255, 255, 255, 0.94);
    }

    .telemetry {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      margin-block-start: 4px;
      font-size: 0.8rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      color: var(--onpu-ink-muted, #6b5066);
    }

    :host([active]) .telemetry,
    .pad-shell[data-pressed='true'] .telemetry {
      color: #ffffff;
    }

    .dynamic-pill {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 32px;
      min-height: 24px;
      padding-inline: 9px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-brick-buttercream, #fff8e6);
      border: 1.5px solid var(--onpu-gold-rim, #d49514);
      color: var(--onpu-gold-strong, #966400);
      font-style: italic;
      font-weight: 900;
    }

    .feedback-pill {
      padding-block: 2px;
      padding-inline: 10px;
      border-radius: var(--onpu-radius-pill, 9999px);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-weight: 800;
      font-size: 0.78rem;
      border: 1.5px solid transparent;
    }

    .feedback-pill[data-kind='hit'] {
      background: #dcfce7;
      border-color: #19b87a;
      color: #0b5d3c;
    }

    .feedback-pill[data-kind='early'],
    .feedback-pill[data-kind='late'] {
      background: #fff3c4;
      border-color: #f2b729;
      color: #7c5200;
    }

    .feedback-pill[data-kind='rest-error'] {
      background: #ffe4f1;
      border-color: #f54ea2;
      color: #a6155d;
    }

    .ring-meter {
      position: relative;
      z-index: 1;
      display: grid;
      place-items: center;
      width: 74px;
      height: 74px;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 30%, #ffffff 0%, #fff4fa 70%, #ffe0f0 100%);
      border: 2.5px solid var(--onpu-gold-rim, #d49514);
      box-shadow:
        inset 0 0 0 2px #ffffff,
        0 4px 10px rgba(61, 38, 56, 0.14);
      flex-shrink: 0;
    }

    .ring-pulse {
      position: absolute;
      inset: -4px;
      border-radius: 50%;
      border: 3px solid var(--onpu-gold, #f2b729);
      background: radial-gradient(circle, rgba(245, 78, 162, 0.34), rgba(22, 184, 229, 0.14));
      transform: scale(var(--pulse-scale, 0.55));
      opacity: var(--pulse-opacity, 0.22);
      transition:
        transform 70ms linear,
        opacity 70ms linear;
      pointer-events: none;
    }

    .star-drum-icon {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1px;
    }

    .ring-label {
      position: relative;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.72rem;
      font-weight: 900;
      letter-spacing: 0.04em;
      color: var(--onpu-pink-strong, #c41d72);
      font-variant-numeric: tabular-nums;
    }

    @media (prefers-reduced-motion: reduce) {
      .pad-shell,
      .ring-pulse {
        transition: none;
      }
    }

    /* Circular Bottom-Center Jewel Orb Variant (matches <onpu-jewel-button shape="orb">) */
    :host([variant='orb']) {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: var(--onpu-orb-size, 96px);
      height: var(--onpu-orb-size, 96px);
    }

    :host([variant='orb']) .pad-shell {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      width: 100%;
      height: 100%;
      min-height: 0;
      padding: 8px;
      border-radius: 50%;
      border: 3px solid #ffffff;
      background-color: #d41b77;
      background-image: var(
        --onpu-jewel-gradient,
        linear-gradient(180deg, #ff5aa5 0%, #d41b77 56%, #8e35d8 100%)
      );
      color: #ffffff;
      text-align: center;
      box-shadow:
        0 0 0 2.5px var(--onpu-jewel-rim, var(--onpu-gold-rim, #d49514)),
        0 5px 0 var(--onpu-jewel-lip, #8d1457),
        0 12px 24px rgba(196, 29, 114, 0.34);
    }

    :host([variant='orb']) .pad-shell[data-pressed='true'] {
      transform: translateY(3px) scale(0.96);
      box-shadow:
        0 0 0 2.5px var(--onpu-jewel-rim, var(--onpu-gold-rim, #d49514)),
        0 2px 0 var(--onpu-jewel-lip, #8d1457),
        0 6px 14px rgba(196, 29, 114, 0.3);
      filter: brightness(0.96);
    }

    :host([variant='orb']) .pad-shell::before {
      inset: 3px;
      top: 3px;
      left: 3px;
      right: 3px;
      height: auto;
      border-radius: 50%;
      background:
        radial-gradient(
          circle 9px at 30% 24%,
          rgba(255, 255, 255, 0.85) 0%,
          rgba(255, 255, 255, 0.25) 55%,
          rgba(255, 255, 255, 0) 100%
        ),
        radial-gradient(
          ellipse 78% 44% at 50% 10%,
          rgba(255, 255, 255, 0.45) 0%,
          rgba(255, 255, 255, 0.08) 65%,
          rgba(255, 255, 255, 0) 100%
        ),
        radial-gradient(
          ellipse 66% 24% at 50% 94%,
          rgba(255, 255, 255, 0.22) 0%,
          rgba(255, 255, 255, 0) 100%
        );
    }

    :host([variant='orb']) .copy {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    :host([variant='orb']) .ring-meter {
      width: 100%;
      height: 100%;
      border: 0;
      background: none;
      box-shadow: none;
    }

    :host([variant='orb']) .ring-pulse {
      inset: 4px;
      border: 0;
      background: radial-gradient(
        circle,
        rgba(255, 255, 255, 0.42) 0%,
        rgba(255, 255, 255, 0.14) 55%,
        rgba(255, 255, 255, 0) 100%
      );
    }

    :host([variant='orb']) .star-drum-icon {
      gap: 3px;
    }

    :host([variant='orb']) .ring-label {
      color: #ffffff;
      font-size: 0.86rem;
      font-weight: 900;
      line-height: 1;
      letter-spacing: 0.01em;
      text-shadow: 0 1px 2px rgba(96, 8, 56, 0.42);
    }

    @media (max-width: 680px) {
      :host([variant='orb']) .ring-label {
        font-size: 0.8rem;
      }
    }

    @media (prefers-color-scheme: dark) {
      :host(:not([variant='orb'])) .ring-meter {
        background: radial-gradient(circle at 35% 30%, #3a2757 0%, #271a3f 72%, #1d122f 100%);
        box-shadow:
          inset 0 0 0 2px rgba(255, 255, 255, 0.14),
          0 4px 12px rgba(5, 2, 12, 0.45);
      }

      :host(:not([variant='orb'])) .ring-label {
        color: #ff9dd0;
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

  /**
   * Programmatically trigger a keyboard press (e.g. from a global Spacebar listener)
   * with full visual pressed state and `onpu-rhythm-down` event dispatch.
   */
  public pressFromKeyboard(): void {
    if (this.disabled || this.keyboardHeld) return;
    this.keyboardHeld = true;
    this.beginPress('keyboard');
  }

  /**
   * Programmatically release a keyboard press started via `pressFromKeyboard()`.
   */
  public releaseFromKeyboard(): void {
    if (!this.keyboardHeld) return;
    this.keyboardHeld = false;
    this.endPress('keyboard');
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (this.disabled || event.defaultPrevented) return;
    if (event.code !== 'Space' && event.code !== 'Enter') return;
    event.preventDefault();
    if (event.repeat || this.keyboardHeld) return;
    this.keyboardHeld = true;
    this.beginPress('keyboard');
  }

  private handleKeyUp(event: KeyboardEvent): void {
    if (event.defaultPrevented) return;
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
    const visualLevel = this._pressed
      ? Math.max(0.9, clampedLevel)
      : this.lastFeedback === 'hit'
        ? Math.max(0.72, clampedLevel)
        : clampedLevel;
    const pulseScale = (0.55 + visualLevel * 0.52).toFixed(2);
    const pulseOpacity = (0.2 + visualLevel * 0.72).toFixed(2);
    const safeCombo = Math.max(0, Math.floor(this.comboCount || 0));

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
          ? 'マイクに向かって手拍子、タップ、または Space キー！'
          : 'Clap into the mic, tap here, or press Space in tempo!'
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
        @contextmenu=${(e: Event) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        @keydown=${this.handleKeyDown}
        @keyup=${this.handleKeyUp}
      >
        <span class="copy">
          <span class="title-row">
            <span class="title">${heading}</span>
            ${safeCombo >= 2 ? html`<span class="combo-sticker">×${safeCombo} COMBO!</span>` : null}
          </span>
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
                ? html`<span>
                    ${
                      this._lastHoldMs < 240
                        ? isJa
                          ? 'ショートタップ'
                          : 'Quick tap'
                        : this._lastHoldMs < 750
                          ? isJa
                            ? 'しっかりホールド'
                            : 'Steady hold'
                          : isJa
                            ? 'ロングホールド'
                            : 'Long hold'
                    }
                  </span>`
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
          <span class="star-drum-icon">
            ${
              this.variant === 'orb'
                ? svg`
                  <svg width="22" height="22" viewBox="0 0 28 28">
                    <path
                      d="M14 2.5 L17.3 9.4 L24.8 10.5 L19.4 15.8 L20.7 23.2 L14 19.7 L7.3 23.2 L8.6 15.8 L3.2 10.5 L10.7 9.4 Z"
                      fill="#ffffff"
                      stroke="rgba(255, 255, 255, 0.7)"
                      stroke-width="1"
                      stroke-linejoin="round"
                    />
                  </svg>
                `
                : svg`
                  <svg width="24" height="24" viewBox="0 0 28 28">
                    <path
                      d="M14 2.5 L17.3 9.4 L24.8 10.5 L19.4 15.8 L20.7 23.2 L14 19.7 L7.3 23.2 L8.6 15.8 L3.2 10.5 L10.7 9.4 Z"
                      fill=${this.lastFeedback === 'hit' ? '#19B87A' : '#F2B729'}
                      stroke=${this.lastFeedback === 'hit' ? '#0E7D52' : '#B87B00'}
                      stroke-width="1.6"
                      stroke-linejoin="round"
                    />
                  </svg>
                `
            }
            <span class="ring-label">${
              this.variant === 'orb'
                ? this._pressed
                  ? isJa
                    ? 'ホールド'
                    : 'Hold'
                  : isJa
                    ? 'タップ'
                    : 'Tap'
                : this._pressed
                  ? 'HOLD'
                  : this.active
                    ? 'MIC'
                    : 'TAP'
            }</span>
          </span>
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
