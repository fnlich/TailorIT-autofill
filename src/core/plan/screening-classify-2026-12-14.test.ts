// 2026-12-14 (the owner's reports: "Do you require immigration support either now OR in the future?" — "Explain why?
// you didn't match with AI? only matching with exact phrase?"; "Do you currently live in the United States?", "Are you
// ready to work in the US time zone (CST)?", "Are you fluent in English (spoken and written)?" — "AI will match them as
// well"; and the rule: "EEO, or profile details information should be deterministic(not using AI), AI is used for only
// matching"): a work-authorization or screening question worded as no rule knows is classified once by TailorIT
// (`screening`, for every account), and answered from the person's own answers and profile by the rules' own reading,
// never with an answer TailorIT's AI writes.
import { describe, expect, it } from 'vitest';
import type { FieldKind } from '../enums';
import type { FieldSpec } from '../types/field';
import type { Profile } from '../types/profile';
import { judgeClassification, mayAskScreening, screenForClassify, type ServerCategory } from '../resolver/classify';
import { classifyField } from '../resolver/resolve';
import { DEFAULT_SETTINGS } from '../types/settings';
import { fieldOf, goldenProfile, planOf, settingsWith, specOf, vocab } from './plan.testkit';
import type { PlanAi, PlanInput } from './types';

const golden = goldenProfile();
const YES_NO = ['Yes', 'No'];
/** The golden profile (authorized in the US, no sponsorship now or later) needing sponsorship in the future instead. */
const needingLater: Profile = { ...golden, workAuthorization: golden.workAuthorization.map((entry) => ({ ...entry,
  sponsorshipFuture: { kind: 'value', value: true } })) } as Profile;

const radio = (label: string, kind: FieldKind = 'radio') => specOf(label, kind, { optionLabels: YES_NO });
/** The category and rule the rules read a field as. */
const readAs = (spec: FieldSpec) => {
  const got = classifyField(spec, vocab);
  return got.by === 'rules' ? [got.rules.category ?? got.rules.asks, got.rules.rule] : [got.by, null];
};
/** TailorIT's classification of a field, alone. */
const classifiedAs = (spec: FieldSpec, category: ServerCategory): PlanAi => ({ verdicts: new Map(),
  classifications: new Map([[spec.key as string, { key: spec.key, category, why: 'ok' }]]) });
const planned = (spec: FieldSpec, extra: Partial<PlanInput> = {}) => fieldOf(planOf([spec], extra), spec);
/** The option label a write chose, or the text it typed. */
const written = (write: ReturnType<typeof fieldOf>['write']) => {
  const value = write?.value;
  if (value === undefined) return undefined;
  if (value.kind === 'option') return value.cleanLabel;
  if (value.kind === 'text') return value.text;
  return value.kind;
};
/** Whether the plan asks TailorIT to classify the field, and whether it asks its AI for an answer. */
const asked = (spec: FieldSpec, extra: Partial<PlanInput> = {}) => {
  const ask = planOf([spec], extra).ask;
  return { classify: (ask?.classify ?? []).some((item) => item.key === spec.key),
    answer: (ask?.answers ?? []).some((item) => item.key === spec.key) };
};

const PAPERWORK = 'Will you need us to handle immigration paperwork for you at any point?';
const WORK_VISA = 'Going forward, will you need a work visa from us?';
const LAWFULLY = 'Can you lawfully take up employment in the country of this role?';

