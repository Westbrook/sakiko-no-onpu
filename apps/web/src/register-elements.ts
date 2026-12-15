/**
 * Explicit custom element registration for @sakiko/web.
 * On the server, always import '@en-reve/ssr/install.js' BEFORE importing this module.
 */
import '@en-reve/elements/define/alert.js';
import '@en-reve/elements/define/badge.js';
import '@en-reve/elements/define/button.js';
import '@en-reve/elements/define/button-group.js';
import '@en-reve/elements/define/card.js';
import '@en-reve/elements/define/dialog.js';
import '@en-reve/elements/define/popover.js';
import '@en-reve/elements/define/progress-bar.js';
import '@en-reve/elements/define/progress-step.js';
import '@en-reve/elements/define/progress-steps.js';
import '@en-reve/elements/define/segmented-control.js';
import '@en-reve/elements/define/segmented-item.js';
import '@en-reve/elements/define/sheet.js';
import '@en-reve/elements/define/slider.js';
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

import { registerOnpuElements } from '@sakiko/ui';
import { defineOnpuAdminPage } from './admin-page.ts';
import { defineOnpuAppShell } from './app-shell.ts';

registerOnpuElements();
defineOnpuAppShell();
defineOnpuAdminPage();
