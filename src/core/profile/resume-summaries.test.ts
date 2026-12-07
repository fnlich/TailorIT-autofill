/*
 * 2026-12-07: a run's roles' summaries from the resume it attaches (resume-summaries.ts): the profile's roles stay its
 * own, each summary the matching resume role's.
 */
import { describe, expect, it } from 'vitest';
import type { ExperienceEntry, Profile } from '../types/profile';
import { companyKey, matchRoles, withResumeSummaries, type ResumeRole } from './resume-summaries';

const entry = (company: string, title: string, extra: Partial<ExperienceEntry> = {}): ExperienceEntry =>
  ({ company, title, current: false, ...extra });
const role = (company: string, title: string, description: string, startDate: string | null = null): ResumeRole =>
  ({ company, title, startDate, description });
const profileOf = (experience: ExperienceEntry[]) => ({ experience }) as unknown as Profile;

describe("a run's roles' summaries from its resume (2026-12-07)", () => {
  it("takes each matching role's summary over the profile's own, and keeps everything else of the role", () => {
    const profile = profileOf([
      entry('Northwind', 'Backend Engineer', { startDate: { y: 2022, m: 3 }, current: true, description: 'Old words' }),
      entry('Contoso', 'Developer', { startDate: { y: 2019, m: 1 }, endDate: { y: 2022, m: 2 } }),
    ]);
    const roles = [role('Contoso', 'Developer', 'Built the shop.\n- Cut costs 20%'),
      role('Northwind', 'Backend Engineer', 'Ran billing for the platform team.')];
    const filled = withResumeSummaries(profile, roles);
    expect(filled.experience).toEqual([
      entry('Northwind', 'Backend Engineer', { startDate: { y: 2022, m: 3 }, current: true,
        description: 'Ran billing for the platform team.' }),
      entry('Contoso', 'Developer', { startDate: { y: 2019, m: 1 }, endDate: { y: 2022, m: 2 },
        description: 'Built the shop.\n- Cut costs 20%' }),
    ]);
    // The profile it was given is unchanged.
    expect(profile.experience[0]!.description).toBe('Old words');
  });

  it('matches a company without its legal suffix, case or punctuation, and a title without case or punctuation', () => {
    expect(companyKey('Northwind, Inc.')).toBe('northwind');
    expect(companyKey('Acme Co. Ltd')).toBe('acme');
    expect(companyKey('Inc')).toBe('inc');
    expect(matchRoles([entry('Northwind Traders LLC', 'Sr. Engineer')], [role('northwind traders', 'sr engineer', 'x')]))
      .toEqual([0]);
  });

  it("matches a title the resume words differently by the company and start, else the company's only role", () => {
    const profile = [entry('Northwind', 'Software Engineer II', { startDate: { y: 2021, m: 6 } }),
      entry('Northwind', 'Software Engineer', { startDate: { y: 2019, m: 2 } }),
      entry('Contoso', 'Developer')];
    const roles = [role('Northwind', 'Backend Engineer', 'a', '2019-02'), role('Northwind', 'Platform Engineer', 'b', '2021-06'),
      role('Contoso Ltd', 'Full-stack Developer', 'c')];
    expect(matchRoles(profile, roles)).toEqual([1, 0, 2]);
    // Two unmatched roles of one company and no start to tell them apart: neither is guessed.
    expect(matchRoles([entry('Northwind', 'A'), entry('Northwind', 'B')], [role('Northwind', 'C', 'x'),
      role('Northwind', 'D', 'y')])).toEqual([-1, -1]);
  });

  it("leaves the profile's own summary for a role the resume lacks or leaves empty, and gives each resume role once", () => {
    const profile = profileOf([entry('Northwind', 'Engineer', { description: 'Mine' }), entry('Fabrikam', 'Analyst'),
      entry('Northwind', 'Engineer')]);
    const filled = withResumeSummaries(profile, [role('Northwind', 'Engineer', 'From the resume'),
      role('Fabrikam', 'Analyst', '   ')]);
    expect(filled.experience.map((item) => item.description)).toEqual(['From the resume', undefined, undefined]);
  });

  it('answers the same profile when there are no roles or nothing changes', () => {
    const profile = profileOf([entry('Northwind', 'Engineer', { description: 'Same' })]);
    expect(withResumeSummaries(profile, undefined)).toBe(profile);
    expect(withResumeSummaries(profile, [])).toBe(profile);
    expect(withResumeSummaries(profile, [role('Contoso', 'Engineer', 'Other')])).toBe(profile);
    expect(withResumeSummaries(profile, [role('Northwind', 'Engineer', 'Same')])).toBe(profile);
  });
});
