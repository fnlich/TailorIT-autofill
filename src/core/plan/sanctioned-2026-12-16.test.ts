/**
 * 2026-12-16 (the owner's export-control screenshot, Oracle's Yes/No question "… Are you a citizen or permanent
 * resident of any country or region subject to an embargo/sanctions order from the United States Office of Foreign
 * Assets Control (OFAC) (including Cuba, Iran, North Korea, Sudan, Syria or Crimea)?" left unanswered: "You should
 * answer without AI even if user profile include these country work authorization"): a citizen or resident of a
 * sanctioned place is the profile's answer alone (docs/SPEC-AMENDMENTS.md §61): Yes where a citizenship, a citizen's
 * or permanent resident's work-authorization entry, or the address is a place asked about; No where the person lists
 * citizenships and none is; theirs, never an AI's, where the profile does not settle it.
 */
import { describe, expect, it } from 'vitest';
import type { WorkStatus } from '../enums';
import { classifyByRules } from '../resolver/classifyRules';
import { resolve, type ResolveContext } from '../resolver/resolve';
import type { FieldSpec } from '../types/field';
import type { Explicit, Profile, WorkAuthorization } from '../types/profile';
import { DEFAULT_SETTINGS } from '../types/settings';
import { fieldOf, goldenProfile, NOW, planOf, settingsWith, specOf, vocab } from './plan.testkit';

const ORACLE = 'This position may require access to or disclosure of technologies or materials controlled by relevant '
  + 'United States laws and regulations including the Export Administration Regulations (EAR). Are you a citizen or '
  + 'permanent resident of any country or region subject to an embargo/sanctions order from the United States Office '
  + 'of Foreign Assets Control (OFAC) (including Cuba, Iran, North Korea, Sudan, Syria or Crimea)?';
/** Eightfold's twilio (owner Q7-3 had left it the person's). */
const TWILIO = 'Please indicate whether you are either a citizen or resident of any of the following countries: Cuba, '
  + 'Iran, North Korea, Syria or Crimea Region of Ukraine.';
const IN_GENERAL = 'Are you a citizen or permanent resident of any country subject to United States embargo or '
  + 'sanctions?';
const LISTED = 'Are you a citizen or permanent resident of any of the following countries: Cuba, Iran, North Korea, '
  + 'Syria?';
const WORDINGS = [ORACLE, TWILIO, IN_GENERAL, LISTED,
  'Export Control: Are you a citizen or permanent resident of any country subject to United States embargo or '
    + 'sanctions?',
  'Are you a citizen or national of Cuba, Iran, Syria, or another embargoed country?',
  'Are you a citizen, national or resident of Cuba, Iran, North Korea, Syria, or the Crimea, Donetsk or Luhansk regions '
    + 'of Ukraine?',
  'Is your country of citizenship subject to U.S. sanctions?'];

const YES_NO = ['Yes', 'No'];
const yes = { kind: 'value', value: true } as const;
const status = (value: WorkStatus): Explicit<WorkStatus> => ({ kind: 'value', value });
const listed = (...countries: string[]): Explicit<string[]> => ({ kind: 'value', value: countries });

/** The golden profile (an address in Austin, TX; authorized in the US with no status; no citizenships listed),
 *  changed. */
function person(change: { citizenships?: Explicit<string[]>; entries?: WorkAuthorization[]; home?: string } = {}):
  Profile {
  const golden = goldenProfile();
  return { ...golden,
    screening: change.citizenships === undefined ? golden.screening
      : { ...golden.screening, citizenships: change.citizenships },
    workAuthorization: change.entries ?? golden.workAuthorization,
    ...(change.home === undefined ? {} : { address: { ...golden.address, country: change.home } }) };
}
const entry = (country: string, extra: Partial<WorkAuthorization> = {}): WorkAuthorization => ({ country,
  authorized: yes, ...extra });

const radio = (label: string) => specOf(label, 'radio', { optionLabels: YES_NO, required: true });
const PROFILE_ONLY = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, ai: 'profile' } });
const ctx = (profile: Profile): ResolveContext => ({ profile, sensitiveState: 'loaded', savedAnswers: [],
  settings: DEFAULT_SETTINGS, vocab, now: NOW });

/** The plan writes `answer`, verified (or flagged for a look), from the profile, and asks TailorIT's AI nothing. */
function answered(spec: FieldSpec, profile: Profile, answer: 'Yes' | 'No', path: string, flagged = false): void {
  for (const settings of [DEFAULT_SETTINGS, PROFILE_ONLY]) {
    const out = planOf([spec], { profile, settings });
    expect(fieldOf(out, spec), spec.label).toMatchObject({ write: { value: { cleanLabel: answer },
      origin: { provenance: 'profile', path, transform: 'legal.sanctioned-country' } },
    row: flagged ? { status: 'flagged', reason: 'filled-low-confidence' } : { status: 'verified' } });
    expect(out.ask?.answers ?? [], spec.label).toEqual([]);
  }
}

