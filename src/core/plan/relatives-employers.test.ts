/*
 * Relatives asked in more words (2026-12-12, after round 7's review): kin asked in the words of the person's own
 * employment or service, the company by a word for any employer ("the Company", "the Organization"), kin at an employer
 * that is not the company itself (a competitor, an affiliate, a government), the applicant asked beside their kin, and
 * any friend beside them. Each is a wrong value the code before wrote for a person who named a relative at the posting's
 * company, or no relative at all (docs/SPEC-AMENDMENTS.md §42, "Relatives").
 */
import { describe, expect, it } from 'vitest';
import type { ClassifyVerdict } from '../resolver/classify';
import { legalValue } from '../resolver/policy';
import { previouslyEmployedValue } from '../resolver/values';
import type { FieldKey, FieldSpec } from '../types/field';
import type { Profile } from '../types/profile';
import { DEFAULT_SETTINGS } from '../types/settings';
import { fieldOf, goldenProfile, planOf, specOf, vocab } from './plan.testkit';

const YES_NO = ['Yes', 'No'];
const radio = (label: string) => specOf(label, 'radio', { optionLabels: YES_NO });
const chosen = (cleanLabel: string) => ({ kind: 'option', cleanLabel });

/** The golden profile with these relatives' employers, and these screening answers besides. */
function relativesAt(employers: string[], screening: Partial<Profile['screening']> = {}): Profile {
  const golden = goldenProfile();
  return { ...golden, screening: { ...golden.screening, ...screening,
    relativesAt: { kind: 'value', value: employers } } } as Profile;
}
/** The golden profile, once an analyst at this company. */
function workedAt(company: string, base: Profile = goldenProfile()): Profile {
  return { ...base, experience: [...base.experience,
    { company, title: 'Analyst', current: false, startDate: { y: 2017, m: 1 }, endDate: { y: 2018, m: 12 } }] };
}
/** The plan at Acme's posting, by the label rules alone. */
const ruled = (spec: FieldSpec, profile: Profile) => planOf([spec], { profile, posting: { company: 'Acme' } });
/** The plan at Acme's posting once TailorIT's AI names the relatives category. */
function named(spec: FieldSpec, profile: Profile) {
  const verdict: ClassifyVerdict = { key: spec.key as FieldKey, category: 'relatives_employed' as never, why: 'ok' };
  return planOf([spec], { profile, posting: { company: 'Acme' }, ai: { verdicts: new Map(), answers: new Map(),
    classifications: new Map([[spec.key as string, verdict]]) } });
}
/** The field written with this option. */
function writes(out: ReturnType<typeof planOf>, spec: FieldSpec, answer: string): void {
  expect(fieldOf(out, spec).write?.value, spec.label).toMatchObject(chosen(answer));
}
/** The field left to the person, with nothing asked of TailorIT's AI. */
function leftToThem(out: ReturnType<typeof planOf>, spec: FieldSpec): void {
  expect(fieldOf(out, spec), spec.label).toMatchObject({ write: undefined,
    row: { reason: 'low-confidence', needsUserAction: true } });
  expect(out.ask?.answers ?? [], spec.label).toEqual([]);
}

describe('kin asked in the words of the person’s own employment or service (2026-12-12)', () => {
  const employment = ['Do you have any relatives or close friends employed here?',
    'Do you have any relatives or friends employed here?', 'Have any of your relatives ever been employed by Acme?',
    'Has any member of your family ever worked for Acme?', 'Has anyone in your family ever worked for Acme?',
    'Have any of your family members previously worked for Acme?',
    'Do you have any relatives or household members employed here?',
    'Have you or any of your relatives ever worked for Acme?'];

  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §65): kin with friends besides at the company are the rules' relatives question
  // now (labelRules label.kin-at-company): the person's own employment still answers nothing, and a relative at Acme
  // gives the Yes it entails, as TailorIT's naming of it did.
  const READ_NOW = new Set(['Do you have any relatives or close friends employed here?',
    'Do you have any relatives or friends employed here?']);
  it('never answers them with the person’s own employment', () => {
    for (const label of employment) {
      for (const profile of [relativesAt([]), relativesAt(['Acme']), workedAt('Acme', relativesAt([]))]) {
        const spec = radio(label);
        const out = ruled(spec, profile);
        const related = READ_NOW.has(label) && profile.screening.relativesAt?.kind === 'value'
          && profile.screening.relativesAt.value.length > 0;
        expect(fieldOf(out, spec), label).toMatchObject(related ? { write: { value: chosen('Yes') } }
          : { write: undefined, row: { category: READ_NOW.has(label) ? 'screening.relatives' : 'unknown' } });
      }
    }
  });

  it('writes the Yes a relative at the company entails once TailorIT’s AI names the relatives category', () => {
    for (const label of employment) {
      const spec = radio(label);
      writes(named(spec, relativesAt(['Acme'])), spec, 'Yes');
    }
  });

  it('never answers kin at a government with the person’s own service', () => {
    const served = { governmentService: { kind: 'value' as const,
      value: { military: false, government: true, governmentEndYear: 2020 } } };
    for (const label of ['Do you have any relatives employed by the federal government?',
      'Do you have any relatives employed by a federal, state or local government?',
      'Do you have any family members working for the U.S. government?']) {
      const spec = radio(label);
      const none = ruled(spec, relativesAt([], served));
      expect(fieldOf(none, spec).row?.category, label).toBe('screening.relatives');
      writes(none, spec, 'No');
      leftToThem(ruled(spec, relativesAt(['Acme'], served)), spec);
    }
  });

  it('still answers the person’s own employment and service as before', () => {
    const spec = radio('Have you previously worked for Acme?');
    writes(ruled(spec, workedAt('Acme')), spec, 'Yes');
    writes(ruled(spec, goldenProfile()), spec, 'No');
    const earth = radio('Have you previously worked for Friends of the Earth?');
    expect(fieldOf(ruled(earth, goldenProfile()), earth).row?.category).toBe('screening.previouslyEmployed');
    const service = radio('Have you ever been employed by the federal government?');
    expect(fieldOf(ruled(service, goldenProfile()), service).row?.category).toBe('screening.governmentService');
  });

  it('leaves kin to the value steps of the person’s own employment and service, whatever named them so', () => {
    for (const question of ['Do you have any relatives or close friends employed here?',
      'Has any member of your family ever worked for Acme?']) {
      expect(previouslyEmployedValue(workedAt('Acme'), 'Acme', question), question)
        .toEqual({ ok: false, none: { reason: 'unknown-field', flagged: false } });
    }
    const served = relativesAt([], { governmentService: { kind: 'value',
      value: { military: false, government: true } } });
    const spec = radio('Do you have any relatives employed by the federal government?');
    expect(legalValue('screening.governmentService', spec, served, vocab,
      { settings: DEFAULT_SETTINGS, postingCompany: 'Acme' })).toMatchObject({ ok: false,
      none: { reason: 'legal-not-in-profile' } });
  });
});

