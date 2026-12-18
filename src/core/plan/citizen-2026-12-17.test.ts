/**
 * 2026-12-17 (§75; TailorIT's Profile, the owner's screenshots: "Are you a citizen of the United States?", asked for
 * each country chosen): the work authorization row's own citizen answer, read as TailorIT's Profile reads it
 * (citizen.ts citizenPill; TailorIT's ARCHITECTURE.md: "the one reading of the answer for the editor and the card (and
 * the extension's)"): the row's answer first (Yes a citizen's, No none, declined a decline); not said, the row's
 * status; then the citizenships. TailorIT's CHANGELOG: "Nothing is guessed: a citizen question you leave empty reads
 * Not answered and is left for you on the form, even when you answered the others"; "a citizen question about a
 * country you did not choose is answered from your citizenships". TailorIT's AI is never asked.
 */
import { describe, expect, it } from 'vitest';
import type { FieldKind } from '../enums';
import { canonicalizeProfile } from '../profile/canonicalize';
import type { FieldSpec } from '../types/field';
import type { Explicit, Profile, WorkAuthorization } from '../types/profile';
import { DEFAULT_SETTINGS } from '../types/settings';
import { fieldOf, goldenProfile, goldenWire, NOW, planOf, settingsWith, specOf, vocab } from './plan.testkit';

const YES_NO = ['Yes', 'No'];
const PROFILE_ONLY = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, ai: 'profile' } });
const yes = { kind: 'value', value: true } as const;
const no = { kind: 'value', value: false } as const;
const field = (label: string, kind: FieldKind = 'radio', options: readonly string[] = YES_NO) =>
  specOf(label, kind, { optionLabels: options, required: true });

/** The golden profile with these work-authorization rows and citizenships (none: the golden's). */
function withRows(rows: WorkAuthorization[], citizenships?: string[]): Profile {
  const golden = goldenProfile();
  return { ...golden, workAuthorization: rows, screening: { ...golden.screening,
    ...(citizenships !== undefined ? { citizenships: { kind: 'value', value: citizenships } as Explicit<string[]> }
      : {}) } };
}
/** The US row, authorized with no sponsorship need, with these answers. */
const us = (parts: Partial<WorkAuthorization> = {}): WorkAuthorization =>
  ({ country: 'US', authorized: yes, sponsorshipNow: no, sponsorshipFuture: no, ...parts });

/** Plans `spec` under both AI settings: its row and write, the same under both, and TailorIT's AI asked nothing. */
function planned(spec: FieldSpec, profile: Profile) {
  const [all, own] = [DEFAULT_SETTINGS, PROFILE_ONLY].map((settings) => {
    const out = planOf([spec], { profile, settings });
    expect([out.ask?.answers ?? [], out.ask?.tiebreaks ?? []], spec.label).toEqual([[], []]);
    return fieldOf(out, spec);
  });
  expect(all!.write, spec.label).toEqual(own!.write);
  return all!;
}
/** The option a plan chose for `spec`, and the profile path it came from; undefined for none. */
function chosen(spec: FieldSpec, profile: Profile): [string, string] | undefined {
  const write = planned(spec, profile).write;
  const value = write?.value as { cleanLabel?: string; cleanLabels?: string[] } | undefined;
  const origin = write?.origin as { path?: string } | undefined;
  return value === undefined ? undefined : [value.cleanLabel ?? value.cleanLabels?.join(', ') ?? '', origin?.path ?? ''];
}

const CITIZEN = field('Are you a U.S. citizen?');
const EITHER = field('Are you a US Citizen or Permanent Resident?');
const BEYOND = field('Are you a U.S. citizen, or otherwise not subject to U.S. sanctions?');
const AT_US_CITIZEN = 'workAuthorization[0].citizen';

describe('the row\'s citizen answer, from TailorIT', () => {
  it('reads its Yes, No and decline, and nothing where it is not said or left out', () => {
    const wire = goldenWire();
    const row = wire.sensitive.workAuthorization[0]!;
    const read = (citizen: typeof row.citizen | undefined) => {
      const { citizen: _dropped, ...rest } = row;
      const sensitive = { ...wire.sensitive, workAuthorization: [citizen === undefined ? rest as typeof row
        : { ...rest, citizen }] };
      const result = canonicalizeProfile(wire.profile, sensitive, vocab, NOW);
      expect(result.issues.filter((issue) => issue.path.includes('citizen'))).toEqual([]);
      return result.profile.workAuthorization[0]!;
    };
    expect(read({ state: 'value', value: true }).citizen).toEqual(yes);
    expect(read({ state: 'value', value: false }).citizen).toEqual(no);
    expect(read({ state: 'declined' }).citizen).toEqual({ kind: 'decline' });
    expect('citizen' in read({ state: 'not_provided' })).toBe(false);
    expect('citizen' in read(undefined)).toBe(false);
  });
});

