import {
  getPitchDisplayLabels,
  type Locale,
  writtenMidiToSoundingFrequency,
} from '@sakiko/pedagogy';
import { css, html, LitElement } from 'lit';

/**
 * `<onpu-pitch-ribbon>`
 *
 * Calm, kid-friendly live tuner & "Steady Air Star" stability ribbon showing
 * target written pitch (ド / C4), optional Concert B♭ badge (実音 B♭3 / ベー),
 * smooth cent needle with tabular-nums readout, and encouraging lock indicator.
 */
export class OnpuPitchRibbon extends LitElement {
  static override properties = {
    locale: { type: String, reflect: true },
    targetWrittenMidi: { type: Number, attribute: 'target-written-midi' },
    detectedHz: { type: Number, attribute: 'detected-hz' },
    centsOffset: { type: Number, attribute: 'cents-offset' },
    clarity: { type: Number },
    stabilityProgress: { type: Number, attribute: 'stability-progress' },
    concertPitchHz: { type: Number, attribute: 'concert-pitch-hz' },
    showConcertBadge: { type: Boolean, attribute: 'show-concert-badge' },
    toleranceCents: { type: Number, attribute: 'tolerance-cents' },
  };

  declare locale: Locale;
  declare targetWrittenMidi: number;
  declare detectedHz: number | null;
  declare centsOffset: number | null;
  declare clarity: number;
  declare stabilityProgress: number;
  declare concertPitchHz: 442 | 440;
  declare showConcertBadge: boolean;
  declare toleranceCents: number;

  constructor() {
    super();
    this.locale = 'ja';
    this.targetWrittenMidi = 60; // Written C4 -> Concert Bb3
    this.detectedHz = null;
    this.centsOffset = null;
    this.clarity = 0;
    this.stabilityProgress = 0;
    this.concertPitchHz = 442;
    this.showConcertBadge = true;
    this.toleranceCents = 25;
  }

  static override styles = css`
    :host {
      display: block;
    }

    .ribbon-card {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding-block: 14px;
      padding-inline: 18px;
      border-radius: var(--onpu-radius-lg, 24px);
      border: 1.5px solid var(--onpu-border, #eadee6);
      background: var(--onpu-surface, #ffffff);
      box-shadow: var(--onpu-shadow-sm, 0 1px 2px rgba(31, 27, 46, 0.06), 0 2px 6px rgba(31, 27, 46, 0.04));
      color: var(--onpu-ink, #1f1b2e);
    }

    .header-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .target-group {
      display: flex;
      align-items: baseline;
      gap: 8px;
    }

    .target-note {
      font-size: 1.25rem;
      font-weight: 800;
    }

    .valve-chip {
      font-size: 0.78rem;
      font-weight: 700;
      padding-block: 2px;
      padding-inline: 8px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-gold-soft, rgba(229, 169, 26, 0.16));
      color: var(--onpu-gold-strong, #b8800b);
      font-variant-numeric: tabular-nums;
    }

    .badges {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
    }

    .concert-chip {
      font-size: 0.78rem;
      font-weight: 600;
      padding-block: 3px;
      padding-inline: 10px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-sky-soft, rgba(18, 168, 216, 0.14));
      color: var(--onpu-sky-strong, #0b7fa8);
      font-variant-numeric: tabular-nums;
    }

    .tuning-chip {
      font-size: 0.75rem;
      font-weight: 600;
      padding-block: 3px;
      padding-inline: 8px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-paper, #fffdf8);
      border: 1px solid var(--onpu-border, #eadee6);
      color: var(--onpu-ink-muted, #5c5470);
      font-variant-numeric: tabular-nums;
    }

    .meter-track {
      position: relative;
      height: 36px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-paper, #fffdf8);
      border: 1.5px solid var(--onpu-border, #eadee6);
      overflow: hidden;
    }

    .sweet-zone {
      position: absolute;
      inset-block: 0;
      left: 50%;
      width: var(--sweet-width, 40%);
      transform: translateX(-50%);
      background: rgba(18, 168, 216, 0.14);
      border-inline: 1px dashed rgba(11, 127, 168, 0.35);
    }

    .center-tick {
      position: absolute;
      inset-block: 4px;
      left: 50%;
      width: 2px;
      transform: translateX(-50%);
      background: var(--onpu-sky-strong, #0b7fa8);
      border-radius: 2px;
    }

    .needle {
      position: absolute;
      top: 4px;
      bottom: 4px;
      left: 50%;
      width: 12px;
      margin-left: -6px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-coral, #e8437c);
      box-shadow: 0 2px 6px rgba(31, 27, 46, 0.18);
      transform: translateX(var(--needle-offset, 0%));
      transition:
        transform 80ms linear,
        background-color 100ms ease-out;
    }

    .needle[data-locked='true'] {
      background: var(--onpu-mint, #16a36e);
      box-shadow: 0 0 0 4px rgba(22, 163, 110, 0.22);
    }

    .needle[data-idle='true'] {
      opacity: 0.3;
      background: var(--onpu-ink-muted, #5c5470);
    }

    .footer-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 0.82rem;
    }

    .status-text {
      font-weight: 700;
      color: var(--onpu-ink, #1f1b2e);
    }

    .status-text[data-locked='true'] {
      color: #0e7a50;
    }

    .readouts {
      display: flex;
      align-items: center;
      gap: 12px;
      font-variant-numeric: tabular-nums;
      color: var(--onpu-ink-muted, #5c5470);
    }

    .star-bar {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--onpu-gold-strong, #b8800b);
      font-variant-numeric: tabular-nums;
    }

    .star-track {
      width: 96px;
      height: 8px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: rgba(229, 169, 26, 0.18);
      overflow: hidden;
    }

    .star-fill {
      height: 100%;
      width: var(--star-pct, 0%);
      border-radius: inherit;
      background: linear-gradient(90deg, #e5a91a 0%, #e8437c 100%);
      transition: width 100ms linear;
    }

    @media (prefers-reduced-motion: reduce) {
      .needle,
      .star-fill {
        transition: none;
      }
    }
  `;

