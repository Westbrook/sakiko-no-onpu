import '@lit-labs/ssr-client/lit-element-hydrate-support.js';
import '@fontsource/zen-maru-gothic/japanese-500.css';
import '@fontsource/zen-maru-gothic/japanese-700.css';
import '@fontsource/zen-maru-gothic/japanese-900.css';
import '@fontsource/zen-maru-gothic/latin-500.css';
import '@fontsource/zen-maru-gothic/latin-700.css';
import '@fontsource/zen-maru-gothic/latin-900.css';
import {
  defineOnpuJewelButton,
  defineOnpuRow,
  type OnpuAppIconName,
  type OnpuIconName,
  onpuControlStyles,
  onpuSheetStyles,
  renderOnpuAppIcon,
  renderOnpuIcon,
} from '@sakiko/ui';
import { emitPrismThemeCSS, PRISM_FANFARE_PALETTE } from '@sakiko/ui/theme';
import { css, html, LitElement } from 'lit';

defineOnpuJewelButton();
defineOnpuRow();

if (typeof document !== 'undefined' && !document.getElementById('onpu-styleguide-theme')) {
  const style = document.createElement('style');
  style.id = 'onpu-styleguide-theme';
  style.textContent = emitPrismThemeCSS(PRISM_FANFARE_PALETTE, { scope: 'root' });
  document.head.appendChild(style);
}

const SURFACE_TOKENS = [
  { name: '--onpu-canvas', desc: 'Page background' },
  { name: '--onpu-sheet', desc: 'Card / modal sheet' },
  { name: '--onpu-raised', desc: 'Secondary control fill' },
  { name: '--onpu-sunken', desc: 'Inset badge / track' },
  { name: '--onpu-line', desc: 'Hairline separator' },
];

const ACCENT_TOKENS = [
  { name: '--onpu-rhythm', desc: 'Rhythm & active nav' },
  { name: '--onpu-melody', desc: 'Melody & pitch' },
  { name: '--onpu-reward', desc: 'Stars & jewel rim' },
  { name: '--onpu-success', desc: 'Pass / cleared' },
  { name: '--onpu-magic', desc: 'Prism accent' },
  { name: '--onpu-focus', desc: 'Keyboard focus ring' },
];

const APP_ICONS: OnpuAppIconName[] = ['map', 'practice', 'album', 'lock', 'crown', 'star', 'gear'];

const UTILITY_ICONS: OnpuIconName[] = [
  'replay',
  'review',
  'save',
  'listen',
  'guide',
  'gear',
  'back',
  'close',
  'chevron-right',
  'map',
  'practice',
  'album',
  'lock',
  'crown',
];

export class OnpuStyleguide extends LitElement {
  static override properties = {
    theme: { type: String, reflect: true, attribute: 'data-theme' },
    locale: { type: String },
    sheetOpen: { type: Boolean, state: true },
  };

  declare theme: 'dark' | 'light';
  declare locale: 'en' | 'ja';
  declare sheetOpen: boolean;

  constructor() {
    super();
    this.theme = 'dark';
    this.locale = 'en';
    this.sheetOpen = false;
  }

  override updated(changed: Map<string, unknown>): void {
    if (changed.has('theme') && typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', this.theme);
    }
  }

