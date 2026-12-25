import {
  formatOverallTimingFeel,
  type Locale,
  type NoteEvaluation,
  type RubyText,
  summarizeTakeBreakdown,
} from '@sakiko/pedagogy';
import { css, html, LitElement, svg } from 'lit';
import type { StarCount } from '../store.ts';
import { defineOnpuMascotCoach, type MascotMood } from './onpu-mascot-coach.ts';
import { defineOnpuRubyText } from './onpu-ruby-text.ts';

export type VictoryRatingVariant = 'success' | 'accent' | 'warning' | 'danger' | 'neutral';

export interface VictoryNextSuggestion {
  readonly id: string;
  readonly label: string;
  readonly sublabel?: string;
  readonly kind: 'next-world' | 'other-pillar' | 'etude' | 'review' | 'map';
  readonly targetId?: string;
}

/**
 * `<onpu-victory-curtain>`
 *
 * Angry Birds 3-star sequential burst + Duolingo XP/Combo/Accuracy celebration curtain,
 * paired with Pipon's mascot reaction, warm gold-framed coaching diagnostics, and chunky
 * 3D glossy candy CTA buttons.
 *
 * 100% SSR + DSD safe with zero browser globals.
 */
export class OnpuVictoryCurtain extends LitElement {
  static override properties = {
    locale: { type: String, reflect: true },
    furigana: { type: Boolean, reflect: true },
    stars: { type: Number, reflect: true },
    accuracyPercent: { type: Number, attribute: 'accuracy-percent' },
    xpEarned: { type: Number, attribute: 'xp-earned' },
    maxCombo: { type: Number, attribute: 'max-combo' },
    meanAbsOnsetErrorMs: { type: Number, attribute: 'mean-abs-onset-error-ms' },
    meanCentsOffset: { type: Number, attribute: 'mean-cents-offset' },
    ratingLabel: { type: String, attribute: 'rating-label' },
    ratingVariant: { type: String, attribute: 'rating-variant' },
    headline: { type: String },
    advice: { type: String },
    nextStep: { type: String, attribute: 'next-step' },
    needsMicroRepair: { type: Boolean, attribute: 'needs-micro-repair' },
    canAdvanceStage: { type: Boolean, attribute: 'can-advance-stage' },
    nextActionLabel: { type: String, attribute: 'next-action-label' },
    nextSuggestions: { attribute: false },
    aiPowered: { type: Boolean, attribute: 'ai-powered' },
    isNewBest: { type: Boolean, attribute: 'is-new-best' },
    evaluations: { attribute: false },
  };

  declare locale: Locale;
  declare furigana: boolean;
  declare stars: StarCount;
  declare accuracyPercent: number;
  declare xpEarned: number;
  declare maxCombo: number;
  declare meanAbsOnsetErrorMs: number;
  declare meanCentsOffset: number | null;
  declare ratingLabel: string;
  declare ratingVariant: VictoryRatingVariant;
  declare headline: RubyText | string;
  declare advice: RubyText | string;
  declare nextStep: RubyText | string;
  declare needsMicroRepair: boolean;
  declare canAdvanceStage: boolean;
  declare nextActionLabel: string;
  declare nextSuggestions: readonly VictoryNextSuggestion[];
  declare aiPowered: boolean;
  declare isNewBest: boolean;
  declare evaluations: readonly NoteEvaluation[];

  constructor() {
    super();
    this.locale = 'ja';
    this.furigana = true;
    this.stars = 0;
    this.accuracyPercent = 0;
    this.xpEarned = 0;
    this.maxCombo = 0;
    this.meanAbsOnsetErrorMs = 0;
    this.meanCentsOffset = null;
    this.ratingLabel = '';
    this.ratingVariant = 'accent';
    this.headline = '';
    this.advice = '';
    this.nextStep = '';
    this.needsMicroRepair = false;
    this.canAdvanceStage = false;
    this.nextActionLabel = '';
    this.nextSuggestions = [];
    this.aiPowered = false;
    this.isNewBest = false;
    this.evaluations = [];
  }

