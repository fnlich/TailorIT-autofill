/*
 * 2026-12-09 (D2; the owner: "every element filled and the application completed end to end with no human, in every
 * case, including background tabs and unfocused windows"): the autofill engine's base typing (engine/src/fill/crawler/
 * utils/input.ts fillDefaultInputField, engine/README.md "Changes since v4.0") in a page without focus. Chrome sends such
 * a page no focus event, so React 17 and later, whose onBlur is the focusout its root hears, never heard the field
 * left: the engine now sends that focusout after its blur, where the blur sent none. A real React 19 input, in a page
 * made to behave as one without focus (focus.testkit.ts), and in this test page's own, which has its focus.
 */
import { createElement as h } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { loadFixture, removeFixtures } from './fixture.testkit';
import { withoutPageFocus } from './focus.testkit';

type FillDefaultInputField = (input: Element, value: string) => Promise<unknown>;

/** The engine's module, a page script the tools' typecheck does not read (a glob: Vite finds it before the tests run). */
const ENGINE = import.meta.glob(['../../engine/src/fill/crawler/utils/input.ts']);
async function engineFill(): Promise<FillDefaultInputField> {
  const load = ENGINE['../../engine/src/fill/crawler/utils/input.ts'];
  if (load === undefined) throw new Error('no engine module fill/crawler/utils/input');
  return (await load() as { fillDefaultInputField: FillDefaultInputField }).fillDefaultInputField;
}

const undo: Array<() => void> = [];

afterEach(() => {
  for (const each of undo.splice(0).reverse()) each();
  removeFixtures(document);
});

/** A React 19 text box in a fixture page, with the onBlur and onChange React hands it (`blurs`, `changes`). */
async function reactBox(withFocus: boolean) {
  const fixture = await loadFixture(document, '<!doctype html><body><div id="app"></div></body>');
  if (!withFocus) undo.push(withoutPageFocus(fixture));
  const blurs: string[] = [];
  const changes: string[] = [];
  const root: Root = createRoot(fixture.doc.getElementById('app')!);
  undo.push(() => root.unmount());
  flushSync(() => root.render(h('input', { id: 'city', defaultValue: '',
    onChange: (event: { target: HTMLInputElement }) => changes.push(event.target.value),
    onBlur: (event: { target: HTMLInputElement }) => blurs.push(event.target.value) })));
  return { input: fixture.doc.getElementById('city') as HTMLInputElement, blurs, changes };
}

describe("the engine's typing, heard as left in a page without focus", () => {
  it("has React's onBlur called once after the value, where Chrome sent no focus event", async () => {
    const fill = await engineFill();
    const box = await reactBox(false);
    await fill(box.input, 'Springfield');
    expect(box.changes).toEqual(['Springfield']);
    expect(box.blurs).toEqual(['Springfield']);
  });

  it("adds nothing in a page with focus: React's onBlur is called once, on Chrome's own focusout", async () => {
    const fill = await engineFill();
    const box = await reactBox(true);
    await fill(box.input, 'Springfield');
    expect(box.changes).toEqual(['Springfield']);
    expect(box.blurs).toEqual(['Springfield']);
  });
});
