import {
  type AuditCheck,
  type AuditSeverity,
  auditContentPack,
  type ContentPack,
  type DifficultyTier,
  type ExerciseAudit,
  type ExerciseSpec,
  type Locale,
  type PackAuditReport,
  resolveExerciseCoachTip,
  resolveStageStoryBeat,
  type StageAudit,
  type WorldAudit,
} from '@sakiko/pedagogy';
import { css, html, LitElement, nothing, svg } from 'lit';
import { Signal } from 'signal-polyfill';
import { SignalWatcherController } from '../signal-watcher.ts';

export interface OnpuAdminLocaleChangeDetail {
  readonly locale: Locale;
}

export interface OnpuAdminListenDetail {
  readonly exercise: ExerciseSpec;
}

type WorldFilterValue = 'all' | 'etudes' | string;
type PillarFilterValue = 'both' | 'rhythm' | 'trumpet';

interface CustomChangeEvent<T = unknown> extends Event {
  detail?: { proposed?: T; value?: T; checked?: boolean };
}

function readEventString(e: Event): string {
  const custom = e as CustomChangeEvent<string | readonly string[]>;
  const proposed = custom.detail?.proposed;
  if (typeof proposed === 'string') return proposed;
  if (Array.isArray(proposed) && typeof proposed[0] === 'string') return proposed[0];
  const val = custom.detail?.value;
  if (typeof val === 'string') return val;
  if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
  const target = e.currentTarget as { value?: unknown } | null;
  if (typeof target?.value === 'string') return target.value;
  if (Array.isArray(target?.value) && typeof target.value[0] === 'string') return target.value[0];
  return '';
}

function readEventBoolean(e: Event, fallback: boolean): boolean {
  const custom = e as CustomChangeEvent<boolean>;
  if (typeof custom.detail?.proposed === 'boolean') return custom.detail.proposed;
  if (typeof custom.detail?.checked === 'boolean') return custom.detail.checked;
  const target = e.currentTarget as { checked?: boolean } | null;
  if (typeof target?.checked === 'boolean') return target.checked;
  return fallback;
}

function tierLabel(tier: DifficultyTier, locale: Locale): string {
  if (locale === 'ja') {
    switch (tier) {
      case 'beginner':
        return '入門';
      case 'developing':
        return '初級';
      case 'intermediate':
        return '中級';
      case 'advanced':
        return '上級';
      case 'master':
        return '達人';
    }
  }
  switch (tier) {
    case 'beginner':
      return 'Beginner';
    case 'developing':
      return 'Developing';
    case 'intermediate':
      return 'Intermediate';
    case 'advanced':
      return 'Advanced';
    case 'master':
      return 'Master';
  }
}

function statusLabel(status: AuditSeverity, locale: Locale): string {
  if (locale === 'ja') {
    if (status === 'error') return '要修正';
    if (status === 'warning') return '注意';
    return '良好';
  }
  if (status === 'error') return 'Error';
  if (status === 'warning') return 'Attention';
  return 'Pass';
}

