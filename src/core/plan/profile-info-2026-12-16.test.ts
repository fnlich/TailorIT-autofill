/*
 * 2026-12-16 (the owner: "currently what is answered by AI? profile info like each role on work experience, employment
 * details on each role, reason for leaving, ... inputs should be filled from profile info(not AI). If these value is
 * empty, you should leave them for the user(don't make it)"; docs/SPEC-AMENDMENTS.md §54):
 * - the profile info's own answers (categories.ts PROFILE_INFO_CATEGORIES) are never TailorIT's AI's where the profile
 *   holds none: no answer in either scope, no "AI guess", no answer TailorIT prepared for the job;
 * - a field in a job's or a school's own block (labelRules entryOf) is that entry's: never answered or drafted by the
 *   AI, and never filled from another job's earlier answer or a prepared one;
 * - where the profile holds a job preference, the AI may still match it to options the matcher could not settle.
 * Undo proofs: each `it` names the rule whose removal fails it.
 */
import { describe, expect, it } from 'vitest';
import { checkCategoryPolicy } from '../guard/provenance';
import type { ClassifyVerdict } from '../resolver/classify';
import { findDraftAnswer, findSubmittedAnswer } from '../resolver/submitted';
import { normalizeLabel } from '../text/normalize';
import type { FieldKey, FieldSpec } from '../types/field';
import type { Profile } from '../types/profile';
import { DEFAULT_SETTINGS } from '../types/settings';
import type { SubmittedAnswer } from '../types/submitted';
import { namesUnanswerableTopic, type AnswerVerdict } from './answers';
import { fieldOf, goldenProfile, inOrder, planOf, settingsWith, specOf } from './plan.testkit';
import type { PlanAi } from './types';

const JOB = (block: number) => ({ section: { id: 'experience', block } });
const SCHOOL = (block: number) => ({ section: { id: 'education', block } });
const YES_NO = ['Yes', 'No'];
/** AI answers on, the `all` scope off (the AI answers mode Profile only). */
const STANDARD_ONLY = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, ai: 'profile' } });
const SCOPES = [DEFAULT_SETTINGS, STANDARD_ONLY];

/** TailorIT's classification of each spec: nothing it knows (an unknown question), or the category named. */
const classified = (specs: readonly FieldSpec[], category: string | null = null): PlanAi => ({ verdicts: new Map(),
  classifications: new Map(specs.map((spec) => [spec.key as string, (category === null
    ? { key: spec.key as FieldKey, category: null, why: 'unknown-field' }
    : { key: spec.key as FieldKey, category: category as never, why: 'ok' }) satisfies ClassifyVerdict])) });
/** Every key a plan asks TailorIT's AI to answer or draft. */
const aiAsked = (out: ReturnType<typeof planOf>) => [...(out.ask?.answers ?? []), ...(out.ask?.drafts ?? [])]
  .map((item) => item.key);
const answerOf = (spec: FieldSpec, extra: Partial<SubmittedAnswer> = {}): SubmittedAnswer => ({ id: 'r9.s0',
  labelKey: normalizeLabel(spec.label), optionSetHash: spec.optionSetHash, kind: spec.kind,
  answer: { kind: 'text', text: '7' }, sameJob: false, submittedAt: 10, ...extra });

