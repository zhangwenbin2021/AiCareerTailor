export type ResumeParseApiResponse =
  | { ok: true; text: string }
  | {
      ok: false;
      error: "UNSUPPORTED_TYPE" | "PARSE_FAILED" | "SCANNED_OR_EMPTY";
      message: string;
      needsClientFallback?: boolean;
    };

export type ResumeParseResult = {
  text: string;
  usedClientFallback: boolean;
  warning?: string;
};

export async function parseResume(file: File): Promise<ResumeParseResult> {
  const apiResult = await parseResumeViaApi(file);
  if (apiResult.ok) {
    return { text: apiResult.text, usedClientFallback: false };
  }

  if (!apiResult.needsClientFallback) {
    throw new Error(apiResult.message);
  }

  const text = await parseResumeClientFallback(file);
  return {
    text,
    usedClientFallback: true,
    warning:
      "Parsing is slow. Use editable files next time for better performance.",
  };
}

export async function parseResumeViaApi(file: File): Promise<ResumeParseApiResponse> {
  const formData = new FormData();
  formData.set("file", file);

  const res = await fetch("/api/parse/resume", {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    return {
      ok: false,
      error: "PARSE_FAILED",
      message: "Failed to parse resume.",
      needsClientFallback: true,
    };
  }

  return (await res.json()) as ResumeParseApiResponse;
}

async function parseResumeClientFallback(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  const isPdf = file.type === "application/pdf" || name.endsWith(".pdf");
  const isDocx =
    file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    name.endsWith(".docx");

  if (isPdf) return parsePdfWithPdfjs(file);
  if (isDocx) return parseDocxWithPreview(file);

  throw new Error("Unsupported file type.");
}

async function parsePdfWithPdfjs(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf");
  const data = new Uint8Array(await file.arrayBuffer());

  // Workerless parsing avoids bundler worker config; this is slower and only used as fallback.
  const doc = await pdfjs.getDocument({ data, disableWorker: true }).promise;
  const parts: string[] = [];

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item: any) => (typeof item?.str === "string" ? item.str : ""))
      .filter(Boolean)
      .join(" ");
    parts.push(pageText);
  }

  return parts.join("\n").replace(/\s+\n/g, "\n").trim();
}

async function parseDocxWithPreview(file: File): Promise<string> {
  const { renderAsync } = await import("docx-preview");
  const arrayBuffer = await file.arrayBuffer();

  const host = document.createElement("div");
  host.style.position = "fixed";
  host.style.left = "-99999px";
  host.style.top = "0";
  host.style.width = "800px";
  host.style.pointerEvents = "none";
  document.body.appendChild(host);

  try {
    await renderAsync(arrayBuffer, host, undefined, {
      inWrapper: false,
      ignoreWidth: true,
      ignoreHeight: true,
      ignoreFonts: true,
      renderHeaders: false,
      renderFooters: false,
    });

    return host.innerText.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  } finally {
    document.body.removeChild(host);
  }
}