describe('the company by a word for any employer (2026-12-12)', () => {
  it('reads it as the posting’s company', () => {
    for (const label of ['Do you have any relatives employed by the Company?',
      'Do you have any relatives currently employed by the Company?', 'Are you related to anyone employed by the Company?',
      'Do you have relatives employed by the Organization?', 'Do you have any relatives employed with the Firm?',
      'Do you have any relatives employed by the Employer?']) {
      const spec = radio(label);
      writes(ruled(spec, relativesAt(['Acme'])), spec, 'Yes');
      writes(ruled(spec, relativesAt([])), spec, 'No');
      const elsewhere = ruled(spec, relativesAt(['Globex']));
      writes(elsewhere, spec, 'No');
      expect(fieldOf(elsewhere, spec).row, label).toMatchObject({ status: 'flagged', reason: 'filled-low-confidence' });
    }
    const family = radio('Is any member of your family employed by the Company?');
    writes(named(family, relativesAt(['Acme'])), family, 'Yes');
  });
});

describe('kin at an employer that is not the company itself (2026-12-12)', () => {
  it('leaves them to the person who named relatives, and answers No for one who named none', () => {
    for (const label of ['Do you have any relatives employed by the government?',
      'Do you have any relatives who work for any government agency?',
      'Do you have any relatives employed by a competitor of the Company?',
      'Do you have any relatives employed by our competitors?', 'Do you have any relatives who work for a competitor?',
      'Do you have any relatives employed by Acme’s competitors?',
      'Do you have any relatives employed by any of our affiliates?',
      'Do you have any relatives employed by an Acme subsidiary?']) {
      const spec = radio(label);
      writes(ruled(spec, relativesAt([])), spec, 'No');
      leftToThem(ruled(spec, relativesAt(['Acme'])), spec);
      leftToThem(ruled(spec, relativesAt(['Globex'])), spec);
    }
  });

  it('still answers the company itself asked beside them, and a company’s group by its examples', () => {
    const either = radio('Do you have any relatives employed by the Company or its competitors?');
    writes(ruled(either, relativesAt(['Acme'])), either, 'Yes');
    const besides = radio('Do you have any relatives who work for competitors or for Acme?');
    writes(named(besides, relativesAt(['Acme'])), besides, 'Yes');
    const group = radio('Do you have relatives employed by a Koch affiliated company (ex. Georgia-Pacific, INVISTA)?');
    writes(ruled(group, relativesAt(['Georgia-Pacific'])), group, 'Yes');
    const affiliates = radio('Do you have any relatives employed by the Company or its affiliates?');
    writes(ruled(affiliates, relativesAt(['Acme'])), affiliates, 'Yes');
    writes(ruled(affiliates, relativesAt([])), affiliates, 'No');
  });
});

describe('the applicant asked beside their kin, and any friend beside them (2026-12-12)', () => {
  it('writes only the Yes a relative at the company entails; any other answer is the person’s', () => {
    for (const label of ['Have you or a member of your immediate family been employed by Acme?',
      'Have you or any of your relatives ever worked for Acme?', 'Do you have any relatives or friends who work here?',
      'Do you have any relatives or friends employed by Acme?', 'Are you related to or friends with any Acme employees?']) {
      const spec = radio(label);
      writes(named(spec, relativesAt(['Acme'])), spec, 'Yes');
      for (const employers of [[], ['Globex']]) leftToThem(named(spec, relativesAt(employers)), spec);
    }
  });
});