describe('a citizen question, from the row\'s citizen answer first (citizenPill)', () => {
  it('answers Yes from its Yes, where the row states no status', () => {
    expect(chosen(CITIZEN, withRows([us({ citizen: yes })]))).toEqual(['Yes', AT_US_CITIZEN]);
    expect(chosen(EITHER, withRows([us({ citizen: yes })]))).toEqual(['Yes', AT_US_CITIZEN]);
    // Its Yes over the citizenships that do not list the country.
    expect(chosen(CITIZEN, withRows([us({ citizen: yes })], ['IN']))).toEqual(['Yes', AT_US_CITIZEN]);
  });

  it('answers No from its No: the status the row states, else the No itself, never the citizenships', () => {
    const resident = withRows([us({ citizen: no, status: { kind: 'value', value: 'permanent-resident' } })]);
    expect(chosen(CITIZEN, resident)).toEqual(['No', 'workAuthorization[0].status']);
    expect(chosen(EITHER, resident)).toEqual(['Yes', 'workAuthorization[0].status']);
    // No status: the citizen question is No by the No; whether a permanent resident is the person's.
    const said = withRows([us({ citizen: no })], ['US']);
    expect(chosen(CITIZEN, said)).toEqual(['No', AT_US_CITIZEN]);
    expect(planned(EITHER, said)).toMatchObject({ write: undefined, row: { reason: 'legal-not-in-profile' } });
    // A question that offers another way to answer Yes is the person's (as a status's No is).
    expect(planned(BEYOND, said)).toMatchObject({ write: undefined, row: { status: 'flagged' } });
    expect(chosen(BEYOND, withRows([us({ citizen: yes })]))).toEqual(['Yes', AT_US_CITIZEN]);
  });

  it('declines where the row declines, whatever the status or the citizenships', () => {
    const options = ['Yes', 'No', 'I prefer not to answer'];
    const declined = withRows([us({ citizen: { kind: 'decline' } })], ['US']);
    expect(chosen(field('Are you a U.S. citizen?', 'radio', options), declined))
      .toEqual(['I prefer not to answer', AT_US_CITIZEN]);
  });

  it('reads the status, then the citizenships, where the row does not say (as before)', () => {
    expect(chosen(CITIZEN, withRows([us({ status: { kind: 'value', value: 'citizen' } })])))
      .toEqual(['Yes', 'workAuthorization[0].status']);
    expect(chosen(CITIZEN, withRows([us()], ['US']))).toEqual(['Yes', 'screening.citizenships']);
  });

  it('answers No from the citizenships only for a country the profile holds no row for', () => {
    // No US row: the citizenships say No.
    expect(chosen(CITIZEN, withRows([], ['IN']))).toEqual(['No', 'screening.citizenships']);
    // A US row that says nothing of citizenship reads Not answered: the person's.
    expect(planned(CITIZEN, withRows([us()], ['IN'])))
      .toMatchObject({ write: undefined, row: { reason: 'legal-not-in-profile', needsUserAction: true } });
  });

  it('reads the No in a question that joins the citizen status to the right to work', () => {
    const joined = field('Are you a US Citizen and able to work in the US without sponsorship?');
    expect(chosen(joined, withRows([us({ citizen: no })]))?.[0]).toBe('No');
    expect(chosen(joined, withRows([us({ citizen: yes })]))?.[0]).toBe('Yes');
    expect(planned(joined, withRows([us()])).write).toBeUndefined();
  });
});

describe('the status and the right to work, from the row\'s citizen Yes', () => {
  it('chooses NinjaOne\'s US Citizen type from it, with no status stated', () => {
    const type = field('What is your US Work Authorization type?', 'select', ['Select an option...', 'US Citizen',
      'Permanent Resident', 'H1B', 'H4', 'TN Visa', 'F1Visa', 'OPT', 'EAD', 'Other']);
    expect(chosen(type, withRows([us({ citizen: yes })]))).toEqual(['US Citizen', AT_US_CITIZEN]);
    // Its No says nothing of the status: the person's.
    expect(planned(type, withRows([us({ citizen: no })], ['US'])).write).toBeUndefined();
  });

  it('chooses Xplor\'s citizen statement from it, never from the citizenships the row\'s No contradicts', () => {
    const rights = field('Which of the following statements best describes your right to work in the United States?',
      'select', ['I am a US citizen', 'I am a US lawful permanent resident (Green Card holder)',
        'I am on a temporary work or student visa (e.g. H-1B, L-1, OPT, CPT) requiring sponsorship',
        'I have an EAD that does not require sponsorship (e.g. asylee, refugee, TPS, H-4)',
        'I do not currently have any US work rights']);
    expect(chosen(rights, withRows([us({ citizen: yes })]))).toEqual(['I am a US citizen', AT_US_CITIZEN]);
    expect(chosen(rights, withRows([us({ citizen: no })], ['US']))?.[0]).not.toBe('I am a US citizen');
  });
});
