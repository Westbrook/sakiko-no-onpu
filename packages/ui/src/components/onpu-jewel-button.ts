import { css, html, LitElement, nothing } from 'lit';

export type JewelButtonShape = 'bar' | 'orb';

/**
 * Primary jewel CTA control (1 per screen: dock orb or sheet footer bar).
 * Uses the glossy 3D brooch orb design (white inner ring, gold outer rim,
 * spherical dome catchlight, 3D plum bottom lip) so Map and Stage Play buttons
 * render identically everywhere.
 */
export class OnpuJewelButton extends LitElement {
  static override properties = {
    shape: { type: String, reflect: true },
    disabled: { type: Boolean, reflect: true },
    busy: { type: Boolean, reflect: true },
    type: { type: String },
    ariaLabel: { type: String, attribute: 'aria-label' },
  };

  declare shape: JewelButtonShape;
  declare disabled: boolean;
  declare busy: boolean;
  declare type: 'button' | 'submit' | 'reset';
  declare ariaLabel: string | null;

  constructor() {
    super();
    this.shape = 'bar';
    this.disabled = false;
    this.busy = false;
    this.type = 'button';
    this.ariaLabel = null;
  }

  static override styles = css`
    :host {
      display: inline-block;
      vertical-align: middle;
    }

    :host([shape='bar']) {
      display: block;
      width: 100%;
    }

    :host([shape='orb']) {
      display: inline-flex;
      width: var(--onpu-orb-size, 96px);
      height: var(--onpu-orb-size, 96px);
      flex-shrink: 0;
    }

    .jewel {
      position: relative;
      appearance: none;
      border: 3px solid #ffffff;
      margin: 0;
      padding: 0 22px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      width: 100%;
      min-height: 54px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background-color: var(--onpu-jewel-mid, #d41b77);
      background-image: var(
        --onpu-jewel,
        linear-gradient(180deg, #ff5aa5 0%, #d41b77 56%, #8e35d8 100%)
      );
      color: var(--onpu-ink-on-jewel, #ffffff);
      font-family: var(--onpu-font-display, var(--onpu-font-sans, system-ui, sans-serif));
      font-size: 1.15rem;
      font-weight: 900;
      line-height: 1.15;
      text-shadow: 0 1px 0 rgba(60, 0, 40, 0.38);
      box-shadow:
        0 0 0 2.5px var(--onpu-jewel-rim, var(--onpu-gold-rim, #d49514)),
        0 5px 0 var(--onpu-jewel-lip, #8d1457),
        0 12px 24px rgba(196, 29, 114, 0.34);
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      user-select: none;
      transition:
        transform var(--onpu-duration-press, 100ms) var(--onpu-ease-out, ease-out),
        box-shadow var(--onpu-duration-press, 100ms) var(--onpu-ease-out, ease-out),
        filter var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out);
    }

    /* Spherical jewel dome sheen + top-left catchlight */
    .jewel::before {
      content: '';
      position: absolute;
      inset: 3px;
      border-radius: inherit;
      background:
        radial-gradient(
          circle 9px at 30% 24%,
          rgba(255, 255, 255, 0.85) 0%,
          rgba(255, 255, 255, 0.25) 55%,
          rgba(255, 255, 255, 0) 100%
        ),
        radial-gradient(
          ellipse 78% 44% at 50% 10%,
          rgba(255, 255, 255, 0.45) 0%,
          rgba(255, 255, 255, 0.08) 65%,
          rgba(255, 255, 255, 0) 100%
        ),
        radial-gradient(
          ellipse 66% 24% at 50% 94%,
          rgba(255, 255, 255, 0.22) 0%,
          rgba(255, 255, 255, 0) 100%
        );
      pointer-events: none;
    }

    .jewel > * {
      position: relative;
      z-index: 1;
    }

    :host([shape='orb']) .jewel {
      flex-direction: column;
      gap: 3px;
      width: 100%;
      height: 100%;
      min-height: 0;
      padding: 8px;
      border-radius: 50%;
      font-size: 0.86rem;
    }

    @media (hover: hover) and (pointer: fine) {
      .jewel:hover:not(:disabled):not([aria-disabled='true']) {
        filter: brightness(1.06);
      }
    }

    .jewel:active:not(:disabled):not([aria-disabled='true']) {
      transform: translateY(3px) scale(0.96);
      box-shadow:
        0 0 0 2.5px var(--onpu-jewel-rim, var(--onpu-gold-rim, #d49514)),
        0 2px 0 var(--onpu-jewel-lip, #8d1457),
        0 6px 14px rgba(196, 29, 114, 0.3);
      filter: brightness(0.96);
    }

    .jewel:focus-visible {
      outline: 2px solid var(--onpu-focus, #fff4fa);
      outline-offset: 4px;
      box-shadow:
        0 0 0 2.5px var(--onpu-jewel-rim, var(--onpu-gold-rim, #d49514)),
        0 0 0 5px var(--onpu-focus-gap, #1c1228);
    }

    .jewel:disabled,
    .jewel[aria-disabled='true'] {
      opacity: 0.5;
      filter: saturate(0.35);
      cursor: not-allowed;
    }

    .spinner {
      display: inline-block;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      border: 2.5px solid rgba(255, 255, 255, 0.4);
      border-top-color: #ffffff;
      animation: onpu-jewel-spin 700ms linear infinite;
      flex-shrink: 0;
    }

    @keyframes onpu-jewel-spin {
      to {
        transform: rotate(360deg);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .jewel {
        transition: none;
      }
      .spinner {
        animation-duration: 1.6s;
      }
    }
  `;

  private handleClick(event: MouseEvent): void {
    if (this.disabled || this.busy) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  override render() {
    return html`
      <button
        class="jewel"
        part="button"
        type=${this.type}
        ?disabled=${this.disabled}
        aria-disabled=${this.disabled || this.busy ? 'true' : nothing}
        aria-busy=${this.busy ? 'true' : nothing}
        aria-label=${this.ariaLabel ?? nothing}
        @click=${this.handleClick}
      >
        ${
          this.busy
            ? html`<span class="spinner" aria-hidden="true"></span>`
            : html`<slot name="leading"></slot>`
        }
        <slot></slot>
      </button>
    `;
  }
}

export function defineOnpuJewelButton(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-jewel-button')) {
    customElements.define('onpu-jewel-button', OnpuJewelButton);
  }
}
