"use client";

import * as React from "react";
import { FormProvider, useForm } from "react-hook-form";

import JDInput from "@/components/inputs/JDInput";
import ResumeInput from "@/components/inputs/ResumeInput";
import ResultTabs from "@/components/results/ResultTabs";
import ProgressBar from "@/components/UI/ProgressBar";
import { useToast } from "@/components/UI/Toast";
import { useAutoLogout } from "@/hooks/useAutoLogout";
import { marked } from "marked";

type FormValues = {
  resumeFile: File | null;
  resumeText: string;
  jdText: string;
};

type PendingLanguage = {
  field: "resume" | "jd";
  language: string;
};

export default function DualInputForm() {
  const toast = useToast();
  const [sessionId, setSessionId] = React.useState<string>("");
  const [resultsRunId, setResultsRunId] = React.useState(0);
  const [results, setResults] = React.useState<null | {
    originalResumeText: string;
    optimizedResumeHtml: string;
    coverLetterHtml: string;
    matchScore: number;
    missingCoreKeywords: string[];
    missingBonusKeywords: string[];
  }>(null);
  const [progress, setProgress] = React.useState<null | { percent: number; label: string }>(
    null
  );
  const [isRunning, setIsRunning] = React.useState(false);
  const [runError, setRunError] = React.useState<string | null>(null);
  const [trialCount, setTrialCount] = React.useState(0);
  const [showUpgrade, setShowUpgrade] = React.useState(false);
  const [recovered, setRecovered] = React.useState(false);

  React.useEffect(() => {
    try {
      const existing = window.localStorage.getItem("aicareertailor_session_id");
      if (existing) {
        setSessionId(existing);
        return;
      }
      const next =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}_${Math.random().toString(16).slice(2)}`;
      window.localStorage.setItem("aicareertailor_session_id", next);
      setSessionId(next);
    } catch {
      setSessionId(`${Date.now()}_${Math.random().toString(16).slice(2)}`);
    }
  }, []);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem("aicareertailor_generate_count");
      setTrialCount(raw ? Number(raw) || 0 : 0);
    } catch {
      setTrialCount(0);
    }
  }, []);

  useAutoLogout({
    onWarning: (minutesLeft) => {
      toast.push({
        type: "warning",
        message: `You will be logged out due to inactivity in ${minutesLeft} minute(s).`,
      });
    },
    onLogout: () => {
      toast.push({ type: "info", message: "Logged out due to inactivity." });
      try {
        window.localStorage.removeItem("aicareertailor_session_id");
      } catch {
        // ignore
      }
      window.location.href = "/";
    },
  });

  const form = useForm<FormValues>({
    mode: "onChange",
    defaultValues: {
      resumeFile: null,
      resumeText: "",
      jdText: "",
    },
  });

  const resumeText = form.watch("resumeText");
  const jdText = form.watch("jdText");
  const errors = form.formState.errors;

  const resumeProvided = resumeText.trim().length > 0;
  const jdProvided = jdText.trim().length > 0;
  const canSubmit = resumeProvided && jdProvided;

  // Unlimited generates (temporary bypass).
  const remainingGenerates = Number.POSITIVE_INFINITY;

  function clearGenerated() {
    const ok =
      typeof window === "undefined"
        ? false
        : window.confirm("Clear all generated results (optimized resume/cover letter/report)?");
    if (!ok) return;

    setResults(null);
    setResultsRunId((v) => v + 1);
    setProgress(null);
    setRunError(null);

    try {
      if (sessionId) {
        const prefix = `aicareertailor_${sessionId}`;
        const keys: string[] = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (k) keys.push(k);
        }

        for (const k of keys) {
          if (k === `${prefix}_results`) window.localStorage.removeItem(k);
          if (k === `${prefix}_edits`) window.localStorage.removeItem(k); // legacy
          if (k.startsWith(`${prefix}_`) && k.endsWith("_edits")) window.localStorage.removeItem(k);
        }
      }
    } catch {
      // ignore
    }

    toast.push({ type: "info", message: "Cleared generated results." });
  }

  React.useEffect(() => {
    if (!sessionId) return;
    try {
      const rawDraft = window.localStorage.getItem(`aicareertailor_${sessionId}_draft`);
      const rawResults = window.localStorage.getItem(`aicareertailor_${sessionId}_results`);

      if (rawDraft) {
        const draft = JSON.parse(rawDraft) as Partial<FormValues>;
        if (typeof draft.resumeText === "string") {
          form.setValue("resumeText", draft.resumeText, { shouldDirty: true });
        }
        if (typeof draft.jdText === "string") {
          form.setValue("jdText", draft.jdText, { shouldDirty: true });
        }
        setRecovered(true);
      }

      if (rawResults) {
        const savedResults = JSON.parse(rawResults) as typeof results;
        if (savedResults) {
          setResults(savedResults);
          setRecovered(true);
        }
      }
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  React.useEffect(() => {
    if (!recovered) return;
    toast.push({ type: "success", message: "Recovered Data" });
    setRecovered(false);
  }, [recovered, toast]);

  React.useEffect(() => {
    if (!sessionId) return;
    const id = window.setTimeout(() => {
      try {
        window.localStorage.setItem(
          `aicareertailor_${sessionId}_draft`,
          JSON.stringify({ resumeText, jdText })
        );
      } catch {
        // ignore
      }
    }, 300);
    return () => window.clearTimeout(id);
  }, [sessionId, resumeText, jdText]);

  React.useEffect(() => {
    if (!sessionId || !results) return;
    try {
      window.localStorage.setItem(`aicareertailor_${sessionId}_results`, JSON.stringify(results));
    } catch {
      // ignore
    }
  }, [sessionId, results]);

  async function onSubmit(values: FormValues) {
    if (isRunning) return;

    setRunError(null);
    setIsRunning(true);
    setProgress({ percent: 1, label: "1%: Starting" });

    const resume = values.resumeText.trim();
    const jd = values.jdText.trim();

    // Unlimited generates (temporary bypass).

    try {
      setProgress({ percent: 5, label: "5%: Connecting to AI" });

      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ resumeText: resume, jdText: jd }),
      });

      if (!res.ok || !res.body) {
        const text = await res.text().catch(() => "");
        throw new Error(text || "AI Generation Failed.");
      }

      let optimizedMd = "";
      let coverMd = "";
      let finalPayload:
        | null
        | {
            optimizedResumeMarkdown: string;
            coverLetterMarkdown: string;
            matchScore: number;
            missingCoreKeywords: string[];
            missingBonusKeywords: string[];
          } = null;

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const part of parts) {
          const lines = part.split("\n").map((l) => l.trim());
          const eventLine = lines.find((l) => l.startsWith("event: "));
          const dataLine = lines.find((l) => l.startsWith("data: "));
          if (!eventLine || !dataLine) continue;

          const event = eventLine.slice("event: ".length).trim();
          const dataRaw = dataLine.slice("data: ".length).trim();
          let data: any = null;
          try {
            data = JSON.parse(dataRaw);
          } catch {
            // ignore
          }

          if (event === "progress" && data?.percent != null && data?.label) {
            setProgress({ percent: Number(data.percent), label: String(data.label) });
          }

          if (event === "resume_token" && typeof data?.token === "string") {
            optimizedMd += data.token;
          }

          if (event === "cover_token" && typeof data?.token === "string") {
            coverMd += data.token;
          }

          if (event === "done") {
            finalPayload = data;
          }

          if (event === "error") {
            throw new Error(String(data?.message ?? "AI Generation Failed."));
          }
        }
      }

      if (!finalPayload) {
        throw new Error("AI Generation Failed.");
      }

      const optimizedHtml = marked.parse(finalPayload.optimizedResumeMarkdown) as string;
      const coverHtml = marked.parse(finalPayload.coverLetterMarkdown) as string;

      const nextResults = {
        originalResumeText: resume,
        optimizedResumeHtml: optimizedHtml,
        coverLetterHtml: coverHtml,
        matchScore: finalPayload.matchScore,
        missingCoreKeywords: finalPayload.missingCoreKeywords,
        missingBonusKeywords: finalPayload.missingBonusKeywords,
      };

      setResults(nextResults);
      setResultsRunId((v) => v + 1);
      // Avoid stale/empty edits from a previous run overriding the new results.
      try {
        window.localStorage.removeItem(`aicareertailor_${sessionId}_edits`);
      } catch {
        // ignore
      }
      try {
        // Keep the stored counter untouched while unlimited generates are enabled.
      } catch {
        // ignore
      }
      setProgress(null);
      toast.push({ type: "success", message: "Generation complete." });
    } catch (e) {
      const message = e instanceof Error ? e.message : "AI Generation Failed.";
      setRunError(message);
      setProgress(null);
      toast.push({
        type: "error",
        message: "AI Generation Failed. Click to Retry.",
        actionLabel: "Retry",
        onAction: () => void form.handleSubmit(onSubmit)(),
      });
    } finally {
      setIsRunning(false);
    }
  }

  function confirmNonEnglish() {
    // no-op (kept for backwards compatibility; language gating removed)
  }

  function cancelNonEnglish() {
    // no-op (kept for backwards compatibility; language gating removed)
  }

  return (
    <FormProvider {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-0">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <ResumeInput />
          <JDInput />
        </div>

          <div className="mb-6 space-y-4">
            <div className="text-primary text-sm font-medium">
            Unlimited generates enabled
            </div>
            {progress ? (
              <div className="rounded-xl border border-neutral-200 bg-white p-4">
                <ProgressBar percent={progress.percent} label={progress.label} />
              </div>
          ) : null}

          <button
            type="submit"
            disabled={!canSubmit || isRunning}
            className="min-h-[44px] w-full rounded-md bg-primary py-2 text-sm font-medium text-white hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:px-6"
          >
            {isRunning ? "Running..." : "Match & Generate"}
          </button>

          {results ? (
            <button
              type="button"
              onClick={clearGenerated}
              className="min-h-[44px] w-full rounded-md border border-neutral-200 bg-white py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-50 sm:w-auto sm:px-6"
            >
              Clear Generated Results
            </button>
          ) : null}

          {runError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
              {runError}
            </div>
          ) : null}

          {!resumeProvided && errors.resumeText ? (
            <p className="text-sm text-red-500">{errors.resumeText.message as string}</p>
          ) : null}
          {!jdProvided && errors.jdText ? (
            <p className="text-sm text-red-500">{errors.jdText.message as string}</p>
          ) : null}
        </div>
      </form>

      {results && sessionId ? (
        <div className="mt-8">
          <ResultTabs
            sessionId={`${sessionId}_${resultsRunId}`}
            originalResumeText={results.originalResumeText}
            initialOptimizedResumeHtml={results.optimizedResumeHtml}
            initialCoverLetterHtml={results.coverLetterHtml}
            matchScore={results.matchScore}
            missingCoreKeywords={results.missingCoreKeywords}
            missingBonusKeywords={results.missingBonusKeywords}
          />
        </div>
      ) : null}

      {showUpgrade ? null : null}
    </FormProvider>
  );
}
