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
    expect(entryCategoryOf('experience', 'Something else')).toBe('experience.detail');
    // Paylocity's employment rows: what they ask beside the entry's parts is no part of it.
    expect(entryCategoryOf('experience', 'Starting Salary')).toBe('experience.detail');
    expect(entryCategoryOf('experience', 'Company Phone Number')).toBe('experience.detail');
    expect(entryCategoryOf('experience', 'May We Contact for Reference?')).toBe('experience.detail');
    expect(entryCategoryOf('experience', 'Zip Code')).toBe('experience.location');
    expect(entryCategoryOf('experience', 'Currently Working Here')).toBe('experience.current');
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
