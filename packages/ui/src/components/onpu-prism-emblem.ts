import {
  getInstrumentProfile,
  type InstrumentId,
  type Locale,
  type ThroughLineStage,
} from '@sakiko/pedagogy';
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
 * Original Pretty Cure-inspired multi-faceted SVG Prism Brooch with double metallic gold rim,
 * orbiting sparkle glints, Rhythm/Reading Seeds (Sky Mint-Cyan) & Instrument Seeds (Bubblegum Pink),
 * and optional `starsEarned` shimmer.
 */
export class OnpuPrismEmblem extends LitElement {
  static override properties = {
    stage: { type: Number, reflect: true },
    rhythmSeeds: { type: Number, attribute: 'rhythm-seeds' },
    trumpetSeeds: { type: Number, attribute: 'trumpet-seeds' },
    starsEarned: { type: Number, attribute: 'stars-earned' },
    songTitle: { type: String, attribute: 'song-title' },
    locale: { type: String, reflect: true },
    instrument: { type: String, reflect: true },
    size: { type: String, reflect: true },
    accentColor: { type: String, attribute: 'accent-color' },
  };

  declare stage: ThroughLineStage;
  declare rhythmSeeds: number;
  declare trumpetSeeds: number;
  declare starsEarned: number;
  declare songTitle: string;
  declare locale: Locale;
  declare instrument: InstrumentId;
  declare size: EmblemSize;
  declare accentColor: string;

  constructor() {
    super();
    this.stage = 1;
    this.rhythmSeeds = 0;
    this.trumpetSeeds = 0;
    this.starsEarned = 0;
    this.songTitle = '';
    this.locale = 'ja';
    this.instrument = 'trumpet';
    this.size = 'md';
    this.accentColor = '#F54EA2';
  }

