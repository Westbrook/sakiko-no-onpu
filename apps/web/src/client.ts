/**
 * Browser hydration entry point for sakiko-no-onpu.
 * `@lit-labs/ssr-client/lit-element-hydrate-support.js` MUST be imported before Lit or any elements.
 */
import '@lit-labs/ssr-client/lit-element-hydrate-support.js';
import './register-elements.ts';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const baseUrl =
    (import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const registerServiceWorker = (): void => {
    navigator.serviceWorker
      .register(`${normalizedBase}sw.js`, { scope: normalizedBase })
      .catch(() => {
        // Ignore registration failures in private browsing or restricted contexts.
      });
  };

  if (document.readyState === 'complete') {
    registerServiceWorker();
  } else {
    window.addEventListener('load', registerServiceWorker, { once: true });
  }
}
