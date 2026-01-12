function detect(text: string) {
  // Use eval(require) so bundlers don't try to statically analyze langdetect's dynamic requires.
  // eslint-disable-next-line no-eval
  const nodeRequire = eval("require") as (id: string) => any;
  const langdetect = nodeRequire("langdetect") as { detect: (t: string) => any };

  const results = langdetect.detect(text) as Array<{ lang: string; prob: number }>;

  const best = results?.[0];
  const language = best?.lang ?? "unknown";
  const confidence = typeof best?.prob === "number" ? best.prob : 0;
  const isEnglish = language === "en" || language === "eng";

  return { language, confidence, isEnglish };
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as null | { text?: string };
  const text = body?.text?.toString() ?? "";
  const sample = text.trim().slice(0, 5000);

  if (!sample) {
    return Response.json({ language: "unknown", confidence: 0, isEnglish: true });
  }

  try {
    return Response.json(detect(sample));
  } catch {
    return Response.json({ language: "unknown", confidence: 0, isEnglish: true });
  }
}
