/*
 * 2026-12-07 (the owner: "each job summary on work experience should be fetched from resume. Because resume is
 * different for every jobs, so job summary for auto-fill should be matched with resume. so user don't need to fill this
 * work experience summary on auto-fill account details"): a run's profile with each role's summary taken from the resume
 * the run attaches for its job, as TailorIT reads it (GET /resumes/:id/facts). The profile's roles stay its own
 * (company, title, place, dates); only their summaries come from the resume.
 *
 * A resume's role is the profile's role with the same company and title; else the same company and start; else the only
 * role of that company on both sides. Companies are compared without case, punctuation or a legal suffix ("Northwind,
 * Inc." is "Northwind"), titles without case or punctuation. Each resume role goes to one profile role. A resume role
 * with an empty summary, or a profile role the resume does not have, leaves the profile's own summary (or none). Pure.
 */
import type { ExperienceEntry, Profile, YearMonth } from '../types/profile';

/** What a run takes from a resume's role (the contract's AutofillExperience, read from the resume). */
export interface ResumeRole {
  company: string;
  title: string;
  /** "YYYY-MM" or "YYYY"; null when the resume gives none. */
  startDate: string | null;
  description: string;
}

/** Legal suffixes a company's name may carry on one side and not the other. */
const LEGAL = new Set(['inc', 'incorporated', 'llc', 'llp', 'lp', 'ltd', 'limited', 'corp', 'corporation', 'co',
  'company', 'plc', 'gmbh', 'ag', 'sa', 'sas', 'srl', 'bv', 'nv', 'oy', 'ab', 'as', 'pte', 'pty', 'kk']);

const words = (text: string): string[] => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ')
  .filter(Boolean);

/** A company's name as compared: its words without the legal suffixes at its end. */
export function companyKey(text: string): string {
  const parts = words(text);
  while (parts.length > 1 && LEGAL.has(parts.at(-1)!)) parts.pop();
  return parts.join(' ');
}

const titleKey = (text: string): string => words(text).join(' ');

/** "2021-09" or "2021" as the profile keeps a date; null for none or a malformed one. */
function yearMonthOf(text: string | null): YearMonth | null {
  const match = /^(\d{4})(?:-(\d{2}))?$/.exec((text ?? '').trim());
  if (!match) return null;
  return match[2] === undefined ? { y: Number(match[1]) } : { y: Number(match[1]), m: Number(match[2]) };
}

const sameStart = (a: YearMonth | undefined, b: YearMonth | null): boolean =>
  a !== undefined && b !== null && a.y === b.y && (a.m ?? null) === (b.m ?? null);

/** For each profile role, the index of its resume role (or -1), each resume role used once. */
export function matchRoles(experience: readonly Pick<ExperienceEntry, 'company' | 'title' | 'startDate'>[],
  roles: readonly ResumeRole[]): number[] {
  const matched = experience.map(() => -1);
  const used = new Set<number>();
  const companies = roles.map((role) => companyKey(role.company));
  const pass = (test: (entry: number, role: number) => boolean) => {
    experience.forEach((_, entry) => {
      if (matched[entry] !== -1) return;
      const role = roles.findIndex((_, at) => !used.has(at) && companies[at] !== '' && test(entry, at));
      if (role === -1) return;
      matched[entry] = role;
      used.add(role);
    });
  };
  const company = experience.map((entry) => companyKey(entry.company));
  pass((entry, role) => company[entry] === companies[role]
    && titleKey(experience[entry]!.title) === titleKey(roles[role]!.title));
  pass((entry, role) => company[entry] === companies[role]
    && sameStart(experience[entry]!.startDate, yearMonthOf(roles[role]!.startDate)));
  // The only role of a company on each side, both still unmatched.
  pass((entry, role) => company[entry] === companies[role]
    && company.filter((key, at) => key === company[entry] && matched[at] === -1).length === 1
    && companies.filter((key, at) => key === companies[role] && !used.has(at)).length === 1);
  return matched;
}

/** The profile with each role's summary from its resume role (module header); the same profile when none changes. */
export function withResumeSummaries(profile: Profile, roles: readonly ResumeRole[] | null | undefined): Profile {
  if (roles === null || roles === undefined || roles.length === 0 || profile.experience.length === 0) return profile;
  const matched = matchRoles(profile.experience, roles);
  let changed = false;
  const experience = profile.experience.map((entry, at) => {
    const summary = matched[at] === -1 ? '' : roles[matched[at]!]!.description.trim();
    if (summary === '' || summary === entry.description) return entry;
    changed = true;
    return { ...entry, description: summary };
  });
  return changed ? { ...profile, experience } : profile;
}
