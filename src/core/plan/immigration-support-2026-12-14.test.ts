// 2026-12-14 (the owner's screenshot, both fields left empty: "Do you require immigration support either now OR in the
// future?" and, under it, the required "If yes, please describe your current visa status. If you answered no, you can
// answer N/A."; "This answer should be answered, but it is not answered"): a need for immigration or visa support is
// the sponsorship question, answered from the person's own sponsorship answers; and a required follow-up whose own
// words tell to answer N/A gets that N/A once the answer above is the opposite of what it follows.
import { describe, expect, it } from 'vitest';
import { checkCategoryPolicy, checkProvenanceShape, RULE_SCOPES } from '../guard/provenance';
import type { PlannedWrite } from '../types/fill';
import type { FieldSpec } from '../types/field';
import type { ValueOrigin, WriteValue } from '../types/intent';
import type { Profile } from '../types/profile';
import { classifyField } from '../resolver/resolve';
import { notApplicableTextOf } from './frame';
import { fieldOf, goldenProfile, planOf, specOf, vocab } from './plan.testkit';

const golden = goldenProfile();
const YES_NO = ['Yes', 'No'];
const SUPPORT = 'Do you require immigration support either now OR in the future?';
const VISA_STATUS = 'If yes, please describe your current visa status. If you answered no, you can answer N/A.';
/** The golden profile, which needs no sponsorship, with sponsorship needed now and in the future instead. */
const needing: Profile = { ...golden, workAuthorization: golden.workAuthorization.map((entry) => ({ ...entry,
  sponsorshipNow: { kind: 'value', value: true }, sponsorshipFuture: { kind: 'value', value: true } })) } as Profile;

/** The category and rule the rules read a field as. */
const readAs = (spec: FieldSpec) => {
  const got = classifyField(spec, vocab);
  return got.by === 'rules' ? [got.rules.category ?? got.rules.asks, got.rules.rule] : [got.by, null];
};
/** The option label a write chose, or the text it typed. */
const written = (write: ReturnType<typeof fieldOf>['write']) => {
  const value = write?.value;
  if (value === undefined) return undefined;
  if (value.kind === 'option') return value.cleanLabel;
  if (value.kind === 'text') return value.text;
  return value.kind;
};
/** The screenshot's pair, the follow-up required unless said: what each gets. */
const pair = (profile: Profile, follow: string = VISA_STATUS, extra: Partial<FieldSpec> = {}) => {
  const above = specOf(SUPPORT, 'select', { optionLabels: YES_NO, required: true });
  const below = specOf(follow, 'textarea', { required: true, ordinal: 1, ...extra });
  const out = planOf([above, below], { profile });
  return { above: fieldOf(out, above), below: fieldOf(out, below) };
};

describe('a need for immigration or visa support is the sponsorship question', () => {
  it.each([
    [SUPPORT, 'workAuth.sponsorship'],
    ['Will you need us to provide immigration support?', 'workAuth.sponsorship'],
    ['Do you require assistance with your visa?', 'workAuth.sponsorship'],
    ['Will you now or in the future need help with immigration?', 'workAuth.sponsorship'],
    ['Immigration support required?', 'workAuth.sponsorship'],
    ['Will you require immigration assistance in the future?', 'workAuth.sponsorshipFuture'],
    ['Do you currently need visa assistance to work in the United States?', 'workAuth.sponsorshipNow'],
  ])('%s', (label, category) => {
    expect(readAs(specOf(label, 'select', { optionLabels: YES_NO }))).toEqual([category, 'label.sponsorship']);
  });

  it.each([
    'Have you provided immigration support to clients?',
    'Describe your experience with immigration support cases.',
    'Do you require relocation support?',
    'Do you need any support during the interview process?',
  ])('never support the person gives, nor other support: %s', (label) => {
    expect(readAs(specOf(label, 'select', { optionLabels: YES_NO }))[1]).not.toBe('label.sponsorship');
  });

  it('is answered from the person\'s own sponsorship answers: No, or Yes', () => {
    expect(written(pair(golden).above.write)).toBe('No');
    expect(written(pair(needing).above.write)).toBe('Yes');
  });
});

