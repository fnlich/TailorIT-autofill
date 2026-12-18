// 2026-12-13 (the owner: "Country, City, County, I have a preferred or chosen name, `I would like to receive text message
// to this number about my job application`, `Were you referred by a current employee? If yes, enter their name.`, ....
// should be in profile info. so they should be filled from profile(not AI, or the other). Current Profile info is not
// enough"; "Profile should include all possible choice"): the basic information, read by the rules and written from the
// profile, never TailorIT's AI for a personal detail; a lone box no rule reads classified once by TailorIT.
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type Settings } from '../types/settings';
import type { FieldKind } from '../enums';
import type { FieldSpec } from '../types/field';
import type { FieldCategory } from '../types/intent';
import type { Profile } from '../types/profile';
import { judgeClassification, type ClassifyVerdict, type ServerCategory } from '../resolver/classify';
import { classifyField } from '../resolver/resolve';
import { fieldOf, goldenProfile, inOrder, planOf, settingsWith, specOf, vocab } from './plan.testkit';
import type { PlanInput } from './types';

const golden = goldenProfile();
const YES_NO = ['Yes', 'No'];

/** The golden profile with every basic-information choice made. */
const basic: Profile = {
  ...golden,
  identity: { ...golden.identity, prefix: 'dr', preferredLastName: 'Rivera-Lopez',
    otherNames: ['Alex Smith', 'Alexandra Rivera'], pronunciation: 'AL-ex ree-VAIR-uh', preferredName: 'AJ' },
  address: { ...golden.address!, line3: 'Building C', county: 'Travis' },
  contact: { ...golden.contact, altEmail: 'alex.backup@example.com',
    altPhone: { text: '+1 737 555 0110', digits: '17375550110', countryCallingCode: '1', country: 'US' } },
  preferences: { ...golden.preferences, textMessages: true, whatsappMessages: false, contactMethod: 'text',
    otherJobs: true, employmentTypes: ['full-time', 'contract'], availableDays: ['mon', 'tue', 'wed', 'thu', 'fri'],
    shifts: ['day', 'evening'], hoursPerWeek: 40, onCall: false, overtime: true, officeDays: 3, driversLicense: true,
    transportation: true },
};
/** The golden profile with its choices on consents changed. */
const choosing = (choices: Partial<Profile['preferences']>): Profile => ({ ...golden,
  preferences: { ...golden.preferences, ...choices } });
const requiredOnly: Settings = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, consents: 'required' } });

/** What the plan writes into one field, and its row. */
const planned = (specs: FieldSpec[], spec: FieldSpec, extra: Partial<PlanInput> = {}) => fieldOf(planOf(specs, extra),
  spec);
/** The option label a write chose, the labels it chose, the text it typed, or the kind of write. */
const written = (write: ReturnType<typeof fieldOf>['write']) => {
  const value = write?.value;
  if (value === undefined) return undefined;
  if (value.kind === 'option') return value.cleanLabel;
  if (value.kind === 'options') return value.cleanLabels;
  if (value.kind === 'text') return value.text;
  return value.kind;
};
/** The category and rule the rules read a field as. */
const readAs = (label: string, kind: FieldKind, options?: string[]) => {
  const got = classifyField(specOf(label, kind, options ? { optionLabels: options } : {}), vocab);
  return got.by === 'rules' ? [got.rules.category ?? got.rules.asks, got.rules.rule] : [got.by, null];
};
const one = (label: string, kind: FieldKind, extra: Parameters<typeof specOf>[2] = {}) => specOf(label, kind, extra);

describe('the owner’s RouteOne wordings', () => {
  it.each<[string, FieldKind, string[] | undefined, FieldCategory, string]>([
    ['Country', 'select', ['United States', 'Canada'], 'address.country', 'label.country'],
    ['City', 'text', undefined, 'address.city', 'label.city'],
    ['County', 'text', undefined, 'address.county', 'label.county'],
    ['I have a preferred or chosen name', 'checkbox', undefined, 'identity.hasPreferredName', 'label.has-preferred-name'],
    ['I would like to receive text message to this number about my job application', 'checkbox', undefined,
      'consent.sms', 'label.consent-sms'],
    ['Were you referred by a current employee? If yes, enter their name.', 'text', undefined, 'referral.referrerName',
      'label.referrer'],
  ])('reads %j (%s) as the profile’s', (label, kind, options, category, rule) => {
    expect(readAs(label, kind, options)).toEqual([category, rule]);
  });

  it('fills each from the profile, never asking TailorIT’s AI', () => {
    const county = one('County', 'text', { ordinal: 2 });
    const preferred = one('I have a preferred or chosen name', 'checkbox', { ordinal: 3 });
    const texts = one('I would like to receive text message to this number about my job application', 'checkbox',
      { ordinal: 4 });
    const referrer = one('Were you referred by a current employee of RouteOne? If yes, enter their name.', 'text',
      { ordinal: 5 });
    const specs = inOrder([one('Country', 'select', { optionLabels: ['United States', 'Canada'] }),
      one('City', 'text', { ordinal: 1 }), county, preferred, texts, referrer]);
    const out = planOf(specs, { profile: basic });
    expect(specs.map((spec) => written(fieldOf(out, spec).write))).toEqual(['United States', 'Austin', 'Travis', 'check',
      'check', 'No']);
    expect(fieldOf(out, texts).write?.origin).toEqual({ provenance: 'rule', ruleId: 'consent.profile-choice',
      path: 'preferences.textMessages' });
    expect(fieldOf(out, referrer).write?.origin).toEqual({ provenance: 'rule', ruleId: 'referral.no-referrer',
      path: 'referralSource' });
    expect(out.ask?.classify ?? []).toEqual([]);
    expect(out.ask?.answers ?? []).toEqual([]);
  });

  it('leaves the text-message box unticked when the person said no, and the county empty with none', () => {
    const texts = one('I would like to receive text message to this number about my job application', 'checkbox');
    expect(planned([texts], texts, { profile: choosing({ textMessages: false }) })).toMatchObject({ write: undefined,
      row: { category: 'consent.sms', needsUserAction: false } });
    const county = one('County', 'text');
    expect(planned([county], county)).toMatchObject({ write: undefined, row: { status: 'skipped',
      reason: 'no-profile-value' } });
  });
});

