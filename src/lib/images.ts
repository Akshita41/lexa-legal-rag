// ============================================================================
//  Curated legal imagery (Unsplash CDN) — warm, elegant, documentary feel that
//  matches the cream + maroon palette: wax seals, stamps, fountain pens on
//  documents, law libraries.
//
//  Each is rendered through <ImageWithFallback>, which gracefully falls back to
//  an elegant illustration if a URL ever fails — so the UI never shows a broken
//  image. To use your own photo: replace any URL below, or drop a file in
//  /public and point to "/your-image.jpg".
// ============================================================================

const u = (id: string, w: number) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

export const LEGAL_IMAGES = {
  // Fountain pen on a signed document — used in the chat hero (empty state).
  hero: u("1450101499163-c8848c66ca85", 900),
  // Warm law library shelves — slim banner in the sidebar.
  banner: u("1505664194779-8beaceb93744", 800),
  // Old documents / parchment — soft accent.
  accent: u("1568667256549-094345857637", 800),
};