/** The field is the person's: nothing written, and TailorIT's AI asked nothing, under either AI setting. */
function leftToThem(spec: FieldSpec, profile: Profile, reason?: string): void {
  for (const settings of [DEFAULT_SETTINGS, PROFILE_ONLY]) {
    const out = planOf([spec], { profile, settings });
    expect(fieldOf(out, spec).write, `${spec.label} (${settings.modes.ai})`).toBeUndefined();
    if (reason !== undefined) expect(fieldOf(out, spec).row?.reason, spec.label).toBe(reason);
    expect(out.ask?.answers ?? [], spec.label).toEqual([]);
  }
}

describe('the question, by its own rule', () => {
  it('reads every wording of a citizen or resident of a sanctioned place as its own category', () => {
    for (const label of WORDINGS) {
      for (const kind of ['radio', 'select', 'combobox'] as const) {
        expect(classifyByRules(specOf(label, kind, { optionLabels: YES_NO })), `${label} (${kind})`)
          .toMatchObject({ category: 'workAuth.sanctionedCountry', rule: 'label.sanctioned-country' });
      }
      // A box of text is the same question, handed over as a kind it does not take (typed "Yes" or "No").
      expect(resolve(specOf(label, 'text'), ctx(person())).category, label).toBe('workAuth.sanctionedCountry');
    }
  });

  it('never reads the US status export control asks about, a list it cannot see, or sanctions work', () => {
    for (const label of ['Are you a U.S. citizen, as required by U.S. export control and sanctions laws?',
      'Due to U.S. sanctions and export control laws, are you a U.S. citizen or permanent resident?',
      'Are you a U.S. person as defined under U.S. export control and sanctions laws (a U.S. citizen, U.S. lawful '
        + 'permanent resident, or protected individual)?',
      'Are you a citizen or permanent resident of a country other than the United States?',
      'Do you have experience with OFAC sanctions screening?',
      // Workday's unity (WD7-07, owner Q7-3): the places are its options, so the person's as before.
      'For the purpose of determining if an export control license may be required, are you currently a citizen or '
        + 'permanent resident of any of the following countries/regions? If you are not, please select "Not '
        + 'Applicable."']) {
      expect(classifyByRules(radio(label))?.category, label).not.toBe('workAuth.sanctionedCountry');
    }
  });
});

