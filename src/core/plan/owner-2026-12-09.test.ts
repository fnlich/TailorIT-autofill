/*
 * The owner's decisions of 2026-12-09 in the plan: D12 (Infor's three Pinpoint questions), D1 and D6 (the expected pay,
 * its currency and its basis), D13 (current pay), and D5 (an agreement to sign electronically, and the name box it
 * reveals). Labels are the pages' own words; the profile is the golden synthetic one (fixtures/profiles/alex-rivera.*)
 * or a variant built here. No value of the owner's appears here.
 */
import { describe, expect, it } from 'vitest';
import { namesAnotherPerson } from '../resolver/classifyRules';
import { yearsOfExperience } from '../resolver/values';
import { DEFAULT_SETTINGS } from '../types/settings';
import type { FieldSpec } from '../types/field';
import type { Profile } from '../types/profile';
import { namesUnanswerableTopic, type AnswerVerdict } from './answers';
import { fieldOf, goldenProfile, inOrder, NOW, planOf, settingsWith, specOf } from './plan.testkit';
import type { PlanAi, PlanInput } from './types';

const golden = goldenProfile();
const YES_NO = ['Yes', 'No'];

const planned = (specs: FieldSpec[], spec: FieldSpec, extra: Partial<PlanInput> = {}) => fieldOf(planOf(specs, extra),
  spec);
const written = (write: ReturnType<typeof fieldOf>['write']) => {
  const value = write?.value;
  if (value === undefined) return undefined;
  if (value.kind === 'option') return value.cleanLabel;
  if (value.kind === 'text') return value.text;
  return value.kind;
};
/** The keys a plan asks TailorIT's AI to answer, with their scope. */
const asks = (specs: FieldSpec[], extra: Partial<PlanInput> = {}) => (planOf(specs, extra).ask?.answers ?? [])
  .map((item) => [item.key, item.scope] as const);
const screening = (answers: Partial<Profile['screening']>): Profile => ({ ...golden,
  screening: { ...golden.screening, ...answers } });
const workedAt = (company: string): Profile => ({ ...golden, experience: [...golden.experience,
  { company, title: 'Analyst', current: false, startDate: { y: 2016, m: 1 }, endDate: { y: 2018, m: 12 } }] });
const paid = (min: number, max?: number, period: 'year' | 'month' | 'hour' = 'year', currency = 'USD'): Profile => ({
  ...golden, preferences: { ...golden.preferences, expectedSalary: { kind: 'value',
    value: { min, ...(max !== undefined ? { max } : {}), currency, period } } } });