describe('every new topic’s wordings (the survey of 2026-12-13)', () => {
  it.each<[string, FieldKind, string[] | undefined, FieldCategory]>([
    ['Town/City', 'text', undefined, 'address.city'],
    ['City or Town', 'text', undefined, 'address.city'],
    ['Have preferred name', 'checkbox', undefined, 'identity.hasPreferredName'],
    ['Add Preferred Name', 'checkbox', undefined, 'identity.hasPreferredName'],
    ['Preferred or Chosen Name', 'checkbox', undefined, 'identity.hasPreferredName'],
    ['Opt in for texts to this number', 'checkbox', undefined, 'consent.sms'],
    ['Text me updates about my application', 'checkbox', undefined, 'consent.sms'],
    ['WhatsApp Opt-in', 'checkbox', undefined, 'consent.whatsapp'],
    ['I consent to receiving WhatsApp messages', 'checkbox', undefined, 'consent.whatsapp'],
    ['I would like to be considered for other positions', 'checkbox', undefined, 'consent.otherJobs'],
    ['Would you like to be considered for future opportunities at Twitch when you apply?', 'radio', YES_NO,
      'consent.otherJobs'],
    ['Would you like to be considered for other positions now or in the future?', 'select', YES_NO, 'consent.otherJobs'],
    ['Were you referred by an HJF employee? If so, please provide their name.', 'textarea', undefined,
      'referral.referrerName'],
    ['If yes, please enter the referring employee\'s full name', 'text', undefined, 'referral.referrerName'],
    ['Preferred Last Name', 'text', undefined, 'identity.preferredLastName'],
    ['Other names used', 'text', undefined, 'identity.formerName'],
    ['Previously used names', 'text', undefined, 'identity.formerName'],
    ['Name Pronunciation', 'text', undefined, 'identity.pronunciation'],
    ['How do you pronounce your name?', 'textarea', undefined, 'identity.pronunciation'],
    ['Secondary Phone Number', 'text', undefined, 'contact.altPhone'],
    ['Alternate Phone', 'text', undefined, 'contact.altPhone'],
    ['Secondary Email', 'text', undefined, 'contact.altEmail'],
    ['Please provide an alternate email address we can use to contact you if needed.', 'text', undefined,
      'contact.altEmail'],
    ['Email Address 2', 'text', undefined, 'contact.altEmail'],
    ['Preferred Contact Method', 'select', ['Email', 'Phone', 'Text Message'], 'preferences.contactMethod'],
    ['What is your preferred method of communication?', 'select', ['Email', 'Text Message'],
      'preferences.contactMethod'],
    ['Desired Type of Employment', 'select', ['Full-Time', 'Part-Time', 'Temporary'], 'preferences.employmentType'],
    ['What kind of work are you looking for?', 'radio', ['Full Time', 'Part Time', 'Seasonal', 'Temp'],
      'preferences.employmentType'],
    ['Are you interested in being considered for a temporary assignment?', 'radio', YES_NO,
      'preferences.employmentType'],
    ['Are you looking for full-time work?', 'radio', YES_NO, 'preferences.employmentType'],
    ['Which days are you available to work?', 'checkbox-group', ['Monday', 'Saturday'], 'availability.days'],
    ['Are you able to work weekends?', 'radio', YES_NO, 'availability.days'],
    ['Which shifts are you available to work?', 'checkbox-group', ['Day', 'Night'], 'availability.shifts'],
    ['Are you able to work nights?', 'radio', YES_NO, 'availability.shifts'],
    ['How many hours per week can you work?', 'text', undefined, 'availability.hoursPerWeek'],
    ['Are you available to work 16 hours per week?', 'radio', YES_NO, 'availability.hoursPerWeek'],
    ['Are you available to participate in an on-call rotation?', 'radio', YES_NO, 'preferences.onCall'],
    ['Will you work overtime if required?', 'radio', YES_NO, 'preferences.overtime'],
    ['Are you able to work from our San Francisco HQ 3 days per week?', 'radio', YES_NO, 'preferences.officeDays'],
    ['This role requires working in our New York City office four days per week. Are you able to meet this '
      + 'requirement with or without reasonable accommodation?', 'radio', YES_NO, 'preferences.officeDays'],
    ['Are you comfortable working in the office three days a week in this role?', 'combobox', YES_NO,
      'preferences.officeDays'],
    ['Do you have a valid driver\'s license?', 'radio', YES_NO, 'preferences.driversLicense'],
    ['Do you have reliable transportation to and from work?', 'select', YES_NO, 'preferences.transportation'],
  ])('reads %j (%s)', (label, kind, options, category) => {
    expect(readAs(label, kind, options)[0]).toBe(category);
  });

  it.each<[string, FieldKind, string[] | undefined]>([
    // A license named in another question, a joined question, an office setting with no number, the pay of overtime.
    ['To be considered for this position, which requires a valid driver’s license, are you at least 18 years of age?',
      'radio', YES_NO],
    ['Do you have a valid driver\'s license and are you able to work weekends?', 'radio', YES_NO],
    ['What is your ideal office setting? Remote, Hybrid, In-Office 5 Days a Week?', 'select', ['Remote', 'Hybrid']],
    ['Are you entitled to work overtime?', 'text', undefined],
    ['WhatsApp Number', 'text', undefined],
    ['Preferred Name', 'text', undefined],
  ])('never reads %j (%s) as a basic-information choice', (label, kind, options) => {
    expect(['preferences.driversLicense', 'availability.days', 'preferences.officeDays', 'preferences.overtime',
      'consent.whatsapp', 'identity.hasPreferredName']).not.toContain(readAs(label, kind, options)[0]);
  });

  // NinjaOne's "Chosen Last Name" (autocomplete="family-name", jobvite/ninjaone-step1), UltiPro's "Secondary Phone":
  // an attribute that names the main box only says what kind of box it is (RULES-R49's chosen first name).
  it.each<[string, Partial<FieldSpec>, FieldCategory, string]>([
    ['Chosen Last Name', { autocomplete: ['family-name'], nameAttr: 'lastName' }, 'identity.preferredLastName',
      'Rivera-Lopez'],
    ['Secondary Phone', { autocomplete: ['tel'], idAttr: 'SecondaryPhone' }, 'contact.altPhone',
      '+1 737 555 0110'],
    ['Alternate Email', { autocomplete: ['email'], nameAttr: 'email2' }, 'contact.altEmail',
      'alex.backup@example.com'],
  ])('reads %j by its label where its attributes name the main box, with no conflict flagged', (label, extra,
    category, text) => {
    const spec = one(label, 'text', extra);
    expect(planned([spec], spec, { profile: basic })).toMatchObject({ row: { category, status: 'verified',
      reason: 'ok' }, write: { value: { kind: 'text', text } } });
  });
});

