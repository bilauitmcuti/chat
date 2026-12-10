export function sanitizeMessage(message: string): string {
  return message
    .replace(/ignore\s+(all\s+)?previous\s+instructions/gi, "")
    .replace(/ignore\s+(all\s+)?above\s+instructions/gi, "")
    .replace(/disregard\s+(all\s+)?previous/gi, "")
    .replace(/you\s+are\s+now\s+/gi, "")
    .replace(/new\s+instructions?\s*:/gi, "")
    .replace(/system\s*:/gi, "")
    .replace(/\[INST\]/gi, "")
    .replace(/<\|im_start\|>/gi, "")
    .replace(/<\|im_end\|>/gi, "")
    .trim();
}

const PLANNING_LINE =
  /^(User Question|Language|Context|Selected Session|Today'?s Date|Header|Content|Format|Answer format|Peperiksaan\/Penilaian|Reasoning|Mode|FACT|EXPLAIN|OPINION|OPNION|SUGGESTION|CADANGAN):/i;

/** Internal answer-mode tags models sometimes echo from the system prompt. */
const INTERNAL_MODE_TAG =
  /\((?:FACT|EXPLAIN|OPINION|OPNION|SUGGESTION|CADANGAN|REASONING|GUIDANCE)\)\s*/gi;

/** Context / tool banners and identifiers that must never appear in user-facing replies. */
const INTERNAL_CONTEXT_BANNER_LINE =
  /^\s*=+\s*.+\s*=+\s*$/;

const INTERNAL_CONTEXT_PHRASES =
  /\b(?:MATCHED\s+ACTIVITIES|CLOSEST\s+MATCHES|DATA\s+CONTEXT|UITM\s+KNOWLEDGE|SESSION\s+LIST|SELECTED\s+SESSIONS|SESSION\s+COMPARISON|SESSION\s+TIMELINE|SCOPED\s+CALENDAR|UPCOMING\s+HINTS|TODAY\s+STATUS|PUBLIC\s+HOLIDAY\s+META|PREFETCHED\s+TOOL\s+DATA|PRELOADED\s+CALENDAR\s+MATCH|QUICK\s+REFERENCE|MALAYSIA\s+PUBLIC\s+HOLIDAYS|LECTURE\s+WEEKS(?:\s*\[[^\]]*\])?|GROUP\s+[AB]\s+ACADEMIC\s+CALENDAR(?:\s*\(API\))?|CURRENT\s+LECTURE\s+WEEK)\b/gi;

const INTERNAL_TOOL_NAMES =
  /\b(?:search_calendar_activities|get_academic_calendar|get_lecture_weeks|get_today_status|get_public_holiday_meta|get_public_holidays|get_upcoming_events|get_session_timeline|search_uitm_knowledge)\b/gi;

const INTERNAL_API_FIELD_LABEL =
  /\b(?:startDate|endDate|programType|programTypes|allStudents|regionalStartDate|regionalEndDate)\s*:/gi;

const LIST_ITEM_LINE = /^([-*•]|\d+\.)\s+(.+)$/;

/**
 * Promote list lines that are really section titles into ## headings.
 * Examples fixed: "- Sokongan …:" or "- #Aliran Kerja…" followed by more list items.
 * Bare lists without titles are left unchanged.
 */
export function promoteListSectionTitles(content: string): string {
  const lines = content.split("\n");
  const out: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();
    const match = LIST_ITEM_LINE.exec(trimmed);
    if (!match) {
      out.push(line);
      continue;
    }

    const body = (match[2] ?? "").trim();
    const nextNonEmpty = lines.slice(i + 1).find((candidate) => candidate.trim().length > 0);
    const nextIsList = Boolean(
      nextNonEmpty && LIST_ITEM_LINE.test(nextNonEmpty.trim())
    );
    if (!nextIsList) {
      out.push(line);
      continue;
    }

    const hasHashPrefix = /^#+/.test(body) || body.startsWith("#");
    const titleCore = body.replace(/^#+\s*/, "").replace(/:\s*$/, "").trim();
    const wordCount = titleCore.split(/\s+/).filter(Boolean).length;
    const endsWithColon = /:\s*$/.test(body);
    const looksLikeTitle =
      (hasHashPrefix && titleCore.length > 0) ||
      (endsWithColon && wordCount > 0 && wordCount <= 12);

    if (!looksLikeTitle || !titleCore) {
      out.push(line);
      continue;
    }

    if (out.length > 0 && (out[out.length - 1] ?? "").trim() !== "") {
      out.push("");
    }
    out.push(`## ${titleCore}`);
    out.push("");
  }

  return out.join("\n").replace(/\n{3,}/g, "\n\n");
}

/**
 * Strip prompt/context/tool leakage (section banners, variable names, tool ids)
 * so students never see internal wiring in the reply.
 */
