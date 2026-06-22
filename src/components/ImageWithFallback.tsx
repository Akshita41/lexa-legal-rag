// ============================================================================
//  ImageWithFallback — shows a real photo, but if it ever fails to load it
//  falls back to an elegant gradient + scales-of-justice illustration so the
//  UI never looks broken. We use a plain <img> (not next/image) so no remote
//  domain config is needed and any URL can be swapped in freely.
// ============================================================================
"use client";

import { useState } from "react";
import { ScalesOfJustice } from "./LegalArt";

export default function ImageWithFallback({
  src,
  alt,
  className = "",
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-creamsoft via-blushlight/40 to-maroon/20 ${className}`}
      >
        <ScalesOfJustice size={56} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
