// 2026-12-16, the owner's reports: three required questions left unanswered though the profile holds their answers
// ("I've already write my profile info as possible. so this should not occured."), each now read and answered from the
// profile, never by an AI:
// - Ashby's radio "Which best describes your work eligibility?": "I'm based in the US and authorized to work here
//   without sponsorship", "I'm based in the US but will need visa sponsorship now or in the future", "I'm based outside
//   the US". No rule read "work eligibility" (the fallback handed it to the person as a sensitive topic), and its options
//   were no basis set: the first names neither a permanent right nor a permit, and the others say where the person is.
//   Now the address says which options are theirs, and their work-authorization answers which of those.
// - Regions on Workday, "Do you currently require Regions' sponsorship or need Regions' assistance to obtain or maintain
//   authorization to work legally in the United States? This includes, but is not limited to, H-1B visas (lottery and
//   transfers), TN visas, E-3 visas, or other company-sponsored visas." and its "In the future, will you require …": the
//   combined rule read the authorization to obtain as a second question of whether it is held (2026-12-15's noun), and
//   handed both to the person. They are the sponsorship questions, now and later.
import { describe, expect, it } from 'vitest';
import { classifyField } from '../resolver/resolve';
import { basisPickContradicts } from '../resolver/policy';
import { placeOf, readBasisOptions } from '../resolver/workBasis';
import type { FieldKind } from '../enums';
import type { FieldSpec } from '../types/field';
import type { Profile } from '../types/profile';
import { DEFAULT_SETTINGS } from '../types/settings';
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
 *  reason, the write's origin, and whether TailorIT's AI is asked. */
const planned = (spec: FieldSpec, profile: Profile = golden) => {
  const out = planOf([spec], { profile });
  const { write, row } = fieldOf(out, spec);
  const value = write?.value;
  return { written: value === undefined ? null : value.kind === 'option' ? value.cleanLabel
    : value.kind === 'text' ? value.text : value.kind, status: row.status, reason: row.reason, origin: write?.origin,
  asked: (out.ask?.answers ?? []).some((answer) => answer.key === spec.key) };
};
/** The golden profile with one US work-authorization entry `entry`. */
const authorizedAs = (entry: Record<string, unknown>): Profile => ({ ...golden,
  workAuthorization: [{ country: 'US', ...entry }] }) as Profile;
/** The golden profile living in Toronto, with `workAuthorization` its entries (the golden US one by default). */
const inToronto = (workAuthorization = golden.workAuthorization): Profile => ({ ...golden,
  address: { ...golden.address!, city: 'Toronto', region: { code: 'ON', name: 'Ontario' }, postalCode: 'M5V 2T6',
    country: 'CA' }, workAuthorization }) as Profile;

