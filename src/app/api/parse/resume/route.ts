import { NextRequest } from "next/server";

function getFileExtension(name: string) {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : "";
}

function looksEncryptedOrPassword(errorMessage: string) {
  const msg = errorMessage.toLowerCase();
  return (
    msg.includes("password") ||
    msg.includes("encrypted") ||
    msg.includes("encryption") ||
    msg.includes("security") ||
    msg.includes("invalid pdf structure")
  );
}

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    return Response.json(
      { ok: false, error: "PARSE_FAILED", message: "Missing file." },
      { status: 400 }
    );
  }

  const ext = getFileExtension(file.name);
  const mime = file.type;
  const isPdf = mime === "application/pdf" || ext === "pdf";
  const isDocx =
    mime ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    ext === "docx";

  if (!isPdf && !isDocx) {
    return Response.json(
      {
        ok: false,
        error: "UNSUPPORTED_TYPE",
        message: "Only .pdf and .docx files are supported.",
      },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    let text = "";
    if (isPdf) {
      const imported = await import("pdf-parse");
      const pdfParse: any = (imported as any).default ?? imported;
      const result = await pdfParse(buffer);
      text = (result?.text ?? "").toString();
    } else {
      const mammoth = await import("mammoth");
      const result = await mammoth.extractRawText({ buffer });
      text = (result?.value ?? "").toString();
    }

    const normalized = text.replace(/\r\n/g, "\n").replace(/\n{4,}/g, "\n\n\n").trim();
    if (normalized.length < 80) {
      return Response.json({
        ok: false,
        error: "SCANNED_OR_EMPTY",
        message:
          "File appears scanned, encrypted, or contains little extractable text.",
        needsClientFallback: true,
      });
    }

    return Response.json({ ok: true, text: normalized });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to parse file.";
    const needsClientFallback = true;

    return Response.json(
      {
        ok: false,
        error: "PARSE_FAILED",
        message,
        needsClientFallback,
      },
      { status: 200 }
    );
  }
}
