/*
 * canonicalizeProfile (docs/design/core.md §2.7, docs/ARCHITECTURE.md "Building the profile"): TailorIT's two wire
 * parts in, the canonical Profile out, entities rather than strings (Requirement A). The worker runs it once per
 * profile fetch, over data its zod schemas have already validated; it is pure, never guesses, and its issues carry a
 * path and a code, never a value. Phase 1's canonicalizers do the entity work: institutions (by id, then name, then
 * the entry's location), degrees, fields of study (CIP), countries and regions.
 *
 * The sensitive part maps tri-state: not provided becomes absent (the question is left blank and flagged), declined
 * becomes {kind: 'decline'} (the form's decline option, else blank), and a value becomes {kind: 'value'}. An answer
 * holding anything outside its closed list is absent as a whole, never a subset, so the field stays blank. Without the
 * sensitive part every one of those answers is absent and sensitiveState is 'not-loaded'; only the worker knows
 * 'not-shared' (a 403).
 *
 * The wire profile names the resume only by id, or not at all ("TailorIT's best match for each job"), so `resume` is
 * left absent here: the worker attaches the file it will upload, the lookup's suggestedResume, with attachResume.
 *
 * A phone number's calling code is read with the E.164 table (callingCodes.ts), with or without spaces
 * ("+15125550147"), and its country comes from that code; the address decides only among the countries that share it,
 * or when the number has no code (the review, CORE-7 and CORE-18).
 *
 * Snapshot round 2 (2026-11-07, TailorIT's contract of the same day): the name's suffix and the phone's extension (in
 * the contract since its first version) and the new values are mapped too: the phone's device type, X and Telegram,
 * the relocation places, the certifications, the referral answer's kind (with no answer text, a referral of its kind
 * alone: `{id: 'other', category}`, which the referral value reads as no answer); from the sensitive part the Asian
 * subgroups (only beside `asian` among the races), race and sexual orientation in the person's words, active duty,
 * transgender, and the screening answers (a restrictive agreement, government service, relatives at a company,
 * essential functions, a clearance, citizenships), each tri-state as the others. A copy of either part older than
 * them (no such key) maps as if not given.
 *
 * 2026-12-11 (the owner's "basic information": TailorIT's contract of the same day): each work entry's employer
 * details (its website and phone, the supervisor, whether it may be contacted, the reason for leaving), the
 * references, and how "Were you referred by an employee?" is answered, each only when given, mapped the same way.
 *
 * 2026-12-13 (the owner: "Country, City, County, I have a preferred or chosen name, ... should be in profile info. so
 * they should be filled from profile(not AI, or the other). Current Profile info is not enough"; TailorIT's contract
 * of the same day): the name's prefix, a preferred last name, other names and how to say the name; a third address
 * line and the county; a second phone (its calling code and country read as the main phone's) and a second email; and
 * the person's choices about texts, WhatsApp, other jobs, the contact method, the kinds of work, days, shifts, hours,
 * on-call work, overtime, office days, a driver's license and transportation. Each is absent when empty or not said
 * (null, [] or ''), so a question about it is answered as before; a copy older than them (no such key) maps the same.
 * A value outside its list is left out, with the issue value-unknown; a list keeps its known values, in the list's own
 * order.
 */
import type { AutofillProfile, AutofillResumeChoice, AutofillSensitive, SensitiveAnswer } from '../../contract/tailorit';
import { GENDERS, PROFICIENCIES, RACES, WORK_STATUSES, type Gender, type Race, type WorkStatus } from '../enums';
import {
  AGREEMENT_KINDS, ASIAN_SUBGROUPS, CLEARANCE_LEVELS, CONTACT_METHODS, EMPLOYMENT_TYPES, NAME_PREFIXES, PHONE_DEVICE_TYPES,
  REFERRAL_CATEGORIES, SEXUAL_ORIENTATIONS, WEEKDAYS, WORK_SHIFTS, type AsianSubgroup, type EducationEntry,
  type ExperienceEntry, type Explicit, type PhoneNumber, type PlaceRef, type Profile, type Reference, type Salary,
  type SensitiveState, type SexualOrientation, type StartDate, type Supervisor, type WorkAuthorization, type YearMonth,
  type Ymd,
} from '../types/profile';
import { resolveText } from '../vocab/lookup';
import type { LanguageEntity, ReferralEntity, Vocab } from '../vocab/types';
import { callingCodeOf, CALLING_CODES } from './callingCodes';
import { canonicalDegree } from './degreeParse';
import {
  canonicalCountry, canonicalField, canonicalInstitution, canonicalRegion, type CanonicalizeIssue,
  type CanonicalizeIssueCode,
} from './entities';
import { EDITOR_ENTRY_ID } from './resume-summaries';

/** canonicalizeProfile's answer. */
export interface CanonicalizeResult {
  profile: Profile;
  issues: CanonicalizeIssue[];
  /** 'loaded' when the sensitive part was given, else 'not-loaded'. Only the worker knows 'not-shared' (a 403). */
  sensitiveState: SensitiveState;
}

/** Spaces collapsed and trimmed. */
const tidy = (text: string): string => text.replace(/\s+/g, ' ').trim();

/** A year and maybe a month from "2021" or "2021-09"; undefined for null or a malformed text. */
function yearMonth(text: string | null): YearMonth | undefined | 'invalid' {
  if (text === null || text.trim() === '') return undefined;
  const match = /^(\d{4})(?:-(\d{2}))?$/.exec(text.trim());
  if (!match) return 'invalid';
  const y = Number(match[1]);
  if (match[2] === undefined) return { y };
  const m = Number(match[2]);
  return m >= 1 && m <= 12 ? { y, m } : 'invalid';
}

