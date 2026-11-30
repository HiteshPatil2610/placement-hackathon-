import type { RecruitmentStageType } from "@prisma/client";
import { ALL_BRANCHES, BRANCH_ALIASES, ROUND_TERMS, SKILL_TERMS } from "./jd-vocabulary";

/**
 * The job description reader: turns a JD's text into suggestions for the
 * drive form (skills, minimum CGPA, backlogs, batches, branches, package,
 * selection rounds, role, company and the notes that belong in
 * "Requirements").
 *
 * Rules, not a model: plain patterns over the text, so the same JD always
 * gives the same suggestions, it works with no network or keys, and every
 * rule is tested. Each suggestion carries the sentence it came from. Nothing
 * here decides anything: the admin applies a suggestion to the form, checks
 * it, and saves the drive as usual. A model-backed reader can replace this
 * later behind the same `JdSuggestion` shape.
 */

export interface JdDepartment {
  id: string;
  code: string;
  name: string;
}

export interface JdReaderContext {
  /** Departments the drive could be open to (code and name are matched). */
  departments: JdDepartment[];
  /** Approved skill names at this college; their spelling wins. */
  knownSkills: string[];
  /** For the batch-year window; defaults to now. */
  today?: Date;
}

interface SuggestionBase {
  /** The sentence or line the value came from, trimmed for display. */
  source: string | null;
  /** Something the admin should know before applying it. */
  note?: string;
}

export type JdSuggestion =
  | (SuggestionBase & { field: "companyName"; value: string })
  | (SuggestionBase & { field: "roleName"; value: string })
  | (SuggestionBase & { field: "skills"; value: string[] })
  | (SuggestionBase & { field: "minCGPA"; value: number })
  | (SuggestionBase & { field: "maxActiveBacklogs"; value: number })
  | (SuggestionBase & { field: "batchYears"; value: number[] })
  | (SuggestionBase & { field: "departments"; value: { all: true } | { all: false; ids: string[]; codes: string[] } })
  | (SuggestionBase & { field: "package"; value: { lpa: number; display: string | null } })
  | (SuggestionBase & { field: "rounds"; value: { name: string; stageType: RecruitmentStageType }[] })
  | (SuggestionBase & { field: "requirements"; value: string[] })
  | (SuggestionBase & { field: "jobDescriptionText"; value: string });

export type JdField = JdSuggestion["field"];

export interface JdReading {
  suggestions: JdSuggestion[];
  /** Things the JD asks for that no form field holds (e.g. a percentage). */
  notices: string[];
}

/** The drive form's limit for the JD text field. */
export const JD_TEXT_LIMIT = 5000;
const SOURCE_LIMIT = 220;

// ── Text ──────────────────────────────────────────────────────────────────

/** Tidies PDF and pasted text: one space, real line breaks, plain symbols. */
export function normalizeJdText(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[\u00a0\u2007\u202f]/g, " ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/≥|=>|>=/g, " ≥ ")
    .replace(/[•●▪◦‣■□➢➤✓✔]/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Lines and sentences, each short enough to show as a source. */
export function segmentsOf(text: string): string[] {
  return text
    .split("\n")
    // A list marker ("- ", "* ", "1. ", "2) ") is layout, not part of the sentence.
    .map((line) => line.replace(/^\s*(?:[-*–]|\d{1,2}[.)])\s+/, ""))
    .flatMap((line) => line.split(/(?<=[a-z0-9)%])\.\s+(?=[A-Z(])|;\s+/))
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 1);
}

const clip = (segment: string) => (segment.length > SOURCE_LIMIT ? `${segment.slice(0, SOURCE_LIMIT - 1)}…` : segment);

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Not after a dot either: the "js" in "Node.js" is not JavaScript.
const BEFORE = "(?<![A-Za-z0-9_.])";
const AFTER = "(?![A-Za-z0-9_+#])";

/** A whole-word pattern for an alias (`exact` keeps its capitalisation). */
function wordPattern(alias: string, exact = false): RegExp {
  return new RegExp(`${BEFORE}${escape(alias)}${AFTER}`, exact ? "g" : "gi");
}

