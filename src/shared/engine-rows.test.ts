import { describe, expect, it } from 'vitest';
import type { FieldKey } from '../core/types/field';
import type { FillResult } from '../core/types/fill';
import type { EngineProgress } from './engine-progress';
import { displayLabel, engineRows, entryCategoryOf, entryKindOfSection, normalizeFieldLabel } from './engine-rows';

const progress = (over: Partial<EngineProgress>): EngineProgress => ({ fields: [], filled: [], missing: [],
  current: null, sections: [], ...over });

describe("the reference's labels", () => {
  it('compares them as its panel did: spaces made one, slashes spaced, required marks dropped, lower case', () => {
    expect(normalizeFieldLabel('Institute/School *')).toBe('institute / school');
    expect(normalizeFieldLabel('  First\u00a0 Name* ')).toBe('first name');
    expect(displayLabel('Occupation / Title *')).toBe('Occupation / Title');
    expect(displayLabel('Email  Address')).toBe('Email Address');
  });

  it('reads its section types as the panel entries', () => {
    expect(entryKindOfSection('education')).toBe('education');
    expect(entryKindOfSection('employment')).toBe('experience');
    expect(entryKindOfSection('skills')).toBeNull();
  });

  it("names the part of an entry a field's label names (Zoho Recruit's, SmartRecruiters' and the usual words)", () => {
    expect(entryCategoryOf('education', 'Institute / School')).toBe('education.school');
    expect(entryCategoryOf('education', 'Major / Department')).toBe('education.field');
    expect(entryCategoryOf('education', 'Degree')).toBe('education.degree');
    expect(entryCategoryOf('education', 'Currently pursuing')).toBe('education.current');
    expect(entryCategoryOf('education', 'Start Year')).toBe('education.startDate');
    expect(entryCategoryOf('education', 'To')).toBe('education.endDate');
    expect(entryCategoryOf('education', 'G.P.A')).toBe('education.gpa');
    expect(entryCategoryOf('education', 'GPA')).toBe('education.gpa');
    expect(entryCategoryOf('experience', 'Occupation / Title')).toBe('experience.title');
    expect(entryCategoryOf('experience', 'Company')).toBe('experience.company');
    expect(entryCategoryOf('experience', 'I currently work here')).toBe('experience.current');
    expect(entryCategoryOf('experience', 'Office location')).toBe('experience.location');
    expect(entryCategoryOf('experience', 'From')).toBe('experience.startDate');
    expect(entryCategoryOf('experience', 'Summary')).toBe('experience.description');
    // 2026-12-15: a description the label names beside "Role", "Job" or "Position" is the description, not the title.
    for (const label of ['Role Description', 'Job Description', 'Position Summary', 'Job Duties', 'Details']) {
      expect(entryCategoryOf('experience', label), label).toBe('experience.description');
    }
    for (const label of ['Job Title', 'Role', 'Position', 'Occupation']) {
      expect(entryCategoryOf('experience', label), label).toBe('experience.title');
    }
    expect(entryCategoryOf('experience', 'Employer Details')).toBe('experience.company');
    expect(entryCategoryOf('experience', 'Something else')).toBe('experience.detail');
    // Paylocity's employment rows: what they ask beside the entry's parts is no part of it.
    expect(entryCategoryOf('experience', 'Starting Salary')).toBe('experience.detail');
    // 2026-12-11 (the owner: "Company website on every role"): its phone and its may-we-contact are the profile's.
    expect(entryCategoryOf('experience', 'Company Phone Number')).toBe('experience.phone');
    expect(entryCategoryOf('experience', 'May We Contact for Reference?')).toBe('experience.mayContact');
    expect(entryCategoryOf('experience', 'Zip Code')).toBe('experience.detail');
    expect(entryCategoryOf('experience', 'Currently Working Here')).toBe('experience.current');
    // 2026-12-11 (the owner's Paylocity report, then "Company website on every role"): an employer's website and
    // phone are the profile's employer details, never its company; its email or fax no part of the entry; a place whose
    // name holds "fax" is still the entry's place.
    for (const label of ['Company Website', 'Company Web Site', 'Company URL', 'Company Homepage']) {
      expect(entryCategoryOf('experience', label), label).toBe('experience.website');
    }
    expect(entryCategoryOf('experience', 'Employer Telephone')).toBe('experience.phone');
    for (const label of ['Company Email', 'Company E-mail', 'Company Fax']) {
      expect(entryCategoryOf('experience', label), label).toBe('experience.detail');
    }
    expect(entryCategoryOf('experience', 'Supervisor Name')).toBe('experience.supervisorName');
    expect(entryCategoryOf('experience', 'Supervisor')).toBe('experience.supervisorName');
    expect(entryCategoryOf('experience', 'Supervisor Title')).toBe('experience.supervisorTitle');
    expect(entryCategoryOf('experience', 'Supervisor Phone Number')).toBe('experience.supervisorPhone');
    expect(entryCategoryOf('experience', "Manager's Email")).toBe('experience.supervisorEmail');
    expect(entryCategoryOf('experience', 'Reason for Leaving')).toBe('experience.reasonForLeaving');
    expect(entryCategoryOf('experience', 'Ending Salary')).toBe('experience.detail');
    expect(entryCategoryOf('experience', 'Fairfax Office Location')).toBe('experience.location');
    expect(entryCategoryOf('experience', 'Company Name')).toBe('experience.company');
    for (const label of ['School Website', 'University Email', 'School Phone Number']) {
      expect(entryCategoryOf('education', label), label).toBe('education.summary');
    }
    expect(entryCategoryOf('education', 'School Name')).toBe('education.school');
  });

  // 2026-12-11 (the owner's Paylocity report: a job's Address Line 1 and 2, County and Zip Code each written with its
  // whole location, "Issaquah, WA"): an employer's street, county or postal code is no part of the entry; its city,
  // state or country the place's own part; a field asking the place whole the place; and a place is never read as the
  // job's title or company.
  it("names an employer's address parts apart, never the whole place", () => {
    for (const label of ['Address Line 2 (optional)', 'County', 'Zip Code', 'Postal Code', 'Apt / Suite',
      'Business Unit', 'Fairfax County', 'Country Code', 'Email Address', 'Company Address Line 2']) {
      expect(entryCategoryOf('experience', label), label).toBe('experience.detail');
    }
    // 2026-12-15: the street address, or its first line, the role's own (ExperienceEntry.address).
    for (const label of ['Address Line 1', 'Street Address', 'Company Address', 'Address', 'Address 1', 'Street',
      "Employer's Address", 'Employer Street Address:']) {
      expect(entryCategoryOf('experience', label), label).toBe('experience.address');
    }
    for (const label of ['City', 'City / Town', 'Employer City']) {
      expect(entryCategoryOf('experience', label), label).toBe('experience.city');
    }
    for (const label of ['State', 'State / Province', 'Province', 'Region', 'Company State']) {
      expect(entryCategoryOf('experience', label), label).toBe('experience.region');
    }
    for (const label of ['Country', 'Country / Region', 'Company Country']) {
      expect(entryCategoryOf('experience', label), label).toBe('experience.country');
    }
    for (const label of ['Location', 'Job Location', 'Work Location', 'Company Location', 'City, State',
      'City / State', 'City, State, Country']) {
      expect(entryCategoryOf('experience', label), label).toBe('experience.location');
    }
    expect(entryCategoryOf('experience', 'Company Web Address')).toBe('experience.website');
    expect(entryCategoryOf('experience', 'Job Title')).toBe('experience.title');
    expect(entryCategoryOf('experience', 'Employer')).toBe('experience.company');
  });
});