/** A calendar date from "2026-12-01"; undefined for null, 'invalid' for a malformed one or a day that does not exist. */
function calendarDate(text: string | null): Ymd | undefined | 'invalid' {
  if (text === null) return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim());
  if (!match) return 'invalid';
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const days = [31, y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return m >= 1 && m <= 12 && d >= 1 && d <= days[m - 1]! ? { y, m, d } : 'invalid';
}

/** Whether a year and maybe a month lie after `now`: a later year, or this year and a later month. */
function isAfter(date: YearMonth, now: Ymd): boolean {
  return date.y > now.y || (date.y === now.y && date.m !== undefined && date.m > now.m);
}

/** "City, ST" in the US and Canada, "City, Region, Country" elsewhere, from the parts that are known; '' for none. */
export function placeText(place: { city?: string; region?: { code?: string; name: string }; country?: string },
  vocab: Vocab): string {
  const region = place.region ? place.region.code ?? place.region.name : undefined;
  const northAmerica = place.country === 'US' || place.country === 'CA';
  const countryName = place.country && !northAmerica
    ? vocab.countries.byAlpha2(place.country)?.name ?? place.country : undefined;
  return [place.city, region, countryName].filter((part): part is string => part !== undefined && part !== '')
    .join(', ');
}

/** The issues met while building one profile, and the helpers that record them. */
class Issues {
  readonly list: CanonicalizeIssue[] = [];
  add(path: string, code: CanonicalizeIssueCode): void {
    this.list.push({ path, code });
  }
  take<T>(result: { value: T; issues: CanonicalizeIssue[] }): T {
    this.list.push(...result.issues);
    return result.value;
  }
}

/** A tri-state answer (§2.7): not provided is absent, declined is a decline, and a value is kept when `check` accepts
 *  it, else absent as a whole with the issue `code`. */
function explicit<T, U>(answer: SensitiveAnswer<T>, path: string, issues: Issues, convert: (value: T) => U | null,
  code: CanonicalizeIssueCode = 'value-unknown'): Explicit<U> | undefined {
  if (answer.state === 'not_provided') return undefined;
  if (answer.state === 'declined') return { kind: 'decline' };
  const value = convert(answer.value);
  if (value === null) {
    issues.add(path, code);
    return undefined;
  }
  return { kind: 'value', value };
}

const inList = <T extends string>(list: readonly T[], value: string): value is T => (list as readonly string[]).includes(value);

/** A place from the wire's city, region and country, the region read within its country. */
function placeOf(place: { city: string; region: string; country: string | null }, path: string, issues: Issues,
  vocab: Vocab): PlaceRef | undefined {
  const city = tidy(place.city);
  const country = place.country === null ? undefined : issues.take(canonicalCountry(place.country, vocab,
    `${path}.country`)) || undefined;
  const region = tidy(place.region) === '' ? undefined
    : issues.take(canonicalRegion(place.region, country, vocab, `${path}.region`));
  if (city === '' && region === undefined && country === undefined) return undefined;
  const parts = { ...(city !== '' ? { city } : {}), ...(region ? { region } : {}), ...(country ? { country } : {}) };
  return { text: placeText(parts, vocab), ...parts };
}

/** One education entry. */
function educationOf(entry: AutofillProfile['education'][number], index: number, issues: Issues, vocab: Vocab,
  now: Ymd): EducationEntry {
  const path = `education[${index}]`;
  const { location } = entry;
  const institution = issues.take(canonicalInstitution({
    name: entry.institution.canonicalName,
    aliases: entry.institution.aliases,
    ...(entry.institution.ids ? { ids: entry.institution.ids } : {}),
    location: { city: location.city, region: location.region, ...(location.country ? { country: location.country } : {}) },
  }, vocab, `${path}.institution`));
  const degree = issues.take(canonicalDegree({
    level: entry.degree.level,
    ...(tidy(entry.degree.type) !== '' ? { type: entry.degree.type } : {}),
    ...(tidy(entry.degree.field) !== '' ? { field: entry.degree.field } : {}),
    ...(entry.degree.cip ? { cip: entry.degree.cip } : {}),
  }, vocab, `${path}.degree`));
  const minor = tidy(entry.minor) === '' ? undefined
    : issues.take(canonicalField({ text: entry.minor }, vocab, `${path}.minor`));
  const startDate = yearMonth(entry.startDate);
  const endDate = yearMonth(entry.endDate);
  if (startDate === 'invalid') issues.add(`${path}.startDate`, 'date-invalid');
  if (endDate === 'invalid') issues.add(`${path}.endDate`, 'date-invalid');
  const end = endDate === 'invalid' ? undefined : endDate;
  return {
    institution, degree,
    ...(minor ? { minor } : {}),
    ...(startDate && startDate !== 'invalid' ? { startDate } : {}),
    ...(end ? { endDate: end } : {}),
    inProgress: entry.current || (end !== undefined && isAfter(end, now)),
    ...(entry.gpa ? { gpa: { value: entry.gpa.value, scale: entry.gpa.scale } } : {}),
  };
}

/** One work entry. */
function experienceOf(entry: AutofillProfile['experience'][number], index: number, issues: Issues, vocab: Vocab):
  ExperienceEntry {
  const path = `experience[${index}]`;
  const location = placeOf(entry.location, `${path}.location`, issues, vocab);
  const startDate = yearMonth(entry.startDate);
  const endDate = yearMonth(entry.endDate);
  if (startDate === 'invalid') issues.add(`${path}.startDate`, 'date-invalid');
  if (endDate === 'invalid') issues.add(`${path}.endDate`, 'date-invalid');
  const description = entry.description.trim();
  return {
    // 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
    // profiles. They will be fetched from resume."): the role's random editor id, by which the run's resume's role is
    // matched (core/profile/resume-summaries.ts); never another kind of id.
    ...(EDITOR_ENTRY_ID.test(entry.id) ? { id: entry.id } : {}),
    company: tidy(entry.company), title: tidy(entry.title),
    ...(location ? { location } : {}),
    ...(startDate && startDate !== 'invalid' ? { startDate } : {}),
    // "I currently work here" leaves the end date alone.
    ...(endDate && endDate !== 'invalid' && !entry.current ? { endDate } : {}),
    current: entry.current,
    ...(description !== '' ? { description } : {}),
    ...employerDetailsOf(entry),
  };
}

