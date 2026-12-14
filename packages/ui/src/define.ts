/**
 * Explicit registration entrypoint (`@sakiko/ui/define`).
 *
 * Registers all required `@en-reve/elements` controls and all custom `<onpu-*>` elements.
 * On the server, always import `@en-reve/ssr/install.js` BEFORE importing this module.
 */
import './en-reve-register.ts';
import { registerOnpuElements } from './index.ts';

registerOnpuElements();

export { EN_REVE_REGISTERED_ELEMENTS } from './en-reve-register.ts';
export { ONPU_ELEMENT_TAGS, registerOnpuElements } from './index.ts';
