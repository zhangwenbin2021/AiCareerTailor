"use client";

import * as React from "react";
import { useFormContext } from "react-hook-form";

type FormValues = {
  resumeFile: File | null;
  resumeText: string;
  jdText: string;
};

function sanitizePastedText(text: string) {
  return (
    text
      // Remove common garbled / control characters (keep newlines/tabs).
      .replace(/\uFFFD/g, "")
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .replace(/[^\S\r\n]+/g, " ")
      .replace(/\n{4,}/g, "\n\n\n")
      .trim()
  );
}

export default function JDInput() {
  const { setValue, watch, register } = useFormContext<FormValues>();
  const value = watch("jdText");
  const ref = React.useRef<HTMLTextAreaElement | null>(null);
  const { ref: registerRef, ...jdField } = register("jdText", {
    validate: (v) => v.trim().length > 0 || "Job description is required.",
  });

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 520)}px`;
  }, [value]);

  function handlePaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const pasted = e.clipboardData.getData("text");
    if (!pasted) return;

    e.preventDefault();
    const cleaned = sanitizePastedText(pasted);
    const el = e.currentTarget;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const next = `${value.slice(0, start)}${cleaned}${value.slice(end)}`;
    setValue("jdText", next, { shouldDirty: true, shouldValidate: true });
  }

  return (
    <section className="mb-6 rounded-xl bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Job Description (JD)</h2>
        <button
          type="button"
          onClick={() => setValue("jdText", "", { shouldDirty: true, shouldValidate: true })}
          className="min-h-[44px] rounded-md px-3 text-sm font-medium text-neutral-700 hover:bg-gray-100"
        >
          Clear
        </button>
      </div>

      <textarea
        ref={(el) => {
          ref.current = el;
          registerRef(el);
        }}
        {...jdField}
        value={value}
        onChange={(e) =>
          setValue("jdText", e.target.value, { shouldDirty: true, shouldValidate: true })
        }
        onPaste={handlePaste}
        placeholder="Paste the full job description (JD) here"
        className="min-h-[240px] w-full resize-none rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100"
        spellCheck
      />
    </section>
  );
}