/**
 * One- and two-letter names (C, R, Go) only count inside a list or with
 * "programming" / "language", never as a stray capital letter.
 */
function listPattern(name: string): RegExp {
  const term = escape(name);
  return new RegExp(
    `(?:(?<=[,/(&;:]\\s*)|(?<=\\b(?:and|or|in|with)\\s+)|^)${term}${AFTER}(?=\\s*(?:$|[,/)&;.]|\\b(?:and|or|programming|language)\\b))`,
    "gm"
  );
}

/** Index of the first match of any pattern, or -1. */
function firstIndex(text: string, patterns: RegExp[]): number {
  let best = -1;
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    const match = pattern.exec(text);
    if (match && (best === -1 || match.index < best)) best = match.index;
  }
  return best;
}

const segmentWith = (segments: string[], patterns: RegExp[]) =>
  segments.find((segment) => firstIndex(segment, patterns) !== -1) ?? null;

// ── Fields ────────────────────────────────────────────────────────────────

// "Role: X" or "Role - X" (a spaced dash), never "Post-graduates may apply".
const LABEL = (labels: string) => new RegExp(`^\\s*(?:${labels})\\s*(?::|\\s[-–]\\s)\\s*(.{2,100})$`, "im");

function labelled(text: string, labels: string): { value: string; source: string } | null {
  const match = LABEL(labels).exec(text);
  if (!match) return null;
  const value = match[1].replace(/\s+/g, " ").trim().replace(/[.;,]$/, "");
  return value ? { value, source: clip(match[0].trim()) } : null;
}

const normalizeSkill = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");

function readSkills(text: string, segments: string[], knownSkills: string[]): JdSuggestion | null {
  const known = new Map(knownSkills.map((name) => [normalizeSkill(name), name.trim()]));
  const covered = new Set<string>();
  const found: { name: string; index: number; patterns: RegExp[] }[] = [];

  for (const term of SKILL_TERMS) {
    const patterns = [
      ...term.aliases.map((alias) => wordPattern(alias)),
      ...(term.exact ?? []).map((alias) => (alias.length <= 2 ? listPattern(alias) : wordPattern(alias, true))),
    ];
    covered.add(normalizeSkill(term.name));
    term.aliases.forEach((alias) => covered.add(normalizeSkill(alias)));
    const index = firstIndex(text, patterns);
    if (index !== -1) found.push({ name: known.get(normalizeSkill(term.name)) ?? term.name, index, patterns });
  }

  // The college's own approved skills the built-in list does not cover.
  for (const [normalized, name] of known) {
    if (covered.has(normalized) || normalized.length < 3) continue;
    const patterns = [wordPattern(normalized)];
    const index = firstIndex(text, patterns);
    if (index !== -1) found.push({ name, index, patterns });
  }

  if (found.length === 0) return null;
  found.sort((a, b) => a.index - b.index);
  const names = [...new Map(found.map((item) => [normalizeSkill(item.name), item.name])).values()];
  const unknown = knownSkills.length > 0 ? names.filter((name) => !known.has(normalizeSkill(name))) : [];
  return {
    field: "skills",
    value: names.slice(0, 40),
    source: segmentWith(segments, found[0].patterns),
    ...(unknown.length > 0
      ? { note: `Not yet in your college's skill list: ${unknown.join(", ")}. Students can still match them by name.` }
      : {}),
  };
}

const CGPA_WORDS = /\b(?:cgpa|cpi|gpa|sgpa|cgpi|pointer|grade point)/i;
const CGPA_NUMBER = /(?<![\d.])(\d{1,2}(?:\.\d{1,2})?)(?!\s*(?:th|st|nd|rd|%|lpa|lakh|years?)\b)(?!\s*%)(?![\d.])/gi;
const PERCENT_WORDS = /\b(?:percent|percentage|marks|aggregate|throughout|10th|12th|ssc|hsc|diploma|graduation|academics|class x|class xii)\b/i;
const PERCENT_NUMBER = /(\d{2}(?:\.\d{1,2})?)\s*%/;

