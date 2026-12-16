/*
 * 2026-12-16, the owner, of two age questions left to the person: "When the question also names another age, like
 * "Are you under 18? (or under 21 in Alabama)". Your answer can't settle that. A single tick box, like "I am under 18".
 * ------ in this case, should answer. AI or code will match with profile's "Are you 18 or older?"".
 *
 * Another age line for named places beside the line asked is set aside, and the line asked is answered from the
 * person's 18-or-older answer (resolver/policy.ts withoutPlaceAges); each place a state's, a province's or a country's
 * name, or places in general ("some states"). Any other condition stays the person's. An age line stated on a lone box
 * ("I am under 18") is ticked for Yes and left as it is for No (AGE_OPENER). Never TailorIT's AI.
 */
import { describe, expect, it } from 'vitest';
import type { FieldSpec } from '../types/field';
import type { Explicit, Profile } from '../types/profile';
import { fieldOf, goldenProfile, planOf, specOf } from './plan.testkit';

const YES_NO = ['Yes', 'No'];
const yes = { kind: 'value', value: true } as const;
const no = { kind: 'value', value: false } as const;

/** The golden profile with its 18-or-older answer as given (absent where undefined). */
function aged(over18: Explicit<boolean> | undefined): Profile {
  const profile = goldenProfile();
  const { over18: _held, ...screening } = profile.screening;
  return { ...profile, screening: over18 === undefined ? screening : { ...screening, over18 } };
}
const adult = () => aged(yes);
const minor = () => aged(no);

const radio = (label: string, description = '') => specOf(label, 'radio', { optionLabels: YES_NO, description });
const box = (label: string, ticked = false) => specOf(label, 'checkbox',
  ticked ? { current: { kind: 'checked', checked: true } } : {});

/** The plan of one field: its write, its row, and whether TailorIT's AI was asked. */
function planned(spec: FieldSpec, profile: Profile) {
  const out = planOf([spec], { profile });
  const { write, row } = fieldOf(out, spec);
  return { write: write?.value, row, asked: (out.ask?.answers ?? []).length > 0 };
}

/** Answered from the profile: the option chosen, never the AI's. */
function chose(spec: FieldSpec, profile: Profile, option: 'Yes' | 'No'): void {
  const { write, row, asked } = planned(spec, profile);
  expect(row.category, spec.label).toBe('screening.over18');
  expect(write, `${spec.label} | ${spec.description}`).toMatchObject({ kind: 'option', cleanLabel: option });
  expect(row.provenance, spec.label).toBe('profile');
  expect(asked, spec.label).toBe(false);
}

/** Left to the person: no write, flagged, never the AI's. */
function left(spec: FieldSpec, profile: Profile = adult()): void {
  const { write, row, asked } = planned(spec, profile);
  expect(write, `${spec.label} | ${spec.description}`).toBeUndefined();
  expect(row.status, spec.label).toBe('flagged');
  expect(asked, spec.label).toBe(false);
}

describe('an age line beside another age line for named places', () => {
  const questions = [
    radio('Are you under 18? (or under 21 in Alabama)'),
    radio('Are you under 18 (under 19 in Alabama and Nebraska)?'),
    radio('Are you under the age of 18 (or under 19 in the state of Alabama)?'),
    radio('Are you under 18? Under 21 in some states.'),
    radio('Are you under 18? (or under 21 in Alabama or in Mississippi)'),
    radio('Are you under 18? (or under 20 in Japan)'),
    radio('Are you under 18 (19 in Alabama)? Applicants under 18 must have a work permit.'),
    radio('Are you under 18?', '(or under 21 in Alabama)'),
    radio('Are you under 18?', 'Under 21 in some states.'),
    radio('Are you under 18?', '(under 19 in Nebraska)'),
    radio('Are you under 18?', '(19 in AL & NE; 21 in Mississippi)'),
  ];

  it('is answered from the 18-or-older answer: No for an adult, Yes for a minor', () => {
    for (const spec of questions) {
      chose(spec, adult(), 'No');
      chose(spec, minor(), 'Yes');
    }
  });

  it('leaves another condition to the person', () => {
    for (const spec of [radio('Are you under 18? (or under 21 in order to serve alcohol)'),
      radio('Are you under 18? (or under 21 in some cases)'),
      // No place named.
      radio('Are you under 18? (or under 21 in the state)'),
      // Someone else's age line, not another one of the person's.
      radio('Are you under 18? (servers under 21 in Alabama)'),
      // A short form counts as a place only in capitals.
      radio('Are you under 18 (or under 21 in al)?'),
      radio('Are you under 18?', '(under 19 for night shifts)')]) {
      left(spec);
      left(spec, minor());
    }
  });

  it('is as before where the 18-or-older answer is empty or declined', () => {
    const spec = radio('Are you under 18? (or under 21 in Alabama)');
    expect(planned(spec, aged(undefined)).row.reason).toBe('legal-not-in-profile');
    const declined = planned(spec, aged({ kind: 'decline' }));
    expect(declined.write).toBeUndefined();
    expect(declined.row.reason).toBe('decline-option-missing');
  });
});

describe('an age line stated on a lone box', () => {
  const statements = ['I am under 18', 'I\'m under the age of 18.', 'I am younger than 18 years old',
    'I am under 18 (or under 19 in Alabama)'];

  it('is ticked for a minor and left unticked, settled, for an adult', () => {
    for (const label of statements) {
      const ofMinor = planned(box(label), minor());
      expect(ofMinor.write, label).toEqual({ kind: 'check' });
      expect(ofMinor.row.provenance, label).toBe('profile');
      const ofAdult = planned(box(label), adult());
      expect(ofAdult.write, label).toBeUndefined();
      expect(ofAdult.row, label).toMatchObject({ status: 'skipped', reason: 'already-correct' });
      expect(ofAdult.asked || ofMinor.asked, label).toBe(false);
    }
  });

  it('never unticks a box the page ticked', () => {
    const ticked = planned(box('I am under 18', true), adult());
    expect(ticked.write).toBeUndefined();
    expect(ticked.row).toMatchObject({ status: 'flagged', reason: 'unexpected-selection' });
  });

  it('settles a 21 line only for a minor', () => {
    expect(planned(box('I am under 21'), minor()).write).toEqual({ kind: 'check' });
    expect(planned(box('I am 21 years of age or older'), minor()).row)
      .toMatchObject({ status: 'skipped', reason: 'already-correct' });
    for (const label of ['I am under 21', 'I am 21 years of age or older']) {
      const ofAdult = planned(box(label), adult());
      expect(ofAdult.write, label).toBeUndefined();
      expect(ofAdult.row.reason, label).toBe('legal-not-in-profile');
    }
  });
});
