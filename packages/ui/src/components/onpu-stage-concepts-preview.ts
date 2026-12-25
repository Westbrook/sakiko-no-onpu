import type { Locale, StageConceptItem } from '@sakiko/pedagogy';
import { css, html, LitElement, nothing, svg } from 'lit';
import { defineOnpuRubyText } from './onpu-ruby-text.ts';

/**
 * `<onpu-stage-concepts-preview>`
 *
 * Compact Quest Map Spotlight preview that surfaces the new notation symbols
 * and musical concepts introduced in the selected stage (rather than engraving
 * the entire stage score up front). 100% Lit SSR + DSD safe.
 */
export class OnpuStageConceptsPreview extends LitElement {
  static override properties = {
    locale: { type: String, reflect: true },
    furigana: { type: Boolean, reflect: true },
    focusLabel: { type: String, attribute: 'focus-label' },
    newConcepts: { attribute: false },
    reviewConcepts: { attribute: false },
  };

  declare locale: Locale;
  declare furigana: boolean;
  declare focusLabel: string;
  declare newConcepts: readonly StageConceptItem[];
  declare reviewConcepts: readonly StageConceptItem[];

  constructor() {
    super();
    this.locale = 'ja';
    this.furigana = true;
    this.focusLabel = '';
    this.newConcepts = [];
    this.reviewConcepts = [];
  }

  static override styles = css`
    :host {
      display: block;
      color: var(--onpu-ink, #3d2638);
      font-family: var(--onpu-font-sans, 'Zen Maru Gothic', system-ui, sans-serif);
    }

    .preview-shell {
      display: flex;
      flex-direction: column;
      gap: 9px;
      padding: 12px 13px;
      border-radius: 16px;
      border: 1.5px solid var(--onpu-border, #f2d8e6);
      background: var(--onpu-surface-soft, #faf5ff);
    }

    .preview-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }

    .preview-heading {
      margin: 0;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.76rem;
      font-weight: 800;
      letter-spacing: 0.03em;
      color: var(--onpu-pink-strong, #c41d72);
    }

    .preview-heading[data-kind='review'] {
      color: var(--onpu-cyan-strong, #0a7a9e);
    }

    .focus-text {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.72rem;
      font-weight: 800;
      color: var(--onpu-ink-muted, #6b5066);
    }

    .concept-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .concept-tile {
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 8px 9px;
      border-radius: 13px;
      border: 1.5px solid var(--onpu-border, #ecd8ec);
      background: var(--onpu-surface, #ffffff);
      min-width: 0;
    }

    .notation-glyph {
      display: inline-grid;
      place-items: center;
      width: 36px;
      height: 36px;
      flex-shrink: 0;
      border-radius: 10px;
      background: linear-gradient(180deg, #fff5fa 0%, #f5edff 100%);
      border: 1.5px solid rgba(196, 29, 114, 0.22);
      color: #6b2266;
    }

    .notation-glyph[data-pillar='trumpet-pitch'] {
      background: linear-gradient(180deg, #eefaff 0%, #e7f0ff 100%);
      border-color: rgba(10, 122, 158, 0.28);
      color: #095d7a;
    }

    .concept-copy {
      display: flex;
      flex-direction: column;
      gap: 1px;
      min-width: 0;
    }

    .concept-name {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.8rem;
      font-weight: 800;
      line-height: 1.3;
      color: var(--onpu-ink, #3d2638);
      overflow-wrap: anywhere;
    }

    .concept-pillar {
      font-size: 0.66rem;
      font-weight: 700;
      color: var(--onpu-ink-muted, #6b5066);
    }

    .review-line {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 5px;
      padding-top: 6px;
      border-top: 1px dashed var(--onpu-border, #e8d4e6);
      font-size: 0.7rem;
      color: var(--onpu-ink-muted, #6b5066);
    }

    .review-label {
      font-weight: 800;
      white-space: nowrap;
    }

    .review-tag {
      display: inline-flex;
      align-items: center;
      padding: 1px 8px;
      border-radius: 9999px;
      border: 1px solid var(--onpu-border, #e5d2ea);
      background: var(--onpu-surface, #ffffff);
      color: var(--onpu-ink, #3d2638);
      font-weight: 700;
      line-height: 1.5;
    }

    @media (prefers-color-scheme: dark) {
      .preview-shell {
        background: #221735;
        border-color: #493663;
      }

      .preview-heading {
        color: #ff8dc7;
      }

      .preview-heading[data-kind='review'] {
        color: #7ee3ff;
      }

      .concept-tile {
        background: #2b1e42;
        border-color: #533e70;
      }

      .notation-glyph {
        background: linear-gradient(180deg, #3b1e3d 0%, #2a1c46 100%);
        border-color: rgba(255, 118, 190, 0.38);
        color: #ffc8e6;
      }

      .notation-glyph[data-pillar='trumpet-pitch'] {
        background: linear-gradient(180deg, #173345 0%, #1c294a 100%);
        border-color: rgba(102, 214, 248, 0.4);
        color: #b7f0ff;
      }

      .review-line {
        border-top-color: #493663;
      }

      .review-tag {
        background: #2b1e42;
        border-color: #533e70;
        color: #efe3ff;
      }
    }
  `;

