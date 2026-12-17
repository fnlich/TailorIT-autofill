/*
 * 2026-12-16 (the owner, of Regions' Workday question "Have you previously worked for Regions or any of its
 * affiliates?", left unanswered: "this should be answered without AI\nAI will be used for only matching for 1st
 * applier"; docs/SPEC-AMENDMENTS.md §60):
 * - a company the question names with its group in words alone ("Regions or any of its affiliates") is read from the
 *   work history (resolver/values.ts previouslyEmployedValue), its group's entries counting ("Regions Bank" for
 *   "Regions"), with or without the posting's company; a posting's company whose name the named one begins ("Regions
 *   Financial Corporation") is that company;
 * - whether the person worked for a company before is the work history's alone (categories.ts
 *   WORK_HISTORY_CATEGORIES): never TailorIT's AI's answer, in either scope, nor an answer TailorIT prepared for the job.
 * Undo proofs: each `it` names the rule whose removal fails it.
 */
import { describe, expect, it } from 'vitest';
import { checkCategoryPolicy } from '../guard/provenance';
import { findDraftAnswer } from '../resolver/submitted';
import { normalizeLabel } from '../text/normalize';
import type { FieldSpec } from '../types/field';
import type { Profile } from '../types/profile';
import { DEFAULT_SETTINGS } from '../types/settings';
import type { SubmittedAnswer } from '../types/submitted';
import { fieldOf, goldenProfile, planOf, settingsWith, specOf } from './plan.testkit';
import type { PlanInput } from './types';

const golden = goldenProfile();
const YES_NO = ['Yes', 'No'];
const REGIONS = 'Have you previously worked for Regions or any of its affiliates?';
/** The names a lookup may give the posting's company, and none. */
const POSTINGS = [undefined, 'Regions', 'Regions Bank', 'Regions Financial Corporation', 'Regions Financial Corp.'];
/** AI answers on, the `all` scope off (the AI answers mode Profile only). */
const STANDARD_ONLY = settingsWith({ modes: { ...DEFAULT_SETTINGS.modes, ai: 'profile' } });

const workedAt = (company: string): Profile => ({ ...golden, experience: [...golden.experience,
  { company, title: 'Teller', current: false, startDate: { y: 2016, m: 6 }, endDate: { y: 2018, m: 3 } }] });
const regions = (kind: 'radio' | 'select') => specOf(REGIONS, kind, { platform: 'workday', optionLabels: YES_NO,
  required: true });
const run = (spec: FieldSpec, company: string | undefined, extra: Partial<PlanInput> = {}) => planOf([spec],
  { ...(company === undefined ? {} : { posting: { company } }), ...extra });
/** Every key a plan asks TailorIT's AI to answer or draft. */
const aiAsked = (out: ReturnType<typeof planOf>) => [...(out.ask?.answers ?? []), ...(out.ask?.drafts ?? [])]
  .map((item) => item.key);

describe('Regions’ "Have you previously worked for Regions or any of its affiliates?"', () => {
  // Undo proof: read the employer with namedEmployer again (resolver/values.ts employersAsked), which refuses a name
  // with its affiliates, and only the posting named "Regions" is answered.
  it('answers No from the work history whatever name the posting gives Regions, and with none', () => {
    for (const kind of ['radio', 'select'] as const) {
      for (const company of POSTINGS) {
        const spec = regions(kind);
        const out = run(spec, company);
        expect(fieldOf(out, spec), `${kind} ${company}`).toMatchObject({ write: { value: { cleanLabel: 'No' },
          origin: { provenance: 'rule', ruleId: 'screening.previously-employed' } },
          row: { category: 'screening.previouslyEmployed' } });
        expect(aiAsked(out), `${kind} ${company}`).toEqual([]);
      }
    }
  });

  // Undo proof: drop `postings`'s reading of a name that begins the posting's (resolver/values.ts).
  it('takes a posting whose name "Regions" begins as Regions itself, unflagged, and flags a No with none known', () => {
    const spec = regions('radio');
    for (const company of POSTINGS.slice(1)) {
      expect(fieldOf(run(spec, company), spec).row, company).toMatchObject({ status: 'verified', reason: 'ok' });
    }
    expect(fieldOf(run(spec, undefined), spec).row).toMatchObject({ status: 'flagged',
      reason: 'filled-low-confidence' });
  });

  // Undo proof: compare a group's entries by companyKey alone (resolver/values.ts `of`).
  it('answers Yes for an entry of Regions or of its group, never of a name that only looks like it', () => {
    const spec = regions('radio');
    for (const company of POSTINGS) {
      for (const employer of ['Regions Bank', 'Regions Financial Corp.', 'Regions']) {
        expect(fieldOf(run(spec, company, { profile: workedAt(employer) }), spec).write?.value, `${company} ${employer}`)
          .toMatchObject({ cleanLabel: 'Yes' });
      }
      expect(fieldOf(run(spec, company, { profile: workedAt('Regional Medical Center') }), spec).write?.value, company)
        .toMatchObject({ cleanLabel: 'No' });
    }
  });

  // Undo proof: drop employersAsked's reading of the names listed after the first (resolver/values.ts).
  it('reads several companies the question lists, each by its own name, flagged for review', () => {
    const spec = specOf('Have you ever worked for Regions, Synovus or Truist?', 'radio', { optionLabels: YES_NO });
    expect(fieldOf(run(spec, 'Regions Bank'), spec)).toMatchObject({ write: { value: { cleanLabel: 'No' } },
      row: { reason: 'filled-low-confidence' } });
    expect(fieldOf(run(spec, 'Regions Bank', { profile: workedAt('Truist') }), spec).write?.value)
      .toMatchObject({ cleanLabel: 'Yes' });
    expect(fieldOf(run(spec, 'Regions Bank', { profile: workedAt('Synovus Financial') }), spec).write?.value)
      .toMatchObject({ cleanLabel: 'No' });
  });
});

