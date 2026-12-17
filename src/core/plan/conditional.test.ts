import { describe, expect, it } from 'vitest';
import { sha256Hex } from '../text/sha256';
import type { FieldSpec } from '../types/field';
import { DEFAULT_SETTINGS } from '../types/settings';
import type { AnswerVerdict } from './answers';
import type { DraftVerdict } from './drafts';
import { answerWords, antecedentOf, conditionHolds, conditionOf, followUpLabel } from './conditional';
import { fieldOf, inOrder, planOf, settingsWith, specOf } from './plan.testkit';
import type { PlanAi } from './types';

const TASK = 'c3e5a7b9-2d4f-4b6c-8e0a-1f3b5d7e9a20';

// Conditional follow-ups (the Phase 7a review; conditional.ts): drafted or guessed only once the answer above, as
// written, is the one it follows, optional or required (2026-12-11); asked with the answer above while TailorIT is asked
// it. The labels are the live Workable capture's.

describe('conditionOf: what a follow-up waits for', () => {
  it.each([
    ['If you answered no to the question above, please explain', { kind: 'no' }],
    ['If yes, please mention your CloudFactory email address', { kind: 'yes' }],
    ['If so, when did you leave?', { kind: 'yes' }],
    ['If no, please tell us why', { kind: 'no' }],
    ['If you answered "yes" to previously working for AVANGRID, please list where', { kind: 'yes' }],
    ['If you answered "I am represented by an external agency", name the agency', { kind: 'words',
      words: 'i am represented by an external agency' }],
    ['If you selected Other, please specify', { kind: 'words', words: 'other' }],
    ['If you answered the question above, add anything else', { kind: 'words', words: 'the question' }],
  ])('%s', (label, condition) => {
    expect(conditionOf(label)).toEqual(condition);
  });

  it('is null for a question that is no follow-up', () => {
    for (const label of ['If applicable, your portfolio link', 'Why do you want to work here?', 'Life is good if so',
      'Iffy question', 'What if you answered no?']) {
      expect(conditionOf(label), label).toBeNull();
    }
  });
});

describe('the answer above, as written', () => {
  const asked = specOf('Are you currently working as a CloudWorker?', 'radio', { optionLabels: ['Yes', 'No'] });
  const follow = specOf('If yes, please mention your CloudFactory email address', 'text');
  const other = specOf('Phone', 'text', { section: { id: 'contact' } });

  it('is the nearest earlier field of the section that is no follow-up itself', () => {
    const [first, second, third, fourth] = inOrder([asked, other, follow,
      specOf('If yes, how long?', 'text', { ordinal: 1 })]);
    expect(antecedentOf(third!, [first!, second!, third!, fourth!])?.key).toBe(asked.key);
    expect(antecedentOf(fourth!, [first!, second!, third!, fourth!])?.key).toBe(asked.key);
    expect(antecedentOf(first!, [first!, second!, third!])).toBeNull();
  });

  it('reads what this plan writes, else what the page shows', () => {
    expect(answerWords(asked, { kind: 'option', index: 0, cleanLabel: 'Yes' })).toEqual(['Yes']);
    expect(answerWords({ ...asked, current: { kind: 'selected', labels: ['No'] } }, undefined)).toEqual(['No']);
    expect(answerWords(asked, undefined)).toBeNull();
    expect(answerWords({ ...asked, kind: 'checkbox', current: { kind: 'checked', checked: true } }, undefined))
      .toEqual(['yes']);
  });

  it('holds only for the answer the follow-up waits for', () => {
    expect(conditionHolds({ kind: 'yes' }, ['Yes'])).toBe(true);
    expect(conditionHolds({ kind: 'yes' }, ['No'])).toBe(false);
    expect(conditionHolds({ kind: 'no' }, ['None of the above'])).toBe(false);
    expect(conditionHolds({ kind: 'no' }, ['No, I have not'])).toBe(true);
    expect(conditionHolds({ kind: 'words', words: 'other' }, ['Other'])).toBe(true);
    expect(conditionHolds({ kind: 'words', words: 'i am represented by an external agency' },
      ['I am represented by an external agency or recruiter'])).toBe(true);
    expect(conditionHolds({ kind: 'yes' }, null)).toBe(false);
    expect(conditionHolds({ kind: 'unknown' }, ['Yes'])).toBe(false);
  });
});