describe('a citizen or resident of a sanctioned place, from the profile alone', () => {
  it('answers No from listed citizenships none of which is asked about', () => {
    for (const label of WORDINGS) answered(radio(label), person({ citizenships: listed('US') }), 'No', 'screening.citizenships');
    answered(specOf(ORACLE, 'select', { optionLabels: YES_NO }), person({ citizenships: listed('US', 'IN') }), 'No',
      'screening.citizenships');
    // "including but not limited to" negates nothing.
    answered(radio('Are you a citizen or permanent resident of a country subject to U.S. sanctions, including but not '
      + 'limited to Cuba, Iran, North Korea and Syria?'), person({ citizenships: listed('US') }), 'No',
    'screening.citizenships');
  });

  it('answers Yes from a citizenship, a citizen’s or permanent resident’s entry, or the address', () => {
    for (const label of WORDINGS) answered(radio(label), person({ citizenships: listed('IR') }), 'Yes', 'screening.citizenships');
    answered(radio(ORACLE), person({ citizenships: listed('US', 'CU') }), 'Yes', 'screening.citizenships');
    answered(radio(ORACLE), person({ citizenships: listed('US'),
      entries: [entry('US', { status: status('citizen') }), entry('IR', { status: status('permanent-resident') })] }),
    'Yes', 'workAuthorization[1].status');
    answered(radio(ORACLE), person({ citizenships: listed('US'), home: 'IR' }), 'Yes', 'address.country');
    // Places the question names are asked about; for sanctions in general, the embargoed ones too.
    answered(radio(ORACLE), person({ citizenships: listed('SY') }), 'Yes', 'screening.citizenships');
    answered(radio(ORACLE), person({ citizenships: listed('SD') }), 'Yes', 'screening.citizenships');
    answered(radio('Are you a citizen or permanent resident of any country subject to U.S. sanctions (e.g., Cuba)?'),
      person({ citizenships: listed('KP') }), 'Yes', 'screening.citizenships');
  });

  it('answers a work permit or a visa in a sanctioned country as no citizenship or residence', () => {
    // The owner: "even if user profile include these country work authorization".
    answered(radio(ORACLE), person({ citizenships: listed('US'),
      entries: [entry('US', { status: status('citizen') }), entry('IR', { status: status('work-visa') })] }), 'No',
    'screening.citizenships');
    answered(radio(ORACLE), person({ citizenships: listed('US'),
      entries: [entry('US'), entry('CU', { authorized: { kind: 'value', value: false } })] }), 'No',
    'screening.citizenships');
    // An entry there with no status may make them a citizen or a permanent resident: theirs.
    leftToThem(radio(ORACLE), person({ citizenships: listed('US'), entries: [entry('US'), entry('IR')] }),
      'low-confidence');
  });

  it('leaves a place a question about sanctions in general may or may not mean to the person', () => {
    for (const country of ['RU', 'BY', 'VE', 'SY']) {
      leftToThem(radio(IN_GENERAL), person({ citizenships: listed(country) }), 'low-confidence');
      // A list that names none of them asks about none of them.
      answered(radio(LISTED), person({ citizenships: listed(country) }), country === 'SY' ? 'Yes' : 'No',
        'screening.citizenships');
    }
    leftToThem(radio(ORACLE), person({ citizenships: listed('RU') }), 'low-confidence');
    leftToThem(radio(ORACLE), person({ citizenships: listed('US'), home: 'VE' }), 'low-confidence');
  });

  it('leaves an address in Ukraine or Russia to the person where a sanctioned region is asked about', () => {
    for (const label of [ORACLE, TWILIO, IN_GENERAL]) {
      leftToThem(radio(label), person({ citizenships: listed('UA'), home: 'UA' }), 'low-confidence');
    }
    // A Ukrainian citizen living in the US is no resident of Crimea; a list that names no region asks of none.
    answered(radio(TWILIO), person({ citizenships: listed('UA') }), 'No', 'screening.citizenships');
    answered(radio(LISTED), person({ citizenships: listed('UA'), home: 'UA' }), 'No', 'screening.citizenships');
  });

  it('chooses the decline option for declined citizenships, or leaves it to them', () => {
    const declined = person({ citizenships: { kind: 'decline' } });
    const list = specOf(ORACLE, 'select', { optionLabels: [...YES_NO, 'I prefer not to answer'] });
    const out = planOf([list], { profile: declined });
    expect(fieldOf(out, list)).toMatchObject({ row: { status: 'verified' }, write: {
      value: { cleanLabel: 'I prefer not to answer' }, origin: { provenance: 'rule', ruleId: 'legal.decline' } } });
    expect(out.ask?.answers ?? []).toEqual([]);
    leftToThem(radio(ORACLE), declined, 'decline-option-missing');
  });

  it('answers a US citizen who lists no citizenship No, flagged for a look', () => {
    // A second citizenship may be missing from the profile: the person checks it.
    answered(radio(ORACLE), person({ entries: [entry('US', { status: status('citizen') })] }), 'No',
      'workAuthorization[0].status', true);
  });

  it('leaves it to the person, never TailorIT’s AI, where the profile does not settle it', () => {
    for (const label of WORDINGS) {
      // Authorized with no status, a permanent resident or a visa holder: no citizenship known.
      for (const status_ of [undefined, status('permanent-resident'), status('work-visa')]) {
        leftToThem(radio(label), person({ entries: [entry('US', status_ === undefined ? {} : { status: status_ })] }),
          'legal-not-in-profile');
      }
    }
  });

  it('leaves to the person what the profile never states: the negative, the past, someone else, travel', () => {
    const citizen = person({ citizenships: listed('US') });
    for (const label of ['Are you a citizen of a country not subject to U.S. sanctions?',
      'Have you ever been a citizen or resident of Cuba, Iran, North Korea or Syria?',
      'Are you or any of your family members citizens of a sanctioned country?',
      'Are you a citizen or resident of, or have you traveled to, Cuba, Iran, North Korea or Syria?',
      'Were you born in, or are you a citizen of, Cuba, Iran, North Korea or Syria?',
      'Are you a citizen or national of a country in Country Group D:1, E:1 or E:2 or subject to U.S. sanctions?']) {
      expect(classifyByRules(radio(label))?.category, label).toBe('workAuth.sanctionedCountry');
      leftToThem(radio(label), citizen, 'low-confidence');
    }
    const statement = specOf('I am not a citizen or resident of Cuba, Iran, North Korea or Syria.', 'checkbox');
    expect(classifyByRules(statement)?.category).toBe('workAuth.sanctionedCountry');
    leftToThem(statement, citizen, 'low-confidence');
  });

  it('never lets TailorIT’s AI answer what a Yes asks for next', () => {
    const question = radio(ORACLE);
    const which = specOf('If yes, please specify the country.', 'text', { required: true });
    const out = planOf([question, which], { profile: person({ citizenships: listed('IR') }) });
    expect(fieldOf(out, question).write?.value).toMatchObject({ cleanLabel: 'Yes' });
    expect(fieldOf(out, which).write).toBeUndefined();
    expect(out.ask?.answers ?? []).toEqual([]);
  });

  it('reads the sensitive part only once it is loaded, and leaves it where that part is not shared', () => {
    const citizen = person({ citizenships: listed('US') });
    expect(resolve(radio(ORACLE), { ...ctx(citizen), sensitiveState: 'not-shared' }))
      .toMatchObject({ reason: 'sensitive-not-shared', intended: null });
  });

  it('types "Yes" or "No" in a box of text asked as a yes or no', () => {
    const box = specOf(IN_GENERAL, 'text');
    const out = planOf([box], { profile: person({ citizenships: listed('US') }) });
    expect(fieldOf(out, box).write?.value).toEqual({ kind: 'text', text: 'No' });
    expect(out.ask?.answers ?? []).toEqual([]);
  });
});
