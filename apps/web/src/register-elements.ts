/**
 * Explicit custom element registration for @sakiko/web.
 * On the server, always import '@en-reve/ssr/install.js' BEFORE importing this module.
 */
import '@en-reve/elements/define/accordion.js';
import '@en-reve/elements/define/accordion-item.js';
import '@en-reve/elements/define/badge.js';
import '@en-reve/elements/define/button.js';
import '@en-reve/elements/define/card.js';
import '@en-reve/elements/define/dialog.js';
import '@en-reve/elements/define/icon.js';
import '@en-reve/elements/define/progress-bar.js';
import '@en-reve/elements/define/segmented-control.js';
import '@en-reve/elements/define/segmented-item.js';
import '@en-reve/elements/define/sheet.js';
import '@en-reve/elements/define/slider.js';
import '@en-reve/elements/define/spinner.js';
import '@en-reve/elements/define/switch.js';
import '@en-reve/elements/define/tab-panel.js';
import '@en-reve/elements/define/tab.js';
import '@en-reve/elements/define/tabs.js';
import '@en-reve/elements/define/toast-region.js';
import '@en-reve/elements/define/toast.js';
import '@en-reve/elements/define/toggle-group.js';

import { registerOnpuElements } from '@sakiko/ui';
import { defineOnpuAdminPage } from './admin-page.ts';
import { defineOnpuAppShell } from './app-shell.ts';

registerOnpuElements();
defineOnpuAppShell();
defineOnpuAdminPage();
