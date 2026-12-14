// 2026-12-14 (the cross-check of the basic information; the owner: "... should be in profile info. so they should be
// filled from profile(not AI, or the other)"; "Profile should include all possible choice"): each case below was read
// as another question, or sent to TailorIT's AI, where the profile answers it or the person does. A choice left Not set
// behaves as before.
import { describe, expect, it } from 'vitest';
import { sha256Hex } from '../text/sha256';
import { DEFAULT_SETTINGS, type Settings } from '../types/settings';
import type { FieldKind } from '../enums';
import type { FieldKey, FieldSpec } from '../types/field';
import type { Profile } from '../types/profile';
import { judgeClassification, type ServerCategory } from '../resolver/classify';
import { classifyField } from '../resolver/resolve';
import type { AnswerVerdict } from './answers';
import { fieldOf, goldenProfile, planOf, settingsWith, specOf, vocab } from './plan.testkit';
import type { PlanAi, PlanInput } from './types';

const golden = goldenProfile();
const YES_NO = ['Yes', 'No'];
const NAMES = ['Alex Smith', 'Alexandra Rivera'];
/** The golden profile with these other names, and these choices. */
const naming = (otherNames: string[]): Profile => ({ ...golden, identity: { ...golden.identity, otherNames } });
const choosing = (choices: Partial<Profile['preferences']>): Profile => ({ ...golden,
  preferences: { ...golden.preferences, ...choices } });
const requiredOnly: Settings = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, consents: 'required' } });

const planned = (spec: FieldSpec, extra: Partial<PlanInput> = {}) => fieldOf(planOf([spec], extra), spec);
/** The option label a write chose, the text it typed, or the kind of write. */
const written = (write: ReturnType<typeof fieldOf>['write']) => {
  const value = write?.value;
  if (value === undefined) return undefined;
  if (value.kind === 'option') return value.cleanLabel;
  if (value.kind === 'options') return value.cleanLabels;
  if (value.kind === 'text') return value.text;
  return value.kind;
};
/** The category and rule the rules read a field as, and the consent kinds its label names. */
const readAs = (spec: FieldSpec) => {
  const got = classifyField(spec, vocab);
  return got.by === 'rules' ? [got.rules.category ?? got.rules.asks, got.rules.rule] : [got.by, null];
};
const kindsOf = (spec: FieldSpec) => {
  const got = classifyField(spec, vocab);
  return got.by === 'rules' ? got.rules.consentKinds : undefined;
};
/** Whether the plan asks TailorIT's AI anything about the field. */
const asksAi = (spec: FieldSpec, extra: Partial<PlanInput> = {}) => {
  const ask = planOf([spec], extra).ask;
  return [...(ask?.answers ?? []), ...(ask?.classify ?? []), ...(ask?.drafts ?? [])].some((item) => item.key === spec.key);
};
/** TailorIT's classification of a field, alone. */
const classifiedAs = (spec: FieldSpec, category: ServerCategory): PlanAi => ({ verdicts: new Map(),
  classifications: new Map([[spec.key as string, { key: spec.key, category, why: 'ok' }]]) });

const TRIPLEDOT = 'By checking this box, I agree to allow Tripledot Studios to retain my data for future opportunities '
  + 'for employment for up to 730 days after the conclusion of consideration of my current application for employment.';

