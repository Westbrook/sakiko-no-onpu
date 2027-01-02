import type { Locale, RubyText } from '@sakiko/pedagogy';
import { css, html, LitElement, svg } from 'lit';
import { renderOnpuIcon } from '../icons.ts';
import { onpuControlStyles } from '../styles/controls.ts';
import { defineOnpuRubyText } from './onpu-ruby-text.ts';

export type MascotMood = 'idle' | 'listening' | 'cheering' | 'encouraging' | 'celebrating';

export interface OnpuCoachDismissDetail {
  readonly tipId: string;
}

/**
 * `<onpu-mascot-coach>`
 *
 * Original vector musical prism fairy **"ピポン / Pipon"** — an eighth-note winged
 * companion carrying a miniature brass trumpet charm, perched beside a glossy
 * gold-trimmed comic speech bubble.
 *
 * 100% SSR + DSD safe with zero browser globals.
 */
export class OnpuMascotCoach extends LitElement {
  static override properties = {
    mood: { type: String, reflect: true },
    locale: { type: String, reflect: true },
    furigana: { type: Boolean, reflect: true },
    message: { type: String },
    badgeText: { type: String, attribute: 'badge-text' },
    compact: { type: Boolean, reflect: true },
    bare: { type: Boolean, reflect: true },
    floating: { type: Boolean, reflect: true },
    dismissable: { type: Boolean, reflect: true },
    tipId: { type: String, attribute: 'tip-id' },
  };

  declare mood: MascotMood;
  declare locale: Locale;
  declare furigana: boolean;
  declare message: RubyText | string;
  declare badgeText: string;
  declare compact: boolean;
  declare bare: boolean;
  declare floating: boolean;
  declare dismissable: boolean;
  declare tipId: string;

  constructor() {
    super();
    this.mood = 'idle';
    this.locale = 'ja';
    this.furigana = true;
    this.message = '';
    this.badgeText = '';
    this.compact = false;
    this.bare = false;
    this.floating = false;
    this.dismissable = false;
    this.tipId = '';
  }