describe('planFrame and a follow-up', () => {
  const asked = specOf('Are you currently working as a CloudWorker?', 'radio', { optionLabels: ['Yes', 'No'],
    required: true });
  const optional = specOf('If you answered no to the question above, please explain', 'textarea');
  const required = specOf('If yes, how many months have you worked as a CloudWorker?', 'text', { required: true });
  const items = (out: ReturnType<typeof planOf>) => [...(out.ask?.drafts ?? []), ...(out.ask?.answers ?? [])];
  const asks = (out: ReturnType<typeof planOf>) => items(out).map((item) => item.key);
  /** The classifier's word on the follow-ups: no category it knows (so they would be asked of the answer route next). */
  const unknown = (specs: readonly FieldSpec[]) => new Map(specs.map((spec) =>
    [spec.key as string, { key: spec.key, category: null, why: 'unknown-field' as const }]));
  const ai: PlanAi = { verdicts: new Map(), classifications: unknown([optional, required]) };
  /** A follow-up's own words from TailorIT's AI: a textarea's as its draft (drafts.ts), a text box's as its answer. */
  const draftsOf = (more: Array<[FieldSpec, string]>) => new Map(more.filter(([spec]) => spec.kind === 'textarea')
    .map(([spec, text]): [string, DraftVerdict] => [spec.key, { key: spec.key, text, taskId: TASK }]));
  const answersOf = (more: Array<[FieldSpec, string]>) => more.filter(([spec]) => spec.kind !== 'textarea')
    .map(([spec, text]): [string, AnswerVerdict] => [spec.key, { key: spec.key, kind: 'text', text, basis: 'resume',
      taskId: TASK }]);
  /** The question above classified as nothing too, and answered: its option `index`. */
  const answeredAbove = (index: number, more: Array<[FieldSpec, string]> = []): PlanAi => ({ verdicts: new Map(),
    classifications: unknown([asked, optional, required]), drafts: draftsOf(more),
    answers: new Map<string, AnswerVerdict>([[asked.key, { key: asked.key, kind: 'choice',
      optionSetHash: asked.optionSetHash, index, labelHash: sha256Hex(index === 0 ? 'Yes' : 'No'), basis: 'resume',
      taskId: TASK }], ...answersOf(more)]) });

  it('never drafts or guesses one whose answer above is not the one it follows', () => {
    const no = planOf([{ ...asked, current: { kind: 'selected', labels: ['No'] } }, required], { ai });
    expect(asks(no)).not.toContain(required.key);
    // 2026-12-14 (the owner: after the profile's No, "If so, where would you be open to relocating?✱" is "N/A"): a
    // required one is "N/A", flagged, never asked or drafted (frame.ts planNotApplicableText).
    expect(fieldOf(no, required)).toMatchObject({ write: { value: { kind: 'text', text: 'N/A' },
      origin: { provenance: 'rule', ruleId: 'conditional.not-applicable-text' } },
    row: { status: 'flagged', reason: 'filled-low-confidence', needsUserAction: false } });
    const yes = planOf([{ ...asked, current: { kind: 'selected', labels: ['Yes'] } }, optional], { ai });
    expect(asks(yes)).not.toContain(optional.key);
    expect(fieldOf(yes, optional)).toMatchObject({ write: undefined, row: { status: 'skipped',
      reason: 'conditional-question', needsUserAction: false } });
  });

  it('leaves one for the person while the answer above is neither given nor asked', () => {
    const quiet = settingsWith({ llm: { ...DEFAULT_SETTINGS.llm, classify: false, drafts: false, answers: false } });
    for (const follow of [optional, required]) {
      const out = planOf([asked, follow], { ai, settings: quiet });
      expect(asks(out)).toEqual([]);
      expect(fieldOf(out, follow)).toMatchObject({ write: undefined, row: { reason: 'conditional-question' } });
    }
  });

  // 2026-12-11 (the owner: "if send the request at a once, maybe able to say `If so, describe it`"; "write all answer
  // without human as possible"): once the answer above is the one it follows, an optional one is asked as a required
  // one is; while TailorIT's AI is asked the answer above, the follow-up is asked with it, under the question above.
  it('asks one, optional or required, once the page shows the answer it follows', () => {
    const no = planOf([{ ...asked, current: { kind: 'selected', labels: ['No'] } }, optional], { ai });
    expect(asks(no)).toContain(optional.key);
    const yes = planOf([{ ...asked, current: { kind: 'selected', labels: ['Yes'] } }, required], { ai });
    expect(asks(yes)).toContain(required.key);
  });

  it('asks one with the answer above while TailorIT is asked that answer, naming the question it follows', () => {
    for (const follow of [optional, required]) {
      const out = planOf([asked, follow], { ai, oneRound: true });
      expect(asks(out)).toEqual(expect.arrayContaining([asked.key, follow.key]));
      expect(items(out).find((item) => item.key === follow.key)?.question)
        .toBe(`${follow.label} (this follows the question: "${asked.label}")`);
      expect(fieldOf(out, follow)).toMatchObject({ write: undefined, row: { reason: 'conditional-question' } });
      expect(out.awaiting).toContain(follow.key);
    }
  });

  it('writes its answer once the answer above is the one it follows, and never otherwise', () => {
    const out = planOf([asked, optional, required], { ai: answeredAbove(1, [[optional, 'I joined another team.'],
      [required, 'Eight']]) });
    expect(fieldOf(out, asked).write?.value).toMatchObject({ kind: 'option', cleanLabel: 'No' });
    expect(fieldOf(out, optional).write?.value).toEqual({ kind: 'text', text: 'I joined another team.' });
    // 2026-12-14: the required one, which follows the opposite answer, is "N/A", never its own answer.
    expect(fieldOf(out, required).write?.value).toEqual({ kind: 'text', text: 'N/A' });
    expect(out.awaiting).toEqual([]);
  });

  it('waits, still awaited, with its own answer in while the answer above is asked', () => {
    const early: PlanAi = { verdicts: new Map(), classifications: unknown([optional]),
      drafts: draftsOf([[optional, 'I joined another team.']]) };
    const out = planOf([asked, optional], { ai: early, oneRound: true });
    expect(asks(out)).toContain(asked.key);
    expect(asks(out)).not.toContain(optional.key);
    expect(fieldOf(out, optional)).toMatchObject({ write: undefined, row: { reason: 'conditional-question' } });
    expect(out.awaiting).toContain(optional.key);
  });

  it('plans the question above with it, for its answer alone, where a poll plans the follow-up only', () => {
    const out = planOf([asked, optional], { ai: answeredAbove(1, [[optional, 'I joined another team.']]),
      planKeys: [optional.key] });
    expect(out.writes.map((write) => write.key)).toEqual([optional.key]);
    expect(out.results.map((row) => row.key)).toEqual([optional.key]);
    expect(asks(out)).toEqual([]);
    expect(out.awaiting).toEqual([]);
  });

  it('reads the answer above from what the same plan writes into it', () => {
    // The profile answers a sponsorship Yes/No; its follow-up waits for "no".
    const sponsorship = specOf('Will you now or in the future require sponsorship for employment visa status?', 'radio',
      { optionLabels: ['Yes', 'No'], required: true });
    const why = specOf('If no, how many months is your current work authorization valid for?', 'text',
      { required: true });
    const both: PlanAi = { verdicts: new Map(), classifications: new Map([[why.key as string, { key: why.key,
      category: null, why: 'unknown-field' as const }]]) };
    const out = planOf([sponsorship, why], { ai: both });
    expect(fieldOf(out, sponsorship).write?.value).toMatchObject({ kind: 'option', cleanLabel: 'No' });
    // 2026-12-16 (§63, the owner: "you should answer them without AI"): what more a legal question asks for is the
    // person's, never TailorIT's AI's.
    expect(asks(out)).not.toContain(why.key);
    // The work history answers whether the person works now (Yes); its follow-up waits for "yes" and is asked.
    const employed = specOf('Are you currently employed?', 'radio', { optionLabels: ['Yes', 'No'], required: true });
    const which = specOf('If yes, which of our products have you used at work?', 'text', { required: true });
    const neutral: PlanAi = { verdicts: new Map(), classifications: new Map([[which.key as string, { key: which.key,
      category: null, why: 'unknown-field' as const }]]) };
    const next = planOf([employed, which], { ai: neutral });
    expect(fieldOf(next, employed).write?.value).toMatchObject({ kind: 'option', cleanLabel: 'Yes' });
    expect(asks(next)).toContain(which.key);
  });
});

describe('followUpLabel: a follow-up as TailorIT is asked it', () => {
  it('names the question it follows after its own words, never the answer given there', () => {
    expect(followUpLabel('If so, describe it', '  Have you owned\na production incident?  '))
      .toBe('If so, describe it (this follows the question: "Have you owned a production incident?")');
    expect(followUpLabel('If so, describe it', '')).toBe('If so, describe it');
    const long = followUpLabel('If yes, explain', 'x'.repeat(400));
    expect(long.startsWith('If yes, explain (this follows the question: "')).toBe(true);
    expect(long.length).toBeLessThan(400);
  });
});
