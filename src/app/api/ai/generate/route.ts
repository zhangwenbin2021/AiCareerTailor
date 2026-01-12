import { NextRequest } from "next/server";

type GenerateRequestBody = {
  resumeText?: string;
  jdText?: string;
};

type ProgressEvent = { percent: number; label: string };

function sse(event: string, data: unknown) {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

function normalizeWhitespace(text: string) {
  return text.replace(/\r\n/g, "\n").replace(/\n{4,}/g, "\n\n\n").trim();
}

function minTextLength(text: string) {
  // Chinese/Japanese text is more information-dense per character; keep minimum lower than English.
  const hasHan = /[\p{Script=Han}]/u.test(text);
  return hasHan ? 10 : 30;
}

function extractKeywords(text: string) {
  const stopEn = new Set([
    "the",
    "and",
    "for",
    "with",
    "you",
    "your",
    "are",
    "our",
    "this",
    "that",
    "from",
    "will",
    "have",
    "has",
    "not",
    "but",
    "all",
    "any",
    "can",
    "able",
    "work",
    "team",
    "teams",
    "role",
    "year",
    "years",
    "experience",
    "responsibilities",
    "requirements",
    "preferred",
  ]);

  const enWords = (text.match(/[A-Za-z][A-Za-z0-9+.-]{2,}/g) ?? [])
    .map((w) => w.toLowerCase())
    .filter((w) => !stopEn.has(w));

  const stopHan = new Set([
    "我们",
    "公司",
    "岗位",
    "工作",
    "职责",
    "要求",
    "负责",
    "参与",
    "相关",
    "以上",
    "以及",
    "能力",
    "经验",
    "优先",
    "熟悉",
    "具备",
  ]);

  const hanSeqs = text.match(/[\p{Script=Han}]{2,}/gu) ?? [];
  const hanTokens: string[] = [];
  for (const seq of hanSeqs) {
    const s = seq.trim();
    if (!s) continue;
    if (s.length <= 6) {
      if (!stopHan.has(s)) hanTokens.push(s);
      continue;
    }

    // Use 2-4 char n-grams to get meaningful keywords without a tokenizer dependency.
    for (let n = 2; n <= 4; n++) {
      for (let i = 0; i + n <= s.length; i++) {
        const token = s.slice(i, i + n);
        if (stopHan.has(token)) continue;
        hanTokens.push(token);
      }
    }
  }

  const words = [...enWords, ...hanTokens];

  const freq = new Map<string, number>();
  for (const w of words) freq.set(w, (freq.get(w) ?? 0) + 1);

  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([w]) => w);
}

function includesKeyword(text: string, keyword: string) {
  const isAscii = /[A-Za-z]/.test(keyword);
  if (isAscii) return text.toLowerCase().includes(keyword.toLowerCase());
  return text.includes(keyword);
}

function computeMatchReport(jdText: string, optimizedText: string) {
  const jdKeywords = extractKeywords(jdText);
  if (jdKeywords.length === 0) {
    return { matchScore: 50, missingCore: [], missingBonus: [] };
  }
  const missingCore = jdKeywords.slice(0, 8).filter((k) => !includesKeyword(optimizedText, k));
  const missingBonus = jdKeywords.slice(8, 16).filter((k) => !includesKeyword(optimizedText, k));

  const matchScore = Math.max(
    5,
    Math.min(
      99,
      Math.round(
        (1 - (missingCore.length + 0.5 * missingBonus.length) / Math.max(10, jdKeywords.length)) *
          100
      )
    )
  );

  return { matchScore, missingCore, missingBonus };
}

function assertConfigured() {
  const apiKey = process.env.OPENROUTER_API_KEY ?? "";
  if (!apiKey) throw new Error("Missing OPENROUTER_API_KEY.");
  return apiKey;
}

async function* openRouterStreamTokens(args: {
  model: string;
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
}) {
  const apiKey = assertConfigured();

  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };

  const referer = process.env.OPENROUTER_SITE_URL ?? "";
  const title = process.env.OPENROUTER_SITE_NAME ?? "";
  if (referer) headers["HTTP-Referer"] = referer;
  if (title) headers["X-Title"] = title;

  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: args.model,
      stream: true,
      messages: args.messages,
    }),
  });

  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `OpenRouter error (${res.status}).`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    buffer = buffer.replace(/\r\n/g, "\n");
    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? "";

    for (const part of parts) {
      const line = part
        .split("\n")
        .map((l) => l.trim())
        .find((l) => l.startsWith("data: "));
      if (!line) continue;
      const data = line.slice("data: ".length).trim();
      if (data === "[DONE]") return;
      try {
        const json = JSON.parse(data) as any;
        const delta = json?.choices?.[0]?.delta;
        const token =
          delta?.content ??
          delta?.reasoning ??
          json?.choices?.[0]?.message?.content ??
          json?.choices?.[0]?.text;
        if (typeof token === "string" && token.length) {
          yield token;
        }
      } catch {
        // ignore malformed chunks
      }
    }
  }
}

async function collectStreamText(args: {
  model: string;
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
}) {
  let out = "";
  for await (const token of openRouterStreamTokens(args)) out += token;
  return out;
}

function streamTextAsTokens(send: (event: string, data: unknown) => void, event: string, text: string) {
  const chunkSize = 600;
  for (let i = 0; i < text.length; i += chunkSize) {
    send(event, { token: text.slice(i, i + chunkSize) });
  }
}

