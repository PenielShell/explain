/**
 * The Explain mark: a sheet with its corner turned, an ink E, a stamp rule.
 *
 * Kept as geometry, matching `src/app/icon.svg`, so the favicon and the
 * masthead are the same drawing rather than two things that look similar.
 * `currentColor` is deliberately not used: the mark is paper and ink, and it
 * should read as such on the dark desk as well as on a sheet.
 */
export default function Logo({className}: {className?: string}) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M5.5 3.5h14L26.5 10.5v18h-21z"
        fill="#f6efdd"
        stroke="#b9a98a"
        strokeWidth="1"
      />
      <path d="M19.5 3.5 26.5 10.5h-7z" fill="#d9cbab" />
      <g fill="#2a1f16">
        <rect x="10" y="12" width="2.5" height="12" />
        <rect x="10" y="12" width="8" height="2.5" />
        <rect x="10" y="16.75" width="6.5" height="2.25" />
        <rect x="10" y="21.5" width="8" height="2.5" />
      </g>
      <rect x="10" y="26" width="8" height="1.5" fill="#8f2f22" />
    </svg>
  );
}
