/*
 * 2026-12-07: a run's roles' summaries from the resume it attaches (resume-summaries.ts): the profile's roles stay its
 * own, each summary the matching resume role's.
 * 2026-12-15 (the owner: "For autofill, It won't use Skills and description on each role on work experience on
 * profiles. They will be fetched from resume."): the run's skills and descriptions are the resume's alone (runProfileOf),
 * never the profile's, and the matching holds against the ways a resume and a profile word one role apart.
 */
import { describe, expect, it } from 'vitest';
import type { ExperienceEntry, Profile } from '../types/profile';
import { companyKey, matchRoles, runProfileOf, titleKey, type ResumeRole } from './resume-summaries';

const entry = (company: string, title: string, extra: Partial<ExperienceEntry> = {}): ExperienceEntry =>
  ({ company, title, current: false, ...extra });
const role = (company: string, title: string, description: string, startDate: string | null = null,
  extra: Partial<ResumeRole> = {}): ResumeRole => ({ company, title, startDate, description, ...extra });
const profileOf = (experience: ExperienceEntry[], skills: string[] = []) =>
  ({ experience, skills, mark: 'the rest of the profile' }) as unknown as Profile;

describe("a run's profile from its resume (2026-12-15)", () => {
  it("takes each role's description and the skills from the resume, and keeps everything else of the profile", () => {
    const profile = profileOf([
      entry('Northwind', 'Backend Engineer', { startDate: { y: 2022, m: 3 }, current: true, description: 'Old words',
        address: '1 Main St', website: 'northwind.example' }),
      entry('Contoso', 'Developer', { startDate: { y: 2019, m: 1 }, endDate: { y: 2022, m: 2 } }),
    ], ['Profile skill']);
    const filled = runProfileOf(profile, { roles: [role('Contoso', 'Developer', 'Built the shop.\n- Cut costs 20%'),
      role('Northwind', 'Backend Engineer', '  Ran billing for the platform team.  ')],
    skills: [' TypeScript ', 'Go', 'typescript', '', '   ', 'Rust \n Lang', 'GO'] });
    expect(filled).toEqual({ ...profile, experience: [
      entry('Northwind', 'Backend Engineer', { startDate: { y: 2022, m: 3 }, current: true,
        description: 'Ran billing for the platform team.', address: '1 Main St', website: 'northwind.example' }),
      entry('Contoso', 'Developer', { startDate: { y: 2019, m: 1 }, endDate: { y: 2022, m: 2 },
        description: 'Built the shop.\n- Cut costs 20%' }),
    ], skills: ['TypeScript', 'Go', 'Rust Lang'] });
    // The profile it was given is unchanged.
    expect(profile.experience[0]!.description).toBe('Old words');
    expect(profile.skills).toEqual(['Profile skill']);
  });

  it("never falls back to the profile's own: a role the resume lacks or leaves empty has none, and so has every role with no facts", () => {
    const profile = profileOf([entry('Northwind', 'Engineer', { description: 'Mine' }),
      entry('Fabrikam', 'Analyst', { description: 'Also mine' }), entry('Northwind', 'Engineer', { description: 'Mine too' })],
    ['Profile skill']);
    const filled = runProfileOf(profile, { roles: [role('Northwind', 'Engineer', 'From the resume'),
      role('Fabrikam', 'Analyst', '   ')], skills: [] });
    expect(filled.experience.map((item) => item.description)).toEqual(['From the resume', undefined, undefined]);
    expect(filled.experience.slice(1).some((item) => 'description' in item)).toBe(false);
    expect(filled.skills).toEqual([]);
    for (const none of [null, undefined, { roles: [], skills: [] }]) {
      const empty = runProfileOf(profile, none);
      expect(empty.experience.map((item) => item.description)).toEqual([undefined, undefined, undefined]);
      expect(empty.experience.map((item) => item.company)).toEqual(['Northwind', 'Fabrikam', 'Northwind']);
      expect(empty.skills).toEqual([]);
    }
    // Skills alone (a resume with no roles read): the roles still have none of the profile's.
    const skillsOnly = runProfileOf(profile, { roles: [], skills: ['SQL'] });
    expect(skillsOnly.skills).toEqual(['SQL']);
    expect(skillsOnly.experience.some((item) => 'description' in item)).toBe(false);
  });
});

