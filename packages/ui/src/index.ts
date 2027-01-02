export {
  defineOnpuAdminReview,
  type OnpuAdminListenDetail,
  type OnpuAdminLocaleChangeDetail,
  OnpuAdminReview,
} from './components/onpu-admin-review.ts';
export {
  defineOnpuInstrumentPad,
  INSTRUMENT_PAD_KEY_TO_MIDI,
  type InstrumentPadMode,
  type OnpuInstrumentNoteDetail,
  OnpuInstrumentPad,
} from './components/onpu-instrument-pad.ts';
export {
  defineOnpuIntroModal,
  type OnpuIntroInstrumentDetail,
  OnpuIntroModal,
} from './components/onpu-intro-modal.ts';
export {
  defineOnpuJewelButton,
  type JewelButtonShape,
  OnpuJewelButton,
} from './components/onpu-jewel-button.ts';
export {
  defineOnpuMascotCoach,
  type MascotMood,
  type OnpuCoachDismissDetail,
  OnpuMascotCoach,
} from './components/onpu-mascot-coach.ts';
export {
  defineOnpuPitchRibbon,
  OnpuPitchRibbon,
} from './components/onpu-pitch-ribbon.ts';
export {
  defineOnpuPrismEmblem,
  type EmblemSize,
  OnpuPrismEmblem,
} from './components/onpu-prism-emblem.ts';
export {
  defineOnpuQuestMap,
  type OnpuMapLaunchStageDetail,
  type OnpuMapSelectSongDetail,
  OnpuQuestMap,
} from './components/onpu-quest-map.ts';
export {
  defineOnpuRhythmPad,
  type OnpuRhythmDownDetail,
  OnpuRhythmPad,
  type OnpuRhythmUpDetail,
  type RhythmDynamicLabel,
  type RhythmPadFeedback,
  type RhythmPadMode,
} from './components/onpu-rhythm-pad.ts';
export {
  defineOnpuRow,
  OnpuRow,
} from './components/onpu-row.ts';
export {
  defineOnpuRubyText,
  OnpuRubyText,
} from './components/onpu-ruby-text.ts';
export {
  computePlayheadPosition,
  defineOnpuScoreStage,
  type OnpuEventSelectDetail,
  type OnpuScoreReadyDetail,
  OnpuScoreStage,
  type OverlayEventPin,
  type PlayheadPosition,
  type ProjectedSystemOverlay,
  resolvePrintedEventEvaluation,
  type ScoreSlurSpan,
} from './components/onpu-score-stage.ts';
export {
  defineOnpuStageConceptsPreview,
  OnpuStageConceptsPreview,
} from './components/onpu-stage-concepts-preview.ts';
export {
  defineOnpuStageIntroModal,
  OnpuStageIntroModal,
} from './components/onpu-stage-intro-modal.ts';
export {
  defineOnpuTakeReviewBar,
  type OnpuReviewHearMeasureDetail,
  type OnpuReviewSelectEventDetail,
  OnpuTakeReviewBar,
} from './components/onpu-take-review-bar.ts';
export {
  defineOnpuTrumpetValves,
  type OnpuPartialChangeDetail,
  OnpuTrumpetValves,
  type OnpuValvesChangeDetail,
} from './components/onpu-trumpet-valves.ts';
export {
  defineOnpuVictoryCurtain,
  OnpuVictoryCurtain,
  type VictoryNextSuggestion,
  type VictoryRatingVariant,
} from './components/onpu-victory-curtain.ts';
export {
  type OnpuAppIconName,
  type OnpuIconName,
  renderOnpuAppIcon,
  renderOnpuIcon,
} from './icons.ts';
export {
  SignalWatcherController,
  watchSignal,
} from './signal-watcher.ts';
export {
  type CreatePracticeStoreOptions,
  computeStarsFromTake,
  createPracticeStore,
  type KeepsakeRecord,
  type LearnerRankInfo,
  type PracticeStore,
  type ScopeFilter,
  type SongStarsSummary,
  type StageStarBreakdown,
  type StarCount,
  type TakeRewardInput,
  type TakeRewardResult,
  type ThroughLineProgressSummary,
} from './store.ts';
export { onpuControlStyles } from './styles/controls.ts';
export { onpuDockStyles } from './styles/dock.ts';
export { onpuSheetStyles } from './styles/sheet.ts';
export { onpuTabStyles } from './styles/tabs.ts';
export {
  createPrismDarkTheme,
  createPrismTheme,
  createPrismThemePair,
  emitPrismThemeCSS,
  PRISM_FANFARE_DARK_PALETTE,
  PRISM_FANFARE_PALETTE,
} from './theme.ts';

import { defineOnpuAdminReview } from './components/onpu-admin-review.ts';
import { defineOnpuInstrumentPad } from './components/onpu-instrument-pad.ts';
import { defineOnpuIntroModal } from './components/onpu-intro-modal.ts';
import { defineOnpuJewelButton } from './components/onpu-jewel-button.ts';
import { defineOnpuMascotCoach } from './components/onpu-mascot-coach.ts';
import { defineOnpuPitchRibbon } from './components/onpu-pitch-ribbon.ts';
import { defineOnpuPrismEmblem } from './components/onpu-prism-emblem.ts';
import { defineOnpuQuestMap } from './components/onpu-quest-map.ts';
import { defineOnpuRhythmPad } from './components/onpu-rhythm-pad.ts';
import { defineOnpuRow } from './components/onpu-row.ts';
import { defineOnpuRubyText } from './components/onpu-ruby-text.ts';
import { defineOnpuScoreStage } from './components/onpu-score-stage.ts';
import { defineOnpuStageConceptsPreview } from './components/onpu-stage-concepts-preview.ts';
import { defineOnpuStageIntroModal } from './components/onpu-stage-intro-modal.ts';
import { defineOnpuTakeReviewBar } from './components/onpu-take-review-bar.ts';
import { defineOnpuTrumpetValves } from './components/onpu-trumpet-valves.ts';
import { defineOnpuVictoryCurtain } from './components/onpu-victory-curtain.ts';

export const ONPU_ELEMENT_TAGS = [
  'onpu-ruby-text',
  'onpu-score-stage',
  'onpu-rhythm-pad',
  'onpu-trumpet-valves',
  'onpu-instrument-pad',
  'onpu-intro-modal',
  'onpu-stage-concepts-preview',
  'onpu-stage-intro-modal',
  'onpu-pitch-ribbon',
  'onpu-prism-emblem',
  'onpu-mascot-coach',
  'onpu-quest-map',
  'onpu-victory-curtain',
  'onpu-take-review-bar',
  'onpu-admin-review',
  'onpu-jewel-button',
  'onpu-row',
] as const;

/**
 * Idempotently register all custom `<onpu-*>` Lit elements.
 * Safe in both browser and SSR (after `@en-reve/ssr/install.js` has run).
 */
export function registerOnpuElements(): void {
  defineOnpuRubyText();
  defineOnpuScoreStage();
  defineOnpuRhythmPad();
  defineOnpuTrumpetValves();
  defineOnpuInstrumentPad();
  defineOnpuIntroModal();
  defineOnpuStageConceptsPreview();
  defineOnpuStageIntroModal();
  defineOnpuPitchRibbon();
  defineOnpuPrismEmblem();
  defineOnpuMascotCoach();
  defineOnpuQuestMap();
  defineOnpuVictoryCurtain();
  defineOnpuTakeReviewBar();
  defineOnpuAdminReview();
  defineOnpuJewelButton();
  defineOnpuRow();
}
