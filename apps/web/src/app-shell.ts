import { PRISM_FANFARE_PACK, PRISM_RHYTHM_ETUDES } from '@sakiko/content-prism-fanfare';
import {
  buildDeterministicCoaching,
  buildScoreTimeline,
  type ExerciseSpec,
  type FsrsRating,
  formatStageConcept,
  getInstrumentProfile,
  getStageModalityProfile,
  getValveFingering,
  type InstrumentId,
  isInstrumentId,
  type Locale,
  type PracticeModality,
  type RubyText,
  resolveExerciseCoachTip,
  resolveStageConcepts,
  resolveStageStoryBeat,
  type ScoreTimelineEvent,
  summarizeTakeBreakdown,
  type ThroughLineStage,
  type ValveNumber,
} from '@sakiko/pedagogy';
import {
  createPracticeStore,
  type KeepsakeRecord,
  type LearnerRankInfo,
  type MascotMood,
  type OnpuCoachDismissDetail,
  type OnpuEventSelectDetail,
  type OnpuInstrumentNoteDetail,
  type OnpuIntroInstrumentDetail,
  type OnpuMapLaunchStageDetail,
  type OnpuMapSelectSongDetail,
  type OnpuReviewHearMeasureDetail,
  type OnpuReviewSelectEventDetail,
  type OnpuRhythmPad,
  onpuControlStyles,
  onpuDockStyles,
  onpuSheetStyles,
  onpuTabStyles,
  type PracticeStore,
  renderOnpuAppIcon,
  renderOnpuIcon,
  resolvePrintedEventEvaluation,
  type ScopeFilter,
  SignalWatcherController,
  type SongStarsSummary,
  type StarCount,
  type TakeRewardResult,
  type VictoryNextSuggestion,
} from '@sakiko/ui';
import { css, html, LitElement, nothing } from 'lit';
import { keyed } from 'lit/directives/keyed.js';
import {
  type CompletedTakeResult,
  type LivePracticeTelemetry,
  PracticeSessionEngine,
} from './practice-engine.ts';
import { createPracticeRepository, generateUuidV7, type PracticeRepository } from './repository.ts';

const INTRO_SEEN_STORAGE_KEY = 'sakiko-onpu-intro-seen';
const STAGE_INTROS_SEEN_STORAGE_KEY = 'sakiko-onpu-stage-intros-seen';
const LOCALE_STORAGE_KEY = 'sakiko-onpu-locale';

type ActiveTab = 'quest-map' | 'rhythm-studio' | 'album';
type GordonStep = 1 | 2 | 3 | 4;

interface CustomChangeEvent<T = unknown> extends Event {
  detail?: { proposed?: T; value?: T; checked?: boolean; pressed?: boolean; open?: boolean };
}

interface SongEmblemSummary {
  readonly completedCount: number;
  readonly rhythmSeeds: number;
  readonly trumpetSeeds: number;
  readonly stage: ThroughLineStage;
}

function deriveSyllableForEvent(ev: ScoreTimelineEvent, locale: Locale): string {
  if (ev.kind === 'rest') {
    if (locale === 'ja') {
      return ev.durationBeats >= 2 ? 'ウンウン' : 'ウン';
    }
    return 'shh';
  }

  if (ev.isTiedContinuation) {
    return locale === 'ja' ? 'ー' : '-';
  }

  if (locale === 'ja') {
    if (ev.tuplet) return 'タ';
    if (ev.durationBeats >= 3.5) return 'ターーーー';
    if (ev.durationBeats >= 2.75) return 'ターーー';
    if (ev.durationBeats >= 1.75) return 'ターー';
    if (ev.durationBeats >= 1.25) return 'ター';
    if (ev.durationBeats >= 0.75) return 'タン';
    if (ev.durationBeats >= 0.35) return 'タ';
    return 'チ';
  }

  const beatNum = Math.floor(ev.beatInMeasure) + 1;
  const frac = ev.beatInMeasure - Math.floor(ev.beatInMeasure);
  if (ev.tuplet) {
    if (frac < 0.08) return String(beatNum);
    return frac < 0.5 ? 'trip' : 'let';
  }
  if (frac >= 0.4 && frac <= 0.6) return '&';
  if (frac >= 0.18 && frac < 0.4) return 'e';
  if (frac > 0.6) return 'a';
  return String(beatNum);
}

/**
 * Derive a rhythm syllable (`ja`) or beat count (`en`) for every notated event
 * across the entire score timeline so bars 3–4 always render complete syllables
 * alongside bars 1–2. Preserves authored arrays when they already cover all events.
 */
export function deriveRhythmSyllablesForExercise(exercise: ExerciseSpec, locale: Locale): string[] {
  const timeline = buildScoreTimeline(exercise.scoreHtml, {
    tempoBpm: exercise.tempoBpm,
    transposeSemitones: exercise.transposeSemitones,
  });

  // Deduplicate repeated passes so indices align 1-to-1 with engraved <music-staff> events
  const notatedEvents: ScoreTimelineEvent[] = [];
  const seen = new Set<string>();
  for (const ev of timeline) {
    const key = `${ev.measureIndex}:${ev.beatInMeasure.toFixed(4)}:${ev.kind}`;
    if (seen.has(key)) continue;
    seen.add(key);
    notatedEvents.push(ev);
  }

  const authored = locale === 'ja' ? exercise.rhythmSyllablesJa : exercise.rhythmCountsEn;
  if (authored && authored.length >= notatedEvents.length && notatedEvents.length > 0) {
    return authored.slice(0, notatedEvents.length);
  }

  return notatedEvents.map((ev) => deriveSyllableForEvent(ev, locale));
}

function readEventString(e: Event): string | null {
  const ce = e as CustomChangeEvent<string | readonly string[]> & {
    detail?: { proposed?: string | readonly string[] };
  };
  const proposed = ce.detail?.proposed;
  if (typeof proposed === 'string') return proposed;
  if (Array.isArray(proposed) && typeof proposed[0] === 'string') return proposed[0];
  const val = ce.detail?.value;
  if (typeof val === 'string') return val;
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
  const target = e.currentTarget as { value?: unknown } | null;
  if (typeof target?.value === 'string') return target.value;
  if (Array.isArray(target?.value) && typeof target.value[0] === 'string') return target.value[0];
  return null;
}

function readEventBoolean(e: Event, fallback: boolean): boolean {
  const ce = e as CustomChangeEvent<boolean>;
  if (typeof ce.detail?.proposed === 'boolean') return ce.detail.proposed;
  if (typeof ce.detail?.value === 'boolean') return ce.detail.value;
  if (typeof ce.detail?.checked === 'boolean') return ce.detail.checked;
  if (typeof ce.detail?.pressed === 'boolean') return ce.detail.pressed;
  if (typeof ce.detail?.open === 'boolean') return ce.detail.open;
  const target = e.currentTarget as { checked?: unknown; pressed?: unknown; open?: unknown } | null;
  if (typeof target?.checked === 'boolean') return target.checked;
  if (typeof target?.pressed === 'boolean') return target.pressed;
  if (typeof target?.open === 'boolean') return target.open;
  return !fallback;
}

/**
 * Accept an En Reve cancelable `en-change` proposal synchronously through the
 * component's authoritative public property setter.
 */
