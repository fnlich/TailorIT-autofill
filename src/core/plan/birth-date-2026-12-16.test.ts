/**
 * 2026-12-16 (the owner: "And also Profile will include birthday(this is used for age-relevant question like `Are you
 * 18 or older?`? or age range in EEO, ...) So `Are you 18 or older?` question will be useless anymore"): the date of
 * birth (docs/SPEC-AMENDMENTS.md §62). It gives the 18-or-older answer as of today, and answers a date of birth (whole
 * or a part), the age, the one age range that holds it, and an age line of any age, from the profile alone: never sent
 * to TailorIT's AI. A wording it does not read is the person's.
 */
import { describe, expect, it } from 'vitest';
import type { AutofillSensitive } from '../../contract/tailorit';
import type { FieldKind } from '../enums';
import { canonicalizeProfile } from '../profile/canonicalize';
import { classifyByRules } from '../resolver/classifyRules';
import type { FieldSpec } from '../types/field';
import type { Profile } from '../types/profile';
import { DEFAULT_SETTINGS } from '../types/settings';
import { fieldOf, goldenProfile, goldenWire, NOW, planOf, settingsWith, specOf, vocab } from './plan.testkit';

const YES_NO = ['Yes', 'No'];
const PROFILE_ONLY = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, ai: 'profile' } });
type Legal = AutofillSensitive['legal'];

/** The golden profile (18 or older: Yes) with this date of birth and 18-or-older answer, read as the extension reads
 *  TailorIT's copy (NOW is 2026-10-30). */
function born(birthDate: Legal['birthDate'], atLeast18: Legal['atLeast18'] = { state: 'value', value: true }): Profile {
  const wire = goldenWire();
  const sensitive = { ...wire.sensitive, legal: { ...wire.sensitive.legal, birthDate, atLeast18 } };
  return canonicalizeProfile(wire.profile, sensitive, vocab, NOW).profile;
}
const on = (date: string) => born({ state: 'value', value: date });
/** 36 on NOW. */
const ADULT = on('1990-04-12');

const field = (label: string, kind: FieldKind, options?: string[], extra: Partial<FieldSpec> = {}) =>
  specOf(label, kind, { ...(options ? { optionLabels: options } : {}), ...extra });
const radio = (label: string, options = YES_NO) => field(label, 'radio', options);

/** Plans `spec` under both AI settings: its plan, and that TailorIT's AI was asked nothing. */
function planned(spec: FieldSpec, profile: Profile) {
  return [DEFAULT_SETTINGS, PROFILE_ONLY].map((settings) => {
    const out = planOf([spec], { profile, settings });
    expect(out.ask?.answers ?? [], `${spec.label} (${settings.modes.ai})`).toEqual([]);
    return fieldOf(out, spec);
  });
}

/** The plan writes `value` from the date of birth, verified, and asks TailorIT's AI nothing. */
function answered(spec: FieldSpec, profile: Profile, written: Record<string, unknown>): void {
  for (const plan of planned(spec, profile)) {
    expect(plan, `${spec.label} (${spec.kind})`).toMatchObject({ write: { value: written,
      origin: { provenance: 'profile', path: 'screening.birthDate', transform: 'legal.birth-date' } },
    row: { status: 'verified' } });
  }
}

/** The field is the person's: nothing written, and TailorIT's AI asked nothing. */
function leftToThem(spec: FieldSpec, profile: Profile): void {
  for (const plan of planned(spec, profile)) expect(plan.write, `${spec.label} (${spec.kind})`).toBeUndefined();
}

describe('the 18-or-older answer, from the date of birth', () => {
  it('is the age the date gives today, whatever was saved beside it', () => {
    expect(born({ state: 'value', value: '2008-10-30' }, { state: 'value', value: false }).screening.over18)
      .toEqual({ kind: 'value', value: true });
    expect(born({ state: 'value', value: '2008-10-31' }, { state: 'value', value: true }).screening.over18)
      .toEqual({ kind: 'value', value: false });
    expect(ADULT.screening.birthDate).toEqual({ kind: 'value', value: { y: 1990, m: 4, d: 12 } });
  });

  it('is the saved answer where no date is given, and a declined date declines nothing more', () => {
    expect(born({ state: 'not_provided' }).screening).toMatchObject({ over18: { kind: 'value', value: true } });
    expect(born({ state: 'not_provided' }).screening.birthDate).toBeUndefined();
    expect(born({ state: 'declined' }, { state: 'declined' }).screening).toMatchObject({ over18: { kind: 'decline' },
      birthDate: { kind: 'decline' } });
    // An older copy, with no date of birth at all.
    expect(goldenProfile().screening.birthDate).toBeUndefined();
    expect(goldenProfile().screening.over18).toEqual({ kind: 'value', value: true });
  });

  it('answers "Are you 18 or older?" from the date', () => {
    expect(fieldOf(planOf([radio('Are you 18 or older?')], { profile: on('2010-01-05') }), radio('Are you 18 or older?')))
      .toMatchObject({ write: { value: { cleanLabel: 'No' } } });
    expect(fieldOf(planOf([radio('Are you 18 or older?')], { profile: ADULT }), radio('Are you 18 or older?')))
      .toMatchObject({ write: { value: { cleanLabel: 'Yes' } } });
  });
});

