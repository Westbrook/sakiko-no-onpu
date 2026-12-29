import { css, html, LitElement, nothing } from 'lit';

export type JewelButtonShape = 'bar' | 'orb';

/**
 * Primary jewel CTA control (1 per screen: dock orb or sheet footer bar).
 * Uses semantic --onpu-jewel / --onpu-reward / --onpu-focus tokens and keeps
 * label width stable when busy.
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

    .jewel {
      position: relative;
      appearance: none;
      border: 0;
      margin: 0;
      padding: 0 22px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      width: 100%;
      min-height: 54px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-jewel, linear-gradient(180deg, #e8479b 0%, #d61f80 50%, #8e56f2 100%));
      color: var(--onpu-ink-on-jewel, #ffffff);
      font-family: var(--onpu-font-display, var(--onpu-font-sans, system-ui, sans-serif));
      font-size: 1.25rem;
      font-weight: 900;
      line-height: 1.1;
      text-shadow: 0 1px 0 rgba(60, 0, 40, 0.45);
      box-shadow:
        0 0 0 3px var(--onpu-reward, #f6c443),
        0 10px 26px rgba(214, 31, 128, 0.4),
        inset 0 6px 10px rgba(255, 255, 255, 0.28);
      cursor: pointer;
      white-space: nowrap;
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      user-select: none;
      transition:
        transform var(--onpu-duration-press, 100ms) var(--onpu-ease-out, ease-out),
        filter var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out);
    }

    :host([shape='orb']) .jewel {
      flex-direction: column;
      gap: 2px;
      width: 96px;
      height: 96px;
      min-height: 96px;
      padding: 0;
      border-radius: 50%;
      font-size: 1.125rem;
      box-shadow:
        0 0 0 4px var(--onpu-reward, #f6c443),
        0 10px 30px rgba(214, 31, 128, 0.48),
        inset 0 8px 14px rgba(255, 255, 255, 0.3);
    }

    @media (max-height: 700px) {
      :host([shape='orb']) .jewel {
        width: 80px;
        height: 80px;
        min-height: 80px;
        font-size: 1rem;
      }
    }

    @media (hover: hover) and (pointer: fine) {
      .jewel:hover:not(:disabled):not([aria-disabled='true']) {
        filter: brightness(1.08);
      }
    }

    .jewel:active:not(:disabled):not([aria-disabled='true']) {
      transform: scale(0.96);
      filter: brightness(0.95);
    }

    .jewel:focus-visible {
      outline: 2px solid var(--onpu-focus, #fff4fa);
      outline-offset: 5px;
      box-shadow:
        0 0 0 3px var(--onpu-reward, #f6c443),
        0 0 0 5px var(--onpu-focus-gap, #1c1228);
    }

    .jewel:disabled,
    .jewel[aria-disabled='true'] {
      opacity: 0.45;
      filter: saturate(0.3);
      box-shadow: none;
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