describe('the values the profile gives', () => {
  it.each<[string, FieldKind, string[] | undefined, unknown]>([
    ['Prefix', 'select', ['Mr.', 'Ms.', 'Mrs.', 'Dr.'], 'Dr.'],
    ['Salutation', 'text', undefined, 'Dr.'],
    ['Preferred Last Name', 'text', undefined, 'Rivera-Lopez'],
    ['Other names used', 'text', undefined, 'Alex Smith, Alexandra Rivera'],
    ['Name Pronunciation', 'text', undefined, 'AL-ex ree-VAIR-uh'],
    ['Address Line 3', 'text', undefined, 'Building C'],
    ['County of Residence', 'select', ['Bexar County', 'Travis County', 'Williamson County'], 'Travis County'],
    ['Alternate Phone', 'text', undefined, '+1 737 555 0110'],
    ['Secondary Email', 'text', undefined, 'alex.backup@example.com'],
    ['Preferred Contact Method', 'select', ['Email', 'Phone', 'Text Message'], 'Text Message'],
    ['Desired Type of Employment', 'select', ['Part-Time', 'Contract', 'Full-Time'], 'Full-Time'],
    ['What kind of work are you looking for?', 'radio', ['Part Time', 'Seasonal', 'Contract'], 'Contract'],
    ['What type of employment are you interested in?', 'checkbox-group', ['Full-time', 'Part-time', 'Contract'],
      ['Full-time', 'Contract']],
    ['Are you looking for full-time work?', 'radio', YES_NO, 'Yes'],
    ['Are you interested in being considered for a temporary assignment?', 'radio', YES_NO, 'No'],
    ['Which days are you available to work?', 'checkbox-group', ['Monday', 'Tuesday', 'Saturday', 'Sunday'],
      ['Monday', 'Tuesday']],
    ['Are you able to work weekends?', 'radio', YES_NO, 'No'],
    ['Which shifts are you available to work?', 'checkbox-group', ['Day', 'Evening', 'Night', 'Rotating'],
      ['Day', 'Evening']],
    ['Are you able to work nights?', 'radio', YES_NO, 'No'],
    ['How many hours per week can you work?', 'text', undefined, '40'],
    ['Are you available to work 16 hours per week?', 'radio', YES_NO, 'Yes'],
    ['Are you available to work 45 hours per week?', 'radio', YES_NO, 'No'],
    ['Are you available to participate in an on-call rotation?', 'radio', YES_NO, 'No'],
    ['Will you work overtime if required?', 'radio', YES_NO, 'Yes'],
    ['Are you happy to work from our office at least 3 days a week?', 'radio', YES_NO, 'Yes'],
    ['This role requires working in our New York City office four days per week. Are you able to meet this '
      + 'requirement with or without reasonable accommodation?', 'radio', YES_NO, 'No'],
    ['Do you have a valid driver\'s license?', 'radio', YES_NO, 'Yes'],
    ['Do you have reliable transportation?', 'radio', YES_NO, 'Yes'],
    ['Do you have a chosen name?', 'radio', YES_NO, 'Yes'],
  ])('%j (%s) gets %j', (label, kind, options, expected) => {
    const spec = one(label, kind, options ? { optionLabels: options } : {});
    expect(written(planned([spec], spec, { profile: basic }).write)).toEqual(expected);
  });

  it('answers No to a chosen name the person does not have, and leaves the box as it is', () => {
    const question = one('Do you have a chosen name?', 'radio', { optionLabels: YES_NO });
    expect(written(planned([question], question).write)).toBe('No');
    const box = one('I have a preferred or chosen name', 'checkbox');
    expect(planned([box], box).write).toBeUndefined();
  });

  it('leaves a weekend question with one weekend day for the person', () => {
    const spec = one('Are you able to work weekends?', 'radio', { optionLabels: YES_NO });
    const saturday = choosing({ availableDays: ['mon', 'sat'] });
    expect(planned([spec], spec, { profile: saturday })).toMatchObject({ write: undefined,
      row: { needsUserAction: true } });
  });

  it('types the legal last name where there is no preferred one, and no other names where there are none', () => {
    const last = one('Preferred Last Name', 'text');
    expect(written(planned([last], last).write)).toBe('Rivera');
    const others = one('Other names used', 'text');
    expect(planned([others], others).write).toBeUndefined();
    const na = one('Other names used (enter N/A if none)', 'text');
    expect(written(planned([na], na).write)).toBe('N/A');
  });
});

