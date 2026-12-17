import type { CSSProperties } from "react";

// The same three pebbles can sit on a tile or stand alone above an empty state.
const pebbles = (
  <>
    <path
      d="M7 79C5 65 29 56 54 57c23 1 43 7 42 21S72 94 49 93 9 91 7 79Z"
      fill="currentColor"
      fillOpacity="0.22"
    />
    <path
      d="M24 49c-2-10 10-17 26-21 17-4 30-2 33 8s-8 17-26 20-31 3-33-7Z"
      fill="currentColor"
      fillOpacity="0.55"
    />
    <circle cx="48" cy="14" r="13" fill="var(--ochre)" />
  </>
);

export function BalanceShape() {
  return (
    <svg viewBox="0 0 104 96" aria-hidden="true" className="w-24 text-primary">
      {pebbles}
    </svg>
  );
}

// Tile and cover art sits in the bottom right corner. Leave room for it with pr-32.
const variants = [
  // Sunrise over two hills
  <>
    <circle cx="87" cy="61" r="27" fill="var(--ochre)" />
    <path d="M12 120Q42 60 140 70V120Z" fill="currentColor" fillOpacity="0.16" />
    <path d="M42 120C82 107 91 68 140 49V120Z" fill="currentColor" fillOpacity="0.24" />
  </>,
  <g key="balance" transform="translate(24 14)">
    {pebbles}
  </g>,
  // Arcs reaching out
  <>
    <path
      d="M30 120a90 90 0 0 1 180 0"
      stroke="currentColor"
      strokeOpacity="0.12"
      strokeWidth="16"
    />
    <path
      d="M56 120a64 64 0 0 1 128 0"
      stroke="currentColor"
      strokeOpacity="0.2"
      strokeWidth="16"
    />
    <path d="M82 120a38 38 0 0 1 76 0" stroke="var(--ochre)" strokeWidth="16" />
    <circle cx="36" cy="40" r="5" fill="currentColor" fillOpacity="0.8" />
  </>,
  // Ripples
  <>
    <circle cx="110" cy="60" r="54" stroke="currentColor" strokeOpacity="0.12" strokeWidth="10" />
    <circle cx="110" cy="60" r="34" stroke="currentColor" strokeOpacity="0.2" strokeWidth="10" />
    <circle cx="110" cy="60" r="14" fill="var(--ochre)" />
  </>,
];

export function Shapes({
  variant,
  style,
}: {
  // Any number, wraps around: pass a list index to vary the shapes along a list.
  variant: number;
  style?: CSSProperties;
}) {
  return (
    <svg
      viewBox="0 0 140 120"
      fill="none"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
      className="absolute right-0 bottom-0 aspect-[7/6] h-28"
      style={style}
    >
      {variants[variant % variants.length]}
    </svg>
  );
}