describe("a reference filler's progress as the panel's rows", () => {
  it('lists its fields in its order, Required or Optional as it says, and what is still to come while it fills', () => {
    const rows = engineRows({ live: true, progress: progress({
      fields: [{ label: 'First name *', required: true }, { label: 'Pronouns', required: false },
        { label: 'Phone', required: true }],
      filled: ['First name'], current: 'Pronouns' }) });
    expect(rows.rows.map((row) => [row.label, row.required, row.status])).toEqual([['First name', true, 'filled'],
      ['Pronouns', false, 'skipped'], ['Phone', true, 'skipped']]);
    expect(rows.pending).toEqual(['engine|pronouns', 'engine|phone']);
    expect(rows.current).toBe('engine|pronouns');
  });

  it('lists only its own fields where it lists them; the labels it filled or missed without listing them otherwise', () => {
    const listed = engineRows({ live: false, progress: progress({ fields: [{ label: 'Email', required: true }],
      filled: ['Email', 'Phone Country Code'], missing: ['Degree'] }) });
    expect(listed.rows.map((row) => row.label)).toEqual(['Email']);
    const unlisted = engineRows({ live: false, progress: progress({ filled: ['Email'], missing: ['Degree'] }) });
    expect(unlisted.rows.map((row) => [row.label, row.status])).toEqual([['Email', 'filled'], ['Degree', 'skipped']]);
  });

  it("marks an answer that was the AI's guess", () => {
    const rows = engineRows({ live: false, guesses: ['Why us?'], progress: progress({
      fields: [{ label: 'Why us? *', required: true }], filled: ['Why us?'] }) });
    expect(rows.rows[0]).toMatchObject({ status: 'filled', provenance: 'llm-answer', reason: 'ai-guess' });
  });

  it('stands a listed field for the page field its label names, the page showing what the person filled since', () => {
    const own = { key: 'main|phone|text|x' as FieldKey, label: 'Phone *', kind: 'text', category: 'contact.phone',
      section: 'main', required: true, status: 'flagged', provenance: null, matcherStage: 'not-applicable',
      confidence: 0, reason: 'no-profile-value', wrote: false, verification: 'not-checked', needsUserAction: true,
      detail: { filledByYou: true } } as FillResult;
    const rows = engineRows({ live: false, progress: progress({ fields: [{ label: 'Phone', required: true }],
      missing: ['Phone'] }),
    link: (label, taken) => (normalizeFieldLabel(label) === 'phone' && !taken.has(own.key)
      ? { key: own.key, kind: own.kind, section: own.section, row: own } : null) });
    expect(rows.rows[0]).toMatchObject({ key: own.key, label: 'Phone', category: 'contact.phone', needsUserAction: false,
      detail: { filledByYou: true } });
  });

  it("lists its education and employment rows as the panel's entries, never their section's own line beside them", () => {
    const rows = engineRows({ live: false, progress: progress({
      fields: [{ label: 'Education', required: true }, { label: 'Resume', required: true }],
      filled: ['Resume'],
      sections: [{ type: 'education', label: 'Education', rows: [
        { index: 0, title: 'UT Austin', status: 'filled', fields: [{ label: 'Institute / School *', status: 'filled',
          required: true }, { label: 'Major / Department', status: 'missed', required: false }] },
        { index: 1, title: '', status: 'pending' }] }] }) });
    expect(rows.rows.map((row) => [row.label, row.section, row.category, row.required, row.status])).toEqual([
      ['Resume', 'application', 'unknown', true, 'filled'],
      ['Institute / School', 'education[0]', 'education.school', true, 'filled'],
      ['Major / Department', 'education[0]', 'education.field', false, 'skipped'],
      ['Education 2', 'education[1]', 'education.school', false, 'skipped'],
    ]);
    expect(new Set(rows.rows.map((row) => row.key)).size).toBe(rows.rows.length);
  });

  it('skips what a stopped step never came to', () => {
    const rows = engineRows({ live: false, stopped: true, progress: progress({
      fields: [{ label: 'Email', required: true }] }) });
    expect(rows.rows[0]).toMatchObject({ status: 'skipped', reason: 'user-stopped' });
  });
});
