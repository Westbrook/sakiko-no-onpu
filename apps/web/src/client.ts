/**
 * Browser hydration entry point for sakiko-no-onpu.
 * `@lit-labs/ssr-client/lit-element-hydrate-support.js` MUST be imported before Lit or any elements.
 */
import '@lit-labs/ssr-client/lit-element-hydrate-support.js';
import '@fontsource/zen-maru-gothic/latin-500.css';
import '@fontsource/zen-maru-gothic/latin-700.css';
import '@fontsource/zen-maru-gothic/latin-900.css';
import '@fontsource/zen-maru-gothic/japanese-500.css';
import '@fontsource/zen-maru-gothic/japanese-700.css';
import '@fontsource/zen-maru-gothic/japanese-900.css';
import './register-elements.ts';

export interface SwUpdateAvailableDetail {
  readonly applyUpdate: () => void;
}

function dispatchSwUpdateAvailable(worker: ServiceWorker): void {
  let applied = false;
  const applyUpdate = (): void => {
    if (applied) return;
    applied = true;
    worker.postMessage({ type: 'SKIP_WAITING' });
  };
  window.dispatchEvent(
    new CustomEvent<SwUpdateAvailableDetail>('onpu-sw-update-available', {
      detail: { applyUpdate },
    }),
  );
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const baseUrl =
    (import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;

  let hadController = Boolean(navigator.serviceWorker.controller);
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) {
      hadController = true;
      return;
    }
    if (refreshing) return;
    refreshing = true;
    window.location.reload();
  });

  const monitorRegistration = (registration: ServiceWorkerRegistration): void => {
    if (registration.waiting && navigator.serviceWorker.controller) {
      dispatchSwUpdateAvailable(registration.waiting);
    }

    registration.addEventListener('updatefound', () => {
      const installing = registration.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && navigator.serviceWorker.controller) {
          dispatchSwUpdateAvailable(installing);
        }
      });
    });
  };

  const registerServiceWorker = (): void => {
    navigator.serviceWorker
      .register(`${normalizedBase}sw.js`, { scope: normalizedBase })
      .then((registration) => {
        monitorRegistration(registration);
        // Check for a newer service worker whenever the user returns to the tab.
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            registration.update().catch(() => {});
          }
        });
      })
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