// ── D12 ─────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('D12: Infor’s three Pinpoint questions (infor.pinpointhq.com)', () => {
  const options = { platform: 'pinpoint' as const, required: true, optionLabels: YES_NO };
  const relatives = specOf('Do you have relatives who are currently employed by Infor or a Koch affiliated company (ex. '
    + 'Georgia-Pacific, INVISTA, Flint Hills Resources, Molex, Guardian Industries, SRG Global, etc.) or who have '
    + 'pending offers?', 'radio', { ...options, idAttr: 'q1' });
  const nonCompete = specOf('Have you at any time signed a non-compete, non-solicitation, confidential information or '
    + 'similar agreement with any previous employer?', 'radio', { ...options, idAttr: 'q2' });
  const worked = specOf('Have you previously worked for Infor or an Infor affiliated company (ex. Koch, Georgia-Pacific, '
    + 'INVISTA, Flint Hills Resources, Molex, Guardian Industries, SRG Global, etc.)?', 'radio', { ...options,
    idAttr: 'q3' });
  const specs = inOrder([relatives, nonCompete, worked]);

  // 2026-12-16 (docs/SPEC-AMENDMENTS.md §63): the facts the profile holds no answer to are the person's (the `all`
  // scope's AI's before).
  it('the golden profile (no screening answers): the facts are the person’s, the work history answers the third', () => {
    for (const posting of [undefined, { company: 'Infor' }]) {
      const output = planOf(specs, posting === undefined ? {} : { posting });
      expect(fieldOf(output, relatives).row).toMatchObject({ category: 'screening.relatives',
        reason: 'legal-not-in-profile' });
      expect(fieldOf(output, nonCompete).row).toMatchObject({ category: 'screening.restrictiveAgreement',
        reason: 'legal-not-in-profile' });
      expect(fieldOf(output, worked)).toMatchObject({ write: { value: { cleanLabel: 'No' },
        origin: { provenance: 'rule', ruleId: 'screening.previously-employed' } },
      row: { category: 'screening.previouslyEmployed', reason: 'filled-low-confidence', needsUserAction: false } });
      expect(output.ask?.answers ?? []).toEqual([]);
    }
    // AI answers of the profile only: nothing is asked.
    const profileOnly = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, ai: 'profile' } });
    expect(asks(specs, { settings: profileOnly })).toEqual([]);
  });

  it('a company named Guardian Industries is never a legal guardian', () => {
    expect(namesUnanswerableTopic(relatives.label)).toBe(false);
    expect(namesUnanswerableTopic(worked.label)).toBe(false);
    for (const text of ['Parent or Guardian Name', 'Legal guardian consent', 'Guardian', 'Parent/Guardian',
      'Guardian’s email', 'guardian industries', 'Guardian Email']) {
      expect(namesUnanswerableTopic(text), text).toBe(true);
    }
    // Nor in the question's own words, by the rules' reading of another person.
    const guardian = specOf('Have you previously worked for Guardian Industries?', 'radio', options);
    expect(namesAnotherPerson(guardian)).toBe(false);
    expect(planned([guardian], guardian)).toMatchObject({ write: { value: { cleanLabel: 'No' } },
      row: { category: 'screening.previouslyEmployed' } });
    for (const label of ['Guardian Name', 'Parent/Guardian', 'Legal guardian', 'Guardian']) {
      expect(namesAnotherPerson(specOf(label, 'text')), label).toBe(true);
    }
  });

  it('counts the listed affiliates in the work history, with or without the lookup', () => {
    for (const posting of [undefined, { company: 'Infor' }]) {
      const extra = posting === undefined ? {} : { posting };
      expect(planned(specs, worked, { ...extra, profile: workedAt('Molex') })).toMatchObject({
        write: { value: { cleanLabel: 'Yes' } }, row: { status: 'verified', reason: 'ok' } });
      expect(written(planned(specs, worked, { ...extra, profile: workedAt('Koch Industries, Inc.') }).write))
        .toBe('Yes');
      expect(written(planned(specs, worked, { ...extra, profile: workedAt('Infor') }).write)).toBe('Yes');
      expect(written(planned(specs, worked, { ...extra, profile: workedAt('Informatica') }).write)).toBe('No');
    }
  });

  it('answers the facts from the profile’s screening answers', () => {
    const none = screening({ relativesAt: { kind: 'value', value: [] },
      restrictiveAgreement: { kind: 'value', value: false } });
    const output = planOf(specs, { profile: none });
    expect(fieldOf(output, relatives)).toMatchObject({ write: { value: { cleanLabel: 'No' },
      origin: { provenance: 'profile', path: 'screening.relativesAt' } }, row: { reason: 'ok' } });
    expect(fieldOf(output, nonCompete)).toMatchObject({ write: { value: { cleanLabel: 'No' },
      origin: { provenance: 'profile', path: 'screening.restrictiveAgreement' } } });
    expect(output.ask?.answers ?? []).toEqual([]);
    // A relative at a listed affiliate: Yes; at a company the list does not name: No, flagged for a look.
    expect(written(planned(specs, relatives, { profile: screening({ relativesAt: { kind: 'value',
      value: ['Georgia-Pacific LLC'] } }) }).write)).toBe('Yes');
    expect(planned(specs, relatives, { profile: screening({ relativesAt: { kind: 'value', value: ['Acme'] } }) }))
      .toMatchObject({ write: { value: { cleanLabel: 'No' } }, row: { reason: 'filled-low-confidence' } });
    // The posting's own company counts as before.
    expect(written(planned(specs, relatives, { posting: { company: 'Infor' }, profile: screening({ relativesAt: {
      kind: 'value', value: ['Infor'] } }) }).write)).toBe('Yes');
  });

  it('reads any company with its group and the list its parentheses give, and leaves the rest as before', () => {
    // iCIMS's GitHub question names Microsoft's subsidiaries in "(i.e., …)", GitHub set aside.
    const microsoft = specOf('Are you a current Full-Time employee at Microsoft or a Microsoft subsidiary other than '
      + 'GitHub (i.e., Activision, Blizzard, Gaming Studios, King, LinkedIn)?', 'select', { required: true,
      optionLabels: YES_NO });
    expect(planned([microsoft], microsoft, { posting: { company: 'GitHub' } })).toMatchObject({
      write: { value: { cleanLabel: 'No' } }, row: { reason: 'filled-low-confidence' } });
    const atLinkedIn: Profile = { ...golden, experience: [{ company: 'LinkedIn', title: 'Engineer', current: true,
      startDate: { y: 2020, m: 1 } }, ...golden.experience.map((entry) => ({ ...entry, current: false }))] };
    expect(written(planned([microsoft], microsoft, { posting: { company: 'GitHub' }, profile: atLinkedIn }).write))
      .toBe('Yes');
    // No list of its own: a group alone, or several companies, stayed the AI's (jr6 RULES) until 2026-12-16 (the owner:
    // "this should be answered without AI"): the work history's now, a No flagged for review.
    for (const label of ['Have you previously been employed by HJF or any of our subsidiaries or affiliates?',
      'Have you ever worked for Google, Meta or Amazon?']) {
      const spec = specOf(label, 'radio', { optionLabels: YES_NO });
      expect(planned([spec], spec, { posting: { company: 'Acme' } }), label).toMatchObject({
        write: { value: { cleanLabel: 'No' } }, row: { reason: 'filled-low-confidence' } });
    }
    // A relative's question that names one company is answered from the companies where a relative works.
    const relative = specOf('Are you related to anyone currently employed at OneStream?', 'combobox',
      { optionLabels: YES_NO });
    expect(written(planned([relative], relative, { profile: screening({ relativesAt: { kind: 'value', value: [] } }) })
      .write)).toBe('No');
    expect(planned([relative], relative, { profile: screening({ relativesAt: { kind: 'value', value: ['Acme'] } }) }))
      .toMatchObject({ write: { value: { cleanLabel: 'No' } }, row: { reason: 'ok' } });
    expect(written(planned([relative], relative, { profile: screening({ relativesAt: { kind: 'value',
      value: ['OneStream, Inc.'] } }) }).write)).toBe('Yes');
  });

  it('an ask to sign a non-compete stays the binding waiver, decided by the Consents mode', () => {
    const ask = specOf('Do you agree to sign a non-compete agreement?', 'radio', options);
    expect(planned([ask], ask).row).toMatchObject({ category: 'consent.other' });
    expect(asks([ask])).toEqual([]);
  });
});

// ── D1, D6 ──────────────────────────────────────────────────────────────────────────────────────────────────────

