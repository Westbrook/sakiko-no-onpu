import {
  getInstrumentProfile,
  getStageModalityProfile,
  type InstrumentId,
  type Locale,
  type PracticeModality,
  type ThroughLineSong,
  type ThroughLineStage,
} from '@sakiko/pedagogy';
import { css, html, LitElement, nothing, svg } from 'lit';
import type { ScopeFilter, SongStarsSummary, StarCount } from '../store.ts';
import { defineOnpuPrismEmblem } from './onpu-prism-emblem.ts';
import { defineOnpuRubyText } from './onpu-ruby-text.ts';

export interface OnpuMapSelectSongDetail {
  readonly songId: string;
}

export interface OnpuMapLaunchStageDetail {
  readonly songId: string;
  readonly stage: ThroughLineStage;
  readonly recommendedModality: PracticeModality;
}

const EMPTY_SONG_STARS: SongStarsSummary = {
  earned: 0,
  max: 30,
  byStage: {
    1: { rhythm: 0, trumpet: 0, best: 0 },
    2: { rhythm: 0, trumpet: 0, best: 0 },
    3: { rhythm: 0, trumpet: 0, best: 0 },
    4: { rhythm: 0, trumpet: 0, best: 0 },
    5: { rhythm: 0, trumpet: 0, best: 0 },
  },
};

/**
 * `<onpu-quest-map>`
 *
 * Duolingo winding stepping-stone path × Angry Birds 3-star Episode World selector.
 * Renders Episode World Cards across all through-line songs, plus a winding S-curve
 * pastel-rainbow ribbon connecting Stage 1 → Stage 5 (Crown Boss Finale) with 3-star
 * arcs, Clap & Trumpet clear pips, and a bouncy "PLAY! / ちょうせん！" sticker tag.
 *
 * 100% SSR + DSD safe with zero browser globals.
 */
export class OnpuQuestMap extends LitElement {
  static override properties = {
    songs: { attribute: false },
    selectedSongId: { type: String, attribute: 'selected-song-id', reflect: true },
    selectedStage: { type: Number, attribute: 'selected-stage', reflect: true },
    locale: { type: String, reflect: true },
    instrument: { type: String, reflect: true },
    furigana: { type: Boolean, reflect: true },
    songStarsMap: { attribute: false },
    unlockedStages: { attribute: false },
    unlockedWorlds: { attribute: false },
    activeRoute: { type: String, attribute: 'active-route', reflect: true },
  };

  declare songs: readonly ThroughLineSong[];
  declare selectedSongId: string;
  declare selectedStage: ThroughLineStage;
  declare locale: Locale;
  declare instrument: InstrumentId;
  declare furigana: boolean;
  declare songStarsMap: Readonly<Record<string, SongStarsSummary>>;
  declare unlockedStages: Readonly<Record<string, ThroughLineStage>>;
  declare unlockedWorlds: Readonly<Record<string, boolean>>;
  declare activeRoute: ScopeFilter;

  constructor() {
    super();
    this.songs = [];
    this.selectedSongId = '';
    this.selectedStage = 1;
    this.locale = 'ja';
    this.instrument = 'trumpet';
    this.furigana = true;
    this.songStarsMap = {};
    this.unlockedStages = {};
    this.unlockedWorlds = {};
    this.activeRoute = 'through-line';
  }