function readCgpa(segments: string[]): { suggestion: JdSuggestion | null; notices: string[] } {
  const notices: string[] = [];
  let suggestion: JdSuggestion | null = null;

  for (const segment of segments) {
    if (!suggestion && CGPA_WORDS.test(segment)) {
      CGPA_NUMBER.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = CGPA_NUMBER.exec(segment))) {
        const value = Number(match[1]);
        if (value >= 4 && value <= 10 && !/\/\s*$/.test(segment.slice(0, match.index))) {
          suggestion = { field: "minCGPA", value, source: clip(segment) };
          break;
        }
      }
    }
    const percent = PERCENT_NUMBER.exec(segment);
    if (percent && PERCENT_WORDS.test(segment) && !CGPA_WORDS.test(segment)) {
      notices.push(
        `The JD asks for ${percent[1]}% ("${clip(segment)}"). CampusHire's rule is a minimum CGPA, so set that yourself; the percentage is added to Requirements.`
      );
    }
  }
  return { suggestion, notices };
}

const BACKLOG_WORDS = /\b(?:backlogs?|arrears?|atkt|kt)\b/i;
const NO_BACKLOGS = /\b(?:no|zero|nil|without(?:\s+any)?|0)\s+(?:active\s+|live\s+|current\s+|pending\s+|standing\s+|running\s+)?(?:backlogs?|arrears?|atkt|kt)\b|\bbacklogs?\s*[:\-–]\s*(?:none|nil|no|0)\b/i;
const MAX_BACKLOGS = /(?:max(?:imum)?(?:\s+of)?|up\s*to|not\s+more\s+than|at\s+most|≤|<=|less\s+than\s+or\s+equal\s+to)\s*(\d)\s*(?:active\s+|live\s+|current\s+)?(?:backlogs?|arrears?)|(\d)\s*(?:active\s+|live\s+)?(?:backlogs?|arrears?)\s*(?:allowed|permitted|accepted|max)/i;

function readBacklogs(segments: string[]): JdSuggestion | null {
  for (const segment of segments) {
    if (!BACKLOG_WORDS.test(segment)) continue;
    const history = /\b(?:history|ever|any time|anytime|cleared|dead)\b/i.test(segment);
    const note = history
      ? "The JD also mentions backlog history. CampusHire checks active backlogs only; it is added to Requirements."
      : undefined;
    if (NO_BACKLOGS.test(segment)) return { field: "maxActiveBacklogs", value: 0, source: clip(segment), ...(note ? { note } : {}) };
    const max = MAX_BACKLOGS.exec(segment);
    if (max) {
      const value = Number(max[1] ?? max[2]);
      if (value <= 10) return { field: "maxActiveBacklogs", value, source: clip(segment), ...(note ? { note } : {}) };
    }
  }
  return null;
}

const BATCH_WORDS = /\b(?:batch(?:es)?|pass(?:ing)?[\s-]?outs?|passing out|year of passing|yop|graduating|graduation year|class of|graduates of)\b/i;
const YEAR = /\b(20\d{2})(?:\s*[-–/]\s*(20\d{2}|\d{2}))?\b/g;

function readBatches(segments: string[], today: Date): JdSuggestion | null {
  const now = today.getFullYear();
  for (const segment of segments) {
    if (!BATCH_WORDS.test(segment)) continue;
    const years = new Set<number>();
    YEAR.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = YEAR.exec(segment))) {
      // "2023-27" / "2023-2027" is a batch that passes out in 2027.
      const end = match[2] ? Number(match[2].length === 2 ? `20${match[2]}` : match[2]) : Number(match[1]);
      if (end >= now - 3 && end <= now + 5) years.add(end);
    }
    if (years.size > 0) {
      return { field: "batchYears", value: [...years].sort((a, b) => a - b), source: clip(segment) };
    }
  }
  return null;
}

const BRANCH_CONTEXT = /\b(?:branch(?:es)?|streams?|disciplines?|departments?|degree|b\.?\s?e\b|b\.?\s?tech|m\.?\s?tech|mca|bca|eligib\w*|engineering|students? from|open to)/i;