describe('the cross-check (finding 1): a box that keeps the person’s data for future jobs is other jobs too', () => {
  it.each<string>([TRIPLEDOT, 'I agree that Acme may keep my application on file for future job openings.',
    'I consent to Acme retaining my personal data for other roles.', 'I agree to Acme storing my CV for future employment.',
  ])('%j reads data retention and other jobs', (label) => {
    const box = specOf(label, 'checkbox');
    expect(readAs(box)).toEqual(['consent.dataRetention', 'label.consent-retention']);
    expect(kindsOf(box)).toEqual(['consent.dataRetention', 'consent.otherJobs']);
  });

  it('keeps a retention for a time alone, or for this application, data retention alone', () => {
    for (const label of ['I agree that Acme may retain my data for 24 months.',
      'I agree that Acme may retain my data for the purpose of processing this application.']) {
      expect(kindsOf(specOf(label, 'checkbox')), label).toEqual(['consent.dataRetention']);
    }
  });

  const box = specOf(TRIPLEDOT, 'checkbox');
  it('leaves it unticked by the person’s no to other jobs, under every Consent boxes setting', () => {
    for (const settings of [DEFAULT_SETTINGS, requiredOnly]) {
      expect(planned(box, { profile: choosing({ otherJobs: false }), settings }))
        .toMatchObject({ write: undefined, row: { category: 'consent.dataRetention', needsUserAction: false } });
    }
    // A required one is the person's, as every required box they said no to is.
    expect(planned(specOf(TRIPLEDOT, 'checkbox', { required: true }), { profile: choosing({ otherJobs: false }) }))
      .toMatchObject({ write: undefined, row: { needsUserAction: true } });
  });

  it('ticks it by the person’s yes, and with no choice as before (the retention alone, pre-approved)', () => {
    for (const settings of [DEFAULT_SETTINGS, requiredOnly]) {
      expect(planned(box, { profile: choosing({ otherJobs: true }), settings }).write).toMatchObject({
        value: { kind: 'check' }, origin: { ruleId: 'consent.profile-choice', path: 'preferences.otherJobs' } });
      expect(planned(box, { settings }).write).toMatchObject({ value: { kind: 'check' },
        origin: { ruleId: 'consent.preapproved' } });
    }
    expect(asksAi(box)).toBe(false);
  });
});

describe('the cross-check (finding 2): "Have you ever used any other names?" asked as yes or no', () => {
  const LABELS = ['Have you ever used any other names?', 'Have you used any other names?',
    'Have you ever been known by another name?', 'Have you ever gone by a different name?'];
  const shapes: Array<[FieldKind, string[] | undefined]> = [['radio', YES_NO], ['select', YES_NO],
    ['checkbox', undefined], ['text', undefined]];
  const spec = (label: string, kind: FieldKind, options?: string[], extra: Partial<FieldSpec> = {}) =>
    specOf(label, kind, { ...(options ? { optionLabels: options } : {}), ...extra });

  it.each(LABELS.flatMap((label) => shapes.map(([kind, options]) => [label, kind, options] as const)))(
    '%j (%s) is the other names’ own question', (label, kind, options) => {
      expect(readAs(spec(label, kind, options))).toEqual(['identity.formerName', 'label.other-names-asked']);
    });

  it('answers Yes (or ticks, or types the names) where the profile lists any, never asking TailorIT’s AI', () => {
    const got = shapes.map(([kind, options]) => {
      const field = spec(LABELS[0]!, kind, options, { required: true });
      expect(asksAi(field, { profile: naming(NAMES) }), kind).toBe(false);
      return planned(field, { profile: naming(NAMES) }).write;
    });
    expect(got.map(written)).toEqual(['Yes', 'Yes', 'check', 'Alex Smith, Alexandra Rivera']);
    expect(got[0]?.origin).toMatchObject({ provenance: 'profile', path: 'identity.otherNames' });
  });

  it('leaves it for the person where the profile lists none, never asking TailorIT’s AI', () => {
    for (const [kind, options] of shapes) {
      for (const required of [true, false]) {
        const field = spec(LABELS[0]!, kind, options, { required });
        expect(planned(field, { profile: naming([]) }), `${kind} ${required}`).toMatchObject({ write: undefined,
          row: { category: 'identity.formerName', needsUserAction: true } });
        expect(asksAi(field, { profile: naming([]) }), `${kind} ${required}`).toBe(false);
      }
    }
  });

  it('leaves a question about one part of a name for the person, as a box asking one part is', () => {
    const field = spec('Have you ever used a different last name?', 'radio', YES_NO);
    expect(planned(field, { profile: naming(NAMES) })).toMatchObject({ write: undefined,
      row: { category: 'identity.formerName', needsUserAction: true } });
  });

  it('reads a box named for other names ("Former Name") only where they are typed, as TailorIT’s Prepare does', () => {
    expect(readAs(spec('Former Name', 'text'))).toEqual(['identity.formerName', 'label.former-name']);
    expect(readAs(spec('Aliases', 'textarea'))).toEqual(['identity.formerName', 'label.other-names']);
    for (const kind of ['radio', 'select', 'checkbox'] as const) {
      for (const label of ['Former Name', 'Aliases']) {
        const field = spec(label, kind, kind === 'checkbox' ? undefined : YES_NO);
        expect(readAs(field)[0], `${label} ${kind}`).not.toBe('identity.formerName');
      }
    }
  });

  it('takes TailorIT’s naming of other names on a yes or no list as the profile’s', () => {
    const field = spec('Any other names on record?', 'radio', YES_NO);
    expect(judgeClassification(field, { key: field.key, category: 'other_names', why: 'ok' }, vocab))
      .toEqual({ kind: 'category', category: 'identity.formerName' });
    expect(written(planned(field, { profile: naming(NAMES), ai: classifiedAs(field, 'other_names') }).write)).toBe('Yes');
  });
});

