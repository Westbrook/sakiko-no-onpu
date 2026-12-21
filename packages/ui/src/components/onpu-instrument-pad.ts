import { type Locale, midiToPitchName } from '@sakiko/pedagogy';
import { css, html, LitElement } from 'lit';

export type InstrumentPadMode = 'harp' | 'voice';

export interface OnpuInstrumentNoteDetail {
  readonly writtenMidi: number;
  readonly pitchName: string;
}

interface DiatonicNoteSpec {
  readonly midi: number;
  readonly solfegeJa: string;
  readonly enLabel: string;
  readonly keyHint: string;
  readonly stringColor: 'red' | 'blue' | 'natural';
}

const STAGE_DIATONIC_NOTES: readonly DiatonicNoteSpec[] = [
  { midi: 60, solfegeJa: 'ド', enLabel: 'C4', keyHint: 'A', stringColor: 'red' },
  { midi: 62, solfegeJa: 'レ', enLabel: 'D4', keyHint: 'S', stringColor: 'natural' },
  { midi: 64, solfegeJa: 'ミ', enLabel: 'E4', keyHint: 'D', stringColor: 'natural' },
  { midi: 65, solfegeJa: 'ファ', enLabel: 'F4', keyHint: 'F', stringColor: 'blue' },
  { midi: 67, solfegeJa: 'ソ', enLabel: 'G4', keyHint: 'G', stringColor: 'natural' },
  { midi: 69, solfegeJa: 'ラ', enLabel: 'A4', keyHint: 'H', stringColor: 'natural' },
  { midi: 71, solfegeJa: 'シ', enLabel: 'B4', keyHint: 'J', stringColor: 'natural' },
  { midi: 72, solfegeJa: 'ド↑', enLabel: 'C5', keyHint: 'K', stringColor: 'red' },
  { midi: 74, solfegeJa: 'レ↑', enLabel: 'D5', keyHint: 'L', stringColor: 'natural' },
] as const;

export const INSTRUMENT_PAD_KEY_TO_MIDI: Readonly<Record<string, number>> = Object.fromEntries(
  STAGE_DIATONIC_NOTES.map((n) => [n.keyHint.toLowerCase(), n.midi]),
);

/**
 * `<onpu-instrument-pad>`
 *
 * Interactive stage companion for Concert C featured instruments:
 * - `mode="harp"`: Diatonic Concert C harp string guide featuring traditional
 *   Red C (ド) and Blue F (ファ) landmark strings with tap-to-pluck preview.
 * - `mode="voice"`: Expressive Fixed-Do solfège pitch ladder (ド–レ↑ / C4–D5)
 *   for vocal pitch-matching and silent audiation.
 *
 * 100% Lit SSR + Declarative Shadow DOM safe.
 */
export class OnpuInstrumentPad extends LitElement {
  static override properties = {
    mode: { type: String, reflect: true },
    locale: { type: String, reflect: true },
    targetMidi: { type: Number, attribute: 'target-midi' },
    concertPitchHz: { type: Number, attribute: 'concert-pitch-hz' },
    activeMidi: { state: true },
  };

  declare mode: InstrumentPadMode;
  declare locale: Locale;
  declare targetMidi: number | null;
  declare concertPitchHz: 442 | 440;
  declare activeMidi: number | null;

  private activeTimer: ReturnType<typeof setTimeout> | null = null;

  static override styles = css`
    :host {
      display: block;
      font-family: var(--onpu-font-sans, 'Zen Maru Gothic', system-ui, sans-serif);
    }

    .pad-card {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 14px 16px;
      border-radius: var(--onpu-radius-lg, 24px);
      border: 2px solid var(--onpu-border, #f2d8e6);
      background: var(
        --onpu-card-gradient,
        linear-gradient(180deg, #ffffff 0%, var(--onpu-paper, #fffbf4) 100%)
      );
      box-shadow: var(--onpu-shadow-sm);
      color: var(--onpu-ink, #3d2638);
      overflow: hidden;
    }

    .pad-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }

    .pad-title {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.92rem;
      font-weight: 900;
      color: var(--onpu-ink, #3d2638);
    }

    .pad-legend {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.75rem;
      font-weight: 800;
      color: var(--onpu-ink-muted, #6b5066);
      flex-wrap: wrap;
    }

    .legend-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 8px;
      border-radius: 999px;
      border: 1px solid var(--onpu-border, #f2d8e6);
      background: #ffffff;
    }

    .legend-chip[data-color='red'] {
      color: #991b1b;
      background: #fef2f2;
      border-color: rgba(185, 28, 28, 0.28);
    }

    .legend-chip[data-color='blue'] {
      color: #075985;
      background: #e0f2fe;
      border-color: rgba(7, 89, 133, 0.28);
    }

    /* Harp string rack */
    .note-rack {
      display: grid;
      grid-template-columns: repeat(9, minmax(0, 1fr));
      gap: 6px;
    }

    .note-btn {
      position: relative;
      appearance: none;
      border: 1.5px solid var(--onpu-border, #f2d8e6);
      border-radius: 14px;
      background: #ffffff;
      color: var(--onpu-ink, #3d2638);
      font-family: inherit;
      padding: 8px 4px;
      min-height: 76px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      transition:
        transform var(--onpu-duration-instant, 90ms) var(--onpu-ease-out, ease-out),
        border-color var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out),
        background-color var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out);
    }

    .note-btn:hover {
      border-color: var(--onpu-orchid-strong, #6930c3);
      background: var(--onpu-brick-lavender, #f7f1ff);
    }

    .note-btn:active,
    .note-btn[data-active='true'] {
      transform: scale(0.96);
      border-color: var(--onpu-pink-strong, #c41d72);
      background: #fce7f3;
    }

    .note-btn[data-target='true'] {
      border-color: var(--onpu-gold-rim, #d49514);
      box-shadow: 0 0 0 2px rgba(242, 183, 41, 0.35);
      background: var(--onpu-brick-buttercream, #fff8e6);
    }

    .note-btn:focus-visible {
      outline: 3px solid var(--onpu-orchid-strong, #6930c3);
      outline-offset: 2px;
    }

    .harp-string-line {
      width: 3px;
      flex: 1;
      min-height: 24px;
      border-radius: 999px;
      background: #b89e72;
    }

    .note-btn[data-string-color='red'] .harp-string-line {
      width: 4px;
      background: #dc2626;
    }

    .note-btn[data-string-color='blue'] .harp-string-line {
      width: 4px;
      background: #0284c7;
    }

    .note-btn[data-string-color='red'] {
      border-color: rgba(185, 28, 28, 0.32);
    }

    .note-btn[data-string-color='blue'] {
      border-color: rgba(7, 89, 133, 0.32);
    }

    .voice-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--onpu-orchid-strong, #6930c3);
      opacity: 0.72;
    }

    .note-btn[data-target='true'] .voice-dot {
      background: var(--onpu-pink-strong, #c41d72);
      opacity: 1;
    }

    .note-primary {
      font-size: 0.84rem;
      font-weight: 900;
      line-height: 1.1;
    }

    .note-sub {
      font-size: 0.68rem;
      font-weight: 700;
      color: var(--onpu-ink-muted, #6b5066);
      font-variant-numeric: tabular-nums;
    }

    .key-hint {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.64rem;
      font-weight: 800;
      padding: 1px 5px;
      border-radius: 5px;
      background: rgba(142, 86, 242, 0.1);
      color: var(--onpu-orchid-strong, #6930c3);
      line-height: 1.2;
    }

    @media (max-width: 520px) {
      .note-rack {
        grid-template-columns: repeat(5, minmax(0, 1fr));
      }

      .note-btn {
        min-height: 62px;
      }

      .key-hint {
        display: none;
      }
    }
  `;

