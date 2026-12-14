import type { Locale, ThroughLineStage } from '@sakiko/pedagogy';
import { css, html, LitElement, svg } from 'lit';

export type EmblemSize = 'sm' | 'md' | 'lg';

const STAGE_TITLES: Readonly<
  Record<ThroughLineStage, { readonly ja: string; readonly en: string }>
> = {
  1: { ja: 'リズムのタネ', en: 'Pulse Seed' },
  2: { ja: 'はじまりの音', en: 'First Spark' },
  3: { ja: 'メロディの骨格', en: 'Core Melody' },
  4: { ja: 'へんしんフレーズ', en: 'Transform Phrase' },
  5: { ja: 'フィナーレ本番', en: 'Grand Finale' },
};

/**
 * `<onpu-prism-emblem>`
 *
 * Original Pretty Cure-inspired SVG Melody Brooch / Prism Crest (Experience / Delight mode)
 * that evolves visually across Stages 1–5 as Rhythm/Reading Seeds (Sky Prism cyan) and
 * Trumpet Seeds (Cure Coral / Starlight Gold) bloom.
 */
export class OnpuPrismEmblem extends LitElement {
  static override properties = {
    stage: { type: Number, reflect: true },
    rhythmSeeds: { type: Number, attribute: 'rhythm-seeds' },
    trumpetSeeds: { type: Number, attribute: 'trumpet-seeds' },
    songTitle: { type: String, attribute: 'song-title' },
    locale: { type: String, reflect: true },
    size: { type: String, reflect: true },
    accentColor: { type: String, attribute: 'accent-color' },
  };

  declare stage: ThroughLineStage;
  declare rhythmSeeds: number;
  declare trumpetSeeds: number;
  declare songTitle: string;
  declare locale: Locale;
  declare size: EmblemSize;
  declare accentColor: string;

  constructor() {
    super();
    this.stage = 1;
    this.rhythmSeeds = 0;
    this.trumpetSeeds = 0;
    this.songTitle = '';
    this.locale = 'ja';
    this.size = 'md';
    this.accentColor = '#E8437C';
  }

  static override styles = css`
    :host {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      color: var(--onpu-ink, #1f1b2e);
    }

    .emblem-frame {
      position: relative;
      display: grid;
      place-items: center;
      border-radius: 50%;
      background: radial-gradient(
        circle at 35% 28%,
        #ffffff 0%,
        var(--onpu-paper, #fffdf8) 58%,
        rgba(232, 67, 124, 0.08) 100%
      );
      box-shadow: var(--onpu-shadow-md, 0 2px 4px rgba(31, 27, 46, 0.06), 0 8px 20px rgba(31, 27, 46, 0.08));
      transition: transform var(--onpu-duration-celebrate, 380ms) var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1));
    }

    :host([size='sm']) .emblem-frame {
      width: 72px;
      height: 72px;
    }

    :host([size='md']) .emblem-frame {
      width: 112px;
      height: 112px;
    }

    :host([size='lg']) .emblem-frame {
      width: 152px;
      height: 152px;
    }

    svg {
      width: 100%;
      height: 100%;
      overflow: visible;
    }

    .caption {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      text-align: center;
    }

    .stage-pill {
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.03em;
      padding-block: 2px;
      padding-inline: 10px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-coral-soft, rgba(232, 67, 124, 0.12));
      color: var(--onpu-coral-strong, #c7245e);
      font-variant-numeric: tabular-nums;
    }

    .seeds-readout {
      font-size: 0.72rem;
      color: var(--onpu-ink-muted, #5c5470);
      font-variant-numeric: tabular-nums;
    }

    @media (prefers-reduced-motion: reduce) {
      .emblem-frame {
        transition: none;
      }
    }
  `;

  private renderSeedBeads(count: number, side: 'left' | 'right', fill: string) {
    const clamped = Math.max(0, Math.min(5, Math.round(count)));
    const angles = side === 'left' ? [140, 160, 180, 200, 220] : [40, 20, 0, -20, -40];
    return angles.map((deg, idx) => {
      const rad = (deg * Math.PI) / 180;
      const cx = 60 + Math.cos(rad) * 48;
      const cy = 60 + Math.sin(rad) * 48;
      const bloomed = idx < clamped;
      return svg`
        <circle
          cx=${cx.toFixed(1)}
          cy=${cy.toFixed(1)}
          r=${bloomed ? '4.4' : '3.2'}
          fill=${bloomed ? fill : '#FFFFFF'}
          stroke=${fill}
          stroke-width=${bloomed ? '1.6' : '1.2'}
          opacity=${bloomed ? '1' : '0.45'}
        />
      `;
    });
  }