describe('the cross-check (finding 2): a personal detail TailorIT names where the field cannot take it', () => {
  const radio = (label: string) => specOf(label, 'radio', { optionLabels: ['Legal name', 'Another name'] });
  it.each<[string, ServerCategory, string]>([
    ['Which name do you use?', 'preferred_last_name', 'identity.preferredLastName'],
    ['Do you have another number?', 'alt_phone', 'contact.altPhone'],
    ['Please tell us who referred you', 'referrer_name', 'referral.referrerName'],
  ])('%j named %s is the person’s, never an AI answer', (label, category, ours) => {
    const field = radio(label);
    expect(judgeClassification(field, { key: field.key, category, why: 'ok' }, vocab))
      .toEqual({ kind: 'needs-user', category: ours, reason: 'llm-disabled-for-category' });
    const ai = classifiedAs(field, category);
    expect(planned(field, { ai })).toMatchObject({ write: undefined, row: { needsUserAction: true } });
    expect(planOf([field], { ai }).ask?.answers ?? []).toEqual([]);
  });

  it('is not asked again in one round, nor written from the answer TailorIT gave with it', () => {
    const field = radio('Which name do you use?');
    const first = planOf([field], { oneRound: true }).ask?.answers?.find((item) => item.key === field.key);
    expect(first?.classify).toBe(true);
    const nothing: AnswerVerdict = { key: field.key, kind: 'none', why: 'llm-no-answer', oneRound: 'standard' };
    const chose: AnswerVerdict = { key: field.key as FieldKey, kind: 'choice', optionSetHash: field.optionSetHash as string,
      index: 1, labelHash: sha256Hex('Another name'), basis: 'guess', taskId: 'task-14', oneRound: 'standard' };
    for (const answer of [nothing, chose]) {
      const out = planOf([field], { oneRound: true, ai: { ...classifiedAs(field, 'preferred_last_name'),
        answers: new Map([[field.key as string, answer]]) } });
      expect(out.ask?.answers ?? [], answer.kind).toEqual([]);
      expect(fieldOf(out, field), answer.kind).toMatchObject({ write: undefined,
        row: { category: 'identity.preferredLastName', needsUserAction: true } });
    }
  });
});