  static override styles = [
    onpuControlStyles,
    css`
    :host {
      display: block;
      max-width: 100%;
      min-width: 0;
      box-sizing: border-box;
      color: var(--onpu-ink, #3d2638);
      font-family: var(--onpu-font-sans, 'Zen Maru Gothic', system-ui, sans-serif);
    }

    :host([floating]) {
      width: fit-content;
      max-width: min(340px, calc(100vw - 24px));
      pointer-events: none;
    }

    .coach-shell {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      align-items: center;
      gap: 14px;
      max-width: 100%;
      min-width: 0;
      box-sizing: border-box;
    }

    :host([compact]) .coach-shell {
      gap: 10px;
    }

    :host([floating]) .coach-shell {
      pointer-events: auto;
      gap: 10px;
      max-width: min(340px, calc(100vw - 24px));
      padding-block: 10px;
      padding-inline: 12px 14px;
      border-radius: 20px;
      background: var(--onpu-surface, rgba(255, 251, 244, 0.97));
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      border: 2px solid var(--onpu-gold-rim, #d49514);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, 0.25),
        0 12px 32px rgba(45, 22, 58, 0.28),
        0 2px 8px rgba(45, 22, 58, 0.16);
      transform-origin: bottom right;
      animation: coach-float-in 200ms var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)) both;
    }

    @keyframes coach-float-in {
      from {
        opacity: 0;
        transform: scale(0.95) translateY(6px);
      }
      to {
        opacity: 1;
        transform: scale(1) translateY(0);
      }
    }

    .avatar-medallion {
      position: relative;
      display: grid;
      place-items: center;
      width: 84px;
      height: 84px;
      border-radius: 50%;
      background:
        radial-gradient(circle at 32% 24%, #ffffff 0%, #fff4fa 56%, #f5e9ff 100%);
      border: 2.5px solid var(--onpu-gold-rim, #d49514);
      box-shadow:
        inset 0 0 0 2.5px #ffffff,
        0 4px 0 rgba(212, 149, 20, 0.34),
        var(--onpu-shadow-md, 0 3px 6px rgba(61, 38, 56, 0.07), 0 10px 24px rgba(196, 29, 114, 0.1));
      flex-shrink: 0;
    }

    :host([compact]) .avatar-medallion {
      width: 58px;
      height: 58px;
      border-width: 2px;
      box-shadow:
        inset 0 0 0 2px #ffffff,
        0 3px 0 rgba(212, 149, 20, 0.3),
        var(--onpu-shadow-sm, 0 2px 4px rgba(61, 38, 56, 0.06));
    }

    :host([floating]) .avatar-medallion {
      width: 52px;
      height: 52px;
      border-width: 2px;
      box-shadow:
        inset 0 0 0 2px #ffffff,
        0 2px 0 rgba(212, 149, 20, 0.28),
        0 2px 6px rgba(45, 22, 58, 0.08);
    }

    :host([bare]) .coach-shell {
      grid-template-columns: auto minmax(0, 1fr);
      align-items: center;
      gap: 14px;
      padding: 0;
      background: transparent;
      border: 0;
      box-shadow: none;
    }

    :host([bare]) .avatar-medallion {
      width: 62px;
      height: 62px;
      border-width: 2px;
      box-shadow:
        0 0 0 4px rgba(242, 183, 41, 0.16),
        0 6px 16px rgba(17, 7, 45, 0.24);
    }

    .pipon-svg {
      width: 106%;
      height: 106%;
      overflow: visible;
      transform-origin: center center;
    }

    :host([mood='celebrating']) .pipon-svg,
    :host([mood='cheering']) .pipon-svg {
      animation: pipon-hop 1.4s var(--onpu-ease-in-out, cubic-bezier(0.77, 0, 0.175, 1)) infinite;
    }

    :host([mood='listening']) .pipon-wings {
      transform-origin: 50px 58px;
      animation: pipon-flutter 0.9s var(--onpu-ease-in-out, cubic-bezier(0.77, 0, 0.175, 1)) infinite;
    }

    @keyframes pipon-hop {
      0%,
      100% {
        transform: translateY(0);
      }
      50% {
        transform: translateY(-4px);
      }
    }

    @keyframes pipon-flutter {
      0%,
      100% {
        transform: scale(1);
      }
      50% {
        transform: scale(1.05, 0.96);
      }
    }

    .speech-bubble {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 6px;
      max-width: 100%;
      min-width: 0;
      box-sizing: border-box;
      padding-block: 12px 13px;
      padding-inline: 16px;
      border-radius: 20px;
      background: var(
        --onpu-card-gradient,
        linear-gradient(180deg, #ffffff 0%, #fffbf4 100%)
      );
      border: 2px solid var(--onpu-gold-rim, #d49514);
      box-shadow:
        inset 0 2px 0 rgba(255, 255, 255, 0.25),
        inset 0 0 0 3px rgba(255, 243, 196, 0.22),
        0 4px 0 rgba(212, 149, 20, 0.24),
        var(--onpu-shadow-sm, 0 2px 4px rgba(61, 38, 56, 0.06));
    }

    :host([compact]) .speech-bubble {
      padding-block: 8px 9px;
      padding-inline: 12px;
      border-radius: 16px;
      gap: 4px;
    }

    :host([floating]) .speech-bubble,
    :host([bare]) .speech-bubble {
      padding: 0;
      border: 0;
      border-radius: 0;
      background: transparent;
      box-shadow: none;
      gap: 4px;
    }

    /* Gold-trimmed comic speech pointer toward Pipon */
    .speech-bubble::before,
    .speech-bubble::after {
      content: '';
      position: absolute;
      top: 50%;
      width: 0;
      height: 0;
      border-style: solid;
      pointer-events: none;
    }

    :host([floating]) .speech-bubble::before,
    :host([floating]) .speech-bubble::after,
    :host([bare]) .speech-bubble::before,
    :host([bare]) .speech-bubble::after {
      display: none;
    }

    .speech-bubble::before {
      left: -11px;
      transform: translateY(-50%);
      border-width: 8px 11px 8px 0;
      border-color: transparent var(--onpu-gold-rim, #d49514) transparent transparent;
    }

    .speech-bubble::after {
      left: -8px;
      transform: translateY(-50%);
      border-width: 6px 9px 6px 0;
      border-color: transparent var(--onpu-surface, #fffdf9) transparent transparent;
    }

    .bubble-meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }

    .name-tag {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding-block: 2px;
      padding-inline: 9px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-pink-soft, #fff4fa);
      border: 1px solid rgba(196, 29, 114, 0.35);
      color: var(--onpu-pink-strong, #9d174d);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.74rem;
      font-weight: 800;
      letter-spacing: 0.02em;
    }

    .badge-pill {
      display: inline-flex;
      align-items: center;
      padding-block: 2px;
      padding-inline: 9px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background-color: #fff4b8;
      background-image: var(--onpu-rainbow-pill, linear-gradient(90deg, #ffe44d 0%, #7cefd4 34%, #82b6ff 67%, #ff72b6 100%));
      color: var(--onpu-ink-on-rainbow, #3d2638);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.72rem;
      font-weight: 800;
    }

    :host([bare]) .bubble-meta {
      gap: 6px;
    }

    :host([bare]) .name-tag {
      padding: 0;
      border: 0;
      border-radius: 0;
      background: transparent;
      color: var(--onpu-pink-strong, #c41d72);
      font-size: 0.74rem;
      font-weight: 900;
      letter-spacing: 0.05em;
      text-transform: uppercase;
    }

    :host([bare]) .badge-pill {
      padding: 0;
      border: 0;
      border-radius: 0;
      background: none;
      color: var(--onpu-ink-muted, #6b5066);
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }

    :host([bare]) .badge-pill::before {
      content: '·';
      margin-inline-end: 6px;
      opacity: 0.65;
    }

    .dismiss-btn {
      position: relative;
      display: inline-grid;
      place-items: center;
      margin-inline-start: auto;
      min-width: 32px;
      min-height: 32px;
      padding: 0;
      border-radius: 50%;
      border: 1.5px solid rgba(212, 149, 20, 0.36);
      background: var(--onpu-pill-bg, #ffffff);
      color: var(--onpu-ink-muted, #6b5066);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 1.05rem;
      font-weight: 800;
      line-height: 1;
      cursor: pointer;
      touch-action: manipulation;
      flex-shrink: 0;
      transition:
        transform var(--onpu-duration-instant, 90ms) ease-out,
        background-color var(--onpu-duration-fast, 160ms) ease-out,
        border-color var(--onpu-duration-fast, 160ms) ease-out,
        color var(--onpu-duration-fast, 160ms) ease-out;
    }

    :host([floating]) .dismiss-btn {
      min-width: 28px;
      min-height: 28px;
      font-size: 0.98rem;
    }

    .dismiss-btn::after {
      content: '';
      position: absolute;
      inset: -6px;
    }

    @media (hover: hover) and (pointer: fine) {
      .dismiss-btn:hover {
        background: var(--onpu-lace-pink, #ffe8f3);
        border-color: var(--onpu-pink, #f54ea2);
        color: var(--onpu-pink-strong, #c41d72);
      }
    }

    .dismiss-btn:active {
      transform: scale(0.94);
    }

    .dismiss-btn:focus-visible {
      outline: 2px solid var(--onpu-focus, #fff4fa);
      box-shadow: 0 0 0 2px var(--onpu-focus-gap, #1c1228);
      outline-offset: 2px;
    }

    .message-text {
      margin: 0;
      max-width: 100%;
      min-width: 0;
      font-size: 0.94rem;
      line-height: 1.55;
      font-weight: 600;
      color: var(--onpu-ink, #3d2638);
      text-wrap: pretty;
      overflow-wrap: anywhere;
    }

    :host([compact]) .message-text {
      font-size: 0.86rem;
      line-height: 1.45;
    }

    :host([floating]) .message-text {
      font-size: 0.84rem;
      line-height: 1.45;
    }

    :host([bare]) .message-text {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 1.02rem;
      font-weight: 800;
      line-height: 1.38;
      letter-spacing: -0.01em;
    }

    @media (max-width: 440px) {
      .coach-shell {
        grid-template-columns: minmax(0, 1fr);
        justify-items: center;
      }

      :host([floating]) .coach-shell,
      :host([bare]) .coach-shell {
        grid-template-columns: auto minmax(0, 1fr);
        justify-items: stretch;
      }

      :host([bare]) .avatar-medallion {
        width: 54px;
        height: 54px;
      }

      :host([bare]) .message-text {
        font-size: 0.96rem;
      }

      .speech-bubble {
        width: 100%;
        max-width: 100%;
        min-width: 0;
        box-sizing: border-box;
      }

      .speech-bubble::before {
        top: -11px;
        left: 50%;
        transform: translateX(-50%);
        border-width: 0 8px 11px 8px;
        border-color: transparent transparent var(--onpu-gold-rim, #d49514) transparent;
      }

      .speech-bubble::after {
        top: -8px;
        left: 50%;
        transform: translateX(-50%);
        border-width: 0 6px 9px 6px;
        border-color: transparent transparent #fffdf9 transparent;
      }
    }

    @media (prefers-color-scheme: dark) {
      :host([bare]) .name-tag {
        color: #ff8bc8;
      }

      :host([bare]) .badge-pill {
        color: var(--onpu-ink-muted, #cbb9dc);
      }

      :host([bare]) .avatar-medallion {
        box-shadow:
          0 0 0 4px rgba(242, 183, 41, 0.2),
          0 8px 20px rgba(5, 2, 12, 0.45);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      :host([floating]) .coach-shell,
      .pipon-svg,
      .pipon-wings {
        animation: none;
      }
      .dismiss-btn {
        transition: none;
      }
    }
  `,
  ];