describe('a date of birth, whole or a part', () => {
  it('sets a date control and types a box of text in its format', () => {
    for (const label of ['Date of birth', 'Birthday', 'Birth Date', 'What is your date of birth?']) {
      answered(field(label, 'date'), ADULT, { kind: 'date', iso: '1990-04-12' });
    }
    answered(field('Date of Birth', 'text', undefined, { constraints: { pattern: 'MM/DD/YYYY' } }), ADULT,
      { kind: 'text', text: '04/12/1990' });
    answered(field('DOB', 'text', undefined, { constraints: { pattern: 'YYYY-MM-DD' } }), ADULT,
      { kind: 'text', text: '1990-04-12' });
  });

  it('types or chooses its year, and chooses its month or day', () => {
    answered(field('Year of birth', 'text'), ADULT, { kind: 'text', text: '1990' });
    answered(field('Birth year', 'select', ['1989', '1990', '1991']), ADULT, { kind: 'option', cleanLabel: '1990' });
    answered(field('Birth month', 'select', ['January', 'February', 'March', 'April', 'May']), ADULT,
      { kind: 'option', cleanLabel: 'April' });
    answered(field('Month of birth', 'select', ['01', '02', '03', '04', '05']), ADULT, { kind: 'option', cleanLabel: '04' });
    answered(field('Date of Birth - Day', 'select', ['10', '11', '12', '13']), ADULT, { kind: 'option', cleanLabel: '12' });
    answered(field('Day of birth', 'text'), ADULT, { kind: 'text', text: '12' });
  });

  it('leaves a part or a layout it cannot write to the person', () => {
    leftToThem(field('Birth month', 'text'), ADULT);
    leftToThem(field('Date of birth', 'select', ['Before 1980', '1980 or later']), ADULT);
  });
});

describe('the age and its range', () => {
  it('types the age as of today', () => {
    answered(field('Age', 'text'), ADULT, { kind: 'text', text: '36' });
    answered(field('How old are you?', 'text'), ADULT, { kind: 'text', text: '36' });
    // Before this year's birthday, a year less.
    answered(field('What is your age?', 'text'), on('1990-12-01'), { kind: 'text', text: '35' });
  });

  it('chooses the one range that holds it, in a self-identification list too', () => {
    answered(field('Age range', 'select', ['Under 18', '18-24', '25-34', '35-44', '45-54', '55-64', '65 or older']),
      ADULT, { kind: 'option', cleanLabel: '35-44' });
    const eeo = ['Under 40', '40 or older', 'Prefer not to say'];
    answered(radio('Age', eeo), ADULT, { kind: 'option', cleanLabel: 'Under 40' });
    answered(radio('Age', eeo), on('1980-01-01'), { kind: 'option', cleanLabel: '40 or older' });
    answered(field('Age', 'select', ['Under 40', '40 and over', 'I do not wish to answer']), on('1960-06-01'),
      { kind: 'option', cleanLabel: '40 and over' });
    answered(radio('What is your age range?', ['18 - 29', '30 - 39', '40 - 49', '50+']), on('1970-03-03'),
      { kind: 'option', cleanLabel: '50+' });
    answered(radio('Which age group are you in?', ['17 and under', '18 to 39', '40 years or older']), on('2010-01-05'),
      { kind: 'option', cleanLabel: '17 and under' });
  });

  it('chooses nothing where no range holds it', () => {
    for (const plan of planned(radio('Age range', ['18 - 24', '25 - 34']), ADULT)) {
      expect(plan.write).toBeUndefined();
      expect(plan.row?.status).toBe('flagged');
    }
  });
});