describe('the cross-check (finding 3): how the person heard of this job, never how they learnt a skill', () => {
  it.each<[string, FieldKind]>([['How did you hear about us?', 'text'], ['Where did you find this job posting?', 'text'],
    ['How did you learn about this position?', 'text'], ['Referral source', 'select'], ['Source', 'select'],
    ['How did you hear about Stripe?', 'text'], ['How did you first learn about Affirm as an employer?', 'text'],
    ['Where did you see this job advertised?', 'text'], ['How did you find us?', 'text'], ['Referral', 'select']])(
    '%j (%s) is the referral source', (label, kind) => {
      const field = specOf(label, kind, kind === 'select' ? { optionLabels: ['LinkedIn', 'Indeed'] } : {});
      expect(readAs(field)).toEqual(['referral.source', 'label.referral-source']);
      expect(written(planned(field).write)).toBe('LinkedIn');
    });

  it.each<string>(['How did you learn to code?', 'How did you find your last job?',
    'How did you learn about Kubernetes?', 'How did you first learn to program?', 'Where did you learn React?'])(
    '%j is no referral source', (label) => {
      const field = specOf(label, 'text');
      expect(readAs(field)[0]).not.toBe('referral.source');
      expect(written(planned(field).write)).not.toBe('LinkedIn');
    });
});

describe('the cross-check (finding 9): an employee’s referral asked in a box of text', () => {
  const LABELS = ['Were you referred to this role by a current NinjaOne employee?',
    '9. Were you referred to this position by a current employee of our company?', 'Employee Referral',
    'Did any of our employees inform you about this position?', 'Is this an employee referral?'];
  const personSource = (choice?: 'no' | 'leave'): Profile => ({ ...golden, referralSource: { id: 'employee-referral' },
    preferences: { ...golden.preferences, ...(choice !== undefined ? { referredByEmployee: choice } : {}) } });

  it.each(LABELS)('%j is read as RouteOne’s combined question is', (label) => {
    expect(readAs(specOf(label, 'text'))).toEqual(['referral.referrerName', 'label.referrer']);
    expect(readAs(specOf(label, 'textarea'))).toEqual(['referral.referrerName', 'label.referrer']);
  });

  it.each(LABELS)('%j: No by the person’s no or the rule’s; the person’s otherwise; never the AI’s', (label) => {
    for (const required of [false, true]) {
      const field = specOf(label, 'text', { required });
      const cases: Array<[Profile, string | undefined, boolean]> = [[personSource('no'), 'No', false],
        [golden, 'No', false], [personSource('leave'), undefined, true], [personSource(), undefined, required]];
      for (const [profile, text, needsUser] of cases) {
        const got = planned(field, { profile });
        expect([written(got.write), got.row.needsUserAction], `${required} ${text}`).toEqual([text, needsUser]);
        expect(asksAi(field, { profile }), `${required} ${text}`).toBe(false);
      }
      expect(planned(field, { profile: personSource('no') }).write?.origin).toEqual({ provenance: 'rule',
        ruleId: 'referral.no-referrer', path: 'preferences.referredByEmployee' });
    }
  });

  it('keeps a box that asks only the name as it was: N/A where required, nothing where optional', () => {
    expect(written(planned(specOf('Referral Name', 'text', { required: true })).write)).toBe('N/A');
    expect(written(planned(specOf('Referral Name', 'text')).write)).toBeUndefined();
  });

  it('reads TailorIT’s naming of an employee’s referral in a box of text as the referrer’s box, never an AI answer', () => {
    const box = specOf('Internal recommendation', 'text', { required: true });
    expect(judgeClassification(box, { key: box.key, category: 'employee_referred', why: 'ok' }, vocab))
      .toEqual({ kind: 'category', category: 'referral.referrerName' });
    const radio = specOf('Internal recommendation', 'radio', { optionLabels: YES_NO });
    expect(judgeClassification(radio, { key: radio.key, category: 'employee_referred', why: 'ok' }, vocab))
      .toEqual({ kind: 'category', category: 'referral.employeeReferred' });
    const ai = classifiedAs(box, 'employee_referred');
    expect(written(planned(box, { ai }).write)).toBe('N/A');
    expect(planOf([box], { ai }).ask?.answers ?? []).toEqual([]);
    expect(planned(box, { ai, profile: personSource('leave') })).toMatchObject({ write: undefined,
      row: { needsUserAction: true } });
  });
});