  private renderEyesAndMouth() {
    switch (this.mood) {
      case 'cheering':
        return svg`
          <!-- Joyful crescent eyes -->
          <path d="M35 55 Q40 49 45 55" fill="none" stroke="#3D2638" stroke-width="2.6" stroke-linecap="round" />
          <path d="M55 55 Q60 49 65 55" fill="none" stroke="#3D2638" stroke-width="2.6" stroke-linecap="round" />
          <!-- Open beaming smile -->
          <path d="M44 62 Q50 70 56 62 Z" fill="#F54EA2" stroke="#3D2638" stroke-width="1.6" stroke-linejoin="round" />
        `;
      case 'celebrating':
        return svg`
          <!-- Star-sparkle celebratory eyes -->
          <circle cx="40" cy="54" r="4.6" fill="#3D2638" />
          <circle cx="60" cy="54" r="4.6" fill="#3D2638" />
          <path d="M40 50.8 L40.9 53.1 L43.2 54 L40.9 54.9 L40 57.2 L39.1 54.9 L36.8 54 L39.1 53.1 Z" fill="#FFE44D" />
          <path d="M60 50.8 L60.9 53.1 L63.2 54 L60.9 54.9 L60 57.2 L59.1 54.9 L56.8 54 L59.1 53.1 Z" fill="#FFE44D" />
          <!-- Joyful open cheer mouth -->
          <path d="M43 62 Q50 71 57 62 Z" fill="#F54EA2" stroke="#3D2638" stroke-width="1.6" stroke-linejoin="round" />
        `;
      case 'listening':
        return svg`
          <!-- Attentive bright eyes -->
          <ellipse cx="41" cy="54" rx="4.2" ry="4.8" fill="#3D2638" />
          <ellipse cx="61" cy="54" rx="4.2" ry="4.8" fill="#3D2638" />
          <circle cx="42.5" cy="52.4" r="1.6" fill="#FFFFFF" />
          <circle cx="62.5" cy="52.4" r="1.6" fill="#FFFFFF" />
          <circle cx="39.5" cy="55.8" r="0.9" fill="#7CEFD4" />
          <circle cx="59.5" cy="55.8" r="0.9" fill="#7CEFD4" />
          <!-- Attentive 'o' hum mouth -->
          <ellipse cx="51" cy="64" rx="2.8" ry="3.2" fill="#F54EA2" stroke="#3D2638" stroke-width="1.5" />
          <!-- Soundwave listening arcs -->
          <path d="M77 44 Q83 50 77 56" fill="none" stroke="#16B8E5" stroke-width="2.2" stroke-linecap="round" />
          <path d="M83 40 Q91 50 83 60" fill="none" stroke="#F54EA2" stroke-width="1.8" stroke-linecap="round" opacity="0.85" />
        `;
      case 'encouraging':
        return svg`
          <!-- Warm supportive eyes -->
          <ellipse cx="40" cy="54" rx="4" ry="4.4" fill="#3D2638" />
          <ellipse cx="60" cy="54" rx="4" ry="4.4" fill="#3D2638" />
          <circle cx="41.4" cy="52.5" r="1.5" fill="#FFFFFF" />
          <circle cx="61.4" cy="52.5" r="1.5" fill="#FFFFFF" />
          <circle cx="38.8" cy="55.6" r="0.9" fill="#FFE44D" />
          <circle cx="58.8" cy="55.6" r="0.9" fill="#FFE44D" />
          <!-- Warm encouraging smile -->
          <path d="M44 63 Q50 68.5 56 63" fill="none" stroke="#3D2638" stroke-width="2.2" stroke-linecap="round" />
        `;
      default:
        return svg`
          <!-- Sparkling idle eyes -->
          <ellipse cx="40" cy="54" rx="4.2" ry="4.8" fill="#3D2638" />
          <ellipse cx="60" cy="54" rx="4.2" ry="4.8" fill="#3D2638" />
          <circle cx="41.6" cy="52.2" r="1.6" fill="#FFFFFF" />
          <circle cx="61.6" cy="52.2" r="1.6" fill="#FFFFFF" />
          <circle cx="38.8" cy="55.8" r="0.9" fill="#FF9ACE" />
          <circle cx="58.8" cy="55.8" r="0.9" fill="#FF9ACE" />
          <!-- Friendly smile -->
          <path d="M45 63 Q50 68 55 63" fill="none" stroke="#3D2638" stroke-width="2.2" stroke-linecap="round" />
        `;
    }
  }