describe("matching a resume's roles to the profile's (2026-12-07, 2026-12-15)", () => {
  it('compares companies without case, accents, punctuation, a leading "The", a ".com" or a legal suffix', () => {
    expect(companyKey('Northwind, Inc.')).toBe('northwind');
    expect(companyKey('Acme Co. Ltd')).toBe('acme');
    expect(companyKey('Inc')).toBe('inc');
    expect(companyKey('Amazon.com, Inc.')).toBe(companyKey('Amazon'));
    expect(companyKey('Infosys Pvt. Ltd.')).toBe('infosys');
    expect(companyKey('Infosys Private Limited')).toBe('infosys');
    expect(companyKey('Banco Santander S.A.')).toBe('banco santander');
    expect(companyKey('Banco Santander SA')).toBe('banco santander');
    expect(companyKey('Société Générale')).toBe('societe generale');
    expect(companyKey('Societe Generale S.A.')).toBe('societe generale');
    expect(companyKey('The Walt Disney Company')).toBe(companyKey('Walt Disney Co.'));
    expect(companyKey('Johnson & Johnson')).toBe(companyKey('Johnson and Johnson'));
    expect(companyKey('Smith & Co.')).toBe('smith');
    expect(companyKey('J.P. Morgan')).toBe(companyKey('JP Morgan'));
    expect(companyKey('Bosch GmbH & Co. KG')).toBe('bosch');
    expect(companyKey('Siemens AG')).toBe('siemens');
    expect(companyKey('Petronas Sdn. Bhd.')).toBe('petronas');
    // A different company stays different.
    expect(companyKey('Northwind Traders')).not.toBe(companyKey('Northwind'));
  });

  it('compares titles without case or punctuation, a few safe abbreviations read whole', () => {
    expect(titleKey('Sr. Software Engineer')).toBe(titleKey('Senior Software Engineer'));
    expect(titleKey('Jr Developer')).toBe(titleKey('Junior Developer'));
    expect(titleKey('Engineering Mgr')).toBe(titleKey('Engineering Manager'));
    expect(titleKey('Software Engineer II')).toBe(titleKey('Software Engineer 2'));
    expect(titleKey('Analyst III')).toBe(titleKey('Analyst 3'));
    // One that could stand for two words is not read.
    expect(titleKey('Software Eng')).not.toBe(titleKey('Software Engineer'));
    expect(matchRoles([entry('Northwind Traders LLC', 'Sr. Engineer')], [role('northwind traders', 'senior engineer', 'x')]))
      .toEqual([0]);
  });

  it("matches by the editor's own id first, at the same company, never by one given by place", () => {
    const twins = [entry('Northwind', 'Engineer', { id: 'e-1a2b3c4d' }), entry('Northwind', 'Engineer', { id: 'e-5e6f7a8b' })];
    expect(matchRoles(twins, [role('Northwind', 'Engineer', 'second', null, { id: 'e-5e6f7a8b' }),
      role('Northwind', 'Engineer', 'first', null, { id: 'e-1a2b3c4d' })])).toEqual([1, 0]);
    // Ids by place repeat across resumes: the titles decide.
    expect(matchRoles([entry('Northwind', 'Engineer', { id: 'experience-0' }), entry('Northwind', 'Manager', { id: 'experience-1' })],
      [role('Northwind', 'Engineer', 'a', null, { id: 'experience-1' }), role('Northwind', 'Manager', 'b', null, { id: 'experience-0' })]))
      .toEqual([0, 1]);
    // The same id at another company is no match.
    expect(matchRoles([entry('Northwind', 'Engineer', { id: 'e-1a2b3c4d' })],
      [role('Contoso', 'Engineer', 'x', null, { id: 'e-1a2b3c4d' })])).toEqual([-1]);
  });

  // 2026-12-15 (review): the resume editor keeps an entry's id when the person rewrites it in place, so the id alone
  // gave a profile role seeded from it the later role's description, and the later role none. Undo proof: drop the
  // dates check from pass 0 (matchRoles) and the first case gives [0, -1].
  it("pairs by the editor's id only where the dates do not conflict, never with an entry rewritten into a later role",
    () => {
      // Seeded with Engineer (the resume's id kept), Senior Engineer added on the Profile page (an id of its own); on
      // the resume e-1a2b3c4d became Senior Engineer, and Engineer came back under a new id.
      const profile = [
        entry('Acme', 'Engineer', { id: 'e-1a2b3c4d', startDate: { y: 2016, m: 1 }, endDate: { y: 2018, m: 12 } }),
        entry('Acme', 'Senior Engineer', { id: '0b6f1c2e-5d4a-4c3b-9a8f-7e6d5c4b3a21', startDate: { y: 2019, m: 1 },
          current: true })];
      expect(matchRoles(profile, [
        role('Acme', 'Senior Engineer', 'senior', '2019-01', { id: 'e-1a2b3c4d', current: true }),
        role('Acme', 'Engineer', 'engineer', '2016-01', { id: 'e-5e6f7a8b', endDate: '2018-12' })])).toEqual([1, 0]);
      // Dates that agree (a start corrected by a month): the id still decides, over another role of the same title.
      expect(matchRoles([profile[0]!], [
        role('Acme', 'Engineer', 'other', '2016-01', { id: 'e-9c8b7a6d', endDate: '2018-12' }),
        role('Acme', 'Software Engineer', 'mine', '2016-02', { id: 'e-1a2b3c4d', endDate: '2018-12' })])).toEqual([1]);
    });

  it('gives each of two stints of one title at one company its own dates, and none a stint the profile lacks', () => {
    const stints = [entry('Google', 'Software Engineer', { startDate: { y: 2021, m: 3 }, current: true }),
      entry('Google', 'Software Engineer', { startDate: { y: 2015, m: 6 }, endDate: { y: 2018, m: 1 } })];
    expect(matchRoles(stints, [
      role('Google LLC', 'Software Engineer', 'first stint', '2015-06', { endDate: '2018-01' }),
      role('Google', 'Software Engineer', 'second stint', '2021-03', { current: true })])).toEqual([1, 0]);
    // A single stint of 2019 is not the resume's of 2015.
    expect(matchRoles([entry('Google', 'Software Engineer', { startDate: { y: 2019, m: 1 }, endDate: { y: 2020, m: 12 } })],
      [role('Google', 'Software Engineer', 'x', '2015-06', { endDate: '2017-01' })])).toEqual([-1]);
    // A start a month or two apart is the person's own correction; a year alone on one side, its year.
    expect(matchRoles([entry('Google', 'Software Engineer', { startDate: { y: 2019, m: 1 } })],
      [role('Google', 'Software Engineer', 'x', '2019-03')])).toEqual([0]);
    expect(matchRoles([entry('Google', 'Software Engineer', { startDate: { y: 2019 } })],
      [role('Google', 'Software Engineer', 'x', '2019-08')])).toEqual([0]);
  });

  // 2026-12-16 (review). Undo proof: score pass 1's pairs with dates on both sides as one with a side undated (0) and
  // the resume's undated Engineer, listed first, gives the profile's role its description.
  it('gives a role the dated resume role of its title before an undated one, whatever their order', () => {
    const profile = [entry('Acme', 'Engineer', { startDate: { y: 2016, m: 3 }, endDate: { y: 2018, m: 12 } })];
    const undated = role('Acme', 'Engineer', 'undated');
    const dated = role('Acme', 'Engineer', 'dated', '2016-01', { endDate: '2018-12' });
    expect(matchRoles(profile, [undated, dated])).toEqual([1]);
    expect(matchRoles(profile, [dated, undated])).toEqual([0]);
    // The profile's undated role, listed first, leaves the dated one to the profile's dated role.
    const both = [entry('Acme', 'Engineer'), ...profile];
    expect(matchRoles(both, [dated, undated])).toEqual([1, 0]);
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

  it('matches a year alone to a month only where that year starts one role of the company on each side', () => {
    expect(matchRoles([entry('Fabrikam', 'Analyst', { startDate: { y: 2018 } })],
      [role('Fabrikam', 'Data Analyst', 'x', '2018-05'), role('Fabrikam', 'Lead', 'y', '2020-01')])).toEqual([0]);
    // Two of the resume's roles began in 2018: which one is not known.
    expect(matchRoles([entry('Fabrikam', 'Analyst', { startDate: { y: 2018 } })],
      [role('Fabrikam', 'Data Analyst', 'x', '2018-02'), role('Fabrikam', 'Data Scientist', 'y', '2018-11')])).toEqual([-1]);
  });

  it('gives roles that began together the resume role sharing the most title words', () => {
    const profile = [entry('State University', 'Teaching Assistant', { startDate: { y: 2016, m: 9 } }),
      entry('State University', 'Research Assistant', { startDate: { y: 2016, m: 9 } })];
    expect(matchRoles(profile, [role('State University', 'Graduate Research Assistant', 'r', '2016-09'),
      role('State University', 'Graduate Teaching Assistant', 't', '2016-09')])).toEqual([1, 0]);
  });

  it("matches the company's only role on each side only where their dates overlap, or one side gives none", () => {
    expect(matchRoles([entry('Contoso', 'Software Intern', { startDate: { y: 2012, m: 6 }, endDate: { y: 2012, m: 8 } })],
      [role('Contoso', 'Principal Engineer', 'x', '2020-01', { current: true })])).toEqual([-1]);
    expect(matchRoles([entry('Contoso', 'Developer', { startDate: { y: 2019, m: 1 }, endDate: { y: 2022, m: 2 } })],
      [role('Contoso Ltd', 'Full-stack Developer', 'x', '2019-05', { endDate: '2022-02' })])).toEqual([0]);
    expect(matchRoles([entry('Contoso', 'Developer')], [role('Contoso', 'Full-stack Developer', 'x', '2019-03')]))
      .toEqual([0]);
  });

  // 2026-12-15 (review): pass 3 read a role that is not current and gives no end as ongoing, and one month shared as an
  // overlap, so an internship took a principal's description and a role the next one's. Undo proof (these two tests):
  // read pass 3 by overlaps again (matchRoles: `|| overlaps(own.dates, other.dates)`) and every -1 in them is [0].
  it("reads a role with no end by its start alone, within a year of the other's, either side", () => {
    // The internship's end left out: not the principal's role of eight years on.
    expect(matchRoles([entry('Contoso', 'Software Intern', { startDate: { y: 2012, m: 6 } })],
      [role('Contoso', 'Principal Engineer', 'x', '2020-01', { current: true })])).toEqual([-1]);
    expect(matchRoles([entry('Contoso', 'Principal Engineer', { startDate: { y: 2020, m: 1 }, current: true })],
      [role('Contoso', 'Software Intern', 'x', '2012-06')])).toEqual([-1]);
    // A start within twelve months still pairs (an end left out, a start corrected); thirteen apart does not.
    const analyst = entry('Contoso', 'Analyst', { startDate: { y: 2019, m: 3 } });
    const dataAnalyst = (start: string | null) => role('Contoso', 'Data Analyst', 'x', start, { endDate: '2021-06' });
    expect(matchRoles([analyst], [dataAnalyst('2020-03')])).toEqual([0]);
    expect(matchRoles([analyst], [dataAnalyst('2020-04')])).toEqual([-1]);
    // A year alone is any month of it; a start the resume does not give tells nothing.
    expect(matchRoles([entry('Contoso', 'Analyst', { startDate: { y: 2019 } })], [dataAnalyst('2020-11')]))
      .toEqual([0]);
    expect(matchRoles([entry('Contoso', 'Analyst', { startDate: { y: 2019 } })], [dataAnalyst('2021-01')]))
      .toEqual([-1]);
    expect(matchRoles([analyst], [dataAnalyst(null)])).toEqual([-1]);
    // A side with no dates at all is still no conflict.
    expect(matchRoles([analyst], [role('Contoso', 'Data Analyst', 'x')])).toEqual([0]);
  });

  it('never pairs the roles of a change by the month or the year they share: more than two months, or one year', () => {
    // Months on both sides: one or two months shared is a change of role; three, one role.
    const engineer = (end: { y: number; m: number }) => entry('Acme', 'Engineer', { startDate: { y: 2015, m: 1 },
      endDate: end });
    const manager = role('Acme', 'Manager', 'x', '2018-03', { endDate: '2021-06' });
    expect(matchRoles([engineer({ y: 2018, m: 3 })], [manager])).toEqual([-1]);
    expect(matchRoles([engineer({ y: 2018, m: 4 })], [manager])).toEqual([-1]);
    expect(matchRoles([engineer({ y: 2018, m: 5 })], [manager])).toEqual([0]);
    // A year alone on either side: the one year shared is a change; more, one role.
    expect(matchRoles([entry('Acme', 'Engineer', { startDate: { y: 2015 }, endDate: { y: 2018 } })],
      [role('Acme', 'Manager', 'x', '2018', { endDate: '2021' })])).toEqual([-1]);
    expect(matchRoles([entry('Acme', 'Engineer', { startDate: { y: 2015 }, endDate: { y: 2018 } })], [manager]))
      .toEqual([-1]);
    expect(matchRoles([entry('Contoso', 'Developer', { startDate: { y: 2019 }, endDate: { y: 2022 } })],
      [role('Contoso', 'Full-stack Developer', 'x', '2020-05', { endDate: '2022-02' })])).toEqual([0]);
    // A current role runs on: it shares the other's whole span from its start.
    expect(matchRoles([entry('Acme', 'Engineer', { startDate: { y: 2020, m: 1 }, current: true })],
      [role('Acme', 'Staff Engineer', 'x', '2020-06', { current: true })])).toEqual([0]);
    expect(matchRoles([entry('Acme', 'Engineer', { startDate: { y: 2020, m: 1 }, current: true })],
      [role('Acme', 'Staff Engineer', 'x', '2019-01', { endDate: '2020-02' })])).toEqual([-1]);
  });
});
