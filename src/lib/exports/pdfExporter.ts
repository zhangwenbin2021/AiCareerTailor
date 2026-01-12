import { jsPDF } from "jspdf";
import { ensurePdfFont } from "@/lib/exports/pdfFontLoader";

export type PdfExportInput = {
  optimizedHtml: string;
  filename: string;
};

function htmlToPlainText(html: string) {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html, "text/html");

  const out: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      out.push((node.textContent ?? "").replace(/\s+/g, " "));
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === "br") out.push("\n");
    if (tag === "p") out.push("\n");
    if (tag === "div") out.push("\n");
    if (tag === "li") out.push("\n- ");

    for (const child of Array.from(el.childNodes)) walk(child);

    if (tag === "p" || tag === "div" || tag === "ul" || tag === "ol") out.push("\n");
  };

  for (const child of Array.from(doc.body.childNodes)) walk(child);
  return out
    .join("")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function exportAtsPdf({ optimizedHtml, filename }: PdfExportInput) {
  const text = htmlToPlainText(optimizedHtml);
  if (!text) throw new Error("Nothing to export.");

  const pdf = new jsPDF({
    orientation: "p",
    unit: "in",
    format: "letter", // 8.5 x 11
    compress: false,
  });

  await ensurePdfFont(pdf, text);
  pdf.setFontSize(11);

  const marginX = 0.7;
  const marginTop = 0.7;
  const marginBottom = 0.7;
  const pageWidth = 8.5;
  const pageHeight = 11;
  const maxWidth = pageWidth - marginX * 2;

  const lineHeight = 0.18; // inches

  const lines = pdf.splitTextToSize(text, maxWidth);
  let y = marginTop;

  for (const line of lines) {
    if (y > pageHeight - marginBottom) {
      pdf.addPage("letter", "p");
      y = marginTop;
    }
    pdf.text(String(line), marginX, y, { baseline: "top" });
    y += lineHeight;
  }

  const blob = pdf.output("blob") as Blob;
  downloadBlob(blob, filename);
  return blob;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