  override render() {
    const clampedStage = Math.max(1, Math.min(5, Math.round(this.stage || 1))) as ThroughLineStage;
    const stageInfo = STAGE_TITLES[clampedStage];
    const stageName = this.locale === 'ja' ? stageInfo.ja : stageInfo.en;
    const accent = this.accentColor || '#E8437C';
    const label =
      this.locale === 'ja'
        ? `${this.songTitle ? `${this.songTitle} ` : ''}ステージ${clampedStage} ${stageName}（リズムのタネ${this.rhythmSeeds}、トランペットのタネ${this.trumpetSeeds}）`
        : `${this.songTitle ? `${this.songTitle} ` : ''}Stage ${clampedStage}: ${stageName} (${this.rhythmSeeds} rhythm seeds, ${this.trumpetSeeds} trumpet seeds)`;

    return html`
      <div class="emblem-frame" role="img" aria-label=${label}>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <defs>
            <linearGradient id="prism-gold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#FFE082" />
              <stop offset="55%" stop-color="#E5A91A" />
              <stop offset="100%" stop-color="#C88A0B" />
            </linearGradient>
            <linearGradient id="prism-core" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color=${accent} />
              <stop offset="100%" stop-color="#12A8D8" />
            </linearGradient>
          </defs>

          <!-- Outer brass brooch ring -->
          <circle
            cx="60"
            cy="60"
            r="48"
            fill="none"
            stroke="url(#prism-gold)"
            stroke-width="2.5"
            stroke-dasharray=${clampedStage >= 3 ? 'none' : '5 4'}
          />

          <!-- Stage 2+: Twin ribbon wings -->
          ${
            clampedStage >= 2
              ? svg`
              <path
                d="M16 64 C8 52, 16 40, 28 48 C22 55, 22 65, 28 72 C16 80, 8 72, 16 64 Z"
                fill=${accent}
                opacity="0.24"
              />
              <path
                d="M104 64 C112 52, 104 40, 92 48 C98 55, 98 65, 92 72 C104 80, 112 72, 104 64 Z"
                fill="#12A8D8"
                opacity="0.24"
              />
            `
              : null
          }

          <!-- Stage 3+: Starlight halo -->
          ${
            clampedStage >= 3
              ? svg`
              <circle
                cx="60"
                cy="60"
                r="38"
                fill="none"
                stroke="#12A8D8"
                stroke-width="1.5"
                opacity="0.55"
              />
            `
              : null
          }

          <!-- Stage 4+: Four prism petals -->
          ${
            clampedStage >= 4
              ? svg`
              <g opacity="0.28">
                <ellipse cx="60" cy="28" rx="9" ry="15" fill=${accent} />
                <ellipse cx="60" cy="92" rx="9" ry="15" fill="#12A8D8" />
                <ellipse cx="28" cy="60" rx="15" ry="9" fill="#E5A91A" />
                <ellipse cx="92" cy="60" rx="15" ry="9" fill=${accent} />
              </g>
            `
              : null
          }

          <!-- Stage 5: Grand Finale starlight crown -->
          ${
            clampedStage >= 5
              ? svg`
              <path
                d="M44 21 L50 11 L60 18 L70 11 L76 21 Z"
                fill="url(#prism-gold)"
                stroke="#B8800B"
                stroke-width="1.2"
                stroke-linejoin="round"
              />
            `
              : null
          }

          <!-- Center faceted crystal -->
          <polygon
            points="60,29 84,60 60,91 36,60"
            fill="url(#prism-core)"
            opacity="0.18"
          />
          <polygon
            points="60,34 79,60 60,86 41,60"
            fill="#FFFFFF"
            stroke="url(#prism-gold)"
            stroke-width="2"
          />

          <!-- Eighth-note motif inside crystal -->
          <g fill=${accent}>
            <ellipse cx="55.5" cy="68" rx="6.2" ry="4.5" transform="rotate(-18 55.5 68)" />
            <rect x="60" y="45" width="2.8" height="22" rx="1.4" />
            <path d="M62 45 C71 47, 73 54, 67 59 C68 54, 65 51, 62 50 Z" fill="#12A8D8" />
          </g>

          <!-- Left arc: Rhythm/Reading Seeds (Sky Prism cyan) -->
          ${this.renderSeedBeads(this.rhythmSeeds, 'left', '#12A8D8')}

          <!-- Right arc: Trumpet Seeds (Cure Coral) -->
          ${this.renderSeedBeads(this.trumpetSeeds, 'right', accent)}
        </svg>
      </div>

      ${
        this.size !== 'sm'
          ? html`
            <div class="caption">
              <span class="stage-pill">Stage ${clampedStage} · ${stageName}</span>
              <span class="seeds-readout">
                ${
                  this.locale === 'ja'
                    ? `リズム ${this.rhythmSeeds}/5 ・ ラッパ ${this.trumpetSeeds}/5`
                    : `Rhythm ${this.rhythmSeeds}/5 · Horn ${this.trumpetSeeds}/5`
                }
              </span>
            </div>
          `
          : null
      }
    `;
  }
}

export function defineOnpuPrismEmblem(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-prism-emblem')) {
    customElements.define('onpu-prism-emblem', OnpuPrismEmblem);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'onpu-prism-emblem': OnpuPrismEmblem;
  }
}