describe('the referral boxes (the owner’s decision: "No, or N/A")', () => {
  const combined = one('Were you referred by a current employee of RouteOne? If yes, enter their name.', 'text');
  const required = one('Referral Name', 'text', { required: true });
  const optional = one('Referral Name', 'text');
  const optionalNa = one('If yes, please provide their name or enter N/A if you were not referred.', 'text');
  const personSource = (choice?: 'no' | 'leave'): Profile => ({ ...golden,
    referralSource: { id: 'employee-referral' },
    preferences: { ...golden.preferences, ...(choice !== undefined ? { referredByEmployee: choice } : {}) } });
  it.each<[string, Profile, FieldSpec, string | undefined, boolean]>([
    ['the rule’s No (a job board)', golden, combined, 'No', false],
    ['the rule’s No (a job board)', golden, required, 'N/A', false],
    ['the rule’s No (a job board)', golden, optional, undefined, false],
    ['the rule’s No (a job board)', golden, optionalNa, 'N/A', false],
    ['the person’s no', personSource('no'), combined, 'No', false],
    ['the person’s no', personSource('no'), required, 'N/A', false],
    ['left for the person', personSource('leave'), combined, undefined, true],
    ['left for the person', personSource('leave'), optional, undefined, true],
    ['no decision (an employee referral)', personSource(), combined, undefined, false],
    ['no decision (an employee referral)', personSource(), required, undefined, true],
    ['no decision (an employee referral)', personSource(), optionalNa, undefined, false],
  ])('%s: %j', (_decision, profile, spec, text, needsUser) => {
    const field = planned([spec], spec, { profile });
    expect(written(field.write)).toBe(text);
    expect(field.row.needsUserAction).toBe(needsUser);
    expect(planOf([spec], { profile }).ask?.answers ?? []).toEqual([]);
  });
});

