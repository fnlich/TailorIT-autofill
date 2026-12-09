/*
 * The edits the engine's build makes to the reference's files as it bundles them (engine/build.mjs SOURCE_PATCHES),
 * engine/ref itself untouched: each made exactly once, and what each changes.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENGINE_REF, patchSource, SOURCE_PATCHES } from '../engine/build.mjs';

const PAYLOCITY = 'contents/sites/paylocity/operations.js';
const ANSWER = 'contents/methods/answer.js';

/** The patched source's `serializeRuleForRequest`, with the reference's helpers stood in for. */
function serializeRule(): (rule: Record<string, unknown>) => Record<string, unknown> {
  const source = patchSource(ANSWER, readFileSync(join(ENGINE_REF, ANSWER), 'utf8'));
  const start = source.indexOf('function serializeRuleForRequest(');
  const end = source.indexOf('\nfunction ', start + 1);
  expect(start).toBeGreaterThanOrEqual(0);
  const omit = (rule: Record<string, unknown>, ...keys: string[]) => Object.fromEntries(Object.entries(rule)
    .filter(([key]) => !keys.includes(key)));
  return new Function('_lodashEs', 'REQUEST_OMITTED_RULE_KEYS', '_fieldLabel', '_autofillOptions', 'isNumberInputRule',
    `${source.slice(start, end)}\nreturn serializeRuleForRequest;`)({ omit }, ['$checkboxs', '$input', '$label'],
    { formatFieldLabelForDisplay: (label: string) => label }, { withCheckboxTitleOption: (rule: unknown) => rule },
    () => false) as never;
}

/** The patched source's `typeCharacters`, run with the reference's delay answered at once. */
function typeCharacters(): (input: object, text: string, initial?: string) => Promise<void> {
  const source = patchSource(PAYLOCITY, readFileSync(join(ENGINE_REF, PAYLOCITY), 'utf8'));
  const start = source.indexOf('async function typeCharacters(');
  const end = source.indexOf('\nasync function ', start + 1);
  expect(start).toBeGreaterThanOrEqual(0);
  // The vendored function, as the bundle holds it.
  return new Function('_delay', 'KeyboardEvent', `${source.slice(start, end)}\nreturn typeCharacters;`)(
    { delay: async () => undefined }, class { constructor(readonly type: string) {} }) as never;
}

/** A box of `type` that records each value written to it and each key event. */
function box(type: string) {
  const writes: string[] = [];
  const keys: string[] = [];
  return { writes, keys, input: { type, set value(text: string) { writes.push(text); },
    dispatchEvent: (event: { type: string }) => void keys.push(event.type) } };
}

describe("the engine's edits to the reference's files", () => {
  it('names only files of engine/ref, each edit found exactly once', () => {
    for (const rel of Object.keys(SOURCE_PATCHES)) {
      const before = readFileSync(join(ENGINE_REF, rel), 'utf8');
      expect(patchSource(rel, before)).not.toBe(before);
    }
    expect(() => patchSource(PAYLOCITY, '')).toThrow(/exactly once/);
    const find = SOURCE_PATCHES[PAYLOCITY][0]!.find;
    expect(() => patchSource(PAYLOCITY, `${find}\n${find}`)).toThrow(/exactly once/);
    expect(patchSource('contents/sites/other.js', 'unchanged')).toBe('unchanged');
  });

  // 2026-12-08 (the owner's "can you make all select box work?"; UltiPro's radio groups, sent as checkbox rules).
  it("says in the request's copy of a rule when its boxes are radio buttons", () => {
    const serialize = serializeRule();
    const radios = [{ type: 'radio' }, { type: 'radio' }, { type: 'radio' }];
    expect(serialize({ type: 'checkbox', label: 'Highest level of education', options: ['A', 'B', 'C'],
      $checkboxs: radios })).toEqual({ type: 'checkbox', label: 'Highest level of education', options: ['A', 'B', 'C'],
      inputType: 'radio' });
    // Real boxes, a lone radio button, and a rule with no boxes say nothing.
    for (const $checkboxs of [[{ type: 'checkbox' }, { type: 'checkbox' }], [{ type: 'radio' }, { type: 'checkbox' }],
      [{ type: 'radio' }], undefined]) {
      expect(serialize({ type: 'checkbox', label: 'Q', options: ['A', 'B'], $checkboxs })).not.toHaveProperty('inputType');
    }
  });

  // 2026-12-07 (the owner's error page: 'The specified value "2" does not conform to the required format,
  // "yyyy-MM-dd"', from Paylocity's Available to Start).
  it("writes Paylocity's typed date to a date box whole, with every keystroke still sent", async () => {
    const type = typeCharacters();
    for (const kind of ['date', 'month', 'week', 'time', 'datetime-local']) {
      const date = box(kind);
      await type(date.input, '2026-12-14');
      expect(date.writes).toEqual(['2026-12-14']);
      expect(date.keys).toHaveLength(20);
    }
    // A text box still gets each part, as the reference typed it.
    const text = box('text');
    await type(text.input, '2026');
    expect(text.writes).toEqual(['2', '20', '202', '2026']);
    expect(text.keys).toHaveLength(8);
  });
});
