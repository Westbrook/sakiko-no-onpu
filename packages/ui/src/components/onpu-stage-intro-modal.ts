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
      gap: 12px;
      padding: 20px 22px 18px;
      border-radius: 26px;
      border: 3px solid var(--onpu-gold-rim, #d49514);
      background:
        radial-gradient(circle at 12% 6%, rgba(255, 228, 77, 0.26), transparent 42%),
        radial-gradient(circle at 90% 10%, rgba(37, 197, 240, 0.2), transparent 46%),
        linear-gradient(180deg, #ffffff 0%, #fff8fc 62%, #f4f9ff 100%);
      box-shadow:
        inset 0 0 0 2.5px #ffffff,
        0 18px 42px rgba(61, 38, 56, 0.24);
    }

    .hero {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 6px;
    }

    .badges {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 6px;
    }

    .badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 11px;
      border-radius: 9999px;
      border: 1.5px solid #ffd573;
      background: linear-gradient(90deg, #fff6c2 0%, #ffe0f2 100%);
      color: #6b2d6c;
      font-size: 0.72rem;
      font-weight: 900;
      letter-spacing: 0.03em;
    }

    .badge-focus {
      border-color: #9fdcf2;
      background: linear-gradient(90deg, #e3f7ff 0%, #f1ecff 100%);
      color: #0b5f7d;
    }

    .title {
      margin: 2px 0 0;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: clamp(1.18rem, 2.6vw, 1.46rem);
      font-weight: 900;
      line-height: 1.35;
      text-wrap: balance;
    }

    .story {
      margin: 0;
      max-width: 46ch;
      font-size: 0.86rem;
      line-height: 1.6;
      color: #5c3f57;
      text-wrap: pretty;
    }

    .section {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 11px 12px;
      border-radius: 18px;
      border: 1.5px solid #f2d8e6;
      background: rgba(255, 255, 255, 0.9);
    }

    .section-heading {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 0;
      font-size: 0.82rem;
      font-weight: 900;
      color: #8d1457;
    }

    .section[data-kind='review'] .section-heading {
      color: #0b5f7d;
    }

    .concepts {
      display: flex;
      flex-direction: column;
      gap: 7px;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .concept {
      display: grid;
      grid-template-columns: auto 1fr;
      align-items: start;
      gap: 3px 9px;
    }

    .pillar {
      grid-row: span 2;
      display: inline-grid;
      place-items: center;
      min-width: 58px;
      padding: 3px 8px;
      border-radius: 9999px;
      background: linear-gradient(180deg, #ff64ad 0%, #d41b77 100%);
      color: #ffffff;
      font-size: 0.66rem;
      font-weight: 900;
      box-shadow: 0 2px 0 #8d1457;
    }

    .pillar[data-pillar='trumpet-pitch'] {
      background: linear-gradient(180deg, #25c5f0 0%, #0b82a8 100%);
      box-shadow: 0 2px 0 #065672;
    }

    .concept-name {
      font-size: 0.86rem;
      font-weight: 900;
      line-height: 1.5;
    }

    .concept-desc {
      font-size: 0.76rem;
      line-height: 1.5;
      color: #5c3f57;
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
      padding: 3px 10px;
      border-radius: 9999px;
      border: 1.5px solid #cfeaf5;
      background: #f3fbff;
      font-size: 0.76rem;
      font-weight: 800;
      line-height: 1.6;
    }

    .cta-row {
      display: flex;
      justify-content: center;
      margin-top: 2px;
    }

    .start-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 48px;
      min-width: 200px;
      padding: 10px 26px;
      border-radius: 9999px;
      border: 2.5px solid #ffffff;
      background: linear-gradient(180deg, #ff5aa5 0%, #d41b77 100%);
      color: #ffffff;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 1rem;
      font-weight: 900;
      cursor: pointer;
      touch-action: manipulation;
      box-shadow:
        0 0 0 2.5px rgba(212, 27, 119, 0.25),
        inset 0 1px 0 rgba(255, 255, 255, 0.55),
        0 4px 0 #8d1457;
      transition:
        transform 100ms cubic-bezier(0.23, 1, 0.32, 1),
        box-shadow 100ms ease-out,
        filter 100ms ease-out;
    }

    @media (hover: hover) and (pointer: fine) {
      .start-btn:hover {
        filter: brightness(1.06);
        transform: translateY(-1px);
      }
    }

    .start-btn:active {
      transform: translateY(2px) scale(0.98);
      box-shadow:
        0 0 0 2.5px rgba(212, 27, 119, 0.25),
        0 1px 0 #8d1457;
    }

    .start-btn:focus-visible {
      outline: 3px solid var(--onpu-cyan, #16b8e5);
      outline-offset: 3px;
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
          radial-gradient(circle at 12% 6%, rgba(255, 228, 77, 0.12), transparent 44%),
          radial-gradient(circle at 90% 10%, rgba(37, 197, 240, 0.14), transparent 46%),
          var(--onpu-card-gradient, linear-gradient(180deg, #271b3c 0%, #1d142e 100%));
        box-shadow:
          inset 0 0 0 2px rgba(255, 255, 255, 0.14),
          0 18px 42px rgba(5, 2, 12, 0.56);
      }

      .badge {
        border-color: rgba(242, 183, 41, 0.55);
        background: linear-gradient(90deg, #3c2b17 0%, #3a1f39 100%);
        color: #ffe8a3;
      }

      .badge-focus {
        border-color: rgba(110, 217, 250, 0.48);
        background: linear-gradient(90deg, #163348 0%, #2a2148 100%);
        color: #a6ecff;
      }

      .story {
        color: var(--onpu-ink-muted, #cbb9dc);
      }

      .section {
        border-color: rgba(190, 152, 226, 0.28);
        background: rgba(20, 13, 33, 0.72);
      }

      .section-heading {
        color: #ff9dd0;
      }

      .section[data-kind='review'] .section-heading {
        color: #7ee3ff;
      }

      .concept-desc {
        color: var(--onpu-ink-muted, #cbb9dc);
      }

      .review-chip {
        border-color: rgba(110, 217, 250, 0.35);
        background: rgba(22, 51, 72, 0.65);
        color: #dcf7ff;
      }

      .start-btn {
        border-color: rgba(255, 255, 255, 0.78);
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
    const spark = svg`<svg width="14" height="14" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.5L12.1 7.9L18.5 10L12.1 12.1L10 18.5L7.9 12.1L1.5 10L7.9 7.9Z" fill="#D49514"/></svg>`;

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
                      <li class="concept" data-concept-id=${item.id}>
                        ${this.renderPillar(item)}
                        <span class="concept-name">${this.renderRuby(item.name)}</span>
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
                        ${this.renderRuby(item.name)}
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
          </button>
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
