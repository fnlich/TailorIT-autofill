/**
 * 2026-12-12: a service question that asks more than whether the person served (when, in a war, for how long, which
 * kind of veteran, or service now) is No only for a person who never served. A veteran's answer gives none, so the
 * question is the person's, and TailorIT's AI is never asked it (matcher/alias.ts SERVICE_QUALIFIED). A count that
 * only looks like an age ("at least 18 months of experience") is no age question (labelRules.ts AGE_18_COUNT). One
 * serving now has served: Yes to service as such, never No to service that asks more (policy.ts SERVICE_ASKED).
 */
import { describe, expect, it } from 'vitest';
import type { Profile } from '../types/profile';
import { fieldOf, goldenProfile, planOf, specOf } from './plan.testkit';

function withVeteran(value: { veteran: boolean; protected: boolean; activeDuty?: boolean }): Profile {
  const golden = goldenProfile();
  return { ...golden, eeo: { ...golden.eeo, veteran: { kind: 'value', value } } };
}

/** One Yes/No radio planned in the one-round flow: what is written, its row, and whether TailorIT's AI is asked. */
function planned(label: string, profile: Profile) {
  const spec = specOf(label, 'radio', { optionLabels: ['Yes', 'No'] });
  const out = planOf([spec], { profile, oneRound: true,
    ai: { verdicts: new Map(), classifications: new Map(), answers: new Map() } });
  const { write, row } = fieldOf(out, spec);
  const asked = [...(out.ask?.answers ?? []), ...(out.ask?.classify ?? [])].some((item) => item.key === spec.key);
  return { written: write?.value.kind === 'option' ? write.value.cleanLabel : null, row, asked };
}

describe('a service question that asks more than service (2026-12-12)', () => {
  it.each([
    'Have you served in the military within the last three years?',
    'Did you serve in the armed forces during wartime?',
    'Have you served in the armed forces since September 11, 2001?',
    'Are you a recently separated veteran?',
    'Are you a disabled veteran?',
    'Have you served in the military for at least 180 days?',
  ])('%j: a veteran\'s answer is theirs, never TailorIT\'s AI\'s; one who never served is No', (label) => {
    for (const value of [{ veteran: true, protected: true }, { veteran: true, protected: false }]) {
      const { written, row, asked } = planned(label, withVeteran(value));
      expect(written).toBeNull();
      expect(row).toMatchObject({ category: 'eeo.veteran', needsUserAction: true });
      expect(asked).toBe(false);
    }
    expect(planned(label, withVeteran({ veteran: false, protected: false })).written).toBe('No');
  });

  it.each([
    'Have you served in the U.S. military?',
    'Are you a veteran or a current member of the armed forces?',
    'Have you ever served in the military, including the National Guard or Reserves?',
  ])('%j: service as such is still answered from the profile', (label) => {
    expect(planned(label, withVeteran({ veteran: true, protected: false })).written).toBe('Yes');
    expect(planned(label, withVeteran({ veteran: false, protected: false })).written).toBe('No');
  });

  it('answers one serving now Yes to service as such, and never No to service that asks more', () => {
    const serving = withVeteran({ veteran: false, protected: false, activeDuty: true });
    for (const label of ['Have you served in the U.S. military?', 'Have you ever served in the U.S. Armed Forces?',
      'Are you a veteran or a current member of the armed forces?',
      'Have you ever served in the military, including the National Guard or Reserves?']) {
      expect(planned(label, serving).written, label).toBe('Yes');
    }
    for (const label of ['Have you served in the military within the last three years?',
      'Did you serve in the armed forces during wartime?', 'Have you served in the military for at least 180 days?']) {
      expect(planned(label, serving), label).toMatchObject({ written: null, asked: false });
    }
    expect(planned('Are you a veteran?', serving).written).toBe('No');
  });
});

describe('a count that only looks like an age (2026-12-12)', () => {
  it.each([
    'Do you have at least 18 months of experience in sales?',
    'Can you lift at least 18 kg?',
    'Have you worked in retail for over 18 months?',
    'Are you able to lift over 180 pounds?',
  ])('%j is never answered with the over-18 answer', (label) => {
    const { written, row } = planned(label, goldenProfile());
    expect(written).toBeNull();
    expect(row?.category).not.toBe('screening.over18');
  });

  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §65): years of experience asked with no field named are the experience's (the
  // golden profile's seven or so years fall short of 18), never the over-18 answer.
  it('answers "Do you have at least 18 years of experience?" from the experience, never with the over-18 answer', () => {
    const { written, row } = planned('Do you have at least 18 years of experience?', goldenProfile());
    expect(written).toBe('No');
    expect(row?.category).toBe('experience.yearsIn');
  });

  it.each([
    'Are you at least 18 years old?',
    'Will you be at least 18 at the time of hire?',
    'Are you at least 18 years in age?',
    'Are you over the age of 18?',
  ])('%j is still the age question', (label) => {
    expect(planned(label, goldenProfile())).toMatchObject({ written: 'Yes', row: { category: 'screening.over18' } });
  });
});