function readDepartments(segments: string[], departments: JdDepartment[]): JdSuggestion | null {
  if (departments.length === 0) return null;
  const relevant = segments.filter((segment) => BRANCH_CONTEXT.test(segment));

  const everyone = relevant.find((segment) => ALL_BRANCHES.test(segment));
  if (everyone) return { field: "departments", value: { all: true }, source: clip(everyone) };

  const ids: string[] = [];
  const codes: string[] = [];
  let source: string | null = null;
  for (const department of departments) {
    const groups = BRANCH_ALIASES.filter((group) => group.match.test(department.code) || group.match.test(department.name));
    const patterns = [
      department.code.length <= 3 ? wordPattern(department.code, true) : wordPattern(department.code),
      wordPattern(department.name),
      ...groups.flatMap((group) => [
        ...group.aliases.map((alias) => wordPattern(alias)),
        ...(group.exact ?? []).map((alias) => wordPattern(alias, true)),
      ]),
    ];
    const segment = segmentWith(relevant, patterns);
    if (segment) {
      ids.push(department.id);
      codes.push(department.code);
      source ??= segment;
    }
  }
  if (ids.length === 0) return null;
  return { field: "departments", value: { all: false, ids, codes }, source: clip(source ?? "") };
}

const PACKAGE_WORDS = /\b(?:ctc|package|salary|lpa|lakhs?|lacs?|per annum|p\.a\.?|compensation|remuneration|stipend|pay)\b|₹|\brs\.?|\binr\b/i;
// Not "pm": "Report by 2 pm" is a time, not a stipend.
const MONTHLY = /\b(?:per month|monthly)\b|\/\s*month\b/i;
const LPA_RANGE = /(\d{1,3}(?:\.\d{1,2})?)\s*(?:-|–|to)\s*(\d{1,3}(?:\.\d{1,2})?)\s*(?:lpa|l\.p\.a\.?|lakhs?|lacs?)\b/i;
const LPA = /(\d{1,3}(?:\.\d{1,2})?)\s*(?:lpa|l\.p\.a\.?|lakhs?|lacs?)\b/i;
const RUPEES = /(?:₹|\brs\.?|\binr)\s*([\d,]{6,}(?:\.\d+)?)|(\d{1,2},\d{2},\d{3}|\d{6,8})\s*(?:\/-\s*)?(?:per annum|p\.?a\.?|annually|\/\s*annum)/i;

const lpaOf = (value: number) => Math.round(value * 100) / 100;

function readPackage(segments: string[]): { suggestion: JdSuggestion | null; notices: string[] } {
  const notices: string[] = [];
  for (const segment of segments) {
    if (!PACKAGE_WORDS.test(segment)) continue;
    if (MONTHLY.test(segment) && !/\bctc\b|per annum|lpa/i.test(segment)) {
      notices.push(`The JD mentions a monthly amount ("${clip(segment)}"). The drive's package is a yearly CTC in LPA, so it was not used.`);
      continue;
    }
    const range = LPA_RANGE.exec(segment);
    if (range) {
      const low = Number(range[1]);
      const high = Number(range[2]);
      if (low > 0 && high >= low && high <= 200) {
        return {
          suggestion: {
            field: "package",
            value: { lpa: lpaOf(low), display: `${range[1]}–${range[2]} LPA` },
            source: clip(segment),
            note: "A range: the package (used by the higher-package rule) takes the lower figure, and the range is shown to students.",
          },
          notices,
        };
      }
    }
    const lpa = LPA.exec(segment);
    if (lpa && Number(lpa[1]) > 0 && Number(lpa[1]) <= 200) {
      return { suggestion: { field: "package", value: { lpa: lpaOf(Number(lpa[1])), display: null }, source: clip(segment) }, notices };
    }
    const rupees = RUPEES.exec(segment);
    if (rupees) {
      const amount = Number((rupees[1] ?? rupees[2]).replace(/,/g, ""));
      if (amount >= 100000 && amount <= 200 * 100000) {
        return { suggestion: { field: "package", value: { lpa: lpaOf(amount / 100000), display: null }, source: clip(segment) }, notices };
      }
    }
  }
  return { suggestion: null, notices };
}

