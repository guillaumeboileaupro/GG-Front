import { CvEducationDto, CvExperienceDto, CvPublicationDto, CvSkillDto } from "personal-cloud-shared";

/**
 * CV data-source policy:
 * - LinkedIn and ResearchGate URL analysis is best-effort server-side on public data.
 * - Guided/manual import parses only user-provided files/text.
 * - Official/public APIs (GitHub, ORCID, HAL) can be used for automated enrichment.
 */

export const MAX_GUIDED_IMPORT_FILE_BYTES = 5 * 1024 * 1024;

type ParsedTextSource = {
  name: string;
  text: string;
};

type ParserJsonPrimitive = string | number | boolean | null;
type ParserJsonValue = ParserJsonPrimitive | { [key: string]: ParserJsonValue } | ParserJsonValue[];
type ParserJsonRecord = { [key: string]: ParserJsonValue };

export type GuidedLinkedinPreview = {
  linkedinUrl?: string;
  headline?: string;
  affiliation?: string;
  experiences: CvExperienceDto[];
  education: CvEducationDto[];
  skills: CvSkillDto[];
  warnings: string[];
};

export type GuidedResearchGatePreview = {
  researchGateUrl?: string;
  publications: CvPublicationDto[];
  projects: CvPublicationDto[];
  warnings: string[];
};

const stripHtml = (value: string): string =>
  (value || "")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\r/g, "\n")
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .trim();