  constructor() {
    super();
    this.mode = 'harp';
    this.locale = 'ja';
    this.targetMidi = null;
    this.concertPitchHz = 442;
    this.activeMidi = null;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.activeTimer) {
      clearTimeout(this.activeTimer);
      this.activeTimer = null;
    }
  }

  private triggerNote(note: DiatonicNoteSpec): void {
    this.activeMidi = note.midi;
    if (this.activeTimer) clearTimeout(this.activeTimer);
    this.activeTimer = setTimeout(() => {
      this.activeMidi = null;
    }, 260);

    this.dispatchEvent(
      new CustomEvent<OnpuInstrumentNoteDetail>('onpu-instrument-note', {
        detail: {
          writtenMidi: note.midi,
          pitchName: midiToPitchName(note.midi, false),
        },
        bubbles: true,
        composed: true,
      }),
    );
  }

  override render() {
    const isJa = this.locale === 'ja';
    const isHarp = this.mode === 'harp';
    const title = isHarp
      ? isJa
        ? 'ハープ弦ガイド（実音 C）'
        : 'Harp String Guide (Concert C)'
      : isJa
        ? 'ドレミ音程ガイド（実音 C）'
        : 'Vocal Solfège Guide (Concert C)';

    return html`
      <div
        class="pad-card"
        role="region"
        aria-label=${title}
        data-mode=${this.mode}
      >
        <div class="pad-head">
          <span class="pad-title">${title}</span>
          <span class="pad-legend">
            ${
              isHarp
                ? html`
                  <span class="legend-chip" data-color="red">
                    ${isJa ? '赤 = ド (C)' : 'Red = C'}
                  </span>
                  <span class="legend-chip" data-color="blue">
                    ${isJa ? '青 = ファ (F)' : 'Blue = F'}
                  </span>
                `
                : html`
                  <span class="legend-chip">
                    ${isJa ? 'タップで基準音をきく' : 'Tap any note for reference tone'}
                  </span>
                `
            }
          </span>
        </div>

        <div class="note-rack">
          ${STAGE_DIATONIC_NOTES.map((note) => {
            const isTarget = this.targetMidi !== null && Math.round(this.targetMidi) === note.midi;
            const isActive = this.activeMidi === note.midi;
            return html`
              <button
                type="button"
                class="note-btn"
                data-midi=${note.midi}
                data-string-color=${isHarp ? note.stringColor : 'natural'}
                data-target=${isTarget ? 'true' : 'false'}
                data-active=${isActive ? 'true' : 'false'}
                @click=${() => this.triggerNote(note)}
                @contextmenu=${(e: Event) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
              >
                <span class="note-primary">${isJa ? note.solfegeJa : note.enLabel}</span>
                ${
                  isHarp
                    ? html`<span class="harp-string-line" aria-hidden="true"></span>`
                    : html`<span class="voice-dot" aria-hidden="true"></span>`
                }
                <span class="note-sub">${isJa ? note.enLabel : note.solfegeJa}</span>
                <kbd class="key-hint" aria-hidden="true">${note.keyHint}</kbd>
              </button>
            `;
          })}
        </div>
      </div>
    `;
  }
}

export function defineOnpuInstrumentPad(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-instrument-pad')) {
    customElements.define('onpu-instrument-pad', OnpuInstrumentPad);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'onpu-instrument-pad': OnpuInstrumentPad;
  }
}