describe('Ashby’s "Which best describes your work eligibility?"', () => {
  const LABEL = 'Which best describes your work eligibility?';
  const OPTIONS = ['I’m based in the US and authorized to work here without sponsorship',
    'I’m based in the US but will need visa sponsorship now or in the future', 'I’m based outside the US'];
  const spec = (label = LABEL, options: readonly string[] = OPTIONS, kind: FieldKind = 'radio') =>
    specOf(label, kind, { optionLabels: options, platform: 'ashby', required: true });

  it('is read as the right to work, and its options as a set located in the US', () => {
    expect(readAs(spec())).toEqual(['workAuth.authorized', 'label.work-auth']);
    const options = readBasisOptions(spec(), vocab);
    expect([...options!.entries()].map(([kind, list]) => [kind, list.map((option) => [option.index, option.place])]))
      .toEqual([['authorized', [[0, { country: 'US', inside: true }]]],
        ['sponsorship', [[1, { country: 'US', inside: true }]]], ['elsewhere', [[2, { country: 'US', inside: false }]]]]);
    // Other wordings of the noun, and of where the person is.
    for (const label of ['What is your work eligibility?', 'Work Eligibility', 'Employment eligibility',
      'Please describe your eligibility to work in the United States']) {
      expect(readAs(specOf(label, 'radio', { optionLabels: OPTIONS }))[0], label).toBe('workAuth.authorized');
    }
    expect(readAs(spec('What is your work eligibility status?'))).toEqual(['workAuth.status', 'label.work-auth-status']);
    expect(placeOf('I am not located in the U.S.', vocab)?.place).toEqual({ country: 'US', inside: false });
    expect(placeOf('Located outside of the United States', vocab)?.place).toEqual({ country: 'US', inside: false });
    expect(placeOf('I currently live in Canada and need sponsorship', vocab))
      .toEqual({ place: { country: 'CA', inside: true }, rest: 'I   and need sponsorship' });
  });

  it('never reads the employer’s verification of it as the person’s right', () => {
    for (const label of ['I acknowledge the Employment Eligibility Verification (Form I-9) requirements',
      'Regions will verify your employment eligibility through E-Verify']) {
      expect(readAs(specOf(label, 'checkbox'))[1], label).not.toBe('label.work-auth');
    }
    // Beside a citizenship it asks which status (jr6 RULES JZ-7).
    expect(readAs(specOf('What is your citizenship / work eligibility?', 'select',
      { optionLabels: ['US Citizen', 'Other'] }))).toEqual(['workAuth.status', 'label.citizenship']);
    // A permanent resident is a status, never where the person is.
    expect(placeOf('I am a permanent resident in the US', vocab)).toBeNull();
  });

  it('answers the golden profile, based in the US and needing no sponsorship, from its US entry', () => {
    expect(planned(spec())).toMatchObject({ written: OPTIONS[0], status: 'verified', asked: false,
      origin: { provenance: 'profile', path: 'workAuthorization[0]', transform: 'legal.work-basis' } });
    // The question names no country, but its options do: nothing is flagged for the posting's country.
    expect(planned(spec()).reason).not.toBe('filled-low-confidence');
    // A citizen or permanent resident needs no sponsorship answer for it.
    for (const status of ['citizen', 'permanent-resident']) {
      expect(planned(spec(), authorizedAs({ authorized: said(true), status: said(status) })).written, status)
        .toBe(OPTIONS[0]);
    }
    // And so with its options dotted, or as a select.
    const dotted = OPTIONS.map((option) => option.replace('the US', 'the U.S.'));
    expect(planned(spec(LABEL, dotted, 'select')).written).toBe(dotted[0]);
  });

  it('answers one who needs sponsorship now or later the sponsorship option, whatever their status', () => {
    for (const entry of [{ authorized: said(true), sponsorshipNow: said(false), sponsorshipFuture: said(true) },
      { authorized: said(true), sponsorshipNow: said(true), status: said('work-visa') },
      { authorized: said(false), sponsorshipNow: said(true) }]) {
      expect(planned(spec(), authorizedAs(entry)), JSON.stringify(entry)).toMatchObject({ written: OPTIONS[1],
        status: 'verified' });
    }
  });

  it('answers one based outside the US from their address, with or without a US entry', () => {
    for (const profile of [inToronto(), inToronto([{ country: 'CA', authorized: said(true) }]), inToronto([])]) {
      expect(planned(spec(), profile)).toMatchObject({ written: OPTIONS[2], status: 'verified', asked: false,
        origin: { provenance: 'profile', path: 'address.country', transform: 'legal.work-basis' } });
    }
  });

  it('leaves what the profile does not settle as before: no address, or an entry that does not say', () => {
    const noAddress = { ...golden, address: { ...golden.address!, country: undefined } } as Profile;
    for (const profile of [noAddress, authorizedAs({ authorized: said(true) }), authorizedAs({}),
      authorizedAs({ authorized: said(false) })]) {
      expect(planned(spec(), profile)).toMatchObject({ written: null, reason: 'legal-not-in-profile' });
    }
    // A declined answer takes the form's decline option, where it offers one.
    const declining = [...OPTIONS, 'I prefer not to say'];
    expect(planned(spec(LABEL, declining), authorizedAs({ authorized: { kind: 'decline' } })).written)
      .toBe('I prefer not to say');
  });

  it('refuses an AI pick that says the person is where they are not, or what their answers deny', () => {
    const check = (profile: Profile, index: number) => basisPickContradicts('workAuth.authorized', spec(), index,
      profile, vocab, { settings: DEFAULT_SETTINGS, postingCountry: 'US' });
    // The golden profile is in the US and needs no sponsorship: only the first option is theirs.
    expect([0, 1, 2].map((index) => check(golden, index))).toEqual([false, true, true]);
    // In Toronto: neither US option is theirs.
    expect([0, 1, 2].map((index) => check(inToronto(), index))).toEqual([true, true, false]);
    // Not authorized, in the US: the authorized option is refused, the sponsorship one is not.
    expect([0, 1, 2].map((index) => check(authorizedAs({ authorized: said(false) }), index)))
      .toEqual([true, false, true]);
    // Nothing known: nothing refused.
    const unknown = { ...golden, address: undefined, workAuthorization: [] } as Profile;
    expect([0, 1, 2].map((index) => check(unknown, index))).toEqual([false, false, false]);
  });

  it('reads a list of the right held and the need without places the same way', () => {
    const plain = specOf('Are you legally authorized to work in the United States?', 'radio', { optionLabels: [
      'Yes, I am authorized to work in the US and do not require sponsorship',
      'Yes, I am authorized to work in the US but will require sponsorship', 'No, I am not authorized to work in the US'] });
    expect(planned(plain).written).toBe('Yes, I am authorized to work in the US and do not require sponsorship');
    expect(planned(plain, authorizedAs({ authorized: said(true), sponsorshipFuture: said(true) })).written)
      .toBe('Yes, I am authorized to work in the US but will require sponsorship');
    // Beside a permanent option it is no basis set: which of the two a visa holder's is, it does not say.
    expect(readBasisOptions(specOf('Work authorization', 'radio', { optionLabels: ['US Citizen',
      'I am authorized to work in the US without sponsorship', 'I will require sponsorship'] }), vocab)).toBeNull();
  });
});

