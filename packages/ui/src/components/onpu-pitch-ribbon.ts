import {
  getInstrumentProfile,
  getPitchDisplayLabels,
  type InstrumentId,
  type Locale,
  writtenMidiToSoundingFrequency,
} from '@sakiko/pedagogy';
import { css, html, LitElement, svg } from 'lit';

/**
 * `<onpu-pitch-ribbon>`
 *
 * "Starlight Catcher" live tuner & stability ribbon showing target written pitch
 * (ド / C4), instrument-appropriate Concert B♭ / Concert C badge, glowing sky-mint
 * sweet zone, smooth candy-jewel cent needle with tabular-nums, and golden star charge meter.
 */
export class OnpuPitchRibbon extends LitElement {
  static override properties = {
    locale: { type: String, reflect: true },
    instrument: { type: String, reflect: true },
    targetWrittenMidi: { type: Number, attribute: 'target-written-midi' },
    detectedHz: { type: Number, attribute: 'detected-hz' },
    centsOffset: { type: Number, attribute: 'cents-offset' },
    clarity: { type: Number },
    stabilityProgress: { type: Number, attribute: 'stability-progress' },
    concertPitchHz: { type: Number, attribute: 'concert-pitch-hz' },
    showConcertBadge: { type: Boolean, attribute: 'show-concert-badge' },
    showFingerings: { type: Boolean, attribute: 'show-fingerings' },
    toleranceCents: { type: Number, attribute: 'tolerance-cents' },
    orientation: { type: String, reflect: true },
    compact: { type: Boolean, reflect: true },
  };

  declare locale: Locale;
  declare instrument: InstrumentId;
  declare targetWrittenMidi: number;
  declare detectedHz: number | null;
  declare centsOffset: number | null;
  declare clarity: number;
  declare stabilityProgress: number;
  declare concertPitchHz: 442 | 440;
  declare showConcertBadge: boolean;
  declare showFingerings: boolean;
  declare toleranceCents: number;
  declare orientation: 'horizontal' | 'vertical';
  declare compact: boolean;

  constructor() {
    super();
    this.locale = 'ja';
    this.instrument = 'trumpet';
    this.targetWrittenMidi = 60;
    this.detectedHz = null;
    this.centsOffset = null;
    this.clarity = 0;
    this.stabilityProgress = 0;
    this.concertPitchHz = 442;
    this.showConcertBadge = true;
    this.showFingerings = true;
    this.toleranceCents = 25;
    this.orientation = 'horizontal';
    this.compact = false;
  }