/** 2026-12-11: a work entry's employer details (its website and phone, the supervisor, whether the employer may be
 *  contacted, the reason for leaving), each only when given. A copy older than them (no such key) maps as not given.
 *  2026-12-15: and the role's street address (the owner: "When each roles on work experience ask for address, city,
 *  state, They should be fetched from profile info"), likewise. */
function employerDetailsOf(entry: Partial<Pick<AutofillProfile['experience'][number], 'website' | 'phone'
  | 'supervisor' | 'mayContact' | 'reasonForLeaving' | 'address' | 'employmentType'>>): Partial<ExperienceEntry> {
  const website = (entry.website ?? '').trim();
  const phone = tidy(entry.phone ?? '');
  const given = entry.supervisor;
  const supervisor: Supervisor = {};
  for (const part of ['name', 'title', 'phone', 'email'] as const) {
    const text = tidy(given?.[part] ?? '');
    if (text !== '') supervisor[part] = text;
  }
  const reason = (entry.reasonForLeaving ?? '').trim();
  const address = tidy(entry.address ?? '');
  return {
    ...(website !== '' ? { website } : {}),
    ...(phone !== '' ? { phone } : {}),
    ...(Object.keys(supervisor).length > 0 ? { supervisor } : {}),
    ...(typeof entry.mayContact === 'boolean' ? { mayContact: entry.mayContact } : {}),
    ...(reason !== '' ? { reasonForLeaving: reason } : {}),
    ...(address !== '' ? { address } : {}),
    // 2026-12-16: the role's employment type, one the list knows.
    ...(entry.employmentType != null && inList(EMPLOYMENT_TYPES, entry.employmentType)
      ? { employmentType: entry.employmentType } : {}),
  };
}

/** 2026-12-11: the references, in order, each with its name (one without a name is left out) and what else was
 *  given. A copy older than them maps as none. */
function referencesOf(list: AutofillProfile['references'] | undefined): Reference[] {
  return (list ?? []).flatMap((entry) => {
    const name = tidy(entry.name);
    if (name === '') return [];
    const reference: Reference = { name };
    for (const part of ['relationship', 'company', 'title', 'phone', 'email'] as const) {
      const text = tidy(entry[part]);
      if (text !== '') reference[part] = text;
    }
    if (typeof entry.yearsKnown === 'number') reference.yearsKnown = entry.yearsKnown;
    return [reference];
  });
}

/** The work authorization rows of the sensitive part, one per country. */
function workAuthorizationOf(rows: AutofillSensitive['workAuthorization'], issues: Issues): WorkAuthorization[] {
  return rows.map((row, index) => {
    const path = `workAuthorization[${index}]`;
    const bool = (value: boolean) => value;
    // 2026-12-17 (§75): the row's own answer to "Are you a citizen of …?"; a copy older than it has none.
    const citizen = row.citizen === undefined ? undefined : explicit(row.citizen, `${path}.citizen`, issues, bool);
    const authorized = explicit(row.authorized, `${path}.authorized`, issues, bool);
    const sponsorshipNow = explicit(row.sponsorshipNow, `${path}.sponsorshipNow`, issues, bool);
    const sponsorshipFuture = explicit(row.sponsorshipFuture, `${path}.sponsorshipFuture`, issues, bool);
    const status = explicit(row.status, `${path}.status`, issues,
      (value: string): WorkStatus | null => (inList(WORK_STATUSES, value) ? value : null));
    return {
      country: row.country,
      ...(citizen ? { citizen } : {}),
      ...(authorized ? { authorized } : {}),
      ...(sponsorshipNow ? { sponsorshipNow } : {}),
      ...(sponsorshipFuture ? { sponsorshipFuture } : {}),
      ...(status ? { status } : {}),
    };
  });
}

/** The self-identification answers of the sensitive part (§2.7): each absent as a whole when it holds an unknown
 *  value. */
