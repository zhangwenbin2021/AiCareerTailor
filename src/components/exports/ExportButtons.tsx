"use client";

import * as React from "react";

import { exportAtsPdf } from "@/lib/exports/pdfExporter";
import { exportMarkdown } from "@/lib/exports/markdownExporter";
import { extractResumeMeta } from "@/lib/utils/resumeExtractor";
import { useToast } from "@/components/UI/Toast";

function todayStamp() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function plainTextFromHtml(html: string) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return (doc.body?.textContent ?? "").trim();
}

function buildFilenameBase(resumeText: string) {
  const meta = extractResumeMeta(resumeText);
  const name = meta.name ?? "JobSeeker";
  const role = meta.targetRole ?? "TargetRole";
  return `${name}-${role}-ATS-Optimized-${todayStamp()}`;
}

async function blobToBase64(blob: Blob) {
  return await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error("Failed to read file."));
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.readAsDataURL(blob);
  });
}

export default function ExportButtons({
  optimizedHtml,
}: {
  optimizedHtml: string;
}) {
  const [advancedOpen, setAdvancedOpen] = React.useState(false);
  const toast = useToast();

  const [failed, setFailed] = React.useState<null | { reason: string }>(null);
  const [email, setEmail] = React.useState("");
  const [sending, setSending] = React.useState(false);

  const filenameBase = React.useMemo(() => {
    const text = plainTextFromHtml(optimizedHtml);
    return buildFilenameBase(text);
  }, [optimizedHtml]);

  async function onExportPdf() {
    setFailed(null);
    try {
      await exportAtsPdf({
        optimizedHtml,
        filename: `${filenameBase}.pdf`,
      });
      toast.push({ type: "success", message: "PDF exported." });
    } catch (e) {
      const reason = e instanceof Error ? e.message : "Export failed.";
      setFailed({ reason });
      toast.push({ type: "error", message: "PDF export failed." });
    }
  }

  async function onExportMarkdown() {
    setFailed(null);
    try {
      await exportMarkdown({
        optimizedHtml,
        filename: `${filenameBase}.md`,
      });
      toast.push({ type: "success", message: "Markdown exported." });
    } catch (e) {
      const reason = e instanceof Error ? e.message : "Export failed.";
      setFailed({ reason });
      toast.push({ type: "error", message: "Markdown export failed." });
    }
  }

  async function onSendEmail() {
    setSending(true);
    try {
      const [pdfBlob, mdBlob] = await Promise.allSettled([
        exportAtsPdf({ optimizedHtml, filename: `${filenameBase}.pdf` }),
        exportMarkdown({ optimizedHtml, filename: `${filenameBase}.md` }),
      ]);

      const pdf =
        pdfBlob.status === "fulfilled"
          ? { base64: await blobToBase64(pdfBlob.value), filename: `${filenameBase}.pdf` }
          : null;
      const md =
        mdBlob.status === "fulfilled"
          ? {
              base64: await blobToBase64(mdBlob.value),
              filename: `${filenameBase}.md`,
            }
          : null;

      const res = await fetch("/api/send-export", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          filenameBase,
          pdf,
          md,
        }),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || "Send failed.");
      }

      toast.push({ type: "success", message: "Sent via email." });
      setFailed(null);
    } catch (e) {
      toast.push({ type: "error", message: "Email send failed." });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onExportPdf}
          className="w-full rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:shadow-md sm:w-auto sm:mr-4"
        >
          Export PDF
        </button>
      </div>

      <button
        type="button"
        onClick={() => setAdvancedOpen((v) => !v)}
        className="text-sm font-medium text-neutral-700 hover:underline"
      >
        {advancedOpen ? "Hide Advanced Exports" : "Show Advanced Exports"}
      </button>

      {advancedOpen ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onExportMarkdown}
            className="w-full rounded-md bg-secondary px-4 py-2 text-sm font-medium text-white hover:shadow-md sm:w-auto"
          >
            Export Markdown
          </button>
        </div>
      ) : null}

      {failed ? (
        <div className="rounded-lg border border-neutral-200 bg-white p-3">
          <div className="text-sm text-neutral-800">{failed.reason}</div>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={onExportPdf}
              className="min-h-[44px] rounded-md px-3 text-sm font-medium text-neutral-700 hover:bg-gray-100"
            >
              Retry Export
            </button>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="min-h-[44px] w-full rounded-md border border-neutral-200 px-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100 sm:w-64"
              />
              <button
                type="button"
                disabled={!email || sending}
                onClick={onSendEmail}
                className="min-h-[44px] w-full rounded-md border border-neutral-200 bg-white px-3 text-sm font-medium text-neutral-800 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                Send via Email
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