  static override styles = css`
    :host {
      display: block;
      color: var(--onpu-ink, #3d2638);
      font-family: var(--onpu-font-sans, 'Zen Maru Gothic', system-ui, sans-serif);
    }

    .quest-root {
      display: flex;
      flex-direction: column;
      gap: 9px;
    }

    /* Episode World Cards */
    .worlds-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }

    .world-card {
      position: relative;
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      align-items: center;
      gap: 8px;
      width: 100%;
      min-width: 0;
      min-height: 58px;
      padding-block: 8px 7px;
      padding-inline: 9px;
      border-radius: 16px;
      border: 2px solid var(--onpu-border, #f2d8e6);
      background: var(
        --onpu-card-gradient,
        linear-gradient(180deg, #ffffff 0%, #fffbf4 100%)
      );
      box-shadow:
        0 3px 0 rgba(212, 149, 20, 0.22),
        var(--onpu-shadow-sm, 0 2px 4px rgba(61, 38, 56, 0.06));
      color: var(--onpu-ink, #3d2638);
      cursor: pointer;
      touch-action: manipulation;
      user-select: none;
      -webkit-user-select: none;
      text-align: start;
      font-family: inherit;
      overflow: hidden;
      transition:
        transform var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)),
        box-shadow var(--onpu-duration-fast, 160ms) ease-out,
        border-color var(--onpu-duration-fast, 160ms) ease-out;
    }

    .world-card onpu-prism-emblem {
      transform: scale(0.72);
      margin: -10px;
      flex-shrink: 0;
    }

    .world-card::before {
      content: '';
      position: absolute;
      inset-block-start: 0;
      inset-inline: 0;
      height: 5px;
      background: var(--world-stripe, var(--onpu-rainbow-pill));
    }

    .world-card[aria-pressed='true'] {
      border-color: var(--onpu-gold-rim, #d49514);
      background: var(
        --onpu-card-gradient,
        linear-gradient(180deg, #ffffff 0%, #fff7ec 100%)
      );
      box-shadow:
        inset 0 0 0 2px rgba(255, 255, 255, 0.2),
        inset 0 0 0 3.5px rgba(242, 183, 41, 0.42),
        0 3px 0 #d49514,
        var(--onpu-shadow-md, 0 3px 6px rgba(61, 38, 56, 0.07), 0 10px 24px rgba(196, 29, 114, 0.1));
    }

    .world-card[aria-pressed='true']::before {
      background: var(
        --onpu-rainbow-pill,
        linear-gradient(90deg, #ffe44d 0%, #7cefd4 34%, #82b6ff 67%, #ff72b6 100%)
      );
    }

    @media (hover: hover) and (pointer: fine) {
      .world-card:not(:disabled):hover {
        transform: translateY(-2px);
        border-color: var(--onpu-pink, #f54ea2);
      }
    }

    .world-card:not(:disabled):active {
      transform: translateY(2px) scale(0.97);
      box-shadow:
        0 1px 0 rgba(212, 149, 20, 0.35),
        var(--onpu-shadow-sm, 0 2px 4px rgba(61, 38, 56, 0.06));
    }

    .world-card[data-locked='true'],
    .world-card:disabled {
      cursor: not-allowed;
      border-color: var(--onpu-border, #dfd4ea);
      background: var(--onpu-surface-soft, linear-gradient(180deg, #f7f3fb 0%, #eee7f6 100%));
      box-shadow: 0 2px 0 rgba(130, 108, 155, 0.16);
      opacity: 0.88;
    }

    .world-card[data-locked='true']::before,
    .world-card:disabled::before {
      background: linear-gradient(90deg, #a796bc 0%, #8b78a3 100%);
    }

    .world-card[data-locked='true'] onpu-prism-emblem {
      filter: grayscale(0.75) opacity(0.65);
    }

    .world-lock-pill {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 2px 7px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-orchid-soft, #e6dcf0);
      color: var(--onpu-ink, #5d4772);
      font-size: 0.7rem;
      font-weight: 800;
      white-space: nowrap;
    }

    .world-unlock-hint {
      font-size: 0.69rem;
      font-weight: 700;
      color: var(--onpu-ink-muted, #6a537f);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .world-card:focus-visible {
      outline: 2px solid var(--onpu-focus, #fff4fa);
      box-shadow: 0 0 0 2px var(--onpu-focus-gap, #1c1228);
      outline-offset: 3px;
    }

    .world-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }

    .world-top-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
    }

    .world-kicker {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.7rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      color: var(--onpu-orchid-strong, #6930c3);
    }

    .world-star-pill {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding-block: 2px;
      padding-inline: 7px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-brick-buttercream, #fff8e6);
      border: 1.5px solid rgba(212, 149, 20, 0.45);
      color: var(--onpu-gold-strong, #966400);
      font-size: 0.7rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .world-title {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.84rem;
      font-weight: 800;
      line-height: 1.25;
      color: var(--onpu-ink, #3d2638);
      overflow-wrap: anywhere;
    }

    .world-meta {
      font-size: 0.7rem;
      font-weight: 600;
      color: var(--onpu-ink-muted, #6b5066);
      font-variant-numeric: tabular-nums;
    }

    /* Winding S-curve Quest Map Stage Canvas */
    .map-board {
      position: relative;
      border-radius: 22px;
      border: 2.5px solid var(--onpu-gold-rim, #d49514);
      background:
        radial-gradient(circle at 12% 14%, rgba(255, 228, 77, 0.22) 0%, transparent 36%),
        radial-gradient(circle at 88% 18%, rgba(124, 239, 212, 0.22) 0%, transparent 38%),
        radial-gradient(circle at 50% 96%, rgba(255, 114, 182, 0.16) 0%, transparent 45%),
        linear-gradient(180deg, #fffdf9 0%, #f8f2ff 100%);
      box-shadow:
        inset 0 0 0 3px #ffffff,
        inset 0 0 0 4.5px rgba(212, 149, 20, 0.35),
        var(--onpu-shadow-md, 0 3px 6px rgba(61, 38, 56, 0.07), 0 10px 24px rgba(196, 29, 114, 0.1));
      overflow: clip;
    }

    @media (prefers-color-scheme: dark) {
      .map-board {
        background:
          radial-gradient(circle at 12% 14%, rgba(255, 228, 77, 0.08) 0%, transparent 36%),
          radial-gradient(circle at 88% 18%, rgba(124, 239, 212, 0.09) 0%, transparent 38%),
          radial-gradient(circle at 50% 96%, rgba(255, 114, 182, 0.1) 0%, transparent 45%),
          linear-gradient(180deg, #211635 0%, #191028 100%);
        box-shadow:
          inset 0 0 0 2px rgba(255, 255, 255, 0.12),
          inset 0 0 0 3.5px rgba(212, 149, 20, 0.3),
          var(--onpu-shadow-md);
      }
    }

    .map-banner {
      position: sticky;
      top: var(--onpu-sticky-top, 0px);
      z-index: 6;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding-block: 9px;
      padding-inline: 16px;
      border-top-left-radius: 19px;
      border-top-right-radius: 19px;
      background: var(
        --onpu-cosmos-bg,
        linear-gradient(160deg, #1d1246 0%, #2e1968 54%, #47207a 100%)
      );
      color: #ffffff;
      border-bottom: 2.5px solid var(--onpu-gold-rim, #d49514);
    }

    .banner-title-wrap {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }

    .banner-world-tag {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.72rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      color: #ffe44d;
    }

    .banner-song-name {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 1.06rem;
      font-weight: 800;
      color: #ffffff;
      text-wrap: balance;
    }

    .banner-stats {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .banner-star-chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding-block: 4px;
      padding-inline: 11px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: rgba(255, 255, 255, 0.16);
      border: 1.5px solid rgba(255, 228, 77, 0.65);
      color: #fff6c2;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.84rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }

    .banner-route-chip {
      display: inline-flex;
      align-items: center;
      padding-block: 4px;
      padding-inline: 10px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background-color: #fff4b8;
      background-image: var(
        --onpu-rainbow-pill,
        linear-gradient(90deg, #ffe44d 0%, #7cefd4 34%, #82b6ff 67%, #ff72b6 100%)
      );
      color: var(--onpu-ink-on-rainbow, #3d2638);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.74rem;
      font-weight: 800;
    }

    /* Winding S-curve path arena */
    .path-arena {
      position: relative;
      padding-block: 24px 18px;
      padding-inline: 16px;
    }

    .ribbon-svg-desktop {
      position: absolute;
      inset-block-start: 34px;
      inset-inline: 28px;
      width: calc(100% - 56px);
      height: 128px;
      pointer-events: none;
      z-index: 0;
    }

    .nodes-track {
      position: relative;
      z-index: 1;
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 8px;
      align-items: start;
    }

    .stage-station {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      text-align: center;
    }

    /* Serpentine vertical wave offsets on desktop */
    .stage-station[data-stage='1'] {
      margin-block-start: 32px;
    }
    .stage-station[data-stage='2'] {
      margin-block-start: 4px;
    }
    .stage-station[data-stage='3'] {
      margin-block-start: 36px;
    }
    .stage-station[data-stage='4'] {
      margin-block-start: 8px;
    }
    .stage-station[data-stage='5'] {
      margin-block-start: 20px;
    }

    /* Angry Birds 3-star arc */
    .star-arc {
      display: flex;
      align-items: flex-end;
      justify-content: center;
      gap: 2px;
      height: 24px;
    }

    .arc-star {
      width: 19px;
      height: 19px;
    }

    .arc-star[data-pos='mid'] {
      width: 23px;
      height: 23px;
      transform: translateY(-4px);
    }

    .arc-star[data-pos='left'] {
      transform: rotate(-12deg);
    }

    .arc-star[data-pos='right'] {
      transform: rotate(12deg);
    }

    /* Bouncy PLAY! / ちょうせん！ sticker tag */
    .play-sticker {
      position: absolute;
      top: -24px;
      z-index: 3;
      padding-block: 2px;
      padding-inline: 9px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background-color: #c41d72;
      background-image: linear-gradient(135deg, #e02b86 0%, #b81868 100%);
      color: #ffffff;
      border: 2px solid #ffffff;
      box-shadow:
        0 3px 0 rgba(196, 29, 114, 0.45),
        0 6px 14px rgba(196, 29, 114, 0.25);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.7rem;
      font-weight: 800;
      letter-spacing: 0.03em;
      white-space: nowrap;
      pointer-events: none;
      animation: sticker-bob 1.5s var(--onpu-ease-in-out, cubic-bezier(0.77, 0, 0.175, 1)) infinite;
    }

    @keyframes sticker-bob {
      0%,
      100% {
        transform: translateY(0);
      }
      50% {
        transform: translateY(-4px);
      }
    }

    /* Chunky 3D circular jewel node button */
    .node-btn {
      position: relative;
      display: grid;
      place-items: center;
      width: 68px;
      height: 68px;
      border-radius: 50%;
      border: 3px solid #ffffff;
      cursor: pointer;
      touch-action: manipulation;
      user-select: none;
      -webkit-user-select: none;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      color: #ffffff;
      padding: 0;
      transition:
        transform var(--onpu-duration-instant, 90ms) var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)),
        box-shadow var(--onpu-duration-instant, 90ms) ease-out;
    }

    .node-btn[data-boss='true'] {
      width: 76px;
      height: 76px;
    }

    /* Spherical jewel dome sheen + top-left catchlight (distinct from pill buttons) */
    .node-btn::before {
      content: '';
      position: absolute;
      inset: 3px;
      border-radius: 50%;
      background:
        radial-gradient(
          circle 7px at 31% 25%,
          rgba(255, 255, 255, 0.82) 0%,
          rgba(255, 255, 255, 0.25) 55%,
          rgba(255, 255, 255, 0) 100%
        ),
        radial-gradient(
          ellipse 78% 46% at 50% 10%,
          rgba(255, 255, 255, 0.44) 0%,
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

    .node-btn[data-state='locked']::before,
    .node-btn:disabled::before {
      opacity: 0.38;
    }

    .node-btn[data-state='active'] {
      background-color: #c41d72;
      background-image: linear-gradient(180deg, #e5358e 0%, #c41d72 48%, #7b3aed 100%);
      box-shadow:
        0 0 0 3px var(--onpu-gold-rim, #d49514),
        0 7px 0 #8d1457,
        0 12px 24px rgba(196, 29, 114, 0.34);
    }

    .node-btn[data-state='cleared'] {
      background-color: #0e7d52;
      background-image: linear-gradient(180deg, #1ec484 0%, #0e8a5b 44%, #0a6844 100%);
      box-shadow:
        0 0 0 2.5px var(--onpu-gold-rim, #d49514),
        0 6px 0 #085034,
        0 10px 18px rgba(14, 125, 82, 0.24);
    }

    .node-btn[data-state='unlocked'] {
      background-color: #0a7a9e;
      background-image: linear-gradient(180deg, #16b8e5 0%, #0b82a8 44%, #07617f 100%);
      box-shadow:
        0 0 0 2.5px rgba(212, 149, 20, 0.65),
        0 6px 0 #064d66,
        0 10px 18px rgba(10, 122, 158, 0.24);
    }

    .node-btn[data-state='locked'],
    .node-btn:disabled {
      background-color: #dfd2ea;
      background-image: linear-gradient(180deg, #ebe2f3 0%, #d4c4e2 100%);
      color: #3d2638;
      cursor: not-allowed;
      opacity: 0.88;
      box-shadow:
        0 0 0 2px #e8d8f0,
        0 6px 0 #a18db1,
        0 6px 12px rgba(61, 38, 56, 0.12);
    }

    .node-btn[data-boss='true'][data-state='cleared'] {
      background-color: #f2b729;
      background-image: linear-gradient(180deg, #ffe77a 0%, #f2b729 56%, #dda010 100%);
      color: #3d2638;
      box-shadow:
        0 0 0 3px #f54ea2,
        0 7px 0 #9c6b08,
        0 12px 24px rgba(212, 149, 20, 0.36);
    }

    @media (hover: hover) and (pointer: fine) {
      .node-btn:not(:disabled):hover {
        transform: translateY(-2px) scale(1.03);
      }
    }

    .node-btn:not(:disabled):active {
      transform: translateY(3px) scale(0.97);
    }

    .node-btn:focus-visible {
      outline: 2px solid var(--onpu-focus, #fff4fa);
      box-shadow: 0 0 0 2px var(--onpu-focus-gap, #1c1228);
      outline-offset: 5px;
    }

    .boss-crown {
      position: absolute;
      top: -17px;
      left: 50%;
      transform: translateX(-50%);
      width: 34px;
      height: 22px;
      pointer-events: none;
    }

    .node-num {
      position: relative;
      font-size: 1.55rem;
      font-weight: 900;
      line-height: 1;
      font-variant-numeric: tabular-nums;
      text-shadow: 0 2px 4px rgba(61, 38, 56, 0.25);
    }

    .node-btn[data-state='locked'] .node-num,
    .node-btn[data-boss='true'][data-state='cleared'] .node-num {
      text-shadow: 0 1px 0 rgba(255, 255, 255, 0.6);
    }

    .node-sub {
      position: relative;
      font-size: 0.65rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      opacity: 0.92;
    }

    .node-inner {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1px;
    }

    .stage-name {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.84rem;
      font-weight: 800;
      line-height: 1.25;
      color: var(--onpu-ink, #3d2638);
      max-width: 132px;
      text-wrap: balance;
    }

    /* Mini Clap & Trumpet clear pips below each stage */
    .pillar-pips {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 4px;
    }

    .pillar-pip {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding-block: 2px;
      padding-inline: 7px;
      border-radius: var(--onpu-radius-pill, 9999px);
      font-size: 0.7rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      background: var(--onpu-surface, #ffffff);
      border: 1.5px solid var(--onpu-border, #f2d8e6);
      color: var(--onpu-ink-muted, #6b5066);
    }

    .pillar-pip[data-cleared='true'][data-pillar='rhythm'] {
      background: var(--onpu-sky-soft, rgba(22, 184, 229, 0.15));
      border-color: rgba(10, 122, 158, 0.4);
      color: var(--onpu-cyan-strong, #0a7a9e);
    }

    .pillar-pip[data-cleared='true'][data-pillar='trumpet'] {
      background: var(--onpu-pink-soft, rgba(245, 78, 162, 0.14));
      border-color: rgba(196, 29, 114, 0.4);
      color: var(--onpu-pink-strong, #c41d72);
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }

    @media (max-width: 680px) {
      .quest-root {
        gap: 7px;
      }

      /* Compact horizontal 3-column World strip on mobile */
      .worlds-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 6px;
      }

      .world-card {
        grid-template-columns: minmax(0, 1fr);
        min-height: 50px;
        padding-block: 7px 6px;
        padding-inline: 7px;
        border-radius: 13px;
        gap: 2px;
        box-shadow: 0 2px 0 rgba(212, 149, 20, 0.2);
      }

      .world-card onpu-prism-emblem,
      .world-meta,
      .world-unlock-hint,
      .world-lock-text {
        display: none;
      }

      .world-top-row {
        flex-wrap: nowrap;
        gap: 3px;
      }

      .world-kicker {
        font-size: 0.62rem;
        white-space: nowrap;
      }

      .world-star-pill,
      .world-lock-pill {
        padding-block: 1px;
        padding-inline: 5px;
        font-size: 0.6rem;
      }

      .world-title {
        font-size: 0.72rem;
        line-height: 1.2;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .map-banner {
        padding-block: 7px;
        padding-inline: 12px;
        gap: 6px;
      }

      .banner-world-tag {
        font-size: 0.66rem;
      }

      .banner-song-name {
        font-size: 0.92rem;
      }

      .banner-star-chip {
        padding-block: 2px;
        padding-inline: 8px;
        font-size: 0.76rem;
      }

      .ribbon-svg-desktop {
        display: none;
      }

      .path-arena {
        padding-block: 18px 14px;
        padding-inline: 10px;
      }

      .nodes-track {
        grid-template-columns: minmax(0, 1fr);
        gap: 18px;
        max-width: 280px;
        margin-inline: auto;
      }

      .node-btn {
        width: 60px;
        height: 60px;
      }

      .node-btn[data-boss='true'] {
        width: 66px;
        height: 66px;
      }

      .stage-station[data-stage='1'],
      .stage-station[data-stage='2'],
      .stage-station[data-stage='3'],
      .stage-station[data-stage='4'],
      .stage-station[data-stage='5'] {
        margin-block-start: 0;
      }

      .stage-station:not([data-stage='1']):has(.play-sticker) {
        margin-block-start: 16px;
      }

      /* Condensed serpentine weave on mobile */
      .stage-station[data-stage='2'] {
        transform: translateX(30px);
      }
      .stage-station[data-stage='3'] {
        transform: translateX(-30px);
      }
      .stage-station[data-stage='4'] {
        transform: translateX(30px);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .play-sticker {
        animation: none;
      }
      .world-card,
      .node-btn {
        transition: none;
      }
    }
  `;