describe("a job's or a school's own block", () => {
  // Undo proof: drop answerScope's entryOf check (plan/answers.ts) and the unknown questions are asked.
  it('asks TailorIT’s AI nothing about its questions the rules do not read, in either scope', () => {
    const specs = inOrder([
      specOf('Number of direct reports', 'text', { ...JOB(0), ordinal: 0, required: true }),
      specOf('Type of business', 'text', { ...JOB(0), ordinal: 1 }),
      specOf('Did you manage a budget in this role?', 'radio', { ...JOB(1), optionLabels: YES_NO, ordinal: 2 }),
      specOf('Honors received', 'text', { ...SCHOOL(0), ordinal: 3, required: true }),
    ]);
    for (const settings of SCOPES) {
      const out = planOf(specs, { settings, ai: classified(specs) });
      expect(aiAsked(out)).toEqual([]);
      expect(out.writes).toEqual([]);
      expect(fieldOf(out, specs[0]!).row).toMatchObject({ status: 'flagged', wrote: false, needsUserAction: true });
    }
    // The same questions outside any entry are still the AI's (unknown questions).
    const outside = inOrder([specOf('Number of direct reports in your current role', 'text', { ordinal: 0 }),
      specOf('Honors received at university', 'text', { ordinal: 1 })]);
    expect(aiAsked(planOf(outside, { ai: classified(outside) })).sort())
      .toEqual(outside.map((spec) => spec.key).sort());
  });

  it('asks no answer in one round for an unclassified question there: it is classified alone', () => {
    const spec = specOf('Number of direct reports', 'text', { ...JOB(0) });
    const out = planOf([spec]);
    expect(out.ask?.answers ?? []).toEqual([]);
    expect((out.ask?.classify ?? []).map((item) => item.key)).toEqual([spec.key]);
  });

  // Undo proof: drop draftItemOf's entryOf check (plan/drafts.ts) and the paragraph boxes are drafted.
  it('drafts none of its paragraph boxes, whatever TailorIT named them', () => {
    const specs = inOrder([
      specOf('Describe your key achievements in this role', 'textarea', { ...JOB(0), ordinal: 0 }),
      specOf('Activities and societies', 'textarea', { ...SCHOOL(0), ordinal: 1 }),
    ]);
    const out = planOf(specs, { ai: classified(specs, 'free_text_question') });
    expect(aiAsked(out)).toEqual([]);
    expect(out.writes).toEqual([]);
    // The same question outside an entry is drafted.
    const essay = specOf('Describe your key achievements in your last role', 'textarea');
    expect((planOf([essay], { ai: classified([essay], 'free_text_question') }).ask?.drafts ?? [])
      .map((item) => item.key)).toEqual([essay.key]);
  });

  it('writes no answer TailorIT gave for one of them, in one round or after', () => {
    const spec = specOf('Reason For Leaving?', 'text', { ...JOB(0), required: true });
    const verdict: AnswerVerdict = { key: spec.key as FieldKey, kind: 'text', text: 'Looking for new challenges',
      basis: 'guess', taskId: 't-1', oneRound: 'all' };
    for (const ai of [classified([spec], 'reason_for_leaving'), classified([spec])]) {
      const out = planOf([spec], { ai: { ...ai, answers: new Map([[spec.key as string, verdict]]) } });
      expect(fieldOf(out, spec).write).toBeUndefined();
      expect(aiAsked(out)).toEqual([]);
    }
  });

  // Undo proof: drop findSubmittedAnswer's entryOf check (resolver/submitted.ts) and another job's answer fills it.
  it('takes no other job’s earlier answer there (it was another entry’s); this job’s own still', () => {
    const inJob = specOf('Number of direct reports', 'text', { ...JOB(0) });
    const open = { category: 'unknown', policy: 'unknown', screened: false, sensitiveReady: true } as const;
    expect(findSubmittedAnswer(inJob, [answerOf(inJob)], open)).toBeNull();
    const outside = specOf('Number of direct reports', 'text');
    expect(findSubmittedAnswer(outside, [answerOf(outside)], open)?.answer.id).toBe('r9.s0');
    const out = planOf([inJob], { ai: classified([inJob]), submittedAnswers: [answerOf(inJob)] });
    expect(fieldOf(out, inJob).write).toBeUndefined();
    // A job's company in a block the profile has no entry for is left, never another form's company.
    const third = specOf('Company', 'text', { ...JOB(2) });
    const company = answerOf(third, { answer: { kind: 'text', text: 'Some Other Corp' } });
    expect(fieldOf(planOf([third], { submittedAnswers: [company] }), third).write).toBeUndefined();
    // This job's own earlier answer to the same question is the person's, as before.
    expect(findSubmittedAnswer(inJob, [answerOf(inJob, { sameJob: true })], open)?.answer.id).toBe('r9.s0');
  });

  // Undo proof: drop findDraftAnswer's entryOf check (resolver/submitted.ts) and TailorIT's prepared answer fills it.
  it('takes no answer TailorIT prepared for the job there', () => {
    const inJob = specOf('Number of direct reports', 'text', { ...JOB(0) });
    const prepared = answerOf(inJob, { id: 'r9.d0', sameJob: true, draft: true });
    expect(findDraftAnswer(inJob, [prepared], { category: 'unknown', policy: 'unknown', screened: false })).toBeNull();
    const out = planOf([inJob], { ai: classified([inJob]), submittedAnswers: [prepared] });
    expect(fieldOf(out, inJob).write).toBeUndefined();
    const outside = specOf('Number of direct reports', 'text');
    const preparedOutside = answerOf(outside, { id: 'r9.d1', sameJob: true, draft: true });
    expect(findDraftAnswer(outside, [preparedOutside], { category: 'unknown', policy: 'unknown', screened: false })?.id)
      .toBe('r9.d1');
  });
});

