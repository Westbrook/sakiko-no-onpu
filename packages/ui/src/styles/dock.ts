import { css } from 'lit';

/**
 * Shared translucent Play dock orb-anchor recipe used by Quest Map and styleguide.
 */
export const onpuDockStyles = css`
  .onpu-dock-orb {
    position: relative;
    justify-self: center;
    align-self: stretch;
    width: var(--onpu-orb-size, 96px);
    line-height: 1;
  }

  .onpu-dock-orb onpu-jewel-button {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
  }

  .onpu-dock-orb-label {
    font-size: 0.88rem;
    font-weight: 900;
    letter-spacing: 0.01em;
  }

  @media (max-width: 680px) {
    .onpu-dock-orb-label {
      font-size: 0.8rem;
    }
  }
`;