  private getSongStars(songId: string): SongStarsSummary {
    return this.songStarsMap?.[songId] ?? EMPTY_SONG_STARS;
  }

  private getUnlockedStage(songId: string): ThroughLineStage {
    return this.unlockedStages?.[songId] ?? 1;
  }

  private isWorldUnlocked(songId: string): boolean {
    if (!this.unlockedWorlds || !(songId in this.unlockedWorlds)) {
      return true;
    }
    return this.unlockedWorlds[songId] !== false;
  }

  private selectSong(songId: string): void {
    if (!this.isWorldUnlocked(songId)) {
      return;
    }
    this.dispatchEvent(
      new CustomEvent<OnpuMapSelectSongDetail>('onpu-map-select-song', {
        detail: { songId },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private handleStageClick(
    songId: string,
    stage: ThroughLineStage,
    rhythmStars: StarCount,
    trumpetStars: StarCount,
  ): void {
    if (stage > this.getUnlockedStage(songId)) {
      return;
    }
    this.launchStage(songId, stage, rhythmStars, trumpetStars);
  }

  private launchStage(
    songId: string,
    stage: ThroughLineStage,
    rhythmStars: StarCount,
    trumpetStars: StarCount,
  ): void {
    if (!this.isWorldUnlocked(songId) || stage > this.getUnlockedStage(songId)) {
      return;
    }

    let recommendedModality: PracticeModality = 'clap-read';
    if (this.activeRoute === 'rhythm-only') {
      recommendedModality = 'clap-read';
    } else if (rhythmStars === 0) {
      recommendedModality = 'clap-read';
    } else if (trumpetStars === 0 || stage >= 2) {
      recommendedModality = 'trumpet-mic';
    }

    this.dispatchEvent(
      new CustomEvent<OnpuMapLaunchStageDetail>('onpu-map-launch-stage', {
        detail: { songId, stage, recommendedModality },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private renderLockSvg(size = 12) {
    return svg`
      <svg width=${size} height=${size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <rect x="4" y="9" width="12" height="8" rx="2.5" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.8" />
        <path d="M6.8 9V6.8a3.2 3.2 0 0 1 6.4 0V9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      </svg>
    `;
  }

  private renderStarIcon(filled: boolean, pos: 'left' | 'mid' | 'right') {
    return svg`
      <svg class="arc-star" data-pos=${pos} viewBox="0 0 28 28" aria-hidden="true">
        <path
          d="M14 2.6 L17.4 9.5 L25 10.6 L19.5 16 L20.8 23.6 L14 20 L7.2 23.6 L8.5 16 L3 10.6 L10.6 9.5 Z"
          fill=${filled ? '#F2B729' : '#ECE3F4'}
          stroke=${filled ? '#B87B00' : '#C8B9D6'}
          stroke-width="1.6"
          stroke-linejoin="round"
        />
        ${
          filled
            ? svg`<path d="M14 4.8 L16.2 9.8 L14 11.4 L11.8 9.8 Z" fill="#FFF4B8" opacity="0.85" />`
            : null
        }
      </svg>
    `;
  }

  private renderSmallStarSvg() {
    return svg`
      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 2.2 L15 8.4 L21.8 9.4 L16.9 14.2 L18.1 21 L12 17.8 L5.9 21 L7.1 14.2 L2.2 9.4 L9 8.4 Z"
          fill="#F2B729"
          stroke="#B87B00"
          stroke-width="1.5"
          stroke-linejoin="round"
        />
      </svg>
    `;
  }

  private renderClapIcon() {
    return svg`
      <svg width="11" height="11" viewBox="0 0 16 16" aria-hidden="true">
        <ellipse cx="5.5" cy="11.5" rx="3" ry="2.2" transform="rotate(-18 5.5 11.5)" fill="currentColor" />
        <rect x="7.6" y="2.2" width="1.8" height="9" rx="0.9" fill="currentColor" />
        <path d="M8.8 2.2 C12.8 3, 13.4 6.2 10.6 8 C11.2 5.8 10 4.6 8.8 4.4 Z" fill="currentColor" />
      </svg>
    `;
  }

  private renderInstrumentIcon() {
    if (this.instrument === 'trombone') {
      return svg`
        <svg width="13" height="12" viewBox="0 0 20 14" aria-hidden="true">
          <path d="M2 5.2 L12 5.2 L17.5 2.4 L17.5 10.6 L12 7.8 L2 7.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
          <path d="M5 7.8 L15.5 7.8 C17 7.8, 17 11.4, 15.5 11.4 L5 11.4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
        </svg>
      `;
    }
    if (this.instrument === 'harp') {
      return svg`
        <svg width="12" height="12" viewBox="0 0 18 18" aria-hidden="true">
          <path d="M4 15 L4 3 C7.5 3, 10.5 5.5, 14 4 L11 15 Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
          <line x1="7" y1="5" x2="6.6" y2="14" stroke="currentColor" stroke-width="1.1" />
          <line x1="9.6" y1="5.2" x2="8.8" y2="14" stroke="currentColor" stroke-width="1.1" />
        </svg>
      `;
    }
    if (this.instrument === 'voice') {
      return svg`
        <svg width="12" height="12" viewBox="0 0 18 18" aria-hidden="true">
          <rect x="6.5" y="2.2" width="5" height="8" rx="2.5" fill="currentColor" />
          <path d="M4.2 8.8 C4.2 11.8, 13.8 11.8, 13.8 8.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
          <line x1="9" y1="11.5" x2="9" y2="15.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
          <line x1="6.4" y1="15.2" x2="11.6" y2="15.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
        </svg>
      `;
    }
    return svg`
      <svg width="12" height="11" viewBox="0 0 18 14" aria-hidden="true">
        <rect x="1" y="5.5" width="10" height="2.8" rx="1.2" fill="currentColor" />
        <path d="M10.5 5.2 L16.8 2.4 L16.8 11.4 L10.5 8.6 Z" fill="currentColor" />
        <rect x="3.5" y="3.2" width="1.4" height="2.5" rx="0.5" fill="currentColor" />
        <rect x="5.8" y="3.2" width="1.4" height="2.5" rx="0.5" fill="currentColor" />
        <rect x="8.1" y="3.2" width="1.4" height="2.5" rx="0.5" fill="currentColor" />
      </svg>
    `;
  }

  override render() {
    const isJa = this.locale === 'ja';
    const activeSong =
      this.songs.find((song) => song.id === this.selectedSongId) ?? this.songs[0] ?? null;

    if (!activeSong) {
      return html`
        <div class="map-board" role="region" aria-label=${isJa ? 'クエストマップ' : 'Quest Map'}>
          <div class="path-arena">
            ${isJa ? '曲パックを読み込み中...' : 'Loading quest worlds...'}
          </div>
        </div>
      `;
    }

    const activeStars = this.getSongStars(activeSong.id);
    const unlockedStage = this.getUnlockedStage(activeSong.id);
    const frontierStage =
      activeSong.stages.find((s) => {
        const b = activeStars.byStage[s.stage] ?? { rhythm: 0, trumpet: 0, best: 0 };
        return s.stage <= unlockedStage && b.best === 0;
      })?.stage ?? this.selectedStage;
    const worldTier =
      activeSong.trackNumber <= 1
        ? isJa
          ? '入門'
          : 'Beginner'
        : activeSong.trackNumber === 2
          ? isJa
            ? '中級'
            : 'Intermediate'
          : isJa
            ? '応用'
            : 'Advanced';
    const routeBadge =
      this.activeRoute === 'rhythm-only'
        ? isJa
          ? '手拍子モード'
          : 'Rhythm Only'
        : this.activeRoute === 'all'
          ? isJa
            ? '全スキル'
            : 'All Skills'
          : '';

    return html`
      <section
        class="quest-root"
        aria-label=${isJa ? 'エピソードとステージのクエストマップ' : 'Episode & Stage Quest Map'}
      >
        <div class="worlds-grid" role="group" aria-label=${isJa ? 'エピソード選択' : 'Episode World Selector'}>
          ${this.songs.map((song, songIdx) => {
            const summary = this.getSongStars(song.id);
            const isSelected = song.id === activeSong.id;
            const worldUnlocked = this.isWorldUnlocked(song.id);
            const prevWorldNumber =
              songIdx > 0 ? (this.songs[songIdx - 1]?.trackNumber ?? songIdx) : 1;
            const worldStage = this.getUnlockedStage(song.id);
            const rhythmClearedCount = ([1, 2, 3, 4, 5] as const).filter(
              (s) => summary.byStage[s].rhythm > 0,
            ).length;
            const trumpetClearedCount = ([1, 2, 3, 4, 5] as const).filter(
              (s) => summary.byStage[s].trumpet > 0,
            ).length;

            return html`
              <button
                type="button"
                class="world-card"
                data-world=${song.trackNumber}
                data-locked=${worldUnlocked ? 'false' : 'true'}
                ?disabled=${!worldUnlocked}
                aria-pressed=${isSelected && worldUnlocked ? 'true' : 'false'}
                style="--world-stripe: ${song.motifColor || '#F54EA2'};"
                @click=${() => this.selectSong(song.id)}
              >
                <onpu-prism-emblem
                  aria-hidden="true"
                  size="sm"
                  stage=${worldStage}
                  rhythm-seeds=${rhythmClearedCount}
                  trumpet-seeds=${trumpetClearedCount}
                  stars-earned=${summary.earned}
                  accent-color=${song.motifColor || '#F54EA2'}
                  locale=${this.locale}
                  instrument=${this.instrument}
                ></onpu-prism-emblem>

                <span class="world-info">
                  <span class="world-top-row">
                    <span class="world-kicker">
                      ${isJa ? `ワールド ${song.trackNumber}` : `WORLD ${song.trackNumber}`}
                    </span>
                    ${
                      worldUnlocked
                        ? html`
                          <span class="world-star-pill" aria-hidden="true">
                            ${this.renderSmallStarSvg()}
                            <span>${summary.earned}/${summary.max}</span>
                          </span>
                        `
                        : html`
                          <span class="world-lock-pill" aria-hidden="true">
                            ${this.renderLockSvg(12)}
                            <span class="world-lock-text">${isJa ? 'ロック中' : 'Locked'}</span>
                          </span>
                        `
                    }
                  </span>
                  <span class="world-title">
                    <onpu-ruby-text
                      .text=${song.title}
                      locale=${this.locale}
                      ?furigana=${this.furigana}
                    ></onpu-ruby-text>
                  </span>
                  ${
                    worldUnlocked
                      ? html`
                        <span class="world-meta" aria-hidden="true">
                          ♩=${song.tempoBpm} · ${song.meter.beats}/${song.meter.beatType}
                        </span>
                      `
                      : html`
                        <span class="world-unlock-hint">
                          ${
                            isJa
                              ? `ワールド${prevWorldNumber}の全ステージクリアで解放`
                              : `Clear all World ${prevWorldNumber} stages`
                          }
                        </span>
                      `
                  }
                  <span class="sr-only">
                    ${
                      worldUnlocked
                        ? isJa
                          ? `（スター ${summary.earned}/${summary.max}）`
                          : ` (${summary.earned} of ${summary.max} stars)`
                        : isJa
                          ? `（ロック中：ワールド${prevWorldNumber}の全ステージクリアで解放）`
                          : ` (Locked: Clear all World ${prevWorldNumber} stages to unlock)`
                    }
                  </span>
                </span>
              </button>
            `;
          })}
        </div>

        <div class="map-board">
          <div class="map-banner">
            <div class="banner-title-wrap">
              <span class="banner-world-tag">
                ${isJa ? `ワールド ${activeSong.trackNumber} · ${worldTier}` : `World ${activeSong.trackNumber} · ${worldTier}`}
              </span>
              <span class="banner-song-name">
                <onpu-ruby-text
                  .text=${activeSong.title}
                  locale=${this.locale}
                  ?furigana=${this.furigana}
                ></onpu-ruby-text>
              </span>
            </div>

            <div class="banner-stats">
              ${routeBadge ? html`<span class="banner-route-chip">${routeBadge}</span>` : null}
              <span class="banner-star-chip">
                ${this.renderSmallStarSvg()}
                <span>${activeStars.earned} / ${activeStars.max}</span>
              </span>
            </div>
          </div>

          <div class="path-arena">
            <!-- Winding S-curve pastel-rainbow SVG ribbon -->
            <svg
              class="ribbon-svg-desktop"
              viewBox="0 0 1000 160"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="quest-rainbow-ribbon" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stop-color="#FFE44D" />
                  <stop offset="34%" stop-color="#7CEFD4" />
                  <stop offset="68%" stop-color="#82B6FF" />
                  <stop offset="100%" stop-color="#FF72B6" />
                </linearGradient>
              </defs>
              <!-- Soft outer lavender-cream track shadow -->
              <path
                d="M 90 106 C 180 106, 210 38, 300 38 C 390 38, 410 112, 500 112 C 590 112, 610 42, 700 42 C 790 42, 820 82, 910 82"
                fill="none"
                stroke="#EADCF5"
                stroke-width="24"
                stroke-linecap="round"
              />
              <!-- Glowing 4-stop pastel rainbow prism ribbon -->
              <path
                d="M 90 106 C 180 106, 210 38, 300 38 C 390 38, 410 112, 500 112 C 590 112, 610 42, 700 42 C 790 42, 820 82, 910 82"
                fill="none"
                stroke="url(#quest-rainbow-ribbon)"
                stroke-width="14"
                stroke-linecap="round"
              />
              <!-- White sparkle dashed stitching -->
              <path
                d="M 90 106 C 180 106, 210 38, 300 38 C 390 38, 410 112, 500 112 C 590 112, 610 42, 700 42 C 790 42, 820 82, 910 82"
                fill="none"
                stroke="#FFFFFF"
                stroke-width="2.5"
                stroke-dasharray="7 9"
                stroke-linecap="round"
                opacity="0.88"
              />
            </svg>

            <div class="nodes-track" role="list" aria-label=${isJa ? 'ステージ1から5のロードマップ' : 'Stages 1 to 5 Quest Path'}>
              ${activeSong.stages.map((stageSpec) => {
                const st = stageSpec.stage;
                const breakdown = activeStars.byStage[st] ?? { rhythm: 0, trumpet: 0, best: 0 };
                const isLocked = st > unlockedStage;
                const isSelected = !isLocked && st === this.selectedStage;
                const isFrontier = !isLocked && st === frontierStage;
                const isCleared = !isLocked && breakdown.best > 0;
                const isBoss = st === 5;
                const nodeState = isLocked
                  ? 'locked'
                  : isSelected
                    ? 'active'
                    : isCleared
                      ? 'cleared'
                      : 'unlocked';

                const stageTitlePlain = isJa ? stageSpec.name.ja : stageSpec.name.en;
                const instProfile = getInstrumentProfile(this.instrument);
                const instLabelJa = instProfile.shortName.ja;
                const instLabelEn = instProfile.shortName.en;
                const lockReason = isJa
                  ? '前のステージをクリアしよう'
                  : 'Clear previous stage to unlock';
                const ariaLabel = isJa
                  ? `ステージ ${st} ${stageTitlePlain}${isBoss ? '（フィナーレ）' : ''}（ベストスター ${breakdown.best}/3・手拍子 ${breakdown.rhythm}/3・${instLabelJa} ${breakdown.trumpet}/3${isSelected ? '・選択中' : isLocked ? `・ロック中：${lockReason}` : ''}）`
                  : `Stage ${st} ${stageTitlePlain}${isBoss ? ' (Finale)' : ''} (Best ${breakdown.best} of 3 stars, Clap ${breakdown.rhythm}/3, ${instLabelEn} ${breakdown.trumpet}/3${isSelected ? ', active' : isLocked ? `, locked: ${lockReason}` : ''})`;

                return html`
                  <div class="stage-station" data-stage=${st} role="listitem">
                    ${
                      isFrontier
                        ? html`
                          <span class="play-sticker" aria-hidden="true">
                            ${isJa ? 'ちょうせん！' : 'PLAY!'}
                          </span>
                        `
                        : null
                    }

                    <div class="star-arc" aria-hidden="true">
                      ${this.renderStarIcon(breakdown.best >= 1, 'left')}
                      ${this.renderStarIcon(breakdown.best >= 2, 'mid')}
                      ${this.renderStarIcon(breakdown.best >= 3, 'right')}
                    </div>

                    <button
                      type="button"
                      class="node-btn"
                      data-state=${nodeState}
                      data-boss=${isBoss ? 'true' : 'false'}
                      data-locked=${isLocked ? 'true' : 'false'}
                      ?disabled=${isLocked}
                      aria-disabled=${isLocked ? 'true' : nothing}
                      title=${isLocked ? lockReason : nothing}
                      aria-current=${isSelected ? 'step' : 'false'}
                      aria-label=${ariaLabel}
                      @click=${() =>
                        this.handleStageClick(
                          activeSong.id,
                          st,
                          breakdown.rhythm,
                          breakdown.trumpet,
                        )}
                    >
                      ${
                        isBoss
                          ? svg`
                            <svg class="boss-crown" viewBox="0 0 36 22" aria-hidden="true">
                              <path
                                d="M4 19 L7 6 L14 13 L18 3 L22 13 L29 6 L32 19 Z"
                                fill="#F2B729"
                                stroke="#966400"
                                stroke-width="1.8"
                                stroke-linejoin="round"
                              />
                              <circle cx="18" cy="13.5" r="2.2" fill="#F54EA2" />
                            </svg>
                          `
                          : null
                      }
                      <span class="node-inner">
                        ${
                          isLocked
                            ? svg`
                              <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                                <rect x="5" y="11" width="14" height="10" rx="3" fill="currentColor" opacity="0.85" />
                                <path d="M8 11 V8 A4 4 0 0 1 16 8 V11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
                              </svg>
                            `
                            : html`<span class="node-num">${st}</span>`
                        }
                        <span class="node-sub" aria-hidden="true">
                          ${isBoss ? (isJa ? 'フィナーレ' : 'FINALE') : isJa ? 'ステージ' : 'STAGE'}
                        </span>
                      </span>
                    </button>

                    <span class="stage-name">
                      <onpu-ruby-text
                        .text=${stageSpec.name}
                        locale=${this.locale}
                        ?furigana=${this.furigana}
                      ></onpu-ruby-text>
                    </span>

                    <div class="pillar-pips" aria-hidden="true">
                      ${
                        this.activeRoute === 'rhythm-only' || getStageModalityProfile(st).allowClap
                          ? html`
                            <span
                              class="pillar-pip"
                              data-pillar="rhythm"
                              data-cleared=${breakdown.rhythm > 0 ? 'true' : 'false'}
                            >
                              ${this.renderClapIcon()}
                              <span>${breakdown.rhythm}/3</span>
                            </span>
                          `
                          : null
                      }
                      ${
                        this.activeRoute !== 'rhythm-only' &&
                        getStageModalityProfile(st).allowInstrument
                          ? html`
                            <span
                              class="pillar-pip"
                              data-pillar="trumpet"
                              data-cleared=${breakdown.trumpet > 0 ? 'true' : 'false'}
                            >
                              ${this.renderInstrumentIcon()}
                              <span>${breakdown.trumpet}/3</span>
                            </span>
                          `
                          : null
                      }
                    </div>
                  </div>
                `;
              })}
            </div>
          </div>
        </div>
      </section>
    `;
  }
}

export function defineOnpuQuestMap(): void {
  defineOnpuRubyText();
  defineOnpuPrismEmblem();
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-quest-map')) {
    customElements.define('onpu-quest-map', OnpuQuestMap);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'onpu-quest-map': OnpuQuestMap;
  }
}
