/**
 * 2026-12-17 (§74; the owner, asked what a box of TailorIT's "I agree to" and "I understand and agree to" rows left
 * unselected means: "Leave it unanswered"): a question (a Yes/No or any list) about text messages, WhatsApp messages,
 * other jobs, or a check or agreement, one of which the person has not chosen, is theirs, whatever "Tick every agreement
 * box" and even where the form requires it. A box keeps the reading it had before those rows. TailorIT's Profile
 * (QuestionSections.tsx): "A box chosen is Yes; one not chosen is not set: a question about it is left for the person,
 * a text message box follows the extension's Tick every agreement box setting, and a WhatsApp or other-jobs box is read
 * as before"; its hint: "Chosen: agreed to on forms; not chosen: a question is left for you, a box follows the
 * extension's settings (background checks pre-approved)." TailorIT's AI is never asked.
 */
import { describe, expect, it } from 'vitest';
import { agreementKindsOf, classifyByRules } from '../resolver/classifyRules';
import { consentValue } from '../resolver/policy';
import type { FieldSpec } from '../types/field';
import type { AgreementKind, Profile } from '../types/profile';
import { DEFAULT_SETTINGS, type Settings } from '../types/settings';
import { fieldOf, goldenProfile, planOf, settingsWith, specOf } from './plan.testkit';

const YES_NO = ['Yes', 'No'];
const ALL = DEFAULT_SETTINGS;
const REQUIRED_ONLY = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, consents: 'required' } });
const SETTINGS: readonly [string, Settings][] = [['Tick every agreement box', ALL], ['Required only', REQUIRED_ONLY]];

type Outreach = 'textMessages' | 'whatsappMessages' | 'otherJobs';
/** The golden profile with these outreach choices and checks and agreements (none: no choice made). */
function choosing(outreach: Partial<Record<Outreach, boolean>> = {},
  agreements: Partial<Record<AgreementKind, boolean>> = {}): Profile {
  const golden = goldenProfile();
  return { ...golden, preferences: { ...golden.preferences, textMessages: undefined, whatsappMessages: undefined,
    otherJobs: undefined, ...outreach, agreements } };
}
const question = (label: string, required = true) => specOf(label, 'radio', { optionLabels: YES_NO, required });
const box = (label: string, required = false) => specOf(label, 'checkbox', { required });

/** Plans `spec` under `settings`: its row and write; TailorIT's AI asked nothing for it. */
function planned(spec: FieldSpec, profile: Profile, settings: Settings) {
  const out = planOf([spec], { profile, settings });
  expect([out.ask?.answers ?? [], out.ask?.tiebreaks ?? [], out.ask?.classify ?? []], spec.label).toEqual([[], [], []]);
  return fieldOf(out, spec);
}
/** The field is the person's under both settings: nothing written, flagged for them. */
function theirs(spec: FieldSpec, profile: Profile): void {
  for (const [name, settings] of SETTINGS) {
    expect(planned(spec, profile, settings), `${spec.label} (${name})`).toMatchObject({ write: undefined,
      row: { status: 'flagged', reason: 'consent-requires-user', needsUserAction: true } });
  }
}
/** The Yes or No chosen under both settings, by the person's choice at `path`. */
function answered(spec: FieldSpec, profile: Profile, answer: 'Yes' | 'No', path: string): void {
  for (const [name, settings] of SETTINGS) {
    expect(planned(spec, profile, settings).write, `${spec.label} (${name})`).toMatchObject({
      value: { cleanLabel: answer }, origin: { provenance: 'rule', ruleId: 'consent.profile-choice', path } });
  }
}
/** Whether the box is ticked under each setting: [Tick every agreement box, Required only]. */
const tickedUnder = (spec: FieldSpec, profile: Profile): boolean[] => SETTINGS.map(([, settings]) =>
  planned(spec, profile, settings).write?.value.kind === 'check');

describe('a question about text messages, WhatsApp messages or other jobs (§74)', () => {
  const QUESTIONS: readonly [Outreach, string, string][] = [
    ['textMessages', 'May we send you text messages about your application?', 'consent.sms'],
    ['whatsappMessages', 'May we contact you on WhatsApp about your application?', 'consent.whatsapp'],
    ['otherJobs', 'May we contact you about future job opportunities?', 'consent.otherJobs'],
    ['otherJobs', 'Would you like to be considered for other positions now or in the future?', 'consent.otherJobs'],
  ];
  it.each(QUESTIONS)('%s: "%s" is the person\'s until they choose, required or not', (choice, label, category) => {
    for (const required of [true, false]) {
      const spec = question(label, required);
      expect(classifyByRules(spec)?.category, label).toBe(category);
      theirs(spec, choosing());
      // Another outreach kind chosen says nothing of this one.
      const others = Object.fromEntries((['textMessages', 'whatsappMessages', 'otherJobs'] as const)
        .filter((kind) => kind !== choice).map((kind) => [kind, true]));
      theirs(spec, choosing(others));
      answered(spec, choosing({ [choice]: true }), 'Yes', `preferences.${choice}`);
      answered(spec, choosing({ [choice]: false }), 'No', `preferences.${choice}`);
    }
  });
});