function acceptPropertyChange<T>(
  e: Event,
  property: 'value' | 'checked' | 'pressed' | 'open',
  decide: (proposed: T) => T | undefined,
): void {
  if (
    e.target !== e.currentTarget ||
    e.type !== 'en-change' ||
    !e.cancelable ||
    e.defaultPrevented
  ) {
    return;
  }
  const detail = (e as CustomChangeEvent<T>).detail;
  const proposed =
    detail?.proposed !== undefined
      ? detail.proposed
      : detail?.value !== undefined
        ? detail.value
        : undefined;
  if (proposed === undefined) return;
  e.preventDefault();
  const accepted = decide(proposed);
  if (accepted !== undefined) {
    (e.currentTarget as unknown as Record<string, unknown>)[property] = accepted;
  }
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

const DOJO_HEADING_RUBY: RubyText = {
  ja: 'れんしゅう',
  jaRuby: [{ text: 'れんしゅう' }],
  en: 'Practice',
};

const ALBUM_HEADING_RUBY: RubyText = {
  ja: 'アルバム',
  jaRuby: [{ text: 'アルバム' }],
  en: 'Album',
};

const LISTEN_PIP_MSG_RUBY: RubyText = {
  ja: 'お手本のリズムとメロディをよくきいて、頭の中でいっしょに歌ってみよう！',
  jaRuby: [
    { text: 'お手本', rt: 'おてほん' },
    { text: 'のリズムとメロディをよくきいて、' },
    { text: '頭', rt: 'あたま' },
    { text: 'の' },
    { text: '中', rt: 'なか' },
    { text: 'でいっしょに' },
    { text: '歌', rt: 'うた' },
    { text: 'ってみよう！' },
  ],
  en: 'Listen closely to the groove and sing the rhythm inside your head!',
};

const FEVER_PIP_MSG_RUBY: RubyText = {
  ja: 'プリズム・フィーバー！そのままキラキラの拍にのっていこう！',
  jaRuby: [
    { text: 'プリズム・フィーバー！そのままキラキラの' },
    { text: '拍', rt: 'はく' },
    { text: 'にのっていこう！' },
  ],
  en: 'PRISM FEVER! Keep sparkling right on the beat!',
};

const REST_PIP_MSG_RUBY: RubyText = {
  ja: 'おやすみ（休符）は「ウン」と心で数えてガマンだよ！つぎの拍で復活しよう！',
  jaRuby: [
    { text: 'おやすみ（' },
    { text: '休符', rt: 'きゅうふ' },
    { text: '）は「ウン」と' },
    { text: '心', rt: 'こころ' },
    { text: 'で' },
    { text: '数', rt: 'かぞ' },
    { text: 'えてガマンだよ！つぎの' },
    { text: '拍', rt: 'はく' },
    { text: 'で' },
    { text: '復活', rt: 'ふっかつ' },
    { text: 'しよう！' },
  ],
  en: 'Freeze silently on rests — count "shh" in your head and jump right back in!',
};

const PLAYING_PIP_MSG_RUBY: RubyText = {
  ja: 'いいちょうし！拍のまんなかをねらってコンボをつなげよう！',
  jaRuby: [
    { text: 'いいちょうし！' },
    { text: '拍', rt: 'はく' },
    { text: 'のまんなかをねらってコンボをつなげよう！' },
  ],
  en: 'Awesome groove! Aim right for the center of each beat to chain your combo!',
};

/**
 * Root application shell `<onpu-app-shell>` for `sakiko-no-onpu`.
 * Precure × Angry Birds × Duolingo musical adventure built with Lit SSR + DSD,
 * `@sakiko/ui` Signals & components, `@en-reve/elements`, `@sakiko/pedagogy`,
 * `@sakiko/audio`, and `@sakiko/content-prism-fanfare`.
 */
export class OnpuAppShell extends LitElement {
  static override properties = {
    initialLocale: { type: String, attribute: 'initial-locale' },
    activeTab: { state: true },
    inStage: { state: true },
    gordonStep: { state: true },
    useMicInClapMode: { state: true },
    previewSoundEnabled: { state: true },
    sfxEnabled: { state: true },
    audioLevels: { state: true },
    settingsOpen: { state: true },
    introOpen: { state: true },
    stageIntroOpen: { state: true },
    pressedValves: { state: true },
    telemetry: { state: true },
    lastTake: { state: true },
    lastTakeReward: { state: true },
    resultsPopoverOpen: { state: true },
    selectedReviewEventIndex: { state: true },
    playingMeasureReview: { state: true },
    playingSavedTake: { state: true },
    retryCount: { state: true },
    calibratedLatencyMs: { state: true },
    calibrationStatus: { state: true },
    toastMessage: { state: true },
    swUpdateAvailable: { state: true },
    isMobileViewport: { state: true },
  };

  declare initialLocale: Locale;
  declare activeTab: ActiveTab;
  declare inStage: boolean;
  declare gordonStep: GordonStep;
  declare useMicInClapMode: boolean;
  declare previewSoundEnabled: boolean;
  declare sfxEnabled: boolean;
  declare audioLevels: {
    readonly playback: number;
    readonly backing: number;
    readonly metronome: number;
    readonly sfx: number;
  };
  declare settingsOpen: boolean;
  declare introOpen: boolean;
  declare stageIntroOpen: boolean;
  declare pressedValves: readonly ValveNumber[];
  declare lastTake: CompletedTakeResult | null;
  declare lastTakeReward: TakeRewardResult | null;
  declare resultsPopoverOpen: boolean;
  declare selectedReviewEventIndex: number | null;
  declare playingMeasureReview: boolean;
  declare playingSavedTake: boolean;
  declare retryCount: number;
  declare calibratedLatencyMs: number;
  declare calibrationStatus: string;
  declare toastMessage: string;
  declare swUpdateAvailable: boolean;
  declare isMobileViewport: boolean;
  private mobileMediaQuery: MediaQueryList | null = null;
  private readonly handleMobileMediaChange = (event: MediaQueryListEvent): void => {
    this.isMobileViewport = event.matches;
  };
  declare telemetry: LivePracticeTelemetry;

  private store: PracticeStore;
  private readonly storeView: SignalWatcherController<{
    locale: Locale;
    instrument: InstrumentId;
    furiganaEnabled: boolean;
    concertPitchHz: 442 | 440;
    showConcertBadge: boolean;
    showFingerings: boolean;
    showRhythmSyllables: boolean;
    showPlayhead: boolean;
    metronomeEnabled: boolean;
    metronomeFlashEnabled: boolean;
    dismissedTipIds: readonly string[];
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
    totalStars: number;
    maxStars: number;
    prismXp: number;
    dailyXp: number;
    dailyXpGoal: number;
    dailyGoalPercent: number;
    streakDays: number;
    learnerRank: LearnerRankInfo;
    songStarsMap: Record<string, SongStarsSummary>;
    unlockedStagesMap: Record<string, ThroughLineStage>;
    unlockedWorldsMap: Record<string, boolean>;
    etudeStarsMap: Record<string, StarCount>;
    songEmblemsMap: Record<string, SongEmblemSummary>;
    keepsakes: readonly KeepsakeRecord[];
  }>;
  private readonly repo: PracticeRepository;
  private readonly engine: PracticeSessionEngine;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private swApplyUpdate: (() => void) | null = null;
  private spaceClapHeld = false;
  private seenStageIntros = new Set<string>();
  private lastStageIntroKey: string | null = null;

  constructor() {
    super();
    this.initialLocale = 'ja';
    this.activeTab = 'quest-map';
    this.inStage = false;
    this.gordonStep = 1;
    this.useMicInClapMode = true;
    this.previewSoundEnabled = true;
    this.sfxEnabled = true;
    this.audioLevels = { playback: 1, backing: 1, metronome: 1, sfx: 1 };
    this.settingsOpen = false;
    this.swUpdateAvailable = false;
    this.isMobileViewport = false;
    this.introOpen = false;
    this.stageIntroOpen = false;
    this.pressedValves = [];
    this.lastTake = null;
    this.lastTakeReward = null;
    this.resultsPopoverOpen = false;
    this.selectedReviewEventIndex = null;
    this.playingMeasureReview = false;
    this.playingSavedTake = false;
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
      comboCount: 0,
      maxCombo: 0,
      feverActive: false,
      playingMeasureIndex: null,
      playingRecordingId: null,
      metronomePulse: false,
      metronomeDownbeat: false,
    };
    this.store = createPracticeStore(PRISM_FANFARE_PACK, {
      initialLocale: this.initialLocale,
    });
    this.storeView = new SignalWatcherController(this, () => {
      const songStarsMap: Record<string, SongStarsSummary> = {};
      const unlockedStagesMap: Record<string, ThroughLineStage> = {};
      const songEmblemsMap: Record<string, SongEmblemSummary> = {};

      for (const song of this.store.pack.throughLines) {
        const stars = this.store.getSongStars(song.id);
        songStarsMap[song.id] = stars;
        const completed = this.store.completedStages.get(song.id) ?? [];
        const rhythmList = this.store.completedRhythmStages.get(song.id) ?? [];
        const trumpetList = this.store.completedTrumpetStages.get(song.id) ?? [];
        const unlocked = this.store.getUnlockedStage(song.id);
        unlockedStagesMap[song.id] = unlocked;
        songEmblemsMap[song.id] = {
          completedCount: completed.length,
          rhythmSeeds: Math.min(5, rhythmList.length),
          trumpetSeeds: Math.min(5, trumpetList.length),
          stage: unlocked,
        };
      }

      const etudeStarsMap: Record<string, StarCount> = {};
      for (const etude of PRISM_RHYTHM_ETUDES) {
        etudeStarsMap[etude.id] = this.store.etudeStars.get(etude.id) ?? 0;
      }

      return {
        locale: this.store.locale.get(),
        instrument: this.store.instrument.get(),
        furiganaEnabled: this.store.furiganaEnabled.get(),
        concertPitchHz: this.store.concertPitchHz.get(),
        showConcertBadge: this.store.showConcertBadge.get(),
        showFingerings: this.store.showFingerings.get(),
        showRhythmSyllables: this.store.showRhythmSyllables.get(),
        showPlayhead: this.store.showPlayhead.get(),
        metronomeEnabled: this.store.metronomeEnabled.get(),
        metronomeFlashEnabled: this.store.metronomeFlashEnabled.get(),
        dismissedTipIds: [...this.store.dismissedTipIds],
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
        totalStars: this.store.totalStars.get(),
        maxStars: this.store.maxStars.get(),
        prismXp: this.store.prismXp.get(),
        dailyXp: this.store.dailyXp.get(),
        dailyXpGoal: this.store.dailyXpGoal.get(),
        dailyGoalPercent: this.store.dailyGoalPercent.get(),
        streakDays: this.store.streakDays.get(),
        learnerRank: this.store.learnerRank.get(),
        songStarsMap,
        unlockedStagesMap,
        unlockedWorldsMap: this.store.unlockedWorlds.get(),
        etudeStarsMap,
        songEmblemsMap,
        keepsakes: [...this.store.keepsakes],
      };
    });
    this.repo = createPracticeRepository();
    this.engine = new PracticeSessionEngine(
      (next) => {
        this.telemetry = next;
        this.playingMeasureReview = next.playingMeasureIndex !== null && next.phase === 'listening';
        this.playingSavedTake =
          next.playingRecordingId !== null &&
          next.playingRecordingId === this.lastTake?.recordingId;
      },
      (result) => {
        void this.handleCompletedTake(result);
      },
    );
  }

  static override styles = [
    onpuControlStyles,
    onpuDockStyles,
    onpuSheetStyles,
    onpuTabStyles,
    css`
    :host {
      display: block;
      min-height: 100dvh;
      color: var(--onpu-ink, #3d2638);
      background: transparent;
      font-family: var(--onpu-font-sans, 'Zen Maru Gothic', system-ui, sans-serif);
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
      overflow-x: clip;
      display: flex;
      flex-direction: column;
      --onpu-sticky-top: calc(74px + env(safe-area-inset-top, 0px));
    }

    .app-frame[data-performing='true'] {
      overscroll-behavior: none;
    }

    .app-frame[data-in-stage='true'] {
      height: 100dvh;
      overflow: hidden;
    }

    /* ============================================================
     * Precure Lavender-Brick Header + Perforated Scalloped Ribbon
     * ============================================================ */
    .top-header {
      position: sticky;
      top: 0;
      z-index: 25;
      padding-top: env(safe-area-inset-top, 0px);
      background-color: var(--onpu-brick-lavender, #f7f1ff);
      background-image:
        linear-gradient(180deg, rgba(255, 255, 255, 0.72) 0%, rgba(247, 241, 255, 0.92) 55%, rgba(255, 236, 246, 0.94) 100%),
        repeating-linear-gradient(
          0deg,
          transparent 0px,
          transparent 19px,
          rgba(142, 86, 242, 0.11) 19px,
          rgba(142, 86, 242, 0.11) 20px
        ),
        repeating-linear-gradient(
          90deg,
          transparent 0px,
          transparent 43px,
          rgba(142, 86, 242, 0.09) 43px,
          rgba(142, 86, 242, 0.09) 44px
        );
      backdrop-filter: blur(10px);
      border-bottom: 2px solid var(--onpu-border, #f2d8e6);
      box-shadow: 0 4px 16px rgba(105, 48, 195, 0.08);
    }

    /* Perforated scalloped pastel-pink lace trim (Precure signature!) */
    .scallop-ribbon {
      position: relative;
      height: 14px;
      width: 100%;
      background-color: #f54ea2;
      background-image:
        linear-gradient(90deg, #ff72b6 0%, #f54ea2 32%, #a26ef8 68%, #47c9f0 100%);
      overflow: hidden;
    }

    .scallop-ribbon::before {
      content: '';
      position: absolute;
      inset-inline: 0;
      top: 3px;
      height: 4px;
      background-image: radial-gradient(circle, rgba(255, 255, 255, 0.92) 1.6px, transparent 2px);
      background-size: 16px 4px;
      background-repeat: repeat-x;
    }

    .scallop-ribbon::after {
      content: '';
      position: absolute;
      inset-inline: 0;
      bottom: -5px;
      height: 10px;
      background-image: radial-gradient(circle at 8px 10px, #f7f1ff 6px, transparent 6.6px);
      background-size: 16px 10px;
      background-repeat: repeat-x;
    }

    .control-bar,
    .arena-strip,
    .candy-play-deck,
    .assist-drawer,
    .spotlight-card,
    en-segmented-control,
    en-button,
    en-toggle-button,
    button {
      scroll-margin-top: calc(96px + env(safe-area-inset-top, 0px));
    }

    /* Compact segmented controls: keep legend accessible for screen readers with 0px visual shift */
    .compact-segmented::part(label) {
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

    .compact-segmented::part(field) {
      position: relative;
      margin: 0;
      padding: 0;
      gap: 0;
    }

    .header-inner {
      max-width: 1200px;
      margin-inline: auto;
      min-height: 60px;
      padding-block: 7px 9px;
      padding-left: max(16px, env(safe-area-inset-left, 0px));
      padding-right: max(16px, env(safe-area-inset-right, 0px));
      display: grid;
      grid-template-columns: minmax(175px, 210px) 1fr auto;
      align-items: center;
      gap: 10px;
    }

    .brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      min-height: 58px;
    }

    .brand-emblem {
      width: 40px;
      height: 40px;
      flex-shrink: 0;
      display: grid;
      place-items: center;
      border-radius: 14px;
      border: 2px solid #ffffff;
      background: linear-gradient(135deg, #f54ea2 0%, #8e56f2 55%, #16b8e5 100%);
      color: #fff6b8;
      box-shadow:
        0 3px 0 rgba(196, 29, 114, 0.45),
        0 6px 14px rgba(142, 86, 242, 0.24);
    }

    .brand-copy {
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 2px;
      min-width: 0;
    }

    .brand-title {
      margin: 0;
      min-height: 36px;
      display: flex;
      align-items: flex-end;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 1.2rem;
      font-weight: 900;
      letter-spacing: -0.01em;
      color: var(--onpu-ink, #3d2638);
      line-height: 1.15;
      white-space: nowrap;
      text-shadow: var(--onpu-sticker-shadow);
    }

    .brand-sub-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      align-self: flex-start;
      padding: 1px 8px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-rainbow-pill);
      color: var(--onpu-ink-on-rainbow, #3d2638);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.66rem;
      font-weight: 900;
      letter-spacing: 0.05em;
      white-space: nowrap;
    }

    /* Compact Adventure HUD Bar */
    .adventure-hud {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-width: 0;
    }

    .hud-pill {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      min-height: 32px;
      padding: 3px 10px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-pill-bg, #ffffff);
      border: 1.5px solid var(--onpu-border, #f2d8e6);
      box-shadow: 0 2px 0 rgba(105, 48, 195, 0.12);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.76rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      color: var(--onpu-ink, #3d2638);
      white-space: nowrap;
    }

    .hud-pill-btn {
      cursor: pointer;
      touch-action: manipulation;
      transition:
        transform var(--onpu-duration-instant, 90ms) var(--onpu-ease-out),
        filter var(--onpu-duration-instant, 90ms) ease-out;
    }

    .hud-pill-btn:active {
      transform: translateY(1px) scale(0.97);
    }

    .hud-pill-btn:focus-visible {
      outline: 2px solid var(--onpu-focus, #fff4fa);
      box-shadow: 0 0 0 2px var(--onpu-focus-gap, #1c1228);
      outline-offset: 2px;
    }

    @media (hover: hover) and (pointer: fine) {
      .hud-pill-btn:hover {
        filter: brightness(0.98);
        transform: translateY(-1px);
      }
    }

    .hud-pill[data-kind='streak'] {
      min-width: 56px;
      background: #fff6f2;
      border-color: #f6b69d;
      color: #a62c1c;
    }

    .hud-pill[data-kind='stars'] {
      min-width: 82px;
      background: var(--onpu-brick-buttercream, #fff8e6);
      border-color: #e6ba53;
      color: #7c5200;
    }

    .hud-pill[data-kind='xp'] {
      min-width: 128px;
      background: #eefbff;
      border-color: #93daf0;
      color: #08617e;
      gap: 6px;
    }

    .hud-pill[data-kind='rank'] {
      min-width: 132px;
      background: var(--onpu-lace-pink, #ffe8f3);
      border-color: #f3a4cd;
      color: #9f155b;
    }

    .hud-xp-mini {
      display: inline-block;
      width: 32px;
      height: 6px;
      border-radius: 9999px;
      background: rgba(10, 122, 158, 0.18);
      overflow: hidden;
    }

    .hud-xp-fill {
      display: block;
      height: 100%;
      border-radius: inherit;
      background: linear-gradient(90deg, #16b8e5 0%, #8e56f2 100%);
      transition: width var(--onpu-duration-fast, 160ms) var(--onpu-ease-out);
    }

    .header-controls {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 8px;
      flex-shrink: 0;
    }

    .lang-toggle {
      width: 156px;
      flex-shrink: 0;
    }

    .settings-btn {
      flex-shrink: 0;
    }

    .rank-short {
      display: none;
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
      border: 0;
    }

    @media (max-width: 1040px) {
      .header-inner {
        grid-template-columns: minmax(0, 1fr) auto;
        grid-template-rows: auto auto;
        align-items: center;
        gap: 6px 10px;
      }

      .brand {
        grid-column: 1;
        grid-row: 1;
        min-height: 44px;
      }

      .header-controls {
        grid-column: 2;
        grid-row: 1;
        justify-content: flex-end;
        align-self: center;
        min-height: 40px;
      }

      .adventure-hud {
        grid-column: 1 / -1;
        grid-row: 2;
        justify-content: flex-start;
        flex-wrap: nowrap;
      }
    }

    @media (max-width: 680px) {
      .header-inner {
        padding-block: 5px 7px;
        padding-inline: 10px;
        gap: 5px 8px;
      }

      .brand {
        gap: 8px;
        min-height: 36px;
      }

      .brand-emblem {
        width: 34px;
        height: 34px;
        border-radius: 11px;
      }

      .brand-title {
        min-height: 24px;
        font-size: 1.04rem;
      }

      .brand-sub-pill {
        font-size: 0.6rem;
        padding: 1px 6px;
      }

      .adventure-hud {
        gap: 4px;
        flex-wrap: nowrap;
        overflow-x: auto;
        scrollbar-width: none;
      }

      .adventure-hud::-webkit-scrollbar {
        display: none;
      }

      .hud-pill {
        min-height: 26px;
        padding: 2px 7px;
        gap: 4px;
        font-size: 0.7rem;
      }

      .hud-pill[data-kind='streak'],
      .hud-pill[data-kind='stars'],
      .hud-pill[data-kind='xp'],
      .hud-pill[data-kind='rank'] {
        min-width: 0;
      }

      .hud-xp-mini {
        display: none;
      }

      .rank-full {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }

      .rank-short {
        display: inline;
      }
    }

    @media (max-width: 1040px) {
      .app-frame {
        --onpu-sticky-top: calc(108px + env(safe-area-inset-top, 0px));
      }
    }

    @media (max-width: 680px) {
      .app-frame {
        --onpu-sticky-top: calc(95px + env(safe-area-inset-top, 0px));
      }
    }

    /* ============================================================
     * Main Shell & 3 Joyful Precure Tabs (Page-level Document Scroll)
     * ============================================================ */
    .main-shell {
      flex: 1;
      width: 100%;
      max-width: 1200px;
      margin-inline: auto;
      padding-top: 6px;
      padding-bottom: calc(24px + env(safe-area-inset-bottom, 0px));
      padding-left: max(14px, env(safe-area-inset-left, 0px));
      padding-right: max(14px, env(safe-area-inset-right, 0px));
      display: flex;
      flex-direction: column;
    }

    .nav-tabs {
      flex: 1;
      width: 100%;
      max-width: 100%;
      display: flex;
      flex-direction: column;
      --en-tab-selected-background: transparent;
      --en-tab-selected-color: var(--onpu-rhythm, #c41d72);
      --en-tab-indicator-color: transparent;
      --en-tab-hover-background: color-mix(in oklab, var(--onpu-ink, #3d2638) 6%, transparent);
      --en-tab-hover-color: var(--onpu-rhythm, #c41d72);
      --en-tab-pressed-scale: 0.96;
      --en-color-line: transparent;
    }

    :host([data-theme='dark']) .nav-tabs {
      --en-tab-selected-color: #ff6db8;
      --en-tab-hover-color: #ff8dc8;
    }

    .nav-tabs::part(base) {
      display: flex;
      flex-direction: column;
      flex: 1;
    }

    .nav-tabs::part(tab-list) {
      flex-shrink: 0;
      justify-content: center;
      gap: 6px;
      border-bottom: 1px solid var(--onpu-line, rgba(61, 38, 56, 0.12));
      padding-bottom: 4px;
    }

    .nav-tabs::part(panels) {
      flex: 1;
      overflow: visible;
    }

    .nav-tabs en-tab-panel {
      display: block;
    }

    .nav-tabs en-tab {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-weight: 800;
      border-radius: 9999px;
      color: var(--onpu-ink-muted, #6b5066);
      --en-tab-background: transparent;
      --en-tab-border-color: transparent;
      --en-tab-color: var(--onpu-ink-muted, #6b5066);
      --en-tab-selected-background: transparent;
      --en-tab-selected-border-color: transparent;
    }

    .nav-tabs en-tab:not([selected]) .tab-icon {
      opacity: 0.62;
      filter: saturate(0.45);
      transition: opacity var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out),
        filter var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out);
    }

    .nav-tabs en-tab[selected] .tab-icon {
      opacity: 1;
      filter: none;
    }

    .tab-label {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      white-space: nowrap;
      line-height: 1.1;
    }

    .tab-icon {
      display: block;
      flex-shrink: 0;
    }

    .tab-content {
      padding-top: 10px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-width: 0;
    }

    /* Stage-matched translucent Map dock anchored to the shared circular jewel Play orb */
    .map-dock {
      position: fixed;
      left: 50%;
      transform: translateX(-50%);
      bottom: calc(14px + env(safe-area-inset-bottom, 0px));
      z-index: 25;
      width: min(calc(100% - 32px), 720px);
      margin: 0;
      padding: 8px 20px;
      height: 68px;
      box-sizing: border-box;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-surface-translucent, rgba(38, 24, 51, 0.82));
      backdrop-filter: blur(20px) saturate(180%);
      -webkit-backdrop-filter: blur(20px) saturate(180%);
      box-shadow:
        inset 0 1px 0 var(--onpu-line, rgba(255, 220, 240, 0.14)),
        0 14px 36px rgba(0, 0, 0, 0.28);
      display: grid;
      grid-template-columns: minmax(0, 1fr) var(--onpu-orb-size, 96px) minmax(0, 1fr);
      align-items: center;
      gap: 14px;
      --onpu-orb-size: 96px;
    }

    .map-dock-title {
      font-family: var(--onpu-font-display, system-ui, sans-serif);
      font-size: 0.95rem;
      font-weight: 800;
      color: var(--onpu-ink);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      min-width: 0;
    }

    .map-dock-stars {
      display: inline-flex;
      align-items: center;
      justify-content: flex-end;
      gap: 5px;
      font-size: 0.86rem;
      font-weight: 800;
      color: var(--onpu-ink-muted);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .map-dock-orb {
      position: relative;
      justify-self: center;
      align-self: stretch;
      width: var(--onpu-orb-size, 96px);
      line-height: 1;
    }

    .map-dock-orb onpu-jewel-button {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
    }

    .map-dock-orb-label {
      font-size: 0.88rem;
      font-weight: 900;
      letter-spacing: 0.01em;
    }

    .onpu-row-group {
      background: var(--onpu-sheet, #ffffff);
      border-radius: var(--onpu-radius-md, 18px);
      border: 1px solid var(--onpu-line, rgba(61, 38, 56, 0.12));
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .onpu-row-group onpu-row + onpu-row {
      border-top: 1px solid var(--onpu-line, rgba(61, 38, 56, 0.12));
    }

    .etude-order-badge {
      width: 36px;
      height: 36px;
      border-radius: var(--onpu-radius-sm, 12px);
      background: var(--onpu-sunken, #f3e6ef);
      color: var(--onpu-rhythm, #c41d72);
      display: inline-grid;
      place-items: center;
      font-family: var(--onpu-font-display, system-ui, sans-serif);
      font-size: 0.95rem;
      font-weight: 900;
      font-variant-numeric: tabular-nums;
      flex-shrink: 0;
    }

    .review-glyph {
      width: 36px;
      height: 36px;
      border-radius: var(--onpu-radius-sm, 12px);
      background: var(--onpu-sunken, #f3e6ef);
      display: inline-grid;
      place-items: center;
      flex-shrink: 0;
    }

    @media (max-width: 680px) {
      .scallop-ribbon {
        height: 8px;
      }

      .main-shell {
        padding-top: 2px;
        padding-bottom: calc(168px + env(safe-area-inset-bottom, 0px));
        padding-left: max(8px, env(safe-area-inset-left, 0px));
        padding-right: max(8px, env(safe-area-inset-right, 0px));
      }

      .nav-tabs::part(tab-list) {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 40;
        height: calc(66px + env(safe-area-inset-bottom, 0px));
        box-sizing: border-box;
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        align-items: center;
        gap: 0;
        padding: 6px 6px max(8px, env(safe-area-inset-bottom, 0px));
        background: var(--onpu-surface-translucent, rgba(38, 24, 51, 0.88));
        backdrop-filter: blur(24px) saturate(180%);
        -webkit-backdrop-filter: blur(24px) saturate(180%);
        box-shadow: inset 0 1px 0 var(--onpu-line, rgba(255, 220, 240, 0.12));
        border-bottom: 0;
      }

      .nav-tabs en-tab {
        font-size: 0.72rem;
        justify-content: center;
        border-radius: 12px;
        padding: 4px 2px;
        min-height: 48px;
      }

      .map-dock {
        left: 0;
        right: 0;
        transform: none;
        width: auto;
        max-width: none;
        bottom: calc(66px + env(safe-area-inset-bottom, 0px));
        height: 60px;
        padding: 8px 16px 12px;
        border-radius: 22px 22px 0 0;
        box-shadow:
          inset 0 1px 0 var(--onpu-line, rgba(255, 220, 240, 0.14)),
          0 -8px 28px rgba(0, 0, 0, 0.18);
        gap: 10px;
        --onpu-orb-size: 90px;
      }

      .map-dock-orb-label {
        font-size: 0.8rem;
      }

      .tab-content {
        padding-top: 6px;
        gap: 8px;
      }

      .tab-label {
        flex-direction: column;
        justify-content: center;
        gap: 4px;
        font-size: 0.72rem;
        font-weight: 800;
      }

      .tab-icon {
        width: 24px;
        height: 24px;
      }
    }

    /* ============================================================
     * Shared 3D Glossy Candy CTA Buttons (WCAG AA >= 4.9:1)
     * ============================================================ */
    .candy-btn {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      min-height: 48px;
      padding: 10px 20px;
      border-radius: var(--onpu-radius-pill, 9999px);
      border: 2px solid rgba(255, 255, 255, 0.72);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.96rem;
      font-weight: 900;
      letter-spacing: 0.01em;
      cursor: pointer;
      touch-action: manipulation;
      user-select: none;
      -webkit-user-select: none;
      text-decoration: none;
      overflow: hidden;
      transition:
        transform var(--onpu-duration-instant, 90ms) var(--onpu-ease-out),
        box-shadow var(--onpu-duration-instant, 90ms) ease-out,
        filter var(--onpu-duration-instant, 90ms) ease-out;
    }

    .candy-btn::before {
      content: '';
      position: absolute;
      top: 3px;
      left: 14px;
      right: 14px;
      height: 36%;
      border-radius: 9999px;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.34) 0%, rgba(255, 255, 255, 0) 100%);
      pointer-events: none;
    }

    .candy-btn:active:not(:disabled) {
      transform: translateY(3px) scale(0.96);
    }

    .candy-btn:focus-visible {
      outline: 2px solid var(--onpu-focus, #fff4fa);
      box-shadow: 0 0 0 2px var(--onpu-focus-gap, #1c1228);
      outline-offset: 3px;
    }

    .candy-btn:disabled {
      opacity: 0.48;
      cursor: not-allowed;
      box-shadow: none;
    }

    .candy-btn-primary {
      background-color: #c41d72;
      background-image: linear-gradient(180deg, #d8247e 0%, #c41d72 52%, #7d36d6 100%);
      color: #ffffff;
      box-shadow:
        0 5px 0 #7b1450,
        0 10px 22px rgba(196, 29, 114, 0.28);
    }

    .candy-btn-primary:active:not(:disabled) {
      box-shadow: 0 2px 0 #7b1450;
    }

    .candy-btn-cyan {
      background-color: #0a7a9e;
      background-image: linear-gradient(180deg, #0d8db8 0%, #0a7a9e 100%);
      color: #ffffff;
      box-shadow:
        0 5px 0 #065069,
        0 8px 18px rgba(10, 122, 158, 0.24);
    }

    .candy-btn-cyan:active:not(:disabled) {
      box-shadow: 0 2px 0 #065069;
    }

    .candy-btn-mint {
      background-color: #0e7d52;
      background-image: linear-gradient(180deg, #118e5e 0%, #0e7d52 100%);
      color: #ffffff;
      box-shadow:
        0 5px 0 #095236,
        0 8px 18px rgba(14, 125, 82, 0.26);
    }

    .candy-btn-mint:active:not(:disabled) {
      box-shadow: 0 2px 0 #095236;
    }

    .take-status-pill {
      cursor: default;
      pointer-events: none;
      box-shadow: 0 3px 0 #095236;
      animation: take-status-pulse 1.6s ease-in-out infinite;
    }

    @keyframes take-status-pulse {
      0%,
      100% {
        filter: brightness(1);
      }
      50% {
        filter: brightness(1.12);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .take-status-pill {
        animation: none;
      }
    }

    .candy-btn-ghost {
      background-color: var(--onpu-pill-bg, #ffffff);
      background-image: var(--onpu-card-gradient, linear-gradient(180deg, #ffffff 0%, #fdf6fc 100%));
      color: var(--onpu-ink, #3d2638);
      border-color: var(--onpu-border, #f2d8e6);
      box-shadow: 0 4px 0 rgba(142, 86, 242, 0.22);
    }

    .candy-btn-ghost:active:not(:disabled) {
      box-shadow: 0 1px 0 rgba(142, 86, 242, 0.22);
    }

    .candy-btn-hero {
      width: 100%;
      min-height: 56px;
      font-size: 1.08rem;
      padding: 12px 24px;
    }

    @media (hover: hover) and (pointer: fine) {
      .candy-btn:hover:not(:disabled) {
        filter: brightness(1.04);
        transform: translateY(-1px);
      }
    }

    /* ============================================================
     * Tab 1: Quest Map (ぼうけんマップ)
     * ============================================================ */
    .quest-route-strip {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-end;
      gap: 8px;
    }

    .quest-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 14px;
      align-items: start;
      width: 100%;
    }

    /* Right Spotlight Card: Gold-double-framed Precure parchment */
    .spotlight-card {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 16px 18px;
      border-radius: 24px;
      border: 2.5px solid var(--onpu-gold-rim, #d49514);
      background:
        radial-gradient(circle at 92% 8%, rgba(245, 78, 162, 0.14) 0%, transparent 40%),
        radial-gradient(circle at 10% 92%, rgba(22, 184, 229, 0.14) 0%, transparent 42%),
        var(--onpu-surface, #fffbf4);
      box-shadow:
        inset 0 0 0 3px rgba(255, 255, 255, 0.18),
        inset 0 0 0 4.5px rgba(212, 149, 20, 0.35),
        var(--onpu-shadow-md);
      overflow: hidden;
      min-width: 0;
    }

    .spotlight-card::before {
      content: '';
      position: absolute;
      inset-block-start: 0;
      inset-inline: 0;
      height: 5px;
      background: var(--onpu-rainbow-pill);
    }

    .spotlight-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .spotlight-tag {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 11px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-rainbow-pill);
      color: var(--onpu-ink-on-rainbow, #3d2638);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.74rem;
      font-weight: 900;
      letter-spacing: 0.04em;
    }

    .spotlight-stars {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.76rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      color: var(--onpu-gold-strong, #7c5200);
      padding: 3px 10px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-brick-buttercream, #fff8e6);
      border: 1.5px solid rgba(212, 149, 20, 0.4);
    }

    .spotlight-title {
      margin: 0;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 1.16rem;
      font-weight: 900;
      color: var(--onpu-ink, #3d2638);
      line-height: 1.28;
      text-wrap: balance;
    }

    .spotlight-sub {
      margin: 2px 0 0;
      font-size: 0.82rem;
      font-weight: 700;
      color: var(--onpu-ink-muted, #6b5066);
      font-variant-numeric: tabular-nums;
    }

    .score-preview-box {
      min-width: 0;
      border-radius: 18px;
    }

    /* ============================================================
     * Tab 2: Live Play Stage Arena (ステージ演奏)
     * ============================================================ */
    .arena-strip {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 14px 16px;
      border-radius: 24px;
      border: 2px solid var(--onpu-gold-rim, #d49514);
      background: linear-gradient(180deg, #ffffff 0%, #fcf6ff 100%);
      box-shadow:
        inset 0 0 0 2px #ffffff,
        var(--onpu-shadow-sm);
    }

    .arena-top-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .arena-left-group {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .back-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 40px;
      padding: 6px 14px;
      border-radius: var(--onpu-radius-pill, 9999px);
      border: 1.5px solid var(--onpu-border, #f2d8e6);
      background: var(--onpu-pill-bg, #ffffff);
      color: var(--onpu-ink, #3d2638);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.84rem;
      font-weight: 800;
      cursor: pointer;
      touch-action: manipulation;
      box-shadow: 0 3px 0 #e6cde0;
      transition: transform var(--onpu-duration-instant, 90ms) var(--onpu-ease-out);
    }

    .back-pill:active {
      transform: translateY(2px) scale(0.96);
    }

    .back-pill:focus-visible {
      outline: 2px solid var(--onpu-focus, #fff4fa);
      box-shadow: 0 0 0 2px var(--onpu-focus-gap, #1c1228);
      outline-offset: 2px;
    }

    .stage-guide-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      min-height: 36px;
      padding: 4px 12px;
      border-radius: var(--onpu-radius-pill, 9999px);
      border: 1.5px solid #9fdcf2;
      background: linear-gradient(180deg, #ffffff 0%, #ebf9ff 100%);
      color: #0b5f7d;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.78rem;
      font-weight: 800;
      cursor: pointer;
      touch-action: manipulation;
      box-shadow: 0 2px 0 #bfe6f5;
      transition: transform var(--onpu-duration-instant, 90ms) var(--onpu-ease-out);
    }

    .stage-guide-pill:active {
      transform: translateY(2px) scale(0.96);
    }

    .stage-guide-pill:focus-visible {
      outline: 2px solid var(--onpu-focus, #fff4fa);
      box-shadow: 0 0 0 2px var(--onpu-focus-gap, #1c1228);
      outline-offset: 2px;
    }

    .stage-rainbow-banner {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 14px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background-color: #fff4b8;
      background-image: var(--onpu-rainbow-pill);
      color: var(--onpu-ink-on-rainbow, #3d2638);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.94rem;
      font-weight: 900;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8), 0 2px 6px rgba(61, 38, 56, 0.08);
    }

    .arena-right-group {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
    }

    /* Compact Stage 1-5 Gem Quick Switcher */
    .stage-gems {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 6px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-brick-lavender, #f7f1ff);
      border: 1.5px solid var(--onpu-border, #e4d4f8);
    }

    .stage-gem-btn {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 2px;
      min-width: 40px;
      min-height: 40px;
      padding: 0 8px;
      border-radius: 9999px;
      border: 2px solid transparent;
      background: #ffffff;
      color: var(--onpu-ink, #3d2638);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.84rem;
      font-weight: 900;
      font-variant-numeric: tabular-nums;
      cursor: pointer;
      touch-action: manipulation;
      box-shadow: 0 2px 0 rgba(105, 48, 195, 0.16);
      transition:
        transform var(--onpu-duration-instant, 90ms) var(--onpu-ease-out),
        background-color var(--onpu-duration-instant, 90ms) ease-out,
        border-color var(--onpu-duration-instant, 90ms) ease-out;
    }

    .stage-gem-btn:active {
      transform: scale(0.96);
    }

    .stage-gem-btn:focus-visible {
      outline: 2px solid var(--onpu-focus, #fff4fa);
      box-shadow: 0 0 0 2px var(--onpu-focus-gap, #1c1228);
      outline-offset: 2px;
    }

    .stage-gem-btn[data-cleared='true'] {
      background: var(--onpu-brick-buttercream, #fff8e6);
      border-color: #e6ba53;
      color: #7c5200;
    }

    .stage-gem-btn[aria-current='step'] {
      background: linear-gradient(180deg, #d8247e 0%, #c41d72 100%);
      border-color: #f2b729;
      color: #ffffff;
      box-shadow: 0 3px 0 #7b1450;
    }

    /* Live Combo / Fever Pop Badge */
    .combo-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 38px;
      padding: 5px 14px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-brick-lavender, #f7f1ff);
      border: 2px solid var(--onpu-border, #d9c4f7);
      color: var(--onpu-orchid-strong, #6930c3);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.86rem;
      font-weight: 900;
      font-variant-numeric: tabular-nums;
      transition:
        transform var(--onpu-duration-fast, 160ms) var(--onpu-ease-out),
        background-color var(--onpu-duration-fast, 160ms) ease-out;
    }

    .combo-badge[data-active='true'] {
      background: #c41d72;
      border-color: #ffe44d;
      color: #ffffff;
      box-shadow: 0 3px 12px rgba(196, 29, 114, 0.34);
      transform: scale(1.04);
    }

    .combo-badge[data-fever='true'] {
      background-color: #fff4b8;
      background-image: var(--onpu-rainbow-pill);
      border-color: #d49514;
      color: #3d2638;
      box-shadow: 0 4px 16px rgba(242, 183, 41, 0.42);
      transform: scale(1.07);
    }

    /* Duolingo-style Live Beat Energy Progress Bar */
    .energy-row {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      gap: 10px;
    }

    .energy-label {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.78rem;
      font-weight: 800;
      color: var(--onpu-ink-muted, #6b5066);
      white-space: nowrap;
    }

    .energy-progress {
      display: block;
      width: 100%;
      --en-progress-size: 14px;
      --en-progress-color: var(--onpu-pink, #f54ea2);
      --en-progress-track-color: var(--onpu-brick-lavender, #efe6f8);
    }

    .energy-progress[data-fever='true'] {
      --en-progress-color: var(--onpu-gold, #f2b729);
    }

    .energy-track {
      position: relative;
      height: 14px;
      border-radius: 9999px;
      background: #efe6f8;
      border: 1.5px solid #e1cef5;
      overflow: hidden;
    }

    .energy-fill {
      height: 100%;
      border-radius: inherit;
      background: linear-gradient(90deg, #19b87a 0%, #16b8e5 48%, #f54ea2 100%);
      transition: width 90ms linear;
      position: relative;
    }

    .energy-fill::after {
      content: '';
      position: absolute;
      inset: 2px 4px auto 4px;
      height: 4px;
      border-radius: 9999px;
      background: rgba(255, 255, 255, 0.5);
    }

    .energy-fill[data-fever='true'] {
      background: var(--onpu-rainbow-pill);
    }

    .energy-readout {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.8rem;
      font-weight: 900;
      font-variant-numeric: tabular-nums;
      color: var(--onpu-ink, #3d2638);
      min-width: 72px;
      text-align: end;
    }

    /* Pipon Mini-Prompt + 3-Way Modality Switch Row */
    .coach-modality-row {
      display: grid;
      grid-template-columns: minmax(0, 1.25fr) auto;
      align-items: center;
      gap: 14px;
    }

    @media (max-width: 860px) {
      .coach-modality-row {
        grid-template-columns: 1fr;
      }
    }

    .modality-wrap {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 6px;
    }

    @media (max-width: 860px) {
      .modality-wrap {
        align-items: stretch;
      }
    }

    /* Candy Play Deck */
    .candy-play-deck {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 16px 18px;
      border-radius: 24px;
      background: linear-gradient(180deg, #ffffff 0%, #fff8fc 100%);
      border: 2px solid var(--onpu-border, #f2d8e6);
      box-shadow: var(--onpu-shadow-sm);
    }

    .play-deck-main {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .play-deck-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
    }

    .gordon-pills {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }

    .gordon-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-height: 36px;
      padding: 4px 11px;
      border-radius: var(--onpu-radius-pill, 9999px);
      border: 1.5px solid var(--onpu-border, #f2d8e6);
      background: #ffffff;
      color: var(--onpu-ink-muted, #6b5066);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.78rem;
      font-weight: 800;
      cursor: pointer;
      touch-action: manipulation;
      transition: transform var(--onpu-duration-instant, 90ms) var(--onpu-ease-out);
    }

    .gordon-chip:active {
      transform: scale(0.96);
    }

    .gordon-chip[data-active='true'] {
      border-color: var(--onpu-cyan-strong, #0a7a9e);
      background: #e6f8fe;
      color: #08617e;
    }

    /* Collapsible Assist Tools Drawer (<details>) */
    .assist-drawer {
      border-radius: 18px;
      border: 1.5px dashed rgba(142, 86, 242, 0.35);
      background: var(--onpu-brick-lavender, #f7f1ff);
      overflow: hidden;
    }

    .assist-summary {
      list-style: none;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      min-height: 46px;
      padding: 10px 16px;
      cursor: pointer;
      user-select: none;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.88rem;
      font-weight: 800;
      color: var(--onpu-orchid-strong, #6930c3);
    }

    .assist-summary::-webkit-details-marker {
      display: none;
    }

    .assist-summary:focus-visible {
      outline: 2px solid var(--onpu-focus, #fff4fa);
      box-shadow: 0 0 0 2px var(--onpu-focus-gap, #1c1228);
      outline-offset: -3px;
    }

    .assist-summary-left {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }

    .assist-summary-right {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-variant-numeric: tabular-nums;
      font-size: 0.82rem;
      color: var(--onpu-ink, #3d2638);
    }

    .assist-chevron {
      transition: transform var(--onpu-duration-fast, 160ms) var(--onpu-ease-out);
    }

    .assist-drawer[open] .assist-chevron {
      transform: rotate(180deg);
    }

    .assist-body {
      padding: 12px 16px 16px;
      border-top: 1px solid rgba(142, 86, 242, 0.18);
      background: rgba(255, 255, 255, 0.78);
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .tempo-group {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px;
    }

    .tempo-slider-wrap {
      flex: 1 1 220px;
      max-width: 380px;
    }

    .bpm-readout {
      font-variant-numeric: tabular-nums;
      font-weight: 900;
      font-size: 0.92rem;
      color: var(--onpu-ink, #3d2638);
      padding: 4px 12px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-brick-buttercream, #fff8e6);
      border: 1.5px solid rgba(212, 149, 20, 0.35);
      white-space: nowrap;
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
      padding: 12px 16px;
      border-radius: 16px;
      background: var(--onpu-brick-buttercream, #fff8e6);
      border: 1.5px solid #d49514;
      color: var(--onpu-ink, #3d2638);
      font-size: 0.88rem;
      font-weight: 700;
      line-height: 1.5;
    }

    /* ============================================================
     * Tab 3: Clap Dojo (手拍子道場 — Spiral-Bound Precure Notebooks!)
     * ============================================================ */
    .section-banner {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .section-heading {
      margin: 0;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 1.38rem;
      font-weight: 900;
      color: var(--onpu-ink, #3d2638);
      text-shadow: var(--onpu-sticker-shadow);
      text-wrap: balance;
    }

    .section-sub {
      margin: 0;
      font-size: 0.92rem;
      font-weight: 600;
      color: var(--onpu-ink-muted, #6b5066);
      text-wrap: pretty;
    }

    .cards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(290px, 100%), 1fr));
      gap: 24px 18px;
      padding-top: 10px;
    }

    /* Authentic Precure Spiral-Bound Practice Notebook Card */
    .notebook-card {
      position: relative;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 14px;
      padding: 28px 18px 18px;
      border-radius: 18px 18px 22px 22px;
      border: 2px solid #e6a9c8;
      background-color: #fffdf8;
      background-image: repeating-linear-gradient(
        180deg,
        transparent 0px,
        transparent 27px,
        rgba(245, 78, 162, 0.08) 27px,
        rgba(245, 78, 162, 0.08) 28px
      );
      box-shadow:
        6px 6px 0 #f7b7d8,
        0 10px 22px rgba(196, 29, 114, 0.12);
      transition: transform var(--onpu-duration-fast, 160ms) var(--onpu-ease-out);
    }

    @media (hover: hover) and (pointer: fine) {
      .notebook-card:hover {
        transform: translateY(-2px);
      }
    }

    /* Metallic Gold Spiral Rings across top edge */
    .notebook-card::before {
      content: '';
      position: absolute;
      top: -11px;
      left: 18px;
      right: 18px;
      height: 22px;
      background-image:
        linear-gradient(180deg, #fff3b0 0%, #f2b729 48%, #b87b00 100%);
      background-size: 7px 18px;
      mask-image: repeating-linear-gradient(90deg, #000 0px, #000 7px, transparent 7px, transparent 22px);
      -webkit-mask-image: repeating-linear-gradient(90deg, #000 0px, #000 7px, transparent 7px, transparent 22px);
      border-radius: 4px;
      pointer-events: none;
    }

    /* Punched spiral holes */
    .notebook-card::after {
      content: '';
      position: absolute;
      top: 10px;
      left: 16px;
      right: 16px;
      height: 8px;
      background-image: radial-gradient(circle, #8a5678 3px, transparent 3.4px);
      background-size: 22px 8px;
      background-repeat: repeat-x;
      opacity: 0.45;
      pointer-events: none;
    }

    .notebook-header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .notebook-rainbow-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 11px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background-color: #fff4b8;
      background-image: var(--onpu-rainbow-pill);
      color: var(--onpu-ink, #3d2638);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.76rem;
      font-weight: 900;
      font-variant-numeric: tabular-nums;
    }

    .star-trio {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 3px 8px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-brick-buttercream, #fff8e6);
      border: 1.5px solid rgba(212, 149, 20, 0.45);
    }

    .etude-title {
      margin: 10px 0 0;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 1.04rem;
      font-weight: 900;
      color: var(--onpu-ink, #3d2638);
    }

    .etude-tip {
      margin: 6px 0 0;
      font-size: 0.86rem;
      font-weight: 600;
      color: var(--onpu-ink-muted, #6b5066);
      line-height: 1.55;
    }

    .notebook-cta {
      width: 100%;
    }

    /* ============================================================
     * Tab 4: Prism Album (プリズムアルバム — Magical Scrapbook)
     * ============================================================ */
    .album-top-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .trophy-hero {
      position: relative;
      padding: 22px 24px;
      border-radius: 26px;
      border: 2.5px solid var(--onpu-gold-rim, #d49514);
      background: var(--onpu-cosmos-bg);
      color: #ffffff;
      box-shadow:
        inset 0 0 0 2px rgba(255, 255, 255, 0.16),
        var(--onpu-shadow-lg);
      display: grid;
      grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
      gap: 18px;
      align-items: center;
      overflow: hidden;
    }

    @media (max-width: 780px) {
      .trophy-hero {
        grid-template-columns: 1fr;
      }
    }

    .rank-kicker {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 12px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-gold-gradient);
      color: #3d2638;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.78rem;
      font-weight: 900;
    }

    .rank-title {
      margin: 8px 0 4px;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 1.5rem;
      font-weight: 900;
      color: #ffffff;
    }

    .rank-sub {
      margin: 0 0 12px;
      font-size: 0.86rem;
      color: #f3e6ff;
      font-variant-numeric: tabular-nums;
    }

    .rank-progress-track {
      height: 12px;
      border-radius: 9999px;
      background: rgba(255, 255, 255, 0.2);
      overflow: hidden;
    }

    .rank-progress-fill {
      height: 100%;
      border-radius: inherit;
      background: var(--onpu-rainbow-pill);
    }

    .trophy-stats-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
    }

    @media (max-width: 480px) {
      .trophy-stats-grid {
        grid-template-columns: 1fr;
      }
    }

    .trophy-stat-box {
      padding: 12px 10px;
      border-radius: 18px;
      background: rgba(255, 255, 255, 0.12);
      border: 1.5px solid rgba(255, 232, 166, 0.35);
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 4px;
      font-variant-numeric: tabular-nums;
    }

    .trophy-stat-val {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 1.18rem;
      font-weight: 900;
      color: #fff6c2;
    }

    .trophy-stat-lbl {
      font-size: 0.74rem;
      font-weight: 700;
      color: #f3e6ff;
    }

    /* Dual-Pillar Jewel Fluency Cards */
    .fluency-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }

    @media (max-width: 680px) {
      .fluency-grid {
        grid-template-columns: 1fr;
      }
    }

    .fluency-card {
      padding: 18px 20px;
      border-radius: 22px;
      background: var(--onpu-card-gradient, var(--onpu-sheet));
      border: 2px solid var(--onpu-border, #f2d8e6);
      box-shadow: var(--onpu-shadow-sm);
      display: flex;
      flex-direction: column;
      gap: 12px;
      color: var(--onpu-ink);
    }

    .fluency-card[data-pillar='trumpet'] {
      border-color: color-mix(in oklab, var(--onpu-melody, #16b8e5) 45%, var(--onpu-border));
      background: var(--onpu-card-gradient, var(--onpu-sheet));
    }

    .fluency-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .fluency-title-group {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-weight: 900;
      font-size: 0.98rem;
    }

    .fluency-score {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-variant-numeric: tabular-nums;
      font-size: 1.5rem;
      font-weight: 900;
      color: var(--onpu-pink-strong, #c41d72);
    }

    .fluency-score[data-pillar='trumpet'] {
      color: var(--onpu-cyan-strong, #0a7a9e);
    }

    .fluency-footer {
      display: flex;
      justify-content: flex-end;
      padding-top: 2px;
    }

    /* Brooch Gallery */
    .emblem-gallery {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
    }

    @media (max-width: 780px) {
      .emblem-gallery {
        grid-template-columns: 1fr;
      }
    }

    .emblem-tile {
      padding: 16px 14px;
      border-radius: 22px;
      background: linear-gradient(180deg, #ffffff 0%, #fffbf4 100%);
      border: 2px solid var(--onpu-gold-rim, #d49514);
      box-shadow:
        inset 0 0 0 2.5px #ffffff,
        var(--onpu-shadow-sm);
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 8px;
    }

    .emblem-nav-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      width: 100%;
      padding: 4px;
      border: 0;
      border-radius: 16px;
      background: transparent;
      color: inherit;
      font: inherit;
      cursor: pointer;
      touch-action: manipulation;
      transition: transform var(--onpu-duration-instant, 90ms) var(--onpu-ease-out);
    }

    .emblem-nav-btn:focus-visible {
      outline: 2px solid var(--onpu-focus, #fff4fa);
      box-shadow: 0 0 0 2px var(--onpu-focus-gap, #1c1228);
      outline-offset: 2px;
    }

    @media (hover: hover) and (pointer: fine) {
      .emblem-nav-btn:hover {
        transform: translateY(-2px);
      }
    }

    .emblem-launch-btn {
      width: 100%;
      min-height: 40px;
      padding: 7px 14px;
      font-size: 0.84rem;
    }

    .chapter-star-badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 11px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-brick-buttercream, #fff8e6);
      border: 1.5px solid rgba(212, 149, 20, 0.45);
      color: #7c5200;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.82rem;
      font-weight: 900;
      font-variant-numeric: tabular-nums;
    }

    /* Sparkle Reviews & Keepsake Lists */
    .sub-section-title {
      margin: 0 0 10px;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 1.12rem;
      font-weight: 900;
      color: var(--onpu-ink, #3d2638);
    }

    .queue-list,
    .keepsake-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .list-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 12px 16px;
      border-radius: 16px;
      background: var(--onpu-surface, #ffffff);
      border: 1.5px solid var(--onpu-border, #f2d8e6);
      box-shadow: var(--onpu-shadow-sm);
    }

    .review-row-actions {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .keepsake-empty-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 8px;
      padding: 20px 18px;
      border-radius: 22px;
      border: 1.5px dashed var(--onpu-border, #e5a3cb);
      background: var(--onpu-sunken, #fff4fa);
    }

    .keepsake-empty-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 14px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: linear-gradient(90deg, #ffe4f3 0%, #fff4c2 50%, #e0f7ff 100%);
      border: 1.5px solid var(--onpu-gold-rim, #d49514);
      color: var(--onpu-pink-strong, #c41d72);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.88rem;
      font-weight: 900;
      letter-spacing: 0.08em;
    }

    .keepsake-empty {
      color: var(--onpu-ink-muted, #6b5066);
      font-size: 0.88rem;
      font-weight: 700;
      margin: 0;
      max-width: 48ch;
      line-height: 1.5;
    }

    .keepsake-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(235px, 1fr));
      gap: 16px;
      padding-top: 6px;
    }

    .keepsake-card {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 18px 14px 14px;
      border-radius: 22px;
      background: linear-gradient(180deg, #ffffff 0%, #fff7fb 100%);
      border: 2.5px solid var(--onpu-gold-rim, #d49514);
      box-shadow:
        inset 0 0 0 3px #ffffff,
        0 6px 16px rgba(196, 29, 114, 0.12);
      transition: transform var(--onpu-duration-fast, 160ms) var(--onpu-ease-out);
    }

    .keepsake-card[data-accent='1'] {
      background: linear-gradient(180deg, #ffffff 0%, #f3fbff 100%);
      border-color: #16b8e5;
      box-shadow:
        inset 0 0 0 3px #ffffff,
        0 6px 16px rgba(22, 184, 229, 0.14);
    }

    .keepsake-card[data-accent='2'] {
      background: linear-gradient(180deg, #ffffff 0%, #f7f2ff 100%);
      border-color: #8e56f2;
      box-shadow:
        inset 0 0 0 3px #ffffff,
        0 6px 16px rgba(142, 86, 242, 0.14);
    }

    @media (hover: hover) and (pointer: fine) {
      .keepsake-card:hover {
        transform: translateY(-3px) rotate(-0.6deg);
      }

      .keepsake-card[data-accent='1']:hover {
        transform: translateY(-3px) rotate(0.6deg);
      }
    }

    .keepsake-tape {
      position: absolute;
      top: -8px;
      left: 50%;
      width: 54px;
      height: 15px;
      transform: translateX(-50%) rotate(-2deg);
      border-radius: 4px;
      background: linear-gradient(90deg, rgba(245, 78, 162, 0.42), rgba(242, 183, 41, 0.48));
      border: 1px solid rgba(255, 255, 255, 0.7);
      pointer-events: none;
    }

    .keepsake-card-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .keepsake-stage-chip {
      display: inline-flex;
      align-items: center;
      padding: 3px 10px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-brick-lavender, #f7f1ff);
      border: 1px solid rgba(142, 86, 242, 0.35);
      color: var(--onpu-orchid-strong, #6930c3);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.74rem;
      font-weight: 900;
    }

    .keepsake-stars {
      display: inline-flex;
      align-items: center;
      gap: 2px;
    }

    .keepsake-polaroid-frame {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 12px;
      border-radius: 14px;
      background: #ffffff;
      border: 1.5px solid var(--onpu-border, #f2d8e6);
    }

    .keepsake-title {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.96rem;
      font-weight: 900;
      color: var(--onpu-ink, #3d2638);
      line-height: 1.3;
    }

    .keepsake-stamp-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .keepsake-score-stamp {
      display: inline-flex;
      align-items: center;
      padding: 3px 10px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: linear-gradient(180deg, #fff8d6 0%, #ffe680 100%);
      border: 1.5px solid var(--onpu-gold-rim, #d49514);
      color: #6b4600;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.8rem;
      font-weight: 900;
      font-variant-numeric: tabular-nums;
    }

    .keepsake-date-tag {
      font-size: 0.76rem;
      font-weight: 700;
      color: var(--onpu-ink-muted, #6b5066);
      font-variant-numeric: tabular-nums;
    }

    .keepsake-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      margin-top: auto;
    }

    .transport-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    /* ============================================================
     * Focused Single-Page Game Arena HUD (inStage === true)
     * Parting 3-row wireframe layout:
     *   Row 1: Slim Play Progress strip
     *   Row 2: Open centered Notation
     *   Row 3: 3-column Bottom HUD (Stage meta/controls | Start & Tap orb | Vertical Pitch/Combo)
     * ============================================================ */
    .game-arena-shell {
      flex: 1;
      width: 100%;
      max-width: 1240px;
      margin-inline: auto;
      padding-top: 6px;
      padding-bottom: calc(22px + env(safe-area-inset-bottom, 0px));
      padding-left: max(12px, env(safe-area-inset-left, 0px));
      padding-right: max(12px, env(safe-area-inset-right, 0px));
      display: grid;
      grid-template-rows: auto 1fr auto;
      gap: 8px;
      min-width: 0;
      min-height: 0;
    }

    .arena-progress-strip {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 5px 12px;
      border-radius: var(--onpu-radius-pill, 9999px);
      border: 1.5px solid var(--onpu-gold-rim, #d49514);
      background: var(
        --onpu-card-gradient,
        linear-gradient(180deg, rgba(255, 255, 255, 0.96) 0%, rgba(252, 246, 255, 0.96) 100%)
      );
      box-shadow: 0 3px 10px rgba(105, 48, 195, 0.12);
      min-width: 0;
      font-variant-numeric: tabular-nums;
      animation: onpu-hud-part-top 220ms var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)) both;
    }

    .metronome-led {
      width: 12px;
      height: 12px;
      flex: 0 0 12px;
      border-radius: 50%;
      border: 1.5px solid rgba(110, 22, 42, 0.55);
      background: radial-gradient(circle at 35% 32%, #8d3044 0%, #4b1522 72%, #2d0a12 100%);
      box-shadow:
        inset 0 1px 2px rgba(255, 255, 255, 0.28),
        0 1px 2px rgba(0, 0, 0, 0.22);
      transition:
        background 70ms ease-out,
        box-shadow 70ms ease-out,
        transform 70ms var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)),
        opacity 140ms ease;
    }

    .metronome-led[data-enabled='false'] {
      opacity: 0.32;
    }

    .metronome-led[data-lit='true'] {
      border-color: #ffd1da;
      background: radial-gradient(circle at 35% 30%, #ff9eb0 0%, #ff2e4c 52%, #c90f2e 100%);
      box-shadow:
        inset 0 1px 2px rgba(255, 255, 255, 0.78),
        0 0 8px rgba(255, 46, 76, 0.9),
        0 0 16px rgba(255, 46, 76, 0.55);
      transform: scale(1.16);
    }

    .metronome-led[data-lit='true'][data-downbeat='true'] {
      border-color: #fff2f5;
      background: radial-gradient(circle at 35% 30%, #ffd6de 0%, #ff4561 48%, #d61233 100%);
      box-shadow:
        inset 0 1px 3px rgba(255, 255, 255, 0.95),
        0 0 12px rgba(255, 69, 97, 1),
        0 0 22px rgba(255, 46, 76, 0.72);
      transform: scale(1.26);
    }

    .arena-stage-center {
      width: 100%;
      display: flex;
      flex-direction: column;
      justify-content: safe center;
      align-items: center;
      gap: 8px;
      min-width: 0;
      min-height: 0;
      overflow-y: auto;
    }

    .arena-stage-center > onpu-score-stage,
    .arena-stage-center > onpu-instrument-pad,
    .arena-stage-center > onpu-take-review-bar {
      width: 100%;
      flex: 0 0 auto;
    }

    .arena-stage-center > onpu-score-stage {
      animation: onpu-hud-reveal 240ms var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)) both;
    }

    .arena-bottom-hud {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 96px minmax(0, 1fr);
      grid-template-rows: auto auto;
      grid-template-areas:
        'left center right'
        'left center transport';
      align-items: end;
      gap: 8px 12px;
      min-width: 0;
      padding-block: 2px 0;
      animation: onpu-hud-part-bottom 240ms var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)) both;
    }

    .hud-review-slot {
      grid-column: 2 / -1;
      grid-row: 1 / -1;
      justify-self: end;
      align-self: end;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
      min-width: 0;
    }

    /* Frameless bottom-left stage metadata & quiet controls (static across Play & Review) */
    .hud-bottom-left {
      grid-area: left;
      justify-self: start;
      align-self: end;
      width: 100%;
      max-width: 300px;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      gap: 6px;
      min-width: 0;
    }

    .hud-left-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 5px;
      min-width: 0;
    }

    .hud-stage-meta {
      display: flex;
      flex-direction: column;
      gap: 1px;
      min-width: 0;
    }

    .hud-stage-title {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.88rem;
      font-weight: 900;
      line-height: 1.2;
      color: var(--onpu-ink, #3d2638);
      overflow-wrap: anywhere;
    }

    .hud-stage-sub {
      font-size: 0.72rem;
      font-weight: 700;
      color: var(--onpu-ink-muted, #6b5066);
      line-height: 1.2;
    }

    /* Stage HUD modifier for shared .onpu-sec-btn (keeps visual styling in onpuControlStyles) */
    .hud-btn {
      font-variant-numeric: tabular-nums;
    }

    .hud-btn[data-active='true'] {
      --en-button-background: color-mix(in oklab, var(--onpu-melody, #16b8e5) 18%, var(--onpu-raised, #31203f));
      --en-button-rest-background: color-mix(in oklab, var(--onpu-melody, #16b8e5) 18%, var(--onpu-raised, #31203f));
      --en-button-color: var(--onpu-ink, #fff4fa);
    }

    /* Frameless bottom-center: 100% viewport-centered circular Play/Tap orb matching Map dock */
    .hud-bottom-center {
      grid-area: center;
      justify-self: center;
      align-self: end;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      min-width: 0;
      --onpu-orb-size: 96px;
    }

    .hud-center-orb-wrap {
      position: relative;
      display: grid;
      place-items: center;
      width: var(--onpu-orb-size, 96px);
      height: var(--onpu-orb-size, 96px);
      flex-shrink: 0;
    }

    .stage-start-orb {
      position: relative;
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      width: 100%;
      height: 100%;
      padding: 8px;
      border-radius: 50%;
      border: 3px solid #ffffff;
      background-color: #d41b77;
      background-image: linear-gradient(180deg, #ff5aa5 0%, #d41b77 56%, #8e35d8 100%);
      color: #ffffff;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.82rem;
      font-weight: 900;
      line-height: 1.15;
      text-align: center;
      cursor: pointer;
      touch-action: manipulation;
      overflow: hidden;
      box-shadow:
        0 0 0 2.5px var(--onpu-gold-rim, #d49514),
        0 5px 0 #8d1457,
        0 12px 24px rgba(196, 29, 114, 0.34);
      transition:
        transform var(--onpu-duration-instant, 90ms) var(--onpu-ease-out),
        box-shadow var(--onpu-duration-instant, 90ms) ease-out,
        filter var(--onpu-duration-instant, 90ms) ease-out;
    }

    /* Spherical jewel dome sheen + top-left catchlight (shared across all orb states) */
    .stage-start-orb::before {
      content: '';
      position: absolute;
      inset: 3px;
      border-radius: 50%;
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

    .stage-start-orb > * {
      position: relative;
      z-index: 1;
    }

    .stage-start-orb:active:not(:disabled) {
      transform: translateY(3px) scale(0.96);
      box-shadow:
        0 0 0 2.5px var(--onpu-gold-rim, #d49514),
        0 2px 0 #8d1457,
        0 6px 14px rgba(196, 29, 114, 0.3);
    }

    .stage-start-orb:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }

    .stage-start-orb:focus-visible {
      outline: 2px solid var(--onpu-focus, #fff4fa);
      box-shadow: 0 0 0 2px var(--onpu-focus-gap, #1c1228);
      outline-offset: 4px;
    }

    .stage-start-orb[data-live='true'] {
      background-color: #19b87a;
      background-image: linear-gradient(180deg, #43dfa4 0%, #19b87a 56%, #0e7d52 100%);
      box-shadow:
        0 0 0 2.5px var(--onpu-gold-rim, #d49514),
        0 5px 0 #085437,
        0 12px 24px rgba(25, 184, 122, 0.34);
      cursor: default;
    }

    .stage-start-orb[data-live='warming-up'] {
      background-color: #f2b729;
      background-image: linear-gradient(180deg, #ffe266 0%, #f2b729 56%, #d4890a 100%);
      color: #3d2638;
      box-shadow:
        0 0 0 2.5px var(--onpu-gold-rim, #d49514),
        0 5px 0 #8c5900,
        0 12px 24px rgba(212, 149, 20, 0.34);
      cursor: default;
    }

    .hud-transport-row {
      display: flex;
      grid-area: transport;
      justify-self: end;
      align-self: end;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
      min-height: 34px;
    }

    /* Frameless bottom-right vertical pitch / combo meter (becomes full-width bottom bar on mobile) */
    .hud-bottom-right {
      grid-area: right;
      justify-self: end;
      align-self: end;
      width: 78px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      min-width: 0;
    }

    .vertical-combo-meter {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      gap: 5px;
      width: 100%;
      min-height: 140px;
      padding: 4px 2px 2px;
      text-align: center;
      font-variant-numeric: tabular-nums;
    }

    .v-meter-count {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.82rem;
      font-weight: 900;
      line-height: 1;
      color: var(--onpu-ink, #3d2638);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .v-meter-count[data-fever='true'] {
      color: var(--onpu-pink-strong, #c41d72);
    }

    .v-meter-kicker {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.62rem;
      font-weight: 800;
      letter-spacing: 0.05em;
      color: var(--onpu-ink-muted, #6b5066);
      text-transform: uppercase;
    }

    .v-meter-track {
      position: relative;
      flex: 1;
      min-height: 78px;
      width: 24px;
      border-radius: 9999px;
      background: linear-gradient(180deg, #f3ebff 0%, #fffbf4 100%);
      border: 1.5px solid #dfd0f2;
      box-shadow: inset 0 2px 6px rgba(61, 38, 56, 0.08);
      overflow: hidden;
      display: flex;
      align-items: flex-end;
    }

    @media (prefers-color-scheme: dark) {
      .v-meter-track {
        background: linear-gradient(180deg, #1b1229 0%, #261b38 100%);
        border-color: #574175;
        box-shadow: inset 0 2px 8px rgba(5, 2, 12, 0.45);
      }

      .back-pill {
        box-shadow: 0 3px 0 rgba(5, 2, 12, 0.55);
      }
    }

    .v-meter-fill {
      width: 100%;
      border-radius: 9999px;
      background: linear-gradient(180deg, #ffe44d 0%, #f54ea2 55%, #8e56f2 100%);
      transition: height 140ms var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1));
    }

    .v-meter-fill[data-fever='true'] {
      background: linear-gradient(180deg, #7cefd4 0%, #ffe44d 45%, #ff5aa5 100%);
    }

    .v-meter-feel {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.68rem;
      font-weight: 800;
      color: var(--onpu-ink-muted, #6b5066);
      white-space: nowrap;
    }

    .v-meter-feel[data-kind='hit'] {
      color: var(--onpu-mint-strong, #0e7d52);
    }

    .v-meter-feel[data-kind='early'],
    .v-meter-feel[data-kind='late'] {
      color: var(--onpu-gold-strong, #966400);
    }

    .v-meter-feel[data-kind='rest-error'] {
      color: var(--onpu-pink-strong, #c41d72);
    }

    @media (max-width: 680px) {
      .game-arena-shell {
        padding: 4px 8px 0;
        gap: 6px;
      }

      .arena-progress-strip {
        padding: 4px 10px;
        gap: 7px;
      }

      /* Fixed symmetric center track keeps orb 100% centered and aligned to Map dock height (60px + 66px = 126px) */
      .arena-bottom-hud {
        grid-template-columns: minmax(0, 1fr) 90px minmax(0, 1fr);
        grid-template-rows: minmax(60px, auto) calc(66px + env(safe-area-inset-bottom, 0px));
        grid-template-areas:
          'left center transport'
          'right right right';
        column-gap: 6px;
        row-gap: 0;
      }

      .hud-review-slot {
        grid-column: 1 / -1;
        grid-row: 2;
        justify-self: stretch;
        align-self: stretch;
        height: calc(66px + env(safe-area-inset-bottom, 0px));
        box-sizing: border-box;
        margin-inline: -8px;
        padding: 8px 14px max(8px, env(safe-area-inset-bottom, 0px));
        justify-content: center;
        background: var(--onpu-surface-translucent, rgba(38, 24, 51, 0.88));
        backdrop-filter: blur(24px) saturate(180%);
        -webkit-backdrop-filter: blur(24px) saturate(180%);
        box-shadow: inset 0 1px 0 var(--onpu-line, rgba(255, 220, 240, 0.12));
      }

      .hud-bottom-left {
        gap: 4px;
        padding-bottom: 10px;
      }

      .hud-bottom-center {
        position: relative;
        align-self: stretch;
        width: 100%;
        --onpu-orb-size: 90px;
      }

      .hud-center-orb-wrap {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 12px;
      }

      .stage-start-orb {
        font-size: 0.74rem;
        padding: 6px;
      }

      .hud-stage-title {
        font-size: 0.76rem;
      }

      .hud-stage-sub {
        font-size: 0.64rem;
      }

      .hud-bottom-left .tempo-pill-group {
        min-height: 30px;
        padding: 2px 4px;
        font-size: 0.68rem;
        gap: 3px;
      }

      .hud-bottom-left .tempo-pct-text {
        display: none;
      }

      .hud-bottom-left .tempo-step-btn {
        --en-control-min-size: 22px;
        --en-size-target-touch: 22px;
        --en-button-inline-size: 22px;
        font-size: 0.76rem;
      }

      .hud-transport-row {
        flex-direction: column;
        align-items: flex-end;
        min-height: 30px;
        gap: 4px;
        padding-bottom: 12px;
      }

      .hud-bottom-right {
        justify-self: stretch;
        align-self: stretch;
        width: auto;
        height: calc(66px + env(safe-area-inset-bottom, 0px));
        box-sizing: border-box;
        margin-inline: -8px;
        padding: 8px 14px max(8px, env(safe-area-inset-bottom, 0px));
        flex-direction: row;
        align-items: center;
        justify-content: center;
        background: var(--onpu-surface-translucent, rgba(38, 24, 51, 0.88));
        backdrop-filter: blur(24px) saturate(180%);
        -webkit-backdrop-filter: blur(24px) saturate(180%);
        box-shadow: inset 0 1px 0 var(--onpu-line, rgba(255, 220, 240, 0.12));
      }

      .hud-bottom-right onpu-pitch-ribbon {
        width: 100%;
      }

      .vertical-combo-meter {
        min-height: 0;
        height: 100%;
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 0;
      }

      .v-meter-track {
        min-height: 0;
        height: 14px;
        width: auto;
        flex: 1;
        display: flex;
        align-items: center;
      }

      .v-meter-fill {
        height: 100% !important;
        min-width: 6px;
        background: linear-gradient(90deg, #ffe44d 0%, #f54ea2 55%, #8e56f2 100%);
      }
    }

    @keyframes onpu-hud-part-top {
      from {
        opacity: 0;
        transform: translateY(-10px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    @keyframes onpu-hud-part-bottom {
      from {
        opacity: 0;
        transform: translateY(12px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    @keyframes onpu-hud-reveal {
      from {
        opacity: 0;
        transform: scale(0.985);
      }
      to {
        opacity: 1;
        transform: scale(1);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .arena-stage-center > onpu-score-stage,
      .arena-progress-strip,
      .arena-bottom-hud,
      .pipon-float-layer {
        animation: none;
      }
    }

    .game-arena-controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: flex-end;
      gap: 7px;
      min-width: 0;
    }

    .hud-next-stage-btn {
      position: relative;
      --en-button-background: color-mix(in oklab, var(--onpu-rhythm, #c41d72) 22%, var(--onpu-raised, #31203f));
      --en-button-rest-background: color-mix(in oklab, var(--onpu-rhythm, #c41d72) 22%, var(--onpu-raised, #31203f));
      --en-button-color: var(--onpu-ink, #fff4fa);
    }

    .hud-next-stage-btn::after,
    .reopen-results-btn::after {
      content: '';
      position: absolute;
      inset-block: -4px;
      inset-inline: -2px;
    }

    .reopen-results-btn {
      position: relative;
      --en-button-background: color-mix(in oklab, var(--onpu-reward, #f6c443) 20%, var(--onpu-raised, #31203f));
      --en-button-rest-background: color-mix(in oklab, var(--onpu-reward, #f6c443) 20%, var(--onpu-raised, #31203f));
      --en-button-color: var(--onpu-ink, #fff4fa);
      font-variant-numeric: tabular-nums;
    }

    .reopen-stars {
      color: var(--onpu-reward, #f6c443);
      letter-spacing: -0.02em;
    }

    /* Keep Stage HUD compact so Play <-> Review never shifts vertically */
    .onpu-sec-btn.hud-btn,
    .onpu-sec-btn.reopen-results-btn,
    .onpu-sec-btn.hud-next-stage-btn {
      min-height: 30px;
      height: 30px;
      padding: 0 10px;
      gap: 4px;
      font-size: 0.76rem;
    }

    @media (max-width: 680px) {
      .onpu-sec-btn.hud-btn {
        padding: 0 6px;
        gap: 3px;
        font-size: 0.7rem;
      }
    }

    .onpu-icon-btn.tempo-step-btn {
      width: 26px;
      height: 26px;
      min-height: 26px;
    }

    .game-play-deck {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 8px 12px;
      border-radius: 20px;
      background: var(--onpu-card-gradient, linear-gradient(180deg, #ffffff 0%, #fff8fc 100%));
      border: 2px solid var(--onpu-border, #f2d8e6);
      box-shadow: var(--onpu-shadow-sm);
      animation: onpu-hud-part-bottom 240ms var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)) both;
    }

    .game-play-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px 10px;
      min-width: 0;
    }

    .game-play-primary {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .game-play-meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }

    /* Zero-layout-shift grid sizer for Listen / Pause / Resume */
    .label-sizer {
      display: inline-grid;
      place-items: center;
    }

    .label-sizer > span {
      grid-area: 1 / 1;
      white-space: nowrap;
    }

    .label-sizer > .sizer-ghost {
      visibility: hidden;
      pointer-events: none;
      user-select: none;
    }

    .tempo-pill-group {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-height: 34px;
      padding: 2px 5px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-pill-bg, #ffffff);
      border: 1.5px solid var(--onpu-border, #e7cde0);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.78rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      color: var(--onpu-ink, #3d2638);
      white-space: nowrap;
    }

    .tempo-step-btn {
      font-weight: 800;
      font-size: 0.86rem;
      line-height: 1;
    }

    .mic-status-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      min-height: 24px;
      padding: 2px 9px;
      border-radius: var(--onpu-radius-pill, 9999px);
      border: 1px solid #96d9b8;
      background: #e9fbf2;
      color: #0e6b48;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.7rem;
      font-weight: 800;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .mic-status-pill[data-mode='pad'] {
      border-color: #e6ba53;
      background: var(--onpu-brick-buttercream, #fff8e6);
      color: #7c5200;
    }

    .mic-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #14a66d;
      flex-shrink: 0;
    }

    .mic-status-pill[data-mode='pad'] .mic-dot {
      background: #d49514;
    }

    @media (prefers-color-scheme: dark) {
      .mic-status-pill {
        border-color: #2ea877;
        background: #133126;
        color: #9bf2cc;
      }

      .mic-status-pill[data-mode='pad'] {
        border-color: #c99224;
        background: #332613;
        color: #ffe394;
      }

      .mic-dot {
        background: #3de09d;
      }

      .mic-status-pill[data-mode='pad'] .mic-dot {
        background: #ffd15c;
      }
    }

    .stage-focus-badge {
      display: inline-flex;
      align-items: center;
      min-height: 32px;
      padding: 4px 12px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-brick-lavender, #f7f1ff);
      border: 1.5px solid rgba(142, 86, 242, 0.35);
      color: var(--onpu-orchid-strong, #6930c3);
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.78rem;
      font-weight: 900;
      white-space: nowrap;
    }

    /* Settings Dialog Content — Zero Horizontal Overflow at 390px / 820px / 1440px */
    .settings-body {
      display: flex;
      flex-direction: column;
      gap: 14px;
      width: 100%;
      min-width: 0;
      max-width: 100%;
      overflow-x: clip;
      padding-block: 4px;
    }

    .setting-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--onpu-border, #f2d8e6);
      min-width: 0;
      max-width: 100%;
    }

    .setting-row--sub {
      padding-left: 16px;
    }

    .setting-copy {
      flex: 1 1 200px;
      min-width: 0;
    }

    .setting-control {
      flex-shrink: 0;
      max-width: 100%;
    }

    .setting-row:last-child {
      border-bottom: none;
      padding-bottom: 0;
    }

    .setting-label {
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-weight: 800;
      font-size: 0.94rem;
      color: var(--onpu-ink, #3d2638);
      overflow-wrap: anywhere;
    }

    .setting-desc {
      font-size: 0.81rem;
      color: var(--onpu-ink-muted, #6b5066);
      margin-top: 2px;
      overflow-wrap: anywhere;
    }

    .setting-row-mixer {
      flex-direction: column;
      align-items: stretch;
    }

    .audio-mixer-grid {
      display: flex;
      flex-direction: column;
      gap: 8px;
      width: 100%;
      min-width: 0;
      padding: 10px 12px;
      border-radius: 14px;
      background: var(--onpu-surface, #fff9fd);
      border: 1.5px solid var(--onpu-border, #f2d8e6);
    }

    .mixer-row {
      display: block;
      min-width: 0;
    }

    .mixer-slider {
      display: block;
      width: 100%;
      min-width: 0;
      --en-slider-fill-background: var(--onpu-pink-strong, #c41d72);
      --en-slider-thumb-border-color: var(--onpu-pink-strong, #c41d72);
    }

    .admin-settings-link {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 7px 14px;
      border-radius: 999px;
      border: 1.5px solid var(--onpu-border, #f2d8e6);
      background: var(--onpu-surface, #ffffff);
      color: var(--onpu-orchid-strong, #6930c3);
      font-size: 0.84rem;
      font-weight: 800;
      text-decoration: none;
      white-space: nowrap;
      transition:
        border-color var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out),
        background-color var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out);
    }

    .admin-settings-link:hover {
      border-color: var(--onpu-orchid-strong, #6930c3);
      background: var(--onpu-brick-lavender, #f7f1ff);
    }

    .admin-settings-link:focus-visible {
      outline: 3px solid var(--onpu-orchid-strong, #6930c3);
      outline-offset: 2px;
    }

    /* Floating Pipon Coach Overlay (never takes vertical layout flow) */
    .pipon-float-layer {
      position: fixed;
      inset-block-end: calc(16px + env(safe-area-inset-bottom, 0px));
      inset-inline-end: 16px;
      z-index: 35;
      pointer-events: none;
      max-width: min(340px, calc(100vw - 24px));
      animation: onpu-hud-part-bottom 220ms var(--onpu-ease-out, cubic-bezier(0.23, 1, 0.32, 1)) both;
    }

    @media (min-width: 681px) {
      .pipon-float-layer[data-in-stage='true'] {
        inset-block-end: 204px;
      }
    }

    @media (max-width: 680px) {
      .pipon-float-layer {
        inset-block-end: calc(76px + env(safe-area-inset-bottom, 0px));
        inset-inline-end: 12px;
        max-width: min(310px, calc(100vw - 24px));
      }
    }

    /* Unified modal/sheet positioning built on shared onpuSheetStyles + onpu-icon-btn */
    .onpu-sheet-panel.sheet-panel-shell {
      position: relative;
      padding: 0;
      background: transparent;
      box-shadow: none;
    }

    @media (min-width: 640px) {
      .onpu-sheet-panel.sheet-panel-shell {
        max-width: 560px;
      }
    }

    .sheet-close-btn {
      position: absolute;
      top: 10px;
      inset-inline-end: 10px;
      z-index: 2;
      background: rgba(29, 18, 70, 0.72);
      color: #ffffff;
    }

    @media (hover: hover) and (pointer: fine) {
      .sheet-close-btn:hover:not(:disabled) {
        background: rgba(29, 18, 70, 0.9);
        color: #ffffff;
      }
    }

    .toast-banner {
      position: fixed;
      bottom: calc(18px + env(safe-area-inset-bottom, 0px));
      left: 50%;
      transform: translateX(-50%);
      z-index: 50;
      padding: 10px 18px;
      border-radius: var(--onpu-radius-pill, 9999px);
      background: var(--onpu-ink, #3d2638);
      border: 2px solid var(--onpu-gold, #f2b729);
      color: #ffffff;
      font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
      font-size: 0.86rem;
      font-weight: 800;
      white-space: nowrap;
      box-shadow: var(--onpu-shadow-lg);
    }

    .onpu-toast-region {
      z-index: 60;
      --en-toast-region-max-size: 92vw;
    }

    .onpu-toast {
      --en-toast-background: var(--onpu-surface, #3d2638);
      --en-toast-border-color: var(--onpu-gold, #f2b729);
      --en-toast-color: var(--onpu-ink, #3d2638);
      --en-toast-radius: var(--onpu-radius-pill, 9999px);
    }

    @media (prefers-color-scheme: dark) {
      .top-header {
        background-color: #221734;
        background-image:
          linear-gradient(180deg, rgba(38, 27, 56, 0.94) 0%, rgba(28, 19, 44, 0.96) 100%),
          repeating-linear-gradient(
            0deg,
            transparent 0px,
            transparent 19px,
            rgba(169, 127, 255, 0.14) 19px,
            rgba(169, 127, 255, 0.14) 20px
          ),
          repeating-linear-gradient(
            90deg,
            transparent 0px,
            transparent 43px,
            rgba(169, 127, 255, 0.11) 43px,
            rgba(169, 127, 255, 0.11) 44px
          );
        border-bottom-color: var(--onpu-border, #493663);
        box-shadow: 0 4px 18px rgba(5, 2, 12, 0.45);
      }

      .scallop-ribbon::after {
        background-image: radial-gradient(circle at 8px 10px, #221734 6px, transparent 6.6px);
      }

      .nav-tabs {
        --en-tab-selected-background: #ff6cb7;
        --en-tab-selected-color: #1a1228;
        --en-tab-indicator-color: #ffd15c;
        --en-tab-hover-background: rgba(255, 108, 183, 0.18);
        --en-tab-hover-color: #ffd4eb;
        --en-color-line: #493663;
      }

      .hud-pill[data-kind='streak'] {
        background: #3a1f28;
        border-color: #e88974;
        color: #ffd5cb;
      }

      .hud-pill[data-kind='stars'] {
        background: #342818;
        border-color: #e8ae2e;
        color: #ffe394;
      }

      .hud-pill[data-kind='xp'] {
        background: #172e3f;
        border-color: #4dd2f7;
        color: #b7f0ff;
      }

      .hud-pill[data-kind='rank'] {
        background: #3c1f40;
        border-color: #ff7cc0;
        color: #ffd6ec;
      }

      .stage-guide-pill {
        background: #1a3347;
        border-color: #4dd2f7;
        color: #b7f0ff;
        box-shadow: 0 2px 0 rgba(5, 2, 12, 0.45);
      }

      .candy-play-deck,
      .notebook-card,
      .fluency-card,
      .emblem-card,
      .emblem-tile,
      .keepsake-card,
      .keepsake-shell,
      .keepsake-charm,
      .trophy-stat,
      .etude-card,
      .world-album-card,
      .list-row {
        background: var(--onpu-card-gradient);
        border-color: var(--onpu-border, #493663);
        color: var(--onpu-ink, #f7eeff);
      }

      .chapter-star-badge {
        background: #342818;
        border-color: #e8ae2e;
        color: #ffe394;
      }

      .emblem-tile[data-locked='true'] {
        background: var(--onpu-surface-soft, #221734);
        border-color: var(--onpu-border, #493663);
      }
    }

    .hidden-input {
      display: none;
    }

    @media (prefers-reduced-motion: reduce) {
      .candy-btn,
      .stage-gem-btn,
      .back-pill,
      .gordon-chip,
      .combo-badge,
      .notebook-card,
      .energy-fill,
      .hud-xp-fill,
      .hud-pill-btn,
      .emblem-nav-btn,
      .victory-close-btn,
      .reopen-results-btn,
      .assist-chevron {
        transition: none;
      }
    }
  `,
  ];

  private getActiveRhythmPad(): OnpuRhythmPad | null {
    if (!this.inStage) return null;
    if (this.resultsPopoverOpen || this.settingsOpen || this.lastTake) return null;
    const modality = this.store.modality.get();
    if (modality !== 'clap-read') return null;
    const pad = this.renderRoot.querySelector<OnpuRhythmPad>('onpu-rhythm-pad');
    if (!pad || pad.disabled) return null;
    return pad;
  }

  private isEditableEventTarget(e: KeyboardEvent): boolean {
    if (typeof HTMLElement === 'undefined') return false;
    for (const node of e.composedPath()) {
      if (!(node instanceof HTMLElement)) continue;
      const tag = node.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || node.isContentEditable) {
        return true;
      }
    }
    return false;
  }

  private isInteractiveControlOutsidePad(e: KeyboardEvent, pad: OnpuRhythmPad): boolean {
    if (typeof HTMLElement === 'undefined') return false;
    for (const node of e.composedPath()) {
      if (node === pad) return false;
      if (!(node instanceof HTMLElement)) continue;
      const tag = node.tagName;
      if (
        tag === 'BUTTON' ||
        tag === 'A' ||
        tag === 'EN-BUTTON' ||
        tag === 'EN-SWITCH' ||
        tag === 'EN-SEGMENTED-ITEM' ||
        tag === 'EN-TAB'
      ) {
        return true;
      }
      const role = node.getAttribute('role');
      if (
        role === 'button' ||
        role === 'switch' ||
        role === 'tab' ||
        role === 'radio' ||
        role === 'checkbox'
      ) {
        return true;
      }
    }
    return false;
  }

  private readonly handleWindowKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && this.introOpen) {
      this.handleDismissIntro();
      return;
    }

    if (e.key === 'Escape' && this.stageIntroOpen) {
      this.handleDismissStageIntro();
      return;
    }

    if (e.key === 'Escape' && this.resultsPopoverOpen) {
      this.handleDismissVictory();
      return;
    }

    if (this.introOpen || this.stageIntroOpen || this.resultsPopoverOpen) return;

    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (this.isEditableEventTarget(e)) return;

    if (e.code !== 'Space' && e.key !== ' ') return;

    const pad = this.getActiveRhythmPad();
    if (!pad) return;

    const isTakeActive =
      this.telemetry.phase === 'recording' || this.telemetry.phase === 'counting-in';
    if (!isTakeActive && this.isInteractiveControlOutsidePad(e, pad)) {
      return;
    }

    e.preventDefault();
    if (e.repeat || this.spaceClapHeld) return;
    this.spaceClapHeld = true;
    pad.pressFromKeyboard();
  };

  private readonly handleWindowKeyUp = (e: KeyboardEvent): void => {
    if (e.code !== 'Space' && e.key !== ' ') return;
    if (!this.spaceClapHeld) return;
    e.preventDefault();
    this.spaceClapHeld = false;
    this.getActiveRhythmPad()?.releaseFromKeyboard();
  };

  private readonly handleWindowBlur = (): void => {
    if (!this.spaceClapHeld) return;
    this.spaceClapHeld = false;
    this.getActiveRhythmPad()?.releaseFromKeyboard();
  };

  private browserLocaleResolved = false;

  private persistBrowserLocale(locale: Locale): void {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
      } catch {
        // Ignore storage errors in restricted contexts
      }
    }
    const cs = (
      globalThis as unknown as {
        cookieStore?: { set: (o: { name: string; value: string; path?: string }) => Promise<void> };
      }
    ).cookieStore;
    if (cs) {
      void cs.set({ name: 'onpu_lang', value: locale, path: '/' }).catch(() => {});
    }
  }

  private resolveBrowserLocale(): { locale: Locale; fromQuery: boolean } | null {
    if (typeof window === 'undefined') return null;
    try {
      const param = new URLSearchParams(window.location.search).get('lang');
      if (param === 'en' || param === 'ja') {
        return { locale: param, fromQuery: true };
      }
    } catch {
      // Ignore malformed search params
    }
    try {
      const stored = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (stored === 'en' || stored === 'ja') {
        return { locale: stored, fromQuery: false };
      }
    } catch {
      // Ignore storage errors
    }
    if (typeof document !== 'undefined' && document.cookie) {
      const match = /(?:^|;\s*)onpu_lang=(ja|en)(?:;|$)/.exec(document.cookie);
      if (match?.[1] === 'en' || match?.[1] === 'ja') {
        return { locale: match[1], fromQuery: false };
      }
    }
    return null;
  }

  override willUpdate(changed: Map<PropertyKey, unknown>): void {
    if (
      !this.browserLocaleResolved &&
      changed.has('initialLocale') &&
      (this.initialLocale === 'ja' || this.initialLocale === 'en')
    ) {
      if (this.store.locale.get() !== this.initialLocale) {
        this.store.setLocale(this.initialLocale);
      }
    }
    this.syncStageIntroForCurrentStage();
  }

  private readonly handleSwUpdateAvailable = (e: Event): void => {
    const ce = e as CustomEvent<{ applyUpdate?: () => void }>;
    this.swApplyUpdate =
      typeof ce.detail?.applyUpdate === 'function' ? ce.detail.applyUpdate : null;
    this.swUpdateAvailable = true;
  };

  private handleApplySwUpdate(): void {
    this.swUpdateAvailable = false;
    if (this.swApplyUpdate) {
      this.swApplyUpdate();
    } else if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      this.mobileMediaQuery = window.matchMedia('(max-width: 680px)');
      this.isMobileViewport = this.mobileMediaQuery.matches;
      this.mobileMediaQuery.addEventListener('change', this.handleMobileMediaChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.handleWindowKeyDown, { capture: true });
      window.addEventListener('keyup', this.handleWindowKeyUp, { capture: true });
      window.addEventListener('blur', this.handleWindowBlur);
      window.addEventListener('onpu-sw-update-available', this.handleSwUpdateAvailable);
    }
  }

  protected override firstUpdated(): void {
    if (typeof window !== 'undefined') {
      // Apply client-only locale & persisted state AFTER Lit has hydrated the
      // SSR Declarative Shadow DOM so static hosts (e.g. GitHub Pages prerendered
      // in `ja`) never trigger a hydration mismatch or duplicate shadow DOM.
      const resolved = this.resolveBrowserLocale();
      if (resolved) {
        this.browserLocaleResolved = true;
        if (this.store.locale.get() !== resolved.locale) {
          this.store.setLocale(resolved.locale);
        }
        this.persistBrowserLocale(resolved.locale);
        if (resolved.fromQuery) {
          void this.repo.savePreferences({ locale: resolved.locale });
        }
      }

      try {
        if (window.localStorage.getItem(INTRO_SEEN_STORAGE_KEY) !== 'true') {
          this.introOpen = true;
        }
        const rawStageIntros = window.localStorage.getItem(STAGE_INTROS_SEEN_STORAGE_KEY);
        if (rawStageIntros) {
          const parsed: unknown = JSON.parse(rawStageIntros);
          if (Array.isArray(parsed)) {
            this.seenStageIntros = new Set(
              parsed.filter((item): item is string => typeof item === 'string'),
            );
          }
        }
      } catch {
        // Ignore storage errors in restricted environments
      }

      void this.hydrateFromRepository();
    }
  }

  private getCurrentStageIntroKey(): string | null {
    if (!this.inStage) return null;
    if (this.store.selectedEtudeId.get()) return null;
    const song = this.store.selectedSong.get();
    if (!song) return null;
    const stage = this.store.selectedStage.get();
    return `${song.id}:${stage}`;
  }

  private syncStageIntroForCurrentStage(): void {
    const key = this.getCurrentStageIntroKey();
    if (!key) {
      this.lastStageIntroKey = null;
      if (this.stageIntroOpen) {
        this.stageIntroOpen = false;
      }
      return;
    }
    if (key !== this.lastStageIntroKey) {
      this.lastStageIntroKey = key;
      this.stageIntroOpen = !this.introOpen && !this.seenStageIntros.has(key);
    }
  }

  private persistSeenStageIntros(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        STAGE_INTROS_SEEN_STORAGE_KEY,
        JSON.stringify([...this.seenStageIntros]),
      );
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  private handleOpenStageIntro(): void {
    if (!this.getCurrentStageIntroKey()) return;
    this.stageIntroOpen = true;
    this.playUiPop();
  }

  private handleDismissStageIntro(): void {
    const key = this.getCurrentStageIntroKey() ?? this.lastStageIntroKey;
    if (key) {
      this.seenStageIntros.add(key);
      this.persistSeenStageIntros();
    }
    this.stageIntroOpen = false;
    this.playUiPop();
  }

  private handleDismissIntro(): void {
    this.introOpen = false;
    this.playUiPop();
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(INTRO_SEEN_STORAGE_KEY, 'true');
      } catch {
        // Ignore storage errors in restricted environments
      }
    }
  }

  private handleIntroInstrumentChange(e: CustomEvent<OnpuIntroInstrumentDetail>): void {
    const next = e.detail.instrument;
    this.store.setInstrument(next);
    this.engine.stop();
    this.playUiPop();
    void this.repo.savePreferences({ instrument: next });
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.mobileMediaQuery) {
      this.mobileMediaQuery.removeEventListener('change', this.handleMobileMediaChange);
      this.mobileMediaQuery = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.handleWindowKeyDown, { capture: true });
      window.removeEventListener('keyup', this.handleWindowKeyUp, { capture: true });
      window.removeEventListener('blur', this.handleWindowBlur);
      window.removeEventListener('onpu-sw-update-available', this.handleSwUpdateAvailable);
    }
    this.spaceClapHeld = false;
    this.engine.stop();
    if (this.toastTimer) clearTimeout(this.toastTimer);
  }

  private async hydrateFromRepository(): Promise<void> {
    const snapshot = await this.repo.loadSnapshot();
    const prefs = snapshot.preferences;
    if (!this.browserLocaleResolved && (prefs.locale === 'en' || prefs.locale === 'ja')) {
      this.browserLocaleResolved = true;
      if (this.store.locale.get() !== prefs.locale) {
        this.store.setLocale(prefs.locale);
      }
      this.persistBrowserLocale(prefs.locale);
    }
    if (isInstrumentId(prefs.instrument)) {
      this.store.setInstrument(prefs.instrument);
    }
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
    if (prefs.showPlayhead !== undefined) {
      this.store.showPlayhead.set(prefs.showPlayhead);
    }
    if (prefs.metronomeEnabled !== undefined) {
      this.store.metronomeEnabled.set(prefs.metronomeEnabled);
    }
    if (prefs.metronomeFlashEnabled !== undefined) {
      this.store.metronomeFlashEnabled.set(prefs.metronomeFlashEnabled);
    }
    if (Array.isArray(prefs.dismissedTipIds)) {
      this.store.restoreAllTips();
      for (const tipId of prefs.dismissedTipIds) {
        if (typeof tipId === 'string' && tipId.length > 0) {
          this.store.dismissTip(tipId);
        }
      }
    }
    if (typeof prefs.calibratedLatencyMs === 'number') {
      this.calibratedLatencyMs = prefs.calibratedLatencyMs;
    }
    if (typeof prefs.sfxEnabled === 'boolean') {
      this.sfxEnabled = prefs.sfxEnabled;
      this.engine.setSfxEnabled(prefs.sfxEnabled);
    }
    if (prefs.audioLevels && typeof prefs.audioLevels === 'object') {
      const clamp01 = (v: unknown, fallback: number): number =>
        typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback;
      this.audioLevels = {
        playback: clamp01(prefs.audioLevels.playback, 1),
        backing: clamp01(prefs.audioLevels.backing, 1),
        metronome: clamp01(prefs.audioLevels.metronome, 1),
        sfx: clamp01(prefs.audioLevels.sfx, 1),
      };
      this.engine.setAudioLevels(this.audioLevels);
    }

    for (const card of snapshot.fsrsCards) {
      this.store.fsrsCards.set(card.atomId, card);
    }
    for (const prog of snapshot.stageProgress) {
      this.store.completedStages.set(prog.songId, prog.completed);
      this.store.completedRhythmStages.set(prog.songId, prog.rhythm);
      this.store.completedTrumpetStages.set(prog.songId, prog.trumpet);
    }
    // Restore the saved world/stage only now that progress is known, so the
    // store's strict unlock guard can clamp anything that is still locked.
    if (prefs.selectedSongId) {
      this.store.selectSong(prefs.selectedSongId, prefs.selectedStage);
    }
    for (const [key, stars] of Object.entries(snapshot.stageStars)) {
      this.store.stageStars.set(key, stars);
    }
    for (const [key, stars] of Object.entries(snapshot.etudeStars)) {
      this.store.etudeStars.set(key, stars);
    }
    this.store.prismXp.set(snapshot.prismXp);
    this.store.dailyXp.set(snapshot.dailyXp);
    this.store.streakDays.set(snapshot.streakDays);
    this.store.lastPracticeDate.set(snapshot.lastPracticeDate);

    if (snapshot.keepsakes.length > 0 && this.store.keepsakes.length === 0) {
      for (const k of snapshot.keepsakes) {
        this.store.keepsakes.push(k);
      }
    }
  }

  private async persistProgression(): Promise<void> {
    const stageStars: Record<string, StarCount> = {};
    for (const [k, v] of this.store.stageStars.entries()) {
      stageStars[k] = v;
    }
    const etudeStars: Record<string, StarCount> = {};
    for (const [k, v] of this.store.etudeStars.entries()) {
      etudeStars[k] = v;
    }
    await this.repo.saveProgression({
      stageStars,
      etudeStars,
      prismXp: this.store.prismXp.get(),
      dailyXp: this.store.dailyXp.get(),
      streakDays: this.store.streakDays.get(),
      lastPracticeDate: this.store.lastPracticeDate.get(),
    });
  }

  private showToast(msg: string): void {
    this.toastMessage = msg;
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastMessage = '';
    }, 3200);
  }

  private playUiPop(): void {
    if (!this.sfxEnabled) return;
    void this.engine.playButtonPop(this.store.concertPitchHz.get());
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
    if (next === 'quest-map' || next === 'rhythm-studio' || next === 'album') {
      this.activeTab = next;
      this.playUiPop();
    }
  }

  private clearActiveTakeReview(): void {
    this.lastTake = null;
    this.lastTakeReward = null;
    this.resultsPopoverOpen = false;
    this.selectedReviewEventIndex = null;
    this.playingMeasureReview = false;
    this.playingSavedTake = false;
  }

  private handleScopeChange(e: Event): void {
    const next = readEventString(e);
    if (next === 'through-line' || next === 'rhythm-only' || next === 'all') {
      this.store.setScopeFilter(next as ScopeFilter);
      this.clearActiveTakeReview();
      this.engine.stop();
      this.playUiPop();
    }
  }

  private handleModalityChange(e: Event): void {
    const next = readEventString(e);
    if (next === 'clap-read' || next === 'trumpet-mic') {
      this.store.setModality(next);
      this.clearActiveTakeReview();
      this.engine.stop();
      this.playUiPop();
    }
  }

  private handleMapSelectSong(e: CustomEvent<OnpuMapSelectSongDetail>): void {
    const { songId } = e.detail;
    this.store.selectSong(songId);
    this.clearActiveTakeReview();
    this.engine.stop();
    this.playUiPop();
    void this.repo.savePreferences({ selectedSongId: songId });
  }

  private scrollToTop(): void {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0 });
    }
  }

  private handleMapLaunchStage(e: CustomEvent<OnpuMapLaunchStageDetail>): void {
    const { songId, stage, recommendedModality } = e.detail;
    if (!this.store.isStageUnlocked(songId, stage)) return;
    this.store.selectSong(songId, stage);
    if (this.store.scopeFilter.get() === 'rhythm-only') {
      this.store.setModality('clap-read');
    } else {
      this.store.setModality(recommendedModality);
    }
    this.clearActiveTakeReview();
    this.engine.stop();
    this.playUiPop();
    this.inStage = true;
    this.scrollToTop();
    void this.repo.savePreferences({ selectedSongId: songId, selectedStage: stage });
  }

  private handleSpotlightLaunch(): void {
    const song = this.store.selectedSong.get();
    const stage = this.store.selectedStage.get();
    if (song && !this.store.isStageUnlocked(song.id, stage)) return;
    this.store.selectEtude(null);
    this.clearActiveTakeReview();
    this.engine.stop();
    this.playUiPop();
    this.inStage = true;
    this.scrollToTop();
  }

  private handleBackToMap(): void {
    const song = this.store.selectedSong.get();
    if (song) {
      const unlocked = this.storeView.value.unlockedStagesMap[song.id] ?? (1 as ThroughLineStage);
      const currentStage = this.store.selectedStage.get();
      const stars = this.storeView.value.songStarsMap[song.id];
      const currentCleared = (stars?.byStage[currentStage]?.best ?? 0) > 0;
      if (currentCleared) {
        const frontier = song.stages.find((s) => {
          const b = stars?.byStage[s.stage]?.best ?? 0;
          return s.stage <= unlocked && b === 0;
        });
        if (frontier && frontier.stage !== currentStage) {
          this.store.selectSong(song.id, frontier.stage);
        }
      }
    }
    this.clearActiveTakeReview();
    this.stageIntroOpen = false;
    this.lastStageIntroKey = null;
    this.toastMessage = '';
    this.engine.stop();
    this.playUiPop();
    this.inStage = false;
    this.activeTab = 'quest-map';
    this.scrollToTop();
  }

  private openAlbum(): void {
    this.clearActiveTakeReview();
    this.stageIntroOpen = false;
    this.lastStageIntroKey = null;
    this.toastMessage = '';
    this.engine.stop();
    this.playUiPop();
    this.inStage = false;
    this.activeTab = 'album';
    this.scrollToTop();
  }

  private handleDismissVictory(): void {
    this.resultsPopoverOpen = false;
    this.playUiPop();
  }

  private handleReviewClear(): void {
    this.engine.stop();
    this.clearActiveTakeReview();
    this.playUiPop();
  }

  private async handleReviewHearMeasure(measureIndex: number): Promise<void> {
    const exercise = this.store.activeExercise.get();
    if (!exercise) return;
    if (this.playingMeasureReview && this.telemetry.playingMeasureIndex === measureIndex) {
      this.engine.stop();
      return;
    }
    await this.engine.playMeasureReference(exercise, measureIndex, {
      tempoScale: this.store.tempoScale.get(),
      concertPitchHz: this.store.concertPitchHz.get(),
      metronomeEnabled: this.store.metronomeEnabled.get(),
      instrument: this.store.instrument.get(),
    });
  }

  private async handleReviewPlayRecording(): Promise<void> {
    const recordingId = this.lastTake?.recordingId;
    if (!recordingId) return;
    await this.engine.playSavedRecording(recordingId);
  }

  private handleAlbumPracticeRhythm(): void {
    this.clearActiveTakeReview();
    this.engine.stop();
    this.playUiPop();
    this.inStage = false;
    this.activeTab = 'rhythm-studio';
    this.scrollToTop();
  }

  private handleAlbumPracticeTrumpet(): void {
    const song = this.store.selectedSong.get() ?? this.store.pack.throughLines[0];
    if (!song) return;
    const unlocked = this.storeView.value.unlockedStagesMap[song.id] ?? (1 as ThroughLineStage);
    this.store.selectEtude(null);
    this.store.setScopeFilter('through-line');
    this.store.selectSong(song.id, unlocked);
    this.store.setModality('trumpet-mic');
    this.clearActiveTakeReview();
    this.engine.stop();
    this.inStage = true;
    this.playUiPop();
    this.scrollToTop();
    void this.repo.savePreferences({ selectedSongId: song.id, selectedStage: unlocked });
  }

  private handleAlbumSelectWorld(songId: string): void {
    if (!this.store.isWorldUnlocked(songId)) return;
    const unlocked = this.storeView.value.unlockedStagesMap[songId] ?? (1 as ThroughLineStage);
    this.store.selectEtude(null);
    this.store.selectSong(songId, unlocked);
    this.clearActiveTakeReview();
    this.engine.stop();
    this.inStage = false;
    this.activeTab = 'quest-map';
    this.playUiPop();
    this.scrollToTop();
    void this.repo.savePreferences({ selectedSongId: songId, selectedStage: unlocked });
  }

  private handleAlbumLaunchWorld(songId: string): void {
    if (!this.store.isWorldUnlocked(songId)) return;
    const unlocked = this.storeView.value.unlockedStagesMap[songId] ?? (1 as ThroughLineStage);
    this.store.selectEtude(null);
    this.store.selectSong(songId, unlocked);
    this.store.setModality(
      unlocked === 1 || this.store.scopeFilter.get() === 'rhythm-only'
        ? 'clap-read'
        : 'trumpet-mic',
    );
    this.clearActiveTakeReview();
    this.engine.stop();
    this.inStage = true;
    this.playUiPop();
    this.scrollToTop();
    void this.repo.savePreferences({ selectedSongId: songId, selectedStage: unlocked });
  }

  private handleLaunchReviewItem(item: {
    readonly atom: { readonly pillar: string; readonly stageTier: ThroughLineStage };
  }): void {
    const song = this.store.selectedSong.get() ?? this.store.pack.throughLines[0];
    if (!song) return;
    const unlocked = this.storeView.value.unlockedStagesMap[song.id] ?? (1 as ThroughLineStage);
    const targetStage = Math.min(item.atom.stageTier, unlocked) as ThroughLineStage;
    this.store.selectEtude(null);
    if (item.atom.pillar === 'rhythm-reading') {
      this.store.setScopeFilter('rhythm-only');
      this.store.setModality('clap-read');
    } else {
      this.store.setScopeFilter('through-line');
      this.store.setModality('trumpet-mic');
    }
    this.store.selectSong(song.id, targetStage);
    this.clearActiveTakeReview();
    this.engine.stop();
    this.inStage = true;
    this.playUiPop();
    this.scrollToTop();
    void this.repo.savePreferences({ selectedSongId: song.id, selectedStage: targetStage });
  }

  private handleReplayKeepsake(keepsake: KeepsakeRecord): void {
    const matchedEtude = PRISM_RHYTHM_ETUDES.find(
      (et) => et.id === keepsake.exerciseId || et.exercise.id === keepsake.exerciseId,
    );
    if (matchedEtude) {
      this.handleLaunchEtude(matchedEtude.id);
      return;
    }

    const matchedSong =
      this.store.pack.throughLines.find((s) =>
        s.stages.some(
          (st) =>
            st.rhythmExercise.id === keepsake.exerciseId ||
            st.trumpetExercise.id === keepsake.exerciseId,
        ),
      ) ??
      this.store.selectedSong.get() ??
      this.store.pack.throughLines[0];

    if (!matchedSong) return;
    const unlocked =
      this.storeView.value.unlockedStagesMap[matchedSong.id] ?? (1 as ThroughLineStage);
    const targetStage = Math.min(keepsake.stage, unlocked) as ThroughLineStage;

    this.store.selectEtude(null);
    this.store.selectSong(matchedSong.id, targetStage);
    this.store.setModality(keepsake.modality);
    this.clearActiveTakeReview();
    this.engine.stop();
    this.inStage = true;
    this.playUiPop();
    this.scrollToTop();
    void this.repo.savePreferences({ selectedSongId: matchedSong.id, selectedStage: targetStage });
  }

  private handleDismissTip(e: CustomEvent<OnpuCoachDismissDetail>): void {
    const tipId = e.detail?.tipId;
    if (!tipId) return;
    this.store.dismissTip(tipId);
    void this.repo.savePreferences({ dismissedTipIds: [...this.store.dismissedTipIds] });
  }

  private handleRestoreAllTips(): void {
    this.store.restoreAllTips();
    void this.repo.savePreferences({ dismissedTipIds: [] });
    this.playUiPop();
    this.showToast(
      this.store.locale.get() === 'ja'
        ? 'ピポンのヒントをすべて再表示したよ！'
        : 'All Pipon tips are back on!',
    );
  }

  private handleAdjustTempo(deltaPct: number): void {
    const currentPct = Math.round(this.store.tempoScale.get() * 100);
    const nextPct = Math.max(60, Math.min(100, currentPct + deltaPct));
    this.store.setTempoScale(nextPct / 100);
    this.playUiPop();
  }

  private async handleListenToggle(): Promise<void> {
    if (this.telemetry.phase === 'listening') {
      this.engine.pauseReference();
      return;
    }
    if (this.telemetry.phase === 'paused') {
      this.engine.resumeReference();
      return;
    }
    await this.handleListen();
  }

  private async handleListen(): Promise<void> {
    const exercise = this.store.activeExercise.get();
    if (!exercise) return;
    this.gordonStep = 1;
    await this.engine.playReference(exercise, {
      tempoScale: this.store.tempoScale.get(),
      concertPitchHz: this.store.concertPitchHz.get(),
      metronomeEnabled: this.store.metronomeEnabled.get(),
      disappearingMetronome: this.store.disappearingMetronome.get(),
      instrument: this.store.instrument.get(),
    });
  }

  private async handleStartTake(): Promise<void> {
    if (this.stageIntroOpen) return;
    const exercise = this.store.activeExercise.get();
    if (!exercise) return;
    this.clearActiveTakeReview();
    const modality = this.store.modality.get();
    this.gordonStep = modality === 'clap-read' ? 2 : 4;

    await this.engine.startTake({
      exercise,
      modality,
      tempoScale: this.store.tempoScale.get(),
      concertPitchHz: this.store.concertPitchHz.get(),
      metronomeEnabled: this.store.metronomeEnabled.get(),
      disappearingMetronome: this.store.disappearingMetronome.get(),
      locale: this.store.locale.get(),
      calibratedLatencyMs: this.calibratedLatencyMs,
      retryCount: this.retryCount,
      usedSubdivisionAssist: this.store.showRhythmSyllables.get(),
      useMic: modality === 'trumpet-mic' || (modality === 'clap-read' && this.useMicInClapMode),
      showFingerings: this.store.showFingerings.get(),
      instrument: this.store.instrument.get(),
    });
  }

  /**
   * Programmatically end the live take and score it immediately. Learners never
   * see a Score control while playing — takes auto-score at the end of the
   * exercise — so this exists for automation (e.g. E2E tests) only.
   */
  async finishTakeNow(): Promise<void> {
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
    this.resultsPopoverOpen = true;
    const breakdown = summarizeTakeBreakdown(result.diagnostics.evaluations);
    this.selectedReviewEventIndex =
      breakdown.issueEventIndices[0] ??
      result.diagnostics.evaluations[0]?.expected.printedEventIndex ??
      0;

    const exercise = this.store.activeExercise.get();
    if (!exercise) return;

    const nowIso = new Date().toISOString();
    const rating = result.diagnostics.suggestedRating;
    const selectedEtudeId = this.store.selectedEtudeId.get();

    const isEtude = Boolean(selectedEtudeId) || !exercise.throughLineId;
    const rewardKey = isEtude
      ? (selectedEtudeId ?? exercise.id)
      : `${exercise.throughLineId}:${exercise.stage}:${exercise.pillar === 'rhythm-reading' ? 'rhythm' : 'trumpet'}`;
    const restOrTieErrors = result.diagnostics.restViolations + result.diagnostics.tieViolations;

    const reward = this.store.recordTakeReward({
      key: rewardKey,
      kind: isEtude ? 'etude' : 'song-stage',
      accuracyScore: result.diagnostics.accuracyScore,
      restOrTieErrors,
      maxCombo: result.maxCombo,
      nowIso,
    });
    this.lastTakeReward = reward;

    void this.engine.playStarCelebration(reward.stars, this.store.concertPitchHz.get());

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

    if ((rating >= 3 || reward.stars >= 1) && exercise.throughLineId) {
      const pillar = exercise.pillar === 'rhythm-reading' ? 'rhythm-reading' : 'trumpet-pitch';
      this.store.markStageCompleted(exercise.throughLineId, exercise.stage, pillar);
      await this.repo.saveStageProgress({
        songId: exercise.throughLineId,
        completed: this.store.completedStages.get(exercise.throughLineId) ?? [],
        rhythm: this.store.completedRhythmStages.get(exercise.throughLineId) ?? [],
        trumpet: this.store.completedTrumpetStages.get(exercise.throughLineId) ?? [],
      });
    }

    await this.persistProgression();
    this.retryCount = rating === 1 ? this.retryCount + 1 : 0;
  }

  private buildVictoryContinuation(
    locale: Locale,
    passed: boolean,
  ): {
    readonly canAdvance: boolean;
    readonly nextActionLabel: string;
    readonly nextSuggestions: readonly VictoryNextSuggestion[];
  } {
    const etudeId = this.store.selectedEtudeId.get();
    const instProfile = getInstrumentProfile(this.store.instrument.get());
    const modality = this.store.modality.get();

    if (etudeId) {
      const idx = PRISM_RHYTHM_ETUDES.findIndex((item) => item.id === etudeId);
      const nextEtude = idx >= 0 ? PRISM_RHYTHM_ETUDES[idx + 1] : undefined;
      if (nextEtude) {
        return {
          canAdvance: passed,
          nextActionLabel: locale === 'ja' ? 'つぎのノートへ' : 'Next Notebook',
          nextSuggestions: [],
        };
      }
      // Last Clap Dojo notebook: offer returning to Quest Map or trying a World stage
      const song = this.store.selectedSong.get() ?? this.store.pack.throughLines[0];
      return {
        canAdvance: passed,
        nextActionLabel: locale === 'ja' ? 'ワールドへちょうせん！' : 'Enter World Quest!',
        nextSuggestions: passed
          ? [
              ...(song
                ? [
                    {
                      id: 'dojo-to-world',
                      kind: 'next-world' as const,
                      targetId: song.id,
                      label: locale === 'ja' ? song.title.ja : song.title.en,
                      sublabel: locale === 'ja' ? 'ステージへ' : 'Play World',
                    },
                  ]
                : []),
              {
                id: 'dojo-to-map',
                kind: 'map' as const,
                label: locale === 'ja' ? 'ぼうけんマップ' : 'Quest Map',
              },
            ]
          : [],
      };
    }

    const song = this.store.selectedSong.get();
    const currentStage = this.store.selectedStage.get();
    if (!song) {
      return { canAdvance: false, nextActionLabel: '', nextSuggestions: [] };
    }

    if (currentStage < 5) {
      const nextStageUnlocked = this.store.isStageUnlocked(
        song.id,
        (currentStage + 1) as ThroughLineStage,
      );
      return {
        canAdvance: passed && nextStageUnlocked,
        nextActionLabel:
          locale === 'ja' ? `ステージ${currentStage + 1}へ` : `Stage ${currentStage + 1}`,
        nextSuggestions: [],
      };
    }

    // End of World (Stage 5)! Offer productive next steps instead of stranding the learner on Stage 5.
    const songs = this.store.pack.throughLines;
    const songIdx = songs.findIndex((s) => s.id === song.id);
    const nextWorldCandidate = songIdx >= 0 ? songs[songIdx + 1] : undefined;
    // Only surface the next world once every stage of this (and every earlier) world is cleared.
    const nextWorld =
      nextWorldCandidate && this.store.isWorldUnlocked(nextWorldCandidate.id)
        ? nextWorldCandidate
        : undefined;
    const suggestions: VictoryNextSuggestion[] = [];

    if (nextWorld) {
      suggestions.push({
        id: `world-${nextWorld.id}`,
        kind: 'next-world',
        targetId: nextWorld.id,
        label:
          locale === 'ja'
            ? `つぎのワールド: ${nextWorld.title.ja}`
            : `Next World: ${nextWorld.title.en}`,
        sublabel: locale === 'ja' ? 'ステージ1から' : 'Stage 1',
      });
    }

    // Suggest the complementary pillar on this Finale (e.g., Clap -> Instrument or Instrument -> Clap)
    if (modality === 'clap-read') {
      suggestions.push({
        id: 'other-pillar-instrument',
        kind: 'other-pillar',
        targetId: 'trumpet-mic',
        label:
          locale === 'ja'
            ? `${instProfile.shortName.ja}でフィナーレ演奏`
            : `Play Finale on ${instProfile.shortName.en}`,
      });
    } else {
      suggestions.push({
        id: 'other-pillar-clap',
        kind: 'other-pillar',
        targetId: 'clap-read',
        label: locale === 'ja' ? '手拍子でリズム総仕上げ' : 'Clap Finale Rhythm Check',
      });
    }

    // Suggest a due Sparkle Review or an unmastered Clap Dojo notebook
    const dueItem = this.store.dueQueue.get()[0];
    if (dueItem) {
      suggestions.push({
        id: 'due-review',
        kind: 'review',
        targetId: dueItem.atom.id,
        label: locale === 'ja' ? '今日のきらめき復習' : "Today's Sparkle Review",
        sublabel: locale === 'ja' ? dueItem.atom.name.ja : dueItem.atom.name.en,
      });
    } else {
      const nextUnmasteredEtude = PRISM_RHYTHM_ETUDES.find(
        (et) => (this.store.etudeStars.get(et.id) ?? 0) < 3,
      );
      if (nextUnmasteredEtude) {
        suggestions.push({
          id: `etude-${nextUnmasteredEtude.id}`,
          kind: 'etude',
          targetId: nextUnmasteredEtude.id,
          label:
            locale === 'ja'
              ? `手拍子道場: ${nextUnmasteredEtude.title.ja}`
              : `Clap Dojo: ${nextUnmasteredEtude.title.en}`,
        });
      }
    }

    // If this was the final world, also link cleanly to the Quest Map
    if (!nextWorld) {
      suggestions.push({
        id: 'back-to-map',
        kind: 'map',
        label: locale === 'ja' ? 'ぼうけんマップへ' : 'Explore Quest Map',
      });
    }

    return {
      canAdvance: passed,
      nextActionLabel: nextWorld
        ? locale === 'ja'
          ? `ワールド${nextWorld.trackNumber}へ！`
          : `Enter World ${nextWorld.trackNumber}!`
        : locale === 'ja'
          ? 'つぎのおすすめへ'
          : 'Next Recommended Quest',
      nextSuggestions: passed ? suggestions : [],
    };
  }

  private handleVictorySuggestion(e: CustomEvent<VictoryNextSuggestion>): void {
    const item = e.detail;
    if (!item) return;
    this.playUiPop();
    this.clearActiveTakeReview();
    this.engine.stop();

    if (item.kind === 'next-world' && item.targetId) {
      if (!this.store.isWorldUnlocked(item.targetId)) {
        this.inStage = false;
        this.activeTab = 'quest-map';
        return;
      }
      this.store.selectEtude(null);
      this.store.selectSong(item.targetId, 1);
      this.store.setModality('clap-read');
      this.inStage = true;
      void this.repo.savePreferences({ selectedSongId: item.targetId, selectedStage: 1 });
      return;
    }

    if (item.kind === 'other-pillar' && item.targetId) {
      this.store.setModality(item.targetId as PracticeModality);
      return;
    }

    if (item.kind === 'etude' && item.targetId) {
      this.store.selectEtude(item.targetId);
      this.store.setModality('clap-read');
      this.inStage = true;
      return;
    }

    if (item.kind === 'review' && item.targetId) {
      const dueItem = this.store.dueQueue.get().find((d) => d.atom.id === item.targetId);
      if (dueItem) {
        this.handleLaunchReviewItem(dueItem);
        return;
      }
    }

    this.inStage = false;
    this.activeTab = 'quest-map';
  }

  private handleVictoryNext(): void {
    this.playUiPop();
    const etudeId = this.store.selectedEtudeId.get();
    if (etudeId) {
      const idx = PRISM_RHYTHM_ETUDES.findIndex((item) => item.id === etudeId);
      const nextEtude = idx >= 0 ? PRISM_RHYTHM_ETUDES[idx + 1] : undefined;
      if (nextEtude) {
        this.store.selectEtude(nextEtude.id);
        this.clearActiveTakeReview();
        this.engine.stop();
        return;
      }
      const fallbackSong = this.store.selectedSong.get() ?? this.store.pack.throughLines[0];
      this.store.selectEtude(null);
      this.clearActiveTakeReview();
      this.engine.stop();
      if (fallbackSong) {
        const unlocked = this.storeView.value.unlockedStagesMap[fallbackSong.id] ?? 1;
        this.store.selectSong(fallbackSong.id, unlocked);
        this.inStage = true;
        return;
      }
      this.inStage = false;
      this.activeTab = 'quest-map';
      return;
    }

    const song = this.store.selectedSong.get();
    const currentStage = this.store.selectedStage.get();
    if (song && currentStage < 5) {
      const nextStage = (currentStage + 1) as ThroughLineStage;
      if (!this.store.isStageUnlocked(song.id, nextStage)) {
        return;
      }
      this.store.selectStage(nextStage);
      this.clearActiveTakeReview();
      this.engine.stop();
      void this.repo.savePreferences({ selectedStage: nextStage });
      return;
    }

    // End of World (Stage 5): advance directly to Next World Stage 1, or to highest-priority review/map
    if (song && currentStage === 5) {
      const songs = this.store.pack.throughLines;
      const songIdx = songs.findIndex((s) => s.id === song.id);
      const nextWorld = songIdx >= 0 ? songs[songIdx + 1] : undefined;
      this.clearActiveTakeReview();
      this.engine.stop();
      if (nextWorld && this.store.isWorldUnlocked(nextWorld.id)) {
        this.store.selectSong(nextWorld.id, 1);
        this.store.setModality('clap-read');
        this.inStage = true;
        void this.repo.savePreferences({ selectedSongId: nextWorld.id, selectedStage: 1 });
        return;
      }
      const dueItem = this.store.dueQueue.get()[0];
      if (dueItem) {
        this.handleLaunchReviewItem(dueItem);
        return;
      }
      this.inStage = false;
      this.activeTab = 'quest-map';
    }
  }

  private handleVictoryReplay(): void {
    this.playUiPop();
    void this.handleStartTake();
  }

  private handleMicroRepair(): void {
    this.store.setTempoScale(0.75);
    this.store.showRhythmSyllables.set(true);
    this.store.setModality('clap-read');
    this.clearActiveTakeReview();
    this.showToast(
      this.store.locale.get() === 'ja'
        ? 'スロー魔法リプレイ（75%テンポ）でリズムを整えよう！'
        : 'Starting Slow-Mo Magic Replay at 75% tempo!',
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
    this.playUiPop();
    this.showToast(
      this.store.locale.get() === 'ja'
        ? 'プリズムアルバムにピン留めしたよ！'
        : 'Pinned to your Prism Album!',
    );
  }

  private handleLaunchEtude(etudeId: string): void {
    this.store.selectEtude(etudeId);
    this.store.setModality('clap-read');
    this.inStage = true;
    this.clearActiveTakeReview();
    this.engine.stop();
    this.playUiPop();
    this.scrollToTop();
  }

  private triggerInstrumentTap(writtenMidi: number): void {
    const isTakeActive =
      this.telemetry.phase === 'recording' || this.telemetry.phase === 'counting-in';
    if (this.previewSoundEnabled || !isTakeActive) {
      void this.engine.playMutedPreview(
        writtenMidi,
        this.store.concertPitchHz.get(),
        this.store.instrument.get(),
      );
    }
  }

  private handleInstrumentNotePreview(e: CustomEvent<OnpuInstrumentNoteDetail>): void {
    this.triggerInstrumentTap(e.detail.writtenMidi);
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
      locale === 'ja' ? 'タイミング補正が完了したよ！' : 'Timing synced for this device!';
  }

  private async handleExportJson(): Promise<void> {
    await this.persistProgression();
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

  private computeTimelineForExercise(
    exercise: ExerciseSpec,
    tempoScale = 1,
  ): readonly ScoreTimelineEvent[] {
    const effectiveBpm = Math.max(48, Math.round(exercise.tempoBpm * tempoScale));
    const transposeSemitones =
      exercise.staffNotation === 'rhythm'
        ? 0
        : getInstrumentProfile(this.store.instrument.get()).transposeSemitones;
    return buildScoreTimeline(exercise.scoreHtml, {
      tempoBpm: effectiveBpm,
      transposeSemitones,
    });
  }

  private computeFingeringsForExercise(exercise: ExerciseSpec): string[] {
    if (exercise.staffNotation === 'rhythm') return [];
    if (!getInstrumentProfile(this.store.instrument.get()).supportsFingerings) return [];
    const timeline = this.computeTimelineForExercise(exercise, 1);
    return timeline.map((ev) => {
      if (ev.kind === 'rest' || ev.writtenMidi === undefined) return '';
      return getValveFingering(ev.writtenMidi)?.label ?? '';
    });
  }

  /* ============================================================
   * Crisp Inline SVG Icons (Zero raw emoji standing in for icons)
   * ============================================================ */
  private renderStarSvg(filled = true, size = 15) {
    return html`
      <svg width=${size} height=${size} viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 2.2 L15 8.4 L21.8 9.4 L16.9 14.2 L18.1 21 L12 17.8 L5.9 21 L7.1 14.2 L2.2 9.4 L9 8.4 Z"
          fill=${filled ? '#F2B729' : '#ECE3F4'}
          stroke=${filled ? '#966400' : '#BFAFD0'}
          stroke-width="1.6"
          stroke-linejoin="round"
        />
      </svg>
    `;
  }

  private renderFlameSvg(size = 15) {
    return html`
      <svg width=${size} height=${size} viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12.6 2.4 C15.2 5.4, 18.8 8.3, 18.8 13.3 A6.8 6.8 0 1 1 5.2 13.3 C5.2 10.2, 7.1 7.8, 9.2 6.2 C9.2 8.4, 10.6 9.6, 11.4 9.6 C11.1 7.1, 11.6 4.4, 12.6 2.4 Z"
          fill="#F95D3A"
          stroke="#A62C1C"
          stroke-width="1.4"
          stroke-linejoin="round"
        />
        <path
          d="M12 11.5 C13.6 13.2, 14.8 14.6, 14.8 16.4 A2.8 2.8 0 1 1 9.2 16.4 C9.2 14.8, 10.4 13.2, 12 11.5 Z"
          fill="#FFE44D"
        />
      </svg>
    `;
  }

  private renderSparkleSvg(size = 15, color = 'currentColor') {
    return html`
      <svg width=${size} height=${size} viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 2 L14.6 9.4 L22 12 L14.6 14.6 L12 22 L9.4 14.6 L2 12 L9.4 9.4 Z"
          fill=${color}
        />
      </svg>
    `;
  }

  private renderCrownSvg(size = 15) {
    return html`
      <svg width=${size} height=${size} viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M3 18 L5 7 L10 12 L12 5 L14 12 L19 7 L21 18 Z"
          fill="#F2B729"
          stroke="#966400"
          stroke-width="1.5"
          stroke-linejoin="round"
        />
        <circle cx="12" cy="14" r="1.7" fill="#C41D72" />
      </svg>
    `;
  }

  private renderTabIcon(tab: ActiveTab) {
    switch (tab) {
      case 'quest-map':
        return html`<span class="tab-icon" aria-hidden="true">${renderOnpuAppIcon('map', 22)}</span>`;
      case 'rhythm-studio':
        return html`<span class="tab-icon" aria-hidden="true">${renderOnpuAppIcon('practice', 22)}</span>`;
      case 'album':
        return html`<span class="tab-icon" aria-hidden="true">${renderOnpuAppIcon('album', 22)}</span>`;
    }
  }

  private renderPlayTriangleSvg(size = 16) {
    return html`
      <svg width=${size} height=${size} viewBox="0 0 20 20" aria-hidden="true" style="margin-inline-start:2px">
        <path d="M5 3.5 L16.5 10 L5 16.5 Z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" />
      </svg>
    `;
  }

  private renderPauseBarsSvg(size = 16) {
    return html`
      <svg width=${size} height=${size} viewBox="0 0 20 20" aria-hidden="true">
        <rect x="4.5" y="3.5" width="4" height="13" rx="1.4" fill="currentColor" />
        <rect x="11.5" y="3.5" width="4" height="13" rx="1.4" fill="currentColor" />
      </svg>
    `;
  }

  private renderHeader(locale: Locale, furigana: boolean) {
    const {
      streakDays,
      totalStars,
      maxStars,
      dailyXp,
      dailyXpGoal,
      dailyGoalPercent,
      learnerRank,
    } = this.storeView.value;

    const rankTitle = locale === 'ja' ? learnerRank.titleJa : learnerRank.titleEn;

    return html`
      <header class="top-header">
        <div class="scallop-ribbon" aria-hidden="true"></div>
        <div class="header-inner">
          <div class="brand">
            <span class="brand-emblem" aria-hidden="true">
              ${this.renderStarSvg(true, 20)}
            </span>
            <div class="brand-copy">
              <h1 class="brand-title onpu-sticker-heading">
                <onpu-ruby-text
                  .text=${APP_TITLE_RUBY}
                  .locale=${locale}
                  .furigana=${furigana}
                ></onpu-ruby-text>
              </h1>
              <span class="brand-sub-pill">PRISM FANFARE · B♭</span>
            </div>
          </div>

          <div
            class="adventure-hud"
            data-testid="adventure-hud"
            role="status"
            aria-label=${locale === 'ja' ? 'ぼうけんステータス' : 'Adventure Progress HUD'}
          >
            <span
              class="hud-pill"
              data-kind="streak"
              data-testid="hud-streak"
              aria-label=${locale === 'ja' ? `れんぞく練習 ${streakDays}日` : `${streakDays}-day streak`}
            >
              ${this.renderFlameSvg(14)}
              <span>${locale === 'ja' ? `${streakDays}日` : `${streakDays}d`}</span>
            </span>

            <button
              type="button"
              class="hud-pill hud-pill-btn"
              data-kind="stars"
              data-testid="hud-stars"
              @click=${this.openAlbum}
            >
              ${this.renderStarSvg(true, 14)}
              <span class="sr-only">${locale === 'ja' ? '集めたスター ' : 'Total stars '}</span>
              <span>${totalStars} / ${maxStars}</span>
              <span class="sr-only">
                ${locale === 'ja' ? '（プリズムアルバムを開く）' : ' (Open Prism Album)'}
              </span>
            </button>

            <span
              class="hud-pill"
              data-kind="xp"
              data-testid="hud-daily-xp"
              aria-label=${locale === 'ja' ? `きょうの目標 ${dailyXp}/${dailyXpGoal} XP` : `Daily XP goal ${dailyXp} of ${dailyXpGoal}`}
            >
              ${this.renderSparkleSvg(13, '#0A7A9E')}
              <span>${dailyXp} / ${dailyXpGoal} XP</span>
              <span class="hud-xp-mini" aria-hidden="true">
                <span class="hud-xp-fill" style="width:${dailyGoalPercent}%"></span>
              </span>
            </span>

            <button
              type="button"
              class="hud-pill hud-pill-btn"
              data-kind="rank"
              data-testid="hud-rank"
              @click=${this.openAlbum}
            >
              ${this.renderCrownSvg(14)}
              <span class="sr-only">
                ${locale === 'ja' ? `ランク Lv.${learnerRank.level} ` : `Rank Lv.${learnerRank.level} `}
              </span>
              <span class="rank-full">${rankTitle}</span>
              <span class="rank-short" aria-hidden="true">Lv.${learnerRank.level}</span>
              <span class="sr-only">
                ${locale === 'ja' ? '（アルバムを開く）' : ' (Open Album)'}
              </span>
            </button>
          </div>

          <div class="header-controls">
            ${
              this.inStage
                ? html`
                  <en-button
                    variant="secondary"
                    class="onpu-btn-compact hud-btn header-stage-btn"
                    data-testid="back-to-map-button"
                    aria-label=${locale === 'ja' ? 'マップにもどる' : 'Back to map'}
                    @click=${this.handleBackToMap}
                  >
                    <span slot="prefix" aria-hidden="true">${renderOnpuIcon('back', 14)}</span>
                    <span slot="label">${locale === 'ja' ? 'マップ' : 'Map'}</span>
                  </en-button>
                  ${
                    !this.storeView.value.selectedEtudeId && this.storeView.value.selectedStageSpec
                      ? html`
                        <en-button
                          variant="ghost"
                          icon-only
                          class="header-stage-guide-btn"
                          data-testid="stage-intro-button"
                          aria-label=${locale === 'ja' ? 'このステージのガイドを見る' : 'Open stage concept guide'}
                          @click=${this.handleOpenStageIntro}
                        >
                          <span slot="prefix" aria-hidden="true">${renderOnpuIcon('guide', 18)}</span>
                        </en-button>
                      `
                      : nothing
                  }
                `
                : nothing
            }
            <en-button
              variant="ghost"
              icon-only
              class="settings-btn"
              data-testid="settings-button"
              aria-label=${locale === 'ja' ? 'せってい' : 'Settings'}
              @click=${() => {
                this.settingsOpen = true;
                this.playUiPop();
              }}
            >
              <span slot="prefix" aria-hidden="true">${renderOnpuAppIcon('gear', 22)}</span>
            </en-button>
          </div>
        </div>
      </header>
    `;
  }

  private renderQuestMapTab(locale: Locale, furigana: boolean) {
    const {
      instrument,
      scopeFilter: scope,
      selectedSong: song,
      selectedStage: stageNum,
      selectedStageSpec: stageSpec,
      songStarsMap,
      unlockedStagesMap,
      unlockedWorldsMap,
    } = this.storeView.value;

    const currentSongStars = song ? songStarsMap[song.id] : undefined;
    const currentStageStars = currentSongStars?.byStage[stageNum] ?? {
      rhythm: 0,
      trumpet: 0,
      best: 0,
    };

    return html`
      <div class="tab-content" data-testid="quest-map-view">
        <div class="quest-route-strip">
          <en-toggle-group
            joined
            class="compact-segmented"
            data-testid="scope-filter"
            label=""
            aria-label=${locale === 'ja' ? 'ぼうけんルート' : 'Quest Route'}
            .allowEmpty=${false}
            .items=${[
              { value: 'through-line', label: locale === 'ja' ? 'この1曲の道' : 'Song Path' },
              { value: 'rhythm-only', label: locale === 'ja' ? '手拍子ルート' : 'Clap Route' },
              { value: 'all', label: locale === 'ja' ? 'おすすめ復習' : 'Daily Mix' },
            ]}
            .value=${[scope]}
            @en-change=${this.handleScopeChange}
          ></en-toggle-group>
        </div>

        <div class="quest-grid">
          <onpu-quest-map
            data-testid="quest-map"
            .songs=${this.store.pack.throughLines}
            .selectedSongId=${song?.id ?? ''}
            .selectedStage=${stageNum}
            .locale=${locale}
            .instrument=${instrument}
            .furigana=${furigana}
            .songStarsMap=${songStarsMap}
            .unlockedStages=${unlockedStagesMap}
            .unlockedWorlds=${unlockedWorldsMap}
            .activeRoute=${scope}
            @onpu-map-select-song=${this.handleMapSelectSong}
            @onpu-map-launch-stage=${this.handleMapLaunchStage}
          ></onpu-quest-map>
        </div>

        <div
          class="map-dock"
          data-testid="map-dock"
          aria-label=${locale === 'ja' ? 'えらんだステージ' : 'Selected Stage'}
        >
          <div class="map-dock-title">
            ${
              stageSpec
                ? html`
                  <onpu-ruby-text
                    .text=${stageSpec.name}
                    .locale=${locale}
                    .furigana=${furigana}
                  ></onpu-ruby-text>
                `
                : nothing
            }
          </div>

          <div class="map-dock-orb">
            <onpu-jewel-button
              shape="orb"
              data-testid="map-play-cta"
              aria-label=${locale === 'ja' ? 'プレイ' : 'Play'}
              @click=${this.handleSpotlightLaunch}
            >
              <span slot="leading" aria-hidden="true">${this.renderPlayTriangleSvg(20)}</span>
              <span class="map-dock-orb-label">${locale === 'ja' ? 'プレイ' : 'Play'}</span>
            </onpu-jewel-button>
          </div>

          <span class="map-dock-stars">
            ${this.renderStarSvg(currentStageStars.best > 0, 14)}
            <span>${currentStageStars.best}/3</span>
          </span>
        </div>
      </div>
    `;
  }

  private resolveLiveMascotState(
    exercise: ExerciseSpec | null,
    showFingerings: boolean,
  ): {
    mood: MascotMood;
    message: RubyText | string;
    badgeJa: string;
    badgeEn: string;
  } {
    if (this.telemetry.phase === 'listening') {
      return {
        mood: 'listening',
        message: LISTEN_PIP_MSG_RUBY,
        badgeJa: 'お手本再生中',
        badgeEn: 'Listening',
      };
    }
    if (this.telemetry.phase === 'recording' || this.telemetry.phase === 'counting-in') {
      if (this.telemetry.feverActive) {
        return {
          mood: 'celebrating',
          message: FEVER_PIP_MSG_RUBY,
          badgeJa: 'FEVER!',
          badgeEn: 'FEVER!',
        };
      }
      if (this.telemetry.lastPadFeedback === 'rest-error') {
        return {
          mood: 'encouraging',
          message: REST_PIP_MSG_RUBY,
          badgeJa: '休符チェック',
          badgeEn: 'Rest Check',
        };
      }
      return {
        mood: 'cheering',
        message: PLAYING_PIP_MSG_RUBY,
        badgeJa: 'ライブ演奏中',
        badgeEn: 'Live Take',
      };
    }
    return {
      mood: 'idle',
      message: exercise
        ? resolveExerciseCoachTip(exercise, showFingerings, this.store.instrument.get())
        : PLAYING_PIP_MSG_RUBY,
      badgeJa: 'ピポンのヒント',
      badgeEn: 'Pipon Tip',
    };
  }

  private renderGameArena(locale: Locale, furigana: boolean) {
    const {
      instrument,
      modality,
      selectedStage: stageNum,
      selectedStageSpec: stageSpec,
      activeExercise: exercise,
      tempoScale,
      showRhythmSyllables: showSyllables,
      showFingerings,
      showPlayhead,
      metronomeEnabled,
      metronomeFlashEnabled,
      concertPitchHz,
      showConcertBadge,
      selectedEtudeId,
    } = this.storeView.value;

    const instProfile = getInstrumentProfile(instrument);
    const effectiveShowFingerings = showFingerings && instProfile.supportsFingerings;

    const effectiveBpm = exercise ? Math.max(48, Math.round(exercise.tempoBpm * tempoScale)) : 100;
    const tempoPct = Math.round(tempoScale * 100);
    const isListening = this.telemetry.phase === 'listening';
    const isPaused = this.telemetry.phase === 'paused';
    const isBusy = this.telemetry.phase !== 'idle';
    const isRecording =
      this.telemetry.phase === 'warming-up' ||
      this.telemetry.phase === 'recording' ||
      this.telemetry.phase === 'counting-in';

    const syllables = exercise ? deriveRhythmSyllablesForExercise(exercise, locale) : [];
    const fingerings = exercise ? this.computeFingeringsForExercise(exercise) : [];
    const engineTimeline = this.engine.getActiveTimeline();
    const activeTimeline =
      isBusy && engineTimeline.length > 0
        ? engineTimeline
        : exercise
          ? this.computeTimelineForExercise(exercise, tempoScale)
          : [];

    const padMode =
      exercise?.runner === 'sustain-pad'
        ? 'hold'
        : exercise?.runner === 'roadmap-read'
          ? 'roadmap'
          : 'clap';

    const beatPercent =
      this.telemetry.playheadBeat >= 0 && this.telemetry.totalBeats > 0
        ? Math.max(
            0,
            Math.min(
              100,
              Math.round((this.telemetry.playheadBeat / this.telemetry.totalBeats) * 100),
            ),
          )
        : 0;

    const beatReadout =
      this.telemetry.countInBeat > 0
        ? locale === 'ja'
          ? `カウント ${this.telemetry.countInBeat}`
          : `Count ${this.telemetry.countInBeat}`
        : isPaused
          ? locale === 'ja'
            ? '一時停止'
            : 'Paused'
          : this.telemetry.playheadBeat >= 0
            ? `${Math.min(this.telemetry.totalBeats, Math.ceil(this.telemetry.playheadBeat))} / ${this.telemetry.totalBeats}`
            : locale === 'ja'
              ? 'じゅんびOK'
              : 'Ready';

    const activeEtude = selectedEtudeId
      ? (PRISM_RHYTHM_ETUDES.find((et) => et.id === selectedEtudeId) ?? null)
      : null;

    const comboLabel = this.telemetry.feverActive
      ? `FEVER! ×${this.telemetry.comboCount}`
      : `×${this.telemetry.comboCount} COMBO`;

    const listenLabelJa = isListening ? '一時停止' : isPaused ? 'つづける' : 'お手本をきく';
    const listenLabelEn = isListening ? 'Pause' : isPaused ? 'Resume' : 'Listen';
    const recordLabel =
      modality === 'clap-read'
        ? locale === 'ja'
          ? 'スタート / 手拍子'
          : 'Start / Clap'
        : locale === 'ja'
          ? instProfile.playStartCta.ja
          : instProfile.playStartCta.en;

    const showMicBadge = this.telemetry.micActive || Boolean(this.telemetry.micErrorCode);

    const reviewTake = this.lastTake && !this.resultsPopoverOpen ? this.lastTake : null;
    const showReviewBar = Boolean(reviewTake && !isRecording);
    const selectedReviewEval =
      reviewTake && this.selectedReviewEventIndex !== null
        ? resolvePrintedEventEvaluation(
            reviewTake.diagnostics.evaluations,
            this.selectedReviewEventIndex,
          )
        : undefined;
    const reviewHighlightMeasureIndex = reviewTake
      ? (selectedReviewEval?.expected.measureIndex ??
        reviewTake.diagnostics.repairMeasureIndex ??
        null)
      : null;
    const reviewStars = Math.max(0, Math.min(3, this.lastTakeReward?.stars ?? 0));
    const reviewStarGlyphs = `${'★'.repeat(reviewStars)}${'☆'.repeat(3 - reviewStars)}`;
    const reviewAccuracyPct = reviewTake
      ? Math.round(reviewTake.diagnostics.accuracyScore * 100)
      : 0;

    const song = this.storeView.value.selectedSong;
    const songsList = this.store.pack.throughLines;
    const currentSongIdx = song ? songsList.findIndex((s) => s.id === song.id) : -1;
    const nextWorldForHud = currentSongIdx >= 0 ? songsList[currentSongIdx + 1] : undefined;
    const hudNextStageLabel: string | null =
      !activeEtude && song
        ? stageNum < 5 && this.store.isStageUnlocked(song.id, (stageNum + 1) as ThroughLineStage)
          ? locale === 'ja'
            ? `つぎのステージへ →`
            : `Next Stage →`
          : stageNum === 5 && nextWorldForHud && this.store.isWorldUnlocked(nextWorldForHud.id)
            ? locale === 'ja'
              ? `ワールド${nextWorldForHud.trackNumber}へ →`
              : `World ${nextWorldForHud.trackNumber} →`
            : null
        : null;

    const stagePolicy = getStageModalityProfile(stageNum);
    const scopeFilter = this.store.scopeFilter.get();
    const isDualStage =
      !activeEtude &&
      scopeFilter !== 'rhythm-only' &&
      stagePolicy.allowClap &&
      stagePolicy.allowInstrument;
    const isInstrumentTrack = modality !== 'clap-read';
    const comboFillPct = this.telemetry.feverActive
      ? 100
      : Math.min(
          100,
          Math.max(this.telemetry.comboCount > 0 ? 18 : 6, this.telemetry.comboCount * 14),
        );
    const padFeelText =
      this.telemetry.lastPadFeedback === 'hit'
        ? locale === 'ja'
          ? 'ぴったり！'
          : 'Great!'
        : this.telemetry.lastPadFeedback === 'early'
          ? locale === 'ja'
            ? 'すこしはやい'
            : 'Early'
          : this.telemetry.lastPadFeedback === 'late'
            ? locale === 'ja'
              ? 'すこしおそい'
              : 'Late'
            : this.telemetry.lastPadFeedback === 'rest-error'
              ? locale === 'ja'
                ? 'おやすみ！'
                : 'Rest!'
              : locale === 'ja'
                ? 'リズム'
                : 'Timing';

    const metronomeLedLit =
      metronomeFlashEnabled &&
      this.telemetry.metronomePulse &&
      (this.telemetry.countInBeat > 0 || metronomeEnabled);

    return html`
      <main class="game-arena-shell" data-testid="practice-view">
        <!-- Row 1: Slim Full-Width Play Progress Strip (also hosts Metronome LED & Mic status so bottom HUD never shifts) -->
        <section
          class="arena-progress-strip"
          data-testid="beat-energy-bar"
          aria-label=${locale === 'ja' ? '演奏の進行バー' : 'Play Progress'}
        >
          <span
            class="metronome-led"
            data-testid="metronome-led"
            data-enabled=${metronomeFlashEnabled ? 'true' : 'false'}
            data-lit=${metronomeLedLit ? 'true' : 'false'}
            data-downbeat=${this.telemetry.metronomeDownbeat ? 'true' : 'false'}
            aria-hidden="true"
            title=${locale === 'ja' ? 'メトロノームライト' : 'Metronome light'}
          ></span>
          <span class="energy-label">
            ${locale === 'ja' ? 'ビート' : 'Beat'}
          </span>
          <en-progress-bar
            class="energy-progress"
            data-fever=${this.telemetry.feverActive ? 'true' : 'false'}
            value=${beatPercent}
            max="100"
            label=${locale === 'ja' ? '演奏の進行エネルギー' : 'Live Beat Energy Progress'}
          ></en-progress-bar>
          ${
            showMicBadge
              ? html`
                <span
                  class="mic-status-pill"
                  data-testid="mic-status-badge"
                  data-mode=${this.telemetry.micActive ? 'mic' : 'pad'}
                  role="status"
                >
                  <span class="mic-dot" aria-hidden="true"></span>
                  <span>
                    ${
                      this.telemetry.micActive
                        ? locale === 'ja'
                          ? 'マイク'
                          : 'Mic'
                        : locale === 'ja'
                          ? 'タップ'
                          : 'Pad'
                    }
                  </span>
                </span>
              `
              : nothing
          }
          <span class="energy-readout">${beatReadout}</span>
        </section>

        <!-- Row 2: Open Centered Notation Stage -->
        <div class="arena-stage-center" data-testid="arena-stage-center">
          ${
            exercise
              ? html`
                <onpu-score-stage
                  compact
                  data-testid="score-stage"
                  .scoreHtml=${exercise.scoreHtml}
                  .locale=${locale}
                  .instrument=${instrument}
                  .notation=${exercise.staffNotation}
                  .title=${locale === 'ja' ? exercise.title.ja : exercise.title.en}
                  .timeline=${activeTimeline}
                  .playheadBeat=${this.telemetry.playheadBeat}
                  .totalBeats=${this.telemetry.totalBeats}
                  .countInBeat=${this.telemetry.countInBeat}
                  .isSilentBar=${this.telemetry.isSilentBar}
                  .showPlayhead=${showPlayhead}
                  .showRhythmSyllables=${showSyllables}
                  .showFingerings=${effectiveShowFingerings && exercise.staffNotation === 'treble'}
                  .rhythmSyllables=${syllables}
                  .fingerings=${fingerings}
                  .evaluations=${this.lastTake?.diagnostics.evaluations ?? []}
                  .selectedEventIndex=${reviewTake ? this.selectedReviewEventIndex : null}
                  .highlightMeasureIndex=${reviewHighlightMeasureIndex}
                  .accessibleSummary=${(() => {
                    const coachTip = resolveExerciseCoachTip(exercise, showFingerings, instrument);
                    return locale === 'ja'
                      ? `${exercise.title.ja}、${exercise.meter.beats}/${exercise.meter.beatType}拍子、テンポ${effectiveBpm}。${coachTip.ja}`
                      : `${exercise.title.en}, ${exercise.meter.beats}/${exercise.meter.beatType} meter, ${effectiveBpm} BPM. ${coachTip.en}`;
                  })()}
                  @onpu-event-select=${(e: CustomEvent<OnpuEventSelectDetail>) => {
                    this.selectedReviewEventIndex = e.detail.eventIndex;
                    this.playUiPop();
                  }}
                ></onpu-score-stage>
              `
              : nothing
          }
          ${
            showReviewBar && reviewTake
              ? html`
                <onpu-take-review-bar
                  embedded
                  data-testid="take-review-bar"
                  .locale=${locale}
                  .furigana=${furigana}
                  .showFingerings=${effectiveShowFingerings}
                  .evaluations=${reviewTake.diagnostics.evaluations}
                  .selectedEventIndex=${this.selectedReviewEventIndex}
                  .stars=${this.lastTakeReward?.stars ?? 0}
                  .accuracyPercent=${reviewAccuracyPct}
                  .hasRecording=${Boolean(reviewTake.recordingId)}
                  .playingRecording=${this.playingSavedTake}
                  .playingMeasure=${this.playingMeasureReview}
                  @onpu-review-select-event=${(e: CustomEvent<OnpuReviewSelectEventDetail>) => {
                    this.selectedReviewEventIndex = e.detail.eventIndex;
                    this.playUiPop();
                  }}
                  @onpu-review-open-popover=${() => {
                    this.resultsPopoverOpen = true;
                    this.playUiPop();
                  }}
                  @onpu-review-clear=${this.handleReviewClear}
                  @onpu-review-hear-measure=${(e: CustomEvent<OnpuReviewHearMeasureDetail>) => {
                    void this.handleReviewHearMeasure(e.detail.measureIndex);
                  }}
                  @onpu-review-play-recording=${this.handleReviewPlayRecording}
                  @onpu-review-slow-practice=${this.handleMicroRepair}
                ></onpu-take-review-bar>
              `
              : modality === 'trumpet-mic' && instrument !== 'trumpet'
                ? html`
                  <onpu-instrument-pad
                    data-testid="instrument-pad"
                    .mode=${instrument}
                    .locale=${locale}
                    .targetMidi=${this.telemetry.targetWrittenMidi}
                    .concertPitchHz=${concertPitchHz}
                    @onpu-instrument-note=${this.handleInstrumentNotePreview}
                  ></onpu-instrument-pad>
                `
                : nothing
          }
        </div>

        <!-- Row 3: Persistent 3-Column Bottom HUD (Bottom-Left stays static across Play & Review) -->
        <section
          class="arena-bottom-hud modality-deck"
          data-review=${showReviewBar ? 'true' : 'false'}
          data-split=${
            !showReviewBar && modality === 'trumpet-mic' && instrument !== 'trumpet'
              ? 'true'
              : 'false'
          }
          data-instrument-track=${!showReviewBar && modality === 'trumpet-mic' ? 'true' : 'false'}
          aria-label=${locale === 'ja' ? 'ステージ操作とライブメーター' : 'Stage Controls & Live Meter'}
        >
          <!-- Bottom-Left (Static across Play & Review): Identity -> Practice Controls -> Navigation -->
          <div
            class="hud-bottom-left"
            data-testid="hud-bottom-left"
            aria-label=${locale === 'ja' ? 'ステージ情報と設定' : 'Stage Metadata & Controls'}
          >
            <div class="hud-stage-meta">
              <span class="hud-stage-title" data-testid="stage-title-pill">
                ${
                  activeEtude
                    ? locale === 'ja'
                      ? `ノート${activeEtude.order}：${activeEtude.title.ja}`
                      : `Notebook ${activeEtude.order}: ${activeEtude.title.en}`
                    : stageSpec
                      ? html`
                        <onpu-ruby-text
                          .text=${stageSpec.name}
                          .locale=${locale}
                          .furigana=${furigana}
                        ></onpu-ruby-text>
                      `
                      : nothing
                }
              </span>
              ${
                !isDualStage
                  ? html`
                    <span class="hud-stage-sub" data-testid="stage-focus-badge">
                      ${
                        activeEtude || scopeFilter === 'rhythm-only'
                          ? locale === 'ja'
                            ? '手拍子・読譜'
                            : 'Rhythm Focus'
                          : locale === 'ja'
                            ? stagePolicy.badgeJa
                            : stagePolicy.badgeEn
                      }
                    </span>
                  `
                  : nothing
              }
            </div>

            <div class="hud-left-row">
              <div
                class="tempo-pill-group"
                data-testid="tempo-pill"
                role="group"
                aria-label=${locale === 'ja' ? 'テンポ調整' : 'Tempo control'}
              >
                <en-button
                  variant="ghost"
                  icon-only
                  class="onpu-icon-compact tempo-step-btn"
                  aria-label=${locale === 'ja' ? 'テンポをさげる' : 'Slower tempo'}
                  ?disabled=${tempoPct <= 60}
                  @click=${() => this.handleAdjustTempo(-5)}
                >
                  <span slot="prefix" aria-hidden="true">−</span>
                </en-button>
                <span>♩=${effectiveBpm}<span class="tempo-pct-text"> (${tempoPct}%)</span></span>
                <en-button
                  variant="ghost"
                  icon-only
                  class="onpu-icon-compact tempo-step-btn"
                  aria-label=${locale === 'ja' ? 'テンポをあげる' : 'Faster tempo'}
                  ?disabled=${tempoPct >= 100}
                  @click=${() => this.handleAdjustTempo(5)}
                >
                  <span slot="prefix" aria-hidden="true">+</span>
                </en-button>
              </div>

              ${
                isDualStage
                  ? html`
                    <en-toggle-group
                      joined
                      class="compact-segmented"
                      data-testid="modality-switch"
                      label=""
                      aria-label=${locale === 'ja' ? '練習トラック' : 'Stage Track'}
                      .allowEmpty=${false}
                      .items=${[
                        {
                          value: 'clap-read',
                          label: locale === 'ja' ? '手拍子' : 'Clap',
                        },
                        {
                          value: 'trumpet-mic',
                          label:
                            locale === 'ja'
                              ? instProfile.modePlayLabel.ja
                              : instProfile.modePlayLabel.en,
                        },
                      ]}
                      .value=${[isInstrumentTrack ? 'trumpet-mic' : 'clap-read']}
                      @en-change=${this.handleModalityChange}
                    ></en-toggle-group>
                  `
                  : nothing
              }
            </div>

            ${
              hudNextStageLabel
                ? html`
                  <div class="hud-left-row">
                    <en-button
                      variant="secondary"
                      class="onpu-btn-compact hud-next-stage-btn"
                      data-testid="hud-next-stage-button"
                      @click=${() => {
                        this.playUiPop();
                        this.handleVictoryNext();
                      }}
                    >
                      <span slot="label">${hudNextStageLabel}</span>
                    </en-button>
                  </div>
                `
                : nothing
            }
          </div>

          ${
            showReviewBar && reviewTake
              ? html`
                <div class="hud-review-slot">
                  <en-button
                    variant="secondary"
                    class="onpu-btn-compact reopen-results-btn"
                    data-testid="reopen-results-button"
                    @click=${() => {
                      this.resultsPopoverOpen = true;
                      this.playUiPop();
                    }}
                  >
                    <span slot="prefix" class="reopen-stars" aria-hidden="true">${reviewStarGlyphs}</span>
                    <span slot="label">
                      <span class="sr-only">
                        ${locale === 'ja' ? `星${reviewStars}つ、` : `${reviewStars} stars, `}
                      </span>
                      ${reviewAccuracyPct}% · ${locale === 'ja' ? '結果を見る' : 'Results'}
                    </span>
                  </en-button>
                </div>
              `
              : html`
                <!-- Bottom-Center: Unified Play -> Tap Circular Orb + Single Fixed-Height Transport Slot -->
                <div
                  class="hud-bottom-center"
                  data-testid="hud-bottom-center"
                  aria-label=${locale === 'ja' ? '再生・演奏コントロール' : 'Play & Tap Controls'}
                >
                  <div class="hud-center-orb-wrap">
                    ${
                      !isRecording
                        ? html`
                          <onpu-jewel-button
                            shape="orb"
                            data-testid="record-button"
                            ?disabled=${this.stageIntroOpen}
                            @click=${this.handleStartTake}
                          >
                            <span slot="leading" aria-hidden="true">${this.renderPlayTriangleSvg(20)}</span>
                            <span class="map-dock-orb-label">${locale === 'ja' ? 'プレイ' : 'Play'}</span>
                            <span class="sr-only"> · ${recordLabel}</span>
                          </onpu-jewel-button>
                        `
                        : modality === 'clap-read'
                          ? html`
                            <span class="sr-only" role="status" data-testid="take-in-progress">
                              ${
                                this.telemetry.phase === 'warming-up'
                                  ? locale === 'ja'
                                    ? '準備中…'
                                    : 'Getting ready…'
                                  : locale === 'ja'
                                    ? '演奏中…タップしてね！'
                                    : 'Playing… tap in time!'
                              }
                            </span>
                            <onpu-rhythm-pad
                              variant="orb"
                              data-testid="rhythm-pad"
                              .locale=${locale}
                              .mode=${padMode}
                              .active=${true}
                              .micLevel=${this.telemetry.micLevel}
                              .lastDynamic=${this.telemetry.lastDynamic}
                              .lastFeedback=${this.telemetry.lastPadFeedback}
                              .comboCount=${this.telemetry.comboCount}
                              @onpu-rhythm-down=${() => this.engine.recordPadDown()}
                              @onpu-rhythm-up=${() => this.engine.recordPadUp()}
                            ></onpu-rhythm-pad>
                          `
                          : html`
                            <span
                              class="stage-start-orb"
                              data-live=${this.telemetry.phase === 'warming-up' ? 'warming-up' : 'true'}
                              role="status"
                              data-testid="take-in-progress"
                            >
                              ${this.renderStarSvg(true, 22)}
                              <span>
                                ${
                                  this.telemetry.phase === 'warming-up'
                                    ? locale === 'ja'
                                      ? '準備中…'
                                      : 'Ready…'
                                    : locale === 'ja'
                                      ? '演奏中！'
                                      : 'Playing!'
                                }
                              </span>
                            </span>
                          `
                    }
                  </div>
                </div>

                <div class="hud-transport-row">
                    ${
                      !isRecording
                        ? html`
                          <en-button
                            variant="secondary"
                            class="onpu-btn-compact hud-btn"
                            data-testid="listen-button"
                            data-state=${isListening ? 'listening' : isPaused ? 'paused' : 'idle'}
                            data-active=${isListening || isPaused ? 'true' : 'false'}
                            @click=${this.handleListenToggle}
                          >
                            <span slot="prefix" aria-hidden="true">
                              ${
                                isListening
                                  ? this.renderPauseBarsSvg(14)
                                  : isPaused
                                    ? this.renderPlayTriangleSvg(13)
                                    : renderOnpuIcon('listen', 14)
                              }
                            </span>
                            <span slot="label" class="label-sizer">
                              <span>${locale === 'ja' ? listenLabelJa : listenLabelEn}</span>
                              <span class="sizer-ghost" aria-hidden="true">${locale === 'ja' ? 'お手本をきく' : 'Listen'}</span>
                              <span class="sizer-ghost" aria-hidden="true">${locale === 'ja' ? '一時停止' : 'Pause'}</span>
                              <span class="sizer-ghost" aria-hidden="true">${locale === 'ja' ? 'つづける' : 'Resume'}</span>
                            </span>
                          </en-button>
                        `
                        : nothing
                    }

                    ${
                      isBusy
                        ? html`
                          <en-button
                            variant="secondary"
                            class="onpu-btn-compact hud-btn"
                            data-testid="stop-button"
                            @click=${this.handleStop}
                          >
                            <span slot="prefix" aria-hidden="true">
                              <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true">
                                <rect x="3" y="3" width="10" height="10" rx="2.5" fill="currentColor" />
                              </svg>
                            </span>
                            <span slot="label">${locale === 'ja' ? 'ストップ' : 'Stop'}</span>
                          </en-button>
                        `
                        : nothing
                    }
                  </div>

                <!-- Bottom-Right: Vertical Pitch/Combo on desktop, full-width horizontal bottom bar on mobile -->
                <div class="hud-bottom-right" data-testid="hud-bottom-right">
                  ${
                    modality === 'trumpet-mic'
                      ? html`
                        <onpu-pitch-ribbon
                          orientation=${this.isMobileViewport ? 'horizontal' : 'vertical'}
                          ?compact=${this.isMobileViewport}
                          data-testid="pitch-ribbon"
                          .locale=${locale}
                          .instrument=${instrument}
                          .targetWrittenMidi=${this.telemetry.targetWrittenMidi ?? 60}
                          .detectedHz=${this.telemetry.detectedHz}
                          .centsOffset=${this.telemetry.centsOffset}
                          .clarity=${this.telemetry.clarity}
                          .stabilityProgress=${this.telemetry.stabilityProgress}
                          .concertPitchHz=${concertPitchHz}
                          .showConcertBadge=${showConcertBadge}
                          .showFingerings=${effectiveShowFingerings}
                          .toleranceCents=${(stageNum <= 3 ? 35 : 20) + (instrument === 'voice' ? 12 : 0)}
                        ></onpu-pitch-ribbon>
                      `
                      : html`
                        <div
                          class="vertical-combo-meter"
                          data-testid="vertical-combo-meter"
                          aria-label=${locale === 'ja' ? 'リズム・コンボメーター' : 'Timing & Combo Meter'}
                        >
                          <span
                            class="v-meter-count"
                            data-testid="combo-badge"
                            data-active=${this.telemetry.comboCount > 0 ? 'true' : 'false'}
                            data-fever=${this.telemetry.feverActive ? 'true' : 'false'}
                            aria-live="polite"
                          >
                            ${this.renderSparkleSvg(11, this.telemetry.feverActive ? '#FF5AA5' : 'currentColor')}
                            <span>×${this.telemetry.comboCount}</span>
                            <span class="sr-only">${comboLabel}</span>
                          </span>
                          <span class="v-meter-kicker">${locale === 'ja' ? 'コンボ' : 'COMBO'}</span>
                          <div class="v-meter-track" aria-hidden="true">
                            <div
                              class="v-meter-fill"
                              data-fever=${this.telemetry.feverActive ? 'true' : 'false'}
                              style="height: ${comboFillPct}%;"
                            ></div>
                          </div>
                          <span class="v-meter-feel" data-kind=${this.telemetry.lastPadFeedback || 'idle'}>
                            ${padFeelText}
                          </span>
                        </div>
                      `
                  }
                </div>
              `
          }
        </section>

        <!-- Victory Overlay Modal -->
        ${
          this.lastTake && this.resultsPopoverOpen
            ? html`
              <div
                class="onpu-sheet-scrim"
                data-testid="victory-modal"
                role="dialog"
                aria-modal="true"
                tabindex="-1"
                aria-label=${locale === 'ja' ? 'ステージ結果' : 'Stage Results'}
                @click=${(e: Event) => {
                  if (e.target === e.currentTarget) this.handleDismissVictory();
                }}
                @keydown=${(e: KeyboardEvent) => {
                  if (e.key === 'Escape') this.handleDismissVictory();
                }}
              >
                <div class="onpu-sheet-panel sheet-panel-shell">
                  ${this.renderVictoryCurtain(
                    this.lastTake,
                    this.lastTakeReward,
                    locale,
                    furigana,
                    showFingerings,
                  )}
                </div>
              </div>
            `
            : nothing
        }
      </main>
    `;
  }

  private renderVictoryCurtain(
    result: CompletedTakeResult,
    reward: TakeRewardResult | null,
    locale: Locale,
    furigana: boolean,
    showFingerings: boolean,
  ) {
    const diag = result.diagnostics;
    const badge = ratingBadgeInfo(diag.suggestedRating, locale);
    const pct = Math.round(diag.accuracyScore * 100);
    const instrument = this.store.instrument.get();
    const coaching =
      !showFingerings || instrument !== 'trumpet' || result.coaching.source === 'deterministic'
        ? buildDeterministicCoaching(diag, { showFingerings, instrument })
        : result.coaching;
    const continuation = this.buildVictoryContinuation(
      locale,
      Boolean(reward && reward.stars >= 1),
    );

    return html`
      <onpu-victory-curtain
        data-testid="post-take-feedback"
        .locale=${locale}
        .furigana=${furigana}
        .stars=${reward?.stars ?? 0}
        .accuracyPercent=${pct}
        .xpEarned=${reward?.xpEarned ?? 5}
        .maxCombo=${result.maxCombo}
        .meanAbsOnsetErrorMs=${Math.round(diag.meanAbsOnsetErrorMs)}
        .meanCentsOffset=${diag.meanCentsOffset}
        .ratingLabel=${badge.label}
        .ratingVariant=${badge.variant}
        .headline=${coaching.headline}
        .advice=${coaching.advice}
        .nextStep=${coaching.nextStep}
        .needsMicroRepair=${diag.needsMicroRepair}
        .canAdvanceStage=${continuation.canAdvance}
        .nextActionLabel=${continuation.nextActionLabel}
        .nextSuggestions=${continuation.nextSuggestions}
        .aiPowered=${coaching.source === 'browser-ai'}
        .isNewBest=${reward?.isNewBestStars ?? false}
        .evaluations=${diag.evaluations}
        @onpu-victory-review=${this.handleDismissVictory}
        @onpu-victory-next=${this.handleVictoryNext}
        @onpu-victory-suggestion=${this.handleVictorySuggestion}
        @onpu-victory-replay=${this.handleVictoryReplay}
        @onpu-victory-repair=${this.handleMicroRepair}
        @onpu-victory-pin=${this.handlePinKeepsake}
      ></onpu-victory-curtain>
    `;
  }

  private renderRhythmStudioTab(locale: Locale, furigana: boolean) {
    const { dueQueue, etudeStarsMap, instrument } = this.storeView.value;
    const instProfile = getInstrumentProfile(instrument);
    const rhythmDue = dueQueue.filter((item) => item.atom.pillar === 'rhythm-reading');

    return html`
      <div class="tab-content" data-testid="rhythm-studio-view">
        <div class="section-banner">
          <div>
            <h2 class="section-heading">
              <onpu-ruby-text
                .text=${DOJO_HEADING_RUBY}
                .locale=${locale}
                .furigana=${furigana}
              ></onpu-ruby-text>
            </h2>
            <p class="section-sub">
              <onpu-ruby-text
                .text=${instProfile.clapDojoIntro}
                .locale=${locale}
                .furigana=${furigana}
              ></onpu-ruby-text>
            </p>
          </div>
        </div>

        <div class="onpu-row-group">
          ${PRISM_RHYTHM_ETUDES.map((etude) => {
            const stars = etudeStarsMap[etude.id] ?? 0;

            return html`
              <onpu-row
                class="etude-row"
                data-testid="etude-launch-button"
                @click=${() => this.handleLaunchEtude(etude.id)}
              >
                <span slot="leading" class="etude-order-badge" aria-hidden="true">
                  ${etude.order}
                </span>
                <strong class="etude-title">
                  <onpu-ruby-text
                    .text=${etude.title}
                    .locale=${locale}
                    .furigana=${furigana}
                  ></onpu-ruby-text>
                </strong>
                <span class="setting-desc">
                  ${etude.exercise.meter.beats}/${etude.exercise.meter.beatType} · ♩=${etude.exercise.tempoBpm}
                </span>
                <span
                  slot="trailing"
                  class="star-trio"
                  role="img"
                  aria-label=${locale === 'ja' ? `獲得スター ${stars}/3` : `${stars} of 3 stars earned`}
                >
                  ${this.renderStarSvg(stars >= 1, 14)}
                  ${this.renderStarSvg(stars >= 2, 14)}
                  ${this.renderStarSvg(stars >= 3, 14)}
                </span>
              </onpu-row>
            `;
          })}
        </div>

        <!-- Due reviews (FSRS Rhythm & Reading Queue) -->
        <section data-testid="sparkle-reviews">
          <h3 class="sub-section-title">
            ${this.renderSparkleSvg(18, '#C41D72')}
            <span>
              ${
                locale === 'ja'
                  ? `今日のふくしゅう (${rhythmDue.length})`
                  : `Due today (${rhythmDue.length})`
              }
            </span>
          </h3>

          <div class="onpu-row-group">
            ${rhythmDue.slice(0, 6).map(
              (item) => html`
                <onpu-row @click=${() => this.handleLaunchReviewItem(item)}>
                  <span slot="leading" class="review-glyph" aria-hidden="true">
                    ${this.renderSparkleSvg(16, 'var(--onpu-rhythm)')}
                  </span>
                  <strong>
                    <onpu-ruby-text
                      .text=${item.atom.name}
                      .locale=${locale}
                      .furigana=${furigana}
                    ></onpu-ruby-text>
                  </strong>
                  <span class="setting-desc">
                    Stage ${item.atom.stageTier} · ${
                      item.isDue
                        ? locale === 'ja'
                          ? '復習タイミング'
                          : 'Due'
                        : locale === 'ja'
                          ? 'あたらしいスキル'
                          : 'New'
                    }
                  </span>
                  <span slot="trailing" aria-hidden="true">
                    ${renderOnpuIcon('chevron-right', 18)}
                  </span>
                </onpu-row>
              `,
            )}
          </div>
        </section>
      </div>
    `;
  }

  private renderAlbumTab(locale: Locale, furigana: boolean) {
    const {
      instrument,
      readingFluencyScore: readingFluency,
      trumpetFluencyScore: trumpetFluency,
      dueQueue,
      totalStars,
      maxStars,
      prismXp,
      dailyXp,
      dailyXpGoal,
      dailyGoalPercent,
      streakDays,
      learnerRank,
      songStarsMap,
      unlockedStagesMap,
      unlockedWorldsMap,
      songEmblemsMap,
      keepsakes,
    } = this.storeView.value;

    const instProfile = getInstrumentProfile(instrument);
    const rankTitle = locale === 'ja' ? learnerRank.titleJa : learnerRank.titleEn;

    return html`
      <div class="tab-content" data-testid="album-view">
        <div class="album-top-bar">
          <h2 class="section-heading">
            <onpu-ruby-text
              .text=${ALBUM_HEADING_RUBY}
              .locale=${locale}
              .furigana=${furigana}
            ></onpu-ruby-text>
          </h2>

          <div class="transport-actions">
            <en-button variant="secondary" @click=${this.handleExportJson}>
              ${locale === 'ja' ? '.onpu.json 書き出し' : 'Export .onpu.json'}
            </en-button>
            <en-button variant="secondary" @click=${this.handleImportTrigger}>
              ${locale === 'ja' ? '.onpu.json 読み込み' : 'Import .onpu.json'}
            </en-button>
          </div>
        </div>

        <!-- Rank & Streak Trophy Hero Card -->
        <section class="trophy-hero" aria-label=${locale === 'ja' ? 'ランクとれんぞく記録' : 'Rank and Streak Trophy'}>
          <div>
            <span class="rank-kicker">
              ${this.renderCrownSvg(14)}
              <span>Lv.${learnerRank.level} PRISM RANK</span>
            </span>
            <h3 class="rank-title">${rankTitle}</h3>
            <p class="rank-sub">
              ${
                locale === 'ja'
                  ? `累計 ${prismXp} XP · つぎのランクまで ${Math.max(0, learnerRank.nextLevelXp - prismXp)} XP`
                  : `Total ${prismXp} XP · ${Math.max(0, learnerRank.nextLevelXp - prismXp)} XP to next rank`
              }
            </p>
            <div
              class="rank-progress-track"
              role="progressbar"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow=${learnerRank.levelProgressPercent}
              aria-label=${locale === 'ja' ? 'ランク達成率' : 'Rank level progress'}
            >
              <div class="rank-progress-fill" style="width:${learnerRank.levelProgressPercent}%"></div>
            </div>
          </div>

          <div class="trophy-stats-grid">
            <div class="trophy-stat-box">
              ${this.renderFlameSvg(20)}
              <span class="trophy-stat-val">${locale === 'ja' ? `${streakDays}日` : `${streakDays}d`}</span>
              <span class="trophy-stat-lbl">${locale === 'ja' ? 'れんぞく記録' : 'Day Streak'}</span>
            </div>
            <div class="trophy-stat-box">
              ${this.renderStarSvg(true, 20)}
              <span class="trophy-stat-val">${totalStars} / ${maxStars}</span>
              <span class="trophy-stat-lbl">${locale === 'ja' ? 'プリズムスター' : 'Prism Stars'}</span>
            </div>
            <div class="trophy-stat-box">
              ${this.renderSparkleSvg(20, '#7CEFD4')}
              <span class="trophy-stat-val">${dailyXp}/${dailyXpGoal}</span>
              <span class="trophy-stat-lbl">${locale === 'ja' ? `きょうのXP (${dailyGoalPercent}%)` : `Daily XP (${dailyGoalPercent}%)`}</span>
            </div>
          </div>
        </section>

        <!-- Dual-Pillar Jewel Fluency Cards -->
        <div class="fluency-grid">
          <div class="fluency-card" data-pillar="reading">
            <div class="fluency-header">
              <span class="fluency-title-group">
                ${this.renderSparkleSvg(18, '#C41D72')}
                <span>${locale === 'ja' ? '読譜・リズムの宝石' : 'Reading & Rhythm Gem'}</span>
              </span>
              <span class="fluency-score">${readingFluency}%</span>
            </div>
            <en-progress-bar
              value=${readingFluency}
              max="100"
              label=${locale === 'ja' ? '読譜・リズム力' : 'Reading & Rhythm Fluency'}
            ></en-progress-bar>
            <div class="fluency-footer">
              <en-button
                data-testid="album-practice-rhythm"
                variant="secondary"
                @click=${this.handleAlbumPracticeRhythm}
              >
                ${locale === 'ja' ? 'れんしゅうへ' : 'Open Practice'}
              </en-button>
            </div>
          </div>

          <div class="fluency-card" data-pillar="trumpet">
            <div class="fluency-header">
              <span class="fluency-title-group">
                ${this.renderSparkleSvg(18, '#0A7A9E')}
                <span>${locale === 'ja' ? instProfile.gemLabel.ja : instProfile.gemLabel.en}</span>
              </span>
              <span class="fluency-score" data-pillar="trumpet">${trumpetFluency}%</span>
            </div>
            <en-progress-bar
              value=${trumpetFluency}
              max="100"
              label=${locale === 'ja' ? instProfile.fluencyLabel.ja : instProfile.fluencyLabel.en}
            ></en-progress-bar>
            <div class="fluency-footer">
              <en-button
                data-testid="album-practice-trumpet"
                variant="secondary"
                @click=${this.handleAlbumPracticeTrumpet}
              >
                ${locale === 'ja' ? instProfile.practiceCta.ja : instProfile.practiceCta.en}
              </en-button>
            </div>
          </div>
        </div>

        <!-- 3 Evolving Prism Emblem Brooches -->
        <section>
          <h3 class="sub-section-title">
            ${this.renderCrownSvg(18)}
            <span>${locale === 'ja' ? 'ブローチ' : 'Brooches'}</span>
          </h3>
          <div class="emblem-gallery">
            ${this.store.pack.throughLines.map((song, songIdx) => {
              const songStars = songStarsMap[song.id] ?? { earned: 0, max: 30 };
              const unlocked = unlockedStagesMap[song.id] ?? (1 as ThroughLineStage);
              const worldUnlocked = unlockedWorldsMap[song.id] !== false;
              const prevWorldNum =
                songIdx > 0
                  ? (this.store.pack.throughLines[songIdx - 1]?.trackNumber ?? songIdx)
                  : 1;
              const emblem = songEmblemsMap[song.id] ?? {
                completedCount: 0,
                rhythmSeeds: 0,
                trumpetSeeds: 0,
                stage: unlocked,
              };
              return html`
                <div class="emblem-tile" data-locked=${worldUnlocked ? 'false' : 'true'}>
                  <button
                    type="button"
                    class="emblem-nav-btn"
                    data-testid="album-world-map-${song.id}"
                    ?disabled=${!worldUnlocked}
                    @click=${() => this.handleAlbumSelectWorld(song.id)}
                  >
                    <onpu-prism-emblem
                      .stage=${emblem.stage}
                      .rhythmSeeds=${emblem.rhythmSeeds}
                      .trumpetSeeds=${emblem.trumpetSeeds}
                      .starsEarned=${songStars.earned}
                      .songTitle=${locale === 'ja' ? song.title.ja : song.title.en}
                      .locale=${locale}
                      .instrument=${instrument}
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
                    <span class="sr-only">
                      ${
                        worldUnlocked
                          ? locale === 'ja'
                            ? '（マップでひらく）'
                            : ' (Open on Quest Map)'
                          : locale === 'ja'
                            ? `（ロック中：ワールド${prevWorldNum}の全ステージクリアで解放）`
                            : ` (Locked: Clear all World ${prevWorldNum} stages)`
                      }
                    </span>
                  </button>
                  <span class="chapter-star-badge">
                    ${this.renderStarSvg(songStars.earned > 0, 14)}
                    <span>${songStars.earned} / ${songStars.max}</span>
                  </span>
                  <en-badge variant="neutral">${emblem.completedCount} / 5 Stages</en-badge>
                  ${
                    worldUnlocked
                      ? html`
                        <onpu-jewel-button
                          shape="bar"
                          class="emblem-launch-btn"
                          data-testid="album-world-launch-${song.id}"
                          @click=${() => this.handleAlbumLaunchWorld(song.id)}
                        >
                          <span slot="leading" aria-hidden="true">${this.renderPlayTriangleSvg(13)}</span>
                          <span>
                            ${locale === 'ja' ? `ステージ${unlocked}` : `Stage ${unlocked}`}
                          </span>
                        </onpu-jewel-button>
                      `
                      : html`
                        <onpu-jewel-button
                          shape="bar"
                          class="emblem-launch-btn"
                          data-testid="album-world-launch-${song.id}"
                          ?disabled=${true}
                        >
                          <span>
                            ${
                              locale === 'ja'
                                ? `ワールド${prevWorldNum}をクリア`
                                : `Clear World ${prevWorldNum}`
                            }
                          </span>
                        </onpu-jewel-button>
                      `
                  }
                </div>
              `;
            })}
          </div>
        </section>

        <!-- Due reviews (FSRS) -->
        <section>
          <h3 class="sub-section-title">
            ${this.renderSparkleSvg(18, '#6930C3')}
            <span>
              ${
                locale === 'ja'
                  ? `今日のふくしゅう (${dueQueue.length})`
                  : `Due today (${dueQueue.length})`
              }
            </span>
          </h3>
          <div class="onpu-row-group">
            ${dueQueue.slice(0, 5).map(
              (item) => html`
                <onpu-row
                  data-testid="album-review-launch"
                  @click=${() => this.handleLaunchReviewItem(item)}
                >
                  <span slot="leading" class="review-glyph" aria-hidden="true">
                    ${this.renderSparkleSvg(16, item.atom.pillar === 'rhythm-reading' ? 'var(--onpu-rhythm)' : 'var(--onpu-melody)')}
                  </span>
                  <strong>
                    <onpu-ruby-text
                      .text=${item.atom.name}
                      .locale=${locale}
                      .furigana=${furigana}
                    ></onpu-ruby-text>
                  </strong>
                  <span class="setting-desc">
                    ${
                      item.atom.pillar === 'rhythm-reading'
                        ? locale === 'ja'
                          ? '読譜・リズム'
                          : 'Rhythm'
                        : locale === 'ja'
                          ? instProfile.displayName.ja
                          : instProfile.displayName.en
                    }
                    · Stage ${item.atom.stageTier} · ${
                      item.isDue
                        ? locale === 'ja'
                          ? '復習'
                          : 'Due'
                        : locale === 'ja'
                          ? '新規'
                          : 'New'
                    }
                  </span>
                  <span slot="trailing" aria-hidden="true">
                    ${renderOnpuIcon('chevron-right', 18)}
                  </span>
                </onpu-row>
              `,
            )}
          </div>
        </section>

        <!-- Keepsake Recordings Shelf -->
        <section>
          <h3 class="sub-section-title">
            ${this.renderStarSvg(true, 18)}
            <span>${locale === 'ja' ? 'おもいでカード' : 'Keepsakes'}</span>
          </h3>
          ${
            keepsakes.length === 0
              ? html`
                <div class="keepsake-empty-card" data-testid="keepsake-empty">
                  <span class="keepsake-empty-badge" aria-hidden="true">★ ♪ ★</span>
                  <p class="keepsake-empty">
                    ${
                      locale === 'ja'
                        ? 'まだおもいでカードがありません。ステージ結果の「おもいで保存」で、キラキラの記録カードをコレクションしよう！'
                        : 'No keepsake cards yet! Tap "Save Keepsake" after a take to collect glossy memory cards of your best runs.'
                    }
                  </p>
                </div>
              `
              : html`
                <div class="keepsake-grid" data-testid="keepsake-grid">
                  ${keepsakes.map((k, idx) => {
                    const pct = Math.round(k.accuracyScore * 100);
                    const earnedStars = pct >= 90 ? 3 : pct >= 75 ? 2 : 1;
                    const accentVariant = idx % 3;
                    return html`
                      <article
                        class="keepsake-card"
                        data-testid="keepsake-card"
                        data-accent=${String(accentVariant)}
                        data-pinned=${k.pinned ? 'true' : 'false'}
                      >
                        <div class="keepsake-tape" aria-hidden="true"></div>
                        <div class="keepsake-card-top">
                          <span class="keepsake-stage-chip">
                            ${locale === 'ja' ? `ステージ ${k.stage}` : `Stage ${k.stage}`}
                          </span>
                          <span
                            class="keepsake-stars"
                            role="img"
                            aria-label=${locale === 'ja' ? `スター ${earnedStars}/3` : `${earnedStars} of 3 stars`}
                          >
                            ${this.renderStarSvg(earnedStars >= 1, 14)}
                            ${this.renderStarSvg(earnedStars >= 2, 14)}
                            ${this.renderStarSvg(earnedStars >= 3, 14)}
                          </span>
                        </div>

                        <div class="keepsake-polaroid-frame">
                          <strong class="keepsake-title">
                            ${locale === 'ja' ? k.titleJa : k.titleEn}
                          </strong>
                          <div class="keepsake-stamp-row">
                            <span class="keepsake-score-stamp">${pct}%</span>
                            <span class="keepsake-date-tag">${k.createdAt.slice(0, 10)}</span>
                          </div>
                        </div>

                        <div class="keepsake-actions">
                          <en-button
                            data-testid="keepsake-replay-stage"
                            variant="primary"
                            @click=${() => this.handleReplayKeepsake(k)}
                          >
                            ${locale === 'ja' ? 'もういちど' : 'Replay'}
                          </en-button>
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
                              this.playUiPop();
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
                      </article>
                    `;
                  })}
                </div>
              `
          }
        </section>
      </div>
    `;
  }

  private renderSettingsDialog(locale: Locale) {
    const {
      instrument,
      concertPitchHz,
      showConcertBadge,
      showFingerings,
      showRhythmSyllables,
      showPlayhead,
      metronomeEnabled,
      metronomeFlashEnabled,
      dismissedTipIds,
    } = this.storeView.value;
    const instProfile = getInstrumentProfile(instrument);

    return html`
      <en-dialog
        data-testid="settings-dialog"
        label=${locale === 'ja' ? 'せってい' : 'Settings'}
        .open=${this.settingsOpen}
        @en-change=${(e: Event) => {
          acceptPropertyChange<boolean>(e, 'open', (proposed) => {
            this.settingsOpen = proposed;
            return this.settingsOpen;
          });
        }}
      >
        <div class="settings-body">
          <div class="setting-row">
            <div class="setting-copy">
              <div class="setting-label">
                ${locale === 'ja' ? '言語 / Language' : 'Language'}
              </div>
              <div class="setting-desc">
                ${
                  locale === 'ja'
                    ? '表示する言葉（日本語・英語）を切り替え'
                    : 'Switch interface language between Japanese and English'
                }
              </div>
            </div>
            <div class="setting-control">
              <en-segmented-control
                class="lang-toggle compact-segmented"
                data-testid="locale-toggle"
                label=""
                aria-label=${locale === 'ja' ? '言語切替' : 'Language'}
                .value=${locale}
                @en-change=${this.handleLocaleChange}
              >
                <en-segmented-item value="ja">日本語</en-segmented-item>
                <en-segmented-item value="en">EN</en-segmented-item>
              </en-segmented-control>
            </div>
          </div>

          ${
            locale === 'ja'
              ? html`
                <div class="setting-row">
                  <div class="setting-copy">
                    <div class="setting-label">ふりがな</div>
                    <div class="setting-desc">漢字に読みがなを表示</div>
                  </div>
                  <div class="setting-control">
                    <en-switch
                      data-testid="furigana-toggle"
                      .checked=${this.storeView.value.furiganaEnabled}
                      @en-change=${this.handleFuriganaToggle}
                    >
                      ふりがな
                    </en-switch>
                  </div>
                </div>
              `
              : nothing
          }

          <div class="setting-row">
            <div class="setting-copy">
              <div class="setting-label">
                ${locale === 'ja' ? 'えらぶ楽器' : 'Featured Instrument'}
              </div>
              <div class="setting-desc">
                ${
                  locale === 'ja'
                    ? `${instProfile.displayName.ja} — ステージの音色・移調・ガイドを切り替え`
                    : `${instProfile.displayName.en} — adapts stage timbre, tuning, and guides`
                }
              </div>
            </div>
            <div class="setting-control">
              <en-segmented-control
                class="compact-segmented"
                data-testid="setting-instrument"
                label=""
                aria-label=${locale === 'ja' ? 'えらぶ楽器' : 'Featured Instrument'}
                .value=${instrument}
                @en-change=${(e: Event) => {
                  const v = readEventString(e);
                  if (!isInstrumentId(v) || v === instrument) return;
                  this.engine.stop();
                  this.store.setInstrument(v);
                  void this.repo.savePreferences({ instrument: v });
                  this.playUiPop();
                }}
              >
                <en-segmented-item value="trumpet">
                  ${locale === 'ja' ? 'ラッパ' : 'Trumpet'}
                </en-segmented-item>
                <en-segmented-item value="trombone">
                  ${locale === 'ja' ? 'トロンボーン' : 'Trombone'}
                </en-segmented-item>
                <en-segmented-item value="harp">
                  ${locale === 'ja' ? 'ハープ' : 'Harp'}
                </en-segmented-item>
                <en-segmented-item value="voice">
                  ${locale === 'ja' ? 'うた' : 'Voice'}
                </en-segmented-item>
              </en-segmented-control>
            </div>
          </div>

          ${
            instProfile.supportsFingerings
              ? html`
                  <div class="setting-row">
                    <div class="setting-copy">
                      <div class="setting-label">
                        ${locale === 'ja' ? '運指ガイド' : 'Show Fingerings'}
                      </div>
                      <div class="setting-desc">
                        ${
                          locale === 'ja'
                            ? '譜面・チューナー・ピポンのヒントに運指番号を表示'
                            : 'Valve numbers on the staff, tuner, and Pipon tips'
                        }
                      </div>
                    </div>
                    <div class="setting-control">
                      <en-switch
                        data-testid="setting-fingerings"
                        .checked=${showFingerings}
                        @en-change=${(e: Event) => {
                          const next = readEventBoolean(e, showFingerings);
                          this.store.showFingerings.set(next);
                          void this.repo.savePreferences({ showFingerings: next });
                        }}
                      >
                        ${locale === 'ja' ? '表示' : 'Show'}
                      </en-switch>
                    </div>
                  </div>
                `
              : nothing
          }

          <div class="setting-row">
            <div class="setting-copy">
              <div class="setting-label">
                ${locale === 'ja' ? 'リズム言葉・カウント' : 'Show Counting'}
              </div>
              <div class="setting-desc">
                ${
                  locale === 'ja'
                    ? '「タン・タタ・ウン」や拍カウントを下に表示'
                    : 'Rhythm syllables and beat counts beneath the staff'
                }
              </div>
            </div>
            <div class="setting-control">
              <en-switch
                data-testid="setting-counting"
                .checked=${showRhythmSyllables}
                @en-change=${(e: Event) => {
                  const next = readEventBoolean(e, showRhythmSyllables);
                  this.store.showRhythmSyllables.set(next);
                  void this.repo.savePreferences({ showRhythmSyllables: next });
                }}
              >
                ${locale === 'ja' ? '表示' : 'Show'}
              </en-switch>
            </div>
          </div>

          <div class="setting-row">
            <div class="setting-copy">
              <div class="setting-label">
                ${locale === 'ja' ? 'プレイヘッド表示' : 'Show Playhead'}
              </div>
              <div class="setting-desc">
                ${
                  locale === 'ja'
                    ? '再生・演奏中に現在の拍ラインを表示'
                    : 'Live beat cursor across the score during playback'
                }
              </div>
            </div>
            <div class="setting-control">
              <en-switch
                data-testid="setting-playhead"
                .checked=${showPlayhead}
                @en-change=${(e: Event) => {
                  const next = readEventBoolean(e, showPlayhead);
                  this.store.showPlayhead.set(next);
                  void this.repo.savePreferences({ showPlayhead: next });
                }}
              >
                ${locale === 'ja' ? '表示' : 'Show'}
              </en-switch>
            </div>
          </div>

          <div class="setting-row">
            <div class="setting-copy">
              <div class="setting-label">
                ${locale === 'ja' ? 'カウント後のメトロノーム' : 'Metronome (after count-off)'}
              </div>
              <div class="setting-desc">
                ${
                  locale === 'ja'
                    ? '1小節カウント後のクリック音をオン/オフ'
                    : 'Steady clicks after the 1-bar count-off'
                }
              </div>
            </div>
            <div class="setting-control">
              <en-switch
                data-testid="setting-metronome"
                .checked=${metronomeEnabled}
                @en-change=${(e: Event) => {
                  const next = readEventBoolean(e, metronomeEnabled);
                  this.store.metronomeEnabled.set(next);
                  void this.repo.savePreferences({ metronomeEnabled: next });
                }}
              >
                ${locale === 'ja' ? 'オン' : 'On'}
              </en-switch>
            </div>
          </div>

          <div class="setting-row setting-row--sub">
            <div class="setting-copy">
              <div class="setting-label">
                ${locale === 'ja' ? 'メトロノームの赤い光' : 'Metronome Flash Light'}
              </div>
              <div class="setting-desc">
                ${
                  locale === 'ja'
                    ? '拍に合わせて赤いライトを点滅させる（メトロノーム設定）'
                    : 'Flash the red beat indicator in time with the metronome'
                }
              </div>
            </div>
            <div class="setting-control">
              <en-switch
                data-testid="setting-metronome-flash"
                .checked=${metronomeFlashEnabled}
                @en-change=${(e: Event) => {
                  const next = readEventBoolean(e, metronomeFlashEnabled);
                  this.store.metronomeFlashEnabled.set(next);
                  void this.repo.savePreferences({ metronomeFlashEnabled: next });
                }}
              >
                ${locale === 'ja' ? '点滅' : 'Flash'}
              </en-switch>
            </div>
          </div>

          <div class="setting-row">
            <div class="setting-copy">
              <div class="setting-label">
                ${locale === 'ja' ? 'ピポンのヒントを再表示' : 'Restore Pipon tips'}
              </div>
              <div class="setting-desc">
                ${
                  dismissedTipIds.length > 0
                    ? locale === 'ja'
                      ? `非表示中: ${dismissedTipIds.length}件`
                      : `${dismissedTipIds.length} dismissed tip(s)`
                    : locale === 'ja'
                      ? 'すべて表示中'
                      : 'All tips visible'
                }
              </div>
            </div>
            <div class="setting-control">
              <en-button
                data-testid="restore-pipon-tips"
                variant="secondary"
                @click=${this.handleRestoreAllTips}
              >
                ${locale === 'ja' ? 'すべて再表示' : 'Restore tips'}
              </en-button>
            </div>
          </div>

          <div class="setting-row">
            <div class="setting-copy">
              <div class="setting-label">
                ${locale === 'ja' ? '基準ピッチ (A4)' : 'Concert Tuning (A4)'}
              </div>
              <div class="setting-desc">
                ${
                  locale === 'ja'
                    ? '日本の吹奏楽・金管標準は 442 Hz'
                    : '442 Hz is standard for Japanese school brass bands'
                }
              </div>
            </div>
            <div class="setting-control">
              <en-segmented-control
                class="compact-segmented"
                label=""
                aria-label="A4 Pitch"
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
          </div>

          <div class="setting-row">
            <div class="setting-copy">
              <div class="setting-label">
                ${
                  instProfile.isTransposing
                    ? locale === 'ja'
                      ? '実音 B♭ バッジ表示'
                      : 'Concert B♭ Pitch Badge'
                    : locale === 'ja'
                      ? '実音 C バッジ表示'
                      : 'Concert C Pitch Badge'
                }
              </div>
              <div class="setting-desc">
                ${
                  instProfile.isTransposing
                    ? locale === 'ja'
                      ? '「記譜 ド = 実音 B♭」をチューナーに表示'
                      : 'Show "Written C = Concert B♭" on the tuner'
                    : locale === 'ja'
                      ? '「実音 C（記譜どおり）」をチューナーに表示'
                      : 'Show "Concert C (as written)" on the tuner'
                }
              </div>
            </div>
            <div class="setting-control">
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
          </div>

          <div class="setting-row">
            <div class="setting-copy">
              <div class="setting-label">
                ${locale === 'ja' ? '効果音チャイム' : 'Magic SFX Chimes'}
              </div>
              <div class="setting-desc">
                ${
                  locale === 'ja'
                    ? 'コンボ音・スター獲得音・ボタン音'
                    : 'Combo chimes, star fanfares, and button pops'
                }
              </div>
            </div>
            <div class="setting-control">
              <en-switch
                data-testid="sfx-toggle"
                .checked=${this.sfxEnabled}
                @en-change=${(e: Event) => {
                  const next = readEventBoolean(e, this.sfxEnabled);
                  this.sfxEnabled = next;
                  this.engine.setSfxEnabled(next);
                  void this.repo.savePreferences({ sfxEnabled: next });
                  if (next) this.playUiPop();
                }}
              >
                ${locale === 'ja' ? 'オン' : 'On'}
              </en-switch>
            </div>
          </div>

          <div class="setting-row setting-row-mixer" data-testid="setting-audio-mixer">
            <div class="setting-copy">
              <div class="setting-label">
                ${locale === 'ja' ? '音量バランス' : 'Audio Levels'}
              </div>
              <div class="setting-desc">
                ${
                  locale === 'ja'
                    ? 'お手本・ばんそう・メトロノーム・効果音を個別に調整'
                    : 'Adjust playback, backing track, metronome, and effects individually'
                }
              </div>
            </div>
            <div class="audio-mixer-grid">
              ${(
                [
                  {
                    key: 'playback' as const,
                    testId: 'volume-playback',
                    ja: 'お手本・楽器',
                    en: 'Playback',
                  },
                  {
                    key: 'backing' as const,
                    testId: 'volume-backing',
                    ja: 'ばんそう',
                    en: 'Backing',
                  },
                  {
                    key: 'metronome' as const,
                    testId: 'volume-metronome',
                    ja: 'メトロノーム',
                    en: 'Metronome',
                  },
                  {
                    key: 'sfx' as const,
                    testId: 'volume-sfx',
                    ja: '効果音',
                    en: 'Effects',
                  },
                ] as const
              ).map((ch) => {
                const pct = Math.round(this.audioLevels[ch.key] * 100);
                const label = locale === 'ja' ? ch.ja : ch.en;
                return html`
                  <div class="mixer-row">
                    <en-slider
                      class="mixer-slider"
                      data-testid=${ch.testId}
                      label=${label}
                      min="0"
                      max="100"
                      step="5"
                      show-value
                      value-text="${pct}%"
                      .value=${pct}
                      @en-change=${(e: Event) => {
                        acceptPropertyChange<number>(e, 'value', (proposed) => {
                          const raw = Number(proposed);
                          if (!Number.isFinite(raw)) return undefined;
                          const clamped = Math.max(0, Math.min(100, raw));
                          const normalized = clamped / 100;
                          const nextLevels = { ...this.audioLevels, [ch.key]: normalized };
                          this.audioLevels = nextLevels;
                          this.engine.setAudioLevels(nextLevels);
                          void this.repo.savePreferences({ audioLevels: nextLevels });
                          return clamped;
                        });
                      }}
                    ></en-slider>
                  </div>
                `;
              })}
            </div>
          </div>

          <div class="setting-row">
            <div class="setting-copy">
              <div class="setting-label">
                ${locale === 'ja' ? '3回クラップ遅延補正' : '3-Clap Latency Calibration'}
              </div>
              <div class="setting-desc">
                ${
                  this.calibrationStatus ||
                  (this.calibratedLatencyMs !== 0
                    ? locale === 'ja'
                      ? 'タイミング調整済み'
                      : 'Timing synced for this device'
                    : locale === 'ja'
                      ? '標準タイミング（未調整）'
                      : 'Standard device timing')
                }
              </div>
            </div>
            <div class="setting-control">
              <en-button variant="secondary" @click=${this.handleRunCalibration}>
                ${locale === 'ja' ? '補正する' : 'Calibrate'}
              </en-button>
            </div>
          </div>

          <div class="setting-row">
            <div class="setting-copy">
              <div class="setting-label">
                ${locale === 'ja' ? 'きろくのバックアップ (.onpu.json)' : 'Backup & Transfer (.onpu.json)'}
              </div>
              <div class="setting-desc">
                ${
                  locale === 'ja'
                    ? 'スター・XP・きろくを別端末へ引き継ぎ'
                    : 'Transfer stars, XP, and progress between devices'
                }
              </div>
            </div>
            <div class="setting-control transport-actions">
              <en-button variant="secondary" @click=${this.handleExportJson}>
                ${locale === 'ja' ? '書き出し' : 'Export'}
              </en-button>
              <en-button variant="secondary" @click=${this.handleImportTrigger}>
                ${locale === 'ja' ? '読み込み' : 'Import'}
              </en-button>
            </div>
          </div>

          <div class="setting-row">
            <div class="setting-copy">
              <div class="setting-label">
                ${locale === 'ja' ? 'はじめのガイド（イントロ）' : 'Welcome Guide (Intro)'}
              </div>
              <div class="setting-desc">
                ${
                  locale === 'ja'
                    ? 'あそびかたと楽器えらびの案内をもう一度ひらく'
                    : 'Reopen the welcome guide and instrument picker anytime'
                }
              </div>
            </div>
            <div class="setting-control">
              <en-button
                variant="secondary"
                data-testid="replay-intro-button"
                @click=${() => {
                  this.settingsOpen = false;
                  this.introOpen = true;
                  this.playUiPop();
                }}
              >
                ${locale === 'ja' ? 'ガイドを見る' : 'Show Guide'}
              </en-button>
            </div>
          </div>

          <div class="setting-row">
            <div class="setting-copy">
              <div class="setting-label">
                ${locale === 'ja' ? 'カリキュラム品質レビュー (Admin)' : 'Curriculum Quality Review (Admin)'}
              </div>
              <div class="setting-desc">
                ${
                  locale === 'ja'
                    ? '全ワールド・全ステージの楽譜・品質・難易度推移を一括確認'
                    : 'Inspect every world and stage for content, quality, and difficulty progression'
                }
              </div>
            </div>
            <div class="setting-control">
              <a
                class="admin-settings-link"
                data-testid="settings-admin-link"
                href=${locale === 'en' ? '/admin?lang=en' : '/admin'}
              >
                ${locale === 'ja' ? 'レビューを開く' : 'Open Review'}
              </a>
            </div>
          </div>
        </div>
        <en-button
          slot="footer"
          variant="primary"
          @click=${() => {
            this.settingsOpen = false;
          }}
        >
          ${locale === 'ja' ? 'とじる' : 'Close'}
        </en-button>
      </en-dialog>
    `;
  }

  private renderFloatingPipon(locale: Locale, furigana: boolean) {
    const isRecording =
      this.telemetry.phase === 'recording' || this.telemetry.phase === 'counting-in';
    if (
      this.introOpen ||
      this.stageIntroOpen ||
      this.resultsPopoverOpen ||
      (this.lastTake && !isRecording)
    ) {
      return nothing;
    }

    const {
      instrument,
      selectedSong: song,
      selectedStage: stageNum,
      selectedStageSpec: stageSpec,
      activeExercise: exercise,
      songStarsMap,
      dismissedTipIds,
      showFingerings,
    } = this.storeView.value;

    const instProfile = getInstrumentProfile(instrument);

    if (this.inStage) {
      if (!exercise) return nothing;
      const tipId = `stage-${exercise.id}`;
      if (dismissedTipIds.includes(tipId)) return nothing;
      const mascot = this.resolveLiveMascotState(exercise, showFingerings);
      return keyed(
        `stage:${tipId}`,
        html`
          <div class="pipon-float-layer" data-in-stage="true" data-testid="pipon-float-layer">
            <onpu-mascot-coach
              floating
              dismissable
              tip-id=${tipId}
              .mood=${mascot.mood}
              .locale=${locale}
              .furigana=${furigana}
              .message=${mascot.message}
              badge-text=${locale === 'ja' ? mascot.badgeJa : mascot.badgeEn}
              @onpu-coach-dismiss=${this.handleDismissTip}
            ></onpu-mascot-coach>
          </div>
        `,
      );
    }

    if (this.activeTab === 'quest-map') {
      if (dismissedTipIds.includes('map-spotlight')) return nothing;
      const currentSongStars = song ? songStarsMap[song.id] : undefined;
      const currentStageStars = currentSongStars?.byStage[stageNum] ?? {
        rhythm: 0,
        trumpet: 0,
        best: 0,
      };
      return keyed(
        `quest-map:${song?.id ?? 'none'}:${stageNum}`,
        html`
          <div class="pipon-float-layer" data-testid="pipon-float-layer">
            <onpu-mascot-coach
              floating
              dismissable
              tip-id="map-spotlight"
              .mood=${currentStageStars.best >= 3 ? 'celebrating' : 'cheering'}
              .locale=${locale}
              .furigana=${furigana}
              .message=${
                stageSpec
                  ? resolveStageStoryBeat(stageSpec, showFingerings, instrument)
                  : locale === 'ja'
                    ? 'ステージをタップして音楽の旅に出発しよう！'
                    : 'Tap a stage stone to jump into the music!'
              }
              badge-text=${locale === 'ja' ? `ステージ ${stageNum}` : `Stage ${stageNum}`}
              @onpu-coach-dismiss=${this.handleDismissTip}
            ></onpu-mascot-coach>
          </div>
        `,
      );
    }

    if (this.activeTab === 'rhythm-studio') {
      if (dismissedTipIds.includes('clap-dojo')) return nothing;
      return keyed(
        `rhythm-studio:${instrument}`,
        html`
          <div class="pipon-float-layer" data-testid="pipon-float-layer">
            <onpu-mascot-coach
              floating
              dismissable
              tip-id="clap-dojo"
              mood="cheering"
              .locale=${locale}
              .furigana=${furigana}
              .message=${instProfile.clapDojoTip}
              badge-text=${locale === 'ja' ? '手拍子道場' : 'Clap Dojo'}
              @onpu-coach-dismiss=${this.handleDismissTip}
            ></onpu-mascot-coach>
          </div>
        `,
      );
    }

    return nothing;
  }

  private renderStageIntroModal(locale: Locale, furigana: boolean) {
    if (!this.inStage || !this.stageIntroOpen) return nothing;
    const {
      selectedSong: song,
      selectedStage: stageNum,
      selectedEtudeId,
      instrument,
      showFingerings,
    } = this.storeView.value;
    if (selectedEtudeId || !song) return nothing;

    const summary = resolveStageConcepts(this.store.pack, this.store.dag, song.id, stageNum);
    if (!summary) return nothing;

    const displayOpts = { instrument, showFingerings };
    const newConcepts = summary.newAtoms.map((atom) => formatStageConcept(atom, displayOpts));
    const reviewConcepts = summary.reviewAtoms.map((atom) => formatStageConcept(atom, displayOpts));
    const modalityProfile = getStageModalityProfile(stageNum);
    const focusLabel = locale === 'ja' ? modalityProfile.badgeJa : modalityProfile.badgeEn;

    return html`
      <div
        class="onpu-sheet-scrim"
        data-testid="stage-intro-modal"
        role="dialog"
        aria-modal="true"
        aria-label=${
          locale === 'ja' ? `ステージ${stageNum} ガイド` : `Stage ${stageNum} Concept Guide`
        }
        @click=${(e: Event) => {
          if (e.target === e.currentTarget) this.handleDismissStageIntro();
        }}
      >
        <div class="onpu-sheet-panel sheet-panel-shell">
          <button
            type="button"
            class="onpu-icon-btn sheet-close-btn"
            data-testid="stage-intro-close"
            aria-label=${locale === 'ja' ? 'とじる' : 'Close'}
            @click=${this.handleDismissStageIntro}
          >
            ${renderOnpuIcon('close', 20)}
          </button>
          <onpu-stage-intro-modal
            .locale=${locale}
            .furigana=${furigana}
            world-number=${summary.worldNumber}
            stage-number=${summary.stage}
            focus-label=${focusLabel}
            .worldTitle=${summary.worldTitle}
            .stageName=${summary.stageName}
            .storyBeat=${summary.storyBeat}
            .newConcepts=${newConcepts}
            .reviewConcepts=${reviewConcepts}
            @onpu-stage-intro-start=${this.handleDismissStageIntro}
          ></onpu-stage-intro-modal>
        </div>
      </div>
    `;
  }

  override render() {
    const { locale, furiganaEnabled: furigana } = this.storeView.value;
    const performing = this.telemetry.phase !== 'idle';

    return html`
      <div
        class="app-frame"
        data-performing=${performing ? 'true' : 'false'}
        data-in-stage=${this.inStage ? 'true' : 'false'}
      >
        ${this.renderHeader(locale, furigana)}

        ${
          this.inStage
            ? this.renderGameArena(locale, furigana)
            : html`
              <main class="main-shell">
                <en-tabs
                  class="onpu-tabs nav-tabs"
                  data-testid="main-tabs"
                  label=${locale === 'ja' ? 'メインナビゲーション' : 'Main Navigation'}
                  .value=${this.activeTab}
                  @en-change=${this.handleTabChange}
                >
                  <en-tab slot="tab" value="quest-map" id="tab-quest-map">
                    <span class="tab-label">
                      ${this.renderTabIcon('quest-map')}
                      <span>${locale === 'ja' ? 'マップ' : 'Map'}</span>
                    </span>
                  </en-tab>
                  <en-tab slot="tab" value="rhythm-studio" id="tab-rhythm-studio">
                    <span class="tab-label">
                      ${this.renderTabIcon('rhythm-studio')}
                      <span>${locale === 'ja' ? 'れんしゅう' : 'Practice'}</span>
                    </span>
                  </en-tab>
                  <en-tab slot="tab" value="album" id="tab-album">
                    <span class="tab-label">
                      ${this.renderTabIcon('album')}
                      <span>${locale === 'ja' ? 'アルバム' : 'Album'}</span>
                    </span>
                  </en-tab>

                  <en-tab-panel slot="panel" value="quest-map" id="panel-quest-map">
                    ${this.renderQuestMapTab(locale, furigana)}
                  </en-tab-panel>

                  <en-tab-panel slot="panel" value="rhythm-studio" id="panel-rhythm-studio">
                    ${this.renderRhythmStudioTab(locale, furigana)}
                  </en-tab-panel>

                  <en-tab-panel slot="panel" value="album" id="panel-album">
                    ${this.renderAlbumTab(locale, furigana)}
                  </en-tab-panel>
                </en-tabs>
              </main>
            `
        }

        ${this.renderFloatingPipon(locale, furigana)}

        ${this.renderSettingsDialog(locale)}

        ${this.renderStageIntroModal(locale, furigana)}

        ${
          this.introOpen
            ? html`
              <div
                class="onpu-sheet-scrim"
                data-testid="intro-modal"
                role="dialog"
                aria-modal="true"
                aria-label=${locale === 'ja' ? 'さきこのおんぷ ガイド' : "Welcome to Sakiko's Music Notes"}
                @click=${(e: Event) => {
                  if (e.target === e.currentTarget) this.handleDismissIntro();
                }}
              >
                <div class="onpu-sheet-panel sheet-panel-shell">
                  <button
                    type="button"
                    class="onpu-icon-btn sheet-close-btn"
                    data-testid="intro-modal-close"
                    aria-label=${locale === 'ja' ? 'とじる' : 'Close'}
                    @click=${this.handleDismissIntro}
                  >
                    ${renderOnpuIcon('close', 20)}
                  </button>
                  <onpu-intro-modal
                    .locale=${locale}
                    .instrument=${this.storeView.value.instrument}
                    @onpu-intro-instrument=${this.handleIntroInstrumentChange}
                    @onpu-intro-start=${this.handleDismissIntro}
                  ></onpu-intro-modal>
                </div>
              </div>
            `
            : nothing
        }

        <input
          id="import-onpu-file"
          class="hidden-input"
          type="file"
          accept=".json,.onpu.json,application/json"
          @change=${this.handleImportFileChange}
        />

        <en-toast-region
          class="onpu-toast-region"
          placement="bottom-center"
          label=${locale === 'ja' ? 'おしらせ' : 'Notifications'}
        >
          ${
            this.swUpdateAvailable
              ? html`
                <en-toast
                  class="onpu-toast"
                  data-testid="sw-update-toast"
                  variant="info"
                  .open=${true}
                  duration="0"
                  dismiss-label=${locale === 'ja' ? 'あとで' : 'Dismiss'}
                  @en-change=${(e: Event) => {
                    acceptPropertyChange<boolean>(e, 'open', (proposed) => {
                      this.swUpdateAvailable = proposed;
                      return this.swUpdateAvailable;
                    });
                  }}
                >
                  ${
                    locale === 'ja'
                      ? '新しいバージョンがあります。再読み込みして更新できます。'
                      : 'An update is available. Reload to get the latest version.'
                  }
                  <en-button
                    slot="actions"
                    variant="primary"
                    data-testid="sw-update-reload"
                    @click=${this.handleApplySwUpdate}
                  >
                    ${locale === 'ja' ? '更新する' : 'Reload'}
                  </en-button>
                </en-toast>
              `
              : nothing
          }
          ${
            this.toastMessage
              ? html`
                <en-toast
                  class="onpu-toast"
                  variant="info"
                  ?open=${true}
                  duration="0"
                >
                  ${this.toastMessage}
                </en-toast>
              `
              : nothing
          }
        </en-toast-region>
      </div>
    `;
  }
}

export function defineOnpuAppShell(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-app-shell')) {
    customElements.define('onpu-app-shell', OnpuAppShell);
  }
}