function readRounds(text: string, segments: string[]): JdSuggestion | null {
  const found = ROUND_TERMS.map((term) => ({
    term,
    index: firstIndex(text, [
      ...term.aliases.map((alias) => wordPattern(alias)),
      ...(term.exact ?? []).map((alias) => wordPattern(alias, true)),
    ]),
  }))
    .filter((item) => item.index !== -1)
    .sort((a, b) => a.index - b.index);
  if (found.length === 0) return null;
  const first = found[0].term;
  return {
    field: "rounds",
    value: found.map(({ term }) => ({ name: term.name, stageType: term.stageType })),
    source: segmentWith(segments, [
      /\bselection\s+(?:process|procedure|rounds?)\b|\brecruitment\s+process\b|\brounds?\b/i,
      ...first.aliases.map((alias) => wordPattern(alias)),
    ]),
  };
}

function readRequirementNotes(text: string, segments: string[]): JdSuggestion | null {
  const notes: string[] = [];
  const location = labelled(text, "(?:job\\s*|work\\s*)?location|place of posting|posting");
  if (location) notes.push(`Location: ${location.value}`);
  for (const segment of segments) {
    if (/\bbond\b|service agreement|service commitment/i.test(segment)) notes.push(segment);
    else if (/\b(?:education(?:al)?\s+gap|gap\s+in\s+(?:education|studies)|year\s+gap|gap\s+year)\b/i.test(segment)) notes.push(segment);
    else if (PERCENT_NUMBER.test(segment) && PERCENT_WORDS.test(segment) && !CGPA_WORDS.test(segment)) notes.push(segment);
    else if (BACKLOG_WORDS.test(segment) && /\b(?:history|ever|any time|anytime|cleared|dead)\b/i.test(segment)) notes.push(segment);
  }
  const unique = [...new Set(notes.map((note) => clip(note)))];
  if (unique.length === 0) return null;
  return {
    field: "requirements",
    value: unique,
    source: null,
    note: "Conditions CampusHire does not check automatically. They are shown to students with the drive.",
  };
}

// ── Reader ────────────────────────────────────────────────────────────────

/** Reads a JD. Empty or very short text gives no suggestions. */
export function readJobDescription(raw: string, context: JdReaderContext): JdReading {
  const text = normalizeJdText(raw);
  if (text.length < 20) return { suggestions: [], notices: [] };
  const segments = segmentsOf(text);
  const suggestions: JdSuggestion[] = [];

  const company = labelled(text, "company(?:\\s*name)?|organi[sz]ation|employer|hiring company");
  if (company) suggestions.push({ field: "companyName", value: company.value.slice(0, 100), source: company.source });
  const role = labelled(text, "job\\s*title|job\\s*role|job\\s*profile|role|position|designation|profile|opening|post");
  if (role) suggestions.push({ field: "roleName", value: role.value.slice(0, 100), source: role.source });

  const pay = readPackage(segments);
  if (pay.suggestion) suggestions.push(pay.suggestion);

  const skills = readSkills(text, segments, context.knownSkills);
  if (skills) suggestions.push(skills);

  const cgpa = readCgpa(segments);
  if (cgpa.suggestion) suggestions.push(cgpa.suggestion);
  const backlogs = readBacklogs(segments);
  if (backlogs) suggestions.push(backlogs);
  const batches = readBatches(segments, context.today ?? new Date());
  if (batches) suggestions.push(batches);
  const departments = readDepartments(segments, context.departments);
  if (departments) suggestions.push(departments);

  const rounds = readRounds(text, segments);
  if (rounds) suggestions.push(rounds);
  const notes = readRequirementNotes(text, segments);
  if (notes) suggestions.push(notes);

  suggestions.push({
    field: "jobDescriptionText",
    value: text.slice(0, JD_TEXT_LIMIT),
    source: null,
    ...(text.length > JD_TEXT_LIMIT
      ? { note: `The JD is ${text.length.toLocaleString("en-IN")} characters; the field keeps the first ${JD_TEXT_LIMIT.toLocaleString("en-IN")}.` }
      : {}),
  });

  return { suggestions, notices: [...new Set([...cgpa.notices, ...pay.notices])] };
}