  static override styles = css`
    :host {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      color: var(--onpu-ink, #3d2638);
      font-family: var(--onpu-font-sans, 'Zen Maru Gothic', system-ui, sans-serif);
    }

    .emblem-frame {
      position: relative;
      display: grid;
      place-items: center;
      border-radius: 50%;
      background: radial-gradient(
        circle at 34% 26%,
        #ffffff 0%,
        #fff7fc 55%,
        rgba(142, 86, 242, 0.12) 100%
      );
      box-shadow:
        inset 0 2px 4px rgba(255, 255, 255, 0.9),
        0 4px 12px rgba(212, 149, 20, 0.24),
        var(--onpu-shadow-md, 0 3px 6px rgba(61, 38, 56, 0.07), 0 10px 24px rgba(196, 29, 114, 0.1));
      transition: transform var(--onpu-duration-celebrate, 360ms) var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1));
    }

    .emblem-frame[data-shimmer='true'] {
      box-shadow:
        inset 0 2px 4px rgba(255, 255, 255, 0.95),
        0 0 0 2.5px rgba(242, 183, 41, 0.55),
        0 6px 18px rgba(245, 78, 162, 0.24);
    }

    :host([size='sm']) .emblem-frame {
      width: 68px;
      height: 68px;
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
      gap: 3px;
      text-align: center;
    }

    .stage-pill {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.74rem;
      font-weight: 800;
      letter-spacing: 0.03em;
      padding-block: 3px;
      padding-inline: 11px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background-color: #fff4b8;
      background-image: var(
        --onpu-rainbow-pill,
        linear-gradient(90deg, #ffe44d 0%, #7cefd4 34%, #82b6ff 67%, #ff72b6 100%)
      );
      color: var(--onpu-ink, #3d2638);
      font-variant-numeric: tabular-nums;
    }

    .seeds-readout {
      font-size: 0.74rem;
      font-weight: 700;
      color: var(--onpu-ink-muted, #6b5066);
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
      const cx = 60 + Math.cos(rad) * 49;
      const cy = 60 + Math.sin(rad) * 49;
      const bloomed = idx < clamped;
      return svg`
        <circle
          cx=${cx.toFixed(1)}
          cy=${cy.toFixed(1)}
          r=${bloomed ? '4.8' : '3.2'}
          fill=${bloomed ? fill : '#FFFFFF'}
          stroke=${bloomed ? '#FFFFFF' : fill}
          stroke-width=${bloomed ? '1.6' : '1.2'}
          opacity=${bloomed ? '1' : '0.52'}
        />
      `;
    });
  }

  override render() {
    const clampedStage = Math.max(1, Math.min(5, Math.round(this.stage || 1))) as ThroughLineStage;
    const stageInfo = STAGE_TITLES[clampedStage];
    const stageName = this.locale === 'ja' ? stageInfo.ja : stageInfo.en;
    const accent = this.accentColor || '#F54EA2';
    const safeStars = Math.max(0, Math.round(this.starsEarned || 0));
    const hasShimmer = safeStars >= 6 || clampedStage >= 4;

    const instProfile = getInstrumentProfile(this.instrument);
    const label =
      this.locale === 'ja'
        ? `${this.songTitle ? `${this.songTitle} ` : ''}ステージ${clampedStage} ${stageName}（リズムのタネ${this.rhythmSeeds}、${instProfile.shortName.ja}のタネ${this.trumpetSeeds}${safeStars > 0 ? `、スター${safeStars}` : ''}）`
        : `${this.songTitle ? `${this.songTitle} ` : ''}Stage ${clampedStage}: ${stageName} (${this.rhythmSeeds} rhythm seeds, ${this.trumpetSeeds} ${instProfile.shortName.en.toLowerCase()} seeds${safeStars > 0 ? `, ${safeStars} stars` : ''})`;

    return html`
      <div class="emblem-frame" data-shimmer=${hasShimmer ? 'true' : 'false'} role="img" aria-label=${label}>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <defs>
            <linearGradient id="prism-gold-outer" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#FFF4B8" />
              <stop offset="45%" stop-color="#F2B729" />
              <stop offset="85%" stop-color="#C88A0B" />
              <stop offset="100%" stop-color="#FFE680" />
            </linearGradient>
            <linearGradient id="prism-core-facet" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color=${accent} />
              <stop offset="52%" stop-color="#8E56F2" />
              <stop offset="100%" stop-color="#16B8E5" />
            </linearGradient>
          </defs>

          <!-- Metallic gold double brooch rims -->
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke="url(#prism-gold-outer)"
            stroke-width="3"
          />
          <circle
            cx="60"
            cy="60"
            r="46"
            fill="none"
            stroke="url(#prism-gold-outer)"
            stroke-width="1.5"
            stroke-dasharray=${clampedStage >= 3 ? 'none' : '5 4'}
            opacity="0.88"
          />

          <!-- Top & bottom pearl-gold bezel studs -->
          <circle cx="60" cy="8" r="2.8" fill="#FFF4B8" stroke="#B87B00" stroke-width="1" />
          <circle cx="60" cy="112" r="2.8" fill="#FFF4B8" stroke="#B87B00" stroke-width="1" />

          <!-- Stage 2+: Twin prism ribbon wings -->
          ${
            clampedStage >= 2
              ? svg`
              <path
                d="M14 60 C6 46, 16 34, 28 45 C22 53, 22 67, 28 75 C16 86, 6 74, 14 60 Z"
                fill=${accent}
                opacity="0.28"
              />
              <path
                d="M106 60 C114 46, 104 34, 92 45 C98 53, 98 67, 92 75 C104 86, 114 74, 106 60 Z"
                fill="#16B8E5"
                opacity="0.28"
              />
            `
              : null
          }

          <!-- Stage 3+: Starlight cyan halo -->
          ${
            clampedStage >= 3
              ? svg`
              <circle
                cx="60"
                cy="60"
                r="38"
                fill="none"
                stroke="#16B8E5"
                stroke-width="1.8"
                opacity="0.62"
              />
            `
              : null
          }

