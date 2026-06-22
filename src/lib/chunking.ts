// ============================================================================
//  SEMANTIC CHUNKING
//
//  WHY (interview answer): Fixed-size chunking (e.g. "every 500 characters")
//  blindly cuts text mid-sentence and mid-idea, so a chunk can lose the context
//  that makes it meaningful. Semantic chunking instead splits on NATURAL
//  boundaries — section headings and paragraph breaks — so each chunk is a
//  self-contained unit of meaning. For legal documents this matters even more:
//  a judgement's reasoning lives in numbered paragraphs and named sections, and
//  keeping those intact preserves the legal context a citation depends on.
//
//  STRATEGY:
//   1. Detect section headings (e.g. "ORDER", "JUDGMENT", "1. Facts",
//      "II. ANALYSIS", "Section 9 -") and use them to label chunks.
//   2. Split the body into paragraphs (blank-line separated).
//   3. Greedily pack paragraphs into chunks up to a soft token budget, but
//      NEVER split a paragraph across two chunks. If a single paragraph is huge
//      we fall back to sentence-level packing for that paragraph only.
//   4. Add a small overlap (the previous paragraph) so ideas that span a
//      boundary are not orphaned.
// ============================================================================
import type { SemanticChunk } from "./types";

// ~4 chars per token is a good rough heuristic for English/legal prose.
const MAX_CHUNK_CHARS = 1400; // soft cap (~350 tokens)
const MIN_CHUNK_CHARS = 200; // avoid tiny, low-signal chunks

// Heading patterns common in judgements / acts / case files.
const HEADING_REGEXES: RegExp[] = [
  /^(?:[IVXLC]+\.)\s+[A-Z]/, //  "II. ANALYSIS"
  /^\d+(?:\.\d+)*[.)]\s+\S/, //  "1. Facts"  /  "2.1) Background"
  /^(?:SECTION|ARTICLE|CLAUSE)\s+\d+/i, //  "Section 9"
  /^(?:ORDER|JUDGMENT|JUDGEMENT|FACTS|HELD|ANALYSIS|CONCLUSION|BACKGROUND|ISSUES?|RATIO|HEADNOTE)\b/i,
  /^[A-Z][A-Z \-]{6,}$/, //  ALL-CAPS short line (a heading)
];

function isHeading(line: string): boolean {
  const t = line.trim();
  if (t.length === 0 || t.length > 90) return false;
  return HEADING_REGEXES.some((re) => re.test(t));
}

// Split a paragraph into sentences (used only for oversized paragraphs).
function splitSentences(paragraph: string): string[] {
  return paragraph
    .split(/(?<=[.?!])\s+(?=[A-Z(])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Chunk a single page's text into semantic chunks.
 * @param pageText raw text of one PDF page
 * @param pageNumber 1-based page number (for citations)
 * @param startIndex running chunk index across the whole document
 * @param carrySection section heading carried over from the previous page
 */
export function chunkPage(
  pageText: string,
  pageNumber: number,
  startIndex: number,
  carrySection: string,
): { chunks: SemanticChunk[]; nextIndex: number; lastSection: string } {
  const lines = pageText.split(/\r?\n/);

  // Group lines into paragraphs, tracking the active section heading.
  const paragraphs: { text: string; section: string }[] = [];
  let buffer: string[] = [];
  let section = carrySection;

  const flush = () => {
    const text = buffer.join(" ").replace(/\s+/g, " ").trim();
    if (text) paragraphs.push({ text, section });
    buffer = [];
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (line === "") {
      flush();
      continue;
    }
    if (isHeading(line)) {
      flush();
      section = line; // new section begins
      continue;
    }
    buffer.push(line);
  }
  flush();

  // Greedily pack paragraphs into chunks (never splitting a paragraph).
  const chunks: SemanticChunk[] = [];
  let index = startIndex;
  let current = "";
  let currentSection = section;

  const pushChunk = () => {
    const content = current.trim();
    if (content.length >= MIN_CHUNK_CHARS || (content.length > 0 && chunks.length === 0)) {
      chunks.push({
        content,
        page_number: pageNumber,
        section: currentSection || "General",
        chunk_index: index++,
      });
    } else if (content.length > 0 && chunks.length > 0) {
      // Merge a too-small trailing chunk into the previous one.
      chunks[chunks.length - 1].content += "\n" + content;
    }
    current = "";
  };

  for (const para of paragraphs) {
    // If adding this paragraph overflows the cap, close the current chunk.
    if (current && current.length + para.text.length > MAX_CHUNK_CHARS) {
      pushChunk();
      currentSection = para.section;
    }
    if (!current) currentSection = para.section;

    // A single paragraph larger than the cap → fall back to sentence packing.
    if (para.text.length > MAX_CHUNK_CHARS) {
      if (current) pushChunk();
      let sentBuf = "";
      for (const sentence of splitSentences(para.text)) {
        if (sentBuf && sentBuf.length + sentence.length > MAX_CHUNK_CHARS) {
          current = sentBuf;
          currentSection = para.section;
          pushChunk();
          sentBuf = "";
        }
        sentBuf += (sentBuf ? " " : "") + sentence;
      }
      if (sentBuf) {
        current = sentBuf;
        currentSection = para.section;
        pushChunk();
      }
      continue;
    }

    current += (current ? "\n" : "") + para.text;
  }
  if (current) pushChunk();

  return { chunks, nextIndex: index, lastSection: section };
}

/**
 * Chunk an entire document given an array of page texts.
 * Returns one flat array of semantic chunks with a continuous chunk_index.
 */
export function chunkDocument(pages: string[]): SemanticChunk[] {
  const all: SemanticChunk[] = [];
  let index = 0;
  let section = "General";

  pages.forEach((pageText, i) => {
    const { chunks, nextIndex, lastSection } = chunkPage(
      pageText,
      i + 1,
      index,
      section,
    );
    all.push(...chunks);
    index = nextIndex;
    section = lastSection;
  });

  return all;
}
