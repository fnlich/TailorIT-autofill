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

  it('lists what is still to come while the filler fills', () => {
    const view = engineViewRows({ ...progress, filled: [], missing: [], current: 'Phone' }, [], { live: true });
    expect(view.pending).toHaveLength(3);
    expect(view.current).toBe('engine|phone');
  });
});
