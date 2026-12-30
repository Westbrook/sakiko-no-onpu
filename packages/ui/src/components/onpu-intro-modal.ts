import type { InstrumentId, Locale } from '@sakiko/pedagogy';
import { css, html, LitElement, svg } from 'lit';
import { defineOnpuJewelButton } from './onpu-jewel-button.ts';

export interface OnpuIntroInstrumentDetail {
  readonly instrument: InstrumentId;
}

/**
 * First-run welcome modal styled like the Victory Curtain jewel card.
 * Introduces the 3-step rhythm -> instrument -> unlock loop and lets the
 * learner pick their starting instrument. 100% Lit SSR + DSD safe.
 */
export class OnpuIntroModal extends LitElement {
  static override properties = {
    locale: { type: String, reflect: true },
    instrument: { type: String, reflect: true },
  };

  declare locale: Locale;
  declare instrument: InstrumentId;

  constructor() {
    super();
    this.locale = 'ja';
    this.instrument = 'trumpet';
  }

  static override styles = css`
    :host {
      display: block;
      color: var(--onpu-ink-on-light, #3d2638);
      font-family: var(--onpu-font-sans, 'Zen Maru Gothic', system-ui, sans-serif);
    }

    .intro-card {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: 20px 22px 18px;
      border-radius: 26px;
      border: 3px solid var(--onpu-gold-rim, #d49514);
      background:
        radial-gradient(circle at 14% 8%, rgba(255, 228, 77, 0.28), transparent 44%),
        radial-gradient(circle at 88% 12%, rgba(255, 114, 182, 0.22), transparent 46%),
        linear-gradient(180deg, #ffffff 0%, #fff8fc 62%, #f9f2ff 100%);
      box-shadow:
        inset 0 0 0 2.5px #ffffff,
        0 18px 42px rgba(61, 38, 56, 0.24);
      overflow: hidden;
    }

    .intro-hero {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 6px;
    }

    .intro-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 12px;
      border-radius: 9999px;
      border: 1.5px solid #ffd573;
      background: linear-gradient(90deg, #fff6c2 0%, #ffe0f2 55%, #dff5ff 100%);
      color: #6b2d6c;
      font-size: 0.74rem;
      font-weight: 900;
      letter-spacing: 0.04em;
    }

    .intro-title {
      margin: 2px 0 0;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: clamp(1.22rem, 2.8vw, 1.52rem);
      font-weight: 900;
      line-height: 1.25;
      color: #3d2638;
    }

    .intro-subtitle {
      margin: 0;
      font-size: 0.88rem;
      line-height: 1.55;
      color: #5c3f57;
      max-width: 44ch;
    }

    .steps-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 9px;
    }

    @media (max-width: 600px) {
      .steps-grid {
        grid-template-columns: 1fr;
      }
    }

    .step-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 5px;
      padding: 11px 10px;
      border-radius: 18px;
      border: 2px solid #f2d8e6;
      background: rgba(255, 255, 255, 0.92);
      box-shadow: 0 3px 0 rgba(212, 149, 20, 0.14);
    }

    .step-num {
      display: inline-grid;
      place-items: center;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: linear-gradient(180deg, #ff64ad 0%, #d41b77 100%);
      color: #ffffff;
      font-size: 0.84rem;
      font-weight: 900;
      box-shadow: 0 2px 0 #8d1457;
    }

    .step-card[data-step='2'] .step-num {
      background: linear-gradient(180deg, #25c5f0 0%, #0b82a8 100%);
      box-shadow: 0 2px 0 #065672;
    }

    .step-card[data-step='3'] .step-num {
      background: linear-gradient(180deg, #ffc93c 0%, #d98c00 100%);
      color: #3d2638;
      box-shadow: 0 2px 0 #9b6100;
    }

    .step-heading {
      margin: 0;
      font-size: 0.84rem;
      font-weight: 900;
      color: #3d2638;
    }

    .step-body {
      margin: 0;
      font-size: 0.75rem;
      line-height: 1.45;
      color: #5c3f57;
    }

    .instrument-section {
      display: flex;
      flex-direction: column;
      gap: 7px;
      padding: 10px 12px;
      border-radius: 18px;
      border: 1.5px solid #ead8f3;
      background: rgba(255, 255, 255, 0.84);
    }

    .instrument-label {
      margin: 0;
      font-size: 0.78rem;
      font-weight: 900;
      color: #5a3478;
      text-align: center;
    }

    .instrument-row {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
    }

    @media (max-width: 560px) {
      .instrument-row {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    .inst-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: 42px;
      padding: 7px 10px;
      border-radius: 14px;
      border: 2px solid #e5d4ef;
      background: #ffffff;
      color: #3d2638;
      font-family: inherit;
      font-size: 0.83rem;
      font-weight: 800;
      cursor: pointer;
      touch-action: manipulation;
      transition:
        transform 120ms cubic-bezier(0.23, 1, 0.32, 1),
        border-color 120ms ease-out,
        background-color 120ms ease-out;
    }

    .inst-btn:hover {
      border-color: #f54ea2;
    }

    .inst-btn[aria-pressed='true'] {
      border-color: #d49514;
      background: linear-gradient(180deg, #fff9db 0%, #ffe8f4 100%);
      color: #8d1457;
      box-shadow: 0 3px 0 rgba(212, 149, 20, 0.35);
    }

    .inst-btn:focus-visible {
      outline: 2px solid var(--onpu-focus, #fff4fa);
      box-shadow: 0 0 0 2px var(--onpu-focus-gap, #1c1228);
      outline-offset: 2px;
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
      min-width: 220px;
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

    .start-btn:hover {
      filter: brightness(1.06);
      transform: translateY(-1px);
    }

    .start-btn:active {
      transform: translateY(2px) scale(0.98);
      box-shadow:
        0 0 0 2.5px rgba(212, 27, 119, 0.25),
        0 1px 0 #8d1457;
    }

    .start-btn:focus-visible {
      outline: 2px solid var(--onpu-focus, #fff4fa);
      box-shadow: 0 0 0 2px var(--onpu-focus-gap, #1c1228);
      outline-offset: 3px;
    }

    @media (prefers-color-scheme: dark) {
      :host {
        color: var(--onpu-ink, #f7eefc);
      }

      .intro-card {
        background:
          radial-gradient(circle at 14% 8%, rgba(255, 228, 77, 0.14), transparent 44%),
          radial-gradient(circle at 88% 12%, rgba(255, 114, 182, 0.14), transparent 46%),
          var(--onpu-card-gradient, linear-gradient(180deg, #271b3c 0%, #1d142e 100%));
        box-shadow:
          inset 0 0 0 2px rgba(255, 255, 255, 0.14),
          0 18px 42px rgba(5, 2, 12, 0.56);
      }

      .intro-badge {
        border-color: rgba(242, 183, 41, 0.55);
        background: linear-gradient(90deg, #3c2b17 0%, #3a1f39 55%, #163348 100%);
        color: #ffe8a3;
      }

      .intro-title,
      .step-heading {
        color: var(--onpu-ink, #f7eefc);
      }

      .intro-subtitle,
      .step-body {
        color: var(--onpu-ink-muted, #cbb9dc);
      }

      .step-card,
      .instrument-section {
        border-color: rgba(190, 152, 226, 0.28);
        background: rgba(20, 13, 33, 0.72);
        box-shadow: 0 3px 0 rgba(5, 2, 12, 0.35);
      }

      .instrument-label {
        color: #e2c8ff;
      }

      .inst-btn {
        border-color: rgba(190, 152, 226, 0.32);
        background: var(--onpu-pill-bg, #2e2046);
        color: var(--onpu-ink, #f7eefc);
      }

      .inst-btn[aria-pressed='true'] {
        border-color: #f2b729;
        background: linear-gradient(180deg, #432c52 0%, #351f49 100%);
        color: #ffe8a3;
        box-shadow: 0 3px 0 rgba(212, 149, 20, 0.32);
      }

      .start-btn {
        border-color: rgba(255, 255, 255, 0.78);
      }
    }
  `;

