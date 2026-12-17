// 2026-12-14, the owner's reports from real forms, each answered from the profile, never written by an AI:
// - JazzHR (applytojob): "For important payroll matters, do you reside in the greater Boston area or in Massachusetts?",
//   "Are you ready to work in the US time zone (CST)?" and "Are you fluent in English (spoken and written)?" were left
//   on JazzHR's "-- No answer --" and listed as filled. "-- No answer --" is a placeholder now: never offered to the AI,
//   never written, and a list that shows it is empty. Each question is answered from the address or the languages.
// - "Current Legal Address" (a required box): the whole address.
// - Workday's "What is your veteran status?": "I IDENTIFY AS A VETERAN, JUST NOT A PROTECTED VETERAN" is the answer of a
//   veteran who is not a protected one.
// - "Our company can currently only hire candidates who physically reside in the US. Do you currently live in the
//   United States?": the address's country.
// - "If you are currently on a VISA sponsorship, what type of VISA? (H-1B, J1, F1, OPT, etc.)": a visa's type, "N/A"
//   for a person the profile says holds none; a visa held stays TailorIT's AI's (the owner's choice for visa types).
// - "If so, where would you be open to relocating?✱" after the profile's No: "N/A".
// - "Are you a U.S. Citizen or U.S. Person? ... (ITAR) ...", its yes options each a status: the person's own.
import { describe, expect, it } from 'vitest';
import { prepareOptions } from '../matcher/prepare';
import { classifyField } from '../resolver/resolve';
import { sha256Hex } from '../text/sha256';
import type { FieldSpec } from '../types/field';
import type { Profile } from '../types/profile';
import { fieldOf, goldenProfile, planOf, specOf, vocab } from './plan.testkit';

/** The golden profile lives in Austin, Texas, speaks English natively and Spanish at professional working level, and
 *  is no veteran. */
const golden = goldenProfile();
const JAZZHR_YES_NO = ['-- No answer --', 'Yes', 'No'];
const BOSTON = 'For important payroll matters, do you reside in the greater Boston area or in Massachusetts?';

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
const jazzhr = (label: string, options: readonly string[] = JAZZHR_YES_NO) => specOf(label, 'select',
  { platform: 'jazzhr', required: true, optionLabels: options });
/** The golden profile living at `region` (a state code) of `country`, in `city`. */
const livingIn = (region: string, city = 'Springfield', country = 'US'): Profile => ({ ...golden,
  address: { ...golden.address!, region: { code: region }, city, country } }) as Profile;

describe("JazzHR's \"-- No answer --\" is a placeholder", () => {
  it('reads it, and its other spellings, as a placeholder, never "No", "None" or "No preference"', () => {
    const list = prepareOptions(['-- No answer --', 'No Answer', 'No answer selected', 'No', 'None', 'No preference']
      .map((label, index) => ({ index, label, disabled: false, selected: false })), 'generic', vocab).list;
    expect(list.map((option) => option.placeholder)).toEqual([true, true, true, false, false, false]);
  });

  it('never offers it to the AI as an answer', () => {
    const spec = jazzhr('Do you enjoy pair programming?');
    const asked = planOf([spec], { ai: { verdicts: new Map(), classifications: new Map([[spec.key as string,
      { key: spec.key, category: null, why: 'unknown-field' } as never]]) } });
    expect(asked.ask?.answers?.[0]?.options?.map((option) => option.label)).toEqual(['Yes', 'No']);
  });

  it('refuses an AI answer that names it, rather than mark the field filled', () => {
    const spec = jazzhr('Do you enjoy pair programming?');
    const classifications = new Map([[spec.key as string, { key: spec.key, category: null, why: 'unknown-field' }]]);
    const answerOf = (index: number) => new Map([[spec.key as string, { key: spec.key, kind: 'choice',
      optionSetHash: spec.optionSetHash, index, labelHash: sha256Hex(JAZZHR_YES_NO[index]!), basis: 'profile',
      taskId: 't1' }]]);
    const pick = (index: number) => fieldOf(planOf([spec], { ai: { verdicts: new Map(), classifications,
      answers: answerOf(index) } as never }), spec);
    expect(pick(0).write).toBeUndefined();
    expect(pick(0).row).toMatchObject({ status: 'flagged', reason: 'llm-pick-rejected' });
    // Undo proof: a real option is written.
    expect(pick(2).write?.value).toMatchObject({ kind: 'option', cleanLabel: 'No' });
  });
});