describe('the profile info’s own answers the profile holds none of', () => {
  // Undo proof: answerableGap's PROFILE_GAPS for them (plan/answers.ts) and the AI is asked.
  it('asks TailorIT’s AI none of the job preferences, the start or the source, in either scope', () => {
    const { referralSource: _source, ...golden } = goldenProfile();
    const profile = golden as Profile;
    const specs = inOrder([
      specOf('Are you willing to relocate?', 'radio', { optionLabels: YES_NO, ordinal: 0, required: true }),
      specOf('Are you willing to travel?', 'radio', { optionLabels: YES_NO, ordinal: 1, required: true }),
      specOf('What is your preferred work arrangement?', 'select',
        { optionLabels: ['Remote', 'Hybrid', 'On-site'], ordinal: 2, required: true }),
      specOf('When can you start?', 'text', { ordinal: 3, required: true }),
      specOf('What is your notice period?', 'text', { ordinal: 4, required: true }),
      specOf('How did you hear about us?', 'select', { optionLabels: ['LinkedIn', 'Indeed', 'Company website'],
        ordinal: 5, required: true }),
    ]);
    for (const settings of SCOPES) {
      const out = planOf(specs, { profile, settings });
      expect(aiAsked(out)).toEqual([]);
      for (const spec of specs) {
        expect(fieldOf(out, spec).row, spec.label).toMatchObject({ status: 'flagged', reason: 'no-profile-value',
          wrote: false, needsUserAction: true });
      }
    }
  });

  it('leaves a relocation the person declined to state for them, never the AI’s guess', () => {
    const golden = goldenProfile();
    const declined: Profile = { ...golden, preferences: { ...golden.preferences, relocation: { kind: 'decline' } } };
    const spec = specOf('Are you willing to relocate?', 'radio', { optionLabels: YES_NO, required: true });
    const out = planOf([spec], { profile: declined });
    expect(aiAsked(out)).toEqual([]);
    expect(fieldOf(out, spec).row).toMatchObject({ reason: 'no-profile-value', wrote: false });
  });

  // Undo proof: drop findDraftAnswer's PROFILE_INFO_CATEGORIES check (resolver/submitted.ts) and the prepared answer
  // fills it (the Guard's own check stands behind it: below).
  it('takes no answer TailorIT prepared for the job', () => {
    const travel = specOf('Are you willing to travel?', 'radio', { optionLabels: YES_NO });
    const prepared = answerOf(travel, { id: 'r9.d2', sameJob: true, draft: true,
      answer: { kind: 'options', labels: ['Yes'] } });
    for (const category of ['preferences.travel', 'availability.startDate', 'referral.source',
      'preferences.overtime', 'experience.reasonForLeaving'] as const) {
      expect(findDraftAnswer(travel, [prepared], { category, policy: 'profile', screened: false }), category).toBeNull();
    }
    // A question the profile's facts only bear on (the years in all) still takes it.
    expect(findDraftAnswer(travel, [prepared], { category: 'experience.totalYears', policy: 'profile',
      screened: false })?.id).toBe('r9.d2');
    const out = planOf([travel], { submittedAnswers: [prepared] });
    expect(fieldOf(out, travel)).toMatchObject({ write: undefined, row: { reason: 'no-profile-value' } });
  });

  // Undo proof: drop checkCategoryPolicy's PROFILE_INFO_CATEGORIES check (guard/provenance.ts).
  it('the Guard refuses a prepared answer for them, and an AI text for the work availability or a role’s details', () => {
    const prebuilt = { provenance: 'prebuilt', draftId: 'r9.d3' } as const;
    const llm = { provenance: 'llm-answer', taskId: 't', basis: 'guess' } as const;
    for (const category of ['preferences.travel', 'availability.noticePeriod', 'referral.source',
      'preferences.overtime', 'experience.reasonForLeaving', 'experience.mayContact'] as const) {
      expect(checkCategoryPolicy(prebuilt, category, { answerAll: true }).ok, category).toBe(false);
    }
    for (const category of ['preferences.overtime', 'availability.hoursPerWeek', 'experience.reasonForLeaving',
      'experience.mayContact', 'referral.employeeReferred'] as const) {
      expect(checkCategoryPolicy(llm, category, { answerAll: true }).ok, category).toBe(false);
    }
    // The AI's match of a job preference the profile holds, and the years in all it may still answer.
    expect(checkCategoryPolicy(llm, 'preferences.travel').ok).toBe(true);
    expect(checkCategoryPolicy(prebuilt, 'experience.totalYears').ok).toBe(true);
  });
});

describe('a job preference the profile holds', () => {
  // Undo proof: answerableGap returning false for every PROFILE_INFO_CATEGORIES member (plan/answers.ts).
  it('is still matched by the AI where the options leave the profile’s value open', () => {
    const golden = goldenProfile();
    const hybrid: Profile = { ...golden, preferences: { ...golden.preferences, workArrangements: ['remote', 'hybrid'] } };
    const spec = specOf('Which work arrangement do you prefer?', 'radio',
      { optionLabels: ['Remote', 'Hybrid', 'On-site'], required: true });
    const out = planOf([spec], { profile: hybrid });
    expect(fieldOf(out, spec).row).toMatchObject({ category: 'preferences.workArrangement',
      reason: 'ambiguous-options' });
    expect(aiAsked(out)).toEqual([spec.key]);
  });
});

describe('a question about may-we-contact for a reference', () => {
  // Undo proof: put back namesUnanswerableTopic's CONTACT_FOR_REFERENCE (plan/answers.ts).
  it('names a reference again, so no AI answer rides with its classification', () => {
    expect(namesUnanswerableTopic('May We Contact for Reference?')).toBe(true);
    expect(namesUnanswerableTopic('May we contact your current employer as a reference?')).toBe(true);
    const spec = specOf('May We Contact for Reference?', 'radio', { optionLabels: YES_NO });
    expect(planOf([spec]).ask?.answers ?? []).toEqual([]);
  });
});
