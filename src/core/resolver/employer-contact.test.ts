/*
 * 2026-12-11 (the owner's Paylocity report: "company website is written with company name"): a job entry's
 * "Company Website" took the profile's company name (the engine's fallback for a field the planner left, its label
 * read by the word "company"), and the planner read it as the person's own website; "Company Phone Number" went to
 * TailorIT's AI as an open question. Then (the owner: "Company website on every role"): an employer's website and
 * phone are the job entry's own (the profile's employer details, values.ts experienceValue), never the person's and
 * never an AI's; its email or fax is an entry detail the profile does not hold: left, never asked (labelRules.ts
 * EMPLOYER_CONTACT). Undo proof: drop the EMPLOYER_CONTACT branch of entryFieldHit and "Company Website" is
 * links.website again, "Company Phone Number" is asked of the AI.
 */
import { describe, expect, it } from 'vitest';
import type { FieldKind } from '../enums';
import { fieldOf, goldenProfile, inOrder, planOf, specOf, vocab } from '../plan/plan.testkit';
import type { FieldSpec, SectionRef } from '../types/field';
import type { Profile } from '../types/profile';
import { classifyField } from './resolve';

const PAYLOCITY_JOB: SectionRef = { id: 'experience', block: 1 };

function read(label: string, kind: FieldKind = 'text', section?: SectionRef) {
  const classified = classifyField(specOf(label, kind, section ? { section } : {}), vocab);
  const rules = classified.by === 'rules' ? classified.rules : null;
  return { category: rules?.category ?? rules?.asks ?? null, rule: rules?.rule ?? null };
}

const asked = (specs: FieldSpec[], profile?: Profile) => {
  const ask = planOf(specs, profile === undefined ? {} : { profile }).ask;
  return [...(ask?.classify ?? []), ...(ask?.drafts ?? []), ...(ask?.answers ?? [])].map((item) => item.key);
};

describe("an employer's own website, email, phone or fax", () => {
  it.each([
    ['Company Website', 'experience.website'], ['Company URL', 'experience.website'],
    ['Company Web Site', 'experience.website'], ['Company Homepage', 'experience.website'],
    ['Employer Website', 'experience.website'], ["Employer's Website", 'experience.website'],
    ['Organization Website', 'experience.website'], ['Company website (optional)', 'experience.website'],
    ['Website of your current employer', 'experience.website'],
    ['Company Phone Number', 'experience.phone'], ['Employer Phone', 'experience.phone'],
    ['Company Email', 'experience.detail'], ['Company Fax', 'experience.detail'],
    ['Previous employer email address', 'experience.detail'],
  ])('reads "%s" as %s, in a job entry and outside one', (label, category) => {
    expect(read(label, 'text', PAYLOCITY_JOB)).toEqual({ category, rule: 'label.entry-field' });
    expect(read(label)).toEqual({ category, rule: 'label.entry-field' });
  });

  it("leaves the person's own website, phone and email, and the employer's name and city, as they were", () => {
    expect(read('Personal Website').category).toBe('links.website');
    expect(read('Portfolio URL').category).toBe('links.portfolio');
    expect(read('Phone').category).toBe('contact.phone');
    expect(read('Business Phone').category).toBe('contact.phone');
    expect(read('Email').category).toBe('contact.email');
    expect(read('Company Name', 'text', PAYLOCITY_JOB).category).toBe('experience.company');
    expect(read('Company City', 'text', PAYLOCITY_JOB).category).toBe('experience.city');
    // In a job's entry, a bare "Website" or "Phone" is the employer's.
    expect(read('Website', 'text', PAYLOCITY_JOB).category).toBe('experience.website');
    expect(read('Phone Number', 'text', PAYLOCITY_JOB).category).toBe('experience.phone');
  });

  const job = { section: PAYLOCITY_JOB, platform: 'paylocity' as const };
  const entrySpecs = () => {
    const company = specOf('Company Name', 'text', { ...job, required: true, ordinal: 0 });
    const position = specOf('Position', 'text', { ...job, ordinal: 1 });
    const website = specOf('Company Website', 'text', { ...job, ordinal: 2 });
    const phone = specOf('Company Phone Number', 'text', { ...job, ordinal: 3 });
    const email = specOf('Company Email', 'text', { ...job, ordinal: 4 });
    return { company, position, website, phone, email, specs: inOrder([company, position, website, phone, email]) };
  };

  it("plans Paylocity's work history entry with the job's own website and phone, its email left, nothing asked", () => {
    const { company, website, phone, email, specs } = entrySpecs();
    const golden = goldenProfile();
    const profile: Profile = { ...golden, experience: golden.experience.map((entry, at) => (at === 1
      ? { ...entry, website: 'https://marrowgate.example', phone: '+1 512 555 0200' } : entry)) };
    const output = planOf(specs, { profile });
    expect(fieldOf(output, company).write?.value).toMatchObject({ kind: 'text', text: golden.experience[1]!.company });
    expect(fieldOf(output, website).write?.value).toMatchObject({ kind: 'text', text: 'https://marrowgate.example' });
    expect(fieldOf(output, phone).write?.value).toMatchObject({ kind: 'text', text: '+1 512 555 0200' });
    expect(fieldOf(output, email).write).toBeUndefined();
    expect(asked(specs, profile)).toEqual([]);
  });

  it("leaves a job's website and phone the profile does not hold: never the company's name, never asked", () => {
    const { website, phone, specs } = entrySpecs();
    const output = planOf(specs);
    expect(fieldOf(output, website).write).toBeUndefined();
    expect(fieldOf(output, phone).write).toBeUndefined();
    expect(asked(specs)).toEqual([]);
  });
});
