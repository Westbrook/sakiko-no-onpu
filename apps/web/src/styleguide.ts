import '@lit-labs/ssr-client/lit-element-hydrate-support.js';
import '@fontsource/zen-maru-gothic/japanese-500.css';
import '@fontsource/zen-maru-gothic/japanese-700.css';
import '@fontsource/zen-maru-gothic/japanese-900.css';
import '@fontsource/zen-maru-gothic/latin-500.css';
import '@fontsource/zen-maru-gothic/latin-700.css';
import '@fontsource/zen-maru-gothic/latin-900.css';
import '@en-reve/elements/define/accordion.js';
import '@en-reve/elements/define/accordion-item.js';
import '@en-reve/elements/define/badge.js';
import '@en-reve/elements/define/button.js';
import '@en-reve/elements/define/card.js';
import '@en-reve/elements/define/dialog.js';
import '@en-reve/elements/define/progress-bar.js';
import '@en-reve/elements/define/segmented-control.js';
import '@en-reve/elements/define/segmented-item.js';
import '@en-reve/elements/define/slider.js';
import '@en-reve/elements/define/spinner.js';
import '@en-reve/elements/define/switch.js';
import '@en-reve/elements/define/tab.js';
import '@en-reve/elements/define/tab-panel.js';
import '@en-reve/elements/define/tabs.js';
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

interface EnChangeEventDetail<T> {
  value?: T;
  checked?: T;
  open?: T;
  accept?: (v: T) => void;
}