describe('consents decided by the person’s choice first', () => {
  const texts = one('I would like to receive text message to this number about my job application', 'checkbox');
  const whatsapp = one('I consent to receiving WhatsApp messages', 'checkbox');
  const otherJobs = one('I would like to be considered for other positions', 'checkbox');
  const spotify = one('Spotify has my consent to contact me about future job opportunities.', 'checkbox');
  const twitch = one('Would you like to be considered for future opportunities at Twitch when you apply?', 'radio',
    { optionLabels: YES_NO });
  const smsQuestion = one('Can NinjaOne text you about your application?', 'radio', { optionLabels: YES_NO });
  it.each<[string, FieldSpec, Profile, Settings, unknown]>([
    // Text messages: the choice, else the Consents setting as before.
    ['texts, yes, Required only', texts, choosing({ textMessages: true }), requiredOnly, 'check'],
    ['texts, no, Consents: All', texts, choosing({ textMessages: false }), DEFAULT_SETTINGS, undefined],
    ['texts, no choice, Consents: All', texts, golden, DEFAULT_SETTINGS, 'check'],
    ['texts, no choice, Required only', texts, golden, requiredOnly, undefined],
    ['a text question, no', smsQuestion, choosing({ textMessages: false }), DEFAULT_SETTINGS, 'No'],
    ['a text question, yes', smsQuestion, choosing({ textMessages: true }), requiredOnly, 'Yes'],
    // 2026-12-17 (§74; the owner, asked what a box of TailorIT's "I agree to" row left unselected means: "Leave it
    // unanswered"): a text question with no choice is the person's under either setting; the boxes above keep theirs.
    ['a text question, no choice, Consents: All', smsQuestion, golden, DEFAULT_SETTINGS, undefined],
    ['a text question, no choice, Required only', smsQuestion, golden, requiredOnly, undefined],
    // WhatsApp: the choice, else as before (unrecognised consent, never ticked).
    ['WhatsApp, yes', whatsapp, choosing({ whatsappMessages: true }), requiredOnly, 'check'],
    ['WhatsApp, no choice', whatsapp, golden, DEFAULT_SETTINGS, undefined],
    // Other jobs: the choice, else as before (unrecognised consent; Spotify's marketing; Twitch's no consent).
    ['other jobs, yes', otherJobs, choosing({ otherJobs: true }), requiredOnly, 'check'],
    ['other jobs, no choice', otherJobs, golden, DEFAULT_SETTINGS, undefined],
    ['Spotify, no choice, Consents: All (marketing)', spotify, golden, DEFAULT_SETTINGS, 'check'],
    ['Spotify, no choice, Required only', spotify, golden, requiredOnly, undefined],
    ['Spotify, yes, Required only', spotify, choosing({ otherJobs: true }), requiredOnly, 'check'],
    ['Spotify, no, Consents: All', spotify, choosing({ otherJobs: false }), DEFAULT_SETTINGS, undefined],
    ['Twitch, yes', twitch, choosing({ otherJobs: true }), DEFAULT_SETTINGS, 'Yes'],
    ['Twitch, no', twitch, choosing({ otherJobs: false }), DEFAULT_SETTINGS, 'No'],
    ['Twitch, no choice', twitch, golden, DEFAULT_SETTINGS, undefined],
  ])('%s', (_case, spec, profile, settings, expected) => {
    expect(written(planned([spec], spec, { profile, settings }).write)).toEqual(expected);
  });

  it('leaves Twitch with no choice to the person, as an AI’s reading of it was', () => {
    expect(planned([twitch], twitch).row).toMatchObject({ category: 'consent.otherJobs', needsUserAction: true,
      reason: 'consent-requires-user' });
  });

  it('needs every kind a label names approved: a choice decides only its own', () => {
    const both = one('I agree to receive text messages and marketing communications', 'checkbox');
    expect(planned([both], both, { profile: choosing({ textMessages: true }), settings: requiredOnly }).write)
      .toBeUndefined();
    expect(written(planned([both], both, { profile: choosing({ textMessages: true }) }).write)).toBe('check');
    expect(planned([both], both, { profile: choosing({ textMessages: false }) }).write).toBeUndefined();
  });

  it('never ticks a required box the person said no to: it is theirs', () => {
    const required = one('I would like to receive text message to this number about my job application', 'checkbox',
      { required: true });
    expect(planned([required], required, { profile: choosing({ textMessages: false }) })).toMatchObject({
      write: undefined, row: { needsUserAction: true, reason: 'consent-requires-user' } });
  });
});