describe('the cross-check (finding 12): UKG’s previously used names are other names, never the preferred name', () => {
  const HINT = 'You may enter one or multiple previously used names, including legal names or nicknames, by separating '
    + 'them with commas.';
  const preferred: Profile = { ...naming(NAMES), identity: { ...naming(NAMES).identity, preferredName: 'AJ' } };
  it.each<[string, Partial<FieldSpec>]>([[HINT, {}], ['Names', { description: HINT }]])(
    '%j takes the other names, joined', (label, extra) => {
      const field = specOf(label, 'text', extra);
      expect(readAs(field)).toEqual(['identity.formerName', 'label.other-names']);
      expect(written(planned(field, { profile: preferred }).write)).toBe('Alex Smith, Alexandra Rivera');
    });

  it.each<string>(['Preferred Name', 'Nickname', 'What nickname do you go by?', 'Nickname or other name you go by'])(
    '%j is still the preferred name',
    (label) => {
      expect(written(planned(specOf(label, 'text'), { profile: preferred }).write)).toBe('AJ');
    });
});

describe('the cross-check (finding 12): Concurrent’s text messages about the application', () => {
  const CONCURRENT = 'By providing your phone number you agree to receive informational text messages from Concurrent '
    + 'Technologies Corporation. Concurrent Technologies Corporation will send updates about your application via SMS. '
    + 'Message & data rates may apply, reply STOP to opt out at any time.';
  const box = specOf(CONCURRENT, 'checkbox');

  it('reads a text-message opt-in, no marketing', () => {
    expect(kindsOf(box)).toEqual(['consent.sms']);
  });

  it('ticks it by the person’s yes to texts, under Required only too; with no choice as before', () => {
    const yes = planned(box, { profile: choosing({ textMessages: true }), settings: requiredOnly });
    expect(yes.write).toMatchObject({ value: { kind: 'check' }, origin: { provenance: 'rule',
      ruleId: 'consent.profile-choice', path: 'preferences.textMessages' } });
    expect(planned(box, { profile: choosing({ textMessages: false }) }).write).toBeUndefined();
    expect(written(planned(box).write)).toBe('check');
    expect(planned(box, { settings: requiredOnly })).toMatchObject({ write: undefined,
      row: { reason: 'consent-optional-unticked' } });
  });

  it.each<string>(['I agree to receive marketing text messages from Acme',
    'I agree to receive text messages about my application and other jobs', 'Send me job alerts by text message',
    'Acme will send updates about your application and new job openings via SMS.'])(
    '%j still names more than texts: unticked under Required only by a yes to texts alone', (label) => {
      expect(planned(specOf(label, 'checkbox'), { profile: choosing({ textMessages: true }), settings: requiredOnly })
        .write).toBeUndefined();
    });
});