  static override styles = css`
    :host {
      display: block;
      font-family: var(--onpu-font-sans, 'Zen Maru Gothic', system-ui, sans-serif);
    }

    .ribbon-card {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding-block: 18px 16px;
      padding-inline: 20px;
      border-radius: var(--onpu-radius-lg, 26px);
      border: 2.5px solid var(--onpu-gold-rim, #d49514);
      background: var(
        --onpu-card-gradient,
        linear-gradient(180deg, #ffffff 0%, var(--onpu-paper, #fffbf4) 100%)
      );
      box-shadow:
        inset 0 0 0 3px #ffffff,
        inset 0 0 0 4.5px rgba(212, 149, 20, 0.32),
        var(--onpu-shadow-md, 0 3px 6px rgba(61, 38, 56, 0.07), 0 10px 24px rgba(196, 29, 114, 0.1));
      color: var(--onpu-ink, #3d2638);
      overflow: hidden;
    }

    .ribbon-card::before {
      content: '';
      position: absolute;
      inset-block-start: 0;
      inset-inline: 0;
      height: 5px;
      background: var(
        --onpu-rainbow-pill,
        linear-gradient(90deg, #ffe44d 0%, #7cefd4 34%, #82b6ff 67%, #ff72b6 100%)
      );
      pointer-events: none;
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
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .target-note {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 1.32rem;
      font-weight: 900;
      color: var(--onpu-ink, #3d2638);
    }

    .valve-chip {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.78rem;
      font-weight: 800;
      padding-block: 3px;
      padding-inline: 10px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-brick-buttercream, #fff8e6);
      border: 1.5px solid var(--onpu-gold-rim, #d49514);
      color: var(--onpu-gold-strong, #966400);
      font-variant-numeric: tabular-nums;
    }

    .badges {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
    }

    .concert-chip {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.78rem;
      font-weight: 800;
      padding-block: 3px;
      padding-inline: 10px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-sky-soft, rgba(22, 184, 229, 0.15));
      border: 1.5px solid rgba(10, 122, 158, 0.3);
      color: var(--onpu-cyan-strong, #0a7a9e);
      font-variant-numeric: tabular-nums;
    }

    .tuning-chip {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.75rem;
      font-weight: 800;
      padding-block: 3px;
      padding-inline: 9px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-brick-lavender, #f7f1ff);
      border: 1.5px solid rgba(142, 86, 242, 0.24);
      color: var(--onpu-orchid-strong, #6930c3);
      font-variant-numeric: tabular-nums;
    }

    /* Starlight Catcher meter trough */
    .meter-track {
      position: relative;
      height: 44px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: linear-gradient(180deg, #f3ebff 0%, #fffbf4 100%);
      border: 2px solid #dfd0f2;
      box-shadow: inset 0 2px 6px rgba(61, 38, 56, 0.08);
      overflow: hidden;
    }

    @media (prefers-color-scheme: dark) {
      .ribbon-card {
        box-shadow:
          inset 0 0 0 2px rgba(255, 255, 255, 0.14),
          inset 0 0 0 3.5px rgba(212, 149, 20, 0.28),
          var(--onpu-shadow-md);
      }

      .meter-track {
        background: linear-gradient(180deg, #1b1229 0%, #261b38 100%);
        border-color: #574175;
        box-shadow: inset 0 2px 8px rgba(5, 2, 12, 0.45);
      }
    }

    .sweet-zone {
      position: absolute;
      inset-block: 0;
      left: 50%;
      width: var(--sweet-width, 40%);
      transform: translateX(-50%);
      background: linear-gradient(
        90deg,
        rgba(22, 184, 229, 0.12) 0%,
        rgba(124, 239, 212, 0.34) 50%,
        rgba(22, 184, 229, 0.12) 100%
      );
      border-inline: 1.5px dashed rgba(10, 122, 158, 0.45);
    }

    .center-tick {
      position: absolute;
      inset-block: 4px;
      left: 50%;
      width: 2.5px;
      transform: translateX(-50%);
      background: linear-gradient(180deg, #16b8e5 0%, #0e7d52 100%);
      border-radius: 2px;
    }

    .center-star {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 18px;
      height: 18px;
      pointer-events: none;
      opacity: 0.72;
    }

    .needle {
      position: absolute;
      box-sizing: border-box;
      top: 5px;
      bottom: 5px;
      left: 50%;
      width: 14px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: linear-gradient(180deg, #ff8ac6 0%, #f54ea2 55%, #c41d72 100%);
      border: 2px solid #ffffff;
      box-shadow: 0 2px 8px rgba(196, 29, 114, 0.34);
      transform: translateX(-50%);
      transition:
        left 75ms linear,
        background 100ms ease-out,
        box-shadow 100ms ease-out;
    }

    .needle[data-locked='true'] {
      background: linear-gradient(180deg, #7cefd4 0%, #19b87a 55%, #0e7d52 100%);
      box-shadow:
        0 0 0 4px rgba(25, 184, 122, 0.28),
        0 2px 10px rgba(14, 125, 82, 0.35);
    }

    .needle[data-idle='true'] {
      opacity: 0.34;
      background: var(--onpu-ink-muted, #6b5066);
      box-shadow: none;
    }

    .footer-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 0.84rem;
    }

    .status-text {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-weight: 800;
      color: var(--onpu-ink, #3d2638);
    }

    .status-text[data-locked='true'] {
      color: var(--onpu-mint-strong, #0e7d52);
    }

    .readouts {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      color: var(--onpu-ink-muted, #6b5066);
    }

    .star-bar {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding-block: 3px;
      padding-inline: 10px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-brick-buttercream, #fff8e6);
      border: 1.5px solid rgba(212, 149, 20, 0.42);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.78rem;
      font-weight: 800;
      color: var(--onpu-gold-strong, #966400);
      font-variant-numeric: tabular-nums;
    }

    .star-track {
      width: 96px;
      height: 10px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: rgba(212, 149, 20, 0.2);
      overflow: hidden;
    }

    .star-fill {
      height: 100%;
      width: var(--star-pct, 0%);
      border-radius: inherit;
      background: linear-gradient(90deg, #ffe44d 0%, #f2b729 48%, #f54ea2 100%);
      transition: width 100ms linear;
    }

    @media (prefers-reduced-motion: reduce) {
      .needle,
      .star-fill {
        transition: none;
      }
    }

    /* Compact Frameless Vertical Pitch Accuracy HUD Meter */
    :host([orientation='vertical']) {
      height: 100%;
    }

    :host([orientation='vertical']) .ribbon-card {
      height: 100%;
      box-sizing: border-box;
      padding-block: 4px 2px;
      padding-inline: 4px;
      gap: 5px;
      align-items: center;
      border-radius: 0;
      border: none;
      background: transparent;
      box-shadow: none;
      text-align: center;
    }

    :host([orientation='vertical']) .ribbon-card::before {
      display: none;
    }

    :host([orientation='vertical']) .header-row {
      flex-direction: column;
      gap: 4px;
      width: 100%;
    }

    :host([orientation='vertical']) .target-group {
      flex-direction: column;
      gap: 3px;
    }

    :host([orientation='vertical']) .target-note {
      font-size: 0.88rem;
      line-height: 1.15;
    }

    :host([orientation='vertical']) .valve-chip {
      font-size: 0.66rem;
      padding-block: 1px;
      padding-inline: 7px;
    }

    :host([orientation='vertical']) .badges {
      display: none;
    }

    :host([orientation='vertical']) .meter-track {
      width: 34px;
      min-height: 92px;
      flex: 1;
      height: auto;
      border-radius: 9999px;
    }

    :host([orientation='vertical']) .sweet-zone {
      inset-block: auto;
      inset-inline: 0;
      left: 0;
      top: 50%;
      width: 100%;
      height: var(--sweet-width, 40%);
      transform: translateY(-50%);
      background: linear-gradient(
        180deg,
        rgba(22, 184, 229, 0.12) 0%,
        rgba(124, 239, 212, 0.34) 50%,
        rgba(22, 184, 229, 0.12) 100%
      );
      border-inline: none;
      border-block: 1.5px dashed rgba(10, 122, 158, 0.5);
    }

    :host([orientation='vertical']) .center-tick {
      inset-block: auto;
      inset-inline: 4px;
      left: 4px;
      top: 50%;
      width: auto;
      height: 2.5px;
      transform: translateY(-50%);
      background: linear-gradient(90deg, #16b8e5 0%, #0e7d52 100%);
    }

    :host([orientation='vertical']) .center-star {
      width: 15px;
      height: 15px;
    }

    :host([orientation='vertical']) .needle {
      top: 50%;
      bottom: auto;
      left: 4px;
      right: 4px;
      width: auto;
      height: 12px;
      transform: translateY(-50%);
      transition:
        top 75ms linear,
        background 100ms ease-out,
        box-shadow 100ms ease-out;
    }

    :host([orientation='vertical']) .footer-row {
      flex-direction: column;
      gap: 3px;
      width: 100%;
      font-size: 0.7rem;
    }

    :host([orientation='vertical']) .status-text {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    :host([orientation='vertical']) .readouts {
      flex-direction: column;
      gap: 2px;
      font-size: 0.7rem;
    }

    :host([orientation='vertical']) .hz-readout,
    :host([orientation='vertical']) .star-bar {
      display: none;
    }

    /* Compact Frameless Horizontal Pitch Accuracy Bar (mobile 66px Stage bottom bar) */
    :host([compact][orientation='horizontal']) {
      width: 100%;
    }

    :host([compact][orientation='horizontal']) .ribbon-card {
      flex-direction: row;
      align-items: center;
      gap: 10px;
      height: 44px;
      box-sizing: border-box;
      padding: 0;
      border-radius: 0;
      border: none;
      background: transparent;
      box-shadow: none;
      overflow: visible;
    }

    :host([compact][orientation='horizontal']) .ribbon-card::before {
      display: none;
    }

    :host([compact][orientation='horizontal']) .header-row {
      flex-shrink: 0;
      flex-wrap: nowrap;
      gap: 6px;
    }

    :host([compact][orientation='horizontal']) .target-group {
      flex-wrap: nowrap;
      gap: 6px;
    }

    :host([compact][orientation='horizontal']) .target-note {
      font-size: 0.96rem;
      line-height: 1;
    }

    :host([compact][orientation='horizontal']) .valve-chip {
      font-size: 0.68rem;
      padding-block: 2px;
      padding-inline: 7px;
      white-space: nowrap;
    }

    :host([compact][orientation='horizontal']) .badges {
      display: none;
    }

    :host([compact][orientation='horizontal']) .meter-track {
      flex: 1;
      min-width: 80px;
      height: 24px;
    }

    :host([compact][orientation='horizontal']) .center-star {
      width: 14px;
      height: 14px;
    }

    :host([compact][orientation='horizontal']) .needle {
      top: 3px;
      bottom: 3px;
      width: 10px;
    }

    :host([compact][orientation='horizontal']) .footer-row {
      flex-shrink: 0;
      gap: 4px;
      font-size: 0.72rem;
    }

    :host([compact][orientation='horizontal']) .status-text {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    :host([compact][orientation='horizontal']) .hz-readout,
    :host([compact][orientation='horizontal']) .star-bar {
      display: none;
    }
  `;

