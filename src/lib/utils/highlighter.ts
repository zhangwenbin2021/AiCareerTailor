export type HighlightSegment = {
  text: string;
  added: boolean;
};

function normalizeWord(word: string) {
  return word.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function buildWordCounts(text: string) {
  const counts = new Map<string, number>();
  for (const raw of text.split(/\s+/g)) {
    const w = normalizeWord(raw);
    if (!w) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return counts;
}

/**
 * Highlights words that appear in `optimized` but not (or no longer) in `original`.
 * This is a lightweight approximation suitable for UI highlighting.
 */
export function highlightOptimizedChanges(
  original: string,
  optimized: string
): HighlightSegment[] {
  const originalCounts = buildWordCounts(original);

  // Tokenize into words and whitespace/punctuation so we preserve formatting.
  const tokens = optimized.match(/(\w+|[^\w])/g) ?? [];
  const segments: HighlightSegment[] = [];

  for (const token of tokens) {
    const isWord = /^\w+$/.test(token);
    if (!isWord) {
      segments.push({ text: token, added: false });
      continue;
    }

    const key = normalizeWord(token);
    if (!key) {
      segments.push({ text: token, added: false });
      continue;
    }

    const remaining = originalCounts.get(key) ?? 0;
    if (remaining > 0) {
      originalCounts.set(key, remaining - 1);
      segments.push({ text: token, added: false });
    } else {
      segments.push({ text: token, added: true });
    }
  }

  return mergeAdjacent(segments);
}

function mergeAdjacent(segments: HighlightSegment[]) {
  const merged: HighlightSegment[] = [];
  for (const seg of segments) {
    const last = merged[merged.length - 1];
    if (last && last.added === seg.added) {
      last.text += seg.text;
    } else {
      merged.push({ ...seg });
    }
  }
  return merged;
}

