import {
  formatValveCombination,
  getHarmonicPartialGroup,
  getPitchDisplayLabels,
  getValveFingering,
  type Locale,
  type ValveLabel,
  type ValveNumber,
  writtenMidiToSoundingFrequency,
} from '@sakiko/pedagogy';
import { css, html, LitElement } from 'lit';

export interface OnpuValvesChangeDetail {
  readonly valves: readonly ValveNumber[];
  readonly label: ValveLabel;
  readonly writtenMidi: number | null;
}

export interface OnpuPartialChangeDetail {
  readonly partialIndex: number;
  readonly writtenMidi: number | null;
}

const KEY_TO_VALVE: Readonly<Record<string, ValveNumber>> = {
  '1': 1,
  '2': 2,
  '3': 3,
  j: 1,
  J: 1,
  k: 2,
  K: 2,
  l: 3,
  L: 3,
};

/**
 * `<onpu-trumpet-valves>`
 *
 * Interactive 3-piston B♭ trumpet valve component (`1`, `2`, `3` or `J`, `K`, `L`
 * keyboard + multi-touch pointer support) as a live fingering reference. Shows active written note (ド / C4), sounding Concert B♭
 * note, valve combo glow, and harmonic partial selector.
 */
export class OnpuTrumpetValves extends LitElement {
  static override properties = {
    locale: { type: String, reflect: true },
    pressedValves: { attribute: false },
    targetMidi: { type: Number, attribute: 'target-midi' },
    partialIndex: { type: Number, attribute: 'partial-index' },
    showConcertBadge: { type: Boolean, attribute: 'show-concert-badge' },
    showFingerings: { type: Boolean, attribute: 'show-fingerings' },
    concertPitchHz: { type: Number, attribute: 'concert-pitch-hz' },
    disabled: { type: Boolean, reflect: true },
  };

  declare locale: Locale;
  declare pressedValves: readonly ValveNumber[];
  declare targetMidi: number | null;
  declare partialIndex: number;
  declare showConcertBadge: boolean;
  declare showFingerings: boolean;
  declare concertPitchHz: 442 | 440;
  declare disabled: boolean;

  private readonly pointerToValve = new Map<number, ValveNumber>();

