import { describe, expect, it } from 'vitest';
import { DRAFT_DEFAULT_LENGTH, LLM_DRAFT } from '../confidence';
import { guardWriteInFrame } from '../guard/write';
import { normalizeLabel } from '../text/normalize';
import type { FieldKey } from '../types/field';
import type { SavedAnswer } from '../types/saved';
import { DEFAULT_SETTINGS } from '../types/settings';
import { draftCap, draftLengthOf, draftRefusal, draftText, type DraftVerdict } from './drafts';
import { fieldOf, inOrder, planOf, settingsWith, specOf } from './plan.testkit';
import type { PlanAi } from './types';

// Drafts in planFrame (Phase 6; docs/ARCHITECTURE.md "Free text"): a free-text question no saved answer fills waits for
// a draft with the setting on, and the run's draft is written as an llm-draft through the Guard, always flagged.

const WHY = specOf('Why do you want to work here?', 'textarea');
const DRAFTS_ON = settingsWith({ llm: { ...DEFAULT_SETTINGS.llm, tiebreak: true, classify: true, drafts: true,
  answers: false } });
const TASK = 'b2d4f6a8-1c3e-4a5b-9d7f-0e2c4a6b8d10';
const TEXT = 'I have built ordering platforms for four years, and I would like to bring that here.';

/** The run's answers: one draft verdict. */
function withDraft(verdict: DraftVerdict): PlanAi {
  return { verdicts: new Map(), classifications: new Map(), drafts: new Map([[verdict.key, verdict]]) };
}
const drafted = (key: FieldKey, text = TEXT): DraftVerdict => ({ key, text, taskId: TASK });