// 2026-12-14 (the owner, asked whether a group the profile's choices cover whole is ticked: "Tick them all
// (Recommended)": only for days, shifts and kinds of work, and only when every box matches a choice in the profile; the
// safety rule still applies to every other group).
describe('the owner’s "Tick them all": a group of days, shifts or kinds of work the profile covers whole', () => {
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const EVERY_DAY: Profile['preferences']['availableDays'] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const indices = (count: number) => Array.from({ length: count }, (_, index) => index);

  it.each<[string, FieldKind, string[], Partial<Profile['preferences']>]>([
    ['Which days are you available to work?', 'checkbox-group', DAYS, { availableDays: EVERY_DAY }],
    ['Which days are you available to work?', 'multiselect', DAYS, { availableDays: EVERY_DAY }],
    // Every box matches one of the person's days, though the form leaves the weekend out.
    ['Which days are you available to work?', 'checkbox-group', DAYS.slice(0, 5), { availableDays: EVERY_DAY }],
    ['Which shifts are you available to work?', 'checkbox-group', ['Day', 'Evening', 'Night'],
      { shifts: ['day', 'evening', 'night'] }],
    ['What type of employment are you interested in?', 'checkbox-group', ['Full-time', 'Part-time', 'Contract'],
      { employmentTypes: ['full-time', 'part-time', 'contract'] }],
  ])('%j (%s) gets every box ticked', (label, kind, options, choices) => {
    const spec = specOf(label, kind, { optionLabels: options });
    const out = planned(spec, { profile: choosing(choices) });
    expect(out.write?.value).toEqual({ kind: 'options', indices: indices(options.length), cleanLabels: options,
      coverAllowed: true });
    expect(out.row).toMatchObject({ provenance: 'profile' });
    expect(out.row.status).not.toBe('blocked');
  });

  it('ticks every day beside a "None of the above", which it leaves', () => {
    const spec = specOf('Which days are you available to work?', 'checkbox-group', {
      optionLabels: [...DAYS, 'None of the above'] });
    expect(planned(spec, { profile: choosing({ availableDays: EVERY_DAY }) }).write?.value).toEqual({ kind: 'options',
      indices: indices(7), cleanLabels: DAYS, coverAllowed: true });
  });

  it('ticks only the person’s days where they are fewer, and says nothing of the whole group', () => {
    const spec = specOf('Which days are you available to work?', 'checkbox-group', { optionLabels: DAYS });
    expect(planned(spec, { profile: choosing({ availableDays: ['mon', 'tue', 'wed', 'thu', 'fri'] }) }).write?.value)
      .toEqual({ kind: 'options', indices: indices(5), cleanLabels: DAYS.slice(0, 5) });
  });

  it('still stops every other group the profile would tick whole', () => {
    const skills = specOf('Which of these skills apply to you?', 'checkbox-group', {
      optionLabels: ['TypeScript', 'PostgreSQL', 'Kubernetes'] });
    expect(planned(skills)).toMatchObject({ write: undefined, row: { status: 'blocked', reason: 'mark-all-aborted' } });
  });
});

// 2026-12-14 (the final review of the basic information, before commit): what the review found too loose, each held to
// the owner's word ("Tick them all": only when every box matches a choice in the profile; text messages and other jobs
// two separate choices).
describe('the final review: work asked of in the negative is the person’s, never the profile’s', () => {
  const SHIFTS = ['Day', 'Evening', 'Night'];
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const everything = choosing({ shifts: ['day', 'evening', 'night'],
    availableDays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], employmentTypes: ['full-time', 'part-time'],
    overtime: true });
  it.each<[string, FieldKind, string[], ServerCategory]>([
    ['Which shifts are you unable to work?', 'checkbox-group', SHIFTS, 'work_shifts'],
    ['Which shifts can you NOT work?', 'checkbox-group', SHIFTS, 'work_shifts'],
    ['Which shifts are you not available to work?', 'checkbox-group', SHIFTS, 'work_shifts'],
    ['What shifts are you unavailable for?', 'checkbox-group', SHIFTS, 'work_shifts'],
    ['Which shifts would you prefer not to work?', 'checkbox-group', SHIFTS, 'work_shifts'],
    ['Which days do you prefer not to work?', 'checkbox-group', DAYS, 'available_days'],
    ['Which days of the week do you prefer not to work?', 'checkbox-group', DAYS, 'available_days'],
    ['What days do you prefer to have off?', 'checkbox-group', DAYS, 'available_days'],
    ['Which types of employment are you not interested in?', 'checkbox-group', ['Full-time', 'Part-time', 'Contract'],
      'employment_type'],
    ['Are you unwilling to work overtime?', 'radio', YES_NO, 'overtime'],
  ])('%j is read by no rule, and TailorIT’s naming of it leaves it for the person', (label, kind, options, named) => {
    const spec = specOf(label, kind, { optionLabels: options });
    expect(['availability.shifts', 'availability.days', 'preferences.employmentType', 'preferences.overtime'])
      .not.toContain(readAs(spec)[0]);
    expect(judgeClassification(spec, { key: spec.key, category: named, why: 'ok' }, vocab))
      .toMatchObject({ kind: 'needs-user', reason: 'llm-disabled-for-category' });
    const out = planned(spec, { profile: everything, ai: classifiedAs(spec, named) });
    expect(out.write).toBeUndefined();
    expect(out.row.needsUserAction).toBe(true);
  });

  it.each<string>(['Are you available to work weekends or not?', 'Are you able to work weekends? If not, please explain.'])(
    '%j asks nothing in the negative: the person’s weekend answers it', (label) => {
      const spec = specOf(label, 'radio', { optionLabels: YES_NO });
      expect(readAs(spec)[0]).toBe('availability.days');
      expect(written(planned(spec, { profile: everything }).write)).toBe('Yes');
    });
});

