import type { Locale, RubyText, StageConceptItem } from '@sakiko/pedagogy';
import { css, html, LitElement, nothing, svg } from 'lit';
import { defineOnpuRubyText } from './onpu-ruby-text.ts';

/**
 * `<onpu-stage-intro-modal>`
 *
 * Short pre-stage briefing card: which world/stage this is, the stage focus,
 * and the concepts that are brand-new here (or a "review" list when the stage
 * only polishes familiar skills). Dispatches `onpu-stage-intro-start` when the
 * learner is ready. Rendered inside the app's modal backdrop, so it owns no
 * dialog semantics itself. 100% Lit SSR + DSD safe.
 */
export class OnpuStageIntroModal extends LitElement {
  static override properties = {
    locale: { type: String, reflect: true },
    furigana: { type: Boolean, reflect: true },
    worldNumber: { type: Number, attribute: 'world-number' },
    worldTitle: { attribute: false },
    stageNumber: { type: Number, attribute: 'stage-number' },
    stageName: { attribute: false },
    storyBeat: { attribute: false },
    focusLabel: { type: String, attribute: 'focus-label' },
    newConcepts: { attribute: false },
    reviewConcepts: { attribute: false },
  };

  declare locale: Locale;
  declare furigana: boolean;
  declare worldNumber: number;
  declare worldTitle: RubyText | null;
  declare stageNumber: number;
  declare stageName: RubyText | null;
  declare storyBeat: RubyText | null;
  declare focusLabel: string;
  declare newConcepts: readonly StageConceptItem[];
  declare reviewConcepts: readonly StageConceptItem[];

  constructor() {
    super();
    this.locale = 'ja';
    this.furigana = true;
    this.worldNumber = 1;
    this.worldTitle = null;
    this.stageNumber = 1;
    this.stageName = null;
    this.storyBeat = null;
    this.focusLabel = '';
    this.newConcepts = [];
    this.reviewConcepts = [];
  }

