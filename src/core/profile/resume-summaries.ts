/*
 * 2026-12-07 (the owner: "each job summary on work experience should be fetched from resume. Because resume is
 * different for every jobs, so job summary for auto-fill should be matched with resume. so user don't need to fill this
 * work experience summary on auto-fill account details"): a run's profile with each role's summary taken from the resume
 * the run attaches for its job, as TailorIT reads it (GET /resumes/:id/facts). The profile's roles stay its own
 * (company, title, place, dates); only their summaries come from the resume.
 *
 * 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
 * profiles. They will be fetched from resume."): the run's profile (runProfileOf) takes the person's skills and each
 * role's description from the run's resume alone, never from the profile and never as a fallback: a role the resume
 * does not have, or whose summary it leaves empty, has none, and with no facts read (none to read, a read that failed)
 * the skills are none and every description is empty, left for the person. Everything else of a role (its company,
 * title, place, dates, street address, supervisor, website, phone, may-contact and reason for leaving) stays the
 * profile's, and so does everything else of the profile. The profile's own skills and descriptions are kept as they
 * are, read by nothing here.
 *
 * A resume's role is the profile's role (matchRoles, each resume role going to one profile role), so a miss leaves a
 * description empty and a wrong match fills another role's text:
 * 0. the same random editor id (a profile seeded from a resume keeps that resume's, and a resume tailored from it its
 *    source's; never a positional one, which repeats across resumes) at the same company, 2026-12-15 (review): their
 *    dates not in conflict either (an entry the person rewrote in place into a later role keeps its id);
 * 1. the same company and title, their dates not in conflict (starts more than START_SLACK_MONTHS apart, or ranges that
 *    do not overlap), the same start preferred, 2026-12-16 (review) then dates on both sides before a side with none;
 * 2. the same company and start (a year alone matches only where that year starts one role of the company on each
 *    side), the one sharing the most title words preferred;
 * 3. the company's only role still unmatched on each side, one side giving no dates, or 2026-12-15 (review) their
 *    ranges sharing more than START_SLACK_MONTHS months (more than one year where a side gives a year alone: a month
 *    or year shared is one role ending as the next begins), a role that is not current and gives no end read by its
 *    start alone, within OPEN_END_MONTHS of the other's (spanShared).
 * Companies are compared without case, accents, punctuation, a leading "The", a trailing ".com" or a legal suffix
 * ("Northwind, Inc." is "Northwind", "Société Générale S.A." is "Societe Generale", "&" is "and"); titles without
 * case, accents or punctuation, a few safe abbreviations read whole ("Sr." is "Senior", "II" is "2"). Pure.
 */
import type { ExperienceEntry, Profile, YearMonth } from '../types/profile';
import type { PlatformFillChoices } from '../types/settings';

/** What a run takes from a resume's role (the contract's AutofillExperience, read from the resume). */
export interface ResumeRole {
  /** 2026-12-15: the resume entry's id ("e-1a2b3c4d" for one the editor made, "experience-3" by its place); absent when
   *  not known. */
  id?: string;
  company: string;
  title: string;
  /** "YYYY-MM" or "YYYY"; null when the resume gives none. */
  startDate: string | null;
  /** 2026-12-15: "YYYY-MM" or "YYYY"; null or absent when the resume gives none. */
  endDate?: string | null;
  /** 2026-12-15: the role is the person's current one on the resume. */
  current?: boolean;
  description: string;
}

/** 2026-12-15: what a run takes from its resume: its roles (for each role's description) and its skills. */
export interface ResumeFacts {
  roles: readonly ResumeRole[];
  skills: readonly string[];
}

/** 2026-12-15: an id the resume editor made for an entry ("e-" and eight hex digits: TailorIT's newEntryId), the only
 *  kind a match may go by; a positional one ("experience-3") repeats across resumes. */
export const EDITOR_ENTRY_ID = /^e-[0-9a-f]{8}$/;

/** Legal suffixes a company's name may carry on one side and not the other. 2026-12-15: and India's, Germany's,
 *  Europe's, Italy's, the professional ones, Brazil's, France's and Malaysia's. */
const LEGAL = new Set(['inc', 'incorporated', 'llc', 'llp', 'lp', 'ltd', 'limited', 'corp', 'corporation', 'co',
  'company', 'plc', 'gmbh', 'ag', 'sa', 'sas', 'srl', 'bv', 'nv', 'oy', 'ab', 'as', 'pte', 'pty', 'kk', 'pvt',
  'private', 'kg', 'se', 'spa', 'pllc', 'pc', 'ltda', 'sarl', 'bhd', 'sdn']);