  static override styles = [
    onpuControlStyles,
    onpuSheetStyles,
    css`
      :host {
        display: block;
        min-height: 100vh;
        background: var(--onpu-canvas);
        color: var(--onpu-ink);
        font-family: var(--onpu-font-sans);
      }

      .sg-header {
        position: sticky;
        top: 0;
        z-index: 30;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 24px;
        background: var(--onpu-surface-translucent);
        backdrop-filter: blur(20px) saturate(180%);
        -webkit-backdrop-filter: blur(20px) saturate(180%);
        border-bottom: 1px solid var(--onpu-line);
      }

      .sg-brand {
        display: flex;
        align-items: center;
        gap: 10px;
        font-family: var(--onpu-font-display);
        font-weight: 900;
        font-size: 1.05rem;
      }

      .sg-subtitle {
        font-size: 0.78rem;
        font-weight: 700;
        color: var(--onpu-ink-muted);
      }

      .sg-header-actions {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .sg-main {
        max-width: 1040px;
        margin: 0 auto;
        padding: 28px 20px 64px;
        display: flex;
        flex-direction: column;
        gap: 40px;
      }

      .sg-section {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }

      .sg-section h2 {
        margin: 0;
        font-family: var(--onpu-font-display);
        font-size: 1.25rem;
        font-weight: 900;
      }

      .sg-lead {
        margin: 0;
        font-size: 0.9rem;
        color: var(--onpu-ink-muted);
        max-width: 68ch;
      }

      .sg-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
        gap: 12px;
      }

      .sg-swatch {
        border-radius: var(--onpu-radius-md, 18px);
        background: var(--onpu-sheet);
        border: 1px solid var(--onpu-line);
        overflow: hidden;
      }

      .sg-swatch-color {
        height: 54px;
        border-bottom: 1px solid var(--onpu-line);
      }

      .sg-swatch-meta {
        padding: 10px 12px;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .sg-swatch-meta code {
        font-size: 0.76rem;
        font-weight: 700;
        color: var(--onpu-ink);
      }

      .sg-swatch-meta span {
        font-size: 0.75rem;
        color: var(--onpu-ink-muted);
      }

      .sg-panel {
        background: var(--onpu-sheet);
        border: 1px solid var(--onpu-line);
        border-radius: var(--onpu-radius-md, 18px);
        padding: 20px;
        display: flex;
        flex-direction: column;
        gap: 16px;
      }

      .sg-matrix {
        display: grid;
        grid-template-columns: 150px repeat(4, minmax(120px, 1fr));
        gap: 14px;
        align-items: center;
        overflow-x: auto;
      }

      .sg-col-head {
        font-size: 0.7rem;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--onpu-ink-faint);
        text-align: center;
      }

      .sg-tier-label {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .sg-tier-label strong {
        font-family: var(--onpu-font-display);
        font-size: 0.92rem;
      }

      .sg-tier-label span {
        font-size: 0.74rem;
        color: var(--onpu-ink-muted);
      }

      .sg-cell {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 6px;
      }

      .sg-icon-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
        gap: 10px;
      }

      .sg-icon-card {
        background: var(--onpu-sunken);
        border-radius: var(--onpu-radius-sm, 12px);
        padding: 14px 8px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        font-size: 0.75rem;
        font-weight: 700;
        color: var(--onpu-ink-muted);
      }

      .sg-phone-frame {
        max-width: 390px;
        width: 100%;
        border-radius: 28px;
        border: 1px solid var(--onpu-line);
        background: var(--onpu-canvas);
        overflow: hidden;
        box-shadow: 0 20px 44px rgba(0, 0, 0, 0.25);
      }

      .sg-phone-body {
        height: 112px;
        padding: 16px;
        display: flex;
        align-items: flex-start;
        justify-content: center;
        color: var(--onpu-ink-faint);
        font-size: 0.78rem;
      }

      .sg-dock {
        padding: 10px 18px 12px;
        border-radius: 22px 22px 0 0;
        background: var(--onpu-surface-translucent);
        backdrop-filter: blur(20px) saturate(180%);
        -webkit-backdrop-filter: blur(20px) saturate(180%);
        box-shadow: inset 0 1px 0 var(--onpu-line);
        display: grid;
        grid-template-columns: minmax(0, 1fr) 96px minmax(0, 1fr);
        align-items: center;
        gap: 10px;
      }

      .sg-dock-orb {
        justify-self: center;
        margin-top: -36px;
        margin-bottom: -6px;
      }

      .sg-tab-bar {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        padding: 8px 6px 12px;
        background: var(--onpu-surface-translucent);
        box-shadow: inset 0 1px 0 var(--onpu-line);
      }

      .sg-tab-item {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        font-size: 0.72rem;
        font-weight: 800;
        color: var(--onpu-ink-muted);
      }

      .sg-tab-item[data-active='true'] {
        color: var(--onpu-rhythm);
      }

      :host([data-theme='dark']) .sg-tab-item[data-active='true'] {
        color: #ff6db8;
      }

      .sg-tab-item:not([data-active='true']) .sg-tab-icon {
        opacity: 0.62;
        filter: saturate(0.45);
      }

      .sg-row-group {
        background: var(--onpu-sheet);
        border: 1px solid var(--onpu-line);
        border-radius: var(--onpu-radius-md, 18px);
        overflow: hidden;
      }

      .sg-row-group onpu-row + onpu-row {
        border-top: 1px solid var(--onpu-line);
      }

      .sg-sheet-title {
        margin: 0 0 8px;
        font-family: var(--onpu-font-display);
        font-size: 1.2rem;
        font-weight: 900;
      }

      .sg-play-tri {
        margin-inline-start: 2px;
      }

      .sg-orb-label {
        font-size: 0.9rem;
        font-weight: 900;
      }

      .sg-rules-list {
        margin: 0;
        padding-left: 18px;
        color: var(--onpu-ink-muted);
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 6px 20px;
        font-size: 0.88rem;
      }
    `,
  ];