export async function POST(req: NextRequest) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(sse(event, data)));
      };

      try {
        const body = (await req.json().catch(() => null)) as GenerateRequestBody | null;
        const resumeText = normalizeWhitespace(body?.resumeText?.toString() ?? "");
        const jdText = normalizeWhitespace(body?.jdText?.toString() ?? "");

        if (!resumeText) throw new Error("Resume text is required.");
        if (!jdText) throw new Error("Job description is required.");

        const resumeMin = minTextLength(resumeText);
        const jdMin = minTextLength(jdText);
        if (resumeText.length < resumeMin) {
          throw new Error(`Resume text is too short (min ${resumeMin} characters).`);
        }
        if (jdText.length < jdMin) {
          throw new Error(`Job description is too short (min ${jdMin} characters).`);
        }

        const model = "deepseek/deepseek-r1-0528:free";

        send("progress", { percent: 10, label: "10%: Extracting Keywords" } satisfies ProgressEvent);

        // Resume optimization (ATS-friendly Markdown).
        send("progress", { percent: 25, label: "25%: Optimizing Resume" } satisfies ProgressEvent);
        const resumeSystem =
          "You are an expert ATS resume writer. Output MUST be plain Markdown only (no code fences). " +
          "Single-column, no tables, no images, no emojis, no fancy formatting. Keep bullets simple. " +
          "CRITICAL: Preserve ALL factual content from the original resume. Do NOT remove roles, employers, dates, projects, certifications, skills, or bullets. " +
          "You may rephrase for clarity and ATS, but keep the structure and length roughly similar (do not summarize). " +
          "If something is unclear, keep it instead of deleting. Do not invent employers, dates, or degrees. " +
          "Incorporate relevant JD keywords naturally by editing existing bullets and adding at most 1–2 extra bullets per role when truly supported by the original resume.";
        const resumeUser =
          `JOB DESCRIPTION:\n${jdText}\n\n` +
          `ORIGINAL RESUME:\n${resumeText}\n\n` +
          "TASK: Produce an ATS-optimized resume in Markdown, in the same language as the original resume. Preserve ALL factual content.";

        const minResumeChars = Math.max(300, Math.floor(resumeText.length * 0.6));

        let optimizedResumeMd = normalizeWhitespace(
          await collectStreamText({
            model,
            messages: [
              { role: "system", content: resumeSystem },
              { role: "user", content: resumeUser },
            ],
          })
        );

        if (!optimizedResumeMd) throw new Error("Model returned empty optimized resume.");

        if (optimizedResumeMd.length < minResumeChars) {
          send("progress", {
            percent: 35,
            label: `35%: Resume too short, retrying (min ${minResumeChars} chars)`,
          } satisfies ProgressEvent);

          const retrySystem =
            resumeSystem +
            " IMPORTANT: Your previous output was too short. Do NOT summarize. Expand to include every role and bullet from the original resume.";
          const retryUser =
            `JOB DESCRIPTION:\n${jdText}\n\n` +
            `ORIGINAL RESUME:\n${resumeText}\n\n` +
            `YOUR PREVIOUS OUTPUT (TOO SHORT):\n${optimizedResumeMd}\n\n` +
            `TASK: Rewrite the resume again in Markdown. It MUST be at least ${minResumeChars} characters and preserve ALL factual content.`;

          optimizedResumeMd = normalizeWhitespace(
            await collectStreamText({
              model,
              messages: [
                { role: "system", content: retrySystem },
                { role: "user", content: retryUser },
              ],
            })
          );

          if (!optimizedResumeMd) throw new Error("Model returned empty optimized resume.");
          if (optimizedResumeMd.length < minResumeChars) {
            throw new Error(
              `Optimized resume still too short (got ${optimizedResumeMd.length}, need ${minResumeChars}).`
            );
          }
        }

        streamTextAsTokens(send, "resume_token", optimizedResumeMd);

        // Cover letter generation (Markdown).
        send("progress", { percent: 75, label: "75%: Generating Cover Letter" } satisfies ProgressEvent);
        const coverSystem =
          "You are an expert career coach. Output MUST be plain Markdown only (no code fences). " +
          "Write a concise, professional cover letter. No tables, no images. Avoid overly flowery language.";
        const coverUser =
          `JOB DESCRIPTION:\n${jdText}\n\n` +
          `OPTIMIZED RESUME (for reference):\n${optimizedResumeMd}\n\n` +
          "TASK: Write a tailored cover letter in Markdown (3-5 short paragraphs).";

        let coverLetterMd = "";
        for await (const token of openRouterStreamTokens({
          model,
          messages: [
            { role: "system", content: coverSystem },
            { role: "user", content: coverUser },
          ],
        })) {
          coverLetterMd += token;
          send("cover_token", { token });
        }
        coverLetterMd = normalizeWhitespace(coverLetterMd);
        if (!coverLetterMd) throw new Error("Model returned empty cover letter.");

        send("progress", { percent: 90, label: "90%: Building Match Report" } satisfies ProgressEvent);
        const report = computeMatchReport(jdText, `${optimizedResumeMd}\n${coverLetterMd}`);

        send("progress", { percent: 100, label: "100%: Finalizing" } satisfies ProgressEvent);
        send("done", {
          optimizedResumeMarkdown: optimizedResumeMd,
          coverLetterMarkdown: coverLetterMd,
          matchScore: report.matchScore,
          missingCoreKeywords: report.missingCore,
          missingBonusKeywords: report.missingBonus,
        });
      } catch (e) {
        send("error", { message: e instanceof Error ? e.message : "Generation failed." });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
