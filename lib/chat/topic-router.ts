/**
 * Classify user questions into API-backed topics without using activity-title
 * words as hard filters (e.g. "cuti" in an official event name).
 */

export type ChatTopic =
  | "academic_calendar"
  | "lecture_weeks"
  | "public_holiday"
  | "uitm_general"
  | "mcp_server";

export interface TopicRouteResult {
  topics: ChatTopic[];
  /** User message likely names a specific calendar row — skip keyword intent filter. */
  hasNamedActivity: boolean;
}

const LECTURE_WEEK_PHRASES = [
  "minggu kuliah",
  "lecture week",
  "lecture weeks",
  "week berapa",
  "minggu berapa",
  "minggu ke-",
  "minggu ke ",
  "week 1",
  "week 14",
  "minggu 1",
  "minggu 14",
  "senarai minggu",
  "list of weeks",
  "berapa minggu kuliah",
  "how many lecture weeks",
  "how many weeks",
  "current week",
  "minggu sekarang",
];

const PUBLIC_HOLIDAY_PHRASES = [
  "public holiday",
  "public holidays",
  "cuti umum",
  "cuti awam",
  "cuti kebangsaan",
  "cuti negeri",
  "hari kelepasan",
  "kelepasan am",
  "malaysia holiday",
  "state holiday",
  "cuti pada",
  "holiday in",
  "holiday on",
];

const ACADEMIC_BREAK_PHRASES = [
  "cuti semester",
  "semester break",
  "break semester",
  "cuti pertengahan",
  "mid-semester break",
  "study week",
  "minggu ulangkaji",
];

const UITM_GENERAL_PHRASES = [
  "kampus",
  "campus",
  "fakulti",
  "faculty",
  "faculties",
  "admission",
  "intake",
  "syarat kemasukan",
  "requirement",
  "scholarship",
  "biasiswa",
  "course detail",
  "course code",
  "subjek",
  "portal",
  "student portal",
  "istudent",
  "yuran pengajian",
  "yuran kolej",
  "tuition",
  "hostel fee",
  "college fee",
  "berapa yuran",
  "gred",
  "grade",
  "cgpa",
  "dean",
  "naib canselor",
];

const ACADEMIC_CALENDAR_PHRASES = [
  "bila",
  "when",
  "tarikh",
  "date",
  "jadual",
  "schedule",
  "calendar",
  "kalendar",
  "semester",
  "sesi",
  "session",
  "pendaftaran",
  "registration",
  "peperiksaan",
  "exam",
  "examination",
  "kuliah",
  "lecture",
  "cuti semester",
  "cuti pertengahan",
  "mid-semester",
  "minggu ulangkaji",
  "revision",
  "gugur taraf",
  "yuran",
  "fee",
  "deferment",
  "penangguhan",
  "gt",
  "rpgt",
  "group a",
  "group b",
  "kumpulan",
];

function includesAny(lower: string, phrases: string[]): boolean {
  return phrases.some((p) => lower.includes(p));
}

/** Lecture-week topic: phrase-based, not bare "kuliah" inside an activity title. */
export function messageAsksLectureWeeks(message: string): boolean {
  const lower = message.toLowerCase();
  if (includesAny(lower, LECTURE_WEEK_PHRASES)) return true;
  if (/\b(minggu|week)s?\s*\d+\s*(-|to|hingga|sehingga|sampai)\s*\d+\b/i.test(lower)) {
    return true;
  }
  return false;
}

export function messageAsksPublicHoliday(message: string): boolean {
  const lower = message.toLowerCase();
  const hasAcademicBreakPhrase = includesAny(lower, ACADEMIC_BREAK_PHRASES);
  const hasPublicHolidayScope = /\b(malaysia|negeri|state|umum|awam|johor|selangor|sabah|sarawak|kedah|kelantan|terengganu|kl|kuala lumpur)\b/.test(
    lower
  );

  if (hasAcademicBreakPhrase && !hasPublicHolidayScope) return false;
  if (includesAny(lower, PUBLIC_HOLIDAY_PHRASES)) return true;
  if (/\b(cuti|holiday)\b/.test(lower) && hasPublicHolidayScope) {
    return true;
  }
  return false;
}

export function messageAsksUitmGeneral(message: string): boolean {
  const lower = message.toLowerCase();
  return includesAny(lower, UITM_GENERAL_PHRASES);
}

/** Bila UiTM Cuti MCP server or Claude plugin — not a calendar-date question. */
export function messageAsksMcpDocs(message: string): boolean {
  const lower = message.toLowerCase();
  if (/\bmcp\b/.test(lower)) return true;
  if (lower.includes("model context protocol")) return true;
  if (lower.includes("mcp.bilauitmcuti")) return true;
  if (lower.includes("claude plugin")) return true;
  return false;
}