describe('an age line, from the exact age', () => {
  const origin = { provenance: 'profile', path: 'screening.birthDate', transform: 'legal.birth-date' };
  const said = (label: string, profile: Profile, answer: 'Yes' | 'No') => {
    for (const plan of planned(radio(label), profile)) {
      expect(plan, label).toMatchObject({ write: { value: { cleanLabel: answer }, origin }, row: { status: 'verified' } });
    }
  };

  it('answers a line of any age', () => {
    said('Are you under 18?', ADULT, 'No');
    said('Are you 21 years of age or older?', ADULT, 'Yes');
    said('Are you under 21?', ADULT, 'No');
    said('Are you at least 16 years old?', ADULT, 'Yes');
    said('Are you 40 years of age or older?', ADULT, 'No');
    said('Are you 40 years of age or older?', on('1980-01-01'), 'Yes');
    said('Are you at least 19 years of age?', on('2008-01-01'), 'No');
    said('Are you over the age of 16?', on('2010-01-05'), 'Yes');
    said('Are you under 21?', on('2006-01-01'), 'Yes');
    said('Are you 17 years old or younger?', on('2009-06-01'), 'Yes');
    said('Are you 17 years old or younger?', on('2008-01-01'), 'No');
  });

  it('ticks "I am under 18" for a minor and leaves it for an adult', () => {
    for (const plan of planned(field('I am under 18', 'checkbox'), on('2010-01-05'))) {
      expect(plan.write).toMatchObject({ value: { kind: 'check' }, origin });
    }
    for (const plan of planned(field('I am under 18', 'checkbox'), ADULT)) expect(plan.write).toBeUndefined();
  });

  it('answers a line with another age for named places only where every age it names answers alike', () => {
    const label = 'Are you under 18? (or under 21 in Alabama)';
    said(label, ADULT, 'No');
    said(label, on('2011-01-01'), 'Yes');
    // 19: under 21 in Alabama, not under 18 elsewhere.
    leftToThem(radio(label), on('2007-01-01'));
  });

  it('leaves a line it cannot read whole to the person', () => {
    leftToThem(radio('Please confirm that you will be over 21 as of your start date, as required for this role.'), ADULT);
  });
});

describe('with no date of birth given', () => {
  it('answers another age line from the 18-or-older answer only where it settles it, and never asks AI', () => {
    const adult = born({ state: 'not_provided' });
    for (const plan of planned(radio('Are you at least 16 years old?'), adult)) {
      expect(plan.write).toMatchObject({ value: { cleanLabel: 'Yes' },
        origin: { path: 'screening.over18', transform: 'legal.age-line' } });
    }
    for (const label of ['Are you 40 years of age or older?', 'Are you at least 19 years of age?']) {
      leftToThem(radio(label), adult);
    }
    const minor = born({ state: 'not_provided' }, { state: 'value', value: false });
    for (const plan of planned(radio('Are you at least 19 years of age?'), minor)) {
      expect(plan.write).toMatchObject({ value: { cleanLabel: 'No' } });
    }
    leftToThem(radio('Are you at least 16 years old?'), minor);
  });

  // 2026-12-16 (§63, the owner: "you should answer them without AI"): no longer the AI's guess under All (§11).
  it('leaves a line of 18 or 21 the answer does not settle to the person, in either scope (§63)', () => {
    const adult = born({ state: 'not_provided' });
    const spec = radio('Are you 21 years old or younger?');
    expect(planOf([spec], { profile: adult, settings: DEFAULT_SETTINGS }).ask?.answers ?? []).toEqual([]);
    expect(planOf([spec], { profile: adult, settings: PROFILE_ONLY }).ask?.answers ?? []).toEqual([]);
    // With the date, its answer.
    for (const plan of planned(spec, ADULT)) expect(plan.write).toMatchObject({ value: { cleanLabel: 'No' } });
  });

  it('never sends a date of birth or any part of it to TailorIT\'s AI', () => {
    const adult = born({ state: 'not_provided' });
    for (const spec of [field('Birth month', 'select', ['January', 'February']), field('Year of birth', 'select',
      ['1989', '1990']), field('Date of birth', 'date'), field('Day of birth', 'select', ['1', '2'])]) {
      leftToThem(spec, adult);
    }
  });

  it('takes the decline option for a declined date', () => {
    const declined = born({ state: 'declined' }, { state: 'declined' });
    for (const plan of planned(radio('Age', ['Under 40', '40 or older', 'Prefer not to say']), declined)) {
      expect(plan.write).toMatchObject({ value: { cleanLabel: 'Prefer not to say' } });
    }
    leftToThem(field('Date of birth', 'date'), declined);
  });
});

describe('the age rule', () => {
  it('reads age lines of other ages than 18 as age questions, and lines of 18 as the 18-or-older one', () => {
    for (const label of ['Are you at least 16 years old?', 'Are you 40 years of age or older?', 'Are you over the age of 16?',
      'I am under the age of 16', 'Are you 16 or older?', 'Birth month', 'Month of birth', 'Which age group are you in?']) {
      expect(classifyByRules(radio(label)), label).toMatchObject({ rule: 'label.age', needsUser: 'age' });
    }
    for (const label of ['Are you at least 18 years old?', 'Are you 18 years of age or older?']) {
      expect(classifyByRules(radio(label)), label).toMatchObject({ category: 'screening.over18', rule: 'label.over18' });
    }
    // Years of experience are no age.
    for (const label of ['Do you have at least 5 years of experience?', 'Do you have 10 years or more of experience?']) {
      expect(classifyByRules(radio(label))?.rule, label).not.toBe('label.age');
    }
  });
});