  static override styles = css`
    :host {
      display: block;
      color: var(--onpu-ink-on-light, #3d2638);
      font-family: var(--onpu-font-sans, 'Zen Maru Gothic', system-ui, sans-serif);
    }

    .card {
      display: flex;
      flex-direction: column;
      border-radius: 24px;
      border: 2.5px solid var(--onpu-gold-rim, #d49514);
      background:
        radial-gradient(ellipse 90% 140px at 14% 0%, rgba(255, 228, 77, 0.2) 0%, transparent 64%),
        radial-gradient(ellipse 80% 120px at 88% 4%, rgba(37, 197, 240, 0.16) 0%, transparent 62%),
        var(--onpu-paper, #fffbf4);
      box-shadow:
        inset 0 0 0 2px var(--onpu-curtain-inner-ring, rgba(255, 255, 255, 0.72)),
        var(--onpu-shadow-lg, 0 6px 14px rgba(61, 38, 56, 0.09), 0 20px 42px rgba(142, 86, 242, 0.16));
      overflow: hidden;
    }

    .hero {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 6px;
      padding: 20px 22px 16px;
      background:
        radial-gradient(circle at 20% 25%, rgba(245, 78, 162, 0.1) 0%, transparent 50%),
        radial-gradient(circle at 82% 20%, rgba(22, 184, 229, 0.12) 0%, transparent 52%),
        transparent;
    }

    .badges {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 4px 8px;
      padding-inline: 28px;
    }

    .badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 0;
      border: 0;
      background: transparent;
      color: #8f5e00;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.72rem;
      font-weight: 900;
      letter-spacing: 0.05em;
      text-transform: uppercase;
    }

    .badge-focus {
      color: #0b5f7d;
    }

    .badge-focus::before {
      content: '·';
      margin-inline-end: 2px;
      opacity: 0.55;
      color: currentColor;
    }

    .title {
      margin: 2px 0 0;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: clamp(1.2rem, 2.7vw, 1.48rem);
      font-weight: 900;
      line-height: 1.3;
      letter-spacing: -0.01em;
      text-wrap: balance;
    }

    .story {
      margin: 0;
      max-width: 44ch;
      font-size: 0.88rem;
      line-height: 1.52;
      color: #5c3f57;
      text-wrap: pretty;
    }

    .body {
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: 0 22px 20px;
    }

    .section {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding-block-start: 14px;
      padding-inline: 0;
      border: 0;
      border-top: 1px solid rgba(212, 149, 20, 0.28);
      border-radius: 0;
      background: transparent;
    }

    .section[data-kind='review'] {
      border-top: 1px dashed rgba(212, 149, 20, 0.26);
    }

    .section-heading {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 0;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.72rem;
      font-weight: 900;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--onpu-pink-strong, #c41d72);
    }

    .section[data-kind='review'] .section-heading {
      color: #0b5f7d;
    }

    .concepts {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .concept {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding-inline-start: 12px;
    }

    .concept::before {
      content: '';
      position: absolute;
      inset-block: 2px;
      inset-inline-start: 0;
      width: 3px;
      border-radius: 9999px;
      background: linear-gradient(180deg, #ff72b6 0%, #c41d72 100%);
    }

    .concept[data-pillar='trumpet-pitch']::before {
      background: linear-gradient(180deg, #4dd2f7 0%, #0a7a9e 100%);
    }

    .concept-meta {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 1px;
    }

    .pillar {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.68rem;
      font-weight: 900;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: #c41d72;
    }

    .pillar[data-pillar='trumpet-pitch'] {
      color: #0a7a9e;
    }

    .concept-name {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.92rem;
      font-weight: 900;
      line-height: 1.38;
    }

    .concept-desc {
      font-size: 0.82rem;
      line-height: 1.48;
      color: #5c3f57;
      text-wrap: pretty;
    }

    .review-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .review-chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 10px;
      border-radius: 9999px;
      border: 0;
      background: rgba(11, 95, 125, 0.08);
      color: #0b5f7d;
      font-size: 0.76rem;
      font-weight: 700;
      line-height: 1.45;
    }

    .review-check {
      width: 12px;
      height: 12px;
      flex: 0 0 12px;
      stroke: currentColor;
      fill: none;
      stroke-width: 2.8;
      stroke-linecap: round;
      stroke-linejoin: round;
      opacity: 0.8;
    }

    .cta-row {
      display: flex;
      margin-top: 4px;
    }

    /* Full-width primary jewel button matching Victory Curtain */
    .start-btn {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      width: 100%;
      min-height: 50px;
      padding: 10px 20px;
      border-radius: 9999px;
      border: 2px solid #ffffff;
      background-color: #c41d72;
      background-image: linear-gradient(180deg, #ef3d97 0%, #c41d72 52%, #7b3aed 100%);
      color: #ffffff;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 1rem;
      font-weight: 900;
      letter-spacing: 0.01em;
      cursor: pointer;
      touch-action: manipulation;
      user-select: none;
      -webkit-user-select: none;
      overflow: hidden;
      box-shadow:
        0 0 0 2px var(--onpu-gold-rim, #d49514),
        0 5px 0 #8c1456,
        0 10px 22px rgba(196, 29, 114, 0.32);
      transition:
        transform var(--onpu-duration-instant, 90ms) var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)),
        box-shadow var(--onpu-duration-instant, 90ms) ease-out;
    }

    .start-btn::before {
      content: '';
      position: absolute;
      top: 3px;
      left: 6%;
      width: 88%;
      height: 36%;
      border-radius: 9999px;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.44) 0%, rgba(255, 255, 255, 0) 100%);
      pointer-events: none;
    }

    .btn-icon {
      width: 17px;
      height: 17px;
      flex: 0 0 17px;
      stroke: currentColor;
      fill: none;
      stroke-width: 2.6;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    @media (hover: hover) and (pointer: fine) {
      .start-btn:hover {
        transform: translateY(-2px);
      }
    }

    .start-btn:active {
      transform: translateY(3px) scale(0.985);
    }

    .start-btn:focus-visible {
      outline: 3px solid var(--onpu-cyan, #16b8e5);
      outline-offset: 4px;
    }

    @media (max-width: 440px) {
      .hero {
        padding: 18px 16px 14px;
      }

      .body {
        padding: 0 16px 18px;
        gap: 12px;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .start-btn {
        transition: none;
      }
    }

    @media (prefers-color-scheme: dark) {
      :host {
        color: var(--onpu-ink, #f7eefc);
      }

      .card {
        background:
          radial-gradient(ellipse 90% 150px at 16% 0%, rgba(242, 183, 41, 0.12) 0%, transparent 62%),
          radial-gradient(ellipse 80% 130px at 86% 2%, rgba(22, 184, 229, 0.14) 0%, transparent 60%),
          linear-gradient(180deg, #241939 0%, #191128 100%);
        box-shadow:
          inset 0 0 0 1.5px rgba(255, 255, 255, 0.12),
          0 14px 36px rgba(5, 2, 12, 0.55);
      }

      .hero {
        background:
          radial-gradient(circle at 18% 22%, rgba(245, 78, 162, 0.18) 0%, transparent 48%),
          radial-gradient(circle at 82% 18%, rgba(22, 184, 229, 0.16) 0%, transparent 50%),
          transparent;
      }

      .badge {
        color: #ffe394;
      }

      .badge-focus {
        color: #8ee7ff;
      }

      .story {
        color: var(--onpu-ink-muted, #cbb9dc);
      }

      .section {
        border-top-color: rgba(242, 183, 41, 0.24);
      }

      .section[data-kind='review'] {
        border-top-color: rgba(242, 183, 41, 0.22);
      }

      .section-heading {
        color: #ff8bc8;
      }

      .section[data-kind='review'] .section-heading {
        color: #7ee3ff;
      }

      .pillar {
        color: #ff8bc8;
      }

      .pillar[data-pillar='trumpet-pitch'] {
        color: #7ee3ff;
      }

      .concept-name {
        color: #f7eefc;
      }

      .concept-desc {
        color: #d8c8ea;
      }

      .review-chip {
        background: rgba(126, 227, 255, 0.12);
        color: #c8f3ff;
      }

      .start-btn {
        box-shadow:
          0 0 0 2px var(--onpu-gold-rim, #d49514),
          0 5px 0 #701045,
          0 12px 28px rgba(196, 29, 114, 0.42);
      }
    }
  `;