  private renderPlayTriangle(size = 18) {
    return html`<svg class="sg-play-tri" width=${size} height=${size} viewBox="0 0 20 20" aria-hidden="true">
      <path d="M5 3.5 L16.5 10 L5 16.5 Z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
    </svg>`;
  }

  override render() {
    const isJa = this.locale === 'ja';
    return html`
      <header class="sg-header">
        <div>
          <div class="sg-brand">
            ${renderOnpuAppIcon('album', 22)}
            <span>${isJa ? '咲子の音符 デザインシステム' : "Sakiko's Notes · Design System"}</span>
          </div>
          <div class="sg-subtitle">
            ${isJa ? 'ライブトークン・コントロール・アイコン確認ページ' : 'Live tokens, controls, app icons, and mobile nav preview'}
          </div>
        </div>
        <div class="sg-header-actions">
          <button
            type="button"
            class="onpu-sec-btn"
            @click=${() => {
              this.locale = this.locale === 'en' ? 'ja' : 'en';
            }}
          >
            ${this.locale === 'en' ? '日本語' : 'English'}
          </button>
          <button
            type="button"
            class="onpu-sec-btn"
            @click=${() => {
              this.theme = this.theme === 'dark' ? 'light' : 'dark';
            }}
          >
            ${this.theme === 'dark' ? 'Light' : 'Dark'}
          </button>
          <a class="onpu-sec-btn" href="/" style="text-decoration:none">
            ${renderOnpuIcon('back', 16)}
            <span>${isJa ? 'アプリへ' : 'App'}</span>
          </a>
        </div>
      </header>

      <main class="sg-main">
        <section class="sg-section">
          <h2>Core Rules</h2>
          <div class="sg-panel">
            <ul class="sg-rules-list">
              <li>One jewel CTA per screen (orb on Map &amp; Stage, bar in sheet footers).</li>
              <li>Secondary controls are borderless tonal pills (<code>.onpu-sec-btn</code>).</li>
              <li>Icon controls are single 44×44 circles (<code>.onpu-icon-btn</code>).</li>
              <li>Unified 2px <code>--onpu-focus</code> ring with <code>--onpu-focus-gap</code>.</li>
              <li>No colored left borders; hairlines and fills only.</li>
              <li>Mobile bottom sheets (&lt;640px); centered dialogs on desktop.</li>
            </ul>
          </div>
        </section>

        <section class="sg-section">
          <h2>Color &amp; Surface Tokens</h2>
          <div class="sg-grid">
            ${[...SURFACE_TOKENS, ...ACCENT_TOKENS].map(
              (t) => html`
                <div class="sg-swatch">
                  <div class="sg-swatch-color" style="background: var(${t.name})"></div>
                  <div class="sg-swatch-meta">
                    <code>${t.name}</code>
                    <span>${t.desc}</span>
                  </div>
                </div>
              `,
            )}
          </div>
        </section>

        <section class="sg-section">
          <h2>Five Control Tiers</h2>
          <div class="sg-panel">
            <div class="sg-matrix">
              <div></div>
              <div class="sg-col-head">Rest</div>
              <div class="sg-col-head">Disabled</div>
              <div class="sg-col-head">Busy</div>
              <div class="sg-col-head">Orb / Alt</div>

              <div class="sg-tier-label">
                <strong>Jewel</strong>
                <span>1 per screen</span>
              </div>
              <div class="sg-cell">
                <onpu-jewel-button shape="bar">
                  <span slot="leading" aria-hidden="true">${this.renderPlayTriangle(16)}</span>
                  <span>${isJa ? 'プレイ' : 'Play'}</span>
                </onpu-jewel-button>
              </div>
              <div class="sg-cell">
                <onpu-jewel-button shape="bar" disabled>
                  <span>${isJa ? 'プレイ' : 'Play'}</span>
                </onpu-jewel-button>
              </div>
              <div class="sg-cell">
                <onpu-jewel-button shape="bar" busy>
                  <span>${isJa ? 'プレイ' : 'Play'}</span>
                </onpu-jewel-button>
              </div>
              <div class="sg-cell">
                <onpu-jewel-button shape="orb" aria-label="Play">
                  <span slot="leading" aria-hidden="true">${this.renderPlayTriangle(20)}</span>
                  <span class="sg-orb-label">${isJa ? 'プレイ' : 'Play'}</span>
                </onpu-jewel-button>
              </div>

              <div class="sg-tier-label">
                <strong>Secondary</strong>
                <span>Borderless tonal pill</span>
              </div>
              <div class="sg-cell">
                <button type="button" class="onpu-sec-btn">
                  ${renderOnpuIcon('replay', 16)}
                  <span>${isJa ? 'もういちど' : 'Replay'}</span>
                </button>
              </div>
              <div class="sg-cell">
                <button type="button" class="onpu-sec-btn" disabled>
                  ${renderOnpuIcon('listen', 16)}
                  <span>${isJa ? 'おてほん' : 'Listen'}</span>
                </button>
              </div>
              <div class="sg-cell">
                <button type="button" class="onpu-sec-btn" aria-busy="true">
                  <span class="onpu-spinner" aria-hidden="true"></span>
                  <span>${isJa ? 'ほぞん' : 'Save'}</span>
                </button>
              </div>
              <div class="sg-cell">
                <button type="button" class="onpu-sec-btn">
                  <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true">
                    <rect x="3" y="3" width="10" height="10" rx="2.5" fill="currentColor" />
                  </svg>
                  <span>${isJa ? 'ストップ' : 'Stop'}</span>
                </button>
              </div>

              <div class="sg-tier-label">
                <strong>Icon</strong>
                <span>44×44 circle</span>
              </div>
              <div class="sg-cell">
                <button type="button" class="onpu-icon-btn" aria-label="Settings">
                  ${renderOnpuAppIcon('gear', 22)}
                </button>
              </div>
              <div class="sg-cell">
                <button type="button" class="onpu-icon-btn" aria-label="Guide" disabled>
                  ${renderOnpuIcon('guide', 20)}
                </button>
              </div>
              <div class="sg-cell">
                <button type="button" class="onpu-icon-btn" aria-label="Loading">
                  <span class="onpu-spinner" aria-hidden="true"></span>
                </button>
              </div>
              <div class="sg-cell">
                <button type="button" class="onpu-icon-btn" aria-label="Close">
                  ${renderOnpuIcon('close', 20)}
                </button>
              </div>
            </div>
          </div>
        </section>

        <section class="sg-section">
          <h2>Row Control</h2>
          <div class="sg-row-group">
            <onpu-row interactive>
              <span slot="leading" aria-hidden="true">${renderOnpuAppIcon('star', 22)}</span>
              <span>${isJa ? 'エチュード 1 · パルスのたね' : 'Étude 1 · Pulse Seed'}</span>
              <span slot="trailing" aria-hidden="true">${renderOnpuIcon('chevron-right', 18)}</span>
            </onpu-row>
            <onpu-row interactive locked>
              <span slot="leading" aria-hidden="true">${renderOnpuAppIcon('lock', 22)}</span>
              <span>${isJa ? 'エチュード 5 · ステージ2をクリアでひらきます' : 'Étude 5 · Clear Stage 2 to unlock'}</span>
            </onpu-row>
          </div>
        </section>

        <section class="sg-section">
          <h2>App-Specific Icons (Multi-Tone)</h2>
          <p class="sg-lead">
            Layered multi-tone SVGs with zero <code>&lt;defs&gt;</code> IDs so they look identical across iOS, Android, macOS, and Linux inside Shadow DOM.
          </p>
          <div class="sg-icon-grid">
            ${APP_ICONS.map(
              (name) => html`
                <div class="sg-icon-card">
                  ${renderOnpuAppIcon(name, 28)}
                  <span>${name}</span>
                </div>
              `,
            )}
          </div>
        </section>

        <section class="sg-section">
          <h2>Utility Icons (currentColor)</h2>
          <div class="sg-icon-grid">
            ${UTILITY_ICONS.map(
              (name) => html`
                <div class="sg-icon-card">
                  ${renderOnpuIcon(name, 22)}
                  <span>${name}</span>
                </div>
              `,
            )}
          </div>
        </section>

        <section class="sg-section">
          <h2>Mobile Dock &amp; Bottom Nav Preview</h2>
          <div class="sg-phone-frame">
            <div class="sg-phone-body">Quest Map canvas scrolls behind dock</div>
            <div class="sg-dock">
              <strong style="font-size:0.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
                ${isJa ? 'パルスのたね' : 'Pulse Seed'}
              </strong>
              <div class="sg-dock-orb">
                <onpu-jewel-button shape="orb" aria-label="Play">
                  <span slot="leading" aria-hidden="true">${this.renderPlayTriangle(20)}</span>
                  <span class="sg-orb-label">${isJa ? 'プレイ' : 'Play'}</span>
                </onpu-jewel-button>
              </div>
              <span style="display:inline-flex;align-items:center;justify-content:flex-end;gap:4px;font-weight:800;font-size:0.86rem;color:var(--onpu-ink-muted)">
                ${renderOnpuAppIcon('star', 16)} 2/3
              </span>
            </div>
            <nav class="sg-tab-bar" aria-label="Preview bottom navigation">
              <div class="sg-tab-item" data-active="true">
                <span class="sg-tab-icon">${renderOnpuAppIcon('map', 24)}</span>
                <span>${isJa ? 'マップ' : 'Map'}</span>
              </div>
              <div class="sg-tab-item">
                <span class="sg-tab-icon">${renderOnpuAppIcon('practice', 24)}</span>
                <span>${isJa ? 'れんしゅう' : 'Practice'}</span>
              </div>
              <div class="sg-tab-item">
                <span class="sg-tab-icon">${renderOnpuAppIcon('album', 24)}</span>
                <span>${isJa ? 'アルバム' : 'Album'}</span>
              </div>
            </nav>
          </div>
        </section>

        <section class="sg-section">
          <h2>Sheet / Dialog Preview</h2>
          <div class="sg-panel" style="align-items:flex-start">
            <button
              type="button"
              class="onpu-sec-btn"
              @click=${() => {
                this.sheetOpen = true;
              }}
            >
              Open sample sheet
            </button>
          </div>
        </section>
      </main>

      ${
        this.sheetOpen
          ? html`
            <div
              class="onpu-sheet-scrim"
              @click=${() => {
                this.sheetOpen = false;
              }}
            >
              <div
                class="onpu-sheet-panel"
                role="dialog"
                aria-modal="true"
                aria-label="Sample sheet"
                @click=${(e: Event) => e.stopPropagation()}
              >
                <div class="onpu-sheet-grabber" aria-hidden="true"></div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:12px">
                  <h3 class="sg-sheet-title">Sample Sheet</h3>
                  <button
                    type="button"
                    class="onpu-icon-btn"
                    aria-label="Close"
                    @click=${() => {
                      this.sheetOpen = false;
                    }}
                  >
                    ${renderOnpuIcon('close', 20)}
                  </button>
                </div>
                <p style="margin:0 0 18px;color:var(--onpu-ink-muted);font-size:0.92rem">
                  Bottom sheet on phones (&lt;640px), centered modal dialog on desktop (&ge;640px).
                </p>
                <onpu-jewel-button
                  shape="bar"
                  @click=${() => {
                    this.sheetOpen = false;
                  }}
                >
                  <span>Done</span>
                </onpu-jewel-button>
              </div>
            </div>
          `
          : null
      }
    `;
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('onpu-styleguide')) {
  customElements.define('onpu-styleguide', OnpuStyleguide);
}