  private handleSelectInstrument(next: InstrumentId): void {
    this.instrument = next;
    this.dispatchEvent(
      new CustomEvent<OnpuIntroInstrumentDetail>('onpu-intro-instrument', {
        detail: { instrument: next },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private handleStart(): void {
    this.dispatchEvent(
      new CustomEvent('onpu-intro-start', {
        bubbles: true,
        composed: true,
      }),
    );
  }

  override render() {
    const isJa = this.locale === 'ja';
    const instruments: readonly { id: InstrumentId; labelJa: string; labelEn: string }[] = [
      { id: 'trumpet', labelJa: 'トランペット', labelEn: 'Trumpet' },
      { id: 'trombone', labelJa: 'トロンボーン', labelEn: 'Trombone' },
      { id: 'harp', labelJa: 'ハープ', labelEn: 'Harp' },
      { id: 'voice', labelJa: 'うた (声)', labelEn: 'Voice' },
    ];

    return html`
      <div class="intro-card" data-testid="intro-modal-card">
        <div class="intro-hero">
          <span class="intro-badge">
            ${svg`<svg width="14" height="14" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.5L12.1 7.9L18.5 10L12.1 12.1L10 18.5L7.9 12.1L1.5 10L7.9 7.9Z" fill="#D49514"/></svg>`}
            <span>${isJa ? 'プリズムおんぷクエスト' : 'Prism Note Quest'}</span>
          </span>
          <h2 class="intro-title">
            ${isJa ? 'さきこのおんぷへ ようこそ！' : "Welcome to Sakiko's Music Notes!"}
          </h2>
          <p class="intro-subtitle">
            ${
              isJa
                ? '1曲ずつ5つのステージをクリアして、リズム読みと演奏を楽しくマスターしよう。5つのステージをぜんぶクリアすると次のワールドが開くよ！'
                : 'Clear 5 bite-sized stages in each world to master rhythm reading and playing. Clear every stage to unlock the next world!'
            }
          </p>
        </div>

        <div class="steps-grid">
          <div class="step-card" data-step="1">
            <span class="step-num" aria-hidden="true">1</span>
            <h3 class="step-heading">
              ${isJa ? '手拍子でリズム' : 'Clap the Rhythm'}
            </h3>
            <p class="step-body">
              ${
                isJa
                  ? 'タップ・Spaceキー・マイクで拍を体でおぼえよう。'
                  : 'Feel the beat first with Space, touch, or your mic.'
              }
            </p>
          </div>

          <div class="step-card" data-step="2">
            <span class="step-num" aria-hidden="true">2</span>
            <h3 class="step-heading">
              ${isJa ? '楽器でメロディ' : 'Play the Melody'}
            </h3>
            <p class="step-body">
              ${
                isJa
                  ? 'マイクで楽器をライブ演奏！音程とリズムをピポンが聞きとるよ。'
                  : 'Play live into your mic — Pipon listens for pitch and rhythm.'
              }
            </p>
          </div>

          <div class="step-card" data-step="3">
            <span class="step-num" aria-hidden="true">3</span>
            <h3 class="step-heading">
              ${isJa ? '星でワールド解放' : 'Unlock New Worlds'}
            </h3>
            <p class="step-body">
              ${
                isJa
                  ? '星を集めてつぎのステージやワールド、記念カードをゲット！'
                  : 'Earn stars to unlock new stages, worlds, and keepsakes!'
              }
            </p>
          </div>
        </div>

        <div class="instrument-section" role="group" aria-label=${isJa ? 'つかう楽器をえらぶ' : 'Choose your instrument'}>
          <p class="instrument-label">
            ${isJa ? 'つかう楽器をえらんでね（設定でいつでも変更OK）' : 'Pick your instrument (you can switch anytime in Settings)'}
          </p>
          <div class="instrument-row">
            ${instruments.map(
              (item) => html`
                <button
                  type="button"
                  class="inst-btn"
                  data-testid="intro-instrument-${item.id}"
                  aria-pressed=${this.instrument === item.id ? 'true' : 'false'}
                  @click=${() => this.handleSelectInstrument(item.id)}
                >
                  <span>${isJa ? item.labelJa : item.labelEn}</span>
                </button>
              `,
            )}
          </div>
        </div>

        <div class="cta-row">
          <onpu-jewel-button
            shape="bar"
            data-testid="intro-start-button"
            @click=${this.handleStart}
          >
            <span>${isJa ? 'はじめる' : 'Start'}</span>
          </onpu-jewel-button>
        </div>
      </div>
    `;
  }
}

export function defineOnpuIntroModal(): void {
  defineOnpuJewelButton();
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-intro-modal')) {
    customElements.define('onpu-intro-modal', OnpuIntroModal);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'onpu-intro-modal': OnpuIntroModal;
  }
}
