import { css } from 'lit';

/**
 * Shared CSS recipes for the five formalized Sakiko's Notes control tiers:
 * 1. Jewel (primary action — orb or bar, 1 per screen)
 * 2. Secondary (tonal pill with icon + label, up to 3 per row)
 * 3. Icon (44×44 circular button with aria-label)
 * 4. Row (full-row clickable target, fill feedback only, inset focus ring)
 * 5. Choice (segmented <= 3 options, switch inside a row)
 */
export const onpuControlStyles = css`
  .onpu-btn-reset {
    appearance: none;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
    user-select: none;
  }

  .onpu-sec-btn {
    appearance: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 16px;
    border: 0;
    border-radius: var(--onpu-radius-pill, 9999px);
    background: var(--onpu-raised, #31203f);
    color: var(--onpu-ink, #fff4fa);
    font-family: var(--onpu-font-sans, system-ui, sans-serif);
    font-size: 0.9375rem;
    font-weight: 700;
    cursor: pointer;
    white-space: nowrap;
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
    user-select: none;
    transition:
      transform var(--onpu-duration-press, 100ms) var(--onpu-ease-out, ease-out),
      filter var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out);
  }

  .onpu-icon-btn {
    appearance: none;
    display: inline-grid;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: color-mix(in oklab, var(--onpu-ink, #fff4fa) 7%, transparent);
    color: var(--onpu-ink-muted, #c9b3cf);
    font: inherit;
    cursor: pointer;
    flex-shrink: 0;
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
    user-select: none;
    transition:
      transform var(--onpu-duration-press, 100ms) var(--onpu-ease-out, ease-out),
      background-color var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out);
  }

  @media (hover: hover) and (pointer: fine) {
    .onpu-sec-btn:hover:not(:disabled):not([aria-disabled='true']) {
      filter: brightness(1.08);
    }

    .onpu-icon-btn:hover:not(:disabled):not([aria-disabled='true']) {
      background: var(--onpu-raised, #31203f);
      color: var(--onpu-ink, #fff4fa);
    }
  }

  .onpu-sec-btn:active:not(:disabled):not([aria-disabled='true']),
  .onpu-icon-btn:active:not(:disabled):not([aria-disabled='true']) {
    transform: scale(0.96);
    filter: brightness(0.95);
  }

  .onpu-sec-btn:focus-visible,
  .onpu-icon-btn:focus-visible {
    outline: 2px solid var(--onpu-focus, #fff4fa);
    outline-offset: 2px;
    box-shadow: 0 0 0 2px var(--onpu-focus-gap, #1c1228);
  }

  .onpu-sec-btn:disabled,
  .onpu-sec-btn[aria-disabled='true'],
  .onpu-icon-btn:disabled,
  .onpu-icon-btn[aria-disabled='true'] {
    opacity: 0.45;
    cursor: not-allowed;
    filter: saturate(0.3);
  }

  @keyframes onpu-spin {
    to {
      transform: rotate(360deg);
    }
  }

  .onpu-spinner {
    display: inline-block;
    width: 15px;
    height: 15px;
    border-radius: 50%;
    border: 2px solid color-mix(in oklab, currentColor 35%, transparent);
    border-top-color: currentColor;
    animation: onpu-spin 700ms linear infinite;
    flex-shrink: 0;
  }

  @media (prefers-reduced-motion: reduce) {
    .onpu-sec-btn,
    .onpu-icon-btn {
      transition: none;
    }

    .onpu-spinner {
      animation-duration: 1.6s;
    }
  }
`;