function eeoOf(eeo: AutofillSensitive['eeo'], issues: Issues): Profile['eeo'] {
  const code = 'eeo-value-unknown';
  const gender = explicit(eeo.gender, 'eeo.gender', issues, (value): { identity: Gender; selfDescribed?: string } | null => {
    if (!inList(GENDERS, value.identity)) return null;
    const words = tidy(value.selfDescribed);
    return value.identity === 'self-describe' && words !== '' ? { identity: value.identity, selfDescribed: words }
      : { identity: value.identity };
  }, code);
  const hispanicLatino = explicit(eeo.hispanicOrLatino, 'eeo.hispanicLatino', issues, (value: boolean) => value, code);
  const race = explicit(eeo.races, 'eeo.race', issues, (value: string[]): Race[] | null => {
    const races = [...new Set(value)];
    return races.length > 0 && races.every((item) => inList(RACES, item)) ? races as Race[] : null;
  }, code);
  // Snapshot round 2: active duty, when the copy carries it.
  const veteran = explicit(eeo.veteran, 'eeo.veteran', issues, (value) => (value.isProtectedVeteran && !value.isVeteran
    ? null : { veteran: value.isVeteran, protected: value.isProtectedVeteran,
      ...(typeof value.isActiveDuty === 'boolean' ? { activeDuty: value.isActiveDuty } : {}) }), code);
  const disability = explicit(eeo.disability, 'eeo.disability', issues, (value: boolean) => value, code);
  // Snapshot round 2: each absent in a copy older than it.
  const subgroups = [...new Set(eeo.raceSubgroups ?? [])];
  const asian = race?.kind === 'value' && race.value.includes('asian');
  if (!subgroups.every((item) => inList(ASIAN_SUBGROUPS, item))) issues.add('eeo.raceSubgroups', code);
  const raceSubgroups = asian && subgroups.every((item) => inList(ASIAN_SUBGROUPS, item))
    ? subgroups as AsianSubgroup[] : [];
  const raceSelfDescribed = tidy(eeo.raceSelfDescribed ?? '');
  const sexualOrientation = eeo.sexualOrientation === undefined ? undefined
    : explicit(eeo.sexualOrientation, 'eeo.sexualOrientation', issues,
      (value): { values: SexualOrientation[]; selfDescribed?: string } | null => {
        const values = [...new Set(value.values)];
        if (values.length === 0 || !values.every((item) => inList(SEXUAL_ORIENTATIONS, item))) return null;
        const words = tidy(value.selfDescribed);
        return { values: values as SexualOrientation[],
          ...(values.includes('self-describe') && words !== '' ? { selfDescribed: words } : {}) };
      }, code);
  const transgender = eeo.transgender === undefined ? undefined
    : explicit(eeo.transgender, 'eeo.transgender', issues, (value: boolean) => value, code);
  return {
    ...(gender ? { gender } : {}),
    ...(hispanicLatino ? { hispanicLatino } : {}),
    ...(race ? { race } : {}),
    ...(veteran ? { veteran } : {}),
    ...(disability ? { disability } : {}),
    ...(raceSubgroups.length > 0 ? { raceSubgroups } : {}),
    ...(raceSelfDescribed !== '' ? { raceSelfDescribed } : {}),
    ...(sexualOrientation ? { sexualOrientation } : {}),
    ...(transgender ? { transgender } : {}),
  };
}

/** The polygraphs a clearance may name (the contract's POLYGRAPH_KINDS). */
const POLYGRAPHS = ['none', 'ci', 'full-scope'] as const;

/** Snapshot round 2: the screening answers of the sensitive part's `legal` (each absent in a copy older than it). */
function screeningOf(legal: AutofillSensitive['legal'], issues: Issues, vocab: Vocab):
  Omit<Profile['screening'], 'over18' | 'criminalRecord'> {
  const bool = (value: boolean) => value;
  const restrictiveAgreement = legal.restrictiveAgreement === undefined ? undefined
    : explicit(legal.restrictiveAgreement, 'screening.restrictiveAgreement', issues, bool);
  const essentialFunctions = legal.essentialFunctions === undefined ? undefined
    : explicit(legal.essentialFunctions, 'screening.essentialFunctions', issues, bool);
  // 2026-12-16: fired or asked to resign; a conflict of interest (absent in a copy older than them).
  const terminated = legal.terminated === undefined ? undefined
    : explicit(legal.terminated, 'screening.terminated', issues, bool);
  const conflictOfInterest = legal.conflictOfInterest === undefined ? undefined
    : explicit(legal.conflictOfInterest, 'screening.conflictOfInterest', issues, bool);
  // 2026-12-16: a background that may affect a clearance or Public Trust; a federal health care program exclusion.
  const clearanceConcern = legal.clearanceConcern === undefined ? undefined
    : explicit(legal.clearanceConcern, 'screening.clearanceConcern', issues, bool);
  const healthcareExclusion = legal.healthcareExclusion === undefined ? undefined
    : explicit(legal.healthcareExclusion, 'screening.healthcareExclusion', issues, bool);
  const governmentService = legal.governmentService === undefined ? undefined
    : explicit(legal.governmentService, 'screening.governmentService', issues, (value) => ({
      military: value.military,
      // A year only beside the service it ends; none while it goes on.
      ...(value.military && value.militaryEndYear !== null ? { militaryEndYear: value.militaryEndYear } : {}),
      government: value.government,
      ...(value.government && value.governmentEndYear !== null ? { governmentEndYear: value.governmentEndYear } : {}),
    }));
  const relativesAt = legal.relativesAt === undefined ? undefined
    : explicit(legal.relativesAt, 'screening.relativesAt', issues, (value: string[]) => distinct(value));
  const clearance = legal.clearance === undefined ? undefined
    : explicit(legal.clearance, 'screening.clearance', issues, (value) => {
      if (!inList(CLEARANCE_LEVELS, value.level)) return null;
      if (value.polygraph !== null && !inList(POLYGRAPHS, value.polygraph)) return null;
      return { level: value.level, ...(value.active !== null ? { active: value.active } : {}),
        ...(value.polygraph !== null ? { polygraph: value.polygraph } : {}) };
    });
  // Citizenships: ISO alpha-2 codes the vocabulary knows, the first a "Country of Origin"; an unknown one drops the
  // answer as a whole.
  const citizenships = legal.citizenships === undefined ? undefined
    : explicit(legal.citizenships, 'screening.citizenships', issues, (value: string[]) => {
      const codes = [...new Set(value)];
      return codes.length > 0 && codes.every((item) => vocab.countries.byAlpha2(item) !== undefined) ? codes : null;
    });
  return {
    ...(restrictiveAgreement ? { restrictiveAgreement } : {}),
    ...(terminated ? { terminated } : {}),
    ...(conflictOfInterest ? { conflictOfInterest } : {}),
    ...(clearanceConcern ? { clearanceConcern } : {}),
    ...(healthcareExclusion ? { healthcareExclusion } : {}),
    ...(governmentService ? { governmentService } : {}),
    ...(relativesAt ? { relativesAt } : {}),
    ...(essentialFunctions ? { essentialFunctions } : {}),
    ...(clearance ? { clearance } : {}),
    ...(citizenships ? { citizenships } : {}),
  };
}