function readProposed<T>(event: Event, key: 'value' | 'checked' | 'open'): T | undefined {
  const detail = (event as CustomEvent<EnChangeEventDetail<T>>).detail;
  return detail ? detail[key] : undefined;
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
    dialogOpen: { type: Boolean, state: true },
    previewTab: { type: String, state: true },
    sampleSwitch: { type: Boolean, state: true },
    sampleSlider: { type: Number, state: true },
    sampleSegment: { type: String, state: true },
  };

  declare theme: 'dark' | 'light';
  declare locale: 'en' | 'ja';
  declare dialogOpen: boolean;
  declare previewTab: 'map' | 'practice' | 'album';
  declare sampleSwitch: boolean;
  declare sampleSlider: number;
  declare sampleSegment: 'clap' | 'trumpet';

  constructor() {
    super();
    this.theme = 'dark';
    this.locale = 'en';
    this.dialogOpen = false;
    this.previewTab = 'map';
    this.sampleSwitch = true;
    this.sampleSlider = 75;
    this.sampleSegment = 'clap';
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
        flex-wrap: wrap;
        align-items: center;
        gap: 10px;
      }

      .sg-main {
        max-width: 1040px;
        margin: 0 auto;
        padding: 28px 20px 72px;
        display: flex;
        flex-direction: column;
        gap: 40px;
      }

      .sg-section {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }

      .sg-section-head {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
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
        grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
        gap: 12px;
      }

      en-card.sg-swatch-card {
        --en-card-background: var(--onpu-sheet);
        --en-card-border-color: var(--onpu-line);
        --en-card-radius: var(--onpu-radius-md, 18px);
        --en-card-padding: 0;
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

      en-card.sg-panel-card {
        --en-card-background: var(--onpu-sheet);
        --en-card-border-color: var(--onpu-line);
        --en-card-radius: var(--onpu-radius-md, 18px);
        --en-card-padding: 20px;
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

      .sg-en-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
      }

      .sg-en-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
        gap: 18px;
      }

      .sg-control-stack {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .sg-control-label {
        font-size: 0.76rem;
        font-weight: 800;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        color: var(--onpu-ink-faint);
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
        display: flex;
        flex-direction: column;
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
        height: 60px;
        box-sizing: border-box;
        padding: 8px 16px 12px;
        border-radius: 22px 22px 0 0;
        background: var(--onpu-surface-translucent);
        backdrop-filter: blur(20px) saturate(180%);
        -webkit-backdrop-filter: blur(20px) saturate(180%);
        box-shadow: inset 0 1px 0 var(--onpu-line);
        display: grid;
        grid-template-columns: minmax(0, 1fr) 90px minmax(0, 1fr);
        align-items: center;
        gap: 10px;
        --onpu-orb-size: 90px;
      }

      .sg-dock-orb {
        position: relative;
        align-self: stretch;
        width: 90px;
      }

      .sg-dock-orb onpu-jewel-button {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
      }

      en-tabs.sg-preview-tabs {
        --en-tab-selected-background: transparent;
        --en-tab-selected-color: var(--onpu-rhythm, #c41d72);
        --en-tab-indicator-color: transparent;
        --en-tab-hover-background: transparent;
        --en-color-line: transparent;
      }

      :host([data-theme='dark']) en-tabs.sg-preview-tabs {
        --en-tab-selected-color: #ff6db8;
      }

      en-tabs.sg-preview-tabs::part(tab-list) {
        height: 66px;
        box-sizing: border-box;
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        align-items: center;
        padding: 6px 6px 8px;
        background: var(--onpu-surface-translucent);
        box-shadow: inset 0 1px 0 var(--onpu-line);
      }

      en-tabs.sg-preview-tabs en-tab {
        font-family: var(--onpu-font-display);
        font-size: 0.72rem;
        font-weight: 800;
        justify-content: center;
        color: var(--onpu-ink-muted);
        --en-tab-background: transparent;
        --en-tab-border-color: transparent;
        --en-tab-selected-background: transparent;
        --en-tab-selected-border-color: transparent;
      }

      .sg-tab-label {
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
      }

      en-tabs.sg-preview-tabs en-tab:not([selected]) .sg-tab-icon {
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

      .sg-play-tri {
        margin-inline-start: 2px;
      }

      .sg-orb-label {
        font-size: 0.82rem;
        font-weight: 900;
      }

      .sg-dialog-body {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }

      .sg-dialog-body p {
        margin: 0;
        color: var(--onpu-ink-muted);
        font-size: 0.92rem;
      }

      en-segmented-control.sg-compact {
        --en-segmented-min-height: 36px;
      }

      en-accordion {
        --en-accordion-border-color: var(--onpu-line);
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
            <en-badge variant="neutral">En Reve + --onpu-*</en-badge>
          </div>
          <div class="sg-subtitle">
            ${
              isJa
                ? 'カスタムテーマ済み En Reve コンポーネントとトークン確認ページ'
                : 'Custom-themed En Reve components, --onpu-* tokens, icons, and mobile dock preview'
            }
          </div>
        </div>
        <div class="sg-header-actions">
          <en-segmented-control
            class="sg-compact"
            label=""
            aria-label="Language"
            .value=${this.locale}
            @en-change=${(e: Event) => {
              const next = readProposed<'en' | 'ja'>(e, 'value');
              if (next === 'en' || next === 'ja') this.locale = next;
            }}
          >
            <en-segmented-item value="en">EN</en-segmented-item>
            <en-segmented-item value="ja">日本語</en-segmented-item>
          </en-segmented-control>
          <en-segmented-control
            class="sg-compact"
            label=""
            aria-label="Theme"
            .value=${this.theme}
            @en-change=${(e: Event) => {
              const next = readProposed<'dark' | 'light'>(e, 'value');
              if (next === 'dark' || next === 'light') this.theme = next;
            }}
          >
            <en-segmented-item value="dark">Dark</en-segmented-item>
            <en-segmented-item value="light">Light</en-segmented-item>
          </en-segmented-control>
          <en-button
            variant="secondary"
            @click=${() => {
              window.location.href = '/';
            }}
          >
            <span slot="prefix" aria-hidden="true">${renderOnpuIcon('back', 16)}</span>
            <span slot="label">${isJa ? 'アプリへ' : 'App'}</span>
          </en-button>
        </div>
      </header>

      <main class="sg-main">
        <section class="sg-section">
          <div class="sg-section-head">
            <h2>Core Rules</h2>
            <en-badge variant="neutral">en-accordion</en-badge>
          </div>
          <en-card class="sg-panel-card">
            <en-accordion>
              <en-accordion-item heading="Controls &amp; Hierarchy" expanded>
                One jewel CTA per screen (glossy 3D orb on Map &amp; Stage, matching bar in sheet footers). Secondary controls are borderless tonal pills (<code>.onpu-sec-btn</code> / themed <code>en-button</code>). Icon controls are single 44×44 circles (<code>.onpu-icon-btn</code>).
              </en-accordion-item>
              <en-accordion-item heading="Theme, Focus &amp; Surfaces">
                All components inherit <code>emitPrismThemeCSS()</code> paired light/dark tokens. Focus uses a unified 2px <code>--onpu-focus</code> ring with <code>--onpu-focus-gap</code>. No colored left borders; hairlines and tonal fills only.
              </en-accordion-item>
              <en-accordion-item heading="Responsive Navigation &amp; Dialogs">
                Map and Stage share the exact same Play orb size (<code>90px</code> mobile / <code>96px</code> desktop) and bottom offset (<code>78px</code> mobile above the <code>66px</code> bar / <code>22px</code> desktop). Modals are bottom sheets on phones (&lt;640px) and centered <code>en-dialog</code> modals on desktop.
              </en-accordion-item>
            </en-accordion>
          </en-card>
        </section>

        <section class="sg-section">
          <div class="sg-section-head">
            <h2>Color &amp; Surface Tokens</h2>
            <en-badge variant="neutral">en-card</en-badge>
          </div>
          <div class="sg-grid">
            ${[...SURFACE_TOKENS, ...ACCENT_TOKENS].map(
              (t) => html`
                <en-card class="sg-swatch-card">
                  <div class="sg-swatch-color" style="background: var(${t.name})"></div>
                  <div class="sg-swatch-meta">
                    <code>${t.name}</code>
                    <span>${t.desc}</span>
                  </div>
                </en-card>
              `,
            )}
          </div>
        </section>

        <section class="sg-section">
          <div class="sg-section-head">
            <h2>En Reve Primitives (Custom Themed)</h2>
            <en-badge variant="neutral">en-button · en-switch · en-slider · en-progress-bar</en-badge>
          </div>
          <en-card class="sg-panel-card">
            <div class="sg-en-grid">
              <div class="sg-control-stack">
                <span class="sg-control-label">Buttons (en-button)</span>
                <div class="sg-en-row">
                  <en-button variant="primary">
                    <span slot="label">${isJa ? 'プライマリ' : 'Primary'}</span>
                  </en-button>
                  <en-button variant="secondary">
                    <span slot="label">${isJa ? 'セカンダリ' : 'Secondary'}</span>
                  </en-button>
                  <en-button variant="ghost">
                    <span slot="label">${isJa ? 'ゴースト' : 'Ghost'}</span>
                  </en-button>
                  <en-button variant="secondary" disabled>
                    <span slot="label">${isJa ? 'むこう' : 'Disabled'}</span>
                  </en-button>
                </div>
              </div>

              <div class="sg-control-stack">
                <span class="sg-control-label">Badges &amp; Spinner</span>
                <div class="sg-en-row">
                  <en-badge variant="neutral">Stage 1 · B♭</en-badge>
                  <en-badge variant="neutral">2 / 3 Stars</en-badge>
                  <en-spinner aria-label="Loading"></en-spinner>
                </div>
              </div>

              <div class="sg-control-stack">
                <span class="sg-control-label">Segmented Control (en-segmented-control)</span>
                <en-segmented-control
                  class="sg-compact"
                  label=""
                  aria-label="Track"
                  .value=${this.sampleSegment}
                  @en-change=${(e: Event) => {
                    const next = readProposed<'clap' | 'trumpet'>(e, 'value');
                    if (next === 'clap' || next === 'trumpet') this.sampleSegment = next;
                  }}
                >
                  <en-segmented-item value="clap">${isJa ? '手拍子' : 'Clap'}</en-segmented-item>
                  <en-segmented-item value="trumpet">${isJa ? 'トランペット' : 'Trumpet'}</en-segmented-item>
                </en-segmented-control>
              </div>

              <div class="sg-control-stack">
                <span class="sg-control-label">Switch (en-switch)</span>
                <en-switch
                  .checked=${this.sampleSwitch}
                  @en-change=${(e: Event) => {
                    const next = readProposed<boolean>(e, 'checked');
                    if (typeof next === 'boolean') this.sampleSwitch = next;
                  }}
                >
                  ${isJa ? 'ゆびづかいを表示' : 'Show Fingerings'}
                </en-switch>
              </div>

              <div class="sg-control-stack">
                <span class="sg-control-label">Slider (en-slider)</span>
                <en-slider
                  label=${isJa ? 'おてほん音量' : 'Playback Level'}
                  min="0"
                  max="100"
                  step="5"
                  show-value
                  value-text="${this.sampleSlider}%"
                  .value=${this.sampleSlider}
                  @en-change=${(e: Event) => {
                    const next = readProposed<number>(e, 'value');
                    if (typeof next === 'number' && Number.isFinite(next)) this.sampleSlider = next;
                  }}
                ></en-slider>
              </div>

              <div class="sg-control-stack">
                <span class="sg-control-label">Progress Bar (en-progress-bar)</span>
                <en-progress-bar
                  label=${isJa ? 'ステージしんちょく' : 'Stage Progress'}
                  .value=${this.sampleSlider}
                  max="100"
                ></en-progress-bar>
              </div>
            </div>
          </en-card>
        </section>

        <section class="sg-section">
          <div class="sg-section-head">
            <h2>Sakiko Control Tiers</h2>
            <en-badge variant="neutral">onpu-jewel-button · .onpu-sec-btn · .onpu-icon-btn</en-badge>
          </div>
          <en-card class="sg-panel-card">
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
                <onpu-jewel-button shape="orb">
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
                  <en-spinner aria-hidden="true"></en-spinner>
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
                  <en-spinner aria-hidden="true"></en-spinner>
                </button>
              </div>
              <div class="sg-cell">
                <button type="button" class="onpu-icon-btn" aria-label="Close">
                  ${renderOnpuIcon('close', 20)}
                </button>
              </div>
            </div>
          </en-card>
        </section>

        <section class="sg-section">
          <div class="sg-section-head">
            <h2>Row Control</h2>
            <en-badge variant="neutral">onpu-row</en-badge>
          </div>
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
          <en-card class="sg-panel-card">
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
          </en-card>
        </section>

        <section class="sg-section">
          <h2>Utility Icons (currentColor)</h2>
          <en-card class="sg-panel-card">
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
          </en-card>
        </section>

        <section class="sg-section">
          <div class="sg-section-head">
            <h2>Mobile Dock &amp; Bottom Nav Preview</h2>
            <en-badge variant="neutral">en-tabs + onpu-jewel-button[shape="orb"]</en-badge>
          </div>
          <div class="sg-phone-frame">
            <div class="sg-phone-body">Quest Map scrolls behind dock</div>
            <div class="sg-dock">
              <strong style="font-size:0.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
                ${isJa ? 'パルスのたね' : 'Pulse Seed'}
              </strong>
              <div class="sg-dock-orb">
                <onpu-jewel-button shape="orb">
                  <span slot="leading" aria-hidden="true">${this.renderPlayTriangle(20)}</span>
                  <span class="sg-orb-label">${isJa ? 'プレイ' : 'Play'}</span>
                </onpu-jewel-button>
              </div>
              <span style="display:inline-flex;align-items:center;justify-content:flex-end;gap:4px;font-weight:800;font-size:0.86rem;color:var(--onpu-ink-muted)">
                ${renderOnpuAppIcon('star', 16)} 2/3
              </span>
            </div>
            <en-tabs
              class="sg-preview-tabs"
              label="Preview navigation"
              .value=${this.previewTab}
              @en-change=${(e: Event) => {
                const next = readProposed<'map' | 'practice' | 'album'>(e, 'value');
                if (next === 'map' || next === 'practice' || next === 'album') {
                  this.previewTab = next;
                }
              }}
            >
              <en-tab slot="tab" value="map">
                <span class="sg-tab-label">
                  <span class="sg-tab-icon">${renderOnpuAppIcon('map', 24)}</span>
                  <span>${isJa ? 'マップ' : 'Map'}</span>
                </span>
              </en-tab>
              <en-tab slot="tab" value="practice">
                <span class="sg-tab-label">
                  <span class="sg-tab-icon">${renderOnpuAppIcon('practice', 24)}</span>
                  <span>${isJa ? 'れんしゅう' : 'Practice'}</span>
                </span>
              </en-tab>
              <en-tab slot="tab" value="album">
                <span class="sg-tab-label">
                  <span class="sg-tab-icon">${renderOnpuAppIcon('album', 24)}</span>
                  <span>${isJa ? 'アルバム' : 'Album'}</span>
                </span>
              </en-tab>
              <en-tab-panel slot="panel" value="map"></en-tab-panel>
              <en-tab-panel slot="panel" value="practice"></en-tab-panel>
              <en-tab-panel slot="panel" value="album"></en-tab-panel>
            </en-tabs>
          </div>
        </section>

        <section class="sg-section">
          <div class="sg-section-head">
            <h2>Dialog Preview</h2>
            <en-badge variant="neutral">en-dialog</en-badge>
          </div>
          <en-card class="sg-panel-card">
            <div class="sg-en-row">
              <en-button
                variant="secondary"
                @click=${() => {
                  this.dialogOpen = true;
                }}
              >
                <span slot="label">${isJa ? 'ダイアログをひらく' : 'Open en-dialog'}</span>
              </en-button>
            </div>
          </en-card>
        </section>
      </main>

      <en-dialog
        label=${isJa ? 'サンプルダイアログ' : 'Sample En Reve Dialog'}
        .open=${this.dialogOpen}
        @en-change=${(e: Event) => {
          const next = readProposed<boolean>(e, 'open');
          if (typeof next === 'boolean') this.dialogOpen = next;
        }}
      >
        <div class="sg-dialog-body">
          <p>
            ${
              isJa
                ? 'アプリのせっていダイアログと同じ custom-themed en-dialog を使っています。'
                : 'Rendered with the exact same custom-themed en-dialog used by Settings in the app.'
            }
          </p>
          <onpu-jewel-button
            shape="bar"
            @click=${() => {
              this.dialogOpen = false;
            }}
          >
            <span>${isJa ? 'かんりょう' : 'Done'}</span>
          </onpu-jewel-button>
        </div>
      </en-dialog>
    `;
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('onpu-styleguide')) {
  customElements.define('onpu-styleguide', OnpuStyleguide);
}
