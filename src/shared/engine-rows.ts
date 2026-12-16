/*
 * The reference filler's progress (messaging/schemas.ts EngineProgressSchema) as the review panel's rows, listed as the
 * reference's own panel listed them (components/FillProgress and components/AutoFillRuleGroup.js):
 * - every field its progress tracker lists (fieldRequiredStatus), in its order, under its own label, Required or
 *   Optional as it says: filled when it filled it, not filled when it missed it, still to come while it fills;
 * - its education and employment sections (sectionResults) as the panel's Education and Work Experience entries: each
 *   row a block of its section (`education[i]`, `experience[i]`), each of its fields a row there with its own status
 *   and whether it is required; the section's own line in the list (its "Education" or "Employment") is not repeated
 *   beside them.
 * A content run links each listed label to the field of its page the label names (its scan's row), so the row keeps
 * that field's key (the panel's focus, the run's re-reading of what the person filled) and what the page shows of it.
 * Labels and statuses only, never a value. Pure.
 */
import type { FieldKind } from '../core/enums';
import type { FieldKey } from '../core/types/field';
import type { FillResult } from '../core/types/fill';
import type { FieldCategory } from '../core/types/intent';
import type { EngineProgress } from './engine-progress';

/** At most this many rows a report holds (its own cap). */
const MAX_ROWS = 500;

/** A label as the reference compares labels (utils/fieldLabel.js normalizeFieldLabel): spaces made one, slashes spaced,
 *  required marks dropped, lower case. */
export function normalizeFieldLabel(label: string): string {
  return label.replace(/\s+/g, ' ').replace(/\s*\/\s*/g, ' / ').replace(/\s*\*\s*/g, '')
    .trim().toLowerCase();
}

/** A label as the reference shows it (formatFieldLabelForDisplay): spaces made one, a trailing required mark dropped. */
export function displayLabel(label: string): string {
  return label.replace(/\s+/g, ' ').replace(/(?:\s*\*)+\s*$/g, '').trim();
}

/** The panel's entry kind of a reference section type: its education, and its employment (Work Experience). */
export function entryKindOfSection(type: string): 'education' | 'experience' | null {
  const name = type.toLowerCase();
  if (name === 'education') return 'education';
  if (name === 'employment' || name === 'experience' || name === 'work') return 'experience';
  return null;
}

/** 2026-12-11 (the owner's Paylocity report: "Company Website" was written with the company's name): a school's
 *  website, address on the web, email, phone or fax is no part of its entry. */
