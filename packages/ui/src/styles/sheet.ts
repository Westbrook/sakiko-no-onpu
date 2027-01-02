import { css } from 'lit';

/**
 * Shared modal/sheet presentation styles:
 * - Narrow viewports (<640px, or coarse landscape <500px height): bottom sheet
 *   with safe-area padding and iOS sheet slide curve.
 * - Wide viewports (>=640px): centered modal dialog (480px default, 520px for Settings)
 *   with subtle opacity + scale entrance.
 * Uses CSS transitions + @starting-style so dismissing mid-open reverses smoothly.
 */
export const onpuSheetStyles = css`
  .onpu-sheet-scrim {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding: 0;
    background: rgba(10, 4, 20, 0.55);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
    transition: opacity var(--onpu-duration-sheet-close, 300ms) var(--onpu-ease-sheet, cubic-bezier(0.32, 0.72, 0, 1));
  }

  .onpu-sheet-panel {
    width: 100%;
    max-width: 100%;
    max-height: calc(100svh - env(safe-area-inset-top, 0px) - 12px);
    overflow-y: auto;
    overscroll-behavior: contain;
    background: var(--onpu-sheet, #261833);
    color: var(--onpu-ink, #fff4fa);
    border-radius: var(--onpu-radius-lg, 26px) var(--onpu-radius-lg, 26px) 0 0;
    box-shadow:
      0 -1px 0 var(--onpu-line, rgba(255, 220, 240, 0.12)),
      0 -20px 60px rgba(0, 0, 0, 0.45);
    padding: var(--onpu-space-5, 1.5rem) var(--onpu-space-5, 1.5rem)
      max(var(--onpu-space-4, 1rem), env(safe-area-inset-bottom, 0px));
    transition:
      transform var(--onpu-duration-sheet-open, 500ms) var(--onpu-ease-sheet, cubic-bezier(0.32, 0.72, 0, 1)),
      opacity var(--onpu-duration-dialog-open, 200ms) var(--onpu-ease-out, ease-out);
  }

  @starting-style {
    .onpu-sheet-scrim {
      opacity: 0;
    }

    .onpu-sheet-panel {
      transform: translateY(100%);
    }
  }

  @media (min-width: 640px) {
    .onpu-sheet-scrim {
      align-items: center;
      padding: var(--onpu-space-5, 1.5rem);
    }

    .onpu-sheet-panel {
      max-width: 480px;
      max-height: calc(100svh - 48px);
      border-radius: var(--onpu-radius-lg, 26px);
      box-shadow:
        0 0 0 1px var(--onpu-line, rgba(255, 220, 240, 0.12)),
        0 30px 80px rgba(0, 0, 0, 0.55);
      padding: var(--onpu-space-5, 1.5rem);
      transform-origin: center;
      transition:
        transform var(--onpu-duration-dialog-open, 200ms) var(--onpu-ease-out, ease-out),
        opacity var(--onpu-duration-dialog-open, 200ms) var(--onpu-ease-out, ease-out);
    }

    @starting-style {
      .onpu-sheet-panel {
        opacity: 0;
        transform: scale(0.96);
      }
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .onpu-sheet-scrim,
    .onpu-sheet-panel {
      transition: opacity var(--onpu-duration-dialog-open, 150ms) ease-out;
    }

    @starting-style {
      .onpu-sheet-panel {
        opacity: 0;
        transform: none;
      }
    }
  }
`;