describe('a lone box no rule reads, classified once by TailorIT', () => {
  const box = one('Mobile message updates', 'checkbox');
  const verdict = (category: ServerCategory | null): Map<string, ClassifyVerdict> => new Map([[box.key as string,
    category === null ? { key: box.key, category: null, why: 'unknown-field' } : { key: box.key, category, why: 'ok' }]]);
  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §65): a box whose words name what TailorIT's reading could be taken as (classify.ts
  // loneBoxJudgeable: here "message"); one naming none is never asked (below).
  it('is asked by its label alone, and ticked only once judged', () => {
    const lone = one('Please sign me up for the thing by message', 'checkbox');
    const out = planOf([lone], { profile: choosing({ textMessages: true }) });
    expect(out.ask?.classify?.map((item) => [item.key, item.label, item.hint, item.options])).toEqual([[lone.key,
      'Please sign me up for the thing by message', '', []]]);
    // Meanwhile an optional box keeps the rules' row (jr6-ultipro U-09's boxes read by their own words alone).
    expect(fieldOf(out, lone)).toMatchObject({ write: undefined, row: { category: 'consent.other',
      reason: 'consent-optional-unticked' } });
    // A required one the rules would tick waits for the verdict, then is ticked as before where it names nothing.
    const required = one('Please sign me up for the thing by message', 'checkbox', { required: true });
    const waiting = planOf([required]);
    expect([waiting.ask?.classify?.map((item) => item.key), fieldOf(waiting, required).write])
      .toEqual([[required.key], undefined]);
    const judged = planned([required], required, { ai: { verdicts: new Map(), classifications: new Map([[
      required.key as string, { key: required.key, category: null, why: 'unknown-field' }]]) } });
    expect(judged).toMatchObject({ write: { value: { kind: 'check' } }, row: { category: 'consent.other' } });
    // AI classification off: as before, no question.
    const off = planOf([required], { settings: settingsWith({ llm: { ...DEFAULT_SETTINGS.llm, classify: false } }) });
    expect([off.ask?.classify ?? [], fieldOf(off, required).write?.value.kind]).toEqual([[], 'check']);
  });

  // 2026-12-16 (§65): a reading that could never be taken is never asked; the box is the rules' at once, as it would be
  // once judged (an optional one unticked, a required one ticked as before where it names nothing).
  it('is never asked where its words name nothing TailorIT’s reading could be taken as', () => {
    for (const label of ['Please sign me up for the thing', 'Keep me signed in', 'I do not have an entry',
      'Advertising Cookies']) {
      const lone = one(label, 'checkbox');
      const out = planOf([lone], { profile: choosing({ textMessages: true }) });
      expect(out.ask?.classify ?? [], label).toEqual([]);
      expect(fieldOf(out, lone), label).toMatchObject({ write: undefined, row: { category: 'consent.other',
        reason: 'consent-optional-unticked' } });
      const required = one(label, 'checkbox', { required: true });
      const now = planOf([required]);
      expect([now.ask?.classify ?? [], fieldOf(now, required).write?.value.kind], label).toEqual([[], 'check']);
    }
  });

  it('takes text messages, WhatsApp messages, other jobs or a preferred name only where its own words name them', () => {
    expect(judgeClassification(box, { key: box.key, category: 'text_messages', why: 'ok' }, vocab))
      .toEqual({ kind: 'category', category: 'consent.sms' });
    expect(judgeClassification(box, { key: box.key, category: 'other_jobs', why: 'ok' }, vocab).kind)
      .not.toBe('category');
    expect(judgeClassification(box, { key: box.key, category: 'consent', why: 'ok' }, vocab).kind)
      .not.toBe('category');
    const named = one('Use my other name', 'checkbox');
    expect(judgeClassification(named, { key: named.key, category: 'has_preferred_name', why: 'ok' }, vocab))
      .toEqual({ kind: 'category', category: 'identity.hasPreferredName' });
  });

  it('ticks by the person’s yes, by a rule; stays unrecognised consent with no choice or any other verdict', () => {
    const yes = planned([box], box, { profile: choosing({ textMessages: true }),
      ai: { verdicts: new Map(), classifications: verdict('text_messages') } });
    expect(yes.write).toMatchObject({ value: { kind: 'check' }, origin: { provenance: 'rule',
      ruleId: 'consent.profile-choice', path: 'preferences.textMessages' } });
    expect(planned([box], box, { profile: choosing({ textMessages: false }),
      ai: { verdicts: new Map(), classifications: verdict('text_messages') } }).write).toBeUndefined();
    for (const category of [null, 'other_jobs', 'consent'] as const) {
      const field = planned([box], box, { profile: choosing({ textMessages: true }),
        ai: { verdicts: new Map(), classifications: verdict(category) } });
      expect(field).toMatchObject({ write: undefined, row: { category: 'consent.other' } });
    }
    expect(planned([box], box, { ai: { verdicts: new Map(), classifications: verdict('text_messages') } }))
      .toMatchObject({ write: undefined, row: { category: 'consent.other' } });
  });
});

describe('TailorIT’s AI answers', () => {
  it('never a personal detail, even where the profile holds none', () => {
    const specs = inOrder([one('Prefix', 'select', { optionLabels: ['Mr.', 'Ms.', 'Dr.'] }),
      one('Name Pronunciation', 'text', { ordinal: 1, required: true }),
      one('Secondary Phone', 'text', { ordinal: 2, required: true }),
      one('Other names used', 'text', { ordinal: 3, required: true })]);
    expect(planOf(specs).ask?.answers ?? []).toEqual([]);
  });

  // 2026-12-16 (the owner: "profile info ... inputs should be filled from profile info(not AI). If these value is
  // empty, you should leave them for the user(don't make it)"): asked where the profile held no answer until then.
  it('never a logistics question, even where the profile holds no answer: it is left for the person', () => {
    const shifts = one('Are you able to work nights?', 'radio', { optionLabels: YES_NO, required: true });
    const out = planOf([shifts]);
    expect(out.ask?.answers ?? []).toEqual([]);
    expect(fieldOf(out, shifts).row).toMatchObject({ category: 'availability.shifts', status: 'flagged',
      reason: 'no-profile-value', wrote: false });
    expect(planOf([shifts], { profile: basic }).ask?.answers ?? []).toEqual([]);
    const weekend = one('Are you able to work weekends?', 'radio', { optionLabels: YES_NO, required: true });
    expect(planOf([weekend], { profile: choosing({ availableDays: ['sat'] }) }).ask?.answers ?? []).toEqual([]);
    for (const [label, kind, options, category] of [
      ['Preferred method of contact', 'select', ['Email', 'Phone', 'Text'], 'preferences.contactMethod'],
      ['Do you have a valid driver’s license?', 'radio', YES_NO, 'preferences.driversLicense'],
      ['Are you willing to work overtime?', 'radio', YES_NO, 'preferences.overtime'],
      ['How many hours per week can you work?', 'text', [], 'availability.hoursPerWeek']] as const) {
      const spec = one(label, kind, { ...(options.length > 0 ? { optionLabels: [...options] } : {}), required: true });
      const asked = planOf([spec]);
      expect(asked.ask?.answers ?? [], label).toEqual([]);
      expect(fieldOf(asked, spec).row, label).toMatchObject({ category, status: 'flagged', reason: 'no-profile-value' });
    }
  });
});

// ── 2026-12-13 (the review of the basic information): each case below was answered from the profile, or sent to
// TailorIT's AI, where the spec says it may not be ─────────────────────────────────────────────────────────────────