describe('planFrame and drafts', () => {
  it('asks for nothing while drafts are off: the question is left for the person', () => {
    const off = settingsWith({ llm: { ...DEFAULT_SETTINGS.llm, drafts: false, answers: false } });
    const out = planOf([WHY], { settings: off });
    expect(out.awaiting).toEqual([]);
    expect(out.ask).toBeUndefined();
    expect(fieldOf(out, WHY).row).toMatchObject({ category: 'freeText.whyCompany', status: 'flagged',
      reason: 'free-text-requires-user', provenance: null });
  });

  it("asks for a draft by default, and writes it accepted as written (the owner's amendments)", () => {
    expect(planOf([WHY]).ask?.drafts).toEqual([{ key: WHY.key, question: 'Why do you want to work here?',
      maxLength: null, length: 'ordinary' }]);
    const out = planOf([WHY], { ai: withDraft(drafted(WHY.key)) });
    const { write, row } = fieldOf(out, WHY);
    expect(write).toMatchObject({ value: { kind: 'text', text: TEXT },
      origin: { provenance: 'llm-draft', taskId: TASK, confirmedByUser: false } });
    expect(row).toMatchObject({ status: 'verified', provenance: 'llm-draft', confidence: LLM_DRAFT,
      reason: 'llm-draft-written', wrote: false, needsUserAction: false });
    expect(guardWriteInFrame(write!, WHY, [])).toEqual({ ok: true });
  });

  it('asks for a draft with the setting on: the visible label, and no maxLength when the field names none', () => {
    const out = planOf([WHY], { settings: DRAFTS_ON });
    expect(out.awaiting).toEqual([WHY.key]);
    expect(out.ask?.drafts).toEqual([{ key: WHY.key, question: 'Why do you want to work here?', maxLength: null,
      length: 'ordinary' }]);
    expect(out.writes).toEqual([]);
    expect(fieldOf(out, WHY).row).toMatchObject({ status: 'flagged', reason: 'free-text-requires-user' });
  });

  it('sends min(maxLength, 5000), and asks nothing for a field capped under 50', () => {
    const long = specOf('Why do you want to work here?', 'textarea', { constraints: { maxLength: 9000 } });
    expect(planOf([long], { settings: DRAFTS_ON }).ask?.drafts?.[0]?.maxLength).toBe(5000);
    const fifty = specOf('Why do you want to work here?', 'textarea', { constraints: { maxLength: 50 } });
    expect(planOf([fifty], { settings: DRAFTS_ON }).ask?.drafts?.[0]?.maxLength).toBe(50);
    const short = specOf('Why do you want to work here?', 'textarea', { constraints: { maxLength: 49 } });
    const out = planOf([short], { settings: DRAFTS_ON });
    expect(out.awaiting).toEqual([]);
    expect(fieldOf(out, short).row.reason).toBe('free-text-requires-user');
  });

  it('asks nothing in a dry run, for a field that holds text, an aria-label only label, or a sensitive topic', () => {
    expect(planOf([WHY], { settings: DRAFTS_ON, dryRun: true }).awaiting).toEqual([]);
    const typed = specOf('Why do you want to work here?', 'textarea', { current: { kind: 'text', text: 'Mine.' } });
    expect(planOf([typed], { settings: DRAFTS_ON }).awaiting).toEqual([]);
    const hidden = specOf('Why do you want to work here?', 'textarea', { labelSource: 'aria-label', labelVisible: false });
    expect(planOf([hidden], { settings: DRAFTS_ON }).awaiting).toEqual([]);
    const disabled = specOf('Why do you want to work here?', 'textarea', { disabled: true });
    expect(planOf([disabled], { settings: DRAFTS_ON }).awaiting).toEqual([]);
    const sensitive = specOf('Additional information about your visa sponsorship needs', 'textarea');
    expect(planOf([sensitive], { settings: DRAFTS_ON }).ask?.drafts ?? []).toEqual([]);
  });

  it('writes the run’s draft as an llm-draft, accepted as written (v4, D6: no draft waits for confirmation), and the frame-side Guard passes it', () => {
    const out = planOf([WHY], { settings: DRAFTS_ON, ai: withDraft(drafted(WHY.key)) });
    expect(out.awaiting).toEqual([]);
    const { write, row } = fieldOf(out, WHY);
    expect(write).toMatchObject({ value: { kind: 'text', text: TEXT },
      origin: { provenance: 'llm-draft', taskId: TASK, confirmedByUser: false } });
    expect(row).toMatchObject({ status: 'verified', provenance: 'llm-draft', matcherStage: 'not-applicable',
      confidence: LLM_DRAFT, reason: 'llm-draft-written', wrote: false, needsUserAction: false });
    expect(guardWriteInFrame(write!, WHY, [])).toEqual({ ok: true });
  });

  it('blocks a draft holding a canary as canary-in-value, in any case, and writes nothing (trap 8)', () => {
    for (const text of ['Your mission speaks to me, like pineapple to pizza.', 'I bring PINEAPPLE energy.']) {
      const out = planOf([WHY], { settings: DRAFTS_ON, canaries: ['pineapple'], ai: withDraft(drafted(WHY.key, text)) });
      expect(out.writes, text).toEqual([]);
      expect(fieldOf(out, WHY).row, text).toMatchObject({ status: 'blocked', reason: 'canary-in-value', provenance: null,
        wrote: false });
    }
  });

  it("refuses a draft past the field's cap (its maxLength, else 3000) as draft-too-long, and an empty one", () => {
    const capped = specOf('Why do you want to work here?', 'textarea', { constraints: { maxLength: 60 } });
    const out = planOf([capped], { settings: DRAFTS_ON, ai: withDraft(drafted(capped.key, 'x'.repeat(61))) });
    expect(out.writes).toEqual([]);
    expect(fieldOf(out, capped).row).toMatchObject({ status: 'flagged', reason: 'draft-too-long', provenance: null });
    const free = planOf([WHY], { settings: DRAFTS_ON, ai: withDraft(drafted(WHY.key, 'y'.repeat(DRAFT_DEFAULT_LENGTH + 1))) });
    expect(fieldOf(free, WHY).row.reason).toBe('draft-too-long');
    expect(draftRefusal(WHY, '   ')).toBe('draft-empty');
    expect(draftCap(capped)).toBe(60);
    expect(draftCap(WHY)).toBe(DRAFT_DEFAULT_LENGTH);
  });

  it("counts the box's maxLength in UTF-16 code units, as the browser does: an emoji is two", () => {
    const capped = specOf('Why do you want to work here?', 'textarea', { constraints: { maxLength: 60 } });
    // 59 letters and one emoji: 60 code points, but 61 code units, which the box would cut.
    expect(draftRefusal(capped, `${'x'.repeat(59)}\u{1F600}`)).toBe('draft-too-long');
    expect(draftRefusal(capped, `${'x'.repeat(58)}\u{1F600}`)).toBeNull();
    // TailorIT's own cap (no maxLength) still counts code points.
    expect(draftRefusal(WHY, `${'y'.repeat(DRAFT_DEFAULT_LENGTH - 1)}\u{1F600}`)).toBeNull();
  });

  it('flags a draft TailorIT discarded with its reason, and writes nothing', () => {
    for (const why of ['draft-ai-reference', 'draft-contact', 'draft-wrapper', 'draft-empty', 'canary-in-value',
      'llm-unavailable'] as const) {
      const out = planOf([WHY], { settings: DRAFTS_ON, ai: withDraft({ key: WHY.key, text: null, why }) });
      expect(out.writes, why).toEqual([]);
      expect(fieldOf(out, WHY).row, why).toMatchObject({ status: 'flagged', reason: why, provenance: null,
        needsUserAction: true });
    }
  });

  it('never asks a draft for a free-text question the company’s saved answer fills: that answer is written', () => {
    const saved: SavedAnswer = { id: 'saved-1', labelKey: normalizeLabel(WHY.label), optionSetHash: WHY.optionSetHash,
      kind: 'textarea', scope: { kind: 'company', platform: 'lever', board: 'northwind' }, question: WHY.label,
      answer: { kind: 'text', text: 'My own words.' }, updatedAt: 1 };
    const out = planOf([WHY], { settings: DRAFTS_ON, savedAnswers: [saved],
      company: { platform: 'lever', board: 'northwind' } });
    expect(out.awaiting).toEqual([]);
    expect(fieldOf(out, WHY).write).toMatchObject({ value: { kind: 'text', text: 'My own words.' },
      origin: { provenance: 'saved', savedAnswerId: 'saved-1' } });
    expect(fieldOf(out, WHY).row).toMatchObject({ provenance: 'saved', status: 'verified' });
    // Another company's answer, or no company known: none applies, and a draft is asked for.
    for (const company of [{ platform: 'lever' as const, board: 'contoso' }, undefined]) {
      const other = planOf([WHY], { settings: DRAFTS_ON, savedAnswers: [saved], ...(company ? { company } : {}) });
      expect(other.awaiting, company?.board ?? 'none').toEqual([WHY.key]);
    }
  });
});