/** 2026-12-15: words a company's name may end with on one side and not the other besides a legal suffix: a web
 *  address's "com" ("Amazon.com") and the "&" left before a dropped suffix ("Smith & Co."). */
const TRAILING = new Set(['com', 'and']);

/** 2026-12-15: title abbreviations read whole; none that could stand for two words ("Eng", "Dev", "Assoc"). */
const TITLE_WORDS: Readonly<Record<string, string>> = { sr: 'senior', jr: 'junior', mgr: 'manager', ii: '2', iii: '3' };

/** 2026-12-15: how far apart (in months) two starts of one role may be and still be that role's (the person's own
 *  correction on one side). */
export const START_SLACK_MONTHS = 2;

/** 2026-12-15 (review): how far apart (in months) two starts may be where pass 3 reads a role that is not current and
 *  gives no end (its end unknown, not ongoing): a year, so an end the person left out beside a start corrected by a few
 *  months still pairs. */
export const OPEN_END_MONTHS = 12;

/** 2026-12-15: a text without its accents ("Société" is "societe"), in lower case. */
const folded = (text: string): string => text.normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase();

const words = (text: string): string[] => folded(text).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ')
  .filter(Boolean);

/** 2026-12-15: single letters joined by dots ("S.A.", "L.L.C", "J.P."), one word once the dots go. */
const DOTTED = /(?<![\p{L}\p{N}])\p{L}(?:\.\p{L})+\.?(?![\p{L}\p{N}])/gu;

/** A company's name as compared: its words without a leading "the" or the legal suffixes at its end (module header). */
export function companyKey(text: string): string {
  const parts = words(folded(text).replace(/&/g, ' and ').replace(DOTTED, (found) => found.replace(/\./g, '')));
  if (parts.length > 1 && parts[0] === 'the') parts.shift();
  while (parts.length > 1 && (LEGAL.has(parts.at(-1)!) || TRAILING.has(parts.at(-1)!))) parts.pop();
  return parts.join(' ');
}

/** A title's words as compared, its safe abbreviations read whole. */
const titleWords = (text: string): string[] => words(text).map((word) => TITLE_WORDS[word] ?? word);

/** A title as compared (module header). */
export const titleKey = (text: string): string => titleWords(text).join(' ');

/** "2021-09" or "2021" as the profile keeps a date; null for none or a malformed one. */
function yearMonthOf(text: string | null | undefined): YearMonth | null {
  const match = /^(\d{4})(?:-(\d{2}))?$/.exec((text ?? '').trim());
  if (!match) return null;
  return match[2] === undefined ? { y: Number(match[1]) } : { y: Number(match[1]), m: Number(match[2]) };
}

/** A role's dates as matching reads them. */
interface Dates {
  start: YearMonth | null;
  end: YearMonth | null;
  current: boolean;
}

const datesGiven = (dates: Dates): boolean => dates.start !== null || dates.end !== null;

/** A date as a count of months: a year alone is its first month as a start, its last as an end. */
const monthOf = (date: YearMonth, edge: 'start' | 'end'): number =>
  date.y * 12 + (date.m !== undefined ? date.m - 1 : edge === 'start' ? 0 : 11);

/** Whether two roles' date ranges share a month: an unknown start reaches back, a current role or an unknown end on. */
function overlaps(a: Dates, b: Dates): boolean {
  const from = (dates: Dates) => (dates.start === null ? -Infinity : monthOf(dates.start, 'start'));
  const to = (dates: Dates) => (dates.current || dates.end === null ? Infinity : monthOf(dates.end, 'end'));
  return from(a) <= to(b) && from(b) <= to(a);
}

/** How two starts agree: 'exact' (the same month, or the same year where neither gives a month), 'year' (the same
 *  year, one side giving no month), else null (one unknown, or another time). */
function startOf(a: YearMonth | null, b: YearMonth | null): 'exact' | 'year' | null {
  if (a === null || b === null || a.y !== b.y) return null;
  if (a.m === undefined && b.m === undefined) return 'exact';
  if (a.m === undefined || b.m === undefined) return 'year';
  return a.m === b.m ? 'exact' : null;
}

/** Whether two roles' known dates say they are not one role: starts more than START_SLACK_MONTHS apart (another year
 *  where one gives no month), or date ranges that do not overlap. A side with no dates never conflicts. */
