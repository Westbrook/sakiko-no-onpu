/**
 * Explicit side-effect registrations for all @en-reve/elements used in sakiko-no-onpu.
 *
 * SSR Rule: On the server, always import '@en-reve/ssr/install.js' BEFORE importing
 * this module so customElements and DOM shims are installed first.
 */
import '@en-reve/elements/define/alert.js';
import '@en-reve/elements/define/badge.js';
import '@en-reve/elements/define/button.js';
import '@en-reve/elements/define/button-group.js';
import '@en-reve/elements/define/card.js';
import '@en-reve/elements/define/dialog.js';
import '@en-reve/elements/define/icon.js';
import '@en-reve/elements/define/popover.js';
import '@en-reve/elements/define/progress-bar.js';
import '@en-reve/elements/define/progress-step.js';
import '@en-reve/elements/define/progress-steps.js';
import '@en-reve/elements/define/segmented-control.js';
import '@en-reve/elements/define/segmented-item.js';
import '@en-reve/elements/define/sheet.js';
import '@en-reve/elements/define/slider.js';
import '@en-reve/elements/define/spinner.js';
import '@en-reve/elements/define/switch.js';
import '@en-reve/elements/define/tab-panel.js';
import '@en-reve/elements/define/tab.js';
import '@en-reve/elements/define/tabs.js';
import '@en-reve/elements/define/tag.js';
import '@en-reve/elements/define/toast-region.js';
import '@en-reve/elements/define/toast.js';
import '@en-reve/elements/define/toggle-button.js';
import '@en-reve/elements/define/toggle-group.js';
import '@en-reve/elements/define/tooltip.js';

export const EN_REVE_REGISTERED_ELEMENTS = [
  'en-alert',
  'en-badge',
  'en-button',
  'en-button-group',
  'en-card',
  'en-dialog',
  'en-icon',
  'en-popover',
  'en-progress-bar',
  'en-progress-step',
  'en-progress-steps',
  'en-segmented-control',
  'en-segmented-item',
  'en-sheet',
  'en-slider',
  'en-spinner',
  'en-switch',
  'en-tab',
  'en-tab-panel',
  'en-tabs',
  'en-tag',
  'en-toast',
  'en-toast-region',
  'en-toggle-button',
  'en-toggle-group',
  'en-tooltip',
] as const;