          <!-- Stage 4+: Four luminous prism petals -->
          ${
            clampedStage >= 4
              ? svg`
              <g opacity="0.32">
                <ellipse cx="60" cy="27" rx="9" ry="15" fill=${accent} />
                <ellipse cx="60" cy="93" rx="9" ry="15" fill="#16B8E5" />
                <ellipse cx="27" cy="60" rx="15" ry="9" fill="#F2B729" />
                <ellipse cx="93" cy="60" rx="15" ry="9" fill="#8E56F2" />
              </g>
            `
              : null
          }

          <!-- Stage 5: Grand Finale starlight crown -->
          ${
            clampedStage >= 5
              ? svg`
              <path
                d="M42 20 L48 8 L56 16 L60 6 L64 16 L72 8 L78 20 Z"
                fill="url(#prism-gold-outer)"
                stroke="#966400"
                stroke-width="1.4"
                stroke-linejoin="round"
              />
            `
              : null
          }

          <!-- Multi-faceted prism jewel crystal -->
          <polygon
            points="60,24 88,60 60,96 32,60"
            fill="url(#prism-core-facet)"
            opacity="0.22"
          />
          <polygon
            points="60,28 83,60 60,92 37,60"
            fill="#FFFFFF"
            stroke="url(#prism-gold-outer)"
            stroke-width="2.4"
            stroke-linejoin="round"
          />
          <!-- Jewel facet planes -->
          <polygon points="60,28 83,60 60,60" fill=${accent} opacity="0.14" />
          <polygon points="60,60 83,60 60,92" fill="#8E56F2" opacity="0.15" />
          <polygon points="60,28 37,60 60,60" fill="#FFE44D" opacity="0.18" />
          <polygon points="60,60 37,60 60,92" fill="#16B8E5" opacity="0.16" />

          <!-- Eighth-note motif inside crystal -->
          <g fill=${accent}>
            <ellipse cx="55.5" cy="68.5" rx="6.4" ry="4.6" transform="rotate(-18 55.5 68.5)" />
            <rect x="60" y="44" width="3" height="23" rx="1.5" />
            <path d="M62 44 C72 46, 74 54, 67.5 60 C68.5 54, 65.5 51, 62 49.5 Z" fill="#16B8E5" />
          </g>

          <!-- Orbiting 4-point sparkle glints -->
          <path
            d="M24 24 L25.8 28.2 L30 30 L25.8 31.8 L24 36 L22.2 31.8 L18 30 L22.2 28.2 Z"
            fill="#F2B729"
            opacity=${hasShimmer ? '0.96' : '0.55'}
          />
          <path
            d="M96 24 L97.5 27.5 L101 29 L97.5 30.5 L96 34 L94.5 30.5 L91 29 L94.5 27.5 Z"
            fill="#F54EA2"
            opacity=${hasShimmer ? '0.95' : '0.45'}
          />
          ${
            safeStars > 0
              ? svg`
                <path
                  d="M95 86 L96.6 89.4 L100 91 L96.6 92.6 L95 96 L93.4 92.6 L90 91 L93.4 89.4 Z"
                  fill="#16B8E5"
                  opacity="0.92"
                />
              `
              : null
          }

          <!-- Left arc: Rhythm/Reading Seeds (Sky Mint-Cyan) -->
          ${this.renderSeedBeads(this.rhythmSeeds, 'left', '#16B8E5')}

          <!-- Right arc: Trumpet Seeds (Bubblegum Hot Pink / motif) -->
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
                    ? `リズム ${this.rhythmSeeds}/5 ・ ${instProfile.spotlightHornFreeTag.ja} ${this.trumpetSeeds}/5${safeStars > 0 ? ` ・ ★${safeStars}` : ''}`
                    : `Rhythm ${this.rhythmSeeds}/5 · ${instProfile.spotlightHornFreeTag.en} ${this.trumpetSeeds}/5${safeStars > 0 ? ` · ★${safeStars}` : ''}`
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