/** When the person can start: an explicit date, else a notice period (none is "immediately"). */
function startDateOf(preferences: AutofillProfile['preferences'], issues: Issues): StartDate | undefined {
  const date = calendarDate(preferences.earliestStartDate);
  if (date === 'invalid') issues.add('preferences.startDate', 'date-invalid');
  else if (date !== undefined) return { kind: 'date', date };
  const weeks = preferences.noticePeriodWeeks;
  if (weeks === null) return undefined;
  return weeks === 0 ? { kind: 'immediately' } : { kind: 'notice', weeks };
}

/** "How did you hear about us": the referral vocabulary's id, else 'other' with the person's words; with its kind
 *  (snapshot round 2), and with no words but a kind, the kind alone (`{id: 'other', category}`). */
function referralOf(text: string, kind: string | null | undefined, issues: Issues, vocab: Vocab):
  Profile['referralSource'] {
  const words = tidy(text);
  const category = kind !== null && kind !== undefined && inList(REFERRAL_CATEGORIES, kind) ? kind : undefined;
  if (kind !== null && kind !== undefined && category === undefined) {
    issues.add('preferences.referralSourceCategory', 'value-unknown');
  }
  const withKind = category === undefined ? {} : { category };
  if (words === '') return category === undefined ? undefined : { id: 'other', ...withKind };
  const resolution = resolveText(vocab, 'referral', words);
  const entity = resolution.id === null ? undefined : vocab.entity(resolution.id);
  if (entity?.kind === 'referral') return { id: (entity as ReferralEntity).answerId, ...withKind };
  issues.add('referralSource', 'referral-not-in-vocab');
  return { id: 'other', otherText: words, ...withKind };
}

/** Snapshot round 2: the certifications, each with its name (trimmed; one without a name is left out), its issuer
 *  and its year when known. */
function certificationsOf(list: AutofillProfile['certifications'] | undefined): NonNullable<Profile['certifications']> {
  return (list ?? []).flatMap((entry) => {
    const name = tidy(entry.name);
    if (name === '') return [];
    const issuer = tidy(entry.issuer);
    return [{ name, ...(issuer !== '' ? { issuer } : {}), ...(entry.year !== null ? { year: entry.year } : {}) }];
  });
}

/** The languages, each with its code when the vocabulary knows its name. */
function languagesOf(languages: AutofillProfile['languages'], issues: Issues, vocab: Vocab): Profile['languages'] {
  return languages.map((entry, index) => {
    const name = tidy(entry.language);
    const resolution = resolveText(vocab, 'language', name);
    const entity = resolution.id === null ? undefined : vocab.entity(resolution.id);
    const code = entity?.kind === 'language' ? (entity as LanguageEntity).code : undefined;
    if (code === undefined) issues.add(`languages[${index}]`, 'language-not-in-vocab');
    const proficiency = entry.proficiency !== null && inList(PROFICIENCIES, entry.proficiency) ? entry.proficiency
      : undefined;
    if (entry.proficiency !== null && proficiency === undefined) issues.add(`languages[${index}].proficiency`, 'value-unknown');
    return { ...(code !== undefined ? { code } : {}), name, ...(proficiency ? { proficiency } : {}) };
  });
}

/** Each text once (compared without case), in order, empty ones left out. */
function distinct(texts: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of texts) {
    const text = tidy(raw);
    if (text === '' || seen.has(text.toLowerCase())) continue;
    seen.add(text.toLowerCase());
    out.push(text);
  }
  return out;
}

/**
 * The phone's country (the review, CORE-7). A number with a calling code is the code's country: the one the phone or
 * the address names among the countries that share the code, else the code's only country. A country the phone names
 * that does not use the code, or a shared code that neither the phone nor the address settles while the address names
 * another country ("+1 ..." with an address in Britain), gives none, with an issue, so the phone's country field is
 * left blank and flagged. A number with no code takes the phone's own country, else the address's.
 */
function phoneCountryOf(code: string | undefined, own: string | undefined, address: string | undefined,
  issues: Issues, path = 'contact.phone.country'): string | undefined {
  if (code === undefined) return own ?? address;
  const sharing = CALLING_CODES[code]!;
  if (own !== undefined && sharing.includes(own)) return own;
  if (own === undefined && address !== undefined && sharing.includes(address)) return address;
  if (own === undefined && sharing.length === 1) return sharing[0];
  if (own !== undefined || address !== undefined) issues.add(path, 'phone-country-mismatch');
  return undefined;
}

/** 2026-12-13: a second phone, read as the main phone is (its calling code, then its country from the code or the
 *  address); undefined when not given. */
function altPhoneOf(text: string, address: string | undefined, issues: Issues): PhoneNumber | undefined {
  const phoneText = tidy(text);
  if (phoneText === '') return undefined;
  const callingCode = callingCodeOf(phoneText);
  const country = phoneCountryOf(callingCode, undefined, address, issues, 'contact.altPhone.country');
  return { text: phoneText, digits: phoneText.replace(/\D/g, ''),
    ...(callingCode !== undefined ? { countryCallingCode: callingCode } : {}), ...(country ? { country } : {}) };
}

/** 2026-12-13: a yes or no the person chose (true, false); undefined when not said, or (with an issue) unknown. */
/** 2026-12-16: a date of birth ("1990-04-12") as its day, or null for one that names no day of the calendar. */
function birthDateOf(value: string): Ymd | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match === null) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const day = new Date(Date.UTC(y, m - 1, d));
  return day.getUTCFullYear() === y && day.getUTCMonth() === m - 1 && day.getUTCDate() === d ? { y, m, d } : null;
}