  constructor() {
    super();
    this.locale = 'ja';
    this.pressedValves = [];
    this.targetMidi = null;
    this.partialIndex = 0;
    this.showConcertBadge = true;
    this.showFingerings = true;
    this.concertPitchHz = 442;
    this.disabled = false;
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

    .valve-panel {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding-block: 20px 18px;
      padding-inline: 20px;
      border-radius: var(--onpu-radius-lg, 26px);
      border: 2.5px solid var(--onpu-gold-rim, #d49514);
      background: var(
        --onpu-card-gradient,
        linear-gradient(180deg, #ffffff 0%, var(--onpu-paper, #fffbf4) 100%)
      );
      box-shadow:
        inset 0 0 0 3px #ffffff,
        inset 0 0 0 4.5px rgba(212, 149, 20, 0.34),
        var(--onpu-shadow-md, 0 3px 6px rgba(61, 38, 56, 0.07), 0 10px 24px rgba(196, 29, 114, 0.1));
      color: var(--onpu-ink, #3d2638);
      overflow: hidden;
    }

    .valve-panel::before {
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

    .readout-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .note-readout {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
    }

    .written-note {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 1.42rem;
      font-weight: 900;
      color: var(--onpu-ink, #3d2638);
      text-shadow: var(
        --onpu-sticker-shadow,
        0 2px 0 #ffffff,
        0 -2px 0 #ffffff,
        2px 0 0 #ffffff,
        -2px 0 0 #ffffff,
        0 4px 10px rgba(196, 29, 114, 0.18)
      );
    }

    .combo-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 48px;
      padding-block: 4px;
      padding-inline: 12px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-brick-buttercream, #fff8e6);
      border: 1.5px solid var(--onpu-gold-rim, #d49514);
      color: var(--onpu-gold-strong, #966400);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-weight: 800;
      font-size: 0.85rem;
      font-variant-numeric: tabular-nums;
    }

    .combo-badge[data-match='true'] {
      background: #dcfce7;
      border-color: var(--onpu-mint, #19b87a);
      color: var(--onpu-mint-strong, #0e7d52);
    }

    .concert-badge {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.8rem;
      font-weight: 800;
      padding-block: 4px;
      padding-inline: 11px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-sky-soft, rgba(22, 184, 229, 0.15));
      border: 1.5px solid rgba(10, 122, 158, 0.3);
      color: var(--onpu-cyan-strong, #0a7a9e);
      font-variant-numeric: tabular-nums;
    }

    .pistons {
      display: grid;
      grid-template-columns: repeat(3, minmax(68px, 1fr));
      gap: 14px;
      align-items: stretch;
    }

    .piston-btn {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 7px;
      min-height: 98px;
      min-width: 68px;
      padding-block: 14px 12px;
      padding-inline: 8px;
      border-radius: 22px;
      border: 2.5px solid #c99212;
      background: linear-gradient(180deg, #fff8d9 0%, #f5c851 54%, #dc9c18 100%);
      box-shadow:
        inset 0 2px 0 rgba(255, 255, 255, 0.85),
        0 6px 0 #9c6b08,
        0 10px 18px rgba(150, 100, 0, 0.18);
      color: var(--onpu-ink, #3d2638);
      cursor: pointer;
      touch-action: manipulation;
      font-family: inherit;
      transition:
        transform 70ms var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)),
        box-shadow 70ms ease-out,
        border-color 70ms ease-out;
    }

    .piston-btn::before {
      content: '';
      position: absolute;
      top: 4px;
      left: 14%;
      width: 72%;
      height: 26%;
      border-radius: 9999px;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.65) 0%, rgba(255, 255, 255, 0) 100%);
      pointer-events: none;
    }

    @media (hover: hover) and (pointer: fine) {
      .piston-btn:not(:disabled):hover {
        border-color: var(--onpu-pink, #f54ea2);
        transform: translateY(-2px);
      }
    }

    .piston-btn:focus-visible {
      outline: 2px solid var(--onpu-focus, #fff4fa);
      box-shadow: 0 0 0 2px var(--onpu-focus-gap, #1c1228);
      outline-offset: 4px;
    }

    .piston-btn[aria-pressed='true'] {
      transform: translateY(4px) scale(0.97);
      border-color: #ffffff;
      background: linear-gradient(180deg, #ff8ac6 0%, #f54ea2 52%, #c41d72 100%);
      color: #ffffff;
      box-shadow:
        0 0 0 2.5px var(--onpu-pink, #f54ea2),
        0 2px 0 #8d1457,
        0 0 0 6px rgba(245, 78, 162, 0.24);
    }

    .piston-btn[data-target='true']:not([aria-pressed='true']) {
      border-color: var(--onpu-cyan, #16b8e5);
      box-shadow:
        inset 0 2px 0 rgba(255, 255, 255, 0.9),
        0 6px 0 #0a7a9e,
        0 0 0 4px rgba(22, 184, 229, 0.32);
    }

    .piston-cap {
      position: relative;
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: radial-gradient(circle at 32% 28%, #ffffff 0%, #fffaf2 64%, #f2e1c4 100%);
      border: 2.5px solid #b57b08;
      box-shadow:
        inset 0 2px 4px rgba(255, 255, 255, 0.95),
        inset 0 -2px 4px rgba(181, 123, 8, 0.24),
        0 2px 4px rgba(61, 38, 56, 0.16);
      color: var(--onpu-ink, #3d2638);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 1.15rem;
      font-weight: 900;
      font-variant-numeric: tabular-nums;
    }

    .piston-btn[aria-pressed='true'] .piston-cap {
      border-color: #c41d72;
      color: #c41d72;
    }

    .piston-key {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.74rem;
      font-weight: 800;
      color: #5b3b06;
    }

    .piston-btn[aria-pressed='true'] .piston-key {
      color: #ffffff;
    }

    .partial-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding-block-start: 4px;
    }

    .partial-label {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.8rem;
      font-weight: 800;
      color: var(--onpu-ink-muted, #6b5066);
    }

    .partial-buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .partial-btn {
      min-height: 44px;
      min-width: 60px;
      padding-block: 6px;
      padding-inline: 14px;
      border-radius: var(--onpu-radius-pill, 9999px);
      border: 2px solid var(--onpu-border, #f2d8e6);
      background: #ffffff;
      box-shadow: 0 3px 0 rgba(196, 29, 114, 0.14);
      color: var(--onpu-ink, #3d2638);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.82rem;
      font-weight: 800;
      cursor: pointer;
      touch-action: manipulation;
      transition:
        transform 80ms var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)),
        background-color 80ms ease-out;
    }

    .partial-btn:active {
      transform: translateY(2px) scale(0.97);
    }

    .partial-btn[aria-pressed='true'] {
      border-color: var(--onpu-cyan-strong, #0a7a9e);
      background: var(--onpu-sky-soft, rgba(22, 184, 229, 0.15));
      color: var(--onpu-cyan-strong, #0a7a9e);
      box-shadow: 0 3px 0 rgba(10, 122, 158, 0.25);
    }

    .partial-btn:focus-visible {
      outline: 2px solid var(--onpu-focus, #fff4fa);
      box-shadow: 0 0 0 2px var(--onpu-focus-gap, #1c1228);
      outline-offset: 2px;
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }

    @media (prefers-reduced-motion: reduce) {
      .piston-btn,
      .partial-btn {
        transition: none;
      }
    }
  `;

  private getCurrentCandidates(): readonly number[] {
    const label = formatValveCombination(this.pressedValves);
    const all = getHarmonicPartialGroup(label);
    // Prefer natural trumpet core register (C4=60..E5=76) first when present
    const core = all.filter((midi) => midi >= 60 && midi <= 76);
    return core.length > 0 ? core : all;
  }

  private getActiveWrittenMidi(): number | null {
    const candidates = this.getCurrentCandidates();
    if (candidates.length === 0) return null;
    const clampedIdx = Math.max(0, Math.min(candidates.length - 1, this.partialIndex));
    return candidates[clampedIdx] ?? candidates[0] ?? null;
  }

  private emitValves(nextValves: readonly ValveNumber[]): void {
    const sorted = Array.from(new Set(nextValves)).sort((a, b) => a - b) as ValveNumber[];
    this.pressedValves = sorted;
    const label = formatValveCombination(sorted);
    const writtenMidi = this.getActiveWrittenMidi();
    this.dispatchEvent(
      new CustomEvent<OnpuValvesChangeDetail>('onpu-valves-change', {
        detail: { valves: sorted, label, writtenMidi },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private setValvePressed(valve: ValveNumber, pressed: boolean): void {
    if (this.disabled) return;
    const current = new Set<ValveNumber>(this.pressedValves);
    if (pressed) {
      current.add(valve);
    } else {
      current.delete(valve);
    }
    this.emitValves(Array.from(current));
  }

  private handlePistonPointerDown(valve: ValveNumber, event: PointerEvent): void {
    if (this.disabled) return;
    event.preventDefault();
    this.pointerToValve.set(event.pointerId, valve);
    this.setValvePressed(valve, true);
  }

  private handlePistonPointerUp(valve: ValveNumber, event: PointerEvent): void {
    this.pointerToValve.delete(event.pointerId);
    this.setValvePressed(valve, false);
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (this.disabled || event.repeat) return;
    const valve = KEY_TO_VALVE[event.key];
    if (!valve) return;
    event.preventDefault();
    this.setValvePressed(valve, true);
  }

  private handleKeyUp(event: KeyboardEvent): void {
    const valve = KEY_TO_VALVE[event.key];
    if (!valve) return;
    event.preventDefault();
    this.setValvePressed(valve, false);
  }

  private selectPartial(idx: number): void {
    if (this.disabled) return;
    this.partialIndex = idx;
    const writtenMidi = this.getActiveWrittenMidi();
    this.dispatchEvent(
      new CustomEvent<OnpuPartialChangeDetail>('onpu-partial-change', {
        detail: { partialIndex: idx, writtenMidi },
        bubbles: true,
        composed: true,
      }),
    );
  }

  override render() {
    const isJa = this.locale === 'ja';
    const label = formatValveCombination(this.pressedValves);
    const candidates = this.getCurrentCandidates();
    const activeMidi = this.getActiveWrittenMidi();
    const pitchInfo = activeMidi !== null ? getPitchDisplayLabels(activeMidi) : null;
    const targetFingering =
      this.targetMidi !== null && !Number.isNaN(this.targetMidi)
        ? getValveFingering(this.targetMidi)
        : null;
    const matchesTarget = targetFingering !== null && targetFingering.label === label;
    const soundingHz =
      activeMidi !== null
        ? writtenMidiToSoundingFrequency(activeMidi, this.concertPitchHz).toFixed(1)
        : null;

    const pistons: readonly { valve: ValveNumber; keys: string }[] = [
      { valve: 1, keys: '1 / J' },
      { valve: 2, keys: '2 / K' },
      { valve: 3, keys: '3 / L' },
    ];

    return html`
      <div
        class="valve-panel"
        role="group"
        aria-label=${isJa ? 'B♭トランペット 3ピストン運指パッド' : 'Bb Trumpet 3-Piston Valves'}
        @keydown=${this.handleKeyDown}
        @keyup=${this.handleKeyUp}
      >
        <div class="readout-row">
          <div class="note-readout">
            <span class="written-note">
              ${
                pitchInfo
                  ? isJa
                    ? `${pitchInfo.writtenJa} (${pitchInfo.writtenEn})`
                    : pitchInfo.writtenEn
                  : '—'
              }
            </span>
            ${
              this.showFingerings
                ? html`
                  <span class="combo-badge" data-match=${matchesTarget ? 'true' : 'false'}>
                    ${isJa ? `運指 ${label}` : `Valves ${label}`}
                  </span>
                `
                : null
            }
          </div>

          ${
            this.showConcertBadge && pitchInfo
              ? html`
                <span class="concert-badge">
                  ${isJa ? `実音 ${pitchInfo.concertJa}` : `Concert ${pitchInfo.concertEn}`}
                  ${soundingHz ? ` · ${soundingHz} Hz` : ''}
                </span>
              `
              : null
          }
        </div>

        <div class="pistons">
          ${pistons.map(({ valve, keys }) => {
            const isPressed = this.pressedValves.includes(valve);
            const isTarget =
              this.showFingerings && (targetFingering?.valves.includes(valve) ?? false);
            return html`
              <button
                type="button"
                class="piston-btn"
                ?disabled=${this.disabled}
                aria-pressed=${isPressed ? 'true' : 'false'}
                data-target=${isTarget ? 'true' : 'false'}
                @pointerdown=${(e: PointerEvent) => this.handlePistonPointerDown(valve, e)}
                @pointerup=${(e: PointerEvent) => this.handlePistonPointerUp(valve, e)}
                @pointercancel=${(e: PointerEvent) => this.handlePistonPointerUp(valve, e)}
                @contextmenu=${(e: Event) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
              >
                <span class="sr-only">${isJa ? 'ピストン ' : 'Valve '}</span>
                <span class="piston-cap">${valve}</span>
                <span class="sr-only">${isJa ? ' キー ' : ' Keys '}</span>
                <span class="piston-key">${keys}</span>
              </button>
            `;
          })}
        </div>

        ${
          candidates.length > 1
            ? html`
              <div class="partial-row">
                <span class="partial-label">
                  ${isJa ? '倍音（息のスピード）' : 'Harmonic Partial'}
                </span>
                <div class="partial-buttons" role="group" aria-label="Harmonic partials">
                  ${candidates.map((midi, idx) => {
                    const info = getPitchDisplayLabels(midi);
                    const isSelected = activeMidi === midi;
                    return html`
                      <button
                        type="button"
                        class="partial-btn"
                        aria-pressed=${isSelected ? 'true' : 'false'}
                        @click=${() => this.selectPartial(idx)}
                      >
                        ${isJa ? `${info.writtenJa} (${info.writtenEn})` : info.writtenEn}
                      </button>
                    `;
                  })}
                </div>
              </div>
            `
            : null
        }
      </div>
    `;
  }
}

export function defineOnpuTrumpetValves(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-trumpet-valves')) {
    customElements.define('onpu-trumpet-valves', OnpuTrumpetValves);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'onpu-trumpet-valves': OnpuTrumpetValves;
  }
}