describe('Regions’ sponsorship questions on Workday, now and in the future', () => {
  const TAIL = 'This includes, but is not limited to, H-1B visas (lottery and transfers), TN visas, E-3 visas, or other '
    + 'company-sponsored visas.';
  const NOW = 'Do you currently require Regions’ sponsorship or need Regions’ assistance to obtain or maintain '
    + 'authorization to work legally in the United States?';
  const LATER = 'In the future, will you require Regions’ sponsorship or need Regions’ assistance to obtain or '
    + 'maintain authorization to work legally in the United States?';
  const select = (label: string, extra: Partial<FieldSpec> = {}) => specOf(label, 'select',
    { optionLabels: ['Yes', 'No'], platform: 'workday', required: true, ...extra });

  it('reads each as the sponsorship question of its time, its examples in the label or under it', () => {
    for (const spec of [select(`${NOW} ${TAIL}`), select(NOW, { description: TAIL })]) {
      expect(readAs(spec)).toEqual(['workAuth.sponsorshipNow', 'label.sponsorship']);
    }
    for (const spec of [select(`${LATER} ${TAIL}`), select(LATER, { description: TAIL })]) {
      expect(readAs(spec)).toEqual(['workAuth.sponsorshipFuture', 'label.sponsorship']);
    }
  });

  it('answers each from its own sponsorship answer', () => {
    expect(planned(select(`${NOW} ${TAIL}`))).toMatchObject({ written: 'No', status: 'verified',
      origin: { provenance: 'profile', path: 'workAuthorization[0].sponsorshipNow' } });
    expect(planned(select(`${LATER} ${TAIL}`))).toMatchObject({ written: 'No', status: 'verified',
      origin: { provenance: 'profile', path: 'workAuthorization[0].sponsorshipFuture' } });
    const later = authorizedAs({ authorized: said(true), sponsorshipNow: said(false), sponsorshipFuture: said(true) });
    expect(planned(select(`${NOW} ${TAIL}`), later).written).toBe('No');
    expect(planned(select(`${LATER} ${TAIL}`), later).written).toBe('Yes');
  });

  it('still joins the right held and the need where the question asks both', () => {
    for (const label of ['Are you authorized to work in the US without sponsorship?',
      'Are you legally authorized to work in the United States, and will you require sponsorship?',
      'Will you require sponsorship, and are you authorized to work in the United States?',
      'Do you have authorization to work in the US and will you need visa sponsorship?']) {
      expect(readAs(select(label))[1], label).toBe('label.authorization-and-sponsorship');
    }
    // The right as what the need is for is no second question.
    for (const label of ['Will you now or in the future require sponsorship to obtain authorization to work in the US?',
      'Will you need visa sponsorship to remain authorized to work in the United States?',
      'Do you require sponsorship for authorization to work in the United States?',
      'To obtain or maintain authorization to work in the United States, will you require Regions\u2019 sponsorship?']) {
      expect(readAs(select(label))[1], label).toBe('label.sponsorship');
    }
  });
});
