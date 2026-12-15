// 2026-12-15, the owner's reports from Greenhouse forms, three required questions left unanswered, each now read and
// answered from the profile, never written by an AI:
// - "Do you have unlimited and unrestricted authorization to work in the United States (or, …)?": the noun, authorization
//   to work, was never read (the fallback handed it to the person as a sensitive topic), and "unlimited and
//   unrestricted" read as two requirements joined.
// - "This role requires you to be based in one of the following eligible states prior to your start date. Do you
//   currently reside in, or are you willing and able to relocate to, one of the states listed below before your start
//   date?", its states listed under it: read as the start date. Now the address answers it, and the relocation answer
//   where the address is in none of them, choosing among its two Yes options.
// - Alarm.com's "Are you currently on a nonimmigrant visa (ex. F-1)? If you are, will you now or in the future require
//   Alarm.com to provide a written submission to your school or a government agency for you to maintain your
//   employment eligibility (ex. CPT/OPT/STEM OPT)?": the employer's filings to keep the right to work are sponsorship.
// Later the same day, one more Greenhouse question and four of COCC's required Yes/No questions ("It is not answered. Fix
// them. If needed, you can add some field to profile info"):
// - "Are you currently legally authorized to work for any employer in either the US or Canada?": two countries named as
//   alternatives, any one enough, read as no one country.
// - "Are you legally authorized to work in the country to which you are applying without the need for sponsorship now
//   or in the future? (Candidates for employment in the United States, … the required employment eligibility
//   verification document form upon hire.)": the I-9 notice after it, and the application's own country, kept it
//   from being read whole.
// - "Have you reached your 18th birthday?": read as a date of birth.
// - "Are you employed now? If so, date available (MM/DD/YYYY)" and "Have you previously applied for employment by COCC?
//   If "Yes", please give date(s) and location(s)": no rule; now the experience entries answer the first, and the
//   profile's new choice (preferences.previouslyApplied) the second.
import { describe, expect, it } from 'vitest';
import { classifyField } from '../resolver/resolve';
import type { FieldKind } from '../enums';
import type { FieldSpec } from '../types/field';
import type { Profile } from '../types/profile';
import { fieldOf, goldenProfile, planOf, specOf, vocab } from './plan.testkit';

/** The golden profile lives in Austin, Texas, holds a US work authorization, and needs no sponsorship now nor later. */
const golden = goldenProfile();
const said = <T,>(value: T) => ({ kind: 'value', value }) as const;

/** The category and rule the rules read a field as. */
const readAs = (spec: FieldSpec) => {
  const got = classifyField(spec, vocab);
  return got.by === 'rules' ? [got.rules.category ?? got.rules.asks, got.rules.rule] : [got.by, null];
};
/** What a field gets planned alone, with `profile`: the option or text written (null for none), the row's status and
 *  reason, and the write's origin. */
const planned = (spec: FieldSpec, profile: Profile = golden) => {
  const { write, row } = fieldOf(planOf([spec], { profile }), spec);
  const value = write?.value;
  return { written: value === undefined ? null : value.kind === 'option' ? value.cleanLabel
    : value.kind === 'text' ? value.text : value.kind, status: row.status, reason: row.reason, origin: write?.origin };
};
/** The golden profile with one US work-authorization entry `entry`. */
const authorizedAs = (entry: Record<string, unknown>): Profile => ({ ...golden,
  workAuthorization: [{ country: 'US', authorized: said(true), ...entry }] }) as Profile;
/** The golden profile living in `region` (a state code), with `relocation` its answer to relocating (none: unsaid). */
const livingIn = (region: string, city: string, relocation?: boolean): Profile => ({ ...golden,
  address: { ...golden.address!, region: { code: region }, city, country: 'US' },
  preferences: { ...golden.preferences, relocation: relocation === undefined ? undefined : said(relocation) } }) as Profile;

