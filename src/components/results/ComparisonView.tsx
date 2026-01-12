"use client";

import * as React from "react";

import { highlightOptimizedChanges } from "@/lib/utils/highlighter";

function textFromHtml(html: string) {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  return (doc.body?.textContent ?? "").trim();
}

function TextPanel({ title, text }: { title: string; text: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4">
      <div className="mb-2 text-sm font-semibold text-neutral-800">{title}</div>
      <div className="whitespace-pre-wrap text-sm leading-6 text-neutral-900">
        {text}
      </div>
    </div>
  );
}

export default function ComparisonView({
  originalText,
  optimizedHtml,
}: {
  originalText: string;
  optimizedHtml: string;
}) {
  const [comparisonEnabled, setComparisonEnabled] = React.useState(false);
  const optimizedText = React.useMemo(() => textFromHtml(optimizedHtml), [optimizedHtml]);
  const segments = React.useMemo(
    () => highlightOptimizedChanges(originalText, optimizedText),
    [originalText, optimizedText]
  );

  React.useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    setComparisonEnabled(mq.matches);
  }, []);

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-neutral-800">Comparison</div>
        <button
          type="button"
          onClick={() => setComparisonEnabled((v) => !v)}
          className="text-sm font-medium text-neutral-700 hover:underline"
        >
          Toggle Comparison
        </button>
      </div>

      {comparisonEnabled ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextPanel title="Original Resume" text={originalText} />
          <TextPanel
            title="Optimized Resume"
            text={
              <>
                {segments.map((seg, idx) =>
                  seg.added ? (
                    <span key={idx} className="bg-yellow-100">
                      {seg.text}
                    </span>
                  ) : (
                    <span key={idx}>{seg.text}</span>
                  )
                )}
              </>
            }
          />
        </div>
      ) : (
        <TextPanel
          title="Optimized Resume"
          text={
            <>
              {segments.map((seg, idx) =>
                seg.added ? (
                  <span key={idx} className="bg-yellow-100">
                    {seg.text}
                  </span>
                ) : (
                  <span key={idx}>{seg.text}</span>
                )
              )}
            </>
          }
        />
      )}
    </section>
  );
}