  private renderPiponSvg() {
    return svg`
      <svg class="pipon-svg" viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <linearGradient id="pipon-wing-left" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#A8F7EC" />
            <stop offset="100%" stop-color="#16B8E5" />
          </linearGradient>
          <linearGradient id="pipon-wing-right" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#FFC4E4" />
            <stop offset="100%" stop-color="#F54EA2" />
          </linearGradient>
          <linearGradient id="pipon-flag" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#F54EA2" />
            <stop offset="55%" stop-color="#8E56F2" />
            <stop offset="100%" stop-color="#16B8E5" />
          </linearGradient>
          <linearGradient id="pipon-gold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#FFF2A6" />
            <stop offset="52%" stop-color="#F2B729" />
            <stop offset="100%" stop-color="#C88A0B" />
          </linearGradient>
          <radialGradient id="pipon-face" cx="38%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#FFFFFF" />
            <stop offset="72%" stop-color="#FFF6EC" />
            <stop offset="100%" stop-color="#FFE0EE" />
          </radialGradient>
        </defs>

        <!-- Translucent prism fairy wings -->
        <g class="pipon-wings">
          <path
            d="M32 58 C12 42, 8 24, 22 28 C30 30, 34 44, 34 55 Z"
            fill="url(#pipon-wing-left)"
            stroke="#0A7A9E"
            stroke-width="1.4"
            opacity="0.92"
          />
          <path
            d="M28 64 C14 66, 12 78, 24 76 C30 74, 33 68, 34 62 Z"
            fill="#7CEFD4"
            stroke="#0A7A9E"
            stroke-width="1.2"
            opacity="0.88"
          />
          <path
            d="M68 58 C88 42, 92 24, 78 28 C70 30, 66 44, 66 55 Z"
            fill="url(#pipon-wing-right)"
            stroke="#C41D72"
            stroke-width="1.4"
            opacity="0.92"
          />
          <path
            d="M72 64 C86 66, 88 78, 76 76 C70 74, 67 68, 66 62 Z"
            fill="#FF9ACE"
            stroke="#C41D72"
            stroke-width="1.2"
            opacity="0.88"
          />
        </g>

        <!-- Eighth-note stem & prism ribbon crest -->
        <path
          d="M54 31 L56 12 C66 12, 76 18, 75 28 C70 23, 64 21, 58 22 L57 32 Z"
          fill="url(#pipon-flag)"
          stroke="#FFFFFF"
          stroke-width="1.4"
          stroke-linejoin="round"
        />

        <!-- Celebratory golden mini-crown when celebrating -->
        ${
          this.mood === 'celebrating'
            ? svg`
              <path
                d="M37 31 L40 20 L46 26 L50 18 L54 26 L60 20 L63 31 Z"
                fill="url(#pipon-gold)"
                stroke="#966400"
                stroke-width="1.3"
                stroke-linejoin="round"
              />
            `
            : null
        }

        <!-- Head orb (musical notehead fairy body) -->
        <circle
          cx="50"
          cy="56"
          r="24"
          fill="url(#pipon-face)"
          stroke="url(#pipon-gold)"
          stroke-width="2.8"
        />

        <!-- Rosy cheeks -->
        <ellipse cx="33" cy="60" rx="4.2" ry="2.6" fill="#FF8EC7" opacity="0.6" />
        <ellipse cx="67" cy="60" rx="4.2" ry="2.6" fill="#FF8EC7" opacity="0.6" />

        <!-- Star ribbon bow at crest base -->
        <path
          d="M52 25 L54 29 L58 31 L54 33 L52 37 L50 33 L46 31 L50 29 Z"
          fill="url(#pipon-gold)"
          stroke="#966400"
          stroke-width="1"
          stroke-linejoin="round"
        />

        <!-- Expressive eyes & smile -->
        ${this.renderEyesAndMouth()}

        <!-- Miniature golden brass trumpet charm -->
        <g transform="translate(65, 70) rotate(-18)">
          <rect x="0" y="3.5" width="14" height="3.2" rx="1.5" fill="url(#pipon-gold)" stroke="#966400" stroke-width="0.9" />
          <path d="M13 3.2 L21 0 L21 10.2 L13 7 Z" fill="url(#pipon-gold)" stroke="#966400" stroke-width="0.9" stroke-linejoin="round" />
          <rect x="4" y="0.8" width="1.6" height="3" rx="0.6" fill="#FFF3B0" stroke="#966400" stroke-width="0.6" />
          <rect x="7" y="0.8" width="1.6" height="3" rx="0.6" fill="#FFF3B0" stroke="#966400" stroke-width="0.6" />
          <rect x="10" y="0.8" width="1.6" height="3" rx="0.6" fill="#FFF3B0" stroke="#966400" stroke-width="0.6" />
        </g>

        <!-- Extra sparkle glints for cheering & celebrating -->
        ${
          this.mood === 'cheering' || this.mood === 'celebrating'
            ? svg`
              <path d="M18 16 L19.6 19.4 L23 21 L19.6 22.6 L18 26 L16.4 22.6 L13 21 L16.4 19.4 Z" fill="#F2B729" />
              <path d="M84 18 L85.2 20.6 L87.8 21.8 L85.2 23 L84 25.6 L82.8 23 L80.2 21.8 L82.8 20.6 Z" fill="#F54EA2" />
            `
            : null
        }
      </svg>
    `;
  }