describe('"Do you have unlimited and unrestricted authorization to work in the United States …?"', () => {
  const AUTH = 'Do you have unlimited and unrestricted authorization to work in the United States (or, if the position is '
    + 'not based in the United States., do you have unlimited and unrestricted authorization to work in the country where '
    + 'the position is located)?';
  const list = (kind: FieldKind) => specOf(AUTH, kind, { platform: 'greenhouse', required: true,
    optionLabels: ['Yes', 'No'] });

  it('reads authorization to work, the noun, as work authorization', () => {
    for (const kind of ['select', 'combobox', 'radio'] as FieldKind[]) {
      expect(readAs(list(kind)), kind).toEqual(['workAuth.authorized', 'label.work-auth']);
    }
    expect(readAs(specOf('Do you have authorization to work in the US?', 'radio'))[0]).toBe('workAuth.authorized');
    expect(readAs(specOf('Do you have legal authorization to work in Canada?', 'radio'))[0])
      .toBe('workAuth.authorized');
    // Joined to sponsorship, it is the joined question, as the verb's form is.
    expect(readAs(specOf('Do you have authorization to work in the US without sponsorship?', 'radio'))).toEqual(
      ['workAuth.authorized', 'label.authorization-and-sponsorship']);
    expect(readAs(specOf('Do you have authorization to work in the US, or will you require sponsorship?', 'radio')))
      .toEqual(['workAuth.authorized', 'label.authorization-and-sponsorship']);
  });

  it('answers Yes for a person who needs no sponsorship now nor later, and for a citizen', () => {
    for (const kind of ['select', 'combobox'] as FieldKind[]) {
      expect(planned(list(kind)), kind).toMatchObject({ written: 'Yes', status: 'verified' });
    }
    expect(planned(list('select'), authorizedAs({ status: said('citizen') }))).toMatchObject({ written: 'Yes' });
    // "Full and unconditional" is one requirement too.
    const full = specOf('Do you have full and unconditional authorization to work in the US?', 'radio',
      { required: true, optionLabels: ['Yes', 'No'] });
    expect(planned(full)).toMatchObject({ written: 'Yes' });
  });

  it("leaves a visa holder's, and one who needs sponsorship, to the person", () => {
    const onVisa = authorizedAs({ status: said('work-visa'), sponsorshipNow: said(false), sponsorshipFuture: said(false) });
    const needsLater = authorizedAs({ sponsorshipNow: said(false), sponsorshipFuture: said(true) });
    for (const profile of [onVisa, needsLater]) {
      expect(planned(list('select'), profile)).toMatchObject({ written: null, status: 'flagged' });
    }
  });

  it('still reads a second requirement joined by "and" as joined', () => {
    const joined = specOf('Do you have authorization to work in the US and are you willing to relocate to Austin?',
      'radio', { required: true, optionLabels: ['Yes', 'No'] });
    expect(planned(joined).written).toBeNull();
  });
});

