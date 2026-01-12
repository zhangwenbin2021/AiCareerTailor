"use client";

import * as React from "react";
import { useFormContext } from "react-hook-form";

import { parseResume } from "@/lib/parsers/resumeParser";

type FormValues = {
  resumeFile: File | null;
  resumeText: string;
  jdText: string;
};

export default function ResumeInput() {
  const { setValue, watch, register } = useFormContext<FormValues>();
  const file = watch("resumeFile");
  const resumeText = watch("resumeText");
  const resumeRegister = register("resumeText", {
    validate: (v) => v.trim().length > 0 || "Resume is required.",
  });

  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [isParsing, setIsParsing] = React.useState(false);
  const [parseMessage, setParseMessage] = React.useState<string | null>(null);
  const [parseError, setParseError] = React.useState<string | null>(null);

  async function handleFileSelected(nextFile: File | null) {
    setParseError(null);
    setParseMessage(null);

    setValue("resumeFile", nextFile, { shouldDirty: true, shouldValidate: true });
    if (!nextFile) return;

    setIsParsing(true);
    try {
      const result = await parseResume(nextFile);
      setValue("resumeText", result.text, {
        shouldDirty: true,
        shouldValidate: true,
      });
      if (result.warning) setParseMessage(result.warning);
    } catch (e) {
      setParseError(e instanceof Error ? e.message : "Failed to parse file.");
    } finally {
      setIsParsing(false);
    }
  }

  return (
    <section className="mb-6 rounded-xl bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Your Resume</h2>
        {file ? (
          <p className="text-sm text-neutral-500">
            Selected: <span className="font-medium text-neutral-700">{file.name}</span>
          </p>
        ) : null}
      </div>

      <div className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative inline-flex w-full sm:w-auto">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={isParsing}
              className="min-h-[44px] inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <path
                  d="M12 3v10m0 0l3.5-3.5M12 13L8.5 9.5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M5 15v4a2 2 0 002 2h10a2 2 0 002-2v-4"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Upload Resume
            </button>

            <div className="group ml-2 flex items-center sm:ml-3">
              <span
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-neutral-200 bg-white text-sm font-semibold text-neutral-600"
                aria-label="Upload help"
              >
                ?
              </span>
              <div className="pointer-events-none absolute right-0 top-10 z-10 hidden w-72 rounded-lg border border-neutral-200 bg-white p-3 text-sm text-neutral-700 shadow-md group-hover:block">
                Only editable PDF/docx files are supported. Scanned PDFs need
                conversion first.
              </div>
            </div>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)}
            title="Only editable PDF/docx files are supported. Scanned PDFs need conversion first."
          />
        </div>

        {isParsing ? <p className="text-sm text-neutral-600">Parsing Resume...</p> : null}
        {parseMessage ? <p className="text-sm text-neutral-600">{parseMessage}</p> : null}
        {parseError ? <p className="text-sm text-red-600">{parseError}</p> : null}

        <div className="space-y-2">
          <label className="text-sm font-medium text-neutral-800">
            Or paste your resume text
          </label>
          <textarea
            {...resumeRegister}
            placeholder="Paste your resume text here if you don't have a file"
            className="min-h-[180px] w-full resize-y rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100"
            spellCheck
            value={resumeText}
            onChange={(e) =>
              setValue("resumeText", e.target.value, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          />
        </div>
      </div>
    </section>
  );
}
