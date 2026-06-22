// ============================================================================
//  LegalArt — hand-drawn-style SVG legal illustrations.
//  We use crisp inline SVG (not stock photos) so the imagery is always sharp,
//  never breaks, and matches the cream/maroon palette exactly — giving a
//  premium, intentional, editorial feel rather than a robotic stock look.
// ============================================================================
"use client";

// Elegant scales of justice with a maroon→rose gradient.
export function ScalesOfJustice({
  className = "",
  size = 64,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      className={className}
      aria-hidden
    >
      <defs>
        <linearGradient id="lexaScales" x1="0" y1="0" x2="100" y2="100">
          <stop offset="0%" stopColor="#7a3142" />
          <stop offset="100%" stopColor="#c05a6e" />
        </linearGradient>
      </defs>
      <g
        stroke="url(#lexaScales)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        {/* central column */}
        <path d="M50 16 L50 76" />
        {/* base */}
        <path d="M36 80 L64 80" />
        <path d="M50 76 L50 80" />
        {/* beam */}
        <path d="M24 30 L76 30" />
        <circle cx="50" cy="22" r="5" fill="url(#lexaScales)" stroke="none" />
        {/* left pan */}
        <path d="M24 30 L16 50 L32 50 Z" fill="rgba(122,49,66,0.08)" />
        <path d="M24 30 L24 30 M16 50 A8 4 0 0 0 32 50" />
        {/* right pan */}
        <path d="M76 30 L68 50 L84 50 Z" fill="rgba(192,90,110,0.08)" />
        <path d="M68 50 A8 4 0 0 0 84 50" />
        {/* hangers */}
        <path d="M24 30 L24 34 M76 30 L76 34" />
      </g>
    </svg>
  );
}

// Soft decorative blobs to layer behind hero areas.
export function SoftBlob({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 200"
      className={className}
      aria-hidden
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="lexaBlob" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#d98a98" />
          <stop offset="100%" stopColor="#7a3142" />
        </linearGradient>
      </defs>
      <path
        fill="url(#lexaBlob)"
        d="M44.7,-58.1C57.4,-49.6,66.5,-35.4,70.4,-19.8C74.3,-4.1,73,13,66.1,27.3C59.2,41.6,46.7,53.2,32.3,60.4C17.9,67.6,1.6,70.5,-14.8,68.3C-31.2,66.1,-47.7,58.8,-58.6,46.3C-69.5,33.8,-74.8,16.9,-74.2,0.3C-73.6,-16.2,-67.1,-32.5,-56.1,-41.6C-45.1,-50.7,-29.6,-52.6,-15.2,-58.9C-0.8,-65.2,12.5,-75.9,26.5,-74.8C40.5,-73.7,55.2,-60.9,44.7,-58.1Z"
        transform="translate(100 100)"
      />
    </svg>
  );
}

// Small gavel glyph for accents.
export function Gavel({
  className = "",
  size = 20,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden
    >
      <g
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M9 11l4-4" />
        <rect x="11.5" y="3.5" width="6" height="4" rx="1" transform="rotate(45 14.5 5.5)" />
        <path d="M6 14l4 4" />
        <path d="M4 20h8" />
      </g>
    </svg>
  );
}