describe('D1: the expected pay, kept within the posted range or not', () => {
  const posting = { company: 'Acme', pay: { min: 200_000, max: 250_000, currency: 'USD', period: 'year' as const } };
  const desired = specOf('What is your desired salary?', 'text', { required: true });

  it('the owner’s example: 120–150K against a posted 200–250K writes 200K kept within, the minimum otherwise', () => {
    expect(planned([desired], desired, { profile: paid(120_000, 150_000), posting, keepWithinPosted: true }))
      .toMatchObject({ write: { value: { text: '200000' }, origin: { provenance: 'profile',
        path: 'preferences.expectedSalary', transform: 'salary.fit' } },
      row: { status: 'flagged', reason: 'filled-low-confidence', needsUserAction: false } });
    expect(planned([desired], desired, { profile: paid(120_000, 150_000), posting })).toMatchObject({
      write: { value: { text: '120000' }, origin: { provenance: 'profile', path: 'preferences.expectedSalary' } },
      row: { status: 'verified', reason: 'ok' } });
    // A posted range in another currency is never converted into: the profile's minimum.
    expect(written(planned([desired], desired, { profile: paid(120_000, 150_000, 'year', 'EUR'), posting,
      keepWithinPosted: true }).write)).toBe('120000');
  });

  it('writes a minimum and a maximum box their own ends, and a range question both', () => {
    const lowest = specOf('Minimum Desired Salary', 'text', { required: true, ordinal: 0 });
    const highest = specOf('Maximum Desired Salary', 'text', { required: true, ordinal: 1 });
    const range = specOf('Expected pay range', 'text', { ordinal: 2 });
    const specs = inOrder([lowest, highest, range]);
    const plain = planOf(specs, { profile: paid(120_000, 150_000) });
    expect(written(fieldOf(plain, lowest).write)).toBe('120000');
    expect(written(fieldOf(plain, highest).write)).toBe('150000');
    expect(written(fieldOf(plain, range).write)).toBe('120000-150000');
    const kept = planOf(specs, { profile: paid(120_000, 150_000), posting, keepWithinPosted: true });
    expect(written(fieldOf(kept, lowest).write)).toBe('200000');
    expect(written(fieldOf(kept, highest).write)).toBe('200000');
    expect(written(fieldOf(kept, range).write)).toBe('200000');
    // A profile with no maximum gives its minimum for both ends.
    const minOnly = planOf(specs, { profile: paid(120_000) });
    expect(written(fieldOf(minOnly, highest).write)).toBe('120000');
    expect(written(fieldOf(minOnly, range).write)).toBe('120000');
  });

  it('writes a number box’s whole number, and a band list’s band in its own period', () => {
    const integer = specOf('Desired hourly rate', 'text', { constraints: { format: 'integer' } });
    expect(written(planned([integer], integer, { profile: paid(120_000) }).write)).toBe('58');
    const bands = specOf('Desired salary', 'select', { optionLabels: ['Select...', '$20 - $40 per hour',
      '$40 - $60 per hour', '$60+ per hour'] });
    expect(written(planned([bands], bands, { profile: paid(120_000) }).write)).toBe('$40 - $60 per hour');
  });

  it('leaves the AI’s answer as it was where the profile names no pay (wave 2 decides it)', () => {
    expect(planned([desired], desired, { posting, keepWithinPosted: true }).write).toBeUndefined();
    expect(asks([desired], { posting, keepWithinPosted: true })).toEqual([[desired.key, 'all']]);
  });
});

describe('D6: an iCIMS Desired Salary with no profile pay', () => {
  const currency = specOf('Desired Salary currency', 'select', { optionLabels: ['EUR €', 'GBP £', 'USD $'],
    required: true, platform: 'icims', ordinal: 0 });
  const amount = specOf('Desired Salary amount', 'text', { required: true, platform: 'icims', ordinal: 1 });
  const frame = specOf('Desired Salary time frame', 'select', { optionLabels: ['Hr.', 'Da.', 'Wk.', 'Mo.', 'Yr.'],
    required: true, platform: 'icims', ordinal: 2 });
  const specs = inOrder([currency, amount, frame]);

  it('takes the address country’s currency and Annually, and asks the AI for the amount', () => {
    const output = planOf(specs);
    expect(fieldOf(output, currency).write).toMatchObject({ value: { cleanLabel: 'USD $' },
      origin: { provenance: 'rule', ruleId: 'salary.currency-from-country', path: 'address.country' } });
    expect(fieldOf(output, frame).write).toMatchObject({ value: { cleanLabel: 'Yr.' },
      origin: { provenance: 'rule', ruleId: 'salary.period-default' } });
    expect(fieldOf(output, amount).write).toBeUndefined();
    expect(output.ask?.answers?.map((item) => item.key)).toEqual([amount.key]);
  });

  it('takes the posting’s currency and period before the countries’ and Annually', () => {
    const output = planOf(specs, { posting: { location: 'Austin, TX', pay: { min: 40, max: 50, currency: 'GBP',
      period: 'hour' } } });
    expect(written(fieldOf(output, currency).write)).toBe('GBP £');
    expect(written(fieldOf(output, frame).write)).toBe('Hr.');
  });

  it('never chooses a currency or a basis for a browser that may not read the pay', () => {
    const output = planOf(specs, { sensitiveState: 'not-shared' });
    expect(fieldOf(output, currency)).toMatchObject({ write: undefined, row: { reason: 'sensitive-not-shared' } });
    expect(fieldOf(output, frame)).toMatchObject({ write: undefined, row: { reason: 'sensitive-not-shared' } });
  });
});

// ── D13 ─────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('D13: current pay stays the person’s unless the expectation is asked', () => {
  it('answers the expectation asked after current pay, and leaves current pay asked alone', () => {
    const expected = specOf('Given your current salary, what are your salary expectations?', 'text');
    expect(planned([expected], expected, { profile: paid(120_000) })).toMatchObject({
      write: { value: { text: '120000' } }, row: { category: 'salary.expected' } });
    const current = specOf('What is your current salary?', 'text', { required: true });
    expect(planned([current], current, { profile: paid(120_000) })).toMatchObject({ write: undefined,
      row: { needsUserAction: true } });
    expect(asks([current], { profile: paid(120_000) })).toEqual([]);
  });
});

// ── D5 ──────────────────────────────────────────────────────────────────────────────────────────────────────────

