export type ExtractedResumeMeta = {
  name: string | null;
  targetRole: string | null;
};

function cleanForFilename(input: string) {
  return input
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, " ")
    .replace(/\s/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function firstNonEmptyLines(text: string, limit = 8) {
  return text
    .split(/\r?\n/g)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, limit);
}

export function extractResumeMeta(resumeText: string): ExtractedResumeMeta {
  const lines = firstNonEmptyLines(resumeText);
  const joinedTop = lines.join(" ");

  const nameFromLabel = resumeText.match(/(?:^|\n)\s*name\s*:\s*([^\n]{2,60})/i)?.[1];
  const topLine = lines[0] ?? "";

  const maybeName = cleanCandidateName(nameFromLabel ?? topLine);
  const name = maybeName ? cleanForFilename(maybeName) : null;

  const roleFromLabel =
    resumeText.match(
      /(?:^|\n)\s*(?:target\s*role|desired\s*role|target\s*title|desired\s*title|job\s*title|title)\s*:\s*([^\n]{2,80})/i
    )?.[1] ?? null;

  const roleFromHeadline = guessRoleFromHeadline(joinedTop);
  const targetRoleRaw = roleFromLabel ?? roleFromHeadline;
  const targetRole = targetRoleRaw ? cleanForFilename(targetRoleRaw) : null;

  return { name: name || null, targetRole: targetRole || null };
}

function cleanCandidateName(line: string) {
  const s = line.trim();
  if (!s) return null;
  if (s.length > 60) return null;
  if (/\d/.test(s)) return null;
  if (/@|https?:\/\//i.test(s)) return null;
  if (/(resume|curriculum|vitae|cv)/i.test(s)) return null;
  // Keep letters, spaces, hyphens, apostrophes.
  const cleaned = s.replace(/[^A-Za-z\s'-]/g, "").replace(/\s+/g, " ").trim();
  const words = cleaned.split(" ").filter(Boolean);
  if (words.length < 2 || words.length > 5) return null;
  return cleaned;
}

function guessRoleFromHeadline(text: string) {
  // Look for common role words near the top of the resume.
  const roleWords =
    /(software|frontend|front-end|backend|back-end|full[-\s]?stack|data|machine learning|ml|devops|product|project|program|qa|test|security|cloud)\s+(engineer|developer|scientist|manager|lead|analyst|architect)/i;
  const m = text.match(roleWords);
  if (m) return m[0];

  const simpler =
    /(engineer|developer|designer|scientist|manager|analyst|architect|consultant)/i;
  const m2 = text.match(simpler);
  if (m2) return m2[0];
  return null;
}
