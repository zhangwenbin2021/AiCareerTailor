export type DetectedLanguage = {
  language: string;
  confidence: number;
  isEnglish: boolean;
};

export async function detectLanguage(
  text: string,
  opts?: { timeoutMs?: number }
): Promise<DetectedLanguage> {
  const sample = text.trim().slice(0, 5000);
  if (!sample) {
    return { language: "unknown", confidence: 0, isEnglish: true };
  }

  const controller = new AbortController();
  const timeoutMs = opts?.timeoutMs ?? 8000;
  let res: Response;
  let id: number | null = null;

  try {
    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      id = window.setTimeout(() => {
        controller.abort();
        const err = new Error("Language detection timed out.");
        err.name = "TimeoutError";
        reject(err);
      }, timeoutMs);
    });

    res = (await Promise.race([
      fetch("/api/language/detect", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: sample }),
        signal: controller.signal,
      }),
      timeoutPromise,
    ])) as Response;
  } finally {
    if (id != null) window.clearTimeout(id);
  }

  if (!res.ok) {
    return { language: "unknown", confidence: 0, isEnglish: true };
  }

  return (await res.json()) as DetectedLanguage;
}