describe('D5: ADP’s "Yes, I agree to sign electronically." and the name box it reveals', () => {
  const box = specOf('Yes, I agree to sign electronically.', 'checkbox', { required: true, platform: 'adp',
    ordinal: 0 });
  const name = specOf('Please type your full name.', 'text', { required: true, platform: 'adp', ordinal: 1 });
  const specs = inOrder([box, name]);
  const required = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, consents: 'required' },
    preapprovedConsent: ['privacy', 'terms'] });

  it('ticks the required box and types the full legal name, in either Consents mode', () => {
    for (const settings of [DEFAULT_SETTINGS, required]) {
      const output = planOf(specs, { settings });
      expect(fieldOf(output, box)).toMatchObject({ write: { value: { kind: 'check' },
        origin: { provenance: 'rule', ruleId: 'consent.required' } }, row: { category: 'consent.other' } });
      expect(fieldOf(output, name)).toMatchObject({ write: { value: { text: golden.identity.fullName } },
        row: { category: 'consent.signature' } });
    }
    expect(planned(specs, name).write?.origin).toMatchObject({ provenance: 'rule',
      ruleId: 'consent.signature-preapproved', path: 'identity.fullName' });
    expect(planned(specs, name, { settings: required }).write?.origin).toMatchObject({ ruleId: 'consent.required' });
    const full: Profile = { ...golden, identity: { ...golden.identity, middleName: 'Quinn', suffix: 'Jr.',
      fullName: 'Alex Quinn Rivera Jr.' } };
    expect(written(planned(specs, name, { profile: full }).write)).toBe('Alex Quinn Rivera Jr.');
  });

  it('reads the name box as a signature by its section’s words too, and as no signature alone', () => {
    const attested = specOf('Please type your full name.', 'text', { required: true, platform: 'adp',
      section: { id: 'self-attestation-is-required' } });
    expect(planned([attested], attested).row.category).toBe('consent.signature');
    const alone = specOf('Please type your full name.', 'text', { required: true, platform: 'adp' });
    expect(planned([alone], alone).row.category).not.toBe('consent.signature');
  });

  it('leaves an optional e-sign agreement unticked, as any optional agreement it does not recognise', () => {
    const optional = specOf('Yes, I agree to sign electronically.', 'checkbox', { platform: 'adp' });
    expect(planned([optional], optional)).toMatchObject({ write: undefined,
      row: { reason: 'consent-optional-unticked' } });
  });
});

// ── D1 (wave 2): TailorIT's AI decides the figure, when the person allows it ──────────────────────────────────────