  override render() {
    const isJa = this.locale === 'ja';
    const info = getPitchDisplayLabels(this.targetWrittenMidi);
    const targetHz = writtenMidiToSoundingFrequency(this.targetWrittenMidi, this.concertPitchHz);
    const hasSignal =
      this.centsOffset !== null && !Number.isNaN(this.centsOffset) && this.detectedHz !== null;
    const clampedCents = hasSignal ? Math.max(-50, Math.min(50, this.centsOffset ?? 0)) : 0;
    const isLocked = hasSignal && Math.abs(this.centsOffset ?? 999) <= this.toleranceCents;
    // Map -50..+50 cents to -440%..+440% of 12px needle width (roughly +/- 44% of track width using calc)
    const pctPosition = 50 + (clampedCents / 50) * 44;
    const sweetWidthPct = Math.min(80, Math.max(16, (this.toleranceCents / 50) * 88));
    const starPct = Math.round(Math.max(0, Math.min(1, this.stabilityProgress || 0)) * 100);

    let statusHint: string;
    if (!hasSignal) {
      statusHint = isJa ? 'まっすぐな息で吹いてみよう' : 'Blow a steady airstream';
    } else if (isLocked) {
      statusHint = isJa ? '★ ぴったり！そのままキープ！' : '★ Centered! Hold steady!';
    } else if ((this.centsOffset ?? 0) < 0) {
      statusHint = isJa ? 'すこし低め → 息をまっすぐ速く' : 'Slightly flat -> faster air';
    } else {
      statusHint = isJa ? 'すこし高め → 口元をリラックス' : 'Slightly sharp -> relax embouchure';
    }

    const centsFormatted = hasSignal
      ? `${(this.centsOffset ?? 0) >= 0 ? '+' : ''}${(this.centsOffset ?? 0).toFixed(1)} ¢`
      : '— ¢';
    const hzFormatted =
      hasSignal && this.detectedHz !== null
        ? `${this.detectedHz.toFixed(1)} Hz`
        : `${targetHz.toFixed(1)} Hz`;

    return html`
      <div
        class="ribbon-card"
        role="region"
        aria-label=${isJa ? 'トランペット音程チューナー' : 'Trumpet Pitch Tuner'}
      >
        <div class="header-row">
          <div class="target-group">
            <span class="target-note">
              ${isJa ? `${info.writtenJa} (${info.writtenEn})` : info.writtenEn}
            </span>
            ${
              info.valveLabel
                ? html`<span class="valve-chip"
                  >${isJa ? `運指 ${info.valveLabel}` : `Valves ${info.valveLabel}`}</span
                >`
                : null
            }
          </div>

          <div class="badges">
            ${
              this.showConcertBadge
                ? html`<span class="concert-chip"
                  >${isJa ? `実音 ${info.concertJa}` : `Concert ${info.concertEn}`}</span
                >`
                : null
            }
            <span class="tuning-chip">A4 = ${this.concertPitchHz} Hz</span>
          </div>
        </div>

        <div class="meter-track" aria-hidden="true">
          <div class="sweet-zone" style="--sweet-width: ${sweetWidthPct.toFixed(1)}%;"></div>
          <div class="center-tick"></div>
          <div
            class="needle"
            data-locked=${isLocked ? 'true' : 'false'}
            data-idle=${hasSignal ? 'false' : 'true'}
            style="left: ${pctPosition.toFixed(1)}%;"
          ></div>
        </div>

        <div class="footer-row">
          <span class="status-text" data-locked=${isLocked ? 'true' : 'false'}>${statusHint}</span>

          <div class="readouts">
            <span>${centsFormatted}</span>
            <span>${hzFormatted}</span>
            <div class="star-bar" aria-label=${isJa ? 'まっすぐ息スター' : 'Steady Air Star'}>
              <span>★</span>
              <div class="star-track">
                <div class="star-fill" style="--star-pct: ${starPct}%;"></div>
              </div>
              <span>${starPct}%</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }
}

export function defineOnpuPitchRibbon(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-pitch-ribbon')) {
    customElements.define('onpu-pitch-ribbon', OnpuPitchRibbon);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'onpu-pitch-ribbon': OnpuPitchRibbon;
  }
}