describe('a required follow-up whose own words tell to answer N/A', () => {
  it('gets "N/A" after a No above, flagged, by its own rule', () => {
    const { below } = pair(golden);
    expect(written(below.write)).toBe('N/A');
    expect(below.write?.origin).toEqual({ provenance: 'rule', ruleId: 'conditional.not-applicable-text' });
    expect([below.row.status, below.row.reason, below.row.category])
      .toEqual(['flagged', 'filled-low-confidence', 'workAuth.visaType']);
  });

  it('is left for the person after a Yes above (what it asks applies)', () => {
    const { above, below } = pair(needing);
    expect(written(above.write)).toBe('Yes');
    expect(below.write).toBeUndefined();
  });

  it('is left as before when it is optional; "N/A" where required and its words tell none', () => {
    expect(pair(golden, VISA_STATUS, { required: false }).below.write).toBeUndefined();
    // The same day (the owner: after the profile's No, "If so, where would you be open to relocating?✱" is "N/A").
    const plain = pair(golden, 'If yes, please describe your current visa status.').below;
    expect(plain.write?.value).toEqual({ kind: 'text', text: 'N/A' });
    expect(plain.row).toMatchObject({ status: 'flagged', reason: 'filled-low-confidence' });
  });

  it('types "Not applicable" where the page spells it so, and keeps an N/A already there', () => {
    expect(written(pair(golden, 'If yes, describe your visa. If no, enter "Not applicable".').below.write))
      .toBe('Not applicable');
    const kept = pair(golden, VISA_STATUS, { current: { kind: 'text', text: 'n/a' } }).below;
    expect(kept.write).toBeUndefined();
    expect(kept.row.reason).toBe('already-correct');
    expect(pair(golden, VISA_STATUS, { current: { kind: 'text', text: 'H-1B' } }).below.write).toBeUndefined();
  });

  it.each([
    [VISA_STATUS, 'N/A'],
    ['If yes, please explain. Please enter N/A if not applicable.', 'N/A'],
    ['If so, which visa? N/A if no.', 'N/A'],
    ['If yes, list them (answer "n / a" otherwise)', 'N/A'],
    ['If no, type Not Applicable', 'Not applicable'],
    ['If yes, please describe your current visa status.', null],
    ['Is N/A an acceptable answer for this question?', null],
  ])('reads %s', (label, text) => {
    expect(notApplicableTextOf({ label, description: '' })).toBe(text);
  });
});

describe('the guard: rule conditional.not-applicable-text types its N/A and nothing else', () => {
  const origin: ValueOrigin = { provenance: 'rule', ruleId: 'conditional.not-applicable-text' };
  const writeOf = (value: WriteValue): PlannedWrite => ({ key: 'k' as PlannedWrite['key'], value, origin,
    match: { stage: 'not-applicable', optionIndex: null, rule: null, confidence: 1, flags: [], suggestions: [],
      reason: 'ok' } });

  it('passes "N/A" and "Not applicable" alone', () => {
    for (const text of ['N/A', 'Not applicable']) {
      expect(checkProvenanceShape(writeOf({ kind: 'text', text })), text).toEqual({ ok: true });
    }
    for (const value of [{ kind: 'text', text: 'H-1B' }, { kind: 'text', text: 'NA' }, { kind: 'check' }] as WriteValue[]) {
      expect(checkProvenanceShape(writeOf(value))).toEqual({ ok: false, reason: 'policy-violation' });
    }
  });

  it('fills an open or a legal question, never an EEO or a consent one', () => {
    for (const category of ['workAuth.visaType', 'freeText.other', 'unknown'] as const) {
      expect(RULE_SCOPES['conditional.not-applicable-text'](category), category).toBe(true);
      expect(checkCategoryPolicy(origin, category).ok, category).toBe(true);
    }
    for (const category of ['eeo.disability', 'consent.sms'] as const) {
      expect(RULE_SCOPES['conditional.not-applicable-text'](category), category).toBe(false);
      expect(checkCategoryPolicy(origin, category).ok, category).toBe(false);
    }
  });
});