function formatDelta(value: number, suffix = ''): string {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value}${suffix}`;
}

/**
 * `<onpu-admin-review>`
 *
 * Reusable Lit + Signal-backed curriculum QA & difficulty progression dashboard
 * for reviewing every world, stage, rhythm exercise, trumpet exercise, and
 * standalone Clap Dojo etude in any `ContentPack`.
 *
 * 100% Lit SSR + Declarative Shadow DOM safe.
 */
export class OnpuAdminReview extends LitElement {
  static override properties = {
    pack: { attribute: false },
    locale: { type: String, reflect: true },
    playingExerciseId: { type: String, attribute: 'playing-exercise-id' },
    playheadBeat: { type: Number, attribute: 'playhead-beat' },
    backHref: { type: String, attribute: 'back-href' },
  };

  declare pack: ContentPack | null;
  declare locale: Locale;
  declare playingExerciseId: string | null;
  declare playheadBeat: number;
  declare backHref: string;

  private readonly packSignal = new Signal.State<ContentPack | null>(null);
  private readonly worldFilter = new Signal.State<WorldFilterValue>('all');
  private readonly pillarFilter = new Signal.State<PillarFilterValue>('both');
  private readonly onlyAttention = new Signal.State<boolean>(false);
  private readonly previewFingerings = new Signal.State<boolean>(true);
  private readonly previewSyllables = new Signal.State<boolean>(true);

  private readonly auditReport = new Signal.Computed<PackAuditReport | null>(() => {
    const p = this.packSignal.get();
    return p ? auditContentPack(p) : null;
  });

  private readonly watcher: SignalWatcherController<{
    report: PackAuditReport | null;
    worldFilter: WorldFilterValue;
    pillarFilter: PillarFilterValue;
    onlyAttention: boolean;
    previewFingerings: boolean;
    previewSyllables: boolean;
  }>;

  static override styles = css`
    :host {
      display: block;
      min-height: 100dvh;
      background:
        radial-gradient(circle at 12% 0%, rgba(245, 78, 162, 0.08) 0%, transparent 42%),
        radial-gradient(circle at 88% 8%, rgba(22, 184, 229, 0.09) 0%, transparent 44%),
        var(--onpu-paper, #fffbf4);
      color: var(--onpu-ink, #3d2638);
      font-family: var(--onpu-font-sans, system-ui, sans-serif);
      overflow-x: clip;
    }

    *,
    *::before,
    *::after {
      box-sizing: border-box;
    }

    .admin-shell {
      max-width: 1280px;
      margin: 0 auto;
      padding: 0 20px 64px;
    }

    /* Sticky Top Header */
    .admin-header {
      position: sticky;
      top: 0;
      z-index: 30;
      background: var(--onpu-surface-translucent, rgba(255, 251, 244, 0.94));
      backdrop-filter: blur(12px);
      border-bottom: 1.5px solid var(--onpu-border, #f2d8e6);
    }

    .admin-header-inner {
      max-width: 1280px;
      margin: 0 auto;
      padding: 12px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .brand-group {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
    }

    .brand-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--onpu-orchid-soft, rgba(142, 86, 242, 0.13));
      color: var(--onpu-orchid-strong, #6930c3);
      border: 1px solid rgba(105, 48, 195, 0.22);
      font-size: 0.74rem;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      white-space: nowrap;
    }

    .page-title {
      margin: 0;
      font-size: clamp(1.05rem, 2vw, 1.35rem);
      font-weight: 900;
      color: var(--onpu-ink, #3d2638);
      line-height: 1.2;
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .back-link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 14px;
      border-radius: 999px;
      border: 1.5px solid var(--onpu-border, #f2d8e6);
      background: var(--onpu-surface, #ffffff);
      color: var(--onpu-ink, #3d2638);
      font-size: 0.85rem;
      font-weight: 700;
      text-decoration: none;
      transition:
        border-color var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out),
        transform var(--onpu-duration-instant, 90ms) var(--onpu-ease-out, ease-out);
    }

    .back-link:hover {
      border-color: var(--onpu-pink-strong, #c41d72);
      color: var(--onpu-pink-strong, #c41d72);
    }

    .back-link:focus-visible {
      outline: 3px solid var(--onpu-orchid-strong, #6930c3);
      outline-offset: 2px;
    }

    .locale-control {
      min-width: 132px;
    }

    /* Overview KPI Strip */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
      margin-top: 20px;
    }

    .kpi-card {
      background: var(--onpu-surface, #ffffff);
      border: 1.5px solid var(--onpu-border, #f2d8e6);
      border-radius: var(--onpu-radius-md, 18px);
      padding: 16px 18px;
      box-shadow: var(--onpu-shadow-sm);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .kpi-label {
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--onpu-ink-muted, #6b5066);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .kpi-value {
      font-size: 1.55rem;
      font-weight: 900;
      font-variant-numeric: tabular-nums;
      line-height: 1.15;
      color: var(--onpu-ink, #3d2638);
    }

    .kpi-sub {
      font-size: 0.82rem;
      color: var(--onpu-ink-muted, #6b5066);
      font-variant-numeric: tabular-nums;
    }

    /* Filter Toolbar */
    .filter-bar {
      margin-top: 18px;
      background: var(--onpu-surface, #ffffff);
      border: 1.5px solid var(--onpu-border, #f2d8e6);
      border-radius: var(--onpu-radius-md, 18px);
      padding: 14px 16px;
      box-shadow: var(--onpu-shadow-sm);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      flex-wrap: wrap;
      scroll-margin-top: 96px;
    }

    .filter-group {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      max-width: 100%;
      min-width: 0;
    }

    .filter-group en-segmented-control,
    .filter-group en-toggle-group {
      max-width: 100%;
    }

    .filter-label {
      font-size: 0.8rem;
      font-weight: 800;
      color: var(--onpu-ink-muted, #6b5066);
    }

    .world-pills {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .world-pill {
      appearance: none;
      border: 1.5px solid var(--onpu-border, #f2d8e6);
      background: var(--onpu-paper, #fffbf4);
      color: var(--onpu-ink, #3d2638);
      border-radius: 999px;
      padding: 6px 12px;
      font-family: inherit;
      font-size: 0.83rem;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition:
        background-color var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out),
        border-color var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out),
        color var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out);
    }

    .world-pill:hover {
      border-color: var(--onpu-pink-strong, #c41d72);
    }

    .world-pill[aria-pressed='true'] {
      background: var(--onpu-pink-strong, #c41d72);
      border-color: var(--onpu-pink-strong, #c41d72);
      color: #ffffff;
    }

    .world-pill:focus-visible {
      outline: 3px solid var(--onpu-orchid-strong, #6930c3);
      outline-offset: 2px;
    }

    .dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    /* Section Panels */
    .panel {
      margin-top: 22px;
      background: var(--onpu-surface, #ffffff);
      border: 1.5px solid var(--onpu-border, #f2d8e6);
      border-radius: var(--onpu-radius-lg, 24px);
      padding: 20px 22px;
      box-shadow: var(--onpu-shadow-sm);
    }

    .panel-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }

    .panel-title {
      margin: 0;
      font-size: 1.12rem;
      font-weight: 900;
      color: var(--onpu-ink, #3d2638);
    }

    .panel-sub {
      margin: 4px 0 0;
      font-size: 0.86rem;
      color: var(--onpu-ink-muted, #6b5066);
    }

    /* Progression Chart */
    .progression-layout {
      display: grid;
      grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
      gap: 20px;
      align-items: start;
    }

    .chart-box {
      background: var(--onpu-paper, #fffbf4);
      border: 1px solid var(--onpu-border, #f2d8e6);
      border-radius: var(--onpu-radius-md, 18px);
      padding: 14px;
    }

    .chart-svg {
      width: 100%;
      height: auto;
      display: block;
    }

    .chart-legend {
      display: flex;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
      margin-top: 10px;
      font-size: 0.82rem;
      font-weight: 700;
    }

    .legend-item {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    /* Comparison Matrix Table */
    .table-scroll {
      width: 100%;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
      border-radius: var(--onpu-radius-md, 16px);
      border: 1px solid var(--onpu-border, #f2d8e6);
    }

    table.matrix-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.84rem;
      font-variant-numeric: tabular-nums;
      min-width: 560px;
    }

    table.matrix-table caption {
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

    table.matrix-table th,
    table.matrix-table td {
      padding: 10px 10px;
      border-bottom: 1px solid var(--onpu-border, #f2d8e6);
      text-align: left;
      vertical-align: top;
    }

    table.matrix-table thead th {
      background: var(--onpu-brick-lavender, #f7f1ff);
      color: var(--onpu-ink, #3d2638);
      font-weight: 800;
      white-space: nowrap;
    }

    table.matrix-table tbody th {
      background: var(--onpu-sheet, #fffdfb);
      color: var(--onpu-ink, #3d2638);
      font-weight: 800;
      min-width: 148px;
    }

    .matrix-cell-btn {
      width: 100%;
      text-align: left;
      appearance: none;
      border: 1px solid transparent;
      border-radius: 10px;
      padding: 6px 8px;
      background: transparent;
      color: inherit;
      font-family: inherit;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 3px;
      transition:
        background-color var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out),
        border-color var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out);
    }

    .matrix-cell-btn:hover {
      background: var(--onpu-brick-lavender, #f7f1ff);
      border-color: var(--onpu-orchid, #8e56f2);
    }

    .matrix-cell-btn:focus-visible {
      outline: 3px solid var(--onpu-orchid-strong, #6930c3);
      outline-offset: 1px;
    }

    .cell-score-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-weight: 900;
    }

    .cell-meta {
      font-size: 0.75rem;
      color: var(--onpu-ink-muted, #6b5066);
      line-height: 1.3;
    }

    /* Status Pills */
    .status-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 0.74rem;
      font-weight: 800;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }

    .status-pill[data-status='pass'] {
      background: rgba(14, 125, 82, 0.12);
      color: #0b6b45;
      border: 1px solid rgba(14, 125, 82, 0.25);
    }

    .status-pill[data-status='warning'] {
      background: rgba(150, 100, 0, 0.13);
      color: #7c4d00;
      border: 1px solid rgba(150, 100, 0, 0.28);
    }

    .status-pill[data-status='error'] {
      background: rgba(185, 28, 28, 0.12);
      color: #991b1b;
      border: 1px solid rgba(185, 28, 28, 0.28);
    }

    .delta-pill {
      display: inline-flex;
      align-items: center;
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 0.72rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      background: var(--onpu-brick-lavender, #f7f1ff);
      color: var(--onpu-orchid-strong, #6930c3);
    }

    .delta-pill[data-warn='true'] {
      background: rgba(150, 100, 0, 0.15);
      color: #7c4d00;
    }

    /* World Section */
    .world-section {
      margin-top: 28px;
      scroll-margin-top: 86px;
    }

    .world-banner {
      background: var(--onpu-sheet, #ffffff);
      border: 1.5px solid var(--onpu-border, #f2d8e6);
      border-radius: var(--onpu-radius-md, 18px);
      padding: 16px 20px;
      box-shadow: var(--onpu-shadow-sm);
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }

    .world-kicker {
      font-size: 0.76rem;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--onpu-pink-strong, #c41d72);
    }

    .world-heading {
      margin: 4px 0 4px;
      font-size: 1.28rem;
      font-weight: 900;
      color: var(--onpu-ink, #3d2638);
    }

    .world-subtitle {
      margin: 0;
      font-size: 0.88rem;
      color: var(--onpu-ink-muted, #6b5066);
    }

    .world-meta-chips {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .world-flags {
      margin-top: 10px;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    /* Stage Review Card */
    .stage-stack {
      display: flex;
      flex-direction: column;
      gap: 18px;
      margin-top: 14px;
    }

    .stage-card {
      background: var(--onpu-surface, #ffffff);
      border: 1.5px solid var(--onpu-border, #f2d8e6);
      border-radius: var(--onpu-radius-lg, 22px);
      padding: 18px 20px;
      box-shadow: var(--onpu-shadow-sm);
      scroll-margin-top: 86px;
    }

    .stage-card[data-status='warning'] {
      border-color: rgba(180, 118, 0, 0.45);
    }

    .stage-card[data-status='error'] {
      border-color: rgba(185, 28, 28, 0.55);
    }

    .stage-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--onpu-border, #f2d8e6);
    }

    .stage-title-row {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .stage-num-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--onpu-ink, #3d2638);
      color: #ffffff;
      font-size: 0.78rem;
      font-weight: 900;
      font-variant-numeric: tabular-nums;
    }

    .stage-title {
      margin: 0;
      font-size: 1.05rem;
      font-weight: 900;
    }

    .story-beat-box {
      margin: 12px 0 14px;
      padding: 10px 14px;
      border-radius: 12px;
      background: var(--onpu-brick-buttercream, #fff8e6);
      border: 1px solid rgba(212, 149, 20, 0.28);
      font-size: 0.87rem;
      line-height: 1.5;
    }

    .story-beat-pair {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }

    .lang-tag {
      display: inline-block;
      font-size: 0.7rem;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--onpu-ink-muted, #6b5066);
      margin-right: 6px;
    }

    /* Dual Exercise Grid */
    .exercise-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }

    .exercise-grid[data-single='true'] {
      grid-template-columns: minmax(0, 1fr);
    }

    .exercise-card {
      background: var(--onpu-paper, #fffbf4);
      border: 1.5px solid var(--onpu-border, #f2d8e6);
      border-radius: var(--onpu-radius-md, 16px);
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-width: 0;
    }

    .exercise-head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }

    .pillar-chip {
      display: inline-flex;
      align-items: center;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 0.73rem;
      font-weight: 800;
    }

    .pillar-chip[data-pillar='rhythm-reading'] {
      background: #fce7f3;
      color: #9d174d;
      border: 1px solid rgba(157, 23, 77, 0.22);
    }

    .pillar-chip[data-pillar='trumpet-pitch'] {
      background: #e0f2fe;
      color: #075985;
      border: 1px solid rgba(7, 89, 133, 0.22);
    }

    .exercise-name {
      margin: 4px 0 2px;
      font-size: 0.96rem;
      font-weight: 900;
      color: var(--onpu-ink, #3d2638);
    }

    .exercise-id {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.74rem;
      color: var(--onpu-ink-muted, #6b5066);
    }

    .listen-btn {
      min-width: 96px;
      justify-content: center;
    }

    .score-preview-frame {
      background: var(--onpu-score-paper, #fffbf4);
      border: 1px solid var(--onpu-border, #f2d8e6);
      border-radius: 12px;
      padding: 6px;
      overflow: hidden;
    }

    /* Metrics Table Grid */
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      font-variant-numeric: tabular-nums;
    }

    .metric-box {
      background: var(--onpu-sheet, #ffffff);
      border: 1px solid var(--onpu-border, #f2d8e6);
      border-radius: 10px;
      padding: 7px 9px;
    }

    .metric-key {
      font-size: 0.7rem;
      font-weight: 700;
      color: var(--onpu-ink-muted, #6b5066);
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }

    .metric-val {
      margin-top: 2px;
      font-size: 0.88rem;
      font-weight: 800;
      color: var(--onpu-ink, #3d2638);
      word-break: break-word;
    }

    /* Difficulty Breakdown Bars */
    .difficulty-bars {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
      background: var(--onpu-sheet, #ffffff);
      border: 1px solid var(--onpu-border, #f2d8e6);
      border-radius: 10px;
      padding: 8px 10px;
      font-variant-numeric: tabular-nums;
    }

    .diff-bar-item {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .diff-bar-head {
      display: flex;
      justify-content: space-between;
      font-size: 0.72rem;
      font-weight: 700;
      color: var(--onpu-ink-muted, #6b5066);
    }

    .diff-track {
      height: 6px;
      border-radius: 999px;
      background: var(--onpu-border, #f2d8e6);
      overflow: hidden;
    }

    .diff-fill {
      height: 100%;
      border-radius: 999px;
      background: var(--onpu-orchid-strong, #6930c3);
    }

    /* Copy & Atoms */
    .coach-tip-box {
      background: var(--onpu-sheet, #ffffff);
      border: 1px solid var(--onpu-border, #f2d8e6);
      border-radius: 10px;
      padding: 9px 11px;
      font-size: 0.82rem;
      line-height: 1.45;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .chip-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .mini-chip {
      display: inline-flex;
      align-items: center;
      padding: 2px 8px;
      border-radius: 999px;
      background: var(--onpu-brick-lavender, #f7f1ff);
      color: var(--onpu-ink, #3d2638);
      border: 1px solid rgba(105, 48, 195, 0.16);
      font-size: 0.72rem;
      font-weight: 700;
    }

    /* Quality Checks List */
    .checks-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .check-item {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      font-size: 0.8rem;
      line-height: 1.4;
      background: var(--onpu-sheet, #ffffff);
      border: 1px solid var(--onpu-border, #f2d8e6);
      border-radius: 10px;
      padding: 6px 10px;
    }

    .check-item[data-status='warning'] {
      border-color: var(--onpu-warn-border, rgba(150, 100, 0, 0.35));
      background: var(--onpu-warn-soft, #fffcf2);
    }

    .check-item[data-status='error'] {
      border-color: var(--onpu-danger-border, rgba(185, 28, 28, 0.4));
      background: var(--onpu-danger-soft, #fff5f5);
    }

    .check-text {
      min-width: 0;
      flex: 1;
    }

    .check-label {
      font-weight: 800;
      color: var(--onpu-ink, #3d2638);
      margin-right: 6px;
    }

    .check-detail {
      color: var(--onpu-ink-muted, #6b5066);
    }

    .stage-checks-strip {
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px dashed var(--onpu-border, #f2d8e6);
    }

    /* Collapsible Markup Inspector */
    details.markup-inspector {
      background: var(--onpu-sheet, #ffffff);
      border: 1px solid var(--onpu-border, #f2d8e6);
      border-radius: 10px;
      padding: 6px 10px;
      font-size: 0.8rem;
    }

    details.markup-inspector summary {
      cursor: pointer;
      font-weight: 700;
      color: var(--onpu-orchid-strong, #6930c3);
      user-select: none;
    }

    details.markup-inspector pre {
      margin: 8px 0 2px;
      padding: 10px;
      border-radius: 8px;
      background: #23172e;
      color: #f8f1ff;
      font-size: 0.74rem;
      line-height: 1.45;
      overflow-x: auto;
      white-space: pre;
    }

    .empty-state {
      margin-top: 22px;
      padding: 36px 20px;
      text-align: center;
      background: var(--onpu-surface, #ffffff);
      border: 1.5px dashed var(--onpu-border, #f2d8e6);
      border-radius: var(--onpu-radius-lg, 22px);
      color: var(--onpu-ink-muted, #6b5066);
      font-weight: 700;
    }

    @media (max-width: 1020px) {
      .kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .progression-layout,
      .exercise-grid,
      .story-beat-pair {
        grid-template-columns: minmax(0, 1fr);
      }
    }

    @media (max-width: 760px) {
      .admin-header {
        position: static;
      }
    }

    @media (max-width: 640px) {
      .admin-shell {
        padding: 0 12px 48px;
      }

      .admin-header-inner {
        padding: 10px 12px;
      }

      .kpi-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 10px;
      }

      .metrics-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .difficulty-bars {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .panel,
      .stage-card {
        padding: 14px;
      }
    }
  `;

  constructor() {
    super();
    this.pack = null;
    this.locale = 'ja';
    this.playingExerciseId = null;
    this.playheadBeat = -1;
    this.backHref = '/';

    this.watcher = new SignalWatcherController(this, () => ({
      report: this.auditReport.get(),
      worldFilter: this.worldFilter.get(),
      pillarFilter: this.pillarFilter.get(),
      onlyAttention: this.onlyAttention.get(),
      previewFingerings: this.previewFingerings.get(),
      previewSyllables: this.previewSyllables.get(),
    }));
  }

  override willUpdate(changed: Map<PropertyKey, unknown>): void {
    if (changed.has('pack')) {
      this.packSignal.set(this.pack);
    }
  }

  private handleLocaleChange(e: Event): void {
    const next = readEventString(e);
    if (next !== 'ja' && next !== 'en') return;
    this.locale = next;
    this.dispatchEvent(
      new CustomEvent<OnpuAdminLocaleChangeDetail>('onpu-admin-locale-change', {
        detail: { locale: next },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private handleToggleListen(exercise: ExerciseSpec): void {
    if (this.playingExerciseId === exercise.id) {
      this.dispatchEvent(
        new CustomEvent('onpu-admin-stop', {
          bubbles: true,
          composed: true,
        }),
      );
      return;
    }
    this.dispatchEvent(
      new CustomEvent<OnpuAdminListenDetail>('onpu-admin-listen', {
        detail: { exercise },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private scrollToStageCard(songId: string, stage: number): void {
    if (this.worldFilter.get() === 'etudes') {
      this.worldFilter.set('all');
    } else if (this.worldFilter.get() !== 'all' && this.worldFilter.get() !== songId) {
      this.worldFilter.set(songId);
    }
    this.onlyAttention.set(false);
    void this.updateComplete.then(() => {
      const target = this.renderRoot.querySelector(`#stage-${songId}-${stage}`);
      if (target && typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  private renderProgressionChart(worlds: readonly WorldAudit[], locale: Locale) {
    const isJa = locale === 'ja';
    const width = 520;
    const height = 220;
    const padLeft = 40;
    const padRight = 22;
    const padTop = 18;
    const padBottom = 34;
    const innerW = width - padLeft - padRight;
    const innerH = height - padTop - padBottom;

    const xForStage = (stage: number): number => padLeft + ((stage - 1) / 4) * innerW;
    const yForScore = (score: number): number => padTop + (1 - score / 100) * innerH;

    const yTicks = [0, 25, 50, 75, 100];
    const chartLabel = isJa
      ? '全ワールドのステージ1〜5の総合難易度推移グラフ'
      : 'Combined difficulty progression chart across Stages 1 to 5 for all worlds';

    return html`
      <div class="chart-box">
        <svg
          class="chart-svg"
          viewBox="0 0 ${width} ${height}"
          role="img"
          aria-label=${chartLabel}
          data-testid="admin-progression-chart"
        >
          ${yTicks.map((tick) => {
            const y = yForScore(tick);
            return svg`
              <line
                x1=${padLeft}
                y1=${y}
                x2=${width - padRight}
                y2=${y}
                stroke="#EEDCE8"
                stroke-width="1"
                stroke-dasharray=${tick === 0 ? '' : '3 3'}
              />
              <text
                x=${padLeft - 8}
                y=${y + 4}
                text-anchor="end"
                font-size="10.5"
                font-weight="700"
                fill="#6B5066"
              >
                ${tick}
              </text>
            `;
          })}

          ${[1, 2, 3, 4, 5].map((st) => {
            const x = xForStage(st);
            return svg`
              <line
                x1=${x}
                y1=${padTop}
                x2=${x}
                y2=${height - padBottom}
                stroke="#F4E7F0"
                stroke-width="1"
              />
              <text
                x=${x}
                y=${height - 12}
                text-anchor="middle"
                font-size="11"
                font-weight="800"
                fill="#3D2638"
              >
                ${isJa ? `Stage ${st}` : `Stage ${st}`}
              </text>
            `;
          })}

          ${worlds.map((world) => {
            const color = world.song.motifColor || '#C41D72';
            const points = world.difficultyCurve
              .map(
                (pt) =>
                  `${xForStage(pt.stage).toFixed(1)},${yForScore(pt.combinedScore).toFixed(1)}`,
              )
              .join(' ');
            return svg`
              <polyline
                fill="none"
                stroke=${color}
                stroke-width="3"
                stroke-linecap="round"
                stroke-linejoin="round"
                points=${points}
              />
              ${world.difficultyCurve.map((pt) => {
                const cx = xForStage(pt.stage);
                const cy = yForScore(pt.combinedScore);
                return svg`
                  <circle
                    cx=${cx}
                    cy=${cy}
                    r="5"
                    fill="#FFFFFF"
                    stroke=${color}
                    stroke-width="2.5"
                  />
                  <text
                    x=${cx}
                    y=${cy - 9}
                    text-anchor="middle"
                    font-size="10"
                    font-weight="800"
                    fill=${color}
                  >
                    ${pt.combinedScore}
                  </text>
                `;
              })}
            `;
          })}
        </svg>

        <div class="chart-legend">
          ${worlds.map(
            (w) => html`
              <span class="legend-item">
                <span class="dot" style="background:${w.song.motifColor}"></span>
                <span>
                  W${w.worldNumber}: ${isJa ? w.song.title.ja : w.song.title.en}
                  (${w.summary.minDifficulty}→${w.summary.maxDifficulty})
                </span>
              </span>
            `,
          )}
        </div>
      </div>
    `;
  }

  private renderComparisonMatrix(worlds: readonly WorldAudit[], locale: Locale) {
    const isJa = locale === 'ja';
    return html`
      <div class="table-scroll">
        <table class="matrix-table" data-testid="admin-progression-matrix">
          <caption>
            ${
              isJa
                ? 'ワールド別・ステージ別の難易度・テンポ・音域・品質ステータス比較表'
                : 'Cross-world comparison matrix of stage difficulty, tempo, pitch range, and quality status'
            }
          </caption>
          <thead>
            <tr>
              <th scope="col">${isJa ? 'ワールド' : 'World'}</th>
              ${[1, 2, 3, 4, 5].map((st) => html`<th scope="col">Stage ${st}</th>`)}
            </tr>
          </thead>
          <tbody>
            ${worlds.map(
              (world) => html`
                <tr>
                  <th scope="row">
                    <div style="display:flex;align-items:center;gap:6px;">
                      <span class="dot" style="background:${world.song.motifColor}"></span>
                      <span>W${world.worldNumber}</span>
                    </div>
                    <div style="font-size:0.78rem;font-weight:700;margin-top:2px;">
                      ${isJa ? world.song.title.ja : world.song.title.en}
                    </div>
                    <div class="cell-meta">
                      ${world.song.meter.beats}/${world.song.meter.beatType} · ♩=${world.song.tempoBpm}
                    </div>
                  </th>
                  ${world.stages.map((st) => {
                    const range =
                      st.trumpet.metrics.minWrittenPitch && st.trumpet.metrics.maxWrittenPitch
                        ? `${st.trumpet.metrics.minWrittenPitch}–${st.trumpet.metrics.maxWrittenPitch}`
                        : '—';
                    const deltaStr = st.deltaFromPrevious
                      ? formatDelta(st.deltaFromPrevious.difficultyDelta)
                      : 'base';
                    return html`
                      <td>
                        <button
                          type="button"
                          class="matrix-cell-btn"
                          data-testid="matrix-cell-${world.song.id}-${st.stage}"
                          @click=${() => this.scrollToStageCard(world.song.id, st.stage)}
                        >
                          <span class="cell-score-row">
                            <span>${st.combinedDifficulty}</span>
                            <span class="status-pill" data-status=${st.status}>
                              ${statusLabel(st.status, locale)}
                            </span>
                          </span>
                          <span class="cell-meta">
                            ♩=${st.stageSpec.trumpetExercise.tempoBpm} · ${range}
                          </span>
                          <span class="cell-meta">
                            ${deltaStr} · ${tierLabel(st.difficultyTier, locale)}
                          </span>
                        </button>
                      </td>
                    `;
                  })}
                </tr>
              `,
            )}
          </tbody>
        </table>
      </div>
    `;
  }

  private renderCheckItem(check: AuditCheck, locale: Locale) {
    const isJa = locale === 'ja';
    return html`
      <li class="check-item" data-status=${check.status}>
        <span class="status-pill" data-status=${check.status}>
          ${statusLabel(check.status, locale)}
        </span>
        <span class="check-text">
          <span class="check-label">${isJa ? check.label.ja : check.label.en}</span>
          <span class="check-detail">${isJa ? check.detail.ja : check.detail.en}</span>
        </span>
      </li>
    `;
  }

  private renderExerciseCard(
    audit: ExerciseAudit,
    locale: Locale,
    showFingerings: boolean,
    showSyllables: boolean,
  ) {
    const isJa = locale === 'ja';
    const ex = audit.exercise;
    const m = audit.metrics;
    const d = audit.difficulty;
    const isPlaying = this.playingExerciseId === ex.id;
    const coachTip = resolveExerciseCoachTip(ex, showFingerings);

    const writtenRange =
      m.minWrittenPitch && m.maxWrittenPitch ? `${m.minWrittenPitch}–${m.maxWrittenPitch}` : '—';
    const concertRange =
      m.minConcertPitch && m.maxConcertPitch ? `${m.minConcertPitch}–${m.maxConcertPitch}` : '—';

    return html`
      <article class="exercise-card" data-testid="admin-exercise-${ex.id}">
        <div class="exercise-head">
          <div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span class="pillar-chip" data-pillar=${ex.pillar}>
                ${
                  ex.pillar === 'rhythm-reading'
                    ? isJa
                      ? '手拍子・読譜'
                      : 'Rhythm & Reading'
                    : isJa
                      ? 'B♭トランペット'
                      : 'B♭ Trumpet'
                }
              </span>
              <span class="status-pill" data-status=${audit.status}>
                ${statusLabel(audit.status, locale)}
              </span>
              <span class="delta-pill">
                ${isJa ? `難易度 ${d.overall}` : `Diff ${d.overall}`} · ${tierLabel(d.tier, locale)}
              </span>
            </div>
            <h4 class="exercise-name">${isJa ? ex.title.ja : ex.title.en}</h4>
            <div class="exercise-id">${ex.id} · ${ex.runner}</div>
          </div>

          <en-button
            class="listen-btn"
            variant=${isPlaying ? 'primary' : 'secondary'}
            data-testid="admin-listen-${ex.id}"
            @click=${() => this.handleToggleListen(ex)}
          >
            ${isPlaying ? (isJa ? '停止' : 'Stop') : isJa ? 'お手本再生' : 'Listen'}
          </en-button>
        </div>

        <div class="score-preview-frame">
          <onpu-score-stage
            compact
            .scoreHtml=${ex.scoreHtml}
            .locale=${locale}
            .notation=${ex.staffNotation}
            .title=${isJa ? ex.title.ja : ex.title.en}
            .timeline=${audit.timeline}
            .playheadBeat=${isPlaying ? this.playheadBeat : -1}
            .showPlayhead=${isPlaying}
            .showRhythmSyllables=${showSyllables}
            .showFingerings=${showFingerings && ex.staffNotation === 'treble'}
            .rhythmSyllablesJa=${ex.rhythmSyllablesJa ?? []}
            .rhythmCountsEn=${ex.rhythmCountsEn ?? []}
          ></onpu-score-stage>
        </div>

        <div class="metrics-grid">
          <div class="metric-box">
            <div class="metric-key">${isJa ? 'テンポ / 拍子' : 'Tempo / Meter'}</div>
            <div class="metric-val">♩=${ex.tempoBpm} · ${ex.meter.beats}/${ex.meter.beatType}</div>
          </div>
          <div class="metric-box">
            <div class="metric-key">${isJa ? '小節 / 長さ' : 'Bars / Length'}</div>
            <div class="metric-val">
              ${
                m.printedMeasures === m.expandedMeasures
                  ? `${m.printedMeasures} ${isJa ? '小節' : 'bars'}`
                  : `${m.printedMeasures}→${m.expandedMeasures} ${isJa ? '小節' : 'bars'}`
              }
              · ${m.estimatedDurationSec}s
            </div>
          </div>
          <div class="metric-box">
            <div class="metric-key">${isJa ? '打点 / 休符 / タイ' : 'Notes / Rests / Ties'}</div>
            <div class="metric-val">
              ${m.attackCount} / ${m.restCount} / ${m.tieCount} (${m.attacksPerSecond}/s)
            </div>
          </div>
          ${
            ex.staffNotation === 'treble'
              ? html`
                <div class="metric-box">
                  <div class="metric-key">${isJa ? '記譜音域 (実音)' : 'Written (Concert)'}</div>
                  <div class="metric-val">${writtenRange} (${concertRange})</div>
                </div>
                <div class="metric-box">
                  <div class="metric-key">${isJa ? '音域幅 / 最大跳躍' : 'Span / Max Leap'}</div>
                  <div class="metric-val">
                    ${m.pitchSpanSemitones} st / ${m.maxIntervalJumpSemitones} st
                  </div>
                </div>
                <div class="metric-box">
                  <div class="metric-key">${isJa ? '使用ピストン' : 'Valves Used'}</div>
                  <div class="metric-val">
                    ${m.valvesUsed.length > 0 ? m.valvesUsed.join(', ') : '—'}
                  </div>
                </div>
              `
              : nothing
          }
        </div>

        <div class="difficulty-bars" aria-label=${isJa ? '難易度内訳' : 'Difficulty breakdown'}>
          <div class="diff-bar-item">
            <div class="diff-bar-head">
              <span>${isJa ? 'テンポ' : 'Tempo'}</span>
              <span>${d.tempo}</span>
            </div>
            <div class="diff-track">
              <div class="diff-fill" style="width:${d.tempo}%"></div>
            </div>
          </div>
          <div class="diff-bar-item">
            <div class="diff-bar-head">
              <span>${isJa ? 'リズム' : 'Rhythm'}</span>
              <span>${d.rhythm}</span>
            </div>
            <div class="diff-track">
              <div class="diff-fill" style="width:${d.rhythm}%"></div>
            </div>
          </div>
          <div class="diff-bar-item">
            <div class="diff-bar-head">
              <span>${isJa ? '構成' : 'Form'}</span>
              <span>${d.roadmap}</span>
            </div>
            <div class="diff-track">
              <div class="diff-fill" style="width:${d.roadmap}%"></div>
            </div>
          </div>
          <div class="diff-bar-item">
            <div class="diff-bar-head">
              <span>${isJa ? '音高' : 'Pitch'}</span>
              <span>${ex.staffNotation === 'treble' ? d.pitch : '—'}</span>
            </div>
            <div class="diff-track">
              <div
                class="diff-fill"
                style="width:${ex.staffNotation === 'treble' ? d.pitch : 0}%"
              ></div>
            </div>
          </div>
        </div>

        <div class="chip-row">
          ${m.subdivisions.map((s) => html`<span class="mini-chip">${s}</span>`)}
          ${m.roadmapMarkers.map((r) => html`<span class="mini-chip">${r}</span>`)}
          ${m.dynamicsUsed.map((dyn) => html`<span class="mini-chip">dyn: ${dyn}</span>`)}
          ${m.articulationsUsed.map((art) => html`<span class="mini-chip">${art}</span>`)}
          ${
            m.hasDisappearingMetronome
              ? html`<span class="mini-chip">${isJa ? '消えるメトロノーム' : 'Disappearing Metronome'}</span>`
              : nothing
          }
          ${audit.skillAtoms.map(
            (atom) => html`<span class="mini-chip">S${atom.stageTier} ${atom.id}</span>`,
          )}
        </div>

        <div class="coach-tip-box">
          <div>
            <span class="lang-tag">JA</span>
            <span>${coachTip.ja}</span>
          </div>
          <div>
            <span class="lang-tag">EN</span>
            <span>${coachTip.en}</span>
          </div>
        </div>

        <ul class="checks-list">
          ${audit.checks.map((c) => this.renderCheckItem(c, locale))}
        </ul>

        <en-accordion class="markup-inspector">
          <en-accordion-item
            value="markup"
            label=${isJa ? '楽譜マークアップを表示 (<music-staff>)' : 'Inspect <music-staff> markup'}
          >
            <pre><code>${ex.scoreHtml.trim()}</code></pre>
          </en-accordion-item>
        </en-accordion>
      </article>
    `;
  }

  private renderStageCard(
    world: WorldAudit,
    stageAudit: StageAudit,
    locale: Locale,
    pillarFilter: PillarFilterValue,
    showFingerings: boolean,
    showSyllables: boolean,
  ) {
    const isJa = locale === 'ja';
    const storyBeat = resolveStageStoryBeat(stageAudit.stageSpec, showFingerings);
    const delta = stageAudit.deltaFromPrevious;
    const deltaWarn = delta !== null && (delta.difficultyDelta > 26 || delta.difficultyDelta < -6);

    return html`
      <section
        class="stage-card"
        id="stage-${world.song.id}-${stageAudit.stage}"
        data-testid="admin-stage-${world.song.id}-${stageAudit.stage}"
        data-status=${stageAudit.status}
      >
        <div class="stage-head">
          <div class="stage-title-row">
            <span class="stage-num-badge">W${world.worldNumber} · Stage ${stageAudit.stage}</span>
            <h3 class="stage-title">
              ${isJa ? stageAudit.stageSpec.name.ja : stageAudit.stageSpec.name.en}
            </h3>
            <span class="status-pill" data-status=${stageAudit.status}>
              ${statusLabel(stageAudit.status, locale)}
            </span>
          </div>

          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="delta-pill">
              ${isJa ? `総合難易度 ${stageAudit.combinedDifficulty}` : `Combined ${stageAudit.combinedDifficulty}`}
              · ${tierLabel(stageAudit.difficultyTier, locale)}
            </span>
            ${
              delta
                ? html`
                  <span class="delta-pill" data-warn=${deltaWarn ? 'true' : 'false'}>
                    Δ ${formatDelta(delta.difficultyDelta, ' pt')} · ${formatDelta(delta.tempoDelta, ' BPM')}
                  </span>
                `
                : html`<span class="delta-pill">${isJa ? '基準ステージ' : 'Baseline'}</span>`
            }
          </div>
        </div>

        <div class="story-beat-box">
          <div class="story-beat-pair">
            <div>
              <span class="lang-tag">JA</span>
              <span>${storyBeat.ja}</span>
            </div>
            <div>
              <span class="lang-tag">EN</span>
              <span>${storyBeat.en}</span>
            </div>
          </div>
        </div>

        <div class="exercise-grid" data-single=${pillarFilter !== 'both' ? 'true' : 'false'}>
          ${
            pillarFilter !== 'trumpet'
              ? this.renderExerciseCard(stageAudit.rhythm, locale, showFingerings, showSyllables)
              : nothing
          }
          ${
            pillarFilter !== 'rhythm'
              ? this.renderExerciseCard(stageAudit.trumpet, locale, showFingerings, showSyllables)
              : nothing
          }
        </div>

        <div class="stage-checks-strip">
          <ul class="checks-list">
            ${stageAudit.checks.map((c) => this.renderCheckItem(c, locale))}
          </ul>
        </div>
      </section>
    `;
  }

  override render() {
    const {
      report,
      worldFilter,
      pillarFilter,
      onlyAttention,
      previewFingerings,
      previewSyllables,
    } = this.watcher.value;
    const locale = this.locale;
    const isJa = locale === 'ja';

    if (!report) {
      return html`
        <div class="admin-shell">
          <div class="empty-state">
            ${isJa ? 'コンテンツパックを読み込み中...' : 'Loading content pack audit...'}
          </div>
        </div>
      `;
    }

    const visibleWorlds =
      worldFilter === 'etudes'
        ? []
        : worldFilter === 'all'
          ? report.worlds
          : report.worlds.filter((w) => w.song.id === worldFilter);

    const visibleEtudes =
      worldFilter === 'all' || worldFilter === 'etudes'
        ? onlyAttention
          ? report.etudes.filter((e) => e.status !== 'pass')
          : report.etudes
        : [];

    const allCombinedScores = report.worlds.flatMap((w) =>
      w.stages.map((s) => s.combinedDifficulty),
    );
    const minScore = allCombinedScores.length > 0 ? Math.min(...allCombinedScores) : 0;
    const maxScore = allCombinedScores.length > 0 ? Math.max(...allCombinedScores) : 0;

    return html`
      <header class="admin-header">
        <div class="admin-header-inner">
          <div class="brand-group">
            <span class="brand-badge">Admin QA</span>
            <h1 class="page-title">
              ${
                isJa
                  ? 'カリキュラム品質・難易度プログレッション管理'
                  : 'Curriculum Content, Quality & Difficulty Review'
              }
            </h1>
          </div>

          <div class="header-actions">
            <a class="back-link" href=${this.backHref} data-testid="admin-back-link">
              ← ${isJa ? 'アプリへもどる' : 'Back to App'}
            </a>
            <en-segmented-control
              class="locale-control"
              data-testid="admin-locale-toggle"
              label=""
              aria-label=${isJa ? '言語切替' : 'Language'}
              .value=${locale}
              @en-change=${this.handleLocaleChange}
            >
              <en-segmented-item value="ja">日本語</en-segmented-item>
              <en-segmented-item value="en">EN</en-segmented-item>
            </en-segmented-control>
          </div>
        </div>
      </header>

      <main class="admin-shell" data-testid="admin-review-main">
        <!-- Pack Overview KPIs -->
        <section class="kpi-grid" aria-label=${isJa ? 'パック全体の品質サマリー' : 'Pack Quality Overview'}>
          <div class="kpi-card" data-testid="admin-kpi-scope">
            <span class="kpi-label">${isJa ? '収録ボリューム' : 'Curriculum Scope'}</span>
            <span class="kpi-value">
              ${report.totalWorlds}W · ${report.totalStages}S
            </span>
            <span class="kpi-sub">
              ${
                isJa
                  ? `${report.totalExercises} エクササイズ（道場 ${report.etudes.length} 曲含む）`
                  : `${report.totalExercises} exercises (incl. ${report.etudes.length} Dojo etudes)`
              }
            </span>
          </div>

          <div class="kpi-card" data-testid="admin-kpi-validation">
            <span class="kpi-label">${isJa ? 'スキーマ検証' : 'Pack Validation'}</span>
            <span class="kpi-value">
              ${report.validation.valid ? (isJa ? '合格' : 'Valid') : isJa ? 'エラーあり' : 'Invalid'}
            </span>
            <span class="kpi-sub">
              ${report.packId} v${report.packVersion} · ${report.validation.issues.length}
              ${isJa ? '件の診断' : 'issue(s)'}
            </span>
          </div>

          <div class="kpi-card" data-testid="admin-kpi-quality">
            <span class="kpi-label">${isJa ? '品質スコア' : 'Quality Score'}</span>
            <span class="kpi-value">${report.overallQualityScore}%</span>
            <span class="kpi-sub">
              ${report.summary.passCount} ${isJa ? '良好' : 'pass'} · ${report.summary.warningCount}
              ${isJa ? '注意' : 'warn'} · ${report.summary.errorCount} ${isJa ? 'エラー' : 'err'}
            </span>
          </div>

          <div class="kpi-card" data-testid="admin-kpi-progression">
            <span class="kpi-label">${isJa ? '難易度レンジ' : 'Difficulty Range'}</span>
            <span class="kpi-value">${minScore} → ${maxScore}</span>
            <span class="kpi-sub">
              ${
                report.progressionHealth === 'smooth'
                  ? isJa
                    ? 'プログレッション良好'
                    : 'Smooth progression curve'
                  : report.progressionHealth === 'attention'
                    ? isJa
                      ? 'ステップ幅に確認推奨あり'
                      : 'Review step deltas'
                    : isJa
                      ? '修正が必要な問題あり'
                      : 'Flagged issues need fixes'
              }
            </span>
          </div>
        </section>

        <!-- Cross-World Difficulty Progression & Comparison Matrix -->
        <section class="panel" aria-labelledby="progression-heading">
          <div class="panel-head">
            <div>
              <h2 class="panel-title" id="progression-heading">
                ${
                  isJa
                    ? 'ワールド横断・難易度プログレッション比較'
                    : 'Cross-World Difficulty Progression & Stage Matrix'
                }
              </h2>
              <p class="panel-sub">
                ${
                  isJa
                    ? '各セルをクリックすると、そのステージの詳細レビューへジャンプします。'
                    : 'Click any stage cell to jump directly to its detailed notation & quality card.'
                }
              </p>
            </div>
          </div>

          <div class="progression-layout">
            ${this.renderProgressionChart(report.worlds, locale)}
            ${this.renderComparisonMatrix(report.worlds, locale)}
          </div>
        </section>

        <!-- Filter Bar -->
        <section class="filter-bar" aria-label=${isJa ? 'レビュー表示フィルタ' : 'Review Filters'}>
          <div class="filter-group">
            <span class="filter-label">${isJa ? 'ワールド' : 'Scope'}:</span>
            <div class="world-pills" role="group" aria-label=${isJa ? 'ワールド選択' : 'World filter'}>
              <button
                type="button"
                class="world-pill"
                data-testid="filter-world-all"
                aria-pressed=${worldFilter === 'all' ? 'true' : 'false'}
                @click=${() => this.worldFilter.set('all')}
              >
                ${isJa ? 'すべて' : 'All'}
              </button>
              ${report.worlds.map(
                (w) => html`
                  <button
                    type="button"
                    class="world-pill"
                    data-testid="filter-world-${w.song.id}"
                    aria-pressed=${worldFilter === w.song.id ? 'true' : 'false'}
                    @click=${() => this.worldFilter.set(w.song.id)}
                  >
                    <span class="dot" style="background:${w.song.motifColor}"></span>
                    <span>W${w.worldNumber}: ${isJa ? w.song.title.ja : w.song.title.en}</span>
                  </button>
                `,
              )}
              <button
                type="button"
                class="world-pill"
                data-testid="filter-world-etudes"
                aria-pressed=${worldFilter === 'etudes' ? 'true' : 'false'}
                @click=${() => this.worldFilter.set('etudes')}
              >
                ${isJa ? `手拍子道場 (${report.etudes.length})` : `Clap Dojo (${report.etudes.length})`}
              </button>
            </div>
          </div>

          <div class="filter-group">
            <en-segmented-control
              data-testid="filter-pillar"
              label=""
              aria-label=${isJa ? 'パート絞込' : 'Pillar filter'}
              .value=${pillarFilter}
              @en-change=${(e: Event) => {
                const v = readEventString(e);
                if (v === 'both' || v === 'rhythm' || v === 'trumpet') {
                  this.pillarFilter.set(v);
                }
              }}
            >
              <en-segmented-item value="both">${isJa ? '両方' : 'Both'}</en-segmented-item>
              <en-segmented-item value="rhythm">${isJa ? '手拍子' : 'Rhythm'}</en-segmented-item>
              <en-segmented-item value="trumpet">${isJa ? 'ラッパ' : 'Trumpet'}</en-segmented-item>
            </en-segmented-control>

            <en-switch
              data-testid="filter-attention-only"
              .checked=${onlyAttention}
              @en-change=${(e: Event) => {
                this.onlyAttention.set(readEventBoolean(e, onlyAttention));
              }}
            >
              ${isJa ? '注意・エラーのみ' : 'Attention only'}
            </en-switch>

            <en-switch
              data-testid="preview-fingerings-toggle"
              .checked=${previewFingerings}
              @en-change=${(e: Event) => {
                this.previewFingerings.set(readEventBoolean(e, previewFingerings));
              }}
            >
              ${isJa ? '運指表示' : 'Fingerings'}
            </en-switch>

            <en-switch
              data-testid="preview-syllables-toggle"
              .checked=${previewSyllables}
              @en-change=${(e: Event) => {
                this.previewSyllables.set(readEventBoolean(e, previewSyllables));
              }}
            >
              ${isJa ? 'リズム唱' : 'Counting'}
            </en-switch>
          </div>
        </section>

        <!-- Per-World Stage Reviews -->
        ${visibleWorlds.map((world) => {
          const stagesToRender = onlyAttention
            ? world.stages.filter((s) => s.status !== 'pass')
            : world.stages;

          return html`
            <section
              class="world-section"
              id="world-${world.song.id}"
              data-testid="admin-world-${world.song.id}"
              aria-labelledby="world-heading-${world.song.id}"
            >
              <div class="world-banner" style="--world-accent:${world.song.motifColor}">
                <div>
                  <div class="world-kicker">
                    World ${world.worldNumber} · ${world.song.id}
                  </div>
                  <h2 class="world-heading" id="world-heading-${world.song.id}">
                    ${isJa ? world.song.title.ja : world.song.title.en}
                  </h2>
                  <p class="world-subtitle">
                    ${isJa ? world.song.subtitle.ja : world.song.subtitle.en}
                  </p>
                  <div class="world-flags">
                    ${world.progressionFlags.map(
                      (flag) => html`
                        <span class="status-pill" data-status=${flag.status}>
                          ${isJa ? flag.label.ja : flag.label.en}: ${isJa ? flag.detail.ja : flag.detail.en}
                        </span>
                      `,
                    )}
                  </div>
                </div>

                <div class="world-meta-chips">
                  <span class="mini-chip">
                    ${world.song.meter.beats}/${world.song.meter.beatType} · ♩=${world.song.tempoBpm}
                  </span>
                  <span class="mini-chip">
                    ${isJa ? `記譜 ${world.song.writtenKey} / 実音 ${world.song.concertKey}` : `Written ${world.song.writtenKey} / Concert ${world.song.concertKey}`}
                  </span>
                  <span class="mini-chip">
                    ${isJa ? `難易度 ${world.summary.minDifficulty}→${world.summary.maxDifficulty}` : `Diff ${world.summary.minDifficulty}→${world.summary.maxDifficulty}`}
                  </span>
                </div>
              </div>

              ${
                stagesToRender.length === 0
                  ? html`
                    <div class="empty-state">
                      ${
                        isJa
                          ? 'このワールドに注意・エラーのあるステージはありません。'
                          : 'No stages with warnings or errors in this world.'
                      }
                    </div>
                  `
                  : html`
                    <div class="stage-stack">
                      ${stagesToRender.map((stageAudit) =>
                        this.renderStageCard(
                          world,
                          stageAudit,
                          locale,
                          pillarFilter,
                          previewFingerings,
                          previewSyllables,
                        ),
                      )}
                    </div>
                  `
              }
            </section>
          `;
        })}

        <!-- Standalone Rhythm Etudes Section -->
        ${
          visibleEtudes.length > 0
            ? html`
              <section
                class="world-section"
                id="world-etudes"
                data-testid="admin-etudes-section"
                aria-labelledby="etudes-heading"
              >
                <div class="world-banner" style="--world-accent:#6930C3">
                  <div>
                    <div class="world-kicker">Clap Dojo · Standalone Rhythm Etudes</div>
                    <h2 class="world-heading" id="etudes-heading">
                      ${isJa ? '手拍子道場エチュード全6曲' : 'Standalone Rhythm & Score-Reading Etudes'}
                    </h2>
                    <p class="world-subtitle">
                      ${
                        isJa
                          ? '楽器なしで読譜力・休符・タイ・強弱・リピート記号を鍛える専用コース'
                          : 'Horn-free literacy etudes covering steady pulse, rests, ties, dynamics, and repeats'
                      }
                    </p>
                  </div>
                </div>

                <div class="stage-stack">
                  <div class="exercise-grid">
                    ${visibleEtudes.map((etude) =>
                      this.renderExerciseCard(etude, locale, previewFingerings, previewSyllables),
                    )}
                  </div>
                </div>
              </section>
            `
            : nothing
        }
      </main>
    `;
  }
}

export function defineOnpuAdminReview(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-admin-review')) {
    customElements.define('onpu-admin-review', OnpuAdminReview);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'onpu-admin-review': OnpuAdminReview;
  }
}
