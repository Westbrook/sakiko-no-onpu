/**
 * Browser hydration entry point for sakiko-no-onpu.
 * `@lit-labs/ssr-client/lit-element-hydrate-support.js` MUST be imported before Lit or any elements.
 */
import '@lit-labs/ssr-client/lit-element-hydrate-support.js';
import './register-elements.ts';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const registerServiceWorker = (): void => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Ignore registration failures in private browsing or restricted contexts.
    });
  };

  if (document.readyState === 'complete') {
    registerServiceWorker();
  } else {
    window.addEventListener('load', registerServiceWorker, { once: true });
  }
}
