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
  defineOnpuRhythmPad,
  type OnpuRhythmDownDetail,
  OnpuRhythmPad,
  type OnpuRhythmUpDetail,
  type RhythmDynamicLabel,
  type RhythmPadFeedback,
  type RhythmPadMode,
} from './components/onpu-rhythm-pad.ts';

export {
  defineOnpuRubyText,
  OnpuRubyText,
} from './components/onpu-ruby-text.ts';

export {
  defineOnpuScoreStage,
  type OnpuEventSelectDetail,
  type OnpuScoreReadyDetail,
  OnpuScoreStage,
  type ScoreSlurSpan,
} from './components/onpu-score-stage.ts';
export {
  defineOnpuTrumpetValves,
  type OnpuPartialChangeDetail,
  OnpuTrumpetValves,
  type OnpuValvesChangeDetail,
} from './components/onpu-trumpet-valves.ts';
export {
  SignalWatcherController,
  watchSignal,
} from './signal-watcher.ts';
export {
  type CreatePracticeStoreOptions,
  createPracticeStore,
  type KeepsakeRecord,
  type PracticeStore,
  type ScopeFilter,
  type ThroughLineProgressSummary,
} from './store.ts';
export {
  createPrismTheme,
  emitPrismThemeCSS,
  PRISM_FANFARE_PALETTE,
} from './theme.ts';

import { defineOnpuPitchRibbon } from './components/onpu-pitch-ribbon.ts';
import { defineOnpuPrismEmblem } from './components/onpu-prism-emblem.ts';
import { defineOnpuRhythmPad } from './components/onpu-rhythm-pad.ts';
import { defineOnpuRubyText } from './components/onpu-ruby-text.ts';
import { defineOnpuScoreStage } from './components/onpu-score-stage.ts';
import { defineOnpuTrumpetValves } from './components/onpu-trumpet-valves.ts';

export const ONPU_ELEMENT_TAGS = [
  'onpu-ruby-text',
  'onpu-score-stage',
  'onpu-rhythm-pad',
  'onpu-trumpet-valves',
  'onpu-pitch-ribbon',
  'onpu-prism-emblem',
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
  defineOnpuPitchRibbon();
  defineOnpuPrismEmblem();
}