/** 2026-12-16: a person's age in whole years on `on`, born on `birth`: a birthday on 29 February counts from 1 March in
 *  a year without one. */
export function ageOn(birth: Ymd, on: Ymd): number {
  return on.y - birth.y - (on.m < birth.m || (on.m === birth.m && on.d < birth.d) ? 1 : 0);
}

function yesNoOf(value: string | null | undefined, path: string, issues: Issues): boolean | undefined {
  if (value === null || value === undefined) return undefined;
  if (value === 'yes' || value === 'no') return value === 'yes';
  issues.add(path, 'value-unknown');
  return undefined;
}

/** 2026-12-13: the chosen values of a closed list, each once and in the list's own order; one outside the list is left
 *  out with an issue. */
function choicesOf<T extends string>(list: readonly T[], values: readonly string[] | undefined, path: string,
  issues: Issues): T[] {
  const chosen = values ?? [];
  if (chosen.some((value) => !inList(list, value))) issues.add(path, 'value-unknown');
  return list.filter((item) => chosen.includes(item));
}

/** 2026-12-13: the entries of `values` that hold a value (a choice not said is left out). */
function givenOf<T extends Record<string, boolean | undefined>>(values: T): { [K in keyof T]?: boolean } {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)) as
    { [K in keyof T]?: boolean };
}

/** 2026-12-13: a whole number from `min` to `max`; undefined when not said, or (with an issue) out of range. */
function wholeOf(value: number | null | undefined, min: number, max: number, path: string,
  issues: Issues): number | undefined {
  if (value === null || value === undefined) return undefined;
  if (Number.isInteger(value) && value >= min && value <= max) return value;
  issues.add(path, 'value-unknown');
  return undefined;
}