describe('D1 (wave 2): TailorIT’s AI decides the expected-salary figure, once the person allows it', () => {
  const posting = { company: 'Acme', pay: { min: 200_000, max: 250_000, currency: 'USD', period: 'year' as const },
    minYears: 5 };
  const desired = specOf('What is your desired salary?', 'text', { required: true });
  /** The person accepted the notice that says what a pay question gives the AI (notice version 20). */
  const allowed = { payToAi: true as const };
  const TASK = 'task-pay';
  const answeredWith = (...answers: AnswerVerdict[]): PlanAi => ({ verdicts: new Map(), classifications: new Map(),
    answers: new Map(answers.map((answer) => [answer.key as string, answer])) });
  const figure = (key: FieldSpec['key'], text: string): AnswerVerdict => ({ key, kind: 'text', text, basis: 'profile',
    taskId: TASK });
  const failed = (key: FieldSpec['key'], why: Extract<AnswerVerdict, { kind: 'none' }>['why']): AnswerVerdict =>
    ({ key, kind: 'none', why });
  const profileOnly = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, ai: 'profile' } });
  const years = Math.round(yearsOfExperience(golden.experience, NOW)! * 10) / 10;

  it('asks it under the `all` scope with its pay context, whatever the profile holds, and writes nothing meanwhile', () => {
    const output = planOf([desired], { ...allowed, profile: paid(120_000, 150_000), posting, keepWithinPosted: true });
    expect(output.awaiting).toEqual([desired.key]);
    expect(output.writes).toEqual([]);
    expect(fieldOf(output, desired).row).toMatchObject({ status: 'flagged', provenance: null, wrote: false });
    const [item] = output.ask?.answers ?? [];
    expect(item).toMatchObject({ key: desired.key, scope: 'all', shape: 'text', kind: 'text' });
    expect(item?.pay).toEqual({ target: { min: 120_000, max: 150_000, period: 'year', currency: 'USD' },
      experienceYears: years, posted: { min: 200_000, max: 250_000, period: 'year', currency: 'USD' },
      requiredYears: 5, keepWithinPosted: true, fieldPeriod: 'year', fieldCurrency: 'USD' });
    // The setting off says so; no level: TailorIT reads the person's job-preference levels itself.
    expect(planOf([desired], { ...allowed, profile: paid(120_000, 150_000), posting }).ask?.answers?.[0]?.pay)
      .toMatchObject({ keepWithinPosted: false });
    expect(item?.pay).not.toHaveProperty('level');
  });

  it('names the field’s own period and currency (D6): its words, its section’s basis, the target’s, the posting’s', () => {
    const monthly = specOf('Expected monthly salary', 'text');
    expect(planOf([monthly], { ...allowed, profile: paid(120_000, 150_000) }).ask?.answers?.[0]?.pay)
      .toMatchObject({ fieldPeriod: 'month', fieldCurrency: 'USD' });
    // iCIMS's Time Frame beside the amount: the basis it takes (D6, the profile's period).
    const amount = specOf('Desired Salary amount', 'text', { platform: 'icims', ordinal: 1 });
    const frame = specOf('Desired Salary time frame', 'select', { optionLabels: ['Hr.', 'Da.', 'Wk.', 'Mo.', 'Yr.'],
      platform: 'icims', ordinal: 2 });
    const hourly = planOf(inOrder([amount, frame]), { ...allowed, profile: paid(60, 80, 'hour') });
    expect(hourly.ask?.answers?.find((each) => each.key === amount.key)?.pay).toMatchObject({ fieldPeriod: 'hour' });
    // No target: the posting's currency and period, then the address country's currency.
    const gbp = { pay: { min: 40, max: 50, currency: 'GBP', period: 'hour' as const } };
    expect(planOf([desired], { ...allowed, posting: gbp }).ask?.answers?.[0]?.pay).toMatchObject({ target: null,
      fieldPeriod: 'hour', fieldCurrency: 'GBP', posted: { min: 40, max: 50, period: 'hour', currency: 'GBP' } });
    expect(planOf([desired], { ...allowed, posting: { pay: { ...gbp.pay, currency: null } }, keepWithinPosted: true })
      .ask?.answers?.[0]?.pay).toMatchObject({ fieldCurrency: 'USD', keepWithinPosted: true });
  });

  it('the owner’s example: 120–150K against a posted 200–250K is 200K kept within, else within 120–150K', () => {
    const cases: Array<[boolean, string, string]> = [[true, '180000', '200000'], [true, '230000', '230000'],
      [true, '300000', '250000'], [false, '200000', '150000'], [false, '135000', '135000'], [false, '100000', '120000']];
    for (const [keepWithinPosted, said, kept] of cases) {
      const { write, row } = planned([desired], desired, { ...allowed, profile: paid(120_000, 150_000), posting,
        keepWithinPosted, ai: answeredWith(figure(desired.key, said)) });
      expect(write, `${keepWithinPosted} ${said}`).toMatchObject({ value: { kind: 'text', text: kept },
        origin: { provenance: 'llm-answer', taskId: TASK, basis: 'profile' } });
      expect(row, said).toMatchObject({ status: 'verified', provenance: 'llm-answer', wrote: false });
    }
    // In the box's shape: thousands where the question asks them.
    const thousands = specOf('Expected salary (in thousands)', 'text');
    expect(written(planned([thousands], thousands, { ...allowed, profile: paid(120_000, 150_000), posting,
      keepWithinPosted: true, ai: answeredWith(figure(thousands.key, '180000')) }).write)).toBe('200');
  });

  it('keeps a band the AI chose within D1’s bounds, else takes the band holding the bound it passed', () => {
    const bands = specOf('Desired salary range', 'select', { required: true, optionLabels: ['Select...',
      '$100k - $150k', '$150k - $200k', '$200k - $250k', '$250k+'] });
    const asked = planOf([bands], { ...allowed, profile: paid(120_000, 150_000), posting, keepWithinPosted: true });
    const [item] = asked.ask?.answers ?? [];
    expect(item).toMatchObject({ shape: 'choice', scope: 'all', pay: { keepWithinPosted: true } });
    const choose = (label: string): AnswerVerdict => {
      const option = item!.options.find((each) => each.label === label)!;
      return { key: bands.key, kind: 'choice', optionSetHash: bands.optionSetHash, index: option.index,
        labelHash: option.labelHash, basis: 'profile', taskId: TASK };
    };
    const chosen = (label: string, keepWithinPosted: boolean) => planned([bands], bands, { ...allowed,
      profile: paid(120_000, 150_000), posting, keepWithinPosted, ai: answeredWith(choose(label)) }).write;
    // Inside the bounds, or across one: the AI's band, as its pick.
    expect(chosen('$200k - $250k', true)).toMatchObject({ value: { cleanLabel: '$200k - $250k' },
      origin: { provenance: 'llm-pick', taskId: TASK } });
    expect(chosen('$150k - $200k', false)).toMatchObject({ value: { cleanLabel: '$150k - $200k' },
      origin: { provenance: 'llm-pick' } });
    // Wholly below the posted range kept within: the band holding its minimum (the upper of two that share it).
    expect(chosen('$100k - $150k', true)).toMatchObject({ value: { cleanLabel: '$200k - $250k' },
      origin: { provenance: 'profile', path: 'preferences.expectedSalary', transform: 'salary.fit' } });
    // Wholly above the target range: the band holding the target's maximum.
    expect(chosen('$250k+', false)).toMatchObject({ value: { cleanLabel: '$150k - $200k' },
      origin: { provenance: 'profile', transform: 'salary.fit' } });
  });

  it('falls back to the profile’s figure when the AI fails, declines, holds it back or gives no figure', () => {
    for (const why of ['llm-unavailable', 'llm-no-answer', 'llm-disabled-for-category', 'llm-invalid-output'] as const) {
      const { write } = planned([desired], desired, { ...allowed, profile: paid(120_000, 150_000), posting,
        keepWithinPosted: true, ai: answeredWith(failed(desired.key, why)) });
      expect(write, why).toMatchObject({ value: { text: '200000' },
        origin: { provenance: 'profile', transform: 'salary.fit' } });
    }
    expect(planned([desired], desired, { ...allowed, profile: paid(120_000, 150_000), posting,
      ai: answeredWith(figure(desired.key, 'Competitive, negotiable')) }).write).toMatchObject({
      value: { text: '120000' }, origin: { provenance: 'profile', path: 'preferences.expectedSalary' } });
  });

  it('never sends pay before the notice is accepted, under Profile only, with AI answers off, on a posting that forbids AI, or in a dry run', () => {
    const base = { profile: paid(120_000, 150_000), posting, keepWithinPosted: true };
    const cases: Array<[string, Partial<PlanInput>]> = [
      ['the notice (version 20) not accepted', {}],
      ['AI answers of the profile only', { ...allowed, settings: profileOnly }],
      ['AI answers off', { ...allowed, settings: settingsWith({ llm: { ...DEFAULT_SETTINGS.llm, answers: false } }) }],
      ['a posting that forbids AI, profile only', { ...allowed, noAi: true }],
      ['a dry run', { ...allowed, dryRun: true }],
    ];
    for (const [name, extra] of cases) {
      const output = planOf([desired], { ...base, ...extra });
      expect(output.ask?.answers ?? [], name).toEqual([]);
      expect(output.awaiting, name).toEqual([]);
      // The profile minimum, clamped the same way (D1).
      expect(fieldOf(output, desired).row, name).toMatchObject({ category: 'salary.expected',
        provenance: 'profile' });
      if (extra.dryRun !== true) expect(written(fieldOf(output, desired).write), name).toBe('200000');
    }
  });

  it('with no expected salary: asks by the posted range alone, else by its words; L1’s posted minimum when no AI answers', () => {
    const byPosted = planOf([desired], { ...allowed, posting, keepWithinPosted: true }).ask?.answers?.[0];
    expect(byPosted?.pay).toMatchObject({ target: null, posted: { min: 200_000, max: 250_000 } });
    // Nothing to place a figure by: asked as before, by its words alone (no pay context).
    const plain = planOf([desired], { ...allowed }).ask?.answers?.[0];
    expect(plain).toMatchObject({ key: desired.key, scope: 'all' });
    expect(plain).not.toHaveProperty('pay');
    // L1 (the AI not allowed, or not answering; the setting on; a posted range in the field's currency).
    const posted = { write: { value: { text: '200000' }, origin: { provenance: 'rule', ruleId: 'salary.fit' } },
      row: { status: 'flagged', reason: 'filled-low-confidence', needsUserAction: false } };
    expect(planned([desired], desired, { posting, keepWithinPosted: true, settings: profileOnly })).toMatchObject(posted);
    expect(planned([desired], desired, { posting, keepWithinPosted: true, noAi: true })).toMatchObject(posted);
    expect(planned([desired], desired, { ...allowed, posting, keepWithinPosted: true,
      ai: answeredWith(failed(desired.key, 'llm-unavailable')) })).toMatchObject(posted);
    // Before the notice, by its words alone as before; its failure leaves the posted minimum too.
    expect(planned([desired], desired, { posting, keepWithinPosted: true,
      ai: answeredWith(failed(desired.key, 'llm-no-answer')) })).toMatchObject(posted);
    // Without the setting nothing changes; in another period, the posted minimum in it; in another currency, nothing.
    expect(planned([desired], desired, { posting, settings: profileOnly }).write).toBeUndefined();
    const hourly = specOf('Desired hourly rate', 'text');
    expect(written(planned([hourly], hourly, { posting, keepWithinPosted: true, settings: profileOnly }).write))
      .toBe('96.15');
    const euros = specOf('Desired salary (EUR)', 'text');
    expect(planned([euros], euros, { posting, keepWithinPosted: true, settings: profileOnly }).write).toBeUndefined();
    // An AI answer asked by the question's words is bound by the posted range kept within (D1).
    expect(written(planned([desired], desired, { posting, keepWithinPosted: true,
      ai: answeredWith(figure(desired.key, '90000')) }).write)).toBe('200000');
    // ... and one with no single figure in it (a range, words), which that scope may give, is written as before.
    for (const said of ['$120k - $140k', 'Negotiable']) {
      expect(planned([desired], desired, { posting, ai: answeredWith(figure(desired.key, said)) }).write, said)
        .toMatchObject({ value: { kind: 'text', text: said }, origin: { provenance: 'llm-answer' } });
    }
  });

  it('writes a text box asking a range, or one of its ends, from the profile’s own range: the AI gives one figure', () => {
    const lowest = specOf('Minimum Desired Salary', 'text', { ordinal: 0 });
    const range = specOf('Expected pay range', 'text', { ordinal: 1 });
    const output = planOf(inOrder([lowest, range]), { ...allowed, profile: paid(120_000, 150_000) });
    expect(output.ask?.answers ?? []).toEqual([]);
    expect(written(fieldOf(output, lowest).write)).toBe('120000');
    expect(written(fieldOf(output, range).write)).toBe('120000-150000');
  });

  it('keeps an expected salary the person declined to give: no figure is placed for them', () => {
    const declined: Profile = { ...golden, preferences: { ...golden.preferences, expectedSalary: { kind: 'decline' } } };
    const bands = specOf('Desired salary', 'select', { optionLabels: ['$100k - $150k', '$200k - $250k',
      'Prefer not to say'] });
    const output = planOf([bands], { ...allowed, profile: declined, posting, keepWithinPosted: true });
    expect(output.ask?.answers ?? []).toEqual([]);
    expect(written(fieldOf(output, bands).write)).toBe('Prefer not to say');
  });

  it('never asks current pay, nor gives it a pay context (D13)', () => {
    const current = specOf('What is your current salary?', 'text', { required: true });
    const output = planOf([current], { ...allowed, profile: paid(120_000), posting, keepWithinPosted: true });
    expect(output.ask?.answers ?? []).toEqual([]);
    expect(fieldOf(output, current).write).toBeUndefined();
  });

  it('asks a question in another currency than the target’s by its words alone, never with the target', () => {
    const euros = specOf('Desired salary (EUR)', 'text');
    const [item] = planOf([euros], { ...allowed, profile: paid(120_000, 150_000) }).ask?.answers ?? [];
    expect(item).toMatchObject({ key: euros.key, scope: 'all' });
    expect(item).not.toHaveProperty('pay');
  });
});

