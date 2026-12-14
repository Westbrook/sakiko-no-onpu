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
 * keyboard + multi-touch pointer support) for Silent Valve & Rhythm Mode and
 * fingering reference. Shows active written note (ド / C4), sounding Concert B♭
 * note, valve combo glow, and harmonic partial selector.
 */
export class OnpuTrumpetValves extends LitElement {
  static override properties = {
    locale: { type: String, reflect: true },
    pressedValves: { attribute: false },
    targetMidi: { type: Number, attribute: 'target-midi' },
    partialIndex: { type: Number, attribute: 'partial-index' },
    showConcertBadge: { type: Boolean, attribute: 'show-concert-badge' },
    concertPitchHz: { type: Number, attribute: 'concert-pitch-hz' },
    disabled: { type: Boolean, reflect: true },
  };

  declare locale: Locale;
  declare pressedValves: readonly ValveNumber[];
  declare targetMidi: number | null;
  declare partialIndex: number;
  declare showConcertBadge: boolean;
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
    this.concertPitchHz = 442;
    this.disabled = false;
  }

  static override styles = css`
    :host {
      display: block;
      user-select: none;
      -webkit-user-select: none;
    }

    .valve-panel {
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding-block: 16px;
      padding-inline: 18px;
      border-radius: var(--onpu-radius-lg, 24px);
      border: 1.5px solid var(--onpu-border, #eadee6);
      background: var(--onpu-surface, #ffffff);
      box-shadow: var(--onpu-shadow-sm, 0 1px 2px rgba(31, 27, 46, 0.06), 0 2px 6px rgba(31, 27, 46, 0.04));
      color: var(--onpu-ink, #1f1b2e);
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
      align-items: baseline;
      gap: 10px;
    }

    .written-note {
      font-size: 1.35rem;
      font-weight: 800;
      color: var(--onpu-ink, #1f1b2e);
    }

    .combo-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 44px;
      padding-block: 3px;
      padding-inline: 10px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-gold-soft, rgba(229, 169, 26, 0.16));
      color: var(--onpu-gold-strong, #b8800b);
      font-weight: 800;
      font-size: 0.85rem;
      font-variant-numeric: tabular-nums;
    }

    .combo-badge[data-match='true'] {
      background: var(--onpu-mint-soft, rgba(22, 163, 110, 0.14));
      color: #0e7a50;
    }

    .concert-badge {
      font-size: 0.8rem;
      font-weight: 600;
      padding-block: 4px;
      padding-inline: 10px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-sky-soft, rgba(18, 168, 216, 0.14));
      color: var(--onpu-sky-strong, #0b7fa8);
      font-variant-numeric: tabular-nums;
    }

    .pistons {
      display: grid;
      grid-template-columns: repeat(3, minmax(64px, 1fr));
      gap: 12px;
      align-items: stretch;
    }

    .piston-btn {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: 88px;
      min-width: 64px;
      padding-block: 12px;
      padding-inline: 8px;
      border-radius: var(--onpu-radius-md, 16px);
      border: 2px solid #e0c276;
      background: linear-gradient(180deg, #fffaf0 0%, #f9ebc2 100%);
      box-shadow:
        0 4px 0 #c99a2e,
        var(--onpu-shadow-sm, 0 1px 2px rgba(31, 27, 46, 0.06));
      color: var(--onpu-ink, #1f1b2e);
      cursor: pointer;
      touch-action: manipulation;
      font-family: inherit;
      transition:
        transform 60ms var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)),
        box-shadow 60ms ease-out,
        border-color 60ms ease-out;
    }

    @media (hover: hover) and (pointer: fine) {
      .piston-btn:not(:disabled):hover {
        border-color: var(--onpu-coral, #e8437c);
      }
    }

    .piston-btn:focus-visible {
      outline: 3px solid var(--onpu-sky, #12a8d8);
      outline-offset: 3px;
    }

    .piston-btn[aria-pressed='true'] {
      transform: translateY(3px) scale(0.96);
      border-color: var(--onpu-coral, #e8437c);
      background: linear-gradient(180deg, #ffe9f1 0%, #ffd2e3 100%);
      box-shadow:
        0 1px 0 #c7245e,
        0 0 0 3px rgba(232, 67, 124, 0.22);
    }

    .piston-btn[data-target='true']:not([aria-pressed='true']) {
      border-color: var(--onpu-sky, #12a8d8);
      box-shadow:
        0 4px 0 #0b7fa8,
        0 0 0 3px rgba(18, 168, 216, 0.2);
    }

    .piston-cap {
      display: grid;
      place-items: center;
      width: 38px;
      height: 38px;
      border-radius: 50%;
      background: #ffffff;
      border: 2px solid rgba(184, 128, 11, 0.45);
      font-size: 1.05rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }

    .piston-key {
      font-size: 0.72rem;
      font-weight: 600;
      color: var(--onpu-ink-muted, #5c5470);
    }

    .partial-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .partial-label {
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--onpu-ink-muted, #5c5470);
    }

    .partial-buttons {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .partial-btn {
      min-height: 44px;
      min-width: 56px;
      padding-block: 6px;
      padding-inline: 12px;
      border-radius: var(--onpu-radius-pill, 9999px);
      border: 1.5px solid var(--onpu-border, #eadee6);
      background: var(--onpu-paper, #fffdf8);
      color: var(--onpu-ink, #1f1b2e);
      font-size: 0.8rem;
      font-weight: 700;
      cursor: pointer;
      touch-action: manipulation;
      font-family: inherit;
      transition:
        transform 80ms var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)),
        background-color 80ms ease-out;
    }

    .partial-btn:active {
      transform: scale(0.96);
    }

    .partial-btn[aria-pressed='true'] {
      border-color: var(--onpu-sky-strong, #0b7fa8);
      background: var(--onpu-sky-soft, rgba(18, 168, 216, 0.14));
      color: var(--onpu-sky-strong, #0b7fa8);
    }

    .partial-btn:focus-visible {
      outline: 3px solid var(--onpu-sky, #12a8d8);
      outline-offset: 2px;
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
            <span class="combo-badge" data-match=${matchesTarget ? 'true' : 'false'}>
              ${isJa ? `運指 ${label}` : `Valves ${label}`}
            </span>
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
            const isTarget = targetFingering?.valves.includes(valve) ?? false;
            return html`
              <button
                type="button"
                class="piston-btn"
                ?disabled=${this.disabled}
                aria-pressed=${isPressed ? 'true' : 'false'}
                data-target=${isTarget ? 'true' : 'false'}
                aria-label=${
                  isJa ? `${valve}番ピストン（キー ${keys}）` : `Valve ${valve} (Keys ${keys})`
                }
                @pointerdown=${(e: PointerEvent) => this.handlePistonPointerDown(valve, e)}
                @pointerup=${(e: PointerEvent) => this.handlePistonPointerUp(valve, e)}
                @pointercancel=${(e: PointerEvent) => this.handlePistonPointerUp(valve, e)}
              >
                <span class="piston-cap">${valve}</span>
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