function conflicts(a: Dates, b: Dates): boolean {
  if (!datesGiven(a) || !datesGiven(b)) return false;
  if (a.start !== null && b.start !== null) {
    const apart = a.start.m !== undefined && b.start.m !== undefined
      ? Math.abs(monthOf(a.start, 'start') - monthOf(b.start, 'start')) > START_SLACK_MONTHS : a.start.y !== b.start.y;
    if (apart) return true;
  }
  return !overlaps(a, b);
}

/** 2026-12-15 (review): how many months apart two starts are at the least, a year alone any month of it. */
const monthsApart = (a: YearMonth, b: YearMonth): number =>
  Math.max(0, monthOf(a, 'start') - monthOf(b, 'end'), monthOf(b, 'start') - monthOf(a, 'end'));

/**
 * 2026-12-15 (review): whether two roles' known dates say they are one role where nothing else tells them apart (pass
 * 3; overlaps read a forgotten end as ongoing, so an internship of 2012 took a principal's role of 2020, and paired the
 * roles of a change sharing its one month): a role that is not current and gives no end is read by its start alone,
 * within OPEN_END_MONTHS of the other's; any other pair shares more than START_SLACK_MONTHS months, or more than one
 * year where a side gives a year alone. An unknown start still reaches back, a current role on.
 */
function spanShared(a: Dates, b: Dates): boolean {
  const open = (dates: Dates) => !dates.current && dates.end === null;
  if (open(a) || open(b)) {
    return a.start !== null && b.start !== null && monthsApart(a.start, b.start) <= OPEN_END_MONTHS;
  }
  const monthly = (dates: Dates) => [dates.start, dates.end].every((date) => date === null || date.m !== undefined);
  if (monthly(a) && monthly(b)) {
    const from = (dates: Dates) => (dates.start === null ? -Infinity : monthOf(dates.start, 'start'));
    const to = (dates: Dates) => (dates.current ? Infinity : monthOf(dates.end!, 'end'));
    return Math.min(to(a), to(b)) - Math.max(from(a), from(b)) + 1 > START_SLACK_MONTHS;
  }
  const from = (dates: Dates) => dates.start?.y ?? -Infinity;
  const to = (dates: Dates) => (dates.current ? Infinity : dates.end!.y);
  return Math.min(to(a), to(b)) - Math.max(from(a), from(b)) + 1 > 1;
}

/** How many words two titles share. */
function sharedWords(a: readonly string[], b: readonly string[]): number {
  const theirs = new Set(b);
  return new Set(a.filter((word) => theirs.has(word))).size;
}

/** A profile role as matching reads it. */
export type ProfileRole = Pick<ExperienceEntry, 'company' | 'title' | 'startDate' | 'current'>
  & Partial<Pick<ExperienceEntry, 'id' | 'endDate'>>;

