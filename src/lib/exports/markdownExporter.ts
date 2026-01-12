import { marked } from "marked";

export type MarkdownExportInput = {
  optimizedHtml: string;
  filename: string;
};

function htmlToMarkdown(html: string) {
  if (!html) return "";
  const doc = new DOMParser().parseFromString(html, "text/html");

  const blocks: string[] = [];

  const renderNode = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return (node.textContent ?? "").replace(/\s+/g, " ");
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();

    const children = Array.from(el.childNodes).map(renderNode).join("");

    if (tag === "br") return "\n";
    if (tag === "strong" || tag === "b") return `**${children}**`;
    if (tag === "em" || tag === "i") return `*${children}*`;
    if (tag === "u") return `_${children}_`;
    if (tag === "a") {
      const href = el.getAttribute("href") ?? "";
      const label = children || href;
      return href ? `[${label}](${href})` : label;
    }
    if (tag === "li") return `- ${children.trim()}\n`;

    if (tag === "p" || tag === "div") return `${children.trim()}\n\n`;
    if (tag === "ul" || tag === "ol") return `${children}\n`;

    return children;
  };

  for (const child of Array.from(doc.body.childNodes)) {
    blocks.push(renderNode(child));
  }

  const md = blocks
    .join("")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  // Use marked to validate that the markdown parses (output ignored).
  marked.parse(md);
  return md;
}

export async function exportMarkdown({ optimizedHtml, filename }: MarkdownExportInput) {
  const md = htmlToMarkdown(optimizedHtml);
  if (!md) throw new Error("Nothing to export.");

  const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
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