  /** Move focus to the primary action (used by the host when the modal opens). */
  focusStart(): void {
    this.renderRoot.querySelector<HTMLButtonElement>('.start-btn')?.focus();
  }

  private handleStart(): void {
    this.dispatchEvent(
      new CustomEvent('onpu-stage-intro-start', {
        bubbles: true,
        composed: true,
      }),
    );
  }

  private renderPillar(item: StageConceptItem) {
    const isJa = this.locale === 'ja';
    const label =
      item.pillar === 'rhythm-reading'
        ? isJa
          ? 'リズム'
          : 'Rhythm'
        : isJa
          ? 'メロディ'
          : 'Melody';
    return html`<span class="pillar" data-pillar=${item.pillar}>${label}</span>`;
  }

  private renderRuby(text: RubyText | null) {
    if (!text) return nothing;
    return html`<onpu-ruby-text
      .text=${text}
      .locale=${this.locale}
      .furigana=${this.furigana}
    ></onpu-ruby-text>`;
  }

  override render() {
    const isJa = this.locale === 'ja';
    const hasNew = this.newConcepts.length > 0;
    const spark = svg`<svg width="13" height="13" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.5L12.1 7.9L18.5 10L12.1 12.1L10 18.5L7.9 12.1L1.5 10L7.9 7.9Z" fill="currentColor"/></svg>`;
    const check = svg`<svg class="review-check" viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 10.5L8.2 14.2L15.5 6.2"/></svg>`;

    return html`
      <div class="card" data-testid="stage-intro-card">
        <div class="hero">
          <div class="badges">
            <span class="badge">
              ${spark}
              <span>
                ${isJa ? `ワールド${this.worldNumber}` : `World ${this.worldNumber}`} ·
                ${isJa ? `ステージ${this.stageNumber}` : `Stage ${this.stageNumber}`}
              </span>
            </span>
            ${
              this.focusLabel
                ? html`<span class="badge badge-focus" data-testid="stage-intro-focus"
                    >${this.focusLabel}</span
                  >`
                : nothing
            }
          </div>
          <h2 class="title" id="stage-intro-title">${this.renderRuby(this.stageName)}</h2>
          ${this.storyBeat ? html`<p class="story">${this.renderRuby(this.storyBeat)}</p>` : nothing}
        </div>

        <div class="body">
          ${
            hasNew
              ? html`
                <section class="section" data-kind="new" aria-labelledby="stage-intro-new-heading">
                  <h3 class="section-heading" id="stage-intro-new-heading">
                    ${spark}
                    <span>${isJa ? 'このステージの新しいこと' : 'New in this stage'}</span>
                  </h3>
                  <ul class="concepts" data-testid="stage-intro-new-list">
                    ${this.newConcepts.map(
                      (item) => html`
                        <li
                          class="concept"
                          data-concept-id=${item.id}
                          data-pillar=${item.pillar}
                        >
                          <div class="concept-meta">
                            ${this.renderPillar(item)}
                            <span class="concept-name">${this.renderRuby(item.name)}</span>
                          </div>
                          ${
                            item.description
                              ? html`<span class="concept-desc"
                                  >${this.renderRuby(item.description)}</span
                                >`
                              : nothing
                          }
                        </li>
                      `,
                    )}
                  </ul>
                </section>
              `
              : nothing
          }

          ${
            this.reviewConcepts.length > 0
              ? html`
                <section
                  class="section"
                  data-kind="review"
                  aria-labelledby="stage-intro-review-heading"
                >
                  <h3 class="section-heading" id="stage-intro-review-heading">
                    <span>
                      ${
                        hasNew
                          ? isJa
                            ? 'これまでの力も使うよ'
                            : 'Skills you already know'
                          : isJa
                            ? 'ふくしゅうで みがこう'
                            : 'Review and polish'
                      }
                    </span>
                  </h3>
                  <ul class="review-chips" data-testid="stage-intro-review-list">
                    ${this.reviewConcepts.map(
                      (item) => html`
                        <li class="review-chip" data-concept-id=${item.id}>
                          ${check}
                          <span>${this.renderRuby(item.name)}</span>
                        </li>
                      `,
                    )}
                  </ul>
                </section>
              `
              : nothing
          }

          <div class="cta-row">
            <button
              type="button"
              class="start-btn"
              data-testid="stage-intro-start"
              @click=${this.handleStart}
            >
              <span>${isJa ? 'ステージスタート！' : "Let's Play!"}</span>
              ${svg`<svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></svg>`}
            </button>
          </div>
        </div>
      </div>
    `;
  }
}

export function defineOnpuStageIntroModal(): void {
  defineOnpuRubyText();
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-stage-intro-modal')) {
    customElements.define('onpu-stage-intro-modal', OnpuStageIntroModal);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'onpu-stage-intro-modal': OnpuStageIntroModal;
  }
}