describe('living in a state or a country the question names, from the address', () => {
  it.each([
    [BOSTON, 'No'],
    ['Do you reside in Massachusetts?', 'No'],
    ['Are you currently located in Texas?', 'Yes'],
    ['Do you live in California or Texas?', 'Yes'],
    ['Do you live in the Austin metro area, Texas?', 'Yes'],
    ['Our company can currently only hire candidates who physically reside in the US. Do you currently live in the '
      + 'United States?', 'Yes'],
    ['Do you currently live in Canada?', 'No'],
    ['Do you live in the Toronto area of Canada?', 'No'],
  ])('answers %j %s, flagged as the inference it is', (label, answer) => {
    expect(planned(jazzhr(label))).toMatchObject({ written: answer, status: 'flagged',
      reason: 'filled-low-confidence', origin: { provenance: expect.stringMatching(/^(?:profile|rule)$/) } });
  });

  it('answers the Boston question yes for a person in Massachusetts', () => {
    expect(planned(jazzhr(BOSTON), livingIn('MA', 'Worcester')).written).toBe('Yes');
  });

  it.each([
    // A place within the state the address does not show the person is in: the AI's (or the person's).
    'Do you live in the Dallas area, Texas?',
    // A distance crosses state lines: never no from another state.
    'Do you live within 50 miles of Boston, MA?',
  ])('leaves %j to the AI', (label) => {
    expect(planned(jazzhr(label)).written).toBeNull();
  });

  it.each([
    ['What country do you live in?', 'select'],
    ['Do you currently reside in Los Angeles County?', 'combobox'],
    ['Do you live in the Denver metro area?', 'select'],
    ['Are you willing to relocate to Massachusetts?', 'select'],
  ] as const)('never reads %j as such a question', (label, kind) => {
    expect(readAs(specOf(label, kind, { optionLabels: ['Yes', 'No'] }))[1]).not.toBe('label.in-named-region');
  });
});

describe('a time zone to work in, from the address', () => {
  it.each([
    'Are you ready to work in the US time zone (CST)?',
    'Are you able to work in the CST time zone?',
    'Can you work in the Central time zone?',
    'Are you willing to work Central Time Zone hours?',
  ])('answers %j yes for a person in Texas (flagged: Texas keeps two zones)', (label) => {
    expect(readAs(jazzhr(label))).toEqual(['location.inTimeZone', 'label.work-in-time-zone']);
    expect(planned(jazzhr(label))).toMatchObject({ written: 'Yes', reason: 'filled-low-confidence',
      origin: { provenance: 'rule', ruleId: 'location.time-zone' } });
  });

  it('answers it yes, unflagged, for a state in that zone alone', () => {
    expect(planned(jazzhr('Are you ready to work in the US time zone (EST)?'), livingIn('NY')))
      .toMatchObject({ written: 'Yes', status: 'verified' });
  });

  it('says nothing of another zone: where one lives says nothing of the hours one can keep', () => {
    expect(planned(jazzhr('Are you ready to work in the US time zone (PST)?')).written).toBeNull();
  });

  it('never reads working across or outside zones as one', () => {
    expect(readAs(jazzhr('Are you comfortable working across multiple time zones?'))[1])
      .not.toBe('label.work-in-time-zone');
  });
});

describe('fluent in a language the question names, from the profile', () => {
  it.each([
    ['Are you fluent in English (spoken and written)?', 'Yes', 'verified'],
    ['Do you speak English fluently?', 'Yes', 'verified'],
    // Professional working proficiency is fluent, flagged.
    ['Are you fluent in Spanish?', 'Yes', 'flagged'],
  ])('answers %j %s', (label, answer, status) => {
    expect(readAs(jazzhr(label))).toEqual(['languages.proficiency', 'label.fluent-in']);
    expect(planned(jazzhr(label))).toMatchObject({ written: answer, status,
      origin: { provenance: 'profile', path: expect.stringMatching(/^languages\[\d\]\.proficiency$/) } });
  });

  it('answers no, flagged, below professional working proficiency', () => {
    const profile = { ...golden, languages: [{ ...golden.languages[0]!, name: 'French', code: 'fr',
      proficiency: 'elementary' }] } as Profile;
    expect(planned(jazzhr('Are you fluent in French?'), profile)).toMatchObject({ written: 'No', status: 'flagged' });
  });

  it("never answers about a language the profile does not list, not even the person's only one", () => {
    const profile = { ...golden, languages: [golden.languages[0]!] } as Profile;
    expect(planned(jazzhr('Are you fluent in German?'), profile).written).toBeNull();
  });

  it('still answers a list of levels with the level', () => {
    const spec = specOf('English proficiency', 'select', { optionLabels: ['Basic', 'Conversational', 'Fluent',
      'Native'] });
    expect(planned(spec).written).toBe('Native');
  });
});