describe('the final review: a box is the person’s only where every kind it names is theirs', () => {
  const tick = (label: string, options: string[], choices: Partial<Profile['preferences']>) =>
    planned(specOf(label, 'checkbox-group', { optionLabels: options }), { profile: choosing(choices) });

  it('ticks the person’s shifts, never "Weekend days" beside them, and never the whole group', () => {
    const out = tick('Which shifts are you available to work?', ['Day shift', 'Night shift', 'Weekend days'],
      { shifts: ['day', 'night'] });
    expect(out.write?.value).toEqual({ kind: 'options', indices: [0, 1], cleanLabels: ['Day shift', 'Night shift'] });
  });

  it('ticks "Full-time" alone for a person who wants full-time work, never its contract or temporary kinds', () => {
    const out = tick('What type of employment are you interested in?',
      ['Full-time', 'Full-time contract', 'Full-time temporary'], { employmentTypes: ['full-time'] });
    expect(out.write?.value).toEqual({ kind: 'options', indices: [0], cleanLabels: ['Full-time'] });
    const both = tick('What type of employment are you interested in?', ['Full-time', 'Part-time', 'Full-time or part-time'],
      { employmentTypes: ['full-time'] });
    expect(both.write?.value).toEqual({ kind: 'options', indices: [0], cleanLabels: ['Full-time'] });
  });

  it('leaves a grid of days and shifts for the person, nothing ticked', () => {
    const out = tick('Which shifts can you work?', ['Weekday days', 'Weekday nights', 'Weekend days', 'Weekend nights'],
      { shifts: ['day', 'evening', 'night', 'rotating'] });
    expect(out.write).toBeUndefined();
    expect(out.row.needsUserAction).toBe(true);
  });

  it('chooses no kind of work the person did not pick in a single choice', () => {
    const spec = specOf('Desired employment type', 'radio', { optionLabels: ['Full-time contract', 'Part-time'] });
    const out = planned(spec, { profile: choosing({ employmentTypes: ['full-time'] }) });
    expect(out.write).toBeUndefined();
    expect(out.row.needsUserAction).toBe(true);
  });

  it('stops a group whose last box the page ticked outside the person’s choices, as before', () => {
    for (const [label, options, choices] of [
      ['Which shifts are you available to work?', ['Day', 'Evening', '*Night'], { shifts: ['day', 'evening'] }],
      ['Which days are you available to work?', ['Monday', 'Tuesday', '*Wednesday'], { availableDays: ['mon', 'tue'] }],
    ] as Array<[string, string[], Partial<Profile['preferences']>]>) {
      expect(tick(label, options, choices), label).toMatchObject({ write: undefined,
        row: { status: 'blocked', reason: 'mark-all-aborted' } });
    }
  });

  it('finds a group already ticked whole by the person’s own choices already correct, never the page’s to flag', () => {
    const DAYS = ['*Monday', '*Tuesday', '*Wednesday'];
    const ours = tick('Which days are you available to work?', DAYS, { availableDays: ['mon', 'tue', 'wed'] });
    expect(ours).toMatchObject({ write: undefined, row: { status: 'skipped', reason: 'already-correct',
      needsUserAction: false } });
    const theirs = tick('Which days are you available to work?', DAYS, { availableDays: ['mon', 'tue'] });
    expect(theirs).toMatchObject({ write: undefined, row: { reason: 'preselected-left-untouched' } });
    const skills = planned(specOf('Which of these skills apply to you?', 'checkbox-group', {
      optionLabels: ['*TypeScript', '*PostgreSQL', '*Kubernetes'] }));
    expect(skills).toMatchObject({ write: undefined, row: { reason: 'preselected-left-untouched' } });
  });
});