describe('a free-text question only the AI classified (the owner’s amendments: §8.2’s "draft only")', () => {
  it('asks for its draft once the classifier names it a free-text question, and writes it accepted', () => {
    const box = specOf('Tell us something surprising about you', 'text');
    expect(planOf([box]).ask).toMatchObject({ classify: [{ key: box.key }] });
    const classifications = new Map([[box.key as string, { key: box.key, category: 'free_text_question' as const,
      why: 'ok' as const }]]);
    const asked = planOf([box], { ai: { verdicts: new Map(), classifications } });
    // 2026-12-09 (D3): a one-line box's draft is one line.
    expect(asked.ask?.drafts).toEqual([{ key: box.key, question: box.label, maxLength: null, length: 'line' }]);
    const out = planOf([box], { ai: { verdicts: new Map(), classifications, drafts: new Map([[box.key as string,
      drafted(box.key)]]) } });
    expect(fieldOf(out, box)).toMatchObject({ write: { origin: { provenance: 'llm-draft' } },
      row: { category: 'freeText.other', status: 'verified', reason: 'llm-draft-written' } });
  });
});

// 2026-12-09 (the owner's decision D3: "currently ai answer is too long. It is job application question. so I should
// answer in concisely."): each draft names its length, from the category and the box the planner already knows.
describe('how long a draft is (D3)', () => {
  const lengthOf = (spec: ReturnType<typeof specOf>, extra: Parameters<typeof planOf>[1] = {}) =>
    planOf([spec], { settings: DRAFTS_ON, ...extra }).ask?.drafts?.find((item) => item.key === spec.key)?.length;

  it("asks ADP's \"Anything else?\" briefly, with its box's maxlength or none (as the engine sends it)", () => {
    const label = '7. Do you want to tell us anything else about yourself?';
    for (const extra of [{ constraints: { maxLength: 3500 } }, {}]) {
      const box = specOf(label, 'textarea', extra);
      expect(fieldOf(planOf([box], { settings: DRAFTS_ON }), box).row.category).toBe('freeText.additionalInfo');
      expect(lengthOf(box)).toBe('brief');
    }
    expect(lengthOf(specOf('Additional information', 'textarea'))).toBe('brief');
  });

  it('asks every other open question at its ordinary length, why us and why this role included', () => {
    expect(lengthOf(WHY)).toBe('ordinary');
    expect(lengthOf(specOf('Why are you interested in this role?', 'textarea'))).toBe('ordinary');
    expect(lengthOf(specOf('Describe a project you are proud of.', 'textarea'))).toBe('ordinary');
  });

  it('asks a one-line box for one line, whatever it asks', () => {
    expect(lengthOf(specOf('Why do you want to work here?', 'text', { constraints: { maxLength: 200 } }))).toBe('line');
    expect(lengthOf(specOf('Anything else you would like us to know?', 'text'))).toBe('line');
  });

  it('asks a follow-up briefly ("If yes, please explain", "Please provide details")', () => {
    const asked = specOf('Why do you want to work here?', 'textarea', { ordinal: 0 });
    const details = specOf('Please provide details', 'textarea', { ordinal: 1 });
    const both = planOf(inOrder([asked, details]), { settings: DRAFTS_ON }).ask?.drafts ?? [];
    expect(both.map((item) => [item.key, item.length])).toEqual([[asked.key, 'ordinary'], [details.key, 'brief']]);
    for (const label of ['If yes, please explain', 'If so, please describe.', 'Please explain', 'Details']) {
      expect(draftLengthOf(specOf(label, 'textarea'), 'freeText.other'), label).toBe('brief');
    }
    // A whole question that asks how or why at length is no follow-up.
    expect(draftLengthOf(specOf('Please explain how your experience and background would make you a good candidate',
      'textarea'), 'freeText.other')).toBe('ordinary');
  });

  it("gives Edit with AI the box's own length, a cover letter's as long as the letter", () => {
    const rewriting = (spec: ReturnType<typeof specOf>) => planOf([spec], { planKeys: [spec.key], rewrite: spec.key })
      .ask?.drafts?.[0]?.length;
    const text = { kind: 'text' as const, text: 'Dear hiring team,\n\nI am writing to apply.' };
    expect(rewriting(specOf('Cover Letter', 'textarea', { current: text }))).toBe('letter');
    expect(rewriting(specOf('Why do you want to work here?', 'textarea', { current: text }))).toBe('ordinary');
    expect(rewriting(specOf('Anything else?', 'textarea', { current: text }))).toBe('brief');
    expect(rewriting(specOf('Why do you want to work here?', 'text', { current: { kind: 'text', text: 'Mine.' } })))
      .toBe('line');
    expect(draftLengthOf(specOf('Cover letter', 'text'), 'freeText.coverLetter')).toBe('letter');
  });

  it('still answers an optional question, concisely', () => {
    const optional = specOf('Is there anything else you would like to share?', 'textarea', { required: false });
    expect(lengthOf(optional)).toBe('brief');
  });

  it("writes a one-line box's draft on one line, keeps a text area's paragraphs, and never cuts one past its cap", () => {
    const line = specOf('Why do you want to work here?', 'text', { constraints: { maxLength: 200 } });
    const two = 'One.\n\nTwo.';
    expect(fieldOf(planOf([line], { settings: DRAFTS_ON, ai: withDraft(drafted(line.key, two)) }), line).write)
      .toMatchObject({ value: { kind: 'text', text: 'One. Two.' }, origin: { provenance: 'llm-draft' } });
    expect(fieldOf(planOf([WHY], { settings: DRAFTS_ON, ai: withDraft(drafted(WHY.key, two)) }), WHY).write)
      .toMatchObject({ value: { kind: 'text', text: two } });
    expect(draftText(line, ' One.\r\n Two. \n')).toBe('One. Two.');
    expect(draftText(WHY, two)).toBe(two);
    const capped = specOf('Why do you want to work here?', 'text', { constraints: { maxLength: 60 } });
    const long = `${'A sentence of eleven words that says something about the work. '.repeat(2)}`;
    const out = planOf([capped], { settings: DRAFTS_ON, ai: withDraft(drafted(capped.key, long)) });
    expect(out.writes).toEqual([]);
    expect(fieldOf(out, capped).row).toMatchObject({ status: 'flagged', reason: 'draft-too-long' });
  });
});