// ── The audit of 2026-12-10 (R2-01 to R2-09, R4-01): the expected salary as planned ───────────────────────────────

describe('the audit of 2026-12-10: the expected salary as planned', () => {
  const allowed = { payToAi: true as const };
  const TASK = 'task-audit';
  const answeredWith = (key: FieldSpec['key'], text: string): PlanAi => ({ verdicts: new Map(),
    classifications: new Map(), answers: new Map([[key as string, { key, kind: 'text', text, basis: 'profile',
      taskId: TASK } satisfies AnswerVerdict]]) });
  const posted = (min: number, max: number, period: 'year' | 'day' | null = 'year') => ({ company: 'Acme',
    pay: { min, max, currency: 'USD', period } });
  const itemOf = (specs: FieldSpec[], spec: FieldSpec, extra: Partial<PlanInput>) => planOf(specs, extra).ask?.answers
    ?.find((item) => item.key === spec.key);

  it('R2-01: a question quoting the posting’s range is one figure, TailorIT’s AI’s to decide', () => {
    const quoting = 'What are your salary expectations for this role? The base salary range for this role is $150,000 '
      + '- $180,000.';
    for (const kind of ['text', 'textarea'] as const) {
      const spec = specOf(quoting, kind);
      // Without the AI deciding it: the profile's figure, as the person gave it (no "lo-hi").
      expect(planned([spec], spec, { profile: paid(120_000, 150_000) })).toMatchObject({
        write: { value: { text: '120000' } }, row: { status: 'verified' } });
      // With it: asked with its pay context, kept within or not, nothing written meanwhile.
      for (const keepWithinPosted of [true, false]) {
        const extra = { ...allowed, profile: paid(120_000, 150_000), posting: posted(150_000, 180_000),
          keepWithinPosted };
        expect(itemOf([spec], spec, extra)?.pay, `${kind} ${keepWithinPosted}`).toMatchObject({ keepWithinPosted });
        expect(planned([spec], spec, extra).write, `${kind} ${keepWithinPosted}`).toBeUndefined();
      }
    }
    const inK = specOf('What are your salary expectations? (The range for this role is $120K - $150K)', 'text');
    expect(written(planned([inK], inK, { profile: paid(120_000, 150_000) }).write)).toBe('120000');
    expect(itemOf([inK], inK, { ...allowed, profile: paid(120_000, 150_000), posting: posted(200_000, 250_000),
      keepWithinPosted: true })?.pay).toMatchObject({ fieldPeriod: 'year', fieldCurrency: 'USD' });
    const upper = specOf('Desired salary for this upper-level role', 'text');
    expect(written(planned([upper], upper, { profile: paid(120_000, 150_000) }).write)).toBe('120000');
  });

  it('R2-02: an increase over current pay is the person’s, never the expected salary', () => {
    for (const label of ['What percentage increase over your current salary do you expect?',
      'Expected increase over current salary (%)', 'How much above your current salary do you expect?']) {
      const spec = specOf(label, 'text', { required: true });
      const output = planOf([spec], { ...allowed, profile: paid(120_000, 150_000), posting: posted(200_000, 250_000) });
      expect(fieldOf(output, spec), label).toMatchObject({ write: undefined, row: { needsUserAction: true } });
      expect(output.ask?.answers ?? [], label).toEqual([]);
    }
  });

  it('R2-03, R2-09: a choice of periods, help text in passing and HR keep the profile’s period, or the section’s basis', () => {
    for (const [label, description] of [['Desired salary (hourly or annual)', ''],
      ['Desired Salary or Hourly Rate', ''], ['Desired Salary', 'This is a part-time position, 20 hours per week.'],
      ['Desired Salary', 'Please include your expected base salary. Bonus is paid monthly.'],
      ['Desired salary (HR Manager)', ''], ['Desired annual salary', 'Our HR team will review your answer.']]) {
      const spec = specOf(label!, 'text', { description: description! });
      expect(written(planned([spec], spec, { profile: paid(120_000, 150_000) }).write), `${label} ${description}`)
        .toBe('120000');
    }
    // ADP's pay basis beside the amount: the two agree.
    const amount = specOf('Desired Salary (hourly or annual)', 'text', { ordinal: 0 });
    const basis = specOf('Pay basis', 'select', { optionLabels: ['Annually', 'Hourly'], ordinal: 1 });
    const output = planOf(inOrder([amount, basis]), { profile: paid(120_000, 150_000) });
    expect(written(fieldOf(output, amount).write)).toBe('120000');
    expect(written(fieldOf(output, basis).write)).toBe('Annually');
    // Asked of TailorIT's AI in the profile's period, not an hour's.
    const hr = specOf('Desired salary', 'text', { description: 'Our HR team will review your answer.' });
    expect(itemOf([hr], hr, { ...allowed, profile: paid(120_000, 150_000) })?.pay)
      .toMatchObject({ fieldPeriod: 'year' });
  });

  it('R2-04: a number box gets one plain figure, from the profile, L1 or the AI', () => {
    const box = (label: string, format: 'number' | 'integer', description = '') => specOf(label, 'text',
      { constraints: { format }, description });
    for (const spec of [box('Expected salary range', 'number'), box('Desired salary (e.g. 120k)', 'number'),
      box('Desired Salary', 'integer', 'The base salary range for this position is $120k - $150k.')]) {
      expect(written(planned([spec], spec, { profile: paid(120_000, 150_000) }).write), spec.label).toBe('120000');
    }
    // L1's posted minimum.
    const example = box('Desired salary (e.g. 200k)', 'number');
    expect(written(planned([example], example, { posting: posted(200_000, 250_000), keepWithinPosted: true,
      noAi: true }).write)).toBe('200000');
    // A number box asking a range is one figure: TailorIT's AI decides it.
    const range = box('Expected salary range', 'number');
    expect(itemOf([range], range, { ...allowed, profile: paid(120_000, 150_000) })?.pay).toBeDefined();
    expect(written(planned([range], range, { ...allowed, profile: paid(120_000, 150_000),
      ai: answeredWith(range.key, '135000') }).write)).toBe('135000');
  });

  it('R2-05: a target with no maximum keeps the AI’s figure above its minimum, and its band', () => {
    const desired = specOf('What is your desired salary?', 'text');
    expect(planned([desired], desired, { ...allowed, profile: paid(120_000), posting: posted(200_000, 250_000),
      ai: answeredWith(desired.key, '170000') }).write).toMatchObject({ value: { text: '170000' },
      origin: { provenance: 'llm-answer' } });
    expect(written(planned([desired], desired, { ...allowed, profile: paid(120_000),
      ai: answeredWith(desired.key, '90000') }).write)).toBe('120000');
    const bands = specOf('Desired salary', 'select', { optionLabels: ['$100,000 - $150,000', '$150,000 - $200,000'] });
    const item = itemOf([bands], bands, { ...allowed, profile: paid(120_000) })!;
    const option = item.options.find((each) => each.label === '$150,000 - $200,000')!;
    const ai: PlanAi = { verdicts: new Map(), classifications: new Map(), answers: new Map([[bands.key as string, {
      key: bands.key, kind: 'choice', optionSetHash: bands.optionSetHash, index: option.index,
      labelHash: option.labelHash, basis: 'profile', taskId: TASK }]]) };
    expect(planned([bands], bands, { ...allowed, profile: paid(120_000), ai }).write).toMatchObject({
      value: { cleanLabel: '$150,000 - $200,000' }, origin: { provenance: 'llm-pick' } });
  });

  it('R2-06: an hour’s pay is never in thousands, and an answer to a pay context is read in units', () => {
    const hourly = specOf('Expected hourly rate', 'text',
      { description: 'Compensation: $50/hr (approx. 104k annually).' });
    expect(written(planned([hourly], hourly, { profile: paid(120_000, 150_000) }).write)).toBe('57.69');
    const thousands = specOf('Expected salary (in thousands)', 'text');
    expect(written(planned([thousands], thousands, { ...allowed, profile: paid(120_000, 150_000),
      ai: answeredWith(thousands.key, '135000') }).write)).toBe('135');
  });

  it('R2-07: a day’s posted pay is neither told to TailorIT nor kept within', () => {
    const desired = specOf('What is your desired salary?', 'text');
    const extra = { ...allowed, profile: paid(120_000, 150_000), posting: posted(800, 1_000, 'day'),
      keepWithinPosted: true };
    expect(itemOf([desired], desired, extra)?.pay).toMatchObject({ posted: null, keepWithinPosted: true });
    expect(written(planned([desired], desired, { ...extra, ai: answeredWith(desired.key, '140000') }).write))
      .toBe('140000');
    // Without the AI: the profile's minimum, as the person gave it.
    expect(planned([desired], desired, { ...extra, payToAi: false })).toMatchObject({
      write: { value: { text: '120000' } }, row: { status: 'verified' } });
  });

  it('a field that asks a day’s pay gets no pay context: the target is never converted into a day’s (after R2-07)', () => {
    const daily = specOf('Expected daily rate', 'text');
    for (const extra of [{}, { posting: posted(800, 1_000, 'day'), keepWithinPosted: true }]) {
      const item = itemOf([daily], daily, { ...allowed, profile: paid(120_000, 150_000), ...extra });
      expect(item).toMatchObject({ scope: 'all' });
      expect(item).not.toHaveProperty('pay');
      // Its words-alone answer is written as TailorIT gave it: no range converts into a day's.
      expect(written(planned([daily], daily, { ...allowed, profile: paid(120_000, 150_000), ...extra,
        ai: answeredWith(daily.key, '600') }).write)).toBe('600');
    }
  });

  it('R2-08: a question in a currency outside D6’s order is asked by its words alone, and its answer is not bound', () => {
    const inGermany: Profile = { ...paid(60_000, 75_000, 'year', 'EUR'),
      address: { ...golden.address, country: 'DE' } };
    for (const label of ['Desired salary (USD $)', 'Desired salary ($)', 'Desired annual salary in $']) {
      const spec = specOf(label, 'text');
      const item = itemOf([spec], spec, { ...allowed, profile: inGermany, posting: { company: 'Acme' } });
      expect(item, label).toMatchObject({ scope: 'all' });
      expect(item, label).not.toHaveProperty('pay');
      expect(planned([spec], spec, { ...allowed, profile: inGermany, posting: { company: 'Acme' },
        ai: answeredWith(spec.key, '70000') }).write, label).toMatchObject({ value: { text: '70000' },
        origin: { provenance: 'llm-answer' } });
    }
    // Without the AI, a figure in another currency than the one the question writes out is never written.
    const dollars = specOf('Desired salary (USD $)', 'text');
    expect(planned([dollars], dollars, { profile: paid(120_000, 150_000, 'year', 'CAD') }).write).toBeUndefined();
  });

  it('R4-01: a posted pay with no period is read by its size, and TailorIT is told that period', () => {
    const desired = specOf('What is your desired salary?', 'text');
    const extra = { ...allowed, profile: paid(120_000, 150_000), posting: posted(25, 30, null),
      keepWithinPosted: true };
    expect(itemOf([desired], desired, extra)?.pay).toMatchObject({ posted: { min: 25, max: 30, period: 'hour',
      currency: 'USD' } });
    expect(written(planned([desired], desired, { ...extra, ai: answeredWith(desired.key, '120000') }).write))
      .toBe('62400');
    expect(written(planned([desired], desired, { ...extra, payToAi: false }).write)).toBe('62400');
  });

  it('the owner’s example still holds: 120–150K against a posted 200–250K, the AI’s 180000 is 200000 kept within, else 150000', () => {
    const desired = specOf('What is your desired salary?', 'text');
    for (const [keepWithinPosted, kept] of [[true, '200000'], [false, '150000']] as const) {
      expect(written(planned([desired], desired, { ...allowed, profile: paid(120_000, 150_000),
        posting: posted(200_000, 250_000), keepWithinPosted, ai: answeredWith(desired.key, '180000') }).write))
        .toBe(kept);
    }
  });
});
