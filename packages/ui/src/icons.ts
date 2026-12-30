import { html, type TemplateResult } from 'lit';

export type OnpuIconName =
  | 'map'
  | 'practice'
  | 'album'
  | 'lock'
  | 'crown'
  | 'replay'
  | 'review'
  | 'save'
  | 'listen'
  | 'guide'
  | 'gear'
  | 'back'
  | 'close'
  | 'chevron-right';

export type OnpuAppIconName = 'map' | 'practice' | 'album' | 'lock' | 'crown' | 'star' | 'gear';

/**
 * Shared currentColor SVG icon set (aria-hidden; pair with visible text or aria-label).
 * Replaces uneven OS emoji and musical Unicode symbols across mobile and desktop.
 */
export function renderOnpuIcon(name: OnpuIconName, size = 20): TemplateResult {
  switch (name) {
    case 'map':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/></svg>`;
    case 'practice':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><ellipse cx="9" cy="17" rx="3.6" ry="2.6" transform="rotate(-20 9 17)" fill="currentColor"/><path d="M12.2 16V4l6 2"/></svg>`;
    case 'album':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12l3 6-9 12L3 9l3-6Z"/><path d="M3 9h18M9 3l3 18 3-18"/></svg>`;
    case 'lock':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`;
    case 'crown':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5L3 8Z"/></svg>`;
    case 'replay':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 3.5v5h5"/></svg>`;
    case 'review':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h10M4 18h7"/><circle cx="18" cy="16" r="3"/><path d="m20.2 18.2 1.8 1.8"/></svg>`;
    case 'save':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4V3Z"/></svg>`;
    case 'listen':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/></svg>`;
    case 'guide':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/></svg>`;
    case 'gear':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z"/><circle cx="12" cy="12" r="3"/></svg>`;
    case 'back':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>`;
    case 'close':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>`;
    case 'chevron-right':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>`;
  }
}

/**
 * Dimensional, app-specific multi-tone SVG icons (no `<defs>` IDs, so safe across
 * repeated Shadow DOM instances on every platform). Used for primary navigation,
 * stage markers, and Settings chrome.
 */
export function renderOnpuAppIcon(name: OnpuAppIconName, size = 24): TemplateResult {
  switch (name) {
    case 'map':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M3.5 6.2 9 4l6 2.4L20.5 4.2v13.6L15 20l-6-2.4-5.5 2.2V6.2Z" fill="#ff9cc8"/>
        <path d="M9 4l6 2.4V20l-6-2.4V4Z" fill="#f54ea2"/>
        <path d="M15 6.4 20.5 4.2v13.6L15 20V6.4Z" fill="#c41d72"/>
        <path d="M3.5 6.2 9 4v13.6l-5.5 2.2V6.2Z" fill="#ffb8da"/>
        <path d="M6.2 12.2c1.8-.9 3.6.7 5.8-.3s3.8-2.4 5.8-1.2" stroke="#fff7c2" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="1.8 2.2"/>
        <circle cx="17.8" cy="10.8" r="2.1" fill="#f6c443" stroke="#fff4fa" stroke-width="0.9"/>
      </svg>`;
    case 'practice':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12.5 5v10.8" stroke="#9e7bff" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M12.5 5l6.8 2.1v3.2L12.5 8.2V5Z" fill="#ff5aa5"/>
        <path d="M12.5 5l6.8 2.1v1.4L12.5 6.4V5Z" fill="#ffd1e8" opacity="0.65"/>
        <ellipse cx="9.2" cy="16.8" rx="4.4" ry="3.2" transform="rotate(-18 9.2 16.8)" fill="#8e56f2"/>
        <ellipse cx="8.6" cy="15.8" rx="2.1" ry="1.2" transform="rotate(-18 8.6 15.8)" fill="#cbb3ff" opacity="0.7"/>
        <circle cx="18.2" cy="14.5" r="1.4" fill="#f6c443"/>
        <path d="M18.2 12v5" stroke="#f6c443" stroke-width="0" />
      </svg>`;
    case 'album':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M6.4 3.5h11.2l3.4 6L12 20.5 3 9.5l3.4-6Z" fill="#2ccdf2"/>
        <path d="M6.4 3.5h5.6l-3.2 6H3l3.4-6Z" fill="#a8f7ff"/>
        <path d="M12 3.5h5.6l3.4 6h-5.8l-3.2-6Z" fill="#5fe2fa"/>
        <path d="M8.8 9.5h6.4L12 20.5 8.8 9.5Z" fill="#16a2d4"/>
        <path d="M3 9.5h5.8L12 20.5 3 9.5Z" fill="#6ae8ff" opacity="0.75"/>
        <path d="M15.2 9.5H21L12 20.5l3.2-11Z" fill="#0d7fb5"/>
        <path d="M12 3.5l3.2 6H8.8L12 3.5Z" fill="#e6fcff"/>
        <path d="M12 20.5 3 9.5l3.4-6h11.2l3.4 6-9 11Z" stroke="#fff4fa" stroke-width="0.9" stroke-linejoin="round" opacity="0.65"/>
      </svg>`;
    case 'lock':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M8 10.8V7.6a4 4 0 0 1 8 0v3.2" stroke="#d9dce8" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M8 10.8V7.6a4 4 0 0 1 4-4" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity="0.8"/>
        <rect x="4.8" y="10.4" width="14.4" height="10.4" rx="3" fill="#f2b729"/>
        <rect x="4.8" y="10.4" width="14.4" height="4.8" rx="2.4" fill="#ffe175"/>
        <rect x="4.8" y="16.8" width="14.4" height="4" rx="2" fill="#c78206" opacity="0.55"/>
        <circle cx="12" cy="14.8" r="1.5" fill="#4f2f00"/>
        <path d="M11.3 15.6h1.4l.4 2.4h-2.2l.4-2.4Z" fill="#4f2f00"/>
      </svg>`;
    case 'crown':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M3.2 8.2 7.6 12 12 4.8 16.4 12l4.4-3.8-1.9 10.6H5.1L3.2 8.2Z" fill="#f2b729"/>
        <path d="M5.1 18.8 3.2 8.2 7.6 12 12 4.8v14H5.1Z" fill="#ffdf70" opacity="0.85"/>
        <rect x="5" y="17.2" width="14" height="2.4" rx="1.2" fill="#c78206"/>
        <circle cx="12" cy="4.6" r="1.5" fill="#fff6b8"/>
        <circle cx="3.2" cy="8.1" r="1.3" fill="#ff82c4"/>
        <circle cx="20.8" cy="8.1" r="1.3" fill="#5fe2fa"/>
        <circle cx="12" cy="14.2" r="1.6" fill="#ff4ea2"/>
      </svg>`;
    case 'star':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 2.8 14.8 8.7l6.4.9-4.7 4.5 1.1 6.4L12 17.4 6.4 20.5l1.1-6.4-4.7-4.5 6.4-.9L12 2.8Z" fill="#f6c443"/>
        <path d="M12 2.8 9.2 8.7l-6.4.9 4.7 4.5L12 12V2.8Z" fill="#fff09c" opacity="0.85"/>
        <path d="M12 12l5.6 8.5-5.6-3.1V12Z" fill="#c78206" opacity="0.45"/>
      </svg>`;
    case 'gear':
      return html`<svg width=${size} height=${size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M10.73 4.71L10.62 2.30L13.38 2.30L13.27 4.71L13.95 4.86L15.67 5.57L16.26 5.95L17.88 4.16L19.84 6.12L18.05 7.74L18.43 8.33L19.14 10.05L19.29 10.73L21.70 10.62L21.70 13.38L19.29 13.27L19.14 13.95L18.43 15.67L18.05 16.26L19.84 17.88L17.88 19.84L16.26 18.05L15.67 18.43L13.95 19.14L13.27 19.29L13.38 21.70L10.62 21.70L10.73 19.29L10.05 19.14L8.33 18.43L7.74 18.05L6.12 19.84L4.16 17.88L5.95 16.26L5.57 15.67L4.86 13.95L4.71 13.27L2.30 13.38L2.30 10.62L4.71 10.73L4.86 10.05L5.57 8.33L5.95 7.74L4.16 6.12L6.12 4.16L7.74 5.95L8.33 5.57L10.05 4.86Z"
          fill="#d8c8e8"
          stroke="#d8c8e8"
          stroke-width="1"
          stroke-linejoin="round"
        />
        <circle cx="12" cy="12" r="6.8" fill="#efe6f7" opacity="0.65"/>
        <circle cx="12" cy="12" r="5" fill="#8e56f2"/>
        <circle cx="12" cy="12" r="2.7" fill="#261833"/>
        <circle cx="12" cy="12" r="1.2" fill="#f6c443"/>
      </svg>`;
  }
}
