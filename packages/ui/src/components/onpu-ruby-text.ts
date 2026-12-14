import type { Locale, RubyText } from '@sakiko/pedagogy';
import { css, html, LitElement } from 'lit';

/**
 * `<onpu-ruby-text>`
 *
 * Renders bilingual `RubyText` in Japanese (`ja`, with semantic `<ruby>` furigana when
 * `furigana` is true) or English (`en`). Uses an explicit `aria-label` with `aria-hidden`
 * on the visual ruby runs so screen readers read the Japanese sentence smoothly without
 * stuttering over base kanji + furigana readings.
 */
export class OnpuRubyText extends LitElement {
  static override properties = {
    text: { attribute: false },
    locale: { type: String, reflect: true },
    furigana: { type: Boolean, reflect: true },
  };

  declare text: RubyText | string | null;
  declare locale: Locale;
  declare furigana: boolean;

  constructor() {
    super();
    this.text = null;
    this.locale = 'ja';
    this.furigana = true;
  }

  static override styles = css`
    :host {
      display: inline;
      line-break: strict;
      word-break: auto-phrase;
      overflow-wrap: anywhere;
    }

    ruby {
      ruby-position: over;
      ruby-align: center;
    }

    rt {
      font-size: 0.56em;
      font-weight: 500;
      letter-spacing: 0.02em;
      color: var(--onpu-ink-muted, #5c5470);
      user-select: none;
    }
  `;

  override render() {
    if (!this.text) {
      return html`<slot></slot>`;
    }

    if (typeof this.text === 'string') {
      return html`<span>${this.text}</span>`;
    }

    if (this.locale === 'en') {
      return html`<span lang="en">${this.text.en}</span>`;
    }

    const segments = this.text.jaRuby;
    if (!this.furigana || !segments || segments.length === 0) {
      return html`<span lang="ja">${this.text.ja}</span>`;
    }

    return html`
      <span lang="ja" role="text" aria-label=${this.text.ja}>
        <span aria-hidden="true">
          ${segments.map((seg) =>
            seg.rt
              ? html`<ruby>${seg.text}<rp>(</rp><rt>${seg.rt}</rt><rp>)</rp></ruby>`
              : html`${seg.text}`,
          )}
        </span>
      </span>
    `;
  }
}

export function defineOnpuRubyText(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-ruby-text')) {
    customElements.define('onpu-ruby-text', OnpuRubyText);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'onpu-ruby-text': OnpuRubyText;
  }
}