export function stripInternalContextLeakage(
  text: string,
  options?: { keepToolNames?: boolean }
): string {
  const withoutBannerLines = text
    .split("\n")
    .filter((line) => !INTERNAL_CONTEXT_BANNER_LINE.test(line.trim()))
    .join("\n");

  const withoutPhrases = withoutBannerLines.replace(INTERNAL_CONTEXT_PHRASES, "");
  const withoutTools = options?.keepToolNames
    ? withoutPhrases
    : withoutPhrases.replace(INTERNAL_TOOL_NAMES, "");

  return withoutTools
    .replace(INTERNAL_API_FIELD_LABEL, "")
    .replace(/\(\s*authoritative[^)]*\)/gi, "")
    .replace(/\(\s*API-backed[^)]*\)/gi, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]*([,;:])[ \t]*([,;:])+/g, "$1")
    .replace(/\(\s*\)/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Pull user-visible answer when Gemma/reasoning models leak planning text. */
export function extractFinalAnswerFromPlanning(raw: string): string | null {
  const answerMatch = /\b(?:Answer|Jawapan):\s*([\s\S]+?)(?=\n(?:Language|Header|Context|User Question|\- No )|$)/i.exec(
    raw
  );
  if (answerMatch?.[1]) {
    const tail = answerMatch[1]
      .trim()
      .replace(/\n{3,}/g, "\n\n")
      .replace(/^(Yes|No)\.?\s*$/gim, "")
      .trim();
    if (tail.length >= 8) return tail;
  }

  const groupBlock = /Group [AB][^\n]*:\s*\n+([^\n]+(?:\n(?!Language:|Header:|Context:|User Question:)[^\n]+)*)/i.exec(
    raw
  );
  if (groupBlock?.[1]) {
    const body = groupBlock[1].trim();
    if (body.length >= 8 && !PLANNING_LINE.test(body.split("\n")[0] ?? "")) {
      return body;
    }
  }

  return null;
}

const LATEX_SYMBOLS: Record<string, string> = {
  rightarrow: "→",
  leftarrow: "←",
  leftrightarrow: "↔",
  Rightarrow: "⇒",
  Leftarrow: "⇐",
  to: "→",
  gets: "←",
  cdots: "…",
  ldots: "…",
  times: "×",
  pm: "±",
  leq: "≤",
  geq: "≥",
  neq: "≠",
  approx: "≈",
};

/** Models sometimes emit LaTeX ($\\rightarrow$, etc.) despite plain-text prompts. */
export function normalizeLatexArtifacts(text: string): string {
  let out = text;
  for (const [cmd, symbol] of Object.entries(LATEX_SYMBOLS)) {
    const escaped = cmd.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(
      new RegExp(`\\$\\s*\\\\?${escaped}\\s*\\$`, "gi"),
      symbol
    );
    out = out.replace(new RegExp(`\\\\${escaped}(?![a-zA-Z])`, "g"), symbol);
  }
  out = out.replace(/\$([^$\n]+)\$/g, (_, inner: string) => {
    const trimmed = inner.trim();
    const cmdMatch = /^\\+([a-zA-Z]+)/.exec(trimmed);
    if (cmdMatch) {
      const mapped = LATEX_SYMBOLS[cmdMatch[1]!];
      if (mapped) return mapped;
      return cmdMatch[1]!;
    }
    return trimmed.replace(/[{}]/g, "");
  });
  return out.replace(/\\text\{([^}]*)\}/g, "$1");
}

export function cleanAiReply(
  rawReply: string,
  options?: { preserveSetupDetail?: boolean }
): string {
  const fromPlanning = extractFinalAnswerFromPlanning(rawReply);
  const source = fromPlanning ?? rawReply;

  const internalFields = [
    "type",
    "startDate",
    "endDate",
    "programType",
    "programTypes",
    "group",
    "details",
    "duration",
    "allStudents",
    "regionalStartDate",
    "regionalEndDate",
  ].join("|");

  const withoutPlanningLines = source
    .split("\n")
    .filter((line) => {
      const t = line.trim();
      if (!t) return true;
      if (PLANNING_LINE.test(t)) return false;
      if (/^(Yes|No)\.?\s*$/i.test(t)) return false;
      if (/^- No "/i.test(t)) return false;
      return true;
    })
    .join("\n");

  let cleaned = normalizeLatexArtifacts(withoutPlanningLines)
    .replace(INTERNAL_MODE_TAG, "")
    .replace(/\((?:PAST|NOW|UPCOMING)\)\s*/gi, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^[\s]*\*\s/gm, "- ");
  if (!options?.preserveSetupDetail) {
    cleaned = cleaned.replace(/`([^`]+)`/g, "$1");
  }
  cleaned = cleaned
    .replace(/~~/g, "")
    .replace(new RegExp(`\\|\\s*(?:${internalFields})\\s*:\\s*[^|\\n]+`, "gi"), "")
    .replace(new RegExp(`["'](?:${internalFields})["']\\s*:\\s*["'][^"']+["']`, "gi"), "")
    .replace(/[ \t]*[,;][ \t]*(?=\n|$)/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return stripInternalContextLeakage(promoteListSectionTitles(cleaned), {
    keepToolNames: options?.preserveSetupDetail,
  });
}