describe('"Do you currently reside in, or are you willing and able to relocate to, one of the states listed below?"', () => {
  const STATES_Q = 'This role requires you to be based in one of the following eligible states prior to your start date. '
    + 'Do you currently reside in, or are you willing and able to relocate to, one of the states listed below before '
    + 'your start date?';
  const STATES = 'Arizona, California, Colorado, Connecticut, Florida, Georgia, Illinois, Idaho, Maine, Maryland, '
    + 'Massachusetts, Michigan, Minnesota, Missouri, New Jersey, New York, North Carolina, Oregon, Pennsylvania, '
    + 'Tennessee, Texas, Utah, Vermont, Virginia, Washington, Wisconsin';
  const RESIDE = 'Yes, I currently reside in one of the listed states';
  const RELOCATE = 'Yes, I am willing and able to relocate to one of the listed states prior to my start date';
  const CANNOT = 'No, I am not able to meet this requirement';
  const list = (options: readonly string[] = [RESIDE, RELOCATE, CANNOT], description = STATES,
    kind: FieldKind = 'select') => specOf(STATES_Q, kind, { platform: 'greenhouse', required: true,
    optionLabels: options, description });

  it('reads it as living in one of the listed states, never the start date', () => {
    for (const kind of ['select', 'combobox', 'radio'] as FieldKind[]) {
      expect(readAs(list(undefined, STATES, kind)), kind).toEqual(['location.inListedRegion', 'label.in-listed-regions']);
    }
    // The question alone, and "the following eligible states" alone.
    const alone = 'Do you currently reside in, or are you willing and able to relocate to, one of the states listed below?';
    expect(readAs(specOf(alone, 'radio'))[0]).toBe('location.inListedRegion');
    expect(readAs(specOf('Are you based in one of the following eligible states?', 'radio'))[0])
      .toBe('location.inListedRegion');
    // A move alone is the relocation question, as before.
    expect(readAs(specOf('Are you willing to relocate to one of the following states?', 'radio'))[0])
      .toBe('preferences.relocation');
  });

  it('chooses "currently reside" for a person living in a listed state', () => {
    expect(planned(list())).toMatchObject({ written: RESIDE, status: 'flagged', reason: 'filled-low-confidence',
      origin: { provenance: 'profile', path: 'address.region' } });
    // Their relocation answer says nothing here.
    expect(planned(list(), livingIn('TX', 'Austin', false))).toMatchObject({ written: RESIDE });
  });

  it('chooses by the relocation answer for a person living in none of them', () => {
    expect(planned(list(), livingIn('NV', 'Las Vegas', true))).toMatchObject({ written: RELOCATE,
      status: 'flagged', origin: { provenance: 'profile', path: 'preferences.relocation' } });
    expect(planned(list(), livingIn('NV', 'Las Vegas', false))).toMatchObject({ written: CANNOT, status: 'flagged' });
    // No relocation answer: theirs.
    expect(planned(list(), livingIn('NV', 'Las Vegas')).written).toBeNull();
  });

  it('answers a plain Yes or No the same way', () => {
    const yesNo = list(['Yes', 'No']);
    expect(planned(yesNo).written).toBe('Yes');
    expect(planned(yesNo, livingIn('NV', 'Las Vegas', true)).written).toBe('Yes');
    expect(planned(yesNo, livingIn('NV', 'Las Vegas', false)).written).toBe('No');
  });

  it('answers nothing without the states, nor where its Yes options do not say which', () => {
    expect(planned(list(undefined, '')).written).toBeNull();
    expect(planned(list(['Yes, option one', 'Yes, option two', 'No']))).toMatchObject({ written: null,
      reason: 'ambiguous-options' });
  });
});

describe('Alarm.com\'s "… require Alarm.com to provide a written submission … to maintain your employment eligibility"', () => {
  const F1 = 'Are you currently on a nonimmigrant visa (ex. F-1)? If you are, will you now or in the future require '
    + 'Alarm.com to provide a written submission to your school or a government agency for you to maintain your '
    + 'employment eligibility (ex. CPT/OPT/STEM OPT)?';
  const list = specOf(F1, 'select', { platform: 'greenhouse', required: true, optionLabels: ['Yes', 'No'] });

  it('reads the employer\'s filings to keep the right to work as sponsorship, now or in the future', () => {
    expect(readAs(list)).toEqual(['workAuth.sponsorship', 'label.sponsorship']);
    for (const label of ['Will you require us to file an immigration petition on your behalf?',
      'Will you now or in the future need the company to submit paperwork to obtain your work authorization?']) {
      expect(readAs(specOf(label, 'radio'))[0], label).toMatch(/^workAuth\.sponsorship/);
    }
    // Never another need of the employer's.
    expect(readAs(specOf('Will you require the company to provide a laptop?', 'radio'))[0])
      .not.toMatch(/^workAuth\./);
  });

  it("answers from the person's sponsorship answers, flagged as read for the posting's country", () => {
    expect(planned(list)).toMatchObject({ written: 'No', status: 'flagged',
      origin: { provenance: 'profile', transform: 'legal.posting-country' } });
    expect(planned(list, authorizedAs({ sponsorshipNow: said(false), sponsorshipFuture: said(true) })).written)
      .toBe('Yes');
  });
});