/** For each profile role, the index of its resume role (or -1), each resume role used once (module header). */
export function matchRoles(experience: readonly ProfileRole[], roles: readonly ResumeRole[]): number[] {
  const matched = experience.map(() => -1);
  const used = new Set<number>();
  const mine = experience.map((entry) => ({ company: companyKey(entry.company), title: titleWords(entry.title),
    dates: { start: entry.startDate ?? null, end: entry.endDate ?? null, current: entry.current === true } }));
  const theirs = roles.map((role) => ({ company: companyKey(role.company), title: titleWords(role.title),
    dates: { start: yearMonthOf(role.startDate), end: yearMonthOf(role.endDate), current: role.current === true } }));
  /** One pass: each pair of one company that `score` takes (null: not a pair), the best first, then in the lists'
   *  order, each role on either side matched once. */
  const pass = (score: (entry: number, role: number) => number | null) => {
    const pairs: Array<[number, number, number]> = [];
    mine.forEach((own, entry) => {
      if (matched[entry] !== -1 || own.company === '') return;
      theirs.forEach((other, role) => {
        if (used.has(role) || other.company !== own.company) return;
        const value = score(entry, role);
        if (value !== null) pairs.push([value, entry, role]);
      });
    });
    pairs.sort((a, b) => b[0] - a[0] || a[1] - b[1] || a[2] - b[2]);
    for (const [, entry, role] of pairs) {
      if (matched[entry] !== -1 || used.has(role)) continue;
      matched[entry] = role;
      used.add(role);
    }
  };
  // 0. The same editor id, 2026-12-15 (review): the dates not in conflict (an entry rewritten in place into a later
  //    role keeps its id, so the id alone gave the old role the new one's description).
  pass((entry, role) => {
    const id = experience[entry]!.id;
    return id !== undefined && EDITOR_ENTRY_ID.test(id) && roles[role]!.id === id
      && !conflicts(mine[entry]!.dates, theirs[role]!.dates) ? 0 : null;
  });
  // 1. The same title, the dates not in conflict; the same start first. 2026-12-16 (review): then dates on both sides
  //    (they overlap), before a side with none, so a role the resume lists twice, undated and dated, gives the dated
  //    one whose start is a month off its own description, whatever the order (as TailorIT's merge-seed.ts pairs them).
  pass((entry, role) => {
    const own = mine[entry]!;
    const other = theirs[role]!;
    if (own.title.length === 0 || own.title.join(' ') !== other.title.join(' ') || conflicts(own.dates, other.dates)) {
      return null;
    }
    const start = startOf(own.dates.start, other.dates.start);
    return start === 'exact' ? 3 : start === 'year' ? 2 : datesGiven(own.dates) && datesGiven(other.dates) ? 1 : 0;
  });
  // 2. The same start, a year alone only where it starts one role of the company on each side; the most title words
  //    shared first.
  const startsIn = (side: ReadonlyArray<{ company: string; dates: Dates }>, company: string, year: number) =>
    side.filter((other) => other.company === company && other.dates.start?.y === year).length;
  pass((entry, role) => {
    const own = mine[entry]!;
    const other = theirs[role]!;
    if (startOf(own.dates.start, other.dates.start) === null) return null;
    const year = own.dates.start!.y;
    if ((own.dates.start!.m === undefined || other.dates.start!.m === undefined)
      && (startsIn(mine, own.company, year) !== 1 || startsIn(theirs, own.company, year) !== 1)) return null;
    return sharedWords(own.title, other.title);
  });
  // 3. The company's only role still unmatched on each side, one side giving no dates, or 2026-12-15 (review) their
  //    dates sharing a span (spanShared), never a forgotten end read as ongoing or one month of a change.
  const left = mine.filter((_, entry) => matched[entry] === -1).map((own) => own.company);
  const unused = theirs.filter((_, role) => !used.has(role)).map((other) => other.company);
  pass((entry, role) => {
    const own = mine[entry]!;
    const other = theirs[role]!;
    if (left.filter((company) => company === own.company).length !== 1
      || unused.filter((company) => company === own.company).length !== 1) return null;
    return !datesGiven(own.dates) || !datesGiven(other.dates) || spanShared(own.dates, other.dates) ? 0 : null;
  });
  return matched;
}

/** The resume's skills as a run fills them: trimmed, inner spaces one, the empty ones left out, each once whatever its
 *  case, in the resume's order. */
function skillsOf(skills: readonly string[]): string[] {
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const raw of skills) {
    const skill = raw.replace(/\s+/g, ' ').trim();
    if (skill === '' || seen.has(skill.toLowerCase())) continue;
    seen.add(skill.toLowerCase());
    kept.push(skill);
  }
  return kept;
}

/**
 * 2026-12-15: the profile a run fills with (module header): its skills the resume's (none with no facts), each role's
 * description its resume role's (none for a role the resume lacks or leaves empty, and for every role with no facts),
 * everything else the profile's. A new profile; the one given is unchanged.
 */
export function runProfileOf(profile: Profile, facts: ResumeFacts | null | undefined): Profile {
  const roles = facts?.roles ?? [];
  const matched = roles.length === 0 ? profile.experience.map(() => -1) : matchRoles(profile.experience, roles);
  const experience = profile.experience.map((entry, at) => {
    const { description: _own, ...rest } = entry;
    const summary = matched[at] === -1 ? '' : roles[matched[at]!]!.description.trim();
    return summary === '' ? rest : { ...rest, description: summary };
  });
  return { ...profile, experience, skills: skillsOf(facts?.skills ?? []) };
}

/**
 * 2026-12-16 (docs/SPEC-AMENDMENTS.md §64, the owner's Advanced settings: when the skills box and each job description
 * are filled, "leave" among them): the profile as an autofill engine's filler is given it (its autofill information,
 * each answer's profile_data and the parts of a job's row the planner left), under the person's choices for the page's
 * platform: no skills where the skills box is left to the person ('never'), no role's description where each job's
 * description is. `choices` null (a platform with no such setting): the profile as it is. A new profile where anything
 * is dropped; the one given is unchanged.
 */
export function fillChoicesProfile(profile: Profile, choices: PlatformFillChoices | null): Profile {
  const skills = choices?.skills === 'never';
  const descriptions = choices?.descriptions === 'never';
  if (!skills && !descriptions) return profile;
  return {
    ...profile,
    ...(skills ? { skills: [] } : {}),
    ...(descriptions ? { experience: profile.experience.map(({ description: _dropped, ...entry }) => entry) } : {}),
  };
}
