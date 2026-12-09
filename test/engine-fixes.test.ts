/*
 * Two fixes TailorIT made to the reference's fillers, each in the function it changes (engine/src; until v4.0 the
 * engine's build made them as it bundled the vendored files). Each function is read from its file and run with what
 * it calls stood in for.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const SRC = fileURLToPath(new URL('../engine/src', import.meta.url));
const ANSWER = 'fill/methods/answer.ts';
const PAYLOCITY = 'sites/paylocity/operations.ts';
/** The engine's constants module for the fill methods: plain data, loaded as the bundle loads it. */
const METHOD_CONSTANTS = '../engine/src/constants/fill/methods.ts';

/** The function `head` starts in `file` (up to the next top-level function), as JavaScript, given `scope` as the names
 *  it reads from its module. */
function functionOf<T>(file: string, head: string, scope: Record<string, unknown>): T {
  const source = readFileSync(join(SRC, file), 'utf8');
  const start = source.indexOf(head);
  expect(start).toBeGreaterThanOrEqual(0);
  const rest = source.slice(start + head.length).search(/\n(?:export )?(?:async )?function /);
  const text = source.slice(start, rest < 0 ? undefined : start + head.length + rest);
  const js = ts.transpileModule(text, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  const name = /function ([\w$]+)\(/.exec(head)?.[1] ?? '';
  return new Function(...Object.keys(scope), `${js}\nreturn ${name};`)(...Object.values(scope)) as T;
}

/** fill/methods/answer.ts serializeRuleForRequest, with lodash's omit and the reference's helpers stood in for. */
async function serializeRule(): Promise<(rule: Record<string, unknown>) => Record<string, unknown>> {
  const { REQUEST_OMITTED_RULE_KEYS } = await import(/* @vite-ignore */ METHOD_CONSTANTS) as
    { REQUEST_OMITTED_RULE_KEYS: string[] };
  const omit = (rule: Record<string, unknown>, ...keys: string[]) => Object.fromEntries(Object.entries(rule)
    .filter(([key]) => !keys.includes(key)));
  return functionOf(ANSWER, 'function serializeRuleForRequest(', { omit, REQUEST_OMITTED_RULE_KEYS,
    isNumberInputRule: () => false, formatFieldLabelForDisplay: (label: string) => label,
    withCheckboxTitleOption: (rule: unknown) => rule });
}

/** sites/paylocity/operations.ts typeCharacters, run with the reference's delay answered at once. */
function typeCharacters(): (input: object, text: string, initial?: string) => Promise<void> {
  return functionOf(PAYLOCITY, 'async function typeCharacters(', { delay: async () => undefined,
    KeyboardEvent: class { constructor(readonly type: string) {} } });
}

/** A box of `type` that records each value written to it and each key event. */
function box(type: string) {
  const writes: string[] = [];
  const keys: string[] = [];
  return { writes, keys, input: { type, set value(text: string) { writes.push(text); },
    dispatchEvent: (event: { type: string }) => void keys.push(event.type) } };
}

describe("TailorIT's fixes to the reference's fillers", () => {
  // 2026-12-08 (the owner's "can you make all select box work?"; UltiPro's radio groups, sent as checkbox rules).
  it("says in the request's copy of a rule when its boxes are radio buttons", async () => {
    const serialize = await serializeRule();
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