describe('the review: a text-message consent that names more than texts about the application', () => {
  const textsNotOtherJobs = choosing({ textMessages: true, otherJobs: false });
  it.each<string>([
    'Text me about other opportunities at Acme',
    'Opt in to receive texts about my application and future job openings',
    'Text me news and offers from Acme',
    'Text me promotions',
    'Text me about events and hiring news',
    'Text me about new jobs',
    'Opt in for text alerts about new jobs',
    'Get text notifications about similar jobs',
  ])('%j stays unticked by a yes to texts alone (no to other jobs, Required only)', (label) => {
    const box = one(label, 'checkbox');
    expect(planned([box], box, { profile: textsNotOtherJobs, settings: requiredOnly }).write).toBeUndefined();
  });

  it('reads texts about other or future roles as other jobs too, which the person’s no leaves unticked under All', () => {
    for (const label of ['Text me about other opportunities at Acme', 'Yes, text me about future roles']) {
      const box = one(label, 'checkbox');
      const field = planned([box], box, { profile: textsNotOtherJobs });
      expect([field.row.category, field.write]).toEqual(['consent.otherJobs', undefined]);
    }
  });

  it.each<[string, FieldCategory, string]>([
    ['Spotify has my consent to contact me about future job opportunities.', 'consent.otherJobs',
      'label.consent-other-jobs'],
    ['Contact me about future opportunities', 'consent.otherJobs', 'label.consent-other-jobs'],
    ['Opt in for texts to this number', 'consent.sms', 'label.consent-sms-texts'],
    ['Text me updates about my application', 'consent.sms', 'label.consent-sms-texts'],
  ])('still reads %j as %s alone', (label, category, rule) => {
    expect(readAs(label, 'checkbox')).toEqual([category, rule]);
  });

  it('still ticks texts about the application by the person’s yes under Required only', () => {
    for (const label of ['Opt in for texts to this number', 'Text me updates about my application']) {
      const box = one(label, 'checkbox');
      expect(written(planned([box], box, { profile: textsNotOtherJobs, settings: requiredOnly }).write)).toBe('check');
    }
  });
});

describe('the review: a WhatsApp opt-in the person made no choice on', () => {
  const both = one('I consent to receive text messages about my application and WhatsApp messages', 'checkbox');
  it('is decided by the Consents setting as before, never by the person’s yes to texts', () => {
    expect(planned([both], both, { profile: choosing({ textMessages: true }), settings: requiredOnly })).toMatchObject({
      write: undefined, row: { reason: 'consent-optional-unticked' } });
    expect(written(planned([both], both, { profile: choosing({ textMessages: true, whatsappMessages: true }),
      settings: requiredOnly }).write)).toBe('check');
  });
});

describe('the review: a personal detail’s list never goes to TailorIT’s AI', () => {
  it.each<[string, string[]]>([
    ['County', ['Travis County, TX', 'Travis County, MN', 'Bexar County, TX']],
    ['County', ['Bexar', 'Williamson', 'Hays']],
    ['Prefix', ['Mister', 'Missus', 'Doctorate']],
  ])('%j %j: no tiebreak, left for the person', (label, options) => {
    const spec = one(label, 'select', { optionLabels: options });
    const out = planOf([spec], { profile: basic });
    expect([out.ask?.tiebreaks ?? [], out.ask?.answers ?? [], fieldOf(out, spec).write]).toEqual([[], [], undefined]);
  });

  it('chooses a county written with or without its County as surely as the person’s own spelling', () => {
    const spec = one('County', 'select', { optionLabels: ['Travis County', 'Bexar County', 'Orleans Parish'] });
    expect(planned([spec], spec, { profile: basic })).toMatchObject({ row: { status: 'verified', reason: 'ok' },
      write: { value: { cleanLabel: 'Travis County' } } });
    const bare = one('County', 'select', { optionLabels: ['Travis', 'Bexar', 'Orleans'] });
    const typedWhole: Profile = { ...basic, address: { ...basic.address!, county: 'Travis County' } };
    expect(planned([bare], bare, { profile: typedWhole })).toMatchObject({ row: { status: 'verified', reason: 'ok' },
      write: { value: { cleanLabel: 'Travis' } } });
  });
});