  private renderNotationGlyph(item: StageConceptItem) {
    const id = item.id;

    if (id.includes('quarter-rest')) {
      return svg`
        <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path
            d="M14 5 L20 12 L13 18 L19 23 C15.5 23.5 13 25.5 15 28"
            stroke="currentColor"
            stroke-width="2.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      `;
    }

    if (id.includes('half-whole-rest')) {
      return svg`
        <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <line x1="5" y1="19" x2="27" y2="19" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          <rect x="11" y="13.5" width="10" height="5.5" rx="1" fill="currentColor" />
        </svg>
      `;
    }

    if (id.includes('half-whole-sustain')) {
      return svg`
        <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <ellipse cx="13.5" cy="23" rx="5.2" ry="3.7" transform="rotate(-18 13.5 23)" stroke="currentColor" stroke-width="2.3" />
          <line x1="18.2" y1="22" x2="18.2" y2="6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
        </svg>
      `;
    }

    if (id.includes('triplet')) {
      return svg`
        <svg width="24" height="24" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <text x="16" y="8" text-anchor="middle" fill="currentColor" font-size="8.5" font-weight="900">3</text>
          <path d="M9 12 L25 12" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
          <line x1="9.5" y1="12" x2="9.5" y2="24" stroke="currentColor" stroke-width="1.9" />
          <line x1="17.2" y1="12" x2="17.2" y2="24" stroke="currentColor" stroke-width="1.9" />
          <line x1="24.8" y1="12" x2="24.8" y2="24" stroke="currentColor" stroke-width="1.9" />
          <ellipse cx="7.4" cy="24.5" rx="2.9" ry="2.2" transform="rotate(-16 7.4 24.5)" fill="currentColor" />
          <ellipse cx="15.1" cy="24.5" rx="2.9" ry="2.2" transform="rotate(-16 15.1 24.5)" fill="currentColor" />
          <ellipse cx="22.7" cy="24.5" rx="2.9" ry="2.2" transform="rotate(-16 22.7 24.5)" fill="currentColor" />
        </svg>
      `;
    }

    if (id.includes('beamed-eighths')) {
      return svg`
        <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path d="M12 9 L24 7" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" />
          <line x1="12" y1="9" x2="12" y2="23" stroke="currentColor" stroke-width="2.1" />
          <line x1="24" y1="7" x2="24" y2="21" stroke="currentColor" stroke-width="2.1" />
          <ellipse cx="9.2" cy="23.5" rx="4" ry="3" transform="rotate(-18 9.2 23.5)" fill="currentColor" />
          <ellipse cx="21.2" cy="21.5" rx="4" ry="3" transform="rotate(-18 21.2 21.5)" fill="currentColor" />
        </svg>
      `;
    }

    if (id.includes('dotted-quarter')) {
      return svg`
        <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <ellipse cx="12" cy="23" rx="4.6" ry="3.4" transform="rotate(-18 12 23)" fill="currentColor" />
          <line x1="16.2" y1="22" x2="16.2" y2="6.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
          <circle cx="21.8" cy="22.5" r="2.1" fill="currentColor" />
        </svg>
      `;
    }

    if (id.includes('tie-across')) {
      return svg`
        <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <ellipse cx="9.5" cy="20" rx="3.8" ry="2.8" transform="rotate(-18 9.5 20)" fill="currentColor" />
          <line x1="13" y1="19" x2="13" y2="7" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          <ellipse cx="21.5" cy="20" rx="3.8" ry="2.8" transform="rotate(-18 21.5 20)" fill="currentColor" />
          <line x1="25" y1="19" x2="25" y2="7" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          <path d="M10 24.5 Q15.5 29 21 24.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" />
        </svg>
      `;
    }

    if (id.includes('upbeat-eighth-rest')) {
      return svg`
        <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="9.5" cy="13.5" r="2" fill="currentColor" />
          <path d="M10 14.5 Q13 15 14 12 L10.5 25" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" />
          <ellipse cx="20.5" cy="23.5" rx="3.6" ry="2.7" transform="rotate(-18 20.5 23.5)" fill="currentColor" />
          <line x1="23.8" y1="22.5" x2="23.8" y2="8.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          <path d="M23.8 8.5 C27 10 27.5 13 25.5 15.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
      `;
    }

    if (id.includes('meter-3-4')) {
      return svg`
        <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <text x="16" y="14.5" text-anchor="middle" fill="currentColor" font-size="12.5" font-weight="900">3</text>
          <text x="16" y="27.5" text-anchor="middle" fill="currentColor" font-size="12.5" font-weight="900">4</text>
        </svg>
      `;
    }

    if (id.includes('meter-')) {
      return svg`
        <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <text x="16" y="14.5" text-anchor="middle" fill="currentColor" font-size="12.5" font-weight="900">4</text>
          <text x="16" y="27.5" text-anchor="middle" fill="currentColor" font-size="12.5" font-weight="900">4</text>
        </svg>
      `;
    }

    if (id.includes('dynamic')) {
      return svg`
        <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path d="M25 10 L7 16 L25 22" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      `;
    }

    if (id.includes('metronome')) {
      return svg`
        <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <path d="M12 6 L20 6 L24 26 L8 26 Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
          <line x1="16" y1="23" x2="23" y2="10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
          <circle cx="21" cy="13.5" r="2" fill="currentColor" />
        </svg>
      `;
    }

    if (id.startsWith('roadmap:')) {
      return svg`
        <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <circle cx="11.5" cy="12.5" r="2.1" fill="currentColor" />
          <circle cx="11.5" cy="19.5" r="2.1" fill="currentColor" />
          <line x1="17.5" y1="6" x2="17.5" y2="26" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          <line x1="22.5" y1="6" x2="22.5" y2="26" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" />
        </svg>
      `;
    }

    if (
      id.startsWith('pitch:') ||
      id.startsWith('staff:') ||
      id.startsWith('partial:') ||
      id.startsWith('intonation:')
    ) {
      const noteY =
        id.includes('c4') || id.includes('a3') || id.includes('ledger')
          ? 24.5
          : id.includes('d4')
            ? 22
            : id.includes('e4')
              ? 19.5
              : id.includes('f4')
                ? 17
                : id.includes('g4')
                  ? 14.5
                  : id.includes('a4')
                    ? 12
                    : 9.5;
      const needsLedger = noteY >= 24;
      return svg`
        <svg width="24" height="24" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <line x1="4" y1="8" x2="28" y2="8" stroke="currentColor" stroke-width="1.2" opacity="0.45" />
          <line x1="4" y1="12.5" x2="28" y2="12.5" stroke="currentColor" stroke-width="1.2" opacity="0.45" />
          <line x1="4" y1="17" x2="28" y2="17" stroke="currentColor" stroke-width="1.2" opacity="0.45" />
          <line x1="4" y1="21.5" x2="28" y2="21.5" stroke="currentColor" stroke-width="1.2" opacity="0.45" />
          ${
            needsLedger
              ? svg`<line x1="9.5" y1="24.5" x2="22.5" y2="24.5" stroke="currentColor" stroke-width="1.6" />`
              : nothing
          }
          <ellipse cx="16" cy=${noteY} rx="4.2" ry="3" transform="rotate(-16 16 ${noteY})" fill="currentColor" />
        </svg>
      `;
    }

    // Default: crisp quarter note (♩)
    return svg`
      <svg width="22" height="22" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <ellipse cx="13.5" cy="23" rx="5" ry="3.6" transform="rotate(-18 13.5 23)" fill="currentColor" />
        <line x1="18" y1="22" x2="18" y2="6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
      </svg>
    `;
  }