describe('a box about text messages, WhatsApp messages or other jobs keeps its reading (§74)', () => {
  it('ticks a text message box while Tick every agreement box is on, and by the person\'s yes alone otherwise', () => {
    const texts = box('I agree to receive text messages about my application');
    expect(tickedUnder(texts, choosing())).toEqual([true, false]);
    expect(tickedUnder(texts, choosing({ textMessages: true }))).toEqual([true, true]);
    expect(tickedUnder(texts, choosing({ textMessages: false }))).toEqual([false, false]);
  });

  it('leaves a WhatsApp box unticked, as before the choice existed, and ticks it by the person\'s yes', () => {
    const whatsapp = box('I agree to receive WhatsApp messages about my application');
    expect(tickedUnder(whatsapp, choosing())).toEqual([false, false]);
    expect(tickedUnder(whatsapp, choosing({ whatsappMessages: true }))).toEqual([true, true]);
  });

  it('leaves "Consider me" unticked, and a box read before as another consent follows the setting', () => {
    expect(tickedUnder(box('I would like to be considered for other positions'), choosing())).toEqual([false, false]);
    const contact = box('Contact me about future job opportunities');
    expect(tickedUnder(contact, choosing())).toEqual([true, false]);
    expect(tickedUnder(contact, choosing({ otherJobs: true }))).toEqual([true, true]);
    expect(tickedUnder(contact, choosing({ otherJobs: false }))).toEqual([false, false]);
  });
});

describe('a question about checks and agreements (§74)', () => {
  const BACKGROUND = 'Will you consent to a criminal history record check?';
  const BOTH = 'Do you consent to a background check and a drug test?';

  it('is the person\'s until they choose, even where the form requires it', () => {
    for (const required of [true, false]) {
      const spec = question(BACKGROUND, required);
      expect(agreementKindsOf(spec)).toEqual(['backgroundCheck']);
      theirs(spec, choosing());
      // Another check chosen says nothing of this one.
      theirs(spec, choosing({}, { drugTest: true, other: true }));
      answered(spec, choosing({}, { backgroundCheck: true }), 'Yes', 'preferences.agreements.backgroundCheck');
      answered(spec, choosing({}, { backgroundCheck: false }), 'No', 'preferences.agreements.backgroundCheck');
    }
  });

  it('answers a question naming several from all of them: none, some, all chosen, or one refused', () => {
    const spec = question(BOTH);
    expect(agreementKindsOf(spec)).toEqual(['backgroundCheck', 'drugTest']);
    theirs(spec, choosing());
    theirs(spec, choosing({}, { backgroundCheck: true }));
    answered(spec, choosing({}, { backgroundCheck: true, drugTest: true }), 'Yes',
      'preferences.agreements.backgroundCheck');
    answered(spec, choosing({}, { backgroundCheck: true, drugTest: false }), 'No', 'preferences.agreements.drugTest');
  });

  it('reads a background check asked beside another consent as that check', () => {
    const spec = question('Do you acknowledge the privacy notice and consent to a background check?');
    expect(classifyByRules(spec)).toMatchObject({ category: 'consent.privacy',
      consentKinds: ['consent.privacy', 'consent.backgroundCheck'] });
    theirs(spec, choosing());
    answered(spec, choosing({}, { backgroundCheck: false }), 'No', 'preferences.agreements.backgroundCheck');
    expect(planned(spec, choosing({}, { backgroundCheck: true }), ALL).write)
      .toMatchObject({ value: { cleanLabel: 'Yes' } });
  });

  it('keeps a box\'s reading: a background check pre-approved, ticked by all chosen, unticked by a refusal', () => {
    const background = box('I consent to a background check');
    expect(tickedUnder(background, choosing())).toEqual([true, true]);
    expect(tickedUnder(background, choosing({}, { backgroundCheck: false }))).toEqual([false, false]);
    const both = box('I consent to a background check and a drug test');
    expect(tickedUnder(both, choosing())).toEqual([false, false]);
    expect(tickedUnder(both, choosing({}, { backgroundCheck: true }))).toEqual([false, false]);
    expect(tickedUnder(both, choosing({}, { backgroundCheck: true, drugTest: true }))).toEqual([true, true]);
    expect(tickedUnder(both, choosing({}, { backgroundCheck: true, drugTest: false }))).toEqual([false, false]);
  });
});

describe('a refusal the Guard would block (§74, the review\'s V9)', () => {
  it('leaves a consent of no known kind that names a kind refused to the person, never its No', () => {
    const refused = choosing({ textMessages: false });
    const kinds = ['consent.other', 'consent.sms'] as const;
    for (const list of [true, false]) {
      for (const required of [true, false]) {
        expect(consentValue('consent.other', kinds, refused, ALL, { required, aiFree: false, list }))
          .toEqual({ ok: false, none: { reason: 'consent-requires-user', flagged: true, needsUser: true } });
      }
    }
    // A consent of a known kind still takes its No by the person's choice.
    expect(consentValue('consent.terms', ['consent.terms', 'consent.sms'], refused, ALL,
      { required: false, aiFree: false, list: true })).toMatchObject({ ok: true,
      candidate: { origin: { ruleId: 'consent.profile-choice', path: 'preferences.textMessages' } } });
  });
});
