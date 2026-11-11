/**
 * The Explain mark: a rounded tile holding two uneven lines and one solid
 * bar - dense text resolving into something clear.
 *
 * Kept as geometry, matching `src/app/icon.svg`, so the favicon and the
 * masthead are the same drawing rather than two things that look similar.
 * The colours are fixed rather than `currentColor`: the tile is the accent
 * and the lines are paper, and that reads the same on the canvas, on a card,
 * and in dark mode.
 */
export default function Logo({className}: {className?: string}) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="explain-mark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c25535" />
          <stop offset="1" stopColor="#a23a23" />
        </linearGradient>
      </defs>

      <rect
        x="2"
        y="2"
        width="28"
        height="28"
        rx="8"
        fill="url(#explain-mark)"
      />

      <g fill="#fbfaf8">
        <rect x="8" y="9.5" width="16" height="2.6" rx="1.3" />
        <rect x="8" y="14.4" width="10.5" height="2.6" rx="1.3" />
        <rect x="8" y="20" width="16" height="4.4" rx="2.2" />
      </g>
    </svg>
  );
}