describe('a legal address is the whole address', () => {
  it.each(['Current Legal Address', 'Legal Address', 'Permanent Legal Address'])('%j', (label) => {
    for (const kind of ['textarea', 'text'] as const) {
      expect(readAs(specOf(label, kind))).toEqual(['address.full', 'label.full-address']);
      expect(planned(specOf(label, kind, { required: true }))).toMatchObject({
        written: '4417 Quillfeather Lane, Austin, TX 78701, United States', status: 'verified' });
    }
  });
});

describe("Workday's veteran status in capitals", () => {
  const OPTIONS = ['Select One', 'I IDENTIFY AS ONE OR MORE OF THE CLASSIFICATIONS OF PROTECTED VETERANS LISTED ABOVE',
    'I IDENTIFY AS A VETERAN, JUST NOT A PROTECTED VETERAN', 'I AM NOT A VETERAN', 'I DO NOT WISH TO SELF-IDENTIFY'];
  const veteran = (value: { veteran: boolean; protected: boolean } | null): Profile => ({ ...golden,
    eeo: { ...golden.eeo, veteran: value === null ? { kind: 'decline' } : { kind: 'value', value } } }) as Profile;
  it.each([
    [{ veteran: false, protected: false }, 'I AM NOT A VETERAN'],
    [{ veteran: true, protected: false }, 'I IDENTIFY AS A VETERAN, JUST NOT A PROTECTED VETERAN'],
    [{ veteran: true, protected: true }, 'I IDENTIFY AS ONE OR MORE OF THE CLASSIFICATIONS OF PROTECTED VETERANS LISTED ABOVE'],
    [null, 'I DO NOT WISH TO SELF-IDENTIFY'],
  ])('%j chooses %j', (value, answer) => {
    for (const kind of ['select', 'combobox'] as const) {
      const spec = specOf('What is your veteran status?', kind, { platform: 'workday', required: true,
        optionLabels: OPTIONS });
      expect(planned(spec, veteran(value))).toMatchObject({ written: answer, status: 'verified' });
    }
  });
});

/** The golden profile with one US work-authorization entry `entry`, and `citizenships`. */
const authorizedAs = (entry: Record<string, unknown>, citizenships?: string[]): Profile => ({ ...golden,
  workAuthorization: [{ country: 'US', authorized: { kind: 'value', value: true }, ...entry }],
  screening: { ...golden.screening, ...(citizenships === undefined ? { citizenships: undefined }
    : { citizenships: { kind: 'value', value: citizenships } }) } }) as Profile;
const said = <T,>(value: T) => ({ kind: 'value', value }) as const;

describe('"If you are currently on a VISA sponsorship, what type of VISA?"', () => {
  const VISA = 'If you are currently on a VISA sponsorship, what type of VISA? (H-1B, J1, F1, OPT, etc.)';
  const box = specOf(VISA, 'text', { platform: 'jazzhr', required: true });
  it('reads a visa asked as which one as its type, even beside a sponsorship', () => {
    expect(readAs(box)).toEqual(['workAuth.visaType', 'label.visa-type']);
    for (const label of ['What type of visa do you hold?', 'Which visa will you need if you require sponsorship?']) {
      expect(readAs(specOf(label, 'text'))[0], label).toBe('workAuth.visaType');
    }
    // A sponsorship asked as yes or no stays sponsorship.
    expect(readAs(specOf('Do you require sponsorship for any type of visa?', 'text'))[0]).toBe('workAuth.sponsorship');
  });
  it('is "N/A" for a person the profile says holds none, flagged where only the sponsorship answers say so', () => {
    expect(planned(box)).toMatchObject({ written: 'N/A', status: 'flagged',
      origin: { provenance: 'profile', transform: 'legal.visa-not-applicable' } });
    expect(planned(box, authorizedAs({ status: said('citizen') }))).toMatchObject({ written: 'N/A' });
    expect(planned(box, authorizedAs({}, ['US']))).toMatchObject({ written: 'N/A' });
    const list = specOf(VISA, 'select', { platform: 'jazzhr', required: true,
      optionLabels: ['-- No answer --', 'H-1B', 'J1', 'F1', 'OPT', 'N/A'] });
    expect(planned(list)).toMatchObject({ written: 'N/A' });
    // A list with no such option offers no visa of the person's.
    expect(planned(specOf(VISA, 'select', { required: true, optionLabels: ['H-1B', 'F1'] }))).toMatchObject({
      written: null, reason: 'no-match' });
  });
  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §63): every one to the person now, never TailorIT's AI.
  it('leaves a visa held, one needed later, and a declined status to the person', () => {
    const needsLater = authorizedAs({ sponsorshipNow: said(false), sponsorshipFuture: said(true) });
    const onVisa = authorizedAs({ status: said('work-visa'), sponsorshipNow: said(false), sponsorshipFuture: said(false) });
    for (const profile of [needsLater, onVisa]) {
      const out = planOf([box], { profile });
      expect(fieldOf(out, box).write).toBeUndefined();
      expect(out.awaiting).toEqual([]);
      expect(out.ask?.answers ?? []).toEqual([]);
    }
    const declined = planOf([box], { profile: authorizedAs({ status: { kind: 'decline' } }) });
    expect(fieldOf(declined, box)).toMatchObject({ write: undefined, row: { reason: 'decline-option-missing' } });
    expect(declined.awaiting).toEqual([]);
  });
  it('never answers an unconditional visa type from the profile', () => {
    const plain = specOf('What type of visa do you hold?', 'text', { required: true });
    expect(planned(plain, authorizedAs({ status: said('citizen') })).written).toBeNull();
  });
});

