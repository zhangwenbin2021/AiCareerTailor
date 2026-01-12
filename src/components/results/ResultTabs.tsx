"use client";

import * as React from "react";

import { useAutoSave } from "@/hooks/useAutoSave";
import ComparisonView from "@/components/results/ComparisonView";
import TinyMCEEditor from "@/components/results/TinyMCEEditor";
import ExportButtons from "@/components/exports/ExportButtons";

type Tab = "resume" | "cover" | "report";

type SavedEdits = {
  optimizedResumeHtml: string;
  coverLetterHtml: string;
};

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`whitespace-nowrap px-1 py-2 text-sm font-medium ${
        active ? "text-neutral-900 underline" : "text-neutral-600 hover:underline"
      }`}
    >
      {children}
    </button>
  );
}

function CopyButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-md px-2 py-1 text-sm font-medium text-neutral-700 hover:bg-gray-100"
    >
      {children}
    </button>
  );
}

export default function ResultTabs({
  sessionId,
  originalResumeText,
  initialOptimizedResumeHtml,
  initialCoverLetterHtml,
  matchScore,
  missingCoreKeywords,
  missingBonusKeywords,
}: {
  sessionId: string;
  originalResumeText: string;
  initialOptimizedResumeHtml: string;
  initialCoverLetterHtml: string;
  matchScore: number;
  missingCoreKeywords: string[];
  missingBonusKeywords: string[];
}) {
  const [tab, setTab] = React.useState<Tab>("resume");

  const saved = useAutoSave<SavedEdits>(sessionId, {
    optimizedResumeHtml: initialOptimizedResumeHtml,
    coverLetterHtml: initialCoverLetterHtml,
  });

  function copyMissing() {
    const lines = [
      "Missing Core Keywords:",
      ...missingCoreKeywords.map((k) => `- ${k}`),
      "",
      "Missing Bonus Keywords:",
      ...missingBonusKeywords.map((k) => `- ${k}`),
    ].join("\n");

    void navigator.clipboard?.writeText(lines);
  }

  return (
    <section className="rounded-xl bg-white p-6 shadow-sm">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="-mx-1 flex items-center gap-6 overflow-x-auto px-1">
          <TabButton active={tab === "resume"} onClick={() => setTab("resume")}>
            Optimized Resume
          </TabButton>
          <TabButton active={tab === "cover"} onClick={() => setTab("cover")}>
            Cover Letter
          </TabButton>
          <TabButton active={tab === "report"} onClick={() => setTab("report")}>
            Match Report
          </TabButton>
        </div>
        <div className="sm:self-start">
          <ExportButtons optimizedHtml={saved.value.optimizedResumeHtml} />
        </div>
      </div>

      {tab === "resume" ? (
        <div className="space-y-6">
          <ComparisonView
            originalText={originalResumeText}
            optimizedHtml={saved.value.optimizedResumeHtml}
          />
          <div className="space-y-2">
            <div className="text-sm font-semibold text-neutral-800">Editor</div>
            <TinyMCEEditor
              minHeight={400}
              value={saved.value.optimizedResumeHtml}
              onChange={(html) =>
                saved.setValue((prev) => ({ ...prev, optimizedResumeHtml: html }))
              }
            />
          </div>
        </div>
      ) : null}

      {tab === "cover" ? (
        <div className="space-y-2">
          <div className="text-sm font-semibold text-neutral-800">Editor</div>
          <TinyMCEEditor
            minHeight={250}
            value={saved.value.coverLetterHtml}
            onChange={(html) =>
              saved.setValue((prev) => ({ ...prev, coverLetterHtml: html }))
            }
          />
        </div>
      ) : null}

      {tab === "report" ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <div className="text-sm text-neutral-600">ATS Match Score</div>
            <div className="text-2xl font-bold text-primary">{matchScore}%</div>
          </div>

          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-semibold text-neutral-800">
                Missing Keywords
              </div>
              <CopyButton onClick={copyMissing}>Copy Missing Keywords</CopyButton>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <div className="text-sm font-semibold text-red-600">
                  Missing Core Keywords
                </div>
                {missingCoreKeywords.length ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-red-600">
                    {missingCoreKeywords.map((k) => (
                      <li key={k}>{k}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-neutral-600">None</p>
                )}
              </div>

              <div>
                <div className="text-sm font-semibold text-orange-600">
                  Missing Bonus Keywords
                </div>
                {missingBonusKeywords.length ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-orange-600">
                    {missingBonusKeywords.map((k) => (
                      <li key={k}>{k}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-neutral-600">None</p>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {!saved.hydrated ? (
        <p className="mt-4 text-sm text-neutral-500">Loading saved edits...</p>
      ) : null}
    </section>
  );
}