  override render() {
    const isJa = this.locale === 'ja';
    const hasNew = this.newConcepts.length > 0;
    const primaryList = hasNew ? this.newConcepts : this.reviewConcepts.slice(0, 4);
    const secondaryReview = hasNew ? this.reviewConcepts.slice(0, 3) : [];
    const overflowCount = hasNew ? Math.max(0, this.reviewConcepts.length - 3) : 0;

    return html`
      <div class="preview-shell">
        <div class="preview-head">
          <h3 class="preview-heading" data-kind=${hasNew ? 'new' : 'review'}>
            ${
              hasNew
                ? isJa
                  ? 'このステージの新出記号・ワザ'
                  : 'New notation & skills'
                : isJa
                  ? 'このステージで使う記号・ワザ'
                  : 'Notation & skills in this stage'
            }
          </h3>
          ${this.focusLabel ? html`<span class="focus-text">${this.focusLabel}</span>` : nothing}
        </div>

        ${
          primaryList.length > 0
            ? html`
              <ul class="concept-grid" data-testid="concept-preview-list">
                ${primaryList.map(
                  (item) => html`
                    <li class="concept-tile" data-concept-id=${item.id}>
                      <span class="notation-glyph" data-pillar=${item.pillar}>
                        ${this.renderNotationGlyph(item)}
                      </span>
                      <span class="concept-copy">
                        <span class="concept-name">
                          <onpu-ruby-text
                            .text=${item.name}
                            locale=${this.locale}
                            ?furigana=${this.furigana}
                          ></onpu-ruby-text>
                        </span>
                        <span class="concept-pillar">
                          ${
                            item.pillar === 'trumpet-pitch'
                              ? isJa
                                ? 'おと・ピッチ'
                                : 'Pitch'
                              : isJa
                                ? 'リズム・記譜'
                                : 'Notation'
                          }
                        </span>
                      </span>
                    </li>
                  `,
                )}
              </ul>
            `
            : nothing
        }

        ${
          secondaryReview.length > 0
            ? html`
              <div class="review-line">
                <span class="review-label">${isJa ? 'おさらい：' : 'Review:'}</span>
                ${secondaryReview.map(
                  (item) => html`
                    <span class="review-tag">
                      <onpu-ruby-text
                        .text=${item.name}
                        locale=${this.locale}
                        ?furigana=${this.furigana}
                      ></onpu-ruby-text>
                    </span>
                  `,
                )}
                ${overflowCount > 0 ? html`<span class="review-tag">+${overflowCount}</span>` : nothing}
              </div>
            `
            : nothing
        }
      </div>
    `;
  }
}

export function defineOnpuStageConceptsPreview(): void {
  defineOnpuRubyText();
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-stage-concepts-preview')) {
    customElements.define('onpu-stage-concepts-preview', OnpuStageConceptsPreview);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'onpu-stage-concepts-preview': OnpuStageConceptsPreview;
  }
}
