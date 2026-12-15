import { describe, expect, it } from 'vitest';
import type { FieldKey } from '../core/types/field';
import type { FillResult } from '../core/types/fill';
import type { EngineProgress } from '../messaging/schemas';
import { engineViewRows, labelWords } from './engine-step';

const scanRow = (key: string, label: string, over: Partial<FillResult> = {}): FillResult => ({ key: key as FieldKey,
  label, kind: 'text', category: 'unknown', section: 'main', required: false, status: 'skipped', provenance: null,
  matcherStage: 'not-applicable', confidence: 0, reason: 'no-profile-value', wrote: false, verification: 'not-checked',
  needsUserAction: false, ...over });

const progress: EngineProgress = { fields: [{ label: 'First Name *', required: true }, { label: 'Phone', required: false },
  { label: 'Why us?', required: true }], filled: ['First Name', 'Why us?'], missing: ['Phone'], current: null, sections: [] };

describe("a step the engine filled, listed as the reference's panel listed it", () => {
  it('compares labels by their words, the required mark dropped', () => {
    expect(labelWords('First Name *')).toBe('first name');
    expect(labelWords('Email (required)')).toBe('email');
  });

  it("keeps the filler's labels and order, each linked to the scanned field it names", () => {
    const rows = [scanRow('main|first|text|a', 'First name', { required: true, status: 'filled', wrote: true }),
      scanRow('main|phone|tel|b', 'Phone', { kind: 'combobox' }), scanRow('main|other|text|c', 'Something else')];
    const view = engineViewRows(progress, rows, { live: false, guesses: ['Why us?'] });
    expect(view.rows.map((row) => [row.key, row.label, row.required, row.status])).toEqual([
      ['main|first|text|a', 'First Name', true, 'filled'],
      ['main|phone|tel|b', 'Phone', false, 'skipped'],
      ['engine|why-us', 'Why us?', true, 'filled'],
    ]);
    expect(view.rows[1]!.kind).toBe('combobox');
    expect(view.rows[2]).toMatchObject({ provenance: 'llm-answer', reason: 'ai-guess' });
  });

  it('shows a field filled once the page shows it answered, though the filler missed it', () => {
    const rows = [scanRow('main|phone|tel|b', 'Phone', { detail: { filledByYou: true } } as Partial<FillResult>)];
    const view = engineViewRows(progress, rows, { live: false });
    expect(view.rows.find((row) => row.label === 'Phone')).toMatchObject({ key: 'main|phone|tel|b',
      needsUserAction: false });
  });

  // 2026-12-14 (the owner's Paxos report): Ashby's filler lists a question under its title's first line, the scan
  // under the whole title; the page shows it answered "Yes", which the list showed as an empty circle.
  it("links a listed title's first line to the one field whose label starts with it", () => {
    const first = 'Due to the sensitive nature of our work at Paxos, we may conduct identity verification during the '
      + 'interview process. This may include validating government-issued identification and confirming candidate location.';
    const whole = `${first} Do you understand and consent to this process?`;
    const listed: EngineProgress = { fields: [{ label: `${first}`, required: true }, { label: 'Phone', required: false }],
      filled: [], missing: [first, 'Phone'], current: null, sections: [] };
    const yes = scanRow('main|paxos|radio|a', whole, { kind: 'radio', required: true, status: 'filled', wrote: true,
      provenance: 'profile', reason: 'ok', confidence: 1 });
    const view = engineViewRows(listed, [yes, scanRow('main|phone-number|tel|b', 'Phone number')], { live: false });
    expect(view.rows[0]).toMatchObject({ key: 'main|paxos|radio|a', label: first, status: 'filled', required: true });
    // A short label never links by its start ("Phone" is not "Phone number"), nor one two fields start with.
    expect(view.rows[1]!.key).toBe('engine|phone');
    const two = engineViewRows(listed, [yes, { ...yes, key: 'main|paxos|radio|b' as FieldKey }], { live: false });
    expect(two.rows[0]!.key.startsWith('engine|')).toBe(true);
  });

  // 2026-12-14 (the owner's AHEAD report, Lever): the filler lists a question of one box under the question, cut to
  // 300 characters ("… religion, or oth"); the scan names the box "I Acknowledge" and holds the question as its help.
  it("links a listed question, cut or whole, to the lone box whose help text it is", () => {
    const question = 'AHEAD will consider the contents of an uploaded resume or LinkedIn profile only insofar as it '
      + 'pertains to employment history, and any data that contains or could be a proxy for data that would indicate a '
      + 'person’s age, race, gender, disability status, veteran status, national origin, religion, or other protected '
      + 'characteristic will be disregarded✱';
    const box = scanRow('lever|form|i-acknowledge|none|0', 'I Acknowledge', { kind: 'checkbox', required: true,
      status: 'filled', wrote: true, provenance: 'profile', reason: 'ok', confidence: 1 });
    const listed = (label: string): EngineProgress => ({ fields: [{ label, required: true },
      { label: 'I Acknowledge', required: true }], filled: ['I Acknowledge'], missing: [label], current: null,
    sections: [] });
    const questions = new Map([[box.key as string, question]]);
    for (const label of [question.slice(0, 300), question]) {
      const view = engineViewRows(listed(label), [box], { live: false, questions });
      expect(view.rows[0]).toMatchObject({ key: box.key, status: 'filled', required: true });
      // The box's own label, listed after, keeps its engine state: the box is linked once.
      expect(view.rows[1]).toMatchObject({ label: 'I Acknowledge', status: 'filled' });
    }
    // Ticked by the person, neither listed as filled: both rows read the box, each under its own key.
    const person = engineViewRows({ ...listed(question), filled: [], missing: [question, 'I Acknowledge'] }, [box],
      { live: false, questions });
    expect(person.rows.map((row) => row.status)).toEqual(['filled', 'filled']);
    expect(person.rows[0]!.key).toBe(box.key);
    expect(new Set(person.rows.map((row) => row.key)).size).toBe(2);
    // Without the question, as before: the listed question links to nothing.
    expect(engineViewRows(listed(question), [box], { live: false }).rows[0]!.key.startsWith('engine|')).toBe(true);
  });

  it('lists what is still to come while the filler fills', () => {
    const view = engineViewRows({ ...progress, filled: [], missing: [], current: 'Phone' }, [], { live: true });
    expect(view.pending).toHaveLength(3);
    expect(view.current).toBe('engine|phone');
  });
});