/** TailorIT's two wire parts in, the canonical Profile out (§2.7). */
export function canonicalizeProfile(profile: AutofillProfile, sensitive: AutofillSensitive | null, vocab: Vocab,
  now: Ymd): CanonicalizeResult {
  const issues = new Issues();
  const { name, contact, links, preferences } = profile;
  const first = tidy(name.first);
  const middle = tidy(name.middle);
  const last = tidy(name.last);
  const suffix = tidy(name.suffix);
  const preferred = tidy(name.preferred);
  // 2026-12-13: the name's new parts; absent in a copy older than them.
  const wirePrefix = name.prefix ?? null;
  if (wirePrefix !== null && !inList(NAME_PREFIXES, wirePrefix)) issues.add('identity.prefix', 'value-unknown');
  const prefix = wirePrefix !== null && inList(NAME_PREFIXES, wirePrefix) ? wirePrefix : undefined;
  const preferredLast = tidy(name.preferredLast ?? '');
  const otherNames = distinct(name.otherNames ?? []).slice(0, 5);
  const pronunciation = tidy(name.pronunciation ?? '');
  const pronouns = sensitive ? explicit(sensitive.eeo.pronouns, 'identity.pronouns', issues,
    (value: string) => (tidy(value) === '' ? null : tidy(value))) : undefined;

  const { address: wireAddress } = contact;
  const addressCountry = wireAddress.country === null ? undefined
    : issues.take(canonicalCountry(wireAddress.country, vocab, 'address.country')) || undefined;

  const phoneText = tidy(contact.phone.number);
  const callingCode = phoneText === '' ? undefined : callingCodeOf(phoneText);
  const phoneCountry = phoneText === '' ? undefined
    : phoneCountryOf(callingCode, contact.phone.country ?? undefined, addressCountry, issues);
  // Snapshot round 2: the extension (digits) and the device type, beside a number.
  const extension = contact.phone.extension.replace(/\D/g, '');
  const phoneType = contact.phone.type ?? null;
  if (phoneType !== null && !inList(PHONE_DEVICE_TYPES, phoneType)) issues.add('contact.phone.type', 'value-unknown');
  const phone = phoneText === '' ? undefined : {
    text: phoneText, digits: phoneText.replace(/\D/g, ''),
    ...(callingCode !== undefined ? { countryCallingCode: callingCode } : {}),
    ...(phoneCountry ? { country: phoneCountry } : {}),
    ...(extension !== '' ? { extension } : {}),
    ...(phoneType !== null && inList(PHONE_DEVICE_TYPES, phoneType) ? { type: phoneType } : {}),
  };
  const addressRegion = tidy(wireAddress.region) === '' ? undefined
    : issues.take(canonicalRegion(wireAddress.region, addressCountry, vocab, 'address.region'));
  const addressParts = {
    ...(tidy(wireAddress.line1) !== '' ? { line1: tidy(wireAddress.line1) } : {}),
    ...(tidy(wireAddress.line2) !== '' ? { line2: tidy(wireAddress.line2) } : {}),
    // 2026-12-13: absent in a copy older than them.
    ...(tidy(wireAddress.line3 ?? '') !== '' ? { line3: tidy(wireAddress.line3 ?? '') } : {}),
    ...(tidy(wireAddress.city) !== '' ? { city: tidy(wireAddress.city) } : {}),
    ...(tidy(wireAddress.county ?? '') !== '' ? { county: tidy(wireAddress.county ?? '') } : {}),
    ...(addressRegion ? { region: addressRegion } : {}),
    ...(tidy(wireAddress.postalCode) !== '' ? { postalCode: tidy(wireAddress.postalCode) } : {}),
    ...(addressCountry ? { country: addressCountry } : {}),
  };
  const link = (url: string) => (url.trim() === '' ? undefined : url.trim());
  const linkedin = link(links.linkedin);
  const github = link(links.github);
  const portfolio = link(links.portfolio);
  const website = link(links.website);
  // Snapshot round 2: absent in a copy older than them.
  const x = link(links.x ?? '');
  const telegram = link(links.telegram ?? '');

  const salary = sensitive ? explicit(sensitive.compensation.expectedSalary, 'preferences.expectedSalary', issues,
    (value): Salary => ({ min: value.min, ...(value.max !== null ? { max: value.max } : {}), currency: value.currency,
      period: value.period })) : undefined;
  const startDate = startDateOf(preferences, issues);
  const relocation: Explicit<boolean> | undefined = preferences.willingToRelocate === null ? undefined
    : { kind: 'value', value: preferences.willingToRelocate === 'yes' };
  const arrangements = [...new Set(preferences.workArrangements)];
  const referralSource = referralOf(preferences.referralSource, preferences.referralSourceCategory, issues, vocab);
  const relocationPlaces = distinct(preferences.relocationPlaces ?? []).slice(0, 10);
  const certifications = certificationsOf(profile.certifications);
  const references = referencesOf(profile.references);
  // 2026-12-11: how "Were you referred by an employee?" is answered; an older copy (no such key) as not set.
  const referredByEmployee = preferences.referredByEmployee === 'no' || preferences.referredByEmployee === 'leave'
    ? preferences.referredByEmployee : undefined;
  // 2026-12-15: how "Have you applied to us before?" is answered; an older copy (no such key) as not set.
  const previouslyApplied = preferences.previouslyApplied === 'no' || preferences.previouslyApplied === 'leave'
    ? preferences.previouslyApplied : undefined;
  // 2026-12-16 (the owner: "Profile will include birthday ... So `Are you 18 or older?` question will be useless
  // anymore"): the date of birth (absent in a copy older than it, read as not provided); where it is a date, the
  // 18-or-older answer is the age it gives today, whatever was saved beside it.
  const birthDate = sensitive?.legal.birthDate === undefined ? undefined
    : explicit(sensitive.legal.birthDate, 'screening.birthDate', issues, birthDateOf);
  const saidOver18 = sensitive ? explicit(sensitive.legal.atLeast18, 'screening.over18', issues,
    (value: boolean) => value) : undefined;
  const over18: Explicit<boolean> | undefined = birthDate?.kind === 'value'
    ? { kind: 'value', value: ageOn(birthDate.value, now) >= 18 } : saidOver18;
  // Version 2: an older copy of the sensitive part has no criminal record, which reads as not provided.
  const criminalRecord = sensitive?.legal.criminalRecord === undefined ? undefined
    : explicit(sensitive.legal.criminalRecord, 'screening.criminalRecord', issues, (value: boolean) => value);
  const travel = preferences.travelPercent;
  // 2026-12-13: a second phone and email, and the person's new choices; each absent in a copy older than them.
  const altPhone = altPhoneOf(contact.altPhone ?? '', addressCountry, issues);
  const altEmail = tidy(contact.altEmail ?? '');
  const choices = {
    textMessages: yesNoOf(preferences.textMessages, 'preferences.textMessages', issues),
    whatsappMessages: yesNoOf(preferences.whatsappMessages, 'preferences.whatsappMessages', issues),
    otherJobs: yesNoOf(preferences.otherJobs, 'preferences.otherJobs', issues),
    onCall: yesNoOf(preferences.onCall, 'preferences.onCall', issues),
    overtime: yesNoOf(preferences.overtime, 'preferences.overtime', issues),
    driversLicense: yesNoOf(preferences.driversLicense, 'preferences.driversLicense', issues),
    transportation: yesNoOf(preferences.transportation, 'preferences.transportation', issues),
  };
  // 2026-12-16: the checks and agreements, each said one alone; a copy older than them has none.
  const agreements: Partial<Record<(typeof AGREEMENT_KINDS)[number], boolean>> = {};
  for (const kind of AGREEMENT_KINDS) {
    const said = yesNoOf(preferences.agreements?.[kind], `preferences.agreements.${kind}`, issues);
    if (said !== undefined) agreements[kind] = said;
  }
  const wireMethod = preferences.contactMethod ?? null;
  if (wireMethod !== null && !inList(CONTACT_METHODS, wireMethod)) {
    issues.add('preferences.contactMethod', 'value-unknown');
  }
  const contactMethod = wireMethod !== null && inList(CONTACT_METHODS, wireMethod) ? wireMethod : undefined;
  const employmentTypes = choicesOf(EMPLOYMENT_TYPES, preferences.employmentTypes, 'preferences.employmentTypes',
    issues);
  const availableDays = choicesOf(WEEKDAYS, preferences.availableDays, 'preferences.availableDays', issues);
  const shifts = choicesOf(WORK_SHIFTS, preferences.shifts, 'preferences.shifts', issues);
  const hoursPerWeek = wholeOf(preferences.hoursPerWeek, 1, 80, 'preferences.hoursPerWeek', issues);
  const officeDays = wholeOf(preferences.officeDays, 0, 5, 'preferences.officeDays', issues);

  const canonical: Profile = {
    identity: {
      fullName: [first, middle, last, suffix].filter((part) => part !== '').join(' '),
      firstName: first,
      ...(middle !== '' ? { middleName: middle } : {}),
      lastName: last,
      ...(preferred !== '' ? { preferredName: preferred } : {}),
      ...(suffix !== '' ? { suffix } : {}),
      ...(pronouns ? { pronouns } : {}),
      ...(prefix ? { prefix } : {}),
      ...(preferredLast !== '' ? { preferredLastName: preferredLast } : {}),
      ...(otherNames.length > 0 ? { otherNames } : {}),
      ...(pronunciation !== '' ? { pronunciation } : {}),
      nameSplitDerived: false,
    },
    contact: { email: tidy(contact.email), ...(phone ? { phone } : {}), ...(altPhone ? { altPhone } : {}),
      ...(altEmail !== '' ? { altEmail } : {}) },
    ...(Object.keys(addressParts).length > 0 ? { address: addressParts } : {}),
    links: {
      ...(linkedin ? { linkedin } : {}), ...(github ? { github } : {}), ...(portfolio ? { portfolio } : {}),
      ...(website ? { website } : {}), ...(x ? { x } : {}), ...(telegram ? { telegram } : {}),
      other: links.other.filter((item) => item.url.trim() !== '').map((item) => ({ label: tidy(item.label),
        url: item.url.trim() })),
    },
    workAuthorization: sensitive ? workAuthorizationOf(sensitive.workAuthorization, issues) : [],
    eeo: sensitive ? eeoOf(sensitive.eeo, issues) : {},
    screening: { ...(over18 ? { over18 } : {}), ...(birthDate ? { birthDate } : {}),
      ...(criminalRecord ? { criminalRecord } : {}),
      ...(sensitive ? screeningOf(sensitive.legal, issues, vocab) : {}) },
    education: profile.education.map((entry, index) => educationOf(entry, index, issues, vocab, now)),
    experience: profile.experience.map((entry, index) => experienceOf(entry, index, issues, vocab)),
    languages: languagesOf(profile.languages, issues, vocab),
    skills: distinct(profile.skills),
    preferences: {
      ...(salary ? { expectedSalary: salary } : {}),
      ...(startDate ? { startDate } : {}),
      ...(relocation ? { relocation } : {}),
      ...(arrangements.length > 0 ? { workArrangements: arrangements } : {}),
      ...(typeof travel === 'number' && Number.isInteger(travel) && travel >= 0 && travel <= 100
        ? { travelPercent: travel } : {}),
      ...(relocationPlaces.length > 0 ? { relocationPlaces } : {}),
      ...(referredByEmployee ? { referredByEmployee } : {}),
      ...(previouslyApplied ? { previouslyApplied } : {}),
      ...givenOf(choices),
      ...(contactMethod ? { contactMethod } : {}),
      ...(employmentTypes.length > 0 ? { employmentTypes } : {}),
      ...(availableDays.length > 0 ? { availableDays } : {}),
      ...(shifts.length > 0 ? { shifts } : {}),
      ...(hoursPerWeek !== undefined ? { hoursPerWeek } : {}),
      ...(officeDays !== undefined ? { officeDays } : {}),
      ...(Object.keys(agreements).length > 0 ? { agreements } : {}),
    },
    ...(certifications.length > 0 ? { certifications } : {}),
    ...(references.length > 0 ? { references } : {}),
    ...(referralSource ? { referralSource } : {}),
  };
  return { profile: canonical, issues: issues.list, sensitiveState: sensitive ? 'loaded' : 'not-loaded' };
}