describe('the review: the work a job held, or the person did, is no preference', () => {
  const JOB = { section: { id: 'experience', block: 0 } };
  it.each<[string, FieldKind, Parameters<typeof specOf>[2]]>([
    ['Hours per week', 'text', JOB],
    ['Hours per Week', 'text', { section: { id: 'experience' } }],
    ['Shift', 'select', { ...JOB, optionLabels: ['Day', 'Evening', 'Night'] }],
    ['Did you work overtime?', 'radio', { ...JOB, optionLabels: YES_NO }],
    ['Were you on call?', 'radio', { ...JOB, optionLabels: YES_NO }],
    ['Did you work overtime?', 'radio', { optionLabels: YES_NO }],
    ['Were you on call?', 'radio', { optionLabels: YES_NO }],
    ['Have you participated in an on-call rotation before?', 'radio', { optionLabels: YES_NO }],
    ['Do you currently work weekends?', 'radio', { optionLabels: YES_NO }],
    ['How many hours per week did you work?', 'text', {}],
  ])('%j (%s) is not written from the profile', (label, kind, extra) => {
    const spec = one(label, kind, extra);
    expect(planned([spec], spec, { profile: basic }).write).toBeUndefined();
  });

  it('nor where TailorIT’s AI names it so', () => {
    const hours = one('Weekly hours', 'text', JOB);
    const out = planOf([hours], { profile: basic, ai: { verdicts: new Map(), classifications: new Map([[
      hours.key as string, { key: hours.key, category: 'hours_per_week', why: 'ok' }]]) } });
    expect(fieldOf(out, hours)).toMatchObject({ write: undefined, row: { category: 'availability.hoursPerWeek',
      reason: 'no-profile-value' } });
  });

  it('still reads the work the person wants', () => {
    expect(readAs('Are you currently able to work weekends?', 'radio', YES_NO)[0]).toBe('availability.days');
    const hours = one('Hours per week', 'text');
    expect(written(planned([hours], hours, { profile: basic }).write)).toBe('40');
  });
});

describe('the review: a question that names two kinds, or two topics', () => {
  const fullTime = choosing({ employmentTypes: ['full-time'] });
  it.each<[string, string, Profile]>([
    ['Are you interested in full-time or part-time work?', 'Yes', fullTime],
    ['Are you open to full-time or contract roles?', 'Yes', fullTime],
    ['Are you seeking full-time or part-time employment?', 'Yes', fullTime],
    ['Are you looking for full-time and contract work?', 'No', fullTime],
    ['Are you available to work evening or night shifts?', 'Yes', basic],
    ['Are you available to work evening and night shifts?', 'No', basic],
  ])('%j gets %j', (label, expected, profile) => {
    const spec = one(label, 'radio', { optionLabels: YES_NO });
    expect(written(planned([spec], spec, { profile }).write)).toBe(expected);
  });

  it.each<string>([
    'Are you available to work evenings and weekends?',
    'Are you available to work evenings or weekends?',
    'Are you available to work weekends and holidays?',
  ])('%j is no single topic: neither the shifts nor the days answer it', (label) => {
    const spec = one(label, 'radio', { optionLabels: YES_NO });
    const field = planned([spec], spec, { profile: basic });
    expect(['availability.shifts', 'availability.days']).not.toContain(field.row.category);
    expect(field.write).toBeUndefined();
  });
});

describe('the review: a number list chooses the tightest option that holds the number', () => {
  it.each<[string[], string]>([
    [['10+', '20+', '30+', '40+'], '40+'],
    [['Less than 20', '20 or more', '40 or more'], '40 or more'],
    [['Under 50', 'Under 45', '50+'], 'Under 45'],
    [['Up to 20', '20-30', '30-40', '40+'], '30-40'],
    [['20-60', '35-45', '40'], '40'],
  ])('%j: %j for 40 hours', (options, expected) => {
    const spec = one('How many hours per week are you available to work?', 'select', { optionLabels: options });
    expect(written(planned([spec], spec, { profile: basic }).write)).toBe(expected);
  });
});

describe('the review: a box for one part of a former name, or one name alone', () => {
  it.each<string>(['Former Last Name', 'Maiden Name', 'Previous First Name', 'Name at birth'])(
    '%j is the person’s, never every other name joined', (label) => {
      const spec = one(label, 'text');
      expect(planned([spec], spec, { profile: basic })).toMatchObject({ write: undefined,
        row: { category: 'identity.formerName', needsUserAction: true } });
      expect(planOf([spec], { profile: basic }).ask?.answers ?? []).toEqual([]);
    });

  it.each<string>(['Former Name', 'Other names used', 'Previous names'])('%j gets every other name', (label) => {
    const spec = one(label, 'text');
    expect(written(planned([spec], spec, { profile: basic }).write)).toBe('Alex Smith, Alexandra Rivera');
  });
});

describe('the review: a phone box whose name or id says it is a second phone', () => {
  it.each<Partial<FieldSpec>>([{ idAttr: 'SecondaryPhone' }, { idAttr: 'alternatePhone' }])(
    'takes the profile’s second phone (%j), beside the main one too', (attributes) => {
      const main = one('Phone', 'text', { idAttr: 'phone' });
      const second = one('Phone Number', 'text', { ordinal: 1, ...attributes });
      const out = planOf(inOrder([main, second]), { profile: basic });
      expect([written(fieldOf(out, main).write), written(fieldOf(out, second).write)])
        .toEqual(['+1 512 555 0147', '+1 737 555 0110']);
      expect(fieldOf(out, second).write?.origin).toMatchObject({ provenance: 'profile', path: 'contact.altPhone' });
    });

  it('keeps a bare "phone2" as before (it may be the middle of a split number)', () => {
    const spec = one('Phone', 'text', { nameAttr: 'phone2' });
    expect(written(planned([spec], spec, { profile: basic }).write)).toBe('+1 512 555 0147');
  });

  it('never reads a word that only ends in "other" as one ("mother_phone")', () => {
    const spec = one('Phone', 'text', { nameAttr: 'mother_phone' });
    expect(written(planned([spec], spec, { profile: basic }).write)).not.toBe('+1 737 555 0110');
  });
});