describe('"Are you currently legally authorized to work for any employer in either the US or Canada?"', () => {
  const EITHER = 'Are you currently legally authorized to work for any employer in either the US or Canada?';
  const list = (label = EITHER, kind: FieldKind = 'combobox') => specOf(label, kind, { platform: 'greenhouse',
    required: true, optionLabels: ['Yes', 'No'] });
  /** The golden profile with these entries, each needing no sponsorship ("for any employer" asks the right unrestricted:
   *  the sponsorship answers settle it). */
  const entries = (...list: Array<[string, boolean]>): Profile => ({ ...golden,
    workAuthorization: list.map(([country, authorized]) => ({ country, authorized: said(authorized),
      sponsorshipNow: said(false), sponsorshipFuture: said(false) })) }) as Profile;

  it('answers Yes from the one country the person is authorized in, either one', () => {
    for (const kind of ['select', 'combobox'] as FieldKind[]) {
      expect(planned(list(EITHER, kind)), kind).toMatchObject({ written: 'Yes', status: 'verified',
        origin: { provenance: 'profile', path: 'workAuthorization[0].authorized' } });
    }
    expect(planned(list(), entries(['US', false], ['CA', true]))).toMatchObject({ written: 'Yes',
      origin: { path: 'workAuthorization[1].authorized' } });
    expect(planned(list('Are you authorized to work in the United States, the United Kingdom or Canada?'))
      .written).toBe('Yes');
    expect(planned(list('Are you legally authorized to work in the US and/or Canada?')).written).toBe('Yes');
  });

  it('answers No only where every country named says No; else the person\'s', () => {
    expect(planned(list(), entries(['US', false], ['CA', false]))).toMatchObject({ written: 'No', status: 'verified' });
    expect(planned(list(), entries(['US', false]))).toMatchObject({ written: null, status: 'flagged' });
  });

  it('never reads countries joined by "and", which asks of both', () => {
    expect(planned(list('Are you legally authorized to work in both the US and Canada?'))).toMatchObject({
      written: null, reason: 'work-auth-country-unknown' });
  });
});

describe('COCC\'s "… in the country to which you are applying without the need for sponsorship …? (… I-9 …)"', () => {
  const ASKED = 'Are you legally authorized to work in the country to which you are applying without the need for '
    + 'sponsorship now or in the future? (Candidates for employment in the United States, in compliance with federal '
    + 'law, will be required to verify identity and eligibility to work in the United States and to complete the '
    + 'required employment eligibility verification document form upon hire.)';
  const radio = (label = ASKED) => specOf(label, 'radio', { platform: 'paylocity', required: true,
    optionLabels: ['Yes', 'No'] });
  const inBend = (spec: FieldSpec, profile: Profile = golden) => {
    const { write, row } = fieldOf(planOf([spec], { profile, posting: { location: 'Bend, OR' } }), spec);
    return { written: write?.value.kind === 'option' ? write.value.cleanLabel : null, status: row.status };
  };

  it('answers from the authorization and sponsorship answers, past the I-9 notice', () => {
    expect(readAs(radio())).toEqual(['workAuth.authorized', 'label.authorization-and-sponsorship']);
    // The posting's country unknown: the one entry's, flagged.
    expect(planned(radio())).toMatchObject({ written: 'Yes', status: 'flagged', reason: 'filled-low-confidence' });
    expect(planned(radio(), authorizedAs({ sponsorshipNow: said(false), sponsorshipFuture: said(true) })).written)
      .toBe('No');
  });

  it("reads the posting's country, where known, as the country the question names", () => {
    expect(inBend(radio())).toEqual({ written: 'Yes', status: 'verified' });
    // A posting elsewhere, with no entry for its country: the person's.
    const { write } = fieldOf(planOf([radio()], { profile: golden, posting: { location: 'Toronto, ON, Canada' } }),
      radio());
    expect(write).toBeUndefined();
  });

  it('never past a notice that names a sponsorship, a status or an answer besides', () => {
    const told = ASKED.replace('upon hire.)', 'upon hire. If you are on OPT, answer No.)');
    expect(planned(radio(told))).toMatchObject({ written: null, status: 'flagged' });
  });
});

describe('COCC\'s "Have you reached your 18th birthday?"', () => {
  const radio = (label: string) => specOf(label, 'radio', { platform: 'paylocity', required: true,
    optionLabels: ['Yes', 'No'] });

  it('reads it as the over-18 question, answered from the profile', () => {
    expect(readAs(radio('Have you reached your 18th birthday?'))).toEqual(['screening.over18', 'label.over18']);
    expect(planned(radio('Have you reached your 18th birthday?'))).toMatchObject({ written: 'Yes', status: 'verified',
      origin: { provenance: 'profile', path: 'screening.over18' } });
    expect(readAs(radio('Have you attained your eighteenth birthday?'))[1]).toBe('label.over18');
  });

  it('still reads a birthday asked for as the date of birth', () => {
    expect(readAs(specOf('What is your birthday?', 'text'))[1]).toBe('label.age');
    expect(readAs(specOf('Birthday', 'date'))[1]).toBe('label.age');
  });
});