  override render() {
    const isJa = this.locale === 'ja';
    const isVertical = this.orientation === 'vertical';
    const profile = getInstrumentProfile(this.instrument);
    const info = getPitchDisplayLabels(this.targetWrittenMidi, profile.transposeSemitones);
    const targetHz = writtenMidiToSoundingFrequency(
      this.targetWrittenMidi,
      this.concertPitchHz,
      profile.transposeSemitones,
    );
    const hasSignal =
      this.centsOffset !== null && !Number.isNaN(this.centsOffset) && this.detectedHz !== null;
    const clampedCents = hasSignal ? Math.max(-50, Math.min(50, this.centsOffset ?? 0)) : 0;
    const isLocked = hasSignal && Math.abs(this.centsOffset ?? 999) <= this.toleranceCents;
    const pctPosition = 50 + (clampedCents / 50) * 44;
    // In vertical orientation: sharp (+cents) moves UP (lower top%), flat (-cents) moves DOWN (higher top%)
    const verticalTopPct = 50 - (clampedCents / 50) * 44;
    const sweetWidthPct = Math.min(80, Math.max(16, (this.toleranceCents / 50) * 88));
    const starPct = Math.round(Math.max(0, Math.min(1, this.stabilityProgress || 0)) * 100);

    let statusHint: string;
    if (!hasSignal) {
      statusHint = isJa ? profile.tunerIdleHint.ja : profile.tunerIdleHint.en;
    } else if (isLocked) {
      statusHint = isJa ? 'ぴったり！スターライト・チャージ中！' : 'Centered! Charging Starlight!';
    } else if ((this.centsOffset ?? 0) < 0) {
      statusHint = isJa ? profile.tunerFlatHint.ja : profile.tunerFlatHint.en;
    } else {
      statusHint = isJa ? profile.tunerSharpHint.ja : profile.tunerSharpHint.en;
    }

    const centsFormatted = hasSignal
      ? `${(this.centsOffset ?? 0) >= 0 ? '+' : ''}${(this.centsOffset ?? 0).toFixed(1)} ¢`
      : '— ¢';
    const hzFormatted =
      hasSignal && this.detectedHz !== null
        ? `${this.detectedHz.toFixed(1)} Hz`
        : `${targetHz.toFixed(1)} Hz`;

    const starBarLabel = isJa ? profile.tunerStarLabel.ja : profile.tunerStarLabel.en;

    return html`
      <div
        class="ribbon-card"
        role="region"
        aria-label=${isJa ? 'スターライト・ピッチキャッチャー（音程チューナー）' : 'Starlight Catcher Pitch Tuner'}
      >
        <div class="header-row">
          <div class="target-group">
            <span class="target-note">
              ${isJa ? `${info.writtenJa} (${info.writtenEn})` : info.writtenEn}
            </span>
            ${
              profile.supportsFingerings && this.showFingerings && info.valveLabel
                ? html`<span class="valve-chip"
                  >${isVertical ? info.valveLabel : isJa ? `運指 ${info.valveLabel}` : `Valves ${info.valveLabel}`}</span
                >`
                : null
            }
          </div>

          <div class="badges">
            ${
              this.showConcertBadge
                ? html`<span class="concert-chip"
                  >${
                    profile.isTransposing
                      ? isJa
                        ? `実音 ${info.concertJa}`
                        : `Concert ${info.concertEn}`
                      : isJa
                        ? `実音 ${info.writtenEn}（そのまま）`
                        : `Concert ${info.concertEn}`
                  }</span
                >`
                : null
            }
            <span class="tuning-chip">A4 = ${this.concertPitchHz} Hz</span>
          </div>
        </div>

        <div class="meter-track" aria-hidden="true">
          <div class="sweet-zone" style="--sweet-width: ${sweetWidthPct.toFixed(1)}%;"></div>
          <div class="center-tick"></div>
          ${svg`
            <svg class="center-star" viewBox="0 0 24 24">
              <path
                d="M12 2.4 L14.8 8.6 L21.4 9.6 L16.6 14.2 L17.8 20.8 L12 17.6 L6.2 20.8 L7.4 14.2 L2.6 9.6 L9.2 8.6 Z"
                fill=${isLocked ? '#F2B729' : '#7CEFD4'}
                stroke=${isLocked ? '#966400' : '#0A7A9E'}
                stroke-width="1.5"
                stroke-linejoin="round"
              />
            </svg>
          `}
          <div
            class="needle"
            data-locked=${isLocked ? 'true' : 'false'}
            data-idle=${hasSignal ? 'false' : 'true'}
            style=${isVertical ? `top: ${verticalTopPct.toFixed(1)}%;` : `left: ${pctPosition.toFixed(1)}%;`}
          ></div>
        </div>

        <div class="footer-row">
          <span class="status-text" data-locked=${isLocked ? 'true' : 'false'}>${statusHint}</span>

          <div class="readouts">
            <span>${centsFormatted}</span>
            <span class="hz-readout">${hzFormatted}</span>
            <div class="star-bar" aria-label=${starBarLabel}>
              ${svg`
                <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    d="M12 2.2 L15 8.4 L21.8 9.4 L16.9 14.2 L18.1 21 L12 17.8 L5.9 21 L7.1 14.2 L2.2 9.4 L9 8.4 Z"
                    fill="#F2B729"
                    stroke="#966400"
                    stroke-width="1.5"
                    stroke-linejoin="round"
                  />
                </svg>
              `}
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
