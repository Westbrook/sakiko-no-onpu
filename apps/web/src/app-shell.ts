import { PRISM_FANFARE_PACK, PRISM_RHYTHM_ETUDES } from '@sakiko/content-prism-fanfare';
import {
  buildScoreTimeline,
  type ExerciseSpec,
  type FsrsRating,
  getValveFingering,
  type Locale,
  type PracticeModality,
  type RubyText,
  type ThroughLineStage,
  type ValveNumber,
} from '@sakiko/pedagogy';
import {
  createPracticeStore,
  type KeepsakeRecord,
  type OnpuValvesChangeDetail,
  type PracticeStore,
  type ScopeFilter,
  SignalWatcherController,
} from '@sakiko/ui';
import { css, html, LitElement, nothing } from 'lit';
import {
  type CompletedTakeResult,
  type LivePracticeTelemetry,
  PracticeSessionEngine,
} from './practice-engine.ts';
import { createPracticeRepository, generateUuidV7, type PracticeRepository } from './repository.ts';

type ActiveTab = 'practice' | 'rhythm-studio' | 'album';
type GordonStep = 1 | 2 | 3 | 4;

interface CustomChangeEvent<T = unknown> extends Event {
  detail?: { value?: T; checked?: boolean; pressed?: boolean };
}

function readEventString(e: Event): string | null {
  const ce = e as CustomChangeEvent<string>;
  if (typeof ce.detail?.value === 'string') return ce.detail.value;
  const target = e.currentTarget as { value?: unknown } | null;
  return typeof target?.value === 'string' ? target.value : null;
}