describe('COCC\'s "Are you employed now? If so, date available (MM/DD/YYYY)"', () => {
  const NOW = 'Are you employed now? If so, date available (MM/DD/YYYY)';
  const radio = (label = NOW) => specOf(label, 'radio', { platform: 'paylocity', required: true,
    optionLabels: ['Yes', 'No'] });
  const roles = (current: boolean[]): Profile => ({ ...golden,
    experience: current.map((now, at) => ({ ...golden.experience[0]!, company: `Company ${at}`, current: now })) });

  it('answers from whether an experience entry is a current role', () => {
    expect(readAs(radio())).toEqual(['screening.currentlyEmployed', 'label.employed-now']);
    expect(planned(radio())).toMatchObject({ written: 'Yes', status: 'verified',
      origin: { provenance: 'rule', ruleId: 'screening.employed-now' } });
    expect(planned(radio(), roles([false, true])).written).toBe('Yes');
    expect(planned(radio(), roles([false, false]))).toMatchObject({ written: 'No', status: 'verified' });
    for (const label of ['Are you currently employed?', 'Are you presently working?', 'Currently employed?',
      'Are you currently employed anywhere?']) {
      expect(readAs(radio(label))[0], label).toBe('screening.currentlyEmployed');
    }
  });

  it('leaves it to the person with no roles in the profile: never the AI', () => {
    expect(planned(radio(), roles([]))).toMatchObject({ written: null, status: 'flagged', reason: 'no-profile-value' });
  });

  it('never reads employment by a company, nor a second question after "if so", nor a box for the date', () => {
    expect(readAs(radio('Are you currently employed by Acme?'))[0]).toBe('screening.previouslyEmployed');
    expect(readAs(radio('Are you currently working with a recruiter?'))[0]).not.toBe('screening.currentlyEmployed');
    expect(readAs(radio('Are you presently employed? If so, may we contact your employer?'))[0])
      .not.toBe('screening.currentlyEmployed');
    expect(readAs(specOf(NOW, 'text'))[0]).not.toBe('screening.currentlyEmployed');
    expect(readAs(specOf('Are you currently employed?', 'text'))[0]).toBe('screening.currentlyEmployed');
  });
});

describe('COCC\'s "Have you previously applied for employment by COCC? If "Yes", please give date(s) and location(s)"', () => {
  const APPLIED = 'Have you previously applied for employment by COCC? If "Yes", please give date(s) and location(s)';
  const radio = (label = APPLIED) => specOf(label, 'radio', { platform: 'paylocity', required: true,
    optionLabels: ['Yes', 'No'] });
  const choosing = (previouslyApplied: 'no' | 'leave'): Profile => ({ ...golden,
    preferences: { ...golden.preferences, previouslyApplied } });

  it('answers No by the profile\'s choice; leaves it to the person otherwise, never the AI', () => {
    expect(readAs(radio())).toEqual(['screening.previouslyApplied', 'label.previously-applied']);
    expect(planned(radio(), choosing('no'))).toMatchObject({ written: 'No', status: 'verified',
      origin: { provenance: 'profile', path: 'preferences.previouslyApplied' } });
    expect(planned(radio())).toMatchObject({ written: null, status: 'flagged', reason: 'no-profile-value' });
    expect(planned(radio(), choosing('leave'))).toMatchObject({ written: null, reason: 'left-for-you' });
    const { ask } = planOf([radio()], { profile: golden });
    expect(ask?.classify ?? []).toEqual([]);
    expect(ask?.answers ?? []).toEqual([]);
  });

  it('reads its other wordings, never an application for something else', () => {
    for (const label of ['Have you ever applied to Acme before?', 'Have you applied for a position with us in the past?',
      'Have you applied to Acme in the last 12 months?', 'Have you previously applied to any position at Acme?']) {
      expect(readAs(radio(label))[0], label).toBe('screening.previouslyApplied');
    }
    for (const label of ['Have you ever applied for a security clearance?', 'Have you ever applied for a work visa?',
      'Have you ever applied for or been employed by Acme?']) {
      expect(readAs(radio(label))[0], label).not.toBe('screening.previouslyApplied');
    }
  });
});