const ENTRY_CONTACT = /web ?site|\burl\b|home ?page|e-?mail|\bphone\b|telephone|\bfax\b/;
const EDUCATION_CATEGORIES: ReadonlyArray<readonly [RegExp, FieldCategory]> = [
  [ENTRY_CONTACT, 'education.summary'],
  [/currently|current|still (attend|study)/, 'education.current'],
  [/school|institut|universit|college|academy/, 'education.school'],
  [/\bminor\b/, 'education.minor'],
  [/degree|qualification|diploma/, 'education.degree'],
  [/major|discipline|field|department|stud(y|ies)|subject|specializ|concentration/, 'education.field'],
  [/\bg\.?p\.?a\b|grade/, 'education.gpa'],
  [/start|from|begin/, 'education.startDate'],
  [/\bend\b|\bto\b|until|graduat|finish|complet/, 'education.endDate'],
  [/city|location|country|state|region|address/, 'education.city'],
];
const EXPERIENCE_CATEGORIES: ReadonlyArray<readonly [RegExp, FieldCategory]> = [
  // 2026-12-11 (the owner's Paylocity report, then "Company website on every role"): what an employment row asks
  // beside its parts that the profile's employer details hold (core/types/profile.ts ExperienceEntry): its supervisor,
  // whether the employer may be contacted ("May We Contact for Reference?"), why the person left, the employer's
  // website and phone ("Company Website", "Company Phone Number"); its email or fax no part of the entry.
  [/(?:supervisor|manager).*(?:\bphone\b|telephone)/, 'experience.supervisorPhone'],
  [/(?:supervisor|manager).*e-?mail/, 'experience.supervisorEmail'],
  [/(?:supervisor|manager).*(?:title|position)/, 'experience.supervisorTitle'],
  [/supervisor|manager|reports? to|reported to/, 'experience.supervisorName'],
  [/\b(?:may|can|could) we contact\b|\b(?:ok(?:ay)?|permission) to contact\b|\bcontact (?:this |the |your )?(?:employer|company)\b/,
    'experience.mayContact'],
  [/\breason\b|why did you leave/, 'experience.reasonForLeaving'],
  [/web ?site|web address|\burl\b|home ?page/, 'experience.website'],
  [/\bphone\b|telephone/, 'experience.phone'],
  [/e-?mail|\bfax\b/, 'experience.detail'],
  // What else an employment row asks beside its parts (Paylocity's "Starting Salary"): no part of the entry.
  [/salary|wage|pay\b|reference|contact|industry/, 'experience.detail'],
  [/currently|current|i work here|present/, 'experience.current'],
  // 2026-12-11 (the owner's Paylocity report: a job's Address Line 1 and 2, County and Zip Code each written with its
  // whole location, "Issaquah, WA"; "if address 2 or other profile details is not mentioned in the profile, you don't
  // need to write this"): the employer's street, county or postal code is no part the profile holds; its city, state
  // or country the place's own part; only a field asking the place whole ("Location", "City, State") the place. Read
  // before the job's title or company, so "Job Location" or "Company Address" is never the title or the company.
  // 2026-12-15 (the owner: "When each roles on work experience ask for address, city, state, They should be fetched
  // from profile info"): the street address, its first line or the employer's address, is the role's address, which
  // the profile now holds (ExperienceEntry.address); a second line, the county or the zip still none.
  [/^(?:(?:employer|company|job|work)(?:'?s)?\s+)?(?:street\s+address|address(?:\s+line)?(?:\s*(?:1|one))?|street)\s*:?$/,
    'experience.address'],
  [/\baddress\b|\bstreet\b|\bcounty\b|\bzip\b|postal|post ?code|\bapt\b|\bsuite\b|\bunit\b|country code|\bdial/,
    'experience.detail'],
  [/\blocation\b|\boffice\b|\b(?:city|town)\b.*\b(?:state|province|region|country)\b/, 'experience.location'],
  [/\bcity\b|\btown\b/, 'experience.city'],
  [/\bcountry\b/, 'experience.country'],
  [/\bstate\b|\bprovince\b|\bregion\b|\bterritory\b|\bprefecture\b/, 'experience.region'],
  // 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
  // profiles. They will be fetched from resume."): read before the title, so Workday's "Role Description" or a "Job
  // Description" is the role's description, never its title (a role the run's resume lacks leaves it empty). "Detail"
  // alone stays last: "Employer Details" is still the company.
  [/description|summary|responsibilit|duties|achievement|accomplish/, 'experience.description'],
  [/title|position|role|occupation|designation|job/, 'experience.title'],
  [/company|employer|organi[sz]ation|business/, 'experience.company'],
  [/start|from|begin/, 'experience.startDate'],
  [/\bend\b|\bto\b|until|finish/, 'experience.endDate'],
  [/detail/, 'experience.description'],
];

/** The category of a field of an education or employment row, by its label (the panel groups entries by category
 *  family): one of FIELD_CATEGORIES, education.summary or experience.detail when no word names it. */
export function entryCategoryOf(kind: 'education' | 'experience', label: string): FieldCategory {
  const words = normalizeFieldLabel(label);
  for (const [pattern, category] of kind === 'education' ? EDUCATION_CATEGORIES : EXPERIENCE_CATEGORIES) {
    if (pattern.test(words)) return category;
  }
  return kind === 'education' ? 'education.summary' : 'experience.detail';
}

/** A field of the page a listed label names (a content run's scan row), which the row then stands for. */
export interface EngineRowLink {
  key: FieldKey;
  kind: FieldKind;
  section: string;
  /** What the run's own row for that field says now (what the page shows, the person's own answer). */
  row?: FillResult;
}

export interface EngineRowsInput {
  progress: EngineProgress;
  /** The filler is still filling: a field it has not come to yet is still to come. */
  live: boolean;
  /** The step was stopped: a field it never came to was skipped. */
  stopped?: boolean;
  /** The labels of the fields whose answer was the AI's guess. */
  guesses?: readonly string[];
  /** The page's field a listed label names, else null; `taken` holds the keys already linked. */
  link?: (label: string, taken: ReadonlySet<string>) => EngineRowLink | null;
  /** The section a listed field with no link is reported under. */
  section?: string;
}

export interface EngineRows {
  rows: FillResult[];
  /** The rows still to come (live only). */
  pending: FieldKey[];
  /** The row being filled now (live only). */
  current: FieldKey | null;
}

type State = 'filled' | 'missing' | 'pending' | 'skipped';

const slug = (label: string) => label.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 80)
  || 'field';

/** Whether the run's own row shows the field answered (filled by the run or by the person). */
function shownFilled(row: FillResult | undefined): boolean {
  if (row === undefined) return false;
  return row.detail?.filledByYou === true || ((row.status === 'filled' || row.status === 'verified') && row.wrote);
}

function rowOf(base: { key: FieldKey; label: string; kind: FieldKind; category: FieldCategory; section: string;
  required: boolean }, state: State, guess: boolean): FillResult {
  const filled = state === 'filled';
  return {
    key: base.key,
    label: base.label.slice(0, 300) || 'Field',
    kind: base.kind,
    category: base.category,
    section: base.section.slice(0, 200),
    required: base.required,
    status: filled ? 'filled' : state === 'missing' && base.required ? 'flagged' : 'skipped',
    provenance: filled ? (guess ? 'llm-answer' : 'profile') : null,
    matcherStage: 'not-applicable',
    confidence: filled ? 1 : 0,
    reason: filled ? (guess ? 'ai-guess' : 'ok') : state === 'skipped' ? 'user-stopped' : 'no-profile-value',
    wrote: filled,
    verification: 'not-checked',
    needsUserAction: state === 'missing' && base.required,
  };
}

/** The panel's rows of a reference filler's progress (module header). */
export function engineRows(input: EngineRowsInput): EngineRows {
  const { progress, live } = input;
  const filled = new Set(progress.filled.map(normalizeFieldLabel));
  const missing = new Set(progress.missing.map(normalizeFieldLabel));
  const guessed = new Set((input.guesses ?? []).map(normalizeFieldLabel));
  const unreached: State = live ? 'pending' : input.stopped === true ? 'skipped' : 'missing';
  const rows: FillResult[] = [];
  const pending: FieldKey[] = [];
  const keys = new Set<string>();
  const taken = new Set<string>();
  let current: FieldKey | null = null;
  const freshKey = (base: string): FieldKey => {
    let key = base;
    for (let n = 1; keys.has(key); n += 1) key = `${base}|${n}`;
    keys.add(key);
    return key as FieldKey;
  };
  const push = (row: FillResult, state: State, normalized: string | null) => {
    rows.push(row);
    if (live && state === 'pending') pending.push(row.key);
    if (live && current === null && normalized !== null && progress.current !== null
      && normalizeFieldLabel(progress.current) === normalized) current = row.key;
  };

  // Sections with rows are the panel's entries; their own line in the list is not repeated.
  const entered = new Set(progress.sections.filter((section) => section.rows.length > 0)
    .map((section) => normalizeFieldLabel(section.label || section.type)));
  const listed = new Set<string>();
  for (const field of progress.fields) {
    if (rows.length >= MAX_ROWS) break;
    const normalized = normalizeFieldLabel(field.label);
    if (normalized === '' || listed.has(normalized) || entered.has(normalized)) continue;
    listed.add(normalized);
    const state: State = filled.has(normalized) ? 'filled' : missing.has(normalized) ? 'missing' : unreached;
    const label = displayLabel(field.label);
    const link = input.link?.(field.label, taken) ?? null;
    // 2026-12-14: a field another listed label took first (a lone box listed by its question, then by its own words) is
    // read for this label too, under a key of its own: each key is one row's.
    const shared = link !== null && taken.has(link.key);
    if (link !== null && !shared) taken.add(link.key);
    const key = link === null || shared ? freshKey(`engine|${slug(label)}`) : link.key;
    if (link !== null && !shared) keys.add(link.key);
    const guess = guessed.has(normalized);
    // What the page shows wins once the step is over: a field the person (or the page) answered reads filled.
    if (!live && link?.row !== undefined && shownFilled(link.row)) {
      push({ ...link.row, key, label: label.slice(0, 300) || link.row.label, required: field.required,
        needsUserAction: false }, 'filled', normalized);
      continue;
    }
    push(rowOf({ key, label, kind: link?.kind ?? 'text', category: link?.row?.category ?? 'unknown',
      section: link?.section ?? input.section ?? 'application', required: field.required }, state, guess), state,
    normalized);
  }
  // A filler that lists no fields (its progress tracker keeps no fieldRequiredStatus): the labels it filled or missed.
  // Where it lists them, those labels only say how its listed fields stand (the reference's panel lists no other).
  for (const label of progress.fields.length > 0 ? [] : [...progress.filled, ...progress.missing]) {
    if (rows.length >= MAX_ROWS) break;
    const normalized = normalizeFieldLabel(label);
    if (normalized === '' || listed.has(normalized) || entered.has(normalized)) continue;
    listed.add(normalized);
    const state: State = filled.has(normalized) ? 'filled' : 'missing';
    const link = input.link?.(label, taken) ?? null;
    if (link !== null) {
      taken.add(link.key);
      keys.add(link.key);
    }
    push(rowOf({ key: link?.key ?? freshKey(`engine|${slug(label)}`), label: displayLabel(label),
      kind: link?.kind ?? 'text', category: link?.row?.category ?? 'unknown',
      section: link?.section ?? input.section ?? 'application', required: false }, state, guessed.has(normalized)),
    state, normalized);
  }

  for (const section of progress.sections) {
    const kind = entryKindOfSection(section.type);
    const heading = displayLabel(section.label || section.type) || 'Section';
    section.rows.forEach((entry, at) => {
      const index = entry.index ?? at;
      const fields = entry.fields ?? [];
      const sectionKey = kind === null ? (input.section ?? 'application') : `${kind}[${index}]`;
      const stateOf = (status: string): State => (status === 'filled' ? 'filled'
        : status === 'missed' || status === 'missing' || status === 'failed' ? 'missing'
          : status === 'skipped' ? 'skipped' : unreached);
      if (fields.length === 0 || kind === null) {
        if (rows.length >= MAX_ROWS) return;
        const label = entry.title !== '' ? `${heading} ${index + 1}: ${displayLabel(entry.title)}` : `${heading} ${index + 1}`;
        const state = stateOf(entry.status);
        push(rowOf({ key: freshKey(`engine|${slug(heading)}|${index}`), label, kind: 'text',
          category: kind === null ? 'unknown' : kind === 'education' ? 'education.school' : 'experience.company',
          section: sectionKey, required: false }, state, false), state, null);
        return;
      }
      for (const field of fields) {
        if (rows.length >= MAX_ROWS) return;
        const label = displayLabel(field.label);
        const state = stateOf(field.status);
        push(rowOf({ key: freshKey(`engine|${kind}|${index}|${slug(label)}`), label, kind: 'text',
          category: entryCategoryOf(kind, label), section: sectionKey, required: field.required === true }, state,
        guessed.has(normalizeFieldLabel(field.label))), state, null);
      }
    });
  }
  return { rows, pending, current };
}