  static override styles = css`
    :host {
      display: block;
      color: var(--onpu-ink, #3d2638);
      font-family: var(--onpu-font-sans, 'Zen Maru Gothic', system-ui, sans-serif);
    }

    .curtain-card {
      border-radius: 24px;
      border: 2.5px solid var(--onpu-gold-rim, #d49514);
      background: var(--onpu-paper, #fffbf4);
      box-shadow:
        inset 0 0 0 3px #ffffff,
        var(--onpu-shadow-lg, 0 6px 14px rgba(61, 38, 56, 0.09), 0 20px 42px rgba(142, 86, 242, 0.16));
      overflow: hidden;
    }

    /* Starry twilight cosmos celebratory header */
    .cosmos-header {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      padding-block: 16px 14px;
      padding-inline: 18px;
      background: var(
        --onpu-cosmos-bg,
        radial-gradient(circle at 18% 22%, rgba(245, 78, 162, 0.36) 0%, transparent 42%),
        radial-gradient(circle at 82% 18%, rgba(22, 184, 229, 0.34) 0%, transparent 45%),
        linear-gradient(160deg, #1d1246 0%, #2e1968 54%, #47207a 100%)
      );
      color: #ffffff;
      border-bottom: 3px solid var(--onpu-gold-rim, #d49514);
      text-align: center;
      overflow: hidden;
    }

    .cosmos-stars-bg {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }

    .top-ribbons {
      position: relative;
      z-index: 1;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 8px;
    }

    .new-best-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding-block: 3px;
      padding-inline: 11px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(
        --onpu-gold-gradient,
        linear-gradient(135deg, #fff3b0 0%, #f2b729 45%, #d49514 82%, #ffe57f 100%)
      );
      color: #3d2638;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.74rem;
      font-weight: 900;
      letter-spacing: 0.04em;
      box-shadow: 0 3px 10px rgba(242, 183, 41, 0.45);
    }

    .rating-pill {
      display: inline-flex;
      align-items: center;
      padding-block: 3px;
      padding-inline: 11px;
      border-radius: var(--onpu-radius-pill, 9999px);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.74rem;
      font-weight: 800;
      border: 1.5px solid rgba(255, 255, 255, 0.35);
      background: rgba(255, 255, 255, 0.16);
      color: #ffffff;
    }

    .rating-pill[data-variant='success'] {
      background: #0e7d52;
      border-color: #7cefd4;
    }

    .rating-pill[data-variant='accent'] {
      background: #6930c3;
      border-color: #d6b8ff;
    }

    .rating-pill[data-variant='warning'] {
      background: #966400;
      border-color: #ffe44d;
    }

    .rating-pill[data-variant='danger'] {
      background: #c41d72;
      border-color: #ff9ace;
    }

    /* Angry Birds 3-star triad with 110ms staggered burst */
    .star-burst-row {
      position: relative;
      z-index: 1;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      gap: 8px;
      padding-block: 4px 0;
    }

    .star-slot {
      position: relative;
      display: grid;
      place-items: center;
      width: 54px;
      height: 54px;
    }

    .star-slot[data-pos='mid'] {
      width: 68px;
      height: 68px;
      transform: translateY(-7px);
    }

    .star-slot[data-pos='left'] {
      transform: rotate(-10deg);
    }

    .star-slot[data-pos='right'] {
      transform: rotate(10deg);
    }

    .star-svg {
      width: 100%;
      height: 100%;
      overflow: visible;
    }

    .star-slot[data-earned='true'] .star-svg {
      animation: star-burst-pop 340ms var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)) both;
      animation-delay: var(--star-delay, 0ms);
    }

    .sparkle-burst {
      opacity: 0;
    }

    .star-slot[data-earned='true'] .sparkle-burst {
      animation: sparkle-flash 420ms var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)) both;
      animation-delay: calc(var(--star-delay, 0ms) + 80ms);
    }

    @keyframes star-burst-pop {
      0% {
        opacity: 0;
        transform: scale(0.82) translateY(10px);
      }
      70% {
        opacity: 1;
        transform: scale(1.08) translateY(-2px);
      }
      100% {
        opacity: 1;
        transform: scale(1) translateY(0);
      }
    }

    @keyframes sparkle-flash {
      0% {
        opacity: 0;
        transform: scale(0.85);
      }
      45% {
        opacity: 1;
        transform: scale(1.06);
      }
      100% {
        opacity: 0.9;
        transform: scale(1);
      }
    }

    .victory-banner-title {
      position: relative;
      z-index: 1;
      margin: 0;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: clamp(1.15rem, 2.6vw, 1.45rem);
      font-weight: 900;
      letter-spacing: 0.02em;
      color: #ffffff;
      text-shadow: 0 3px 12px rgba(17, 7, 45, 0.55);
      text-wrap: balance;
    }

    /* XP + Combo + Accuracy + Diagnostics pill strip */
    .metrics-strip {
      position: relative;
      z-index: 1;
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 6px;
      margin-block-start: 2px;
    }

    .metric-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding-block: 4px;
      padding-inline: 10px;
      border-radius: var(--onpu-radius-pill, 9999px);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.8rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }

    .metric-xp {
      background: #fff3c4;
      color: #6f4900;
      border: 1.5px solid #f2b729;
    }

    .metric-accuracy {
      background: #dcfce7;
      color: #0b5d3c;
      border: 1.5px solid #19b87a;
    }

    .metric-combo {
      background: #e0f7fe;
      color: #075975;
      border: 1.5px solid #16b8e5;
    }

    .metric-diag {
      background: rgba(255, 255, 255, 0.16);
      color: #ffffff;
      border: 1.5px solid rgba(255, 255, 255, 0.3);
    }

    /* Lower body: Pipon coach + gold-framed coaching card + 3D candy CTAs */
    .curtain-body {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding-block: 14px 16px;
      padding-inline: 18px;
    }

    .coaching-card {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding-block: 10px 12px;
      padding-inline: 14px;
      border-radius: 16px;
      background: var(--onpu-card-gradient, #ffffff);
      border: 2px solid var(--onpu-gold-rim, #d49514);
      box-shadow:
        inset 0 0 0 2px rgba(255, 255, 255, 0.16),
        inset 0 0 0 3.5px rgba(212, 149, 20, 0.28),
        var(--onpu-shadow-sm, 0 2px 4px rgba(61, 38, 56, 0.06));
    }

    .coaching-block {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .coaching-label {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.74rem;
      font-weight: 800;
      color: var(--onpu-pink-strong, #c41d72);
      letter-spacing: 0.03em;
    }

    .coaching-label[data-kind='next'] {
      color: var(--onpu-orchid-strong, #6930c3);
    }

    .coaching-copy {
      margin: 0;
      font-size: 0.88rem;
      line-height: 1.48;
      color: var(--onpu-ink, #3d2638);
      text-wrap: pretty;
    }

    .breakdown-strip {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      padding-block-start: 4px;
      border-top: 1px dashed rgba(212, 149, 20, 0.3);
    }

    .breakdown-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding-block: 2px;
      padding-inline: 9px;
      border-radius: var(--onpu-radius-pill, 9999px);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.74rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }

    .breakdown-chip-correct {
      background: #e6f9f0;
      border: 1px solid #19b87a;
      color: #0b5d3c;
    }

    .breakdown-chip-timing {
      background: #fff4d4;
      border: 1px solid #d49514;
      color: #7a4f00;
    }

    .breakdown-chip-rest {
      background: #ffe8f3;
      border: 1px solid #f54ea2;
      color: #a81660;
    }

    .breakdown-chip-pitch {
      background: #f3ebff;
      border: 1px solid #8e56f2;
      color: #5a24b0;
    }

    .breakdown-chip-missed {
      background: #fde8f2;
      border: 1px solid #c41d72;
      color: #9e1359;
    }

    /* Chunky 3D Glossy Candy CTA Action Bar */
    .cta-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .candy-btn {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: 44px;
      padding-block: 8px;
      padding-inline: 16px;
      border-radius: var(--onpu-radius-pill, 9999px);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.88rem;
      font-weight: 800;
      cursor: pointer;
      touch-action: manipulation;
      user-select: none;
      -webkit-user-select: none;
      overflow: hidden;
      transition:
        transform var(--onpu-duration-instant, 90ms) var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)),
        box-shadow var(--onpu-duration-instant, 90ms) ease-out;
    }

    .candy-btn::before {
      content: '';
      position: absolute;
      top: 3px;
      left: 10%;
      width: 80%;
      height: 36%;
      border-radius: 9999px;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.45) 0%, rgba(255, 255, 255, 0) 100%);
      pointer-events: none;
    }

    .candy-btn-primary {
      background-color: #c41d72;
      background-image: linear-gradient(180deg, #e5358e 0%, #c41d72 48%, #7b3aed 100%);
      color: #ffffff;
      border: 2px solid #ffffff;
      box-shadow:
        0 0 0 2px var(--onpu-gold-rim, #d49514),
        0 5px 0 #8c1456,
        0 10px 20px rgba(196, 29, 114, 0.28);
    }

    .candy-btn-review {
      background-color: #086f91;
      background-image: linear-gradient(180deg, #16b8e5 0%, #0a7a9e 54%, #075975 100%);
      color: #ffffff;
      border: 2px solid #fff3b0;
      box-shadow:
        0 0 0 2px var(--onpu-gold-rim, #d49514),
        0 5px 0 #06485e,
        0 10px 18px rgba(10, 122, 158, 0.26);
    }

    .candy-btn-repair {
      background-color: #f2b729;
      background-image: linear-gradient(180deg, #ffe47a 0%, #f2b729 58%, #e0a214 100%);
      color: #3d2638;
      border: 2px solid #ffffff;
      box-shadow:
        0 0 0 2px #b87b00,
        0 5px 0 #8f5e00,
        0 8px 16px rgba(212, 149, 20, 0.26);
    }

    .candy-btn-replay {
      background-color: #0a7a9e;
      background-image: linear-gradient(180deg, #16b8e5 0%, #0b82a8 42%, #086382 100%);
      color: #ffffff;
      border: 2px solid #ffffff;
      box-shadow:
        0 0 0 2px #0a7a9e,
        0 5px 0 #075975,
        0 8px 16px rgba(10, 122, 158, 0.22);
    }

    .candy-btn-pin {
      background-color: var(--onpu-pill-bg, #ffffff);
      background-image: var(
        --onpu-card-gradient,
        linear-gradient(180deg, #ffffff 0%, #fff6e6 100%)
      );
      color: var(--onpu-ink, #3d2638);
      border: 2px solid var(--onpu-gold-rim, #d49514);
      box-shadow:
        0 4px 0 rgba(212, 149, 20, 0.45),
        var(--onpu-shadow-sm, 0 2px 4px rgba(61, 38, 56, 0.06));
    }

    @media (hover: hover) and (pointer: fine) {
      .candy-btn:hover {
        transform: translateY(-2px);
      }
    }

    .candy-btn:active {
      transform: translateY(3px) scale(0.97);
    }

    .candy-btn:focus-visible {
      outline: 3px solid var(--onpu-cyan, #16b8e5);
      outline-offset: 4px;
    }

    .next-suggestions-box {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 10px 12px;
      border-radius: 16px;
      background: var(
        --onpu-surface-soft,
        linear-gradient(180deg, #fffdf6 0%, #f9f2ff 100%)
      );
      border: 1.5px solid rgba(142, 86, 242, 0.35);
    }

    .next-suggestions-title {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.78rem;
      font-weight: 900;
      color: var(--onpu-orchid-strong, #6930c3);
      letter-spacing: 0.02em;
    }

    .next-suggestions-list {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .suggestion-chip-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 36px;
      padding: 5px 12px;
      border-radius: var(--onpu-radius-pill, 9999px);
      border: 1.5px solid var(--onpu-orchid, #8e56f2);
      background: var(--onpu-pill-bg, #ffffff);
      color: var(--onpu-ink, #3d2638);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.8rem;
      font-weight: 800;
      cursor: pointer;
      touch-action: manipulation;
      transition:
        transform var(--onpu-duration-instant, 90ms) var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)),
        background-color var(--onpu-duration-instant, 90ms) ease-out;
    }

    .suggestion-chip-btn:hover {
      background: var(--onpu-orchid-soft, #f5ecff);
      transform: translateY(-1px);
    }

    .suggestion-chip-btn:active {
      transform: scale(0.97);
    }

    .suggestion-chip-btn:focus-visible {
      outline: 3px solid var(--onpu-cyan, #16b8e5);
      outline-offset: 2px;
    }

    .suggestion-sub {
      font-size: 0.72rem;
      font-weight: 700;
      color: var(--onpu-ink-muted, #6b5066);
    }

    @media (prefers-reduced-motion: reduce) {
      .star-slot[data-earned='true'] .star-svg {
        animation: star-fade-only 160ms ease-out both;
        animation-delay: 0ms;
      }

      .star-slot[data-earned='true'] .sparkle-burst {
        animation: none;
        opacity: 0.9;
      }

      .candy-btn {
        transition: none;
      }
    }

    @keyframes star-fade-only {
      from {
        opacity: 0;
      }
      to {
        opacity: 1;
      }
    }
  `;