  private handleDismiss(): void {
    this.dispatchEvent(
      new CustomEvent<OnpuCoachDismissDetail>('onpu-coach-dismiss', {
        detail: { tipId: this.tipId },
        bubbles: true,
        composed: true,
      }),
    );
  }

  override render() {
    const isJa = this.locale === 'ja';
    const coachName = isJa ? 'ピポン' : 'Pipon';
    const hasMessage =
      typeof this.message === 'string' ? this.message.trim().length > 0 : Boolean(this.message);

    return html`
      <div
        class="coach-shell"
        role="region"
        aria-label=${isJa ? 'プリズムフェアリー・ピポンのコーチメッセージ' : 'Pipon the Prism Fairy Coach'}
      >
        <div class="avatar-medallion">
          ${this.renderPiponSvg()}
        </div>

        <div class="speech-bubble">
          <div class="bubble-meta">
            <span class="name-tag">${coachName}</span>
            ${this.badgeText ? html`<span class="badge-pill">${this.badgeText}</span>` : null}
            ${
              this.dismissable
                ? html`
                  <en-button
                    variant="ghost"
                    icon-only
                    class="onpu-icon-compact dismiss-btn"
                    aria-label=${isJa ? 'ヒントをとじる' : 'Dismiss tip'}
                    @click=${this.handleDismiss}
                  >
                    <span slot="prefix" aria-hidden="true">${renderOnpuIcon('close', 16)}</span>
                  </en-button>
                `
                : null
            }
          </div>

          <p class="message-text">
            ${
              hasMessage
                ? html`
                  <onpu-ruby-text
                    .text=${this.message}
                    locale=${this.locale}
                    ?furigana=${this.furigana}
                  ></onpu-ruby-text>
                `
                : html`<slot></slot>`
            }
          </p>
        </div>
      </div>
    `;
  }
}

export function defineOnpuMascotCoach(): void {
  defineOnpuRubyText();
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-mascot-coach')) {
    customElements.define('onpu-mascot-coach', OnpuMascotCoach);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'onpu-mascot-coach': OnpuMascotCoach;
  }
}