/** A later message that should leave an MCP thread for calendar or UiTM info. */
export function messageLeavesMcpDocs(message: string): boolean {
  if (messageAsksMcpDocs(message)) return false;
  return (
    messageAsksPublicHoliday(message) ||
    messageAsksLectureWeeks(message) ||
    messageAsksUitmGeneral(message) ||
    messageAsksDayStatus(message) ||
    messageAsksAcademicCalendar(message)
  );
}

/**
 * Keep MCP questions on the docs page. Clef and follow-ups must not add the calendar back.
 */
export function finalizeMcpDocsRoute(
  message: string,
  route: TopicRouteResult,
  carriedTopics: readonly ChatTopic[] = []
): TopicRouteResult {
  if (messageAsksMcpDocs(message)) {
    return { topics: ["mcp_server"], hasNamedActivity: false };
  }
  const staysOnMcp =
    carriedTopics.includes("mcp_server") &&
    route.topics.includes("mcp_server") &&
    !messageLeavesMcpDocs(message);
  if (staysOnMcp) {
    return { topics: ["mcp_server"], hasNamedActivity: false };
  }
  if (route.topics.includes("mcp_server") && messageLeavesMcpDocs(message)) {
    const topics = route.topics.filter((topic) => topic !== "mcp_server");
    return {
      topics: topics.length > 0 ? topics : ["academic_calendar"],
      hasNamedActivity: route.hasNamedActivity,
    };
  }
  return route;
}

export function messageAsksAcademicCalendar(message: string): boolean {
  const lower = message.toLowerCase();
  if (includesAny(lower, ACADEMIC_CALENDAR_PHRASES)) return true;
  if (/\b(bila|when|tarikh|date)\b/i.test(lower)) return true;
  return false;
}

const DAY_STATUS_PHRASES = [
  "ada kelas",
  "class today",
  "is there class",
  "status hari ini",
  "status hari",
  "cuti ke hari",
  "cuti ke hari ni",
  "cuti hari ni",
  "hari ni cuti",
  "today class",
  "kelas hari ini",
  "kelas esok",
  "class tomorrow",
  "what kind of day",
  "jenis hari",
];

/** Day-status / “is there class” questions — prefer get_today_status. */
export function messageAsksDayStatus(message: string): boolean {
  const lower = message.toLowerCase();
  if (includesAny(lower, DAY_STATUS_PHRASES)) return true;
  if (
    /\b(ada|is there|any)\b/.test(lower) &&
    /\b(kelas|class|kuliah)\b/.test(lower) &&
    /\b(hari ini|today|esok|besok|tomorrow|semalam|yesterday)\b/.test(lower)
  ) {
    return true;
  }
  if (
    /\b(cuti|break|off)\b/.test(lower) &&
    /\b(hari ini|today|esok|besok|tomorrow)\b/.test(lower) &&
    !messageAsksPublicHoliday(message) &&
    !includesAny(lower, ACADEMIC_BREAK_PHRASES)
  ) {
    return true;
  }
  return false;
}

/**
 * Route a user message to one or more topics. Default for ambiguous UiTM chat
 * is academic calendar when program/session context exists.
 * Minimal chitchat (hi/hey/test) gets no calendar topic so models do not dump schedules.
 */
export function routeChatTopics(
  message: string,
  hasNamedActivity: boolean,
  options?: { isMinimalTurn?: boolean }
): TopicRouteResult {
  if (messageAsksMcpDocs(message)) {
    return { topics: ["mcp_server"], hasNamedActivity: false };
  }

  if (options?.isMinimalTurn === true && !hasNamedActivity) {
    return { topics: [], hasNamedActivity: false };
  }

  const topics = new Set<ChatTopic>();

  const wantsLecture = messageAsksLectureWeeks(message);
  const wantsHoliday = messageAsksPublicHoliday(message);
  const wantsGeneral = messageAsksUitmGeneral(message);
  const wantsDayStatus = messageAsksDayStatus(message);
  const wantsAcademic =
    hasNamedActivity ||
    wantsDayStatus ||
    messageAsksAcademicCalendar(message) ||
    (!wantsLecture && !wantsHoliday && !wantsGeneral);

  if (wantsAcademic) topics.add("academic_calendar");
  if (wantsLecture) topics.add("lecture_weeks");
  if (wantsHoliday) topics.add("public_holiday");
  if (wantsGeneral) topics.add("uitm_general");

  if (topics.size === 0) {
    topics.add("academic_calendar");
  }

  return {
    topics: [...topics],
    hasNamedActivity,
  };
}

/** True when user asks for next/upcoming event without naming a specific activity. */
export function messageAsksNextUpcomingEvent(message: string): boolean {
  const lower = message.toLowerCase();
  if (/\b(next|upcoming|seterusnya|akan datang|lepas ni|yang akan datang)\b/.test(lower)) {
    return true;
  }
  if (/\b(bila|when)\b/.test(lower) && /\b(cuti|break|exam|peperiksaan|holiday)\b/.test(lower)) {
    if (!/\b(pendaftaran|registration|peperiksaan akhir|cuti semester|cuti pertengahan)\b/i.test(lower)) {
      return true;
    }
  }
  return false;
}