  private emitAction(
    name:
      | 'onpu-victory-next'
      | 'onpu-victory-replay'
      | 'onpu-victory-repair'
      | 'onpu-victory-pin'
      | 'onpu-victory-review',
  ): void {
    this.dispatchEvent(
      new CustomEvent(name, {
        bubbles: true,
        composed: true,
      }),
    );
  }

  private getMascotMood(): MascotMood {
    if (this.stars >= 3) return 'celebrating';
    if (this.stars === 2) return 'cheering';
    return 'encouraging';
  }

  private renderVictoryStar(index: 0 | 1 | 2) {
    const earned = this.stars > index;
    const pos = index === 0 ? 'left' : index === 1 ? 'mid' : 'right';
    const delayMs = index * 110;
    const gradId = `victory-gold-${index}`;

    return html`
      <div
        class="star-slot"
        data-pos=${pos}
        data-earned=${earned ? 'true' : 'false'}
        style="--star-delay: ${delayMs}ms;"
        aria-hidden="true"
      >
        <svg class="star-svg" viewBox="0 0 80 80">
          <defs>
            <linearGradient id=${gradId} x1="15%" y1="10%" x2="85%" y2="95%">
              <stop offset="0%" stop-color="#FFF7BA" />
              <stop offset="45%" stop-color="#F2B729" />
              <stop offset="100%" stop-color="#C78206" />
            </linearGradient>
          </defs>

          ${
            earned
              ? svg`
                <g class="sparkle-burst">
                  <path d="M12 16 L14 20 L18 22 L14 24 L12 28 L10 24 L6 22 L10 20 Z" fill="#FFE44D" />
                  <path d="M68 14 L69.5 17.5 L73 19 L69.5 20.5 L68 24 L66.5 20.5 L63 19 L66.5 17.5 Z" fill="#7CEFD4" />
                  <circle cx="67" cy="62" r="2.6" fill="#FF72B6" />
                </g>
              `
              : null
          }

          <path
            d="M40 8 L49.6 27.6 L71.2 30.8 L55.6 46 L59.2 67.6 L40 57.4 L20.8 67.6 L24.4 46 L8.8 30.8 L30.4 27.6 Z"
            fill=${earned ? `url(#${gradId})` : 'rgba(255, 255, 255, 0.1)'}
            stroke=${earned ? '#FFF6C2' : 'rgba(255, 232, 166, 0.35)'}
            stroke-width=${earned ? '3' : '2.2'}
            stroke-linejoin="round"
          />

          ${
            earned
              ? svg`
                <path
                  d="M40 14 L46.6 28.4 L40 33 L33.4 28.4 Z"
                  fill="#FFFFFF"
                  opacity="0.65"
                />
              `
              : null
          }
        </svg>
      </div>
    `;
  }

  override render() {
    const isJa = this.locale === 'ja';
    const safeStars = Math.max(0, Math.min(3, Math.round(this.stars || 0)));
    const safeAccuracy = Math.max(0, Math.min(100, Math.round(this.accuracyPercent || 0)));
    const safeXp = Math.max(0, Math.round(this.xpEarned || 0));
    const safeCombo = Math.max(0, Math.round(this.maxCombo || 0));
    const safeOnsetMs = Math.max(0, Math.round(this.meanAbsOnsetErrorMs || 0));
    const hasCents = this.meanCentsOffset !== null && Number.isFinite(this.meanCentsOffset);

    const bannerTitle =
      safeStars >= 3
        ? isJa
          ? 'パーフェクト！'
          : 'PERFECT!'
        : safeStars === 2
          ? isJa
            ? 'ナイス演奏！'
            : 'GREAT CLEAR!'
          : safeStars === 1
            ? isJa
              ? 'ステージクリア！'
              : 'STAGE CLEAR!'
            : isJa
              ? 'もうすこし！'
              : 'KEEP GOING!';

    const hasAdvice =
      typeof this.advice === 'string' ? this.advice.trim().length > 0 : Boolean(this.advice);
    const hasNextStep =
      typeof this.nextStep === 'string' ? this.nextStep.trim().length > 0 : Boolean(this.nextStep);
    const hasEvaluations = this.evaluations.length > 0;
    const breakdown = hasEvaluations ? summarizeTakeBreakdown(this.evaluations) : null;

    return html`
      <section
        class="curtain-card"
        role="region"
        aria-label=${
          isJa
            ? `演奏結果：スター ${safeStars}個・正確さ ${safeAccuracy}%・プラス ${safeXp} XP`
            : `Take Result: ${safeStars} of 3 stars, ${safeAccuracy}% accuracy, +${safeXp} XP`
        }
      >
        <div class="cosmos-header">
          <svg class="cosmos-stars-bg" viewBox="0 0 600 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <circle cx="48" cy="36" r="2.2" fill="#FFF4B8" opacity="0.85" />
            <circle cx="116" cy="148" r="1.8" fill="#7CEFD4" opacity="0.8" />
            <circle cx="192" cy="44" r="1.6" fill="#FF9ACE" opacity="0.8" />
            <circle cx="420" cy="34" r="2.2" fill="#FFF4B8" opacity="0.85" />
            <circle cx="514" cy="72" r="2" fill="#82B6FF" opacity="0.82" />
            <circle cx="556" cy="158" r="2.4" fill="#FF72B6" opacity="0.78" />
            <path d="M84 64 L86 69 L91 71 L86 73 L84 78 L82 73 L77 71 L82 69 Z" fill="#FFE44D" opacity="0.75" />
            <path d="M524 122 L526 127 L531 129 L526 131 L524 136 L522 131 L517 129 L522 127 Z" fill="#7CEFD4" opacity="0.78" />
          </svg>

          <div class="top-ribbons">
            ${
              this.isNewBest
                ? html`<span class="new-best-pill">${isJa ? 'じこベスト更新！' : 'NEW BEST!'}</span>`
                : null
            }
            ${
              this.ratingLabel
                ? html`
                  <span class="rating-pill" data-variant=${this.ratingVariant || 'accent'}>
                    ${this.ratingLabel}
                  </span>
                `
                : null
            }
          </div>

          <div
            class="star-burst-row"
            role="img"
            aria-label=${isJa ? `3つ星のうち${safeStars}つ獲得` : `${safeStars} of 3 stars earned`}
          >
            ${this.renderVictoryStar(0)}
            ${this.renderVictoryStar(1)}
            ${this.renderVictoryStar(2)}
          </div>

          <h3 class="victory-banner-title">${bannerTitle}</h3>

          <div class="metrics-strip">
            <span class="metric-pill metric-xp">+${safeXp} XP</span>
            <span class="metric-pill metric-accuracy">${safeAccuracy}%</span>
            <span class="metric-pill metric-combo">${safeCombo} COMBO</span>
            <span class="metric-pill metric-diag" data-testid="victory-timing-feel">
              ${formatOverallTimingFeel(safeOnsetMs, this.locale)}
            </span>
            ${
              hasCents && this.meanCentsOffset !== null
                ? html`
                  <span class="metric-pill metric-diag">
                    ${
                      Math.abs(this.meanCentsOffset) <= 10
                        ? isJa
                          ? '音程ぴったり'
                          : 'In tune'
                        : this.meanCentsOffset > 0
                          ? isJa
                            ? 'すこし高め'
                            : 'Slightly sharp'
                          : isJa
                            ? 'すこし低め'
                            : 'Slightly flat'
                    }
                  </span>
                `
                : null
            }
          </div>
        </div>

        <div class="curtain-body">
          <onpu-mascot-coach
            compact
            mood=${this.getMascotMood()}
            locale=${this.locale}
            ?furigana=${this.furigana}
            .message=${this.headline || bannerTitle}
            badge-text=${this.aiPowered ? (isJa ? 'AIコーチ' : 'AI Coach') : isJa ? 'コーチ' : 'Coach'}
          ></onpu-mascot-coach>

          ${
            hasAdvice || hasNextStep || breakdown
              ? html`
                <div class="coaching-card">
                  ${
                    hasAdvice
                      ? html`
                        <div class="coaching-block">
                          <span class="coaching-label">
                            ${isJa ? 'ポイント' : 'Tip'}
                          </span>
                          <p class="coaching-copy">
                            <onpu-ruby-text
                              .text=${this.advice}
                              locale=${this.locale}
                              ?furigana=${this.furigana}
                            ></onpu-ruby-text>
                          </p>
                        </div>
                      `
                      : null
                  }
                  ${
                    hasNextStep
                      ? html`
                        <div class="coaching-block">
                          <span class="coaching-label" data-kind="next">
                            ${isJa ? 'つぎの目標' : 'Next'}
                          </span>
                          <p class="coaching-copy">
                            <onpu-ruby-text
                              .text=${this.nextStep}
                              locale=${this.locale}
                              ?furigana=${this.furigana}
                            ></onpu-ruby-text>
                          </p>
                        </div>
                      `
                      : null
                  }
                  ${
                    breakdown
                      ? html`
                        <div
                          class="breakdown-strip"
                          data-testid="victory-breakdown-strip"
                          aria-label=${isJa ? '音ごとの内訳' : 'Note breakdown'}
                        >
                          <span class="breakdown-chip breakdown-chip-correct">
                            ★ ${breakdown.correct}
                          </span>
                          <span class="breakdown-chip breakdown-chip-timing">
                            ←/→ ${breakdown.timing}
                          </span>
                          <span class="breakdown-chip breakdown-chip-rest">
                            ! ${breakdown.restOrTie}
                          </span>
                          ${
                            breakdown.pitch > 0
                              ? html`
                                <span class="breakdown-chip breakdown-chip-pitch">
                                  ♯/♭ ${breakdown.pitch}
                                </span>
                              `
                              : null
                          }
                          <span class="breakdown-chip breakdown-chip-missed">
                            ○ ${breakdown.missed}
                          </span>
                        </div>
                      `
                      : null
                  }
                </div>
              `
              : null
          }

          ${
            Array.isArray(this.nextSuggestions) && this.nextSuggestions.length > 0
              ? html`
                <div class="next-suggestions-box" data-testid="victory-next-suggestions">
                  <span class="next-suggestions-title">
                    ${isJa ? 'つぎのおすすめクエスト' : 'Suggested Next Quests'}
                  </span>
                  <div class="next-suggestions-list">
                    ${this.nextSuggestions.map(
                      (item) => html`
                        <button
                          type="button"
                          class="suggestion-chip-btn"
                          data-testid="victory-suggestion-${item.id}"
                          @click=${() => {
                            this.dispatchEvent(
                              new CustomEvent<VictoryNextSuggestion>('onpu-victory-suggestion', {
                                detail: item,
                                bubbles: true,
                                composed: true,
                              }),
                            );
                          }}
                        >
                          <span>${item.label}</span>
                          ${
                            item.sublabel
                              ? html`<span class="suggestion-sub">${item.sublabel}</span>`
                              : null
                          }
                        </button>
                      `,
                    )}
                  </div>
                </div>
              `
              : null
          }

          <div class="cta-row">
            ${
              this.canAdvanceStage
                ? html`
                  <button
                    type="button"
                    class="candy-btn candy-btn-primary"
                    data-testid="victory-next-button"
                    @click=${() => this.emitAction('onpu-victory-next')}
                  >
                    ${this.nextActionLabel || (isJa ? 'つぎへ' : 'Next Stage')}
                  </button>
                `
                : null
            }

            ${
              hasEvaluations
                ? html`
                  <button
                    type="button"
                    class="candy-btn candy-btn-review"
                    data-testid="victory-review-button"
                    @click=${() => this.emitAction('onpu-victory-review')}
                  >
                    ${isJa ? '楽譜でくわしく見る' : 'Review on Score'}
                  </button>
                `
                : null
            }

            ${
              this.needsMicroRepair
                ? html`
                  <button
                    type="button"
                    class="candy-btn candy-btn-repair"
                    data-testid="micro-repair-button"
                    @click=${() => this.emitAction('onpu-victory-repair')}
                  >
                    ${isJa ? 'スロー魔法リプレイ (75%)' : 'Slow-Mo (75%)'}
                  </button>
                `
                : null
            }

            <button
              type="button"
              class="candy-btn candy-btn-replay"
              data-testid="victory-replay-button"
              @click=${() => this.emitAction('onpu-victory-replay')}
            >
              ${isJa ? 'もういちど' : 'Replay'}
            </button>

            <button
              type="button"
              class="candy-btn candy-btn-pin"
              data-testid="pin-keepsake-button"
              @click=${() => this.emitAction('onpu-victory-pin')}
            >
              ${isJa ? 'おもいで保存' : 'Save Keepsake'}
            </button>
          </div>
        </div>
      </section>
    `;
  }
}

export function defineOnpuVictoryCurtain(): void {
  defineOnpuRubyText();
  defineOnpuMascotCoach();
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-victory-curtain')) {
    customElements.define('onpu-victory-curtain', OnpuVictoryCurtain);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'onpu-victory-curtain': OnpuVictoryCurtain;
  }
}
