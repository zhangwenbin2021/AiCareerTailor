import type { jsPDF } from "jspdf";

let cachedDataUrl: string | null = null;

function containsCjk(text: string) {
  return /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/.test(text);
}

async function fetchFontDataUrl(path: string) {
  if (cachedDataUrl) return cachedDataUrl;

  const res = await fetch(path);
  if (!res.ok) throw new Error("Failed to load font.");
  const blob = await res.blob();

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onerror = () => reject(new Error("Failed to read font."));
    r.onload = () => resolve(String(r.result));
    r.readAsDataURL(blob);
  });

  cachedDataUrl = dataUrl;
  return dataUrl;
}

export async function ensurePdfFont(pdf: jsPDF, textSample: string) {
  if (!containsCjk(textSample)) {
    pdf.setFont("helvetica", "normal");
    return;
  }

  // Use a CJK-capable font for mixed Chinese/English PDFs.
  // This file lives in /public/fonts.
  const dataUrl = await fetchFontDataUrl("/fonts/NotoSansCJKsc-VF.ttf");
  const base64 = dataUrl.split(",")[1] ?? "";
  if (!base64) {
    pdf.setFont("helvetica", "normal");
    return;
  }

  try {
    // Register once per document instance.
    pdf.addFileToVFS("NotoSansCJKsc-VF.ttf", base64);
    pdf.addFont("NotoSansCJKsc-VF.ttf", "NotoSansCJKsc", "normal");
    pdf.setFont("NotoSansCJKsc", "normal");
  } catch {
    // Fallback if font registration fails.
    pdf.setFont("helvetica", "normal");
  }
}