describe('whether the person worked for a company before is never TailorIT’s AI’s', () => {
  // Undo proof: drop answerableGap's WORK_HISTORY_CATEGORIES check (plan/answers.ts) and the first two are asked.
  it('leaves one the work history cannot answer for the person, in either scope', () => {
    for (const settings of [DEFAULT_SETTINGS, STANDARD_ONLY]) {
      for (const [label, company] of [['Have you ever worked for a government agency?', 'Regions'],
        ['Have you previously worked for this company?', undefined],
        ['Have you or your spouse previously worked for Regions?', 'Regions']] as const) {
        const spec = specOf(label, 'radio', { optionLabels: YES_NO, required: true });
        const out = run(spec, company, { settings });
        expect(fieldOf(out, spec), label).toMatchObject({ write: undefined,
          row: { category: 'screening.previouslyEmployed' } });
        expect(aiAsked(out), label).toEqual([]);
      }
    }
  });

  // Undo proof: drop findDraftAnswer's WORK_HISTORY_CATEGORIES check (resolver/submitted.ts).
  it('takes no answer TailorIT prepared for the job', () => {
    const spec = specOf('Have you previously worked for this company?', 'radio', { optionLabels: YES_NO });
    const prepared: SubmittedAnswer = { id: 'r9.d4', labelKey: normalizeLabel(spec.label),
      optionSetHash: spec.optionSetHash, kind: spec.kind, answer: { kind: 'options', labels: ['Yes'] }, sameJob: true,
      draft: true, submittedAt: 10 };
    expect(findDraftAnswer(spec, [prepared], { category: 'screening.previouslyEmployed', policy: 'unknown',
      screened: false })).toBeNull();
    expect(fieldOf(planOf([spec], { submittedAnswers: [prepared] }), spec).write).toBeUndefined();
    // Another question of its class still takes one.
    expect(findDraftAnswer(spec, [prepared], { category: 'screening.other', policy: 'unknown', screened: false })?.id)
      .toBe('r9.d4');
  });

  // Undo proof: drop checkCategoryPolicy's WORK_HISTORY_CATEGORIES check (guard/provenance.ts).
  it('the Guard refuses an AI answer and a prepared one for it, and lets the rule’s through', () => {
    const prebuilt = { provenance: 'prebuilt', draftId: 'r9.d4' } as const;
    const llm = { provenance: 'llm-answer', taskId: 't', basis: 'guess' } as const;
    for (const origin of [prebuilt, llm]) {
      expect(checkCategoryPolicy(origin, 'screening.previouslyEmployed').ok, origin.provenance).toBe(false);
      expect(checkCategoryPolicy(origin, 'screening.previouslyEmployed', { answerAll: true }).ok, origin.provenance)
        .toBe(false);
      expect(checkCategoryPolicy(origin, 'screening.other').ok, origin.provenance).toBe(true);
    }
    expect(checkCategoryPolicy({ provenance: 'rule', ruleId: 'screening.previously-employed' },
      'screening.previouslyEmployed').ok).toBe(true);
  });
});
