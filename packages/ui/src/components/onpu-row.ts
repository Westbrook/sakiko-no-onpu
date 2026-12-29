import { css, html, LitElement, nothing } from 'lit';

/**
 * Full-row clickable list item (leading glyph/snippet, body, fixed-width trailing slot).
 * Reserves 56px min-height for Japanese furigana ruby text, uses an inset focus ring
 * so overflow clipping never hides focus, and keeps locked items focusable via aria-disabled.
 */
export class OnpuRow extends LitElement {
  static override properties = {
    interactive: { type: Boolean, reflect: true },
    locked: { type: Boolean, reflect: true },
    busy: { type: Boolean, reflect: true },
    href: { type: String },
    ariaLabel: { type: String, attribute: 'aria-label' },
  };

  declare interactive: boolean;
  declare locked: boolean;
  declare busy: boolean;
  declare href: string | null;
  declare ariaLabel: string | null;

  constructor() {
    super();
    this.interactive = true;
    this.locked = false;
    this.busy = false;
    this.href = null;
    this.ariaLabel = null;
  }

  static override styles = css`
    :host {
      display: block;
    }

    .row {
      appearance: none;
      width: 100%;
      min-height: 56px;
      padding: var(--onpu-space-2, 0.5rem) var(--onpu-space-4, 1rem);
      border: 0;
      margin: 0;
      background: transparent;
      color: var(--onpu-ink, #3d2638);
      font-family: var(--onpu-font-sans, system-ui, sans-serif);
      font-size: var(--onpu-text-body, 1rem);
      text-align: start;
      text-decoration: none;
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      gap: var(--onpu-space-3, 0.75rem);
      box-sizing: border-box;
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      transition: background-color var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out);
    }

    button.row,
    a.row {
      cursor: pointer;
    }

    @media (hover: hover) and (pointer: fine) {
      button.row:hover:not([aria-disabled='true']),
      a.row:hover:not([aria-disabled='true']) {
        background: var(--onpu-raised, #fbeef6);
      }
    }

    button.row:active:not([aria-disabled='true']),
    a.row:active:not([aria-disabled='true']) {
      background: color-mix(in oklab, var(--onpu-raised, #fbeef6) 85%, var(--onpu-ink, #3d2638));
    }

    button.row:focus-visible,
    a.row:focus-visible {
      outline: none;
      box-shadow: inset 0 0 0 2px var(--onpu-focus, #3d2638);
    }

    :host([locked]) .row {
      color: var(--onpu-ink-faint, #6e5668);
    }

    .body {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
      line-height: 1.35;
    }

    .trailing {
      min-width: 24px;
      display: inline-flex;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
      color: var(--onpu-ink-faint, #6e5668);
      font-variant-numeric: tabular-nums;
      flex-shrink: 0;
    }

    .spinner {
      display: inline-block;
      width: 15px;
      height: 15px;
      border-radius: 50%;
      border: 2px solid color-mix(in oklab, currentColor 35%, transparent);
      border-top-color: currentColor;
      animation: onpu-row-spin 700ms linear infinite;
    }

    @keyframes onpu-row-spin {
      to {
        transform: rotate(360deg);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .row {
        transition: none;
      }
      .spinner {
        animation-duration: 1.6s;
      }
    }
  `;

  override render() {
    const content = html`
      <slot name="leading"></slot>
      <div class="body"><slot></slot></div>
      <div class="trailing">
        ${
          this.busy
            ? html`<span class="spinner" aria-hidden="true"></span>`
            : html`<slot name="trailing"></slot>`
        }
      </div>
    `;

    if (this.href) {
      return html`
        <a
          class="row"
          part="row"
          href=${this.locked ? nothing : this.href}
          aria-disabled=${this.locked ? 'true' : nothing}
          aria-busy=${this.busy ? 'true' : nothing}
          aria-label=${this.ariaLabel ?? nothing}
        >
          ${content}
        </a>
      `;
    }

    if (this.interactive) {
      return html`
        <button
          class="row"
          part="row"
          type="button"
          aria-disabled=${this.locked ? 'true' : nothing}
          aria-busy=${this.busy ? 'true' : nothing}
          aria-label=${this.ariaLabel ?? nothing}
        >
          ${content}
        </button>
      `;
    }

    return html`
      <div class="row" part="row" aria-busy=${this.busy ? 'true' : nothing}>
        ${content}
      </div>
    `;
  }
}

export function defineOnpuRow(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-row')) {
    customElements.define('onpu-row', OnpuRow);
  }
}