const normalize = (value: string): string =>
  (value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const trim = (value: ParserJsonValue | undefined): string => String(value || "").trim();

const pickField = (row: Record<string, string>, candidates: string[]): string => {
  for (const key of candidates) {
    const normalizedCandidate = normalize(key);
    for (const [rowKey, value] of Object.entries(row)) {
      if (normalize(rowKey) === normalizedCandidate && trim(value)) {
        return trim(value);
      }
    }
  }
  return "";
};

const extractYear = (value: string): string => {
  const match = trim(value).match(/\b(19|20)\d{2}\b/);
  return match?.[0] || trim(value);
};

const dedupeBy = <T>(items: T[], keyFn: (item: T) => string): T[] => {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const key = keyFn(item).toLowerCase().trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
};

const parseCsvRows = (raw: string): Record<string, string>[] => {
  const text = String(raw || "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  if (!text.trim()) return [];

  const rows: string[][] = [];
  let current = "";
  let row: string[] = [];
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (ch === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (!inQuotes && ch === ',') {
      row.push(current);
      current = "";
      continue;
    }

    if (!inQuotes && ch === '\n') {
      row.push(current);
      rows.push(row);
      row = [];
      current = "";
      continue;
    }

    current += ch;
  }

  row.push(current);
  if (row.some((cell) => trim(cell))) {
    rows.push(row);
  }

  if (!rows.length) return [];

  const headers = rows[0].map((header) => trim(header));
  const items: Record<string, string>[] = [];

  for (let i = 1; i < rows.length; i += 1) {
    const values = rows[i];
    const record: Record<string, string> = {};
    headers.forEach((header, idx) => {
      if (!header) return;
      record[header] = trim(values[idx] || "");
    });
    if (Object.values(record).some(Boolean)) {
      items.push(record);
    }
  }

  return items;
};

const parseJsonMaybe = (raw: string): ParserJsonValue | null => {
  const text = trim(raw);
  if (!text) return null;
  if (!text.startsWith("{") && !text.startsWith("[")) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

const toExperience = (input: {
  title?: string;
  organization?: string;
  startDate?: string;
  endDate?: string;
  description?: string;
}): CvExperienceDto | null => {
  const title = trim(input.title);
  if (!title) return null;
  return {
    title,
    organization: trim(input.organization) || undefined,
    startDate: trim(input.startDate) || undefined,
    endDate: trim(input.endDate) || undefined,
    description: trim(input.description) || undefined,
    source: "linkedin"
  };
};

const toEducation = (input: {
  degree?: string;
  institution?: string;
  year?: string;
}): CvEducationDto | null => {
  const degree = trim(input.degree);
  if (!degree) return null;
  return {
    degree,
    institution: trim(input.institution) || undefined,
    year: trim(input.year) || undefined,
    source: "linkedin"
  };
};

const toSkill = (input: { name?: string; level?: string }): CvSkillDto | null => {
  const name = trim(input.name);
  if (!name) return null;
  return {
    name,
    level: trim(input.level) || undefined,
    source: "linkedin"
  };
};

const toPublication = (
  input: {
    title?: string;
    venue?: string;
    year?: string;
    doi?: string;
    url?: string;
  },
  source: "rg" = "rg"
): CvPublicationDto | null => {
  const title = trim(input.title);
  if (!title) return null;
  return {
    title,
    venue: trim(input.venue) || undefined,
    year: trim(input.year) || undefined,
    doi: trim(input.doi) || undefined,
    url: trim(input.url) || undefined,
    source
  };
};

const extractLinkedinUrl = (raw: string): string => {
  const match = String(raw || "").match(/https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/[A-Za-z0-9\-_/%.?=&]+/i);
  return trim(match?.[0]);
};

const extractResearchGateUrl = (raw: string): string => {
  const match = String(raw || "").match(/https?:\/\/(?:www\.)?researchgate\.net\/[A-Za-z0-9\-_/%.?=&]+/i);
  return trim(match?.[0]);
};

const parseLinkedinCsv = (
  source: ParsedTextSource,
  result: GuidedLinkedinPreview
): void => {
  const rows = parseCsvRows(source.text);
  if (!rows.length) return;

  const fileKey = normalize(source.name);
  const headers = Object.keys(rows[0] || {}).map((header) => normalize(header));

  const looksLikeExperience =
    fileKey.includes("position") ||
    fileKey.includes("experience") ||
    headers.includes("company name") ||
    headers.includes("organization") ||
    headers.includes("title");

  const looksLikeEducation =
    fileKey.includes("education") ||
    headers.includes("school name") ||
    headers.includes("degree name") ||
    headers.includes("institution");

  const looksLikeSkills =
    fileKey.includes("skill") ||
    headers.includes("skill name") ||
    (headers.includes("name") && headers.length <= 3);

  if (looksLikeExperience) {
    for (const row of rows) {
      const item = toExperience({
        title: pickField(row, ["title", "position", "job title", "role"]),
        organization: pickField(row, ["company name", "organization", "company", "employer"]),
        startDate: pickField(row, ["started on", "start date", "from"]),
        endDate: pickField(row, ["finished on", "end date", "to"]),
        description: pickField(row, ["description", "notes", "summary"])
      });
      if (item) result.experiences.push(item);
    }
  }

  if (looksLikeEducation) {
    for (const row of rows) {
      const degree =
        pickField(row, ["degree name", "degree", "field of study"]) || pickField(row, ["program", "title"]);
      const item = toEducation({
        degree,
        institution: pickField(row, ["school name", "institution", "university", "school"]),
        year: extractYear(
          pickField(row, ["end date", "finished on", "year", "graduation date"]) ||
            pickField(row, ["start date", "started on"])
        )
      });
      if (item) result.education.push(item);
    }
  }

  if (looksLikeSkills) {
    for (const row of rows) {
      const item = toSkill({
        name: pickField(row, ["name", "skill", "skill name"]),
        level: pickField(row, ["level", "proficiency"])
      });
      if (item) result.skills.push(item);
    }
  }
};

const parseLinkedinJson = (
  sourceText: string,
  result: GuidedLinkedinPreview
): boolean => {
  const payload = parseJsonMaybe(sourceText);
  if (!payload) return false;

  const asRecord = (value: ParserJsonValue | null | undefined): ParserJsonRecord =>
    value && typeof value === "object" && !Array.isArray(value) ? (value as ParserJsonRecord) : {};

  const root = asRecord(payload);
  const experiences = Array.isArray(root["experiences"])
    ? root["experiences"]
    : Array.isArray(root["experience"])
      ? root["experience"]
      : [];
  const education = Array.isArray(root["education"])
    ? root["education"]
    : Array.isArray(root["schools"])
      ? root["schools"]
      : [];
  const skills = Array.isArray(root["skills"])
    ? root["skills"]
    : Array.isArray(root["skill"])
      ? root["skill"]
      : [];

  if (typeof root["linkedinUrl"] === "string" && !result.linkedinUrl) {
    result.linkedinUrl = trim(root["linkedinUrl"]);
  }
  if (typeof root["headline"] === "string" && !result.headline) {
    result.headline = trim(root["headline"]);
  }
  if (typeof root["affiliation"] === "string" && !result.affiliation) {
    result.affiliation = trim(root["affiliation"]);
  }

  for (const raw of experiences) {
    const item = toExperience({
      title: trim((raw as ParserJsonRecord)?.["title"]),
      organization:
        trim((raw as ParserJsonRecord)?.["organization"]) ||
        trim((raw as ParserJsonRecord)?.["company"]),
      startDate: trim((raw as ParserJsonRecord)?.["startDate"]),
      endDate: trim((raw as ParserJsonRecord)?.["endDate"]),
      description: trim((raw as ParserJsonRecord)?.["description"])
    });
    if (item) result.experiences.push(item);
  }

  for (const raw of education) {
    const item = toEducation({
      degree: trim((raw as ParserJsonRecord)?.["degree"]),
      institution: trim((raw as ParserJsonRecord)?.["institution"]),
      year: trim((raw as ParserJsonRecord)?.["year"])
    });
    if (item) result.education.push(item);
  }

  for (const raw of skills) {
    const item = toSkill({
      name: trim((raw as ParserJsonRecord)?.["name"]),
      level: trim((raw as ParserJsonRecord)?.["level"])
    });
    if (item) result.skills.push(item);
  }

  return true;
};

const parseLinkedinTextHeuristic = (sourceText: string, result: GuidedLinkedinPreview): void => {
  const text = stripHtml(sourceText);
  if (!text) return;

  if (!result.linkedinUrl) {
    result.linkedinUrl = extractLinkedinUrl(sourceText) || result.linkedinUrl;
  }

  const lines = text
    .split(/\n|\r/)
    .map((line) => line.trim())
    .filter(Boolean);

  let section: "experience" | "education" | "skills" | null = null;

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (lower.includes("experience")) {
      section = "experience";
      continue;
    }
    if (lower.includes("education")) {
      section = "education";
      continue;
    }
    if (lower.includes("skill")) {
      section = "skills";
      continue;
    }

    if (section === "skills") {
      const skills = line.split(/[,;]+/).map((item) => item.trim()).filter(Boolean);
      for (const skill of skills) {
        const parsed = toSkill({ name: skill });
        if (parsed) result.skills.push(parsed);
      }
      continue;
    }

    const pipeParts = line.split("|").map((part) => part.trim()).filter(Boolean);
    if (section === "experience" && pipeParts.length >= 2) {
      const parsed = toExperience({
        title: pipeParts[0],
        organization: pipeParts[1],
        startDate: pipeParts[2],
        endDate: pipeParts[3],
        description: pipeParts.slice(4).join(" | ")
      });
      if (parsed) result.experiences.push(parsed);
      continue;
    }

    if (section === "education" && pipeParts.length >= 2) {
      const parsed = toEducation({
        degree: pipeParts[0],
        institution: pipeParts[1],
        year: extractYear(pipeParts[2] || "")
      });
      if (parsed) result.education.push(parsed);
      continue;
    }

    const expMatch = line.match(/^(.+?)\s+at\s+(.+?)\s*\(([^)]*)\)\s*$/i);
    if (expMatch) {
      const parsed = toExperience({
        title: expMatch[1],
        organization: expMatch[2],
        startDate: expMatch[3]
      });
      if (parsed) result.experiences.push(parsed);
    }
  }
};

const parseResearchGateCsv = (
  source: ParsedTextSource,
  result: GuidedResearchGatePreview
): void => {
  const rows = parseCsvRows(source.text);
  if (!rows.length) return;

  const fileKey = normalize(source.name);
  const isProjectsFile = fileKey.includes("project");

  for (const row of rows) {
    const parsed = toPublication({
      title: pickField(row, ["title", "project", "name"]),
      venue: pickField(row, ["journal", "venue", "conference", "source"]),
      year: extractYear(pickField(row, ["year", "date", "published"])),
      doi: pickField(row, ["doi"]),
      url: pickField(row, ["url", "link"])
    });
    if (!parsed) continue;
    if (isProjectsFile) {
      result.projects.push({ ...parsed, venue: parsed.venue || "Project" });
    } else {
      result.publications.push(parsed);
    }
  }
};

const parseResearchGateJson = (
  sourceText: string,
  result: GuidedResearchGatePreview
): boolean => {
  const payload = parseJsonMaybe(sourceText);
  if (!payload) return false;

  const root = payload && typeof payload === "object" && !Array.isArray(payload)
    ? (payload as ParserJsonRecord)
    : {};

  if (typeof root["researchGateUrl"] === "string" && !result.researchGateUrl) {
    result.researchGateUrl = trim(root["researchGateUrl"]);
  }

  const publications = Array.isArray(root["publications"]) ? root["publications"] : [];
  const projects = Array.isArray(root["projects"]) ? root["projects"] : [];

  for (const raw of publications) {
    const parsed = toPublication({
      title: trim((raw as ParserJsonRecord)?.["title"]),
      venue: trim((raw as ParserJsonRecord)?.["venue"]),
      year: trim((raw as ParserJsonRecord)?.["year"]),
      doi: trim((raw as ParserJsonRecord)?.["doi"]),
      url: trim((raw as ParserJsonRecord)?.["url"])
    });
    if (parsed) result.publications.push(parsed);
  }

  for (const raw of projects) {
    const parsed = toPublication({
      title: trim((raw as ParserJsonRecord)?.["title"]),
      venue: trim((raw as ParserJsonRecord)?.["venue"] || "Project"),
      year: trim((raw as ParserJsonRecord)?.["year"]),
      doi: trim((raw as ParserJsonRecord)?.["doi"]),
      url: trim((raw as ParserJsonRecord)?.["url"])
    });
    if (parsed) result.projects.push(parsed);
  }

  return true;
};

const parseResearchGateTextHeuristic = (sourceText: string, result: GuidedResearchGatePreview): void => {
  const text = stripHtml(sourceText);
  if (!text) return;

  if (!result.researchGateUrl) {
    result.researchGateUrl = extractResearchGateUrl(sourceText) || result.researchGateUrl;
  }

  const bibEntries = sourceText.match(/@[a-z]+\s*\{[\s\S]*?\n\}/gi) || [];
  for (const entry of bibEntries) {
    const title = trim(entry.match(/title\s*=\s*[{\"]([^}\"]+)/i)?.[1]);
    const year = trim(entry.match(/year\s*=\s*[{\"]([^}\"]+)/i)?.[1]);
    const venue =
      trim(entry.match(/journal\s*=\s*[{\"]([^}\"]+)/i)?.[1]) ||
      trim(entry.match(/booktitle\s*=\s*[{\"]([^}\"]+)/i)?.[1]);
    const doi = trim(entry.match(/doi\s*=\s*[{\"]([^}\"]+)/i)?.[1]);
    const url = trim(entry.match(/url\s*=\s*[{\"]([^}\"]+)/i)?.[1]);
    const parsed = toPublication({ title, venue, year, doi, url });
    if (parsed) result.publications.push(parsed);
  }

  const lines = text
    .split(/\n|\r/)
    .map((line) => line.trim())
    .filter(Boolean);

  let section: "publications" | "projects" | null = null;

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (lower.includes("publication")) {
      section = "publications";
      continue;
    }
    if (lower.includes("project")) {
      section = "projects";
      continue;
    }

    const parts = line.split("|").map((part) => part.trim()).filter(Boolean);
    if (parts.length >= 1 && section) {
      const parsed = toPublication({
        title: parts[0],
        venue: parts[1],
        year: extractYear(parts[2] || ""),
        doi: parts[3],
        url: parts[4]
      });
      if (!parsed) continue;
      if (section === "projects") {
        result.projects.push({ ...parsed, venue: parsed.venue || "Project" });
      } else {
        result.publications.push(parsed);
      }
    }
  }
};

export const parseLinkedinGuidedImport = (input: {
  linkedinUrl?: string;
  pastedText?: string;
  sources?: ParsedTextSource[];
}): GuidedLinkedinPreview => {
  const result: GuidedLinkedinPreview = {
    linkedinUrl: trim(input.linkedinUrl) || undefined,
    headline: undefined,
    affiliation: undefined,
    experiences: [],
    education: [],
    skills: [],
    warnings: []
  };

  const sources = input.sources || [];
  for (const source of sources) {
    const fileName = source.name.toLowerCase();
    if (fileName.endsWith(".zip")) {
      result.warnings.push(
        `${source.name}: ZIP parsing is not automated here. Extract the export locally and upload CSV/JSON files.`
      );
      continue;
    }

    if (fileName.endsWith(".csv")) {
      parseLinkedinCsv(source, result);
      continue;
    }

    if (fileName.endsWith(".json") && parseLinkedinJson(source.text, result)) {
      continue;
    }

    parseLinkedinTextHeuristic(source.text, result);
  }

  const pasted = trim(input.pastedText || "");
  if (pasted) {
    if (!parseLinkedinJson(pasted, result)) {
      parseLinkedinTextHeuristic(pasted, result);
    }
  }

  if (!result.linkedinUrl) {
    result.linkedinUrl = extractLinkedinUrl(`${input.pastedText || ""} ${sources.map((item) => item.text).join(" ")}`) || undefined;
  }

  result.experiences = dedupeBy(result.experiences, (item) =>
    [item.title, item.organization, item.startDate, item.endDate].filter(Boolean).join("|")
  );
  result.education = dedupeBy(result.education, (item) => [item.degree, item.institution, item.year].filter(Boolean).join("|"));
  result.skills = dedupeBy(result.skills, (item) => [item.name, item.level].filter(Boolean).join("|"));

  if (!result.experiences.length && !result.education.length && !result.skills.length) {
    result.warnings.push("No LinkedIn structured entries detected yet. Paste clearer text/HTML or upload extracted CSV/JSON files.");
  }

  return result;
};

export const parseResearchGateGuidedImport = (input: {
  researchGateUrl?: string;
  pastedText?: string;
  sources?: ParsedTextSource[];
}): GuidedResearchGatePreview => {
  const result: GuidedResearchGatePreview = {
    researchGateUrl: trim(input.researchGateUrl) || undefined,
    publications: [],
    projects: [],
    warnings: []
  };

  const sources = input.sources || [];
  for (const source of sources) {
    const fileName = source.name.toLowerCase();
    if (fileName.endsWith(".zip")) {
      result.warnings.push(
        `${source.name}: ZIP parsing is not automated here. Extract the export locally and upload CSV/JSON files.`
      );
      continue;
    }

    if (fileName.endsWith(".csv")) {
      parseResearchGateCsv(source, result);
      continue;
    }

    if (fileName.endsWith(".json") && parseResearchGateJson(source.text, result)) {
      continue;
    }

    parseResearchGateTextHeuristic(source.text, result);
  }

  const pasted = trim(input.pastedText || "");
  if (pasted) {
    if (!parseResearchGateJson(pasted, result)) {
      parseResearchGateTextHeuristic(pasted, result);
    }
  }

  if (!result.researchGateUrl) {
    result.researchGateUrl =
      extractResearchGateUrl(`${input.pastedText || ""} ${sources.map((item) => item.text).join(" ")}`) || undefined;
  }

  result.publications = dedupeBy(result.publications, (item) => [item.title, item.year, item.doi].filter(Boolean).join("|"));
  result.projects = dedupeBy(result.projects, (item) => [item.title, item.year, item.url].filter(Boolean).join("|"));

  if (!result.publications.length && !result.projects.length) {
    result.warnings.push("No ResearchGate structured entries detected yet. Paste clearer text/HTML or upload extracted CSV/JSON files.");
  }

  return result;
};

export const readGuidedImportFiles = async (files: FileList | File[] | null | undefined): Promise<{
  sources: ParsedTextSource[];
  warnings: string[];
}> => {
  const list = Array.isArray(files)
    ? files
    : files
      ? Array.from(files)
      : [];

  const warnings: string[] = [];
  const sources: ParsedTextSource[] = [];

  for (const file of list) {
    if (file.size > MAX_GUIDED_IMPORT_FILE_BYTES) {
      warnings.push(`${file.name}: file exceeds ${(MAX_GUIDED_IMPORT_FILE_BYTES / 1024 / 1024).toFixed(0)} MB limit.`);
      continue;
    }

    const name = file.name || "import-file";
    const lowered = name.toLowerCase();
    if (lowered.endsWith(".zip")) {
      warnings.push(`${name}: ZIP accepted, but please extract and upload CSV/JSON for parsing.`);
      continue;
    }

    try {
      const text = await file.text();
      if (!trim(text)) {
        warnings.push(`${name}: empty file.`);
        continue;
      }
      sources.push({ name, text });
    } catch {
      warnings.push(`${name}: unable to read file content.`);
    }
  }

  return { sources, warnings };
};