describe('"If so, where would you be open to relocating?✱" after the profile\'s No', () => {
  const above = specOf('Are you willing to relocate if needed?', 'radio', { platform: 'lever', required: true,
    optionLabels: ['Yes', 'No'] });
  const relocating = (relocation: boolean, places: string[] = []): Profile => ({ ...golden,
    preferences: { ...golden.preferences, relocation: said(relocation), relocationPlaces: places } }) as Profile;
  const pair = (profile: Profile, required = true) => {
    const below = specOf('If so, where would you be open to relocating?', 'text', { platform: 'lever', required });
    const out = planOf([above, below], { profile });
    return { above: fieldOf(out, above), below: fieldOf(out, below) };
  };
  it('writes No above and "N/A" below, in one pass', () => {
    const { above: no, below } = pair(relocating(false));
    expect(no.write?.value).toMatchObject({ kind: 'option', cleanLabel: 'No' });
    expect(below.write).toMatchObject({ value: { kind: 'text', text: 'N/A' },
      origin: { provenance: 'rule', ruleId: 'conditional.not-applicable-text' } });
  });
  it('leaves an optional one empty, and writes the places after a Yes', () => {
    expect(pair(relocating(false), false).below.write).toBeUndefined();
    expect(pair(relocating(true, ['Austin, TX'])).below.write?.value).toEqual({ kind: 'text', text: 'Austin, TX' });
  });
});

describe('"Are you a U.S. Citizen or U.S. Person?" (ITAR), its yes options each a status', () => {
  const ITAR = 'Are you a U.S. Citizen or U.S. Person? To conform to U.S. Government space technology export '
    + 'regulations, including the International Traffic in Arms Regulations (ITAR) you must be a U.S. citizen, lawful '
    + 'permanent resident of the U.S., protected individual as defined by 8 U.S.C. 1324b(a)(3), or eligible to obtain '
    + 'the required authorizations from the U.S. Department of State.';
  const OPTIONS = ['Select...', 'Yes - I am a born US Citizen', 'Yes - I am a US citizen but I have held other citizenships',
    'Yes - I am a US Person (green card holder)', 'No - I am not a US Citizen or Person'];
  const spec = specOf(ITAR, 'select', { platform: 'greenhouse', required: true, optionLabels: OPTIONS });
  it("chooses the person's own status", () => {
    expect(planned(spec, authorizedAs({ status: said('permanent-resident') }, ['IN']))).toMatchObject({
      written: OPTIONS[3], status: 'verified' });
    expect(planned(spec, authorizedAs({ status: said('citizen') }, ['US', 'IN']))).toMatchObject({
      written: OPTIONS[2], status: 'verified' });
    // Born or naturalized, the profile does not say: the born citizen's, flagged.
    expect(planned(spec, authorizedAs({}, ['US']))).toMatchObject({ written: OPTIONS[1], status: 'flagged' });
    expect(planned(spec, authorizedAs({ status: said('work-visa'), sponsorshipNow: said(true) }, ['IN'])))
      .toMatchObject({ written: OPTIONS[4] });
  });
  it('reads a U.S. person as a citizen or a permanent resident, asked as yes or no', () => {
    const yesNo = specOf('Are you a U.S. Citizen or U.S. Person?', 'radio', { required: true,
      optionLabels: ['Yes', 'No'] });
    expect(planned(yesNo, authorizedAs({ status: said('permanent-resident') }, ['IN'])).written).toBe('Yes');
    expect(planned(yesNo, authorizedAs({ status: said('work-visa') }, ['IN'])).written).toBe('No');
  });
});
