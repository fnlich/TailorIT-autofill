/*
 * The practice application's pure part (2026-12-07, docs/SPEC-AMENDMENTS.md §32): the made-up form's fields, the sample
 * profile a person without an account practises with, what the practice writes in each field from a profile, and the
 * frame reports the panel's own progress sheet and step dock draw from, as the content script would send them.
 *
 * Nothing here reads, stores or sends: the profile comes in, values and reports go out, and each report parses with
 * FrameReportSchema, so it holds keys, labels and outcomes, never a value. The rows end as the real fill's defaults do
 * (ARCHITECTURE "The practice page"): the profile's answers verified, the open question an AI draft (here a written
 * sample, no AI asked), the self-identification questions declined by rule, a cover letter written, and a field the
 * profile has nothing for left with an empty circle.
 */
import { EMPTY_AUTOFILL_PROFILE, type AutofillProfile } from '../../contract/tailorit';
import type { FieldKind, Provenance } from '../../core/enums';
import type { ReasonCode } from '../../core/types/fill';
import type { FieldCategory } from '../../core/types/intent';
import { COPY } from '../../shared/copy';
import type { FrameReport } from '../../shared/report';
import { TUTORIAL_COPY, type PracticeKey } from './copy';

/** The practice form's pages. */
export type PracticeStep = 1 | 2;
export const PRACTICE_STEPS = 2;

/** The one frame the practice reports from (the page itself). */
export const PRACTICE_FRAME_ID = 0;

/** One field of the practice form: its page, its kind and category as the real scan names them, and whether the form
 *  requires it. */
export interface PracticeField {
  key: PracticeKey;
  step: PracticeStep;
  kind: FieldKind;
  category: FieldCategory;
  required: boolean;
}

/** The form's fields in page order (the table of docs/SPEC-AMENDMENTS.md §32). */
export const PRACTICE_FIELDS: readonly PracticeField[] = [
  { key: 'first', step: 1, kind: 'text', category: 'identity.firstName', required: true },
  { key: 'last', step: 1, kind: 'text', category: 'identity.lastName', required: true },
  { key: 'email', step: 1, kind: 'text', category: 'contact.email', required: true },
  { key: 'phone', step: 1, kind: 'text', category: 'contact.phone', required: true },
  { key: 'city', step: 1, kind: 'text', category: 'address.city', required: true },
  { key: 'linkedin', step: 1, kind: 'text', category: 'links.linkedin', required: false },
  { key: 'resume', step: 1, kind: 'file', category: 'file.resume', required: true },
  { key: 'coverLetter', step: 1, kind: 'file', category: 'file.coverLetter', required: false },
  { key: 'school', step: 2, kind: 'text', category: 'education.school', required: true },
  { key: 'degree', step: 2, kind: 'text', category: 'education.degree', required: false },
  { key: 'whyFit', step: 2, kind: 'textarea', category: 'freeText.whyRole', required: true },
  { key: 'gender', step: 2, kind: 'select', category: 'eeo.gender', required: false },
  { key: 'veteran', step: 2, kind: 'select', category: 'eeo.veteran', required: false },
];

/** The fields of one page, in order. */
export function fieldsOf(step: PracticeStep): readonly PracticeField[] {
  return PRACTICE_FIELDS.filter((field) => field.step === step);
}

/** The field of a key. */
export function fieldOf(key: PracticeKey): PracticeField {
  return PRACTICE_FIELDS.find((field) => field.key === key)!;
}

/** The sample person a practice without an account (or whose profile could not be read) fills with: made up, with no
 *  LinkedIn, so one optional row shows what a field the profile has nothing for looks like. */
export const SAMPLE_PROFILE: AutofillProfile = {
  ...EMPTY_AUTOFILL_PROFILE,
  name: { ...EMPTY_AUTOFILL_PROFILE.name, first: 'Jordan', last: 'Lee' },
  // 2026-12-13: the contract's empty contact first (a second phone and email, none here), as the name has it.
  contact: {
    ...EMPTY_AUTOFILL_PROFILE.contact,
    email: 'jordan.lee@example.com',
    phone: { ...EMPTY_AUTOFILL_PROFILE.contact.phone, number: '+1 555 010 0199', country: 'US' },
    address: { ...EMPTY_AUTOFILL_PROFILE.contact.address, city: 'Austin', region: 'TX', country: 'US' },
  },
  education: [{
    id: 'edu-sample', institution: { canonicalName: 'State University', aliases: [] },
    degree: { level: 'bachelor', type: 'BS', field: 'Statistics' }, minor: '', startDate: null, endDate: null,
    current: false, gpa: null, location: { city: '', region: '', country: null },
  }],
};

