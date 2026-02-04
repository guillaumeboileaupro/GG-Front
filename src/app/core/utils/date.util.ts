type AdvancedPrefs = {
  language: "fr" | "en";
  timezone: "local" | "UTC";
  dateFormat: "dd/mm/yyyy" | "mm/dd/yyyy" | "yyyy-mm-dd";
};

const DEFAULT_PREFS: AdvancedPrefs = {
  language: "fr",
  timezone: "local",
  dateFormat: "dd/mm/yyyy"
};

const SETTINGS_KEY = "pc_settings";

function readPrefs(): AdvancedPrefs {
  try {
    if (typeof localStorage === "undefined") return DEFAULT_PREFS;
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as { advanced?: Partial<AdvancedPrefs> };
    const adv = parsed?.advanced ?? {};
    return {
      language: adv.language === "en" ? "en" : "fr",
      timezone: adv.timezone === "UTC" ? "UTC" : "local",
      dateFormat:
        adv.dateFormat === "mm/dd/yyyy" || adv.dateFormat === "yyyy-mm-dd" ? adv.dateFormat : "dd/mm/yyyy"
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function resolveLocale(language: AdvancedPrefs["language"]) {
  return language === "en" ? "en-US" : "fr-FR";
}

function resolveTimeZone(timezone: AdvancedPrefs["timezone"]) {
  return timezone === "UTC" ? "UTC" : undefined;
}

function getDateParts(date: Date, locale: string, timeZone?: string) {
  const formatter = new Intl.DateTimeFormat(locale, {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = part.value;
  }
  return { year: map["year"], month: map["month"], day: map["day"] };
}

function formatDateWithPrefs(date: Date, prefs: AdvancedPrefs, timeZoneOverride?: string) {
  const locale = resolveLocale(prefs.language);
  const timeZone = timeZoneOverride ?? resolveTimeZone(prefs.timezone);
  const { year, month, day } = getDateParts(date, locale, timeZone);
  switch (prefs.dateFormat) {
    case "mm/dd/yyyy":
      return `${month}/${day}/${year}`;
    case "yyyy-mm-dd":
      return `${year}-${month}-${day}`;
    case "dd/mm/yyyy":
    default:
      return `${day}/${month}/${year}`;
  }
}

export function formatDate(date: string | Date) {
  const d = typeof date === "string" ? new Date(date) : date;
  const prefs = readPrefs();
  return formatDateWithPrefs(d, prefs);
}

export function formatDateTime(date: string | Date) {
  const d = typeof date === "string" ? new Date(date) : date;
  const prefs = readPrefs();
  const locale = resolveLocale(prefs.language);
  const timeZone = resolveTimeZone(prefs.timezone);
  const datePart = formatDateWithPrefs(d, prefs, timeZone);
  const timePart = new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: "2-digit",
    minute: "2-digit"
  }).format(d);
  return `${datePart} ${timePart}`;
}

export function formatDateTimeFull(date: string | Date) {
  const d = typeof date === "string" ? new Date(date) : date;
  const prefs = readPrefs();
  const locale = resolveLocale(prefs.language);
  const timeZone = resolveTimeZone(prefs.timezone);
  const datePart = formatDateWithPrefs(d, prefs, timeZone);
  const timePart = new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: prefs.language === "en"
  }).format(d);
  return `${datePart} ${timePart}`;
}

export function formatDateTimeFullWithZone(date: string | Date, timeZone: string) {
  const d = typeof date === "string" ? new Date(date) : date;
  const prefs = readPrefs();
  const locale = resolveLocale(prefs.language);
  try {
    const datePart = formatDateWithPrefs(d, prefs, timeZone);
    const timePart = new Intl.DateTimeFormat(locale, {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: prefs.language === "en"
    }).format(d);
    return `${datePart} ${timePart}`;
  } catch {
    return formatDateTimeFull(d);
  }
}

export function formatTime(date: string | Date) {
  const d = typeof date === "string" ? new Date(date) : date;
  const prefs = readPrefs();
  const locale = resolveLocale(prefs.language);
  const timeZone = resolveTimeZone(prefs.timezone);
  return new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: "2-digit",
    minute: "2-digit"
  }).format(d);
}