function readEventNumber(e: Event): number | null {
  const ce = e as CustomChangeEvent<number>;
  if (typeof ce.detail?.value === 'number') return ce.detail.value;
  const target = e.currentTarget as { value?: unknown } | null;
  if (typeof target?.value === 'number') return target.value;
  if (typeof target?.value === 'string' && target.value.trim() !== '') {
    const parsed = Number(target.value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function readEventBoolean(e: Event, fallback: boolean): boolean {
  const ce = e as CustomChangeEvent<boolean>;
  if (typeof ce.detail?.value === 'boolean') return ce.detail.value;
  if (typeof ce.detail?.checked === 'boolean') return ce.detail.checked;
  if (typeof ce.detail?.pressed === 'boolean') return ce.detail.pressed;
  const target = e.currentTarget as { checked?: unknown; pressed?: unknown } | null;
  if (typeof target?.checked === 'boolean') return target.checked;
  if (typeof target?.pressed === 'boolean') return target.pressed;
  return !fallback;
}

function ratingBadgeInfo(
  rating: FsrsRating,
  locale: Locale,
): { label: string; variant: 'success' | 'accent' | 'warning' | 'danger' } {
  switch (rating) {
    case 4:
      return { label: locale === 'ja' ? 'バッチリ (Easy)' : 'Easy', variant: 'success' };
    case 3:
      return { label: locale === 'ja' ? 'いいね (Good)' : 'Good', variant: 'accent' };
    case 2:
      return { label: locale === 'ja' ? 'もう少し (Hard)' : 'Hard', variant: 'warning' };
    case 1:
      return { label: locale === 'ja' ? 'もう一回 (Again)' : 'Again', variant: 'danger' };
  }
}

const APP_TITLE_RUBY: RubyText = {
  ja: '咲子の音符',
  jaRuby: [{ text: '咲子', rt: 'さきこ' }, { text: 'の' }, { text: '音符', rt: 'おんぷ' }],
  en: "Sakiko's Notes",
};

const STUDIO_HEADING_RUBY: RubyText = {
  ja: '手拍子・読譜スタジオ',
  jaRuby: [
    { text: '手拍子', rt: 'てびょうし' },
    { text: '・' },
    { text: '読譜', rt: 'どくふ' },
    { text: 'スタジオ' },
  ],
  en: 'Rhythm & Reading Studio',
};

const STUDIO_SUBTITLE_RUBY: RubyText = {
  ja: 'トランペットを持たずに、手拍子・ホールド・楽譜の地図だけでリズム力と読譜力をきたえよう！',
  jaRuby: [
    { text: 'トランペットを' },
    { text: '持', rt: 'も' },
    { text: 'たずに、' },
    { text: '手拍子', rt: 'てびょうし' },
    { text: '・ホールド・' },
    { text: '楽譜', rt: 'がくふ' },
    { text: 'の' },
    { text: '地図', rt: 'ちず' },
    { text: 'だけでリズム' },
    { text: '力', rt: 'りょく' },
    { text: 'と' },
    { text: '読譜力', rt: 'どくふりょく' },
    { text: 'をきたえよう！' },
  ],
  en: 'Train pure rhythm, ties, rests, and score roadmaps horn-free with clapping and sustain-pad drills.',
};

const ALBUM_HEADING_RUBY: RubyText = {
  ja: 'きろく＆キープセイク・アルバム',
  jaRuby: [{ text: 'きろく＆キープセイク・アルバム' }],
  en: 'Progress & Keepsake Album',
};

/**
 * Root application shell `<onpu-app-shell>` for `sakiko-no-onpu`.
 * SSR-compatible LitElement powered by `@sakiko/ui` Signals, `@en-reve/elements`,
 * `@sakiko/pedagogy`, `@sakiko/audio`, and `@sakiko/content-prism-fanfare`.
 */
export class OnpuAppShell extends LitElement {
  static override properties = {
    initialLocale: { type: String, attribute: 'initial-locale' },
    activeTab: { state: true },
    gordonStep: { state: true },
    metronomeEnabled: { state: true },
    useMicInClapMode: { state: true },
    silentPreviewSound: { state: true },
    settingsOpen: { state: true },
    pressedValves: { state: true },
    telemetry: { state: true },
    lastTake: { state: true },
    retryCount: { state: true },
    calibratedLatencyMs: { state: true },
    calibrationStatus: { state: true },
    toastMessage: { state: true },
  };

  declare initialLocale: Locale;
  declare activeTab: ActiveTab;
  declare gordonStep: GordonStep;
  declare metronomeEnabled: boolean;
  declare useMicInClapMode: boolean;
  declare silentPreviewSound: boolean;
  declare settingsOpen: boolean;
  declare pressedValves: readonly ValveNumber[];
  declare lastTake: CompletedTakeResult | null;
  declare retryCount: number;
  declare calibratedLatencyMs: number;
  declare calibrationStatus: string;
  declare toastMessage: string;
  declare telemetry: LivePracticeTelemetry;

  private store: PracticeStore;
  private readonly storeView: SignalWatcherController<{
    locale: Locale;
    furiganaEnabled: boolean;
    concertPitchHz: 442 | 440;
    showConcertBadge: boolean;
    showFingerings: boolean;
    showRhythmSyllables: boolean;
    modality: PracticeModality;
    scopeFilter: ScopeFilter;
    selectedSong: ReturnType<PracticeStore['selectedSong']['get']>;
    selectedStage: ThroughLineStage;
    selectedStageSpec: ReturnType<PracticeStore['selectedStageSpec']['get']>;
    selectedEtudeId: string | null;
    activeExercise: ReturnType<PracticeStore['activeExercise']['get']>;
    tempoScale: number;
    disappearingMetronome: boolean;
    throughLineProgress: ReturnType<PracticeStore['throughLineProgress']['get']>;
    dueQueue: ReturnType<PracticeStore['dueQueue']['get']>;
    readingFluencyScore: number;
    trumpetFluencyScore: number;
    keepsakesCount: number;
  }>;
  private readonly repo: PracticeRepository;
  private readonly engine: PracticeSessionEngine;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    super();
    this.initialLocale = 'ja';
    this.activeTab = 'practice';
    this.gordonStep = 1;
    this.metronomeEnabled = true;
    this.useMicInClapMode = false;
    this.silentPreviewSound = true;
    this.settingsOpen = false;
    this.pressedValves = [];
    this.lastTake = null;
    this.retryCount = 0;
    this.calibratedLatencyMs = 0;
    this.calibrationStatus = '';
    this.toastMessage = '';
    this.telemetry = {
      phase: 'idle',
      playheadBeat: -1,
      totalBeats: 4,
      countInBeat: 0,
      isSilentBar: false,
      micLevel: 0,
      lastDynamic: '',
      lastPadFeedback: '',
      detectedHz: null,
      centsOffset: null,
      clarity: 0,
      stabilityProgress: 0,
      targetWrittenMidi: null,
      micErrorCode: null,
      micActive: false,
    };
    this.store = createPracticeStore(PRISM_FANFARE_PACK, {
      initialLocale: this.initialLocale,
    });
    this.storeView = new SignalWatcherController(this, () => ({
      locale: this.store.locale.get(),
      furiganaEnabled: this.store.furiganaEnabled.get(),
      concertPitchHz: this.store.concertPitchHz.get(),
      showConcertBadge: this.store.showConcertBadge.get(),
      showFingerings: this.store.showFingerings.get(),
      showRhythmSyllables: this.store.showRhythmSyllables.get(),
      modality: this.store.modality.get(),
      scopeFilter: this.store.scopeFilter.get(),
      selectedSong: this.store.selectedSong.get(),
      selectedStage: this.store.selectedStage.get(),
      selectedStageSpec: this.store.selectedStageSpec.get(),
      selectedEtudeId: this.store.selectedEtudeId.get(),
      activeExercise: this.store.activeExercise.get(),
      tempoScale: this.store.tempoScale.get(),
      disappearingMetronome: this.store.disappearingMetronome.get(),
      throughLineProgress: this.store.throughLineProgress.get(),
      dueQueue: this.store.dueQueue.get(),
      readingFluencyScore: this.store.readingFluencyScore.get(),
      trumpetFluencyScore: this.store.trumpetFluencyScore.get(),
      keepsakesCount: this.store.keepsakes.length,
    }));
    this.repo = createPracticeRepository();
    this.engine = new PracticeSessionEngine(
      (next) => {
        this.telemetry = next;
      },
      (result) => {
        void this.handleCompletedTake(result);
      },
    );
  }

  static styles = css`
    :host {
      display: block;
      min-height: 100dvh;
      color: var(--onpu-ink, #1f1b2e);
      background:
        radial-gradient(circle at 12% 0%, rgba(232, 67, 124, 0.08), transparent 42%),
        radial-gradient(circle at 88% 4%, rgba(18, 168, 216, 0.09), transparent 44%),
        var(--onpu-paper, #fffdf8);
      font-family: var(--onpu-font-sans, system-ui, sans-serif);
      line-break: strict;
      box-sizing: border-box;
    }

    *,
    *::before,
    *::after {
      box-sizing: border-box;
    }

    .app-frame {
      min-height: 100dvh;
      display: flex;
      flex-direction: column;
      padding-top: env(safe-area-inset-top, 0px);
      padding-bottom: env(safe-area-inset-bottom, 0px);
      padding-inline: env(safe-area-inset-left, 0px) env(safe-area-inset-right, 0px);
    }

    .app-frame[data-performing='true'] {
      overscroll-behavior: none;
    }

    /* Top Header */
    .top-header {
      position: sticky;
      top: 0;
      z-index: 20;
      background: rgba(255, 253, 248, 0.92);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--onpu-border, #eadee6);
    }

    @media (max-width: 680px) {
      .top-header {
        position: static;
      }
    }

    .control-bar,
    .song-hero,
    .gordon-bar,
    .transport-card,
    en-segmented-control,
    en-progress-steps,
    en-button,
    en-toggle-button {
      scroll-margin-top: 96px;
    }

    .header-inner {
      max-width: 1160px;
      margin-inline: auto;
      padding-block: 10px;
      padding-inline: 16px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .brand-spark {
      width: 34px;
      height: 34px;
      flex-shrink: 0;
      display: grid;
      place-items: center;
      border-radius: 12px;
      background: linear-gradient(135deg, #e8437c 0%, #12a8d8 60%, #e5a91a 100%);
      color: #ffffff;
      box-shadow: var(--onpu-shadow-sm);
    }

    .brand-title {
      margin: 0;
      font-family: var(--onpu-font-display, system-ui, sans-serif);
      font-size: 1.25rem;
      font-weight: 800;
      letter-spacing: -0.01em;
      color: var(--onpu-ink, #1f1b2e);
      line-height: 1.25;
    }

    .brand-sub {
      font-size: 0.72rem;
      font-weight: 700;
      color: var(--onpu-coral-strong, #c7245e);
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }

    .header-controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .lang-toggle {
      min-width: 132px;
    }

    /* Main Content Container */
    .main-shell {
      flex: 1;
      width: 100%;
      max-width: 1160px;
      margin-inline: auto;
      padding-block: 16px 32px;
      padding-inline: 16px;
    }

    .nav-tabs {
      width: 100%;
    }

    .tab-content {
      padding-top: 16px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    /* Control Strip & Through-Line Header */
    .control-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      border-radius: var(--onpu-radius-md, 16px);
      background: var(--onpu-surface, #ffffff);
      border: 1px solid var(--onpu-border, #eadee6);
      box-shadow: var(--onpu-shadow-sm);
    }

    .song-hero {
      display: grid;
      grid-template-columns: auto 1fr;
      align-items: center;
      gap: 16px;
      padding: 16px 20px;
      border-radius: var(--onpu-radius-lg, 24px);
      background: var(--onpu-surface, #ffffff);
      border: 1px solid var(--onpu-border, #eadee6);
      box-shadow: var(--onpu-shadow-sm);
    }

    @media (max-width: 680px) {
      .song-hero {
        grid-template-columns: 1fr;
        justify-items: center;
        text-align: center;
      }
    }

    .song-hero-body {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-width: 0;
      width: 100%;
    }

    .song-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .song-pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      padding: 6px 14px;
      border-radius: var(--onpu-radius-pill, 9999px);
      border: 1.5px solid var(--onpu-border, #eadee6);
      background: var(--onpu-paper, #fffdf8);
      color: var(--onpu-ink, #1f1b2e);
      font-family: inherit;
      font-size: 0.9rem;
      font-weight: 700;
      cursor: pointer;
      touch-action: manipulation;
      user-select: none;
      transition:
        transform var(--onpu-duration-instant, 90ms) var(--onpu-ease-out),
        border-color var(--onpu-duration-instant, 90ms) ease,
        background-color var(--onpu-duration-instant, 90ms) ease;
    }

    .song-pill:active {
      transform: scale(0.96);
    }

    .song-pill[aria-pressed='true'] {
      border-color: var(--onpu-coral-strong, #c7245e);
      background: var(--onpu-coral-soft, rgba(232, 67, 124, 0.12));
      color: var(--onpu-coral-strong, #c7245e);
    }

    .song-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .story-beat {
      margin: 0;
      font-size: 0.92rem;
      color: var(--onpu-ink-muted, #5c5470);
      line-height: 1.5;
    }

    /* Gordon 4-Step Bar */
    .gordon-bar {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
    }

    @media (max-width: 680px) {
      .gordon-bar {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }

    .gordon-step {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: 44px;
      padding: 8px 10px;
      border-radius: var(--onpu-radius-sm, 10px);
      border: 1px solid var(--onpu-border, #eadee6);
      background: var(--onpu-surface, #ffffff);
      color: var(--onpu-ink-muted, #5c5470);
      font-family: inherit;
      font-size: 0.85rem;
      font-weight: 700;
      cursor: pointer;
      touch-action: manipulation;
      user-select: none;
      transition:
        transform var(--onpu-duration-instant, 90ms) var(--onpu-ease-out),
        border-color var(--onpu-duration-instant, 90ms) ease,
        background-color var(--onpu-duration-instant, 90ms) ease;
    }

    .gordon-step:active {
      transform: scale(0.96);
    }

    .gordon-step[data-active='true'] {
      border-color: var(--onpu-sky-strong, #0b7fa8);
      background: var(--onpu-sky-soft, rgba(18, 168, 216, 0.14));
      color: var(--onpu-sky-strong, #0b7fa8);
    }

    /* Transport & Practice Controls */
    .transport-card {
      padding: 16px;
      border-radius: var(--onpu-radius-md, 16px);
      background: var(--onpu-surface, #ffffff);
      border: 1px solid var(--onpu-border, #eadee6);
      box-shadow: var(--onpu-shadow-sm);
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .transport-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .transport-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .tempo-group {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 240px;
      flex: 1 1 240px;
      max-width: 360px;
    }

    .bpm-readout {
      font-variant-numeric: tabular-nums;
      font-weight: 800;
      font-size: 0.92rem;
      color: var(--onpu-ink, #1f1b2e);
      white-space: nowrap;
      min-width: 96px;
      text-align: end;
    }

    .toggles-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    /* Interactive Modality Deck */
    .modality-deck {
      display: grid;
      grid-template-columns: 1fr;
      gap: 16px;
    }

    .modality-deck[data-split='true'] {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    @media (max-width: 780px) {
      .modality-deck[data-split='true'] {
        grid-template-columns: 1fr;
      }
    }

    .mic-notice {
      padding: 10px 14px;
      border-radius: var(--onpu-radius-sm, 10px);
      background: var(--onpu-gold-soft, rgba(229, 169, 26, 0.16));
      border: 1px solid rgba(184, 128, 11, 0.35);
      color: var(--onpu-ink, #1f1b2e);
      font-size: 0.88rem;
      line-height: 1.45;
    }

    /* Post-Take Feedback Card */
    .feedback-card {
      padding: 18px 20px;
      border-radius: var(--onpu-radius-lg, 24px);
      background: var(--onpu-surface, #ffffff);
      border: 1.5px solid var(--onpu-coral-soft, rgba(232, 67, 124, 0.28));
      box-shadow: var(--onpu-shadow-md);
      display: flex;
      flex-direction: column;
      gap: 12px;
      animation: feedback-in var(--onpu-duration-celebrate, 380ms) var(--onpu-ease-out);
    }

    @keyframes feedback-in {
      from {
        opacity: 0;
        transform: translateY(6px) scale(0.98);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    .feedback-header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .feedback-metrics {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
      font-variant-numeric: tabular-nums;
    }

    .accuracy-pill {
      font-size: 1.35rem;
      font-weight: 900;
      color: var(--onpu-coral-strong, #c7245e);
    }

    .feedback-headline {
      margin: 0;
      font-size: 1.08rem;
      font-weight: 800;
      color: var(--onpu-ink, #1f1b2e);
    }

    .feedback-advice {
      margin: 0;
      font-size: 0.95rem;
      color: var(--onpu-ink, #1f1b2e);
      line-height: 1.6;
    }

    .feedback-next {
      margin: 0;
      font-size: 0.88rem;
      color: var(--onpu-sky-strong, #0b7fa8);
      font-weight: 700;
    }

    .feedback-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      padding-top: 4px;
    }

    /* Studio & Album Grids */
    .section-heading {
      margin: 0;
      font-family: var(--onpu-font-display, system-ui, sans-serif);
      font-size: 1.3rem;
      font-weight: 800;
      color: var(--onpu-ink, #1f1b2e);
    }

    .section-sub {
      margin: 4px 0 0;
      font-size: 0.92rem;
      color: var(--onpu-ink-muted, #5c5470);
    }

    .cards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
      gap: 14px;
    }

    .etude-card {
      padding: 16px;
      border-radius: var(--onpu-radius-md, 16px);
      background: var(--onpu-surface, #ffffff);
      border: 1px solid var(--onpu-border, #eadee6);
      box-shadow: var(--onpu-shadow-sm);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 12px;
    }

    .etude-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
    }

    .etude-title {
      margin: 0;
      font-size: 1.02rem;
      font-weight: 800;
    }

    .etude-tip {
      margin: 0;
      font-size: 0.86rem;
      color: var(--onpu-ink-muted, #5c5470);
      line-height: 1.5;
    }

    .fluency-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }

    @media (max-width: 680px) {
      .fluency-grid {
        grid-template-columns: 1fr;
      }
    }

    .fluency-card {
      padding: 18px;
      border-radius: var(--onpu-radius-md, 16px);
      background: var(--onpu-surface, #ffffff);
      border: 1px solid var(--onpu-border, #eadee6);
      box-shadow: var(--onpu-shadow-sm);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .fluency-header {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 8px;
    }

    .fluency-score {
      font-variant-numeric: tabular-nums;
      font-size: 1.5rem;
      font-weight: 900;
      color: var(--onpu-coral-strong, #c7245e);
    }

    .fluency-score[data-pillar='trumpet'] {
      color: var(--onpu-sky-strong, #0b7fa8);
    }

    .emblem-gallery {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
    }

    @media (max-width: 780px) {
      .emblem-gallery {
        grid-template-columns: 1fr;
      }
    }

    .emblem-tile {
      padding: 16px;
      border-radius: var(--onpu-radius-md, 16px);
      background: var(--onpu-surface, #ffffff);
      border: 1px solid var(--onpu-border, #eadee6);
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 8px;
    }

    .queue-list,
    .keepsake-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .list-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 12px 14px;
      border-radius: var(--onpu-radius-sm, 10px);
      background: var(--onpu-surface, #ffffff);
      border: 1px solid var(--onpu-border, #eadee6);
    }

    /* Settings Dialog Content */
    .settings-body {
      display: flex;
      flex-direction: column;
      gap: 16px;
      min-width: min(440px, 82vw);
      padding-block: 4px;
    }

    .setting-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--onpu-border, #eadee6);
    }

    .setting-row:last-child {
      border-bottom: none;
      padding-bottom: 0;
    }

    .setting-label {
      font-weight: 700;
      font-size: 0.95rem;
    }

    .setting-desc {
      font-size: 0.82rem;
      color: var(--onpu-ink-muted, #5c5470);
      margin-top: 2px;
    }

    .toast-banner {
      position: fixed;
      bottom: calc(16px + env(safe-area-inset-bottom, 0px));
      inset-inline-end: 16px;
      z-index: 40;
      padding: 10px 16px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-ink, #1f1b2e);
      color: #ffffff;
      font-size: 0.88rem;
      font-weight: 700;
      box-shadow: var(--onpu-shadow-md);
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

    .hidden-input {
      display: none;
    }
  `;

  override willUpdate(changed: Map<PropertyKey, unknown>): void {
    if (
      changed.has('initialLocale') &&
      (this.initialLocale === 'ja' || this.initialLocale === 'en')
    ) {
      if (this.store.locale.get() !== this.initialLocale) {
        this.store.setLocale(this.initialLocale);
      }
    }
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (typeof window !== 'undefined') {
      void this.hydrateFromRepository();
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.engine.stop();
    if (this.toastTimer) clearTimeout(this.toastTimer);
  }

  private async hydrateFromRepository(): Promise<void> {
    const snapshot = await this.repo.loadSnapshot();
    const prefs = snapshot.preferences;
    if (prefs.furiganaEnabled !== undefined) {
      this.store.furiganaEnabled.set(prefs.furiganaEnabled);
    }
    if (prefs.concertPitchHz === 442 || prefs.concertPitchHz === 440) {
      this.store.concertPitchHz.set(prefs.concertPitchHz);
    }
    if (prefs.showConcertBadge !== undefined) {
      this.store.showConcertBadge.set(prefs.showConcertBadge);
    }
    if (prefs.showFingerings !== undefined) {
      this.store.showFingerings.set(prefs.showFingerings);
    }
    if (prefs.showRhythmSyllables !== undefined) {
      this.store.showRhythmSyllables.set(prefs.showRhythmSyllables);
    }
    if (prefs.selectedSongId) {
      this.store.selectSong(prefs.selectedSongId, prefs.selectedStage);
    }
    if (typeof prefs.calibratedLatencyMs === 'number') {
      this.calibratedLatencyMs = prefs.calibratedLatencyMs;
    }

    for (const card of snapshot.fsrsCards) {
      this.store.fsrsCards.set(card.atomId, card);
    }
    for (const prog of snapshot.stageProgress) {
      this.store.completedStages.set(prog.songId, prog.completed);
      this.store.completedRhythmStages.set(prog.songId, prog.rhythm);
      this.store.completedTrumpetStages.set(prog.songId, prog.trumpet);
    }
    if (snapshot.keepsakes.length > 0 && this.store.keepsakes.length === 0) {
      for (const k of snapshot.keepsakes) {
        this.store.keepsakes.push(k);
      }
    }
  }

  private showToast(msg: string): void {
    this.toastMessage = msg;
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastMessage = '';
    }, 3200);
  }

  private handleLocaleChange(e: Event): void {
    const next = readEventString(e);
    if (next !== 'ja' && next !== 'en') return;
    this.store.setLocale(next);

    if (typeof document !== 'undefined') {
      document.documentElement.lang = next;
    }
    const cs = (
      globalThis as unknown as {
        cookieStore?: { set: (o: { name: string; value: string; path?: string }) => Promise<void> };
      }
    ).cookieStore;
    if (cs) {
      void cs.set({ name: 'onpu_lang', value: next, path: '/' }).catch(() => {});
    }
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('lang', next);
      window.history.replaceState({}, '', url.toString());
    }
    void this.repo.savePreferences({ locale: next });
    void this.repo.appendEvent({
      id: generateUuidV7(),
      learnerId: this.repo.learnerId,
      deviceId: this.repo.deviceId,
      occurredAt: new Date().toISOString(),
      schemaVersion: 1,
      type: 'PreferenceUpdated',
      locale: next,
    });
  }

  private handleFuriganaToggle(e: Event): void {
    const next = readEventBoolean(e, this.store.furiganaEnabled.get());
    this.store.furiganaEnabled.set(next);
    void this.repo.savePreferences({ furiganaEnabled: next });
  }

  private handleTabChange(e: Event): void {
    if (e.target !== e.currentTarget) return;
    const next = readEventString(e);
    if (next === 'practice' || next === 'rhythm-studio' || next === 'album') {
      this.activeTab = next;
    }
  }

  private handleScopeChange(e: Event): void {
    const next = readEventString(e);
    if (next === 'through-line' || next === 'rhythm-only' || next === 'all') {
      this.store.setScopeFilter(next as ScopeFilter);
      this.lastTake = null;
      this.engine.stop();
    }
  }

  private handleModalityChange(e: Event): void {
    const next = readEventString(e);
    if (next === 'clap-read' || next === 'trumpet-mic' || next === 'silent-valve') {
      this.store.setModality(next as PracticeModality);
      this.lastTake = null;
      this.engine.stop();
    }
  }

  private handleSongSelect(songId: string): void {
    this.store.selectSong(songId);
    this.lastTake = null;
    this.engine.stop();
    void this.repo.savePreferences({ selectedSongId: songId });
  }

  private handleStageChange(e: Event): void {
    const raw = readEventString(e);
    const num = Number(raw);
    if (num >= 1 && num <= 5) {
      const stage = num as ThroughLineStage;
      this.store.selectStage(stage);
      this.lastTake = null;
      this.engine.stop();
      void this.repo.savePreferences({ selectedStage: stage });
    }
  }

  private handleGordonStepClick(step: GordonStep): void {
    this.gordonStep = step;
    if (step === 1) {
      void this.handleListen();
    } else if (step === 2) {
      this.store.setModality('clap-read');
    } else if (step === 3) {
      this.store.setModality('silent-valve');
    } else if (step === 4) {
      void this.handleStartTake();
    }
  }

  private handleTempoChange(e: Event): void {
    const val = readEventNumber(e);
    if (val !== null) {
      this.store.setTempoScale(val / 100);
    }
  }

  private async handleListen(): Promise<void> {
    const exercise = this.store.activeExercise.get();
    if (!exercise) return;
    this.gordonStep = 1;
    await this.engine.playReference(exercise, {
      tempoScale: this.store.tempoScale.get(),
      concertPitchHz: this.store.concertPitchHz.get(),
      metronomeEnabled: this.metronomeEnabled,
      disappearingMetronome: this.store.disappearingMetronome.get(),
    });
  }

  private async handleStartTake(): Promise<void> {
    const exercise = this.store.activeExercise.get();
    if (!exercise) return;
    this.lastTake = null;
    const modality = this.store.modality.get();
    this.gordonStep = modality === 'clap-read' ? 2 : modality === 'silent-valve' ? 3 : 4;

    await this.engine.startTake({
      exercise,
      modality,
      tempoScale: this.store.tempoScale.get(),
      concertPitchHz: this.store.concertPitchHz.get(),
      metronomeEnabled: this.metronomeEnabled,
      disappearingMetronome: this.store.disappearingMetronome.get(),
      locale: this.store.locale.get(),
      calibratedLatencyMs: this.calibratedLatencyMs,
      retryCount: this.retryCount,
      usedSubdivisionAssist: this.store.showRhythmSyllables.get(),
      useMic: modality === 'trumpet-mic' || (modality === 'clap-read' && this.useMicInClapMode),
    });
  }

  private async handleFinishAndScore(): Promise<void> {
    const result = await this.engine.stopAndScoreTake();
    if (result) {
      await this.handleCompletedTake(result);
    }
  }

  private handleStop(): void {
    this.engine.stop();
  }

  private async handleCompletedTake(result: CompletedTakeResult): Promise<void> {
    this.lastTake = result;
    const exercise = this.store.activeExercise.get();
    if (!exercise) return;

    const nowIso = new Date().toISOString();
    const rating = result.diagnostics.suggestedRating;

    for (const atomId of exercise.skillAtomIds) {
      const nextState = this.store.recordAtomReview(atomId, rating, nowIso);
      await this.repo.saveFsrsCard(nextState);
      await this.repo.appendEvent({
        id: generateUuidV7(),
        learnerId: this.repo.learnerId,
        deviceId: this.repo.deviceId,
        occurredAt: nowIso,
        schemaVersion: 1,
        type: 'ReviewLogged',
        atomId,
        rating,
        modality: result.diagnostics.modality,
        throughLineId: exercise.throughLineId,
        nextState,
      });
    }

    await this.repo.appendEvent({
      id: generateUuidV7(),
      learnerId: this.repo.learnerId,
      deviceId: this.repo.deviceId,
      occurredAt: nowIso,
      schemaVersion: 1,
      type: 'TakeScored',
      exerciseId: exercise.id,
      modality: result.diagnostics.modality,
      accuracyScore: result.diagnostics.accuracyScore,
      tempoRatio: result.diagnostics.tempoRatio,
      rating,
      tags: result.diagnostics.tags,
      recordingId: result.recordingId,
    });

    if (rating >= 3 && exercise.throughLineId) {
      const pillar = exercise.pillar === 'rhythm-reading' ? 'rhythm-reading' : 'trumpet-pitch';
      this.store.markStageCompleted(exercise.throughLineId, exercise.stage, pillar);
      await this.repo.saveStageProgress({
        songId: exercise.throughLineId,
        completed: this.store.completedStages.get(exercise.throughLineId) ?? [],
        rhythm: this.store.completedRhythmStages.get(exercise.throughLineId) ?? [],
        trumpet: this.store.completedTrumpetStages.get(exercise.throughLineId) ?? [],
      });
    }

    this.retryCount = rating === 1 ? this.retryCount + 1 : 0;
  }

  private handleMicroRepair(): void {
    this.store.setTempoScale(0.75);
    this.store.showRhythmSyllables.set(true);
    this.store.setModality('clap-read');
    this.lastTake = null;
    this.showToast(
      this.store.locale.get() === 'ja'
        ? '75%テンポでリズム修復ループを開始するよ！'
        : 'Starting 75% tempo Micro-Repair rhythm loop!',
    );
    void this.handleStartTake();
  }

  private handlePinKeepsake(): void {
    const exercise = this.store.activeExercise.get();
    const take = this.lastTake;
    if (!exercise || !take) return;

    const record: KeepsakeRecord = {
      id: generateUuidV7(),
      exerciseId: exercise.id,
      titleJa: exercise.title.ja,
      titleEn: exercise.title.en,
      modality: take.diagnostics.modality,
      stage: exercise.stage,
      accuracyScore: take.diagnostics.accuracyScore,
      createdAt: new Date().toISOString(),
      pinned: true,
      recordingId: take.recordingId,
    };
    this.store.addKeepsake(record);
    void this.repo.saveKeepsakes([...this.store.keepsakes]);
    this.showToast(
      this.store.locale.get() === 'ja'
        ? 'アルバムにピン留めしたよ！'
        : 'Pinned to your Keepsake Album!',
    );
  }

  private handleLaunchEtude(etudeId: string): void {
    this.store.selectEtude(etudeId);
    this.store.setModality('clap-read');
    this.activeTab = 'practice';
    this.lastTake = null;
    this.engine.stop();
  }

  private handleValvesChange(e: CustomEvent<OnpuValvesChangeDetail>): void {
    this.pressedValves = e.detail.valves;
    this.engine.recordValveState(e.detail.label);
    if (this.silentPreviewSound && e.detail.writtenMidi !== null) {
      void this.engine.playMutedPreview(e.detail.writtenMidi, this.store.concertPitchHz.get());
    }
  }

  private async handleRunCalibration(): Promise<void> {
    const locale = this.store.locale.get();
    this.calibrationStatus = locale === 'ja' ? '3回タップ調整中...' : 'Calibrating 3 pulses...';
    const result = await this.engine.runThreeClapCalibration(
      this.store.concertPitchHz.get(),
      (step, total) => {
        this.calibrationStatus =
          locale === 'ja' ? `クラップ ${step}/${total}...` : `Clap ${step}/${total}...`;
      },
    );
    this.calibratedLatencyMs = result.latencyOffsetMs;
    await this.repo.savePreferences({ calibratedLatencyMs: result.latencyOffsetMs });
    this.calibrationStatus =
      locale === 'ja'
        ? `補正完了: ${result.latencyOffsetMs} ms`
        : `Calibrated: ${result.latencyOffsetMs} ms`;
  }

  private async handleExportJson(): Promise<void> {
    const json = await this.repo.exportKeepsakeJson();
    if (typeof document === 'undefined' || typeof URL === 'undefined') return;
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sakiko-no-onpu-keepsake-${new Date().toISOString().slice(0, 10)}.onpu.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.showToast(
      this.store.locale.get() === 'ja'
        ? '.onpu.json を書き出したよ！'
        : 'Exported .onpu.json keepsake file!',
    );
  }

  private handleImportTrigger(): void {
    const input = this.renderRoot.querySelector<HTMLInputElement>('#import-onpu-file');
    input?.click();
  }

  private async handleImportFileChange(e: Event): Promise<void> {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await this.repo.importKeepsakeJson(text);
      await this.hydrateFromRepository();
      this.showToast(
        this.store.locale.get() === 'ja'
          ? '.onpu.json を読み込んだよ！'
          : 'Imported .onpu.json successfully!',
      );
    } catch {
      this.showToast(
        this.store.locale.get() === 'ja'
          ? 'ファイルの読み込みに失敗しました'
          : 'Could not read .onpu.json file',
      );
    } finally {
      input.value = '';
    }
  }

  private computeFingeringsForExercise(exercise: ExerciseSpec): string[] {
    if (exercise.staffNotation === 'rhythm') return [];
    const timeline = buildScoreTimeline(exercise.scoreHtml, {
      tempoBpm: exercise.tempoBpm,
      transposeSemitones: exercise.transposeSemitones,
    });
    return timeline.map((ev) => {
      if (ev.kind === 'rest' || ev.writtenMidi === undefined) return '';
      return getValveFingering(ev.writtenMidi)?.label ?? '';
    });
  }

  private renderHeader(locale: Locale, furigana: boolean) {
    return html`
      <header class="top-header">
        <div class="header-inner">
          <div class="brand">
            <span class="brand-spark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z"
                  fill="currentColor"
                />
              </svg>
            </span>
            <div>
              <h1 class="brand-title">
                <onpu-ruby-text
                  .text=${APP_TITLE_RUBY}
                  .locale=${locale}
                  .furigana=${furigana}
                ></onpu-ruby-text>
              </h1>
              <div class="brand-sub">Prism Fanfare · B♭</div>
            </div>
          </div>

          <div class="header-controls">
            <en-segmented-control
              class="lang-toggle"
              data-testid="locale-toggle"
              label=${locale === 'ja' ? '言語切替' : 'Language'}
              .value=${locale}
              @en-change=${this.handleLocaleChange}
            >
              <en-segmented-item value="ja">日本語</en-segmented-item>
              <en-segmented-item value="en">EN</en-segmented-item>
            </en-segmented-control>

            <en-toggle-button
              data-testid="furigana-toggle"
              variant="secondary"
              .pressed=${furigana}
              @en-change=${this.handleFuriganaToggle}
            >
              ${locale === 'ja' ? 'ふりがな' : 'Furigana'}
            </en-toggle-button>

            <en-button
              data-testid="settings-button"
              variant="ghost"
              @click=${() => {
                this.settingsOpen = true;
              }}
            >
              ${locale === 'ja' ? 'せってい' : 'Settings'}
            </en-button>
          </div>
        </div>
      </header>
    `;
  }

  private renderPracticeTab(locale: Locale, furigana: boolean) {
    const {
      scopeFilter: scope,
      modality,
      selectedSong: song,
      selectedStage: stageNum,
      selectedStageSpec: stageSpec,
      activeExercise: exercise,
      throughLineProgress: progress,
      tempoScale,
      disappearingMetronome: disappearing,
      showRhythmSyllables: showSyllables,
      showFingerings,
      concertPitchHz,
      showConcertBadge,
      selectedEtudeId,
    } = this.storeView.value;

    const effectiveBpm = exercise ? Math.max(48, Math.round(exercise.tempoBpm * tempoScale)) : 100;
    const isBusy = this.telemetry.phase !== 'idle';
    const isRecording =
      this.telemetry.phase === 'recording' || this.telemetry.phase === 'counting-in';

    const syllables = exercise
      ? locale === 'ja'
        ? (exercise.rhythmSyllablesJa ?? [])
        : (exercise.rhythmCountsEn ?? [])
      : [];
    const fingerings = exercise ? this.computeFingeringsForExercise(exercise) : [];

    const padMode =
      exercise?.runner === 'sustain-pad'
        ? 'hold'
        : exercise?.runner === 'roadmap-read'
          ? 'roadmap'
          : 'clap';

    return html`
      <div class="tab-content" data-testid="practice-view">
        <!-- Scope & Modality Control Bar -->
        <div class="control-bar">
          <en-segmented-control
            data-testid="scope-filter"
            label=${locale === 'ja' ? '練習スコープ' : 'Practice Scope'}
            .value=${scope}
            @en-change=${this.handleScopeChange}
          >
            <en-segmented-item value="through-line">
              ${locale === 'ja' ? '1曲集中' : 'Through-Line'}
            </en-segmented-item>
            <en-segmented-item value="rhythm-only">
              ${locale === 'ja' ? '手拍子・読譜だけ' : 'Rhythm Only'}
            </en-segmented-item>
            <en-segmented-item value="all">
              ${locale === 'ja' ? 'ぜんぶ' : 'All'}
            </en-segmented-item>
          </en-segmented-control>

          <en-segmented-control
            data-testid="modality-switch"
            label=${locale === 'ja' ? '練習モード' : 'Practice Mode'}
            .value=${modality}
            @en-change=${this.handleModalityChange}
          >
            <en-segmented-item value="clap-read">
              ${locale === 'ja' ? '手拍子・読譜' : 'Clap & Read'}
            </en-segmented-item>
            <en-segmented-item value="trumpet-mic">
              ${locale === 'ja' ? 'トランペット' : 'Trumpet Mic'}
            </en-segmented-item>
            <en-segmented-item value="silent-valve">
              ${locale === 'ja' ? 'サイレント' : 'Silent Valve'}
            </en-segmented-item>
          </en-segmented-control>
        </div>

        <!-- Song Through-Line Hero + Stage 1-5 Stepper + Prism Emblem -->
        ${
          song
            ? html`
              <section class="song-hero" aria-label=${locale === 'ja' ? '選択中の曲' : 'Active Song'}>
                <onpu-prism-emblem
                  .stage=${stageNum}
                  .rhythmSeeds=${progress.rhythmSeeds}
                  .trumpetSeeds=${progress.trumpetSeeds}
                  .songTitle=${locale === 'ja' ? song.title.ja : song.title.en}
                  .locale=${locale}
                  size="md"
                  .accentColor=${song.motifColor}
                ></onpu-prism-emblem>

                <div class="song-hero-body">
                  <div class="song-pills" role="group" aria-label=${locale === 'ja' ? '曲を選ぶ' : 'Select Song'}>
                    ${this.store.pack.throughLines.map(
                      (s) => html`
                        <button
                          type="button"
                          class="song-pill"
                          aria-pressed=${s.id === song.id ? 'true' : 'false'}
                          @click=${() => this.handleSongSelect(s.id)}
                        >
                          <span class="song-dot" style="background:${s.motifColor}"></span>
                          <onpu-ruby-text
                            .text=${s.title}
                            .locale=${locale}
                            .furigana=${furigana}
                          ></onpu-ruby-text>
                        </button>
                      `,
                    )}
                  </div>

                  <en-progress-steps
                    data-testid="stage-stepper"
                    label=${locale === 'ja' ? 'ステージ進行' : 'Stage Progress'}
                    .value=${String(stageNum)}
                    @en-change=${this.handleStageChange}
                  >
                    ${song.stages.map(
                      (st) => html`
                        <en-progress-step
                          value=${String(st.stage)}
                          label=${
                            locale === 'ja'
                              ? `Stage ${st.stage} ${st.name.ja}`
                              : `Stage ${st.stage} ${st.name.en}`
                          }
                          status=${
                            progress.completedStages.includes(st.stage) ? 'complete' : 'pending'
                          }
                        >
                          ${st.stage}. ${locale === 'ja' ? st.name.ja : st.name.en}
                        </en-progress-step>
                      `,
                    )}
                  </en-progress-steps>

                  ${
                    selectedEtudeId
                      ? html`
                        <div class="etude-meta">
                          <en-badge variant="accent">
                            ${locale === 'ja' ? '手拍子エチュード中' : 'Standalone Rhythm Etude'}
                          </en-badge>
                          <en-button
                            variant="ghost"
                            @click=${() => {
                              this.store.selectEtude(null);
                            }}
                          >
                            ${locale === 'ja' ? '曲のステージに戻る' : 'Back to Song Stage'}
                          </en-button>
                        </div>
                      `
                      : stageSpec
                        ? html`
                          <p class="story-beat">
                            <onpu-ruby-text
                              .text=${stageSpec.storyBeat}
                              .locale=${locale}
                              .furigana=${furigana}
                            ></onpu-ruby-text>
                          </p>
                        `
                        : nothing
                  }
                </div>
              </section>
            `
            : nothing
        }

        <!-- Gordon 4-Step Loop -->
        <div
          class="gordon-bar"
          role="group"
          aria-label=${locale === 'ja' ? 'ゴードン4ステップ練習' : 'Gordon 4-Step Loop'}
        >
          ${(
            [
              { step: 1, ja: '① きく', en: '1. Listen' },
              { step: 2, ja: '② 手拍子', en: '2. Clap' },
              { step: 3, ja: '③ 指・イメージ', en: '3. Shadow' },
              { step: 4, ja: '④ 本番', en: '4. Score' },
            ] as const
          ).map(
            (item) => html`
              <button
                type="button"
                class="gordon-step"
                data-active=${this.gordonStep === item.step ? 'true' : 'false'}
                @click=${() => this.handleGordonStepClick(item.step)}
              >
                ${locale === 'ja' ? item.ja : item.en}
              </button>
            `,
          )}
        </div>

        <!-- Calm Ivory Score Stage -->
        ${
          exercise
            ? html`
              <onpu-score-stage
                data-testid="score-stage"
                .scoreHtml=${exercise.scoreHtml}
                .locale=${locale}
                .notation=${exercise.staffNotation}
                .title=${locale === 'ja' ? exercise.title.ja : exercise.title.en}
                .playheadBeat=${this.telemetry.playheadBeat}
                .totalBeats=${this.telemetry.totalBeats}
                .countInBeat=${this.telemetry.countInBeat}
                .isSilentBar=${this.telemetry.isSilentBar}
                .showRhythmSyllables=${showSyllables}
                .showFingerings=${showFingerings && exercise.staffNotation === 'treble'}
                .rhythmSyllables=${syllables}
                .fingerings=${fingerings}
                .evaluations=${this.lastTake?.diagnostics.evaluations ?? []}
                .accessibleSummary=${
                  locale === 'ja'
                    ? `${exercise.title.ja}、${exercise.meter.beats}/${exercise.meter.beatType}拍子、テンポ${effectiveBpm}。${exercise.coachTip.ja}`
                    : `${exercise.title.en}, ${exercise.meter.beats}/${exercise.meter.beatType} meter, ${effectiveBpm} BPM. ${exercise.coachTip.en}`
                }
              ></onpu-score-stage>

              <!-- Transport & Practice Controls -->
              <section class="transport-card" aria-label=${locale === 'ja' ? '再生・録音コントロール' : 'Transport Controls'}>
                <div class="transport-row">
                  <div class="transport-actions">
                    <en-button
                      data-testid="listen-button"
                      variant="secondary"
                      ?disabled=${isRecording}
                      @click=${this.handleListen}
                    >
                      ${locale === 'ja' ? 'お手本をきく' : 'Listen'}
                    </en-button>

                    ${
                      isRecording
                        ? html`
                          <en-button
                            data-testid="finish-score-button"
                            variant="primary"
                            @click=${this.handleFinishAndScore}
                          >
                            ${locale === 'ja' ? 'おわって採点する' : 'Finish & Score'}
                          </en-button>
                        `
                        : html`
                          <en-button
                            data-testid="record-button"
                            variant="primary"
                            @click=${this.handleStartTake}
                          >
                            ${locale === 'ja' ? 'スタート / 録音' : 'Start / Record'}
                          </en-button>
                        `
                    }

                    <en-button
                      data-testid="stop-button"
                      variant="ghost"
                      ?disabled=${!isBusy}
                      @click=${this.handleStop}
                    >
                      ${locale === 'ja' ? 'ストップ' : 'Stop'}
                    </en-button>
                  </div>

                  <div class="tempo-group">
                    <en-slider
                      label=${locale === 'ja' ? 'テンポ' : 'Tempo'}
                      min="60"
                      max="100"
                      step="5"
                      .value=${Math.round(tempoScale * 100)}
                      @en-change=${this.handleTempoChange}
                    >
                      ${locale === 'ja' ? 'テンポ' : 'Tempo'}
                    </en-slider>
                    <span class="bpm-readout">♩=${effectiveBpm} (${Math.round(tempoScale * 100)}%)</span>
                  </div>
                </div>

                <div class="toggles-row">
                  <en-toggle-button
                    variant="secondary"
                    .pressed=${this.metronomeEnabled}
                    @en-change=${(e: Event) => {
                      this.metronomeEnabled = readEventBoolean(e, this.metronomeEnabled);
                    }}
                  >
                    ${locale === 'ja' ? 'メトロノーム' : 'Metronome'}
                  </en-toggle-button>

                  <en-toggle-button
                    data-testid="disappearing-metronome-toggle"
                    variant="secondary"
                    .pressed=${disappearing}
                    @en-change=${(e: Event) => {
                      this.store.disappearingMetronome.set(readEventBoolean(e, disappearing));
                    }}
                  >
                    ${locale === 'ja' ? '消えるメトロノーム' : 'Disappearing Metronome'}
                  </en-toggle-button>

                  <en-toggle-button
                    variant="secondary"
                    .pressed=${showSyllables}
                    @en-change=${(e: Event) => {
                      const next = readEventBoolean(e, showSyllables);
                      this.store.showRhythmSyllables.set(next);
                      void this.repo.savePreferences({ showRhythmSyllables: next });
                    }}
                  >
                    ${locale === 'ja' ? 'リズム言葉' : 'Syllables'}
                  </en-toggle-button>

                  ${
                    exercise.staffNotation === 'treble'
                      ? html`
                        <en-toggle-button
                          variant="secondary"
                          .pressed=${showFingerings}
                          @en-change=${(e: Event) => {
                            const next = readEventBoolean(e, showFingerings);
                            this.store.showFingerings.set(next);
                            void this.repo.savePreferences({ showFingerings: next });
                          }}
                        >
                          ${locale === 'ja' ? '運指ガイド' : 'Fingerings'}
                        </en-toggle-button>
                      `
                      : nothing
                  }

                  ${
                    modality === 'clap-read'
                      ? html`
                        <en-toggle-button
                          variant="secondary"
                          .pressed=${this.useMicInClapMode}
                          @en-change=${(e: Event) => {
                            this.useMicInClapMode = readEventBoolean(e, this.useMicInClapMode);
                          }}
                        >
                          ${locale === 'ja' ? 'マイク手拍子' : 'Mic Clapping'}
                        </en-toggle-button>
                      `
                      : nothing
                  }

                  ${
                    modality === 'silent-valve'
                      ? html`
                        <en-toggle-button
                          variant="secondary"
                          .pressed=${this.silentPreviewSound}
                          @en-change=${(e: Event) => {
                            this.silentPreviewSound = readEventBoolean(e, this.silentPreviewSound);
                          }}
                        >
                          ${locale === 'ja' ? '弱音プレビュー' : 'Soft Preview'}
                        </en-toggle-button>
                      `
                      : nothing
                  }
                </div>
              </section>
            `
            : nothing
        }

        <!-- Graceful Microphone Error Notice -->
        ${
          this.telemetry.micErrorCode
            ? html`
              <div class="mic-notice" role="status">
                ${
                  locale === 'ja'
                    ? 'マイクが使えない状態だけど大丈夫！そのまま下のパッドやスペースキー、サイレントピストンで練習＆採点できるよ。'
                    : 'Microphone is unavailable right now—no problem! You can keep practicing and scoring with the rhythm pad, Spacebar, or Silent Valves.'
                }
              </div>
            `
            : nothing
        }

        <!-- Modality-Specific Interactive Performance Surface -->
        <section
          class="modality-deck"
          data-split=${modality === 'trumpet-mic' || modality === 'silent-valve' ? 'true' : 'false'}
        >
          ${
            modality === 'clap-read'
              ? html`
                <onpu-rhythm-pad
                  data-testid="rhythm-pad"
                  .locale=${locale}
                  .mode=${padMode}
                  .active=${isRecording}
                  .micLevel=${this.telemetry.micLevel}
                  .lastDynamic=${this.telemetry.lastDynamic}
                  .lastFeedback=${this.telemetry.lastPadFeedback}
                  @onpu-rhythm-down=${() => this.engine.recordPadDown()}
                  @onpu-rhythm-up=${() => this.engine.recordPadUp()}
                ></onpu-rhythm-pad>
              `
              : modality === 'trumpet-mic'
                ? html`
                  <onpu-pitch-ribbon
                    data-testid="pitch-ribbon"
                    .locale=${locale}
                    .targetWrittenMidi=${this.telemetry.targetWrittenMidi ?? 60}
                    .detectedHz=${this.telemetry.detectedHz}
                    .centsOffset=${this.telemetry.centsOffset}
                    .clarity=${this.telemetry.clarity}
                    .stabilityProgress=${this.telemetry.stabilityProgress}
                    .concertPitchHz=${concertPitchHz}
                    .showConcertBadge=${showConcertBadge}
                    .toleranceCents=${stageNum <= 3 ? 35 : 20}
                  ></onpu-pitch-ribbon>

                  <onpu-trumpet-valves
                    data-testid="trumpet-valves"
                    .locale=${locale}
                    .pressedValves=${this.pressedValves}
                    .targetMidi=${this.telemetry.targetWrittenMidi}
                    .showConcertBadge=${showConcertBadge}
                    .concertPitchHz=${concertPitchHz}
                    @onpu-valves-change=${this.handleValvesChange}
                  ></onpu-trumpet-valves>
                `
                : html`
                  <onpu-trumpet-valves
                    data-testid="trumpet-valves"
                    .locale=${locale}
                    .pressedValves=${this.pressedValves}
                    .targetMidi=${this.telemetry.targetWrittenMidi}
                    .showConcertBadge=${showConcertBadge}
                    .concertPitchHz=${concertPitchHz}
                    @onpu-valves-change=${this.handleValvesChange}
                  ></onpu-trumpet-valves>

                  <onpu-rhythm-pad
                    data-testid="rhythm-pad"
                    .locale=${locale}
                    mode="hold"
                    .active=${isRecording}
                    .lastDynamic=${this.telemetry.lastDynamic}
                    .lastFeedback=${this.telemetry.lastPadFeedback}
                    @onpu-rhythm-down=${() => this.engine.recordPadDown()}
                    @onpu-rhythm-up=${() => this.engine.recordPadUp()}
                  ></onpu-rhythm-pad>
                `
          }
        </section>

        <!-- Post-Take Senpai Feedback & Micro-Repair Loop -->
        ${this.lastTake ? this.renderFeedbackCard(this.lastTake, locale, furigana) : nothing}
      </div>
    `;
  }

  private renderFeedbackCard(result: CompletedTakeResult, locale: Locale, furigana: boolean) {
    const diag = result.diagnostics;
    const badge = ratingBadgeInfo(diag.suggestedRating, locale);
    const pct = Math.round(diag.accuracyScore * 100);

    return html`
      <section class="feedback-card" data-testid="post-take-feedback" aria-live="polite">
        <div class="feedback-header">
          <div class="feedback-metrics">
            <span class="accuracy-pill">${pct}%</span>
            <en-badge variant=${badge.variant}>${badge.label}</en-badge>
            <en-badge variant="neutral">
              ${
                locale === 'ja'
                  ? `リズム誤差 ±${Math.round(diag.meanAbsOnsetErrorMs)}ms`
                  : `Timing ±${Math.round(diag.meanAbsOnsetErrorMs)}ms`
              }
            </en-badge>
            ${
              diag.meanCentsOffset !== null
                ? html`
                  <en-badge variant="neutral">
                    ${diag.meanCentsOffset >= 0 ? '+' : ''}${Math.round(diag.meanCentsOffset)}¢
                  </en-badge>
                `
                : nothing
            }
          </div>
          ${
            result.coaching.source === 'browser-ai'
              ? html`<en-badge variant="accent">Built-in AI</en-badge>`
              : nothing
          }
        </div>

        <h3 class="feedback-headline">
          <onpu-ruby-text
            .text=${result.coaching.headline}
            .locale=${locale}
            .furigana=${furigana}
          ></onpu-ruby-text>
        </h3>

        <p class="feedback-advice">
          <onpu-ruby-text
            .text=${result.coaching.advice}
            .locale=${locale}
            .furigana=${furigana}
          ></onpu-ruby-text>
        </p>

        <p class="feedback-next">
          <onpu-ruby-text
            .text=${result.coaching.nextStep}
            .locale=${locale}
            .furigana=${furigana}
          ></onpu-ruby-text>
        </p>

        <div class="feedback-actions">
          ${
            diag.needsMicroRepair
              ? html`
                <en-button
                  data-testid="micro-repair-button"
                  variant="primary"
                  @click=${this.handleMicroRepair}
                >
                  ${locale === 'ja' ? 'マイクロ修復（75%手拍子）' : 'Micro-Repair (75% Clap)'}
                </en-button>
              `
              : nothing
          }

          <en-button
            data-testid="pin-keepsake-button"
            variant="secondary"
            @click=${this.handlePinKeepsake}
          >
            ${locale === 'ja' ? 'アルバムにピン留め' : 'Pin to Keepsake Album'}
          </en-button>
        </div>
      </section>
    `;
  }

  private renderRhythmStudioTab(locale: Locale, furigana: boolean) {
    const { dueQueue } = this.storeView.value;
    const rhythmDue = dueQueue.filter((item) => item.atom.pillar === 'rhythm-reading');

    return html`
      <div class="tab-content" data-testid="rhythm-studio-view">
        <div>
          <h2 class="section-heading">
            <onpu-ruby-text
              .text=${STUDIO_HEADING_RUBY}
              .locale=${locale}
              .furigana=${furigana}
            ></onpu-ruby-text>
          </h2>
          <p class="section-sub">
            <onpu-ruby-text
              .text=${STUDIO_SUBTITLE_RUBY}
              .locale=${locale}
              .furigana=${furigana}
            ></onpu-ruby-text>
          </p>
        </div>

        <div class="cards-grid">
          ${PRISM_RHYTHM_ETUDES.map(
            (etude) => html`
              <article class="etude-card">
                <div>
                  <div class="etude-meta">
                    <en-badge variant="accent">Etude ${etude.order}</en-badge>
                    <en-badge variant="neutral">
                      ${etude.exercise.meter.beats}/${etude.exercise.meter.beatType}
                    </en-badge>
                    <en-badge variant="neutral">♩=${etude.exercise.tempoBpm}</en-badge>
                  </div>
                  <h3 class="etude-title" style="margin-top:10px">
                    <onpu-ruby-text
                      .text=${etude.title}
                      .locale=${locale}
                      .furigana=${furigana}
                    ></onpu-ruby-text>
                  </h3>
                  <p class="etude-tip" style="margin-top:6px">
                    <onpu-ruby-text
                      .text=${etude.focusLabel}
                      .locale=${locale}
                      .furigana=${furigana}
                    ></onpu-ruby-text>
                  </p>
                </div>

                <en-button
                  variant="primary"
                  @click=${() => this.handleLaunchEtude(etude.id)}
                >
                  ${locale === 'ja' ? '手拍子で挑戦する' : 'Practice with Claps'}
                </en-button>
              </article>
            `,
          )}
        </div>

        <!-- Due Rhythm & Reading FSRS Queue -->
        <div>
          <h3 class="section-heading" style="font-size:1.08rem; margin-bottom:8px">
            ${
              locale === 'ja'
                ? `今日の読譜・リズム復習キュー (${rhythmDue.length})`
                : `Due Rhythm & Reading Queue (${rhythmDue.length})`
            }
          </h3>
          <div class="queue-list">
            ${rhythmDue.slice(0, 6).map(
              (item) => html`
                <div class="list-row">
                  <div>
                    <strong>
                      <onpu-ruby-text
                        .text=${item.atom.name}
                        .locale=${locale}
                        .furigana=${furigana}
                      ></onpu-ruby-text>
                    </strong>
                    <div class="setting-desc">
                      Stage ${item.atom.stageTier} · ${
                        item.isDue
                          ? locale === 'ja'
                            ? '復習タイミング'
                            : 'Due now'
                          : locale === 'ja'
                            ? 'あたらしいスキル'
                            : 'New skill'
                      }
                    </div>
                  </div>
                  <en-button
                    variant="secondary"
                    @click=${() => {
                      this.store.setScopeFilter('rhythm-only');
                      this.store.setModality('clap-read');
                      this.store.selectStage(item.atom.stageTier);
                      this.activeTab = 'practice';
                    }}
                  >
                    ${locale === 'ja' ? 'れんしゅう' : 'Practice'}
                  </en-button>
                </div>
              `,
            )}
          </div>
        </div>
      </div>
    `;
  }

  private renderAlbumTab(locale: Locale, furigana: boolean) {
    const {
      readingFluencyScore: readingFluency,
      trumpetFluencyScore: trumpetFluency,
      dueQueue,
    } = this.storeView.value;
    const keepsakes = [...this.store.keepsakes];

    return html`
      <div class="tab-content" data-testid="album-view">
        <div class="transport-row">
          <div>
            <h2 class="section-heading">
              <onpu-ruby-text
                .text=${ALBUM_HEADING_RUBY}
                .locale=${locale}
                .furigana=${furigana}
              ></onpu-ruby-text>
            </h2>
          </div>

          <div class="transport-actions">
            <en-button variant="secondary" @click=${this.handleExportJson}>
              ${locale === 'ja' ? '.onpu.json 書き出し' : 'Export .onpu.json'}
            </en-button>
            <en-button variant="secondary" @click=${this.handleImportTrigger}>
              ${locale === 'ja' ? '.onpu.json 読み込み' : 'Import .onpu.json'}
            </en-button>
          </div>
        </div>

        <!-- Dual-Pillar Fluency Cards -->
        <div class="fluency-grid">
          <div class="fluency-card">
            <div class="fluency-header">
              <strong>
                ${locale === 'ja' ? '読譜・リズム力' : 'Reading & Rhythm Fluency'}
              </strong>
              <span class="fluency-score">${readingFluency}%</span>
            </div>
            <en-progress-bar
              value=${readingFluency}
              max="100"
              label=${locale === 'ja' ? '読譜・リズム力' : 'Reading & Rhythm Fluency'}
            ></en-progress-bar>
          </div>

          <div class="fluency-card">
            <div class="fluency-header">
              <strong>
                ${locale === 'ja' ? 'トランペット演奏力' : 'Trumpet Pitch & Tone'}
              </strong>
              <span class="fluency-score" data-pillar="trumpet">${trumpetFluency}%</span>
            </div>
            <en-progress-bar
              value=${trumpetFluency}
              max="100"
              label=${locale === 'ja' ? 'トランペット演奏力' : 'Trumpet Pitch & Tone'}
            ></en-progress-bar>
          </div>
        </div>

        <!-- Prism Emblem Gallery -->
        <div>
          <h3 class="section-heading" style="font-size:1.08rem; margin-bottom:10px">
            ${locale === 'ja' ? 'プリズム・エンブレム ギャラリー' : 'Prism Emblem Gallery'}
          </h3>
          <div class="emblem-gallery">
            ${this.store.pack.throughLines.map((song) => {
              const completed = this.store.completedStages.get(song.id) ?? [];
              const rhythmSeeds = (this.store.completedRhythmStages.get(song.id) ?? []).length;
              const trumpetSeeds = (this.store.completedTrumpetStages.get(song.id) ?? []).length;
              const stage = Math.min(5, Math.max(1, completed.length + 1)) as ThroughLineStage;
              return html`
                <div class="emblem-tile">
                  <onpu-prism-emblem
                    .stage=${stage}
                    .rhythmSeeds=${rhythmSeeds}
                    .trumpetSeeds=${trumpetSeeds}
                    .songTitle=${locale === 'ja' ? song.title.ja : song.title.en}
                    .locale=${locale}
                    size="sm"
                    .accentColor=${song.motifColor}
                  ></onpu-prism-emblem>
                  <strong>
                    <onpu-ruby-text
                      .text=${song.title}
                      .locale=${locale}
                      .furigana=${furigana}
                    ></onpu-ruby-text>
                  </strong>
                  <en-badge variant="neutral">${completed.length} / 5 Stages</en-badge>
                </div>
              `;
            })}
          </div>
        </div>

        <!-- FSRS Due Queue Summary -->
        <div>
          <h3 class="section-heading" style="font-size:1.08rem; margin-bottom:8px">
            ${
              locale === 'ja'
                ? `FSRS 復習キュー (${dueQueue.length})`
                : `FSRS Review Queue (${dueQueue.length})`
            }
          </h3>
          <div class="queue-list">
            ${dueQueue.slice(0, 5).map(
              (item) => html`
                <div class="list-row">
                  <div>
                    <strong>
                      <onpu-ruby-text
                        .text=${item.atom.name}
                        .locale=${locale}
                        .furigana=${furigana}
                      ></onpu-ruby-text>
                    </strong>
                    <div class="setting-desc">
                      ${
                        item.atom.pillar === 'rhythm-reading'
                          ? locale === 'ja'
                            ? '読譜・リズム'
                            : 'Rhythm & Reading'
                          : locale === 'ja'
                            ? 'トランペット'
                            : 'Trumpet'
                      }
                      · Stage ${item.atom.stageTier}
                    </div>
                  </div>
                  <en-badge variant=${item.isDue ? 'warning' : 'neutral'}>
                    ${
                      item.isDue
                        ? locale === 'ja'
                          ? '復習しよう'
                          : 'Due'
                        : locale === 'ja'
                          ? '新規'
                          : 'New'
                    }
                  </en-badge>
                </div>
              `,
            )}
          </div>
        </div>

        <!-- Saved Keepsake Takes -->
        <div>
          <h3 class="section-heading" style="font-size:1.08rem; margin-bottom:8px">
            ${locale === 'ja' ? 'キープセイク録音アルバム' : 'Saved Keepsake Takes'}
          </h3>
          ${
            keepsakes.length === 0
              ? html`
                <p class="section-sub">
                  ${
                    locale === 'ja'
                      ? 'まだピン留めされた演奏がないよ。れんしゅう後に「アルバムにピン留め」を押して思い出を残そう！'
                      : 'No keepsakes pinned yet. After a practice take, tap "Pin to Keepsake Album" to save your favorite moments!'
                  }
                </p>
              `
              : html`
                <div class="keepsake-list">
                  ${keepsakes.map(
                    (k) => html`
                      <div class="list-row">
                        <div>
                          <strong>${locale === 'ja' ? k.titleJa : k.titleEn}</strong>
                          <div class="setting-desc">
                            Stage ${k.stage} · ${Math.round(k.accuracyScore * 100)}% ·
                            ${k.createdAt.slice(0, 10)}
                          </div>
                        </div>
                        <div class="transport-actions">
                          ${
                            k.recordingId
                              ? html`
                                <en-button
                                  variant="secondary"
                                  @click=${() => {
                                    if (k.recordingId) {
                                      void this.engine.playSavedRecording(k.recordingId);
                                    }
                                  }}
                                >
                                  ${locale === 'ja' ? '再生' : 'Play'}
                                </en-button>
                              `
                              : nothing
                          }
                          <en-button
                            variant="ghost"
                            @click=${() => {
                              this.store.toggleKeepsakePin(k.id);
                              void this.repo.saveKeepsakes([...this.store.keepsakes]);
                            }}
                          >
                            ${
                              k.pinned
                                ? locale === 'ja'
                                  ? '★ ピン中'
                                  : '★ Pinned'
                                : locale === 'ja'
                                  ? '☆ ピン留め'
                                  : '☆ Pin'
                            }
                          </en-button>
                        </div>
                      </div>
                    `,
                  )}
                </div>
              `
          }
        </div>
      </div>
    `;
  }

  private renderSettingsDialog(locale: Locale) {
    const { concertPitchHz, showConcertBadge } = this.storeView.value;

    return html`
      <en-dialog
        data-testid="settings-dialog"
        label=${locale === 'ja' ? 'せってい・チューニング' : 'Settings & Tuning'}
        .open=${this.settingsOpen}
        @en-change=${(e: Event) => {
          if (e.target !== e.currentTarget) return;
          const detail = (e as CustomEvent<{ open?: boolean; value?: boolean }>).detail;
          const target = e.currentTarget as { open?: boolean } | null;
          this.settingsOpen =
            typeof detail?.open === 'boolean'
              ? detail.open
              : typeof detail?.value === 'boolean'
                ? detail.value
                : Boolean(target?.open);
        }}
      >
        <div class="settings-body">
          <div class="setting-row">
            <div>
              <div class="setting-label">
                ${locale === 'ja' ? '基準ピッチ (A4)' : 'Concert Tuning Reference (A4)'}
              </div>
              <div class="setting-desc">
                ${
                  locale === 'ja'
                    ? '日本の小学校金管・吹奏楽の標準は 442 Hz です'
                    : '442 Hz is standard for Japanese school brass bands'
                }
              </div>
            </div>
            <en-segmented-control
              label="A4 Pitch"
              .value=${String(concertPitchHz)}
              @en-change=${(e: Event) => {
                const v = readEventString(e);
                const next: 442 | 440 = v === '440' ? 440 : 442;
                this.store.concertPitchHz.set(next);
                void this.repo.savePreferences({ concertPitchHz: next });
              }}
            >
              <en-segmented-item value="442">442 Hz</en-segmented-item>
              <en-segmented-item value="440">440 Hz</en-segmented-item>
            </en-segmented-control>
          </div>

          <div class="setting-row">
            <div>
              <div class="setting-label">
                ${locale === 'ja' ? '実音 B♭ バッジ表示' : 'Show Concert B♭ Pitch Badge'}
              </div>
              <div class="setting-desc">
                ${
                  locale === 'ja'
                    ? '「記譜 ド = 実音 B♭」をチューナーに表示します'
                    : 'Displays "Written C = Concert B♭" on the tuner'
                }
              </div>
            </div>
            <en-switch
              .checked=${showConcertBadge}
              @en-change=${(e: Event) => {
                const next = readEventBoolean(e, showConcertBadge);
                this.store.showConcertBadge.set(next);
                void this.repo.savePreferences({ showConcertBadge: next });
              }}
            >
              ${locale === 'ja' ? '表示' : 'Show'}
            </en-switch>
          </div>

          <div class="setting-row">
            <div>
              <div class="setting-label">
                ${locale === 'ja' ? '3回クラップ遅延補正' : '3-Clap Latency Calibration'}
              </div>
              <div class="setting-desc">
                ${
                  this.calibrationStatus ||
                  (locale === 'ja'
                    ? `現在の補正値: ${this.calibratedLatencyMs} ms`
                    : `Current offset: ${this.calibratedLatencyMs} ms`)
                }
              </div>
            </div>
            <en-button variant="secondary" @click=${this.handleRunCalibration}>
              ${locale === 'ja' ? '補正する' : 'Calibrate'}
            </en-button>
          </div>

          <div class="setting-row">
            <div>
              <div class="setting-label">
                ${locale === 'ja' ? 'きろくのバックアップ (.onpu.json)' : 'Backup & Transfer (.onpu.json)'}
              </div>
              <div class="setting-desc">
                ${
                  locale === 'ja'
                    ? '学校のタブレットとお家の端末で練習きろくを移動できます'
                    : 'Move your progress between school tablet and home device'
                }
              </div>
            </div>
            <div class="transport-actions">
              <en-button variant="secondary" @click=${this.handleExportJson}>
                ${locale === 'ja' ? '書き出し' : 'Export'}
              </en-button>
              <en-button variant="secondary" @click=${this.handleImportTrigger}>
                ${locale === 'ja' ? '読み込み' : 'Import'}
              </en-button>
            </div>
          </div>

          <div style="display:flex; justify-content:flex-end;">
            <en-button
              variant="primary"
              @click=${() => {
                this.settingsOpen = false;
              }}
            >
              ${locale === 'ja' ? 'とじる' : 'Close'}
            </en-button>
          </div>
        </div>
      </en-dialog>
    `;
  }

  override render() {
    const { locale, furiganaEnabled: furigana } = this.storeView.value;
    const performing = this.telemetry.phase !== 'idle';

    return html`
      <div class="app-frame" data-performing=${performing ? 'true' : 'false'}>
        ${this.renderHeader(locale, furigana)}

        <main class="main-shell">
          <en-tabs
            class="nav-tabs"
            data-testid="main-tabs"
            label=${locale === 'ja' ? 'メインナビゲーション' : 'Main Navigation'}
            .value=${this.activeTab}
            @en-change=${this.handleTabChange}
          >
            <en-tab slot="tab" value="practice" id="tab-practice">
              ${locale === 'ja' ? 'れんしゅう' : 'Practice Stage'}
            </en-tab>
            <en-tab slot="tab" value="rhythm-studio" id="tab-rhythm-studio">
              ${locale === 'ja' ? '手拍子スタジオ' : 'Rhythm Studio'}
            </en-tab>
            <en-tab slot="tab" value="album" id="tab-album">
              ${locale === 'ja' ? 'きろく＆アルバム' : 'Progress & Album'}
            </en-tab>

            <en-tab-panel slot="panel" value="practice" id="panel-practice">
              ${this.renderPracticeTab(locale, furigana)}
            </en-tab-panel>

            <en-tab-panel slot="panel" value="rhythm-studio" id="panel-rhythm-studio">
              ${this.renderRhythmStudioTab(locale, furigana)}
            </en-tab-panel>

            <en-tab-panel slot="panel" value="album" id="panel-album">
              ${this.renderAlbumTab(locale, furigana)}
            </en-tab-panel>
          </en-tabs>
        </main>

        ${this.renderSettingsDialog(locale)}

        <input
          id="import-onpu-file"
          class="hidden-input"
          type="file"
          accept=".json,.onpu.json,application/json"
          @change=${this.handleImportFileChange}
        />

        ${
          this.toastMessage
            ? html`<div class="toast-banner" role="status">${this.toastMessage}</div>`
            : nothing
        }
      </div>
    `;
  }
}

export function defineOnpuAppShell(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-app-shell')) {
    customElements.define('onpu-app-shell', OnpuAppShell);
  }
}