describe('the final review: a yes to texts about the application ticks those alone', () => {
  const box = (label: string) => specOf(label, 'checkbox');
  const allMode: Settings = settingsWith();

  it.each<string>(['I agree to receive text messages about news and offers',
    'I agree to receive text messages about upcoming events',
    'I agree to receive text messages from Acme about products and services',
    'I agree to receive text messages (news and special offers)'])(
    '%j: a yes to texts leaves it to Consent boxes, as before; a no unticks it', (label) => {
      expect(planned(box(label), { profile: choosing({ textMessages: true }), settings: requiredOnly }).write)
        .toBeUndefined();
      expect(written(planned(box(label), { profile: choosing({ textMessages: true }), settings: allMode }).write))
        .toBe('check');
      expect(planned(box(label), { profile: choosing({ textMessages: false }), settings: allMode }).write)
        .toBeUndefined();
    });

  it.each<string>(['I would like to receive text message to this number about my job application',
    'I agree to receive recruiting text messages from Acme',
    'I agree to receive text messages about my job offer'])(
    '%j is texts about the application: a yes ticks it under Required only', (label) => {
      expect(planned(box(label), { profile: choosing({ textMessages: true }), settings: requiredOnly }).write)
        .toMatchObject({ value: { kind: 'check' }, origin: { ruleId: 'consent.profile-choice',
          path: 'preferences.textMessages' } });
    });

  it.each<string>(['I agree to receive text messages about job opportunities',
    'I agree to receive text messages about future job opportunities',
    'Acme may send me text messages about open roles'])(
    '%j names other jobs too: a no to them unticks it under All; with no choice on them, as before', (label) => {
      expect(kindsOf(box(label))).toContain('consent.otherJobs');
      expect(kindsOf(box(label))).toContain('consent.sms');
      expect(planned(box(label), { profile: choosing({ textMessages: true, otherJobs: false }), settings: allMode })
        .write).toBeUndefined();
      expect(written(planned(box(label), { profile: choosing({ textMessages: true }), settings: allMode }).write))
        .toBe('check');
      expect(planned(box(label), { profile: choosing({ textMessages: true }), settings: requiredOnly }).write)
        .toBeUndefined();
    });

  it('ticks texts about job opportunities by a yes to both, under Required only too', () => {
    const label = 'I agree to receive text messages about job opportunities';
    expect(written(planned(box(label), { profile: choosing({ textMessages: true, otherJobs: true }),
      settings: requiredOnly }).write)).toBe('check');
  });

  it('never reads the role applied for as other jobs', () => {
    expect(kindsOf(box('I agree to receive text messages about this role'))).toEqual(['consent.sms']);
    expect(kindsOf(box('I agree to receive text messages about the position I applied for'))).toEqual(['consent.sms']);
  });
});

describe('the final review: an employee’s referral box that asks only for the name', () => {
  it.each<[string, string]>([['Employee Referral (Name)', ''], ['Employee Referral (if applicable, enter name)', ''],
    ['Referred by employee (name)', ''], ['Employee Referral', 'Enter the employee’s name if you were referred.']])(
    '%j gets N/A where required and nothing where optional, never "No"', (label, description) => {
      expect(written(planned(specOf(label, 'text', { required: true, description })).write)).toBe('N/A');
      expect(written(planned(specOf(label, 'text', { description })).write)).toBeUndefined();
    });

  it('still answers the question asked with the name ("If yes, enter their name.") with No', () => {
    const label = 'Were you referred by a current employee of RouteOne? If yes, enter their name.';
    expect(written(planned(specOf(label, 'text', { required: true })).write)).toBe('No');
    expect(written(planned(specOf('Employee Referral', 'text')).write)).toBe('No');
  });
});
