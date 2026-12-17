/*
 * TailorIT (engine/README.md "Changes since v4.0", 2026-12-16; docs/SPEC-AMENDMENTS.md §64, the owner: "user can set on
 * extension advanced settings: 1. workday ... - when skills input is filled by tailorit autofill: always(if exists,
 * refilled), if empty, if empty and only required, leave - when each job description is filled by tailorit autofill:
 * ... 2. ultipro/oraclecloud ..."): when a filler writes the skills box and each job's description box. The worker
 * says it (the extension's Advanced settings for the page's platform) with the autofill information (`fillWhen`) and
 * with each answer (`fill_when`); a page whose platform has no such setting is told nothing, and every box is written as
 * before ('always'). Where the setting is "leave", the worker sends no skills or descriptions at all; here a filler
 * reads the box itself: what it holds now, and whether the form requires it.
 */

/** When a box is written: always (what it holds replaced), only when empty, only when empty and required, never. */
export type FillWhen = "always" | "empty" | "empty-required" | "never";

/** What the worker said for the skills box and each job's description box. */
export interface FillChoices {
  skills: FillWhen;
  descriptions: FillWhen;
}

const CHOICES: ReadonlySet<string> = new Set(["always", "empty", "empty-required", "never"]);

let said: FillChoices | null = null;

/** The worker's choices, as it sent them (`fillWhen`, `fill_when`); anything else is none ('always'). */
export function setFillChoices(value: unknown): void {
  if (value === undefined) return;
  const record = value !== null && typeof value === "object" ? value as Record<string, unknown> : null;
  const skills = record?.skills;
  const descriptions = record?.descriptions;
  said = typeof skills === "string" && CHOICES.has(skills) && typeof descriptions === "string" && CHOICES.has(descriptions)
    ? { skills: skills as FillWhen, descriptions: descriptions as FillWhen } : null;
}

/** When the skills box and each job's description box are written now. */
export function fillChoicesNow(): FillChoices {
  return said ?? { skills: "always", descriptions: "always" };
}

/** Whether a box is written under `when`, holding text now or not, required by the form or not. */
export function fillsWhen(when: FillWhen, filled: boolean, required: boolean): boolean {
  if (when === "always") return true;
  if (when === "never" || filled) return false;
  return when === "empty" || required;
}

/** The text a text box or text area holds now (none for anything else). */
export function boxText(input: unknown): string {
  const box = input as { value?: unknown; isContentEditable?: boolean; textContent?: string | null } | null;
  if (box === null || typeof box !== "object") return "";
  if (typeof box.value === "string") return box.value.trim();
  return box.isContentEditable === true ? (box.textContent ?? "").trim() : "";
}

/** A job's description box by its label: Workday's "Role Description", UltiPro's "Description", Oracle's
 *  "Responsibilities"; never a field that only names a job ("Job Title"), a reason or a company's details. */
const ROLE_DESCRIPTION = /^(?:(?:role|job|position|work)\s+)?(?:description|duties|responsibilities|summary)(?:\s+of\s+(?:duties|responsibilities|role|position))?(?:\s*\(.*\))?\s*\*?$|^(?:describe|description\s+of)\s+(?:your\s+)?(?:role|duties|responsibilities|work|job|position)\b|^(?:duties|responsibilities)\s+(?:and|&)\s+(?:duties|responsibilities|achievements|accomplishments)\s*\*?$/i;

/** Whether a field of a job's row is its description box (ROLE_DESCRIPTION). */
export function isRoleDescriptionLabel(label: unknown): boolean {
  const words = String(label ?? "").replace(/\s+/g, " ").trim();
  return words !== "" && ROLE_DESCRIPTION.test(words);
}

/**
 * What a job's row held before a filler cleared it to fill it again (Workday's My Experience: its rows are deleted and
 * added again at each fill): each row's job title, company and description, where it had one. A description box that
 * then comes back empty is judged by what its job's row held (heldDescriptionOf), so "if empty" and "leave" keep it.
 */
let held: Array<{ title: string; company: string; description: string }> = [];

/** The rows a filler is about to clear (only those with a description count). */
export function holdDescriptions(rows: ReadonlyArray<{ title: string; company: string; description: string }>): void {
  held = rows.map(row => ({ title: keyOf(row.title), company: keyOf(row.company), description: row.description.trim() }))
    .filter(row => row.description !== "" && (row.title !== "" || row.company !== ""));
}

/** The words a title or a company is compared by: lower case, letters and digits. */
function keyOf(text: unknown): string {
  return String(text ?? "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** The description the row of this job title and company held before it was cleared, or "" (none, or no such row). A
 *  row is the job's when both its title and its company are the same (a row with one of them empty: the other alone). */
export function heldDescriptionOf(title: unknown, company: unknown): string {
  const wantTitle = keyOf(title);
  const wantCompany = keyOf(company);
  if (wantTitle === "" && wantCompany === "") return "";
  const same = held.filter(row => (row.title === "" || wantTitle === "" || row.title === wantTitle)
    && (row.company === "" || wantCompany === "" || row.company === wantCompany));
  return same.length === 1 ? same[0].description : "";
}