/** The sample person's resume, as the account's list would name it. */
export const SAMPLE_RESUMES: readonly PracticeResume[] = [{ label: 'Jordan Lee Resume', isDefault: true }];

/** A resume as the practice keeps it: its title and whether it is the account's default (panel/resumeFacts' list, its
 *  id left behind; 2026-12-15, the list alone: no facts are asked). */
export interface PracticeResume {
  label: string;
  isDefault: boolean;
}

/** The resume a fill attaches: the default one, else the first; null with none. */
export function resumeOf(resumes: readonly PracticeResume[]): PracticeResume | null {
  return resumes.find((resume) => resume.isDefault) ?? resumes[0] ?? null;
}

/** What the practice writes in each field: text for the boxes, the chosen option for the selects, and a file's label for
 *  the file boxes; '' where it writes nothing. */
export type PracticeValues = Record<PracticeKey, string>;

/** The values a practice fill writes from `profile`. `accountEmail` stands for an empty email (TailorIT's rule, as the
 *  set-up check's); `resume` is the resume a fill attaches, whose absence also leaves the cover letter out. */
export function valuesOf(profile: AutofillProfile, accountEmail: string | null, resume: PracticeResume | null):
  PracticeValues {
  const education = profile.education[0];
  const { address } = profile.contact;
  return {
    first: profile.name.first.trim(),
    last: profile.name.last.trim(),
    email: profile.contact.email.trim() || (accountEmail ?? '').trim(),
    phone: profile.contact.phone.number.trim(),
    city: [address.city.trim(), address.region.trim()].filter((part) => part !== '').join(', '),
    linkedin: profile.links.linkedin.trim(),
    resume: resume?.label ?? '',
    coverLetter: resume === null ? '' : TUTORIAL_COPY.posting.letterFile,
    school: education?.institution.canonicalName.trim() ?? '',
    degree: education === undefined ? '' : degreeOf(education.degree),
    whyFit: TUTORIAL_COPY.practice.draft,
    gender: TUTORIAL_COPY.posting.decline,
    veteran: TUTORIAL_COPY.posting.decline,
  };
}

/** A degree as a form's Degree box takes it: its type and field ("BS Statistics"), else, where only its level is known,
 *  the level's name ("Bachelor's in Statistics"); a level of "Other" names nothing. */
export function degreeOf(degree: AutofillProfile['education'][number]['degree']): string {
  const type = degree.type.trim();
  const field = degree.field.trim();
  if (type !== '') return field === '' ? type : `${type} ${field}`;
  const level = degree.level === 'other' ? '' : COPY.profile.degreeLevels[degree.level];
  return level === '' ? field : field === '' ? level : `${level} in ${field}`;
}

/** How complete a profile is for the done view's meter, in percent: the set-up check's five items (first, last, email,
 *  phone, place), its two kinds of history, and a resume, eight in all. */
export function completeness(profile: AutofillProfile, accountEmail: string | null, hasResume: boolean): number {
  const has = (text: string) => text.trim() !== '';
  const { address } = profile.contact;
  const items = [
    has(profile.name.first),
    has(profile.name.last),
    has(profile.contact.email) || has(accountEmail ?? ''),
    has(profile.contact.phone.number),
    has(address.city) || address.country !== null,
    profile.experience.length > 0,
    profile.education.length > 0,
    hasResume,
  ];
  return Math.round((items.filter(Boolean).length / items.length) * 100);
}

/** A field as the practice form holds it: its value, and who wrote it ('practice': the practice fill; 'person': the
 *  person's own input, an Attach among them; null: no one yet). */
export interface FieldState {
  value: string;
  by: 'practice' | 'person' | null;
}

export type PracticeFields = Record<PracticeKey, FieldState>;

/** Every field empty, as the form loads. */
export function emptyFields(): PracticeFields {
  return Object.fromEntries(PRACTICE_FIELDS.map((field) => [field.key, { value: '', by: null }])) as PracticeFields;
}

/** The required fields of a page still empty. */
export function requiredLeft(fields: PracticeFields, step: PracticeStep): number {
  return fieldsOf(step).filter((field) => field.required && fields[field.key].value.trim() === '').length;
}