describe('a work-authorization question worded as no rule knows', () => {
  it('was handed to the person for its sensitive words alone, or read as nothing', () => {
    expect(readAs(radio(PAPERWORK))).toEqual(['unknown', 'label.sensitive-topic']);
    expect(readAs(radio(WORK_VISA))).toEqual(['unknown', 'label.sensitive-topic']);
    expect(readAs(radio(LAWFULLY))).toEqual(['none', null]);
  });

  it('is classified by TailorIT, never asked for an answer, its words passing the screen as work authorization', () => {
    for (const label of [PAPERWORK, WORK_VISA, LAWFULLY]) {
      expect(asked(radio(label)), label).toEqual({ classify: true, answer: false });
      expect(asked(radio(label), { oneRound: true }), label).toEqual({ classify: true, answer: false });
      expect(screenForClassify(radio(label), vocab, true), label).toBeNull();
    }
  });

  it.each<[string, ServerCategory, string, string]>([
    [PAPERWORK, 'sponsorship', 'workAuth.sponsorship', 'No'],
    [WORK_VISA, 'sponsorship', 'workAuth.sponsorshipFuture', 'No'],
    [LAWFULLY, 'work_authorized', 'workAuth.authorized', 'Yes'],
  ])('%j, named %s, is answered from the person’s own answers', (label, category, ours, answer) => {
    const field = radio(label);
    const got = planned(field, { ai: classifiedAs(field, category) });
    expect(written(got.write)).toBe(answer);
    expect(got.write?.origin.provenance).toBe('profile');
    expect(got.row).toMatchObject({ category: ours, status: 'flagged', needsUserAction: false });
  });

  it('reads now or later from the question’s own words', () => {
    const field = radio(WORK_VISA);
    expect(written(planned(field, { ai: classifiedAs(field, 'sponsorship'), profile: needingLater }).write)).toBe('Yes');
    const now = radio('Do you currently need a work visa from us?');
    expect(planned(now, { ai: classifiedAs(now, 'sponsorship'), profile: needingLater }))
      .toMatchObject({ row: { category: 'workAuth.sponsorshipNow' } });
  });

  it('stays the person’s for any other category TailorIT names', () => {
    const field = radio(WORK_VISA);
    for (const category of ['sensitive_legal', 'work_authorized', 'eeo_veteran', 'relocation'] as const) {
      expect(planned(field, { ai: classifiedAs(field, category) }), category)
        .toMatchObject({ write: undefined, row: { needsUserAction: true } });
    }
  });

  it('is never sent where its words ask both, a citizenship or a nationality, or name another sensitive topic', () => {
    for (const label of ['Will you need a visa given your nationality?', 'Are you a citizen, or will you need a visa?',
      'Will you need a visa, and have you ever been convicted of a felony?']) {
      expect(asked(radio(label)).classify, label).toBe(false);
    }
    // Asked both, a verdict is not taken.
    const both = radio('Can you legally work here, or would you need a work visa?');
    expect(judgeClassification(both, { key: both.key, category: 'sponsorship', why: 'ok' }, vocab).kind)
      .toBe('needs-user');
  });

  it('never ticks a lone box, and asks nothing with classification off', () => {
    const box = specOf('I will need a work visa from you going forward.', 'checkbox');
    expect(judgeClassification(box, { key: box.key, category: 'sponsorship', why: 'ok' }, vocab).kind).toBe('needs-user');
    const field = radio(WORK_VISA);
    const off = planOf([field], { settings: settingsWith({ llm: { ...DEFAULT_SETTINGS.llm, classify: false } }) });
    expect(off.ask?.classify ?? []).toEqual([]);
  });
});

describe('a screening fact worded as no rule knows', () => {
  // 2026-12-17 (the owner's screenshot, "Is your primary residence in the United States?"): that wording is read by
  // rule now (labelRules RESIDENCE_IN); one no rule knows stands in for it.
  const HOME = 'Is your home base located in the United States?';
  const ONLINE = 'Could you be online during Central business hours?';
  const ENGLISH = 'Can you hold a business conversation in English?';

  it('goes to TailorIT’s classification first in one round, where only it may name a screening category', () => {
    for (const label of [HOME, 'Are you based in the Chicago area?', 'Are you available during PST hours?',
      'Do you speak Portuguese?']) {
      expect(mayAskScreening(radio(label)), label).toBe(true);
      expect(asked(radio(label), { oneRound: true }), label).toEqual({ classify: true, answer: false });
    }
    // Any other question nothing classified is asked with its answer, as before.
    const other = radio('Have you used our product before?');
    expect(mayAskScreening(other)).toBe(false);
    expect(asked(other, { oneRound: true })).toEqual({ classify: false, answer: true });
  });

  it.each<[string, ServerCategory, string, string]>([
    [HOME, 'lives_in_place', 'location.inCountry', 'Yes'],
    [ONLINE, 'works_in_time_zone', 'location.inTimeZone', 'Yes'],
    [ENGLISH, 'speaks_language', 'languages.proficiency', 'Yes'],
  ])('%j, named %s, is answered from the profile', (label, category, ours, answer) => {
    const field = radio(label);
    const got = planned(field, { ai: classifiedAs(field, category) });
    expect(written(got.write)).toBe(answer);
    expect(got.row).toMatchObject({ category: ours, status: 'flagged', needsUserAction: false });
  });

  it('answers No where the profile’s address is elsewhere', () => {
    const field = radio(HOME);
    const abroad = { ...golden, address: { ...golden.address, country: 'CA', region: { code: 'ON', name: 'Ontario' } } } as
      Profile;
    expect(written(planned(field, { ai: classifiedAs(field, 'lives_in_place'), profile: abroad }).write)).toBe('No');
  });
});
