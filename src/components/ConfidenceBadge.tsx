// ============================================================================
//  ConfidenceBadge — colour-coded trust indicator for a citation.
//
//  WHY (interview answer): in production legal AI, a lawyer needs to know how
//  much to trust a citation before relying on it. We derive the confidence from
//  the chunk's cosine similarity to the query and show it as a soft traffic
//  light: green (>80%) strong, amber (50-80%) check it, rose (<50%) caution.
//  Pastel tones keep it on-palette without losing the semantic meaning.
// ============================================================================
"use client";

export function confidenceColor(confidence: number): {
  cls: string;
  label: string;
} {
  if (confidence >= 80)
    return {
      cls: "bg-emerald-100 text-emerald-600 ring-emerald-200",
      label: "High",
    };
  if (confidence >= 50)
    return {
      cls: "bg-amber-100 text-amber-600 ring-amber-200",
      label: "Medium",
    };
  return { cls: "bg-rose-100 text-rose-600 ring-rose-200", label: "Low" };
}

export default function ConfidenceBadge({ confidence }: { confidence: number }) {
  const { cls, label } = confidenceColor(confidence);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${cls}`}
      title={`Confidence is derived from the chunk's cosine similarity to your query (${confidence}%).`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {confidence}% · {label}
    </span>
  );
}