/** Why a field the fill left empty is empty, as the real fill says it. */
function emptyReason(key: PracticeKey): ReasonCode {
  if (key === 'resume') return 'resume-unavailable';
  if (key === 'coverLetter') return 'cover-letter-unavailable';
  return 'no-profile-value';
}

/** How the practice fill's write of a field ends, as the real fill's would: provenance, reason and status. */
function writeOf(key: PracticeKey): { provenance: Provenance; reason: ReasonCode; status: 'verified' | 'filled';
  matcherStage: 'exact' | 'not-applicable' } {
  if (key === 'whyFit') return { provenance: 'llm-draft', reason: 'llm-draft-written', status: 'filled', matcherStage: 'not-applicable' };
  if (key === 'gender' || key === 'veteran') {
    return { provenance: 'rule', reason: 'eeo-decline-default', status: 'verified', matcherStage: 'exact' };
  }
  if (key === 'coverLetter') {
    return { provenance: 'profile', reason: 'cover-letter-written', status: 'verified', matcherStage: 'not-applicable' };
  }
  return { provenance: 'profile', reason: 'ok', status: 'verified', matcherStage: 'exact' };
}

/** A report row. */
type Row = FrameReport['fields'][number];

/** The report row of one field as it stands. */
export function rowOf(field: PracticeField, state: FieldState): Row {
  const base = {
    key: field.key, label: TUTORIAL_COPY.posting.labels[field.key], kind: field.kind, category: field.category,
    section: TUTORIAL_COPY.posting.stepTitles[field.step], required: field.required, confidence: 1,
  };
  const empty = state.value.trim() === '';
  if (empty) {
    return { ...base, status: 'flagged', provenance: null, matcherStage: 'exact', reason: emptyReason(field.key),
      wrote: false, verification: 'not-applicable', needsUserAction: false };
  }
  if (state.by === 'person') {
    return { ...base, status: 'verified', provenance: null, matcherStage: 'exact', reason: 'changed-by-you', wrote: false,
      verification: 'not-checked', needsUserAction: false, detail: { filledByYou: true } };
  }
  const write = writeOf(field.key);
  return { ...base, status: write.status, provenance: write.provenance, matcherStage: write.matcherStage,
    reason: write.reason, wrote: true, verification: write.status === 'verified' ? 'verified' : 'not-checked',
    needsUserAction: false };
}

/** Where the practice fill of a page stands: reading the page, writing its fields (the one now, those still to come),
 *  or at rest (a Submit pressed waits for its confirmation). */
export type FillPhase =
  | { kind: 'scan' }
  | { kind: 'fill'; current: PracticeKey | null; pending: readonly PracticeKey[] }
  | { kind: 'rest'; pressed: boolean };

/** The page's frame report, as the content script would push it: the page's rows (none while it reads the page), its
 *  live progress while it writes, and its buttons at rest. `revision` orders the reports. */
export function reportOf(step: PracticeStep, phase: FillPhase, fields: PracticeFields, revision: number): FrameReport {
  const rows = phase.kind === 'scan' ? [] : fieldsOf(step).map((field) => rowOf(field, fields[field.key]));
  const left = requiredLeft(fields, step);
  const status = phase.kind === 'scan' ? 'scan-step' : phase.kind === 'fill' ? 'fill-step' : 'review';
  return {
    v: 1,
    runId: `practice-${step}`,
    frameId: PRACTICE_FRAME_ID,
    platform: 'greenhouse',
    adapter: 'greenhouse',
    mode: 'fill',
    status,
    pauseReason: null,
    step: { index: step - 1, of: PRACTICE_STEPS, progress: TUTORIAL_COPY.posting.step(step, PRACTICE_STEPS) },
    fields: rows,
    ...(phase.kind === 'fill' ? { filling: { current: phase.current, pending: [...phase.pending] } } : {}),
    ...(phase.kind !== 'rest' ? {} : step === 1
      ? { buttons: { final: 'not-final' as const, next: true, submit: false, ...(left > 0 ? { requiredLeft: left } : {}) } }
      : { buttons: { final: 'final' as const, next: false, submit: true, ...(phase.pressed ? { pressed: 'submit' as const } : {}) } }),
    notices: [],
    counters: { passes: phase.kind === 'scan' ? 0 : 1, hiddenControlsIgnored: 0, deferredFields: 0 },
    updatedAt: revision,
  };
}