/** The MIME type of each file kind TailorIT sends (the contract's AUTOFILL_FILE_MIME_TYPES, which the core may not
 *  import at run time; a test checks they are equal). */
export const RESUME_MIME_TYPES: Readonly<Record<AutofillResumeChoice['fileKind'], string>> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  doc: 'application/msword',
};

/** The name a file is uploaded under: no path or control characters, the kind's extension, at most 255 characters;
 *  `fallback` when nothing is left (a resume's 'Resume', a cover letter's 'Cover Letter'). The worker's file transfer
 *  names the file it sends so (background/resume-transfer.ts), and the planner reads the person's résumé under that
 *  name among the files a page shows (core/plan/frame.ts showsResume). */
export function uploadName(fileName: string, kind: 'pdf' | 'docx', fallback = 'Resume'): string {
  const extension = `.${kind}`;
  let base = fileName.replace(/[\p{Cc}\p{Cf}\\/:*?"<>|]+/gu, ' ').replace(/\s+/g, ' ').trim();
  if (base.toLowerCase().endsWith(extension)) base = base.slice(0, -extension.length).trim();
  base = base.replace(/[. ]+$/, '');
  return `${(base || fallback).slice(0, 255 - extension.length)}${extension}`;
}

/** The profile with the resume the worker will upload: the lookup's suggestedResume. Its size is the file
 *  transfer's to give (0 until then). A null choice leaves the profile without a resume, so an upload field is
 *  flagged. */
export function attachResume(profile: Profile, choice: Pick<AutofillResumeChoice, 'id' | 'fileName' | 'fileKind'> | null,
  sizeBytes = 0): Profile {
  if (choice === null) {
    const { resume: _dropped, ...rest } = profile;
    return rest;
  }
  return { ...profile, resume: { id: choice.id, fileName: choice.fileName, mime: RESUME_MIME_TYPES[choice.fileKind],
    sizeBytes } };
}

/** The profile with the run's cover letter (Phase G) when the worker holds it ready to upload, as the Guard checks an
 *  upload's origin against it (profile path `coverLetter`); without it otherwise, so a cover-letter upload is never
 *  planned for a letter that is not there. Whether TailorIT's AI wrote it, and (v3 Phase 3b) its words when a
 *  cover-letter text box asked for them (profile path `coverLetter.text`): never an id. */
export function withCoverLetter(profile: Profile, letter: { state: string; aiWritten?: boolean; text?: string }
  | undefined): Profile {
  const { coverLetter: _dropped, ...rest } = profile;
  if (letter?.state !== 'ready') return rest;
  return { ...rest, coverLetter: { aiWritten: letter.aiWritten === true,
    ...(typeof letter.text === 'string' && letter.text.trim() !== '' ? { text: letter.text } : {}) } };
}
