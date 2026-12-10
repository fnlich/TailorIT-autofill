/*
 * 2026-12-09 (D2; the owner: "every element filled and the application completed end to end with no human, in every
 * case, including background tabs and unfocused windows"): the page's focus, emulated while a run writes in a page that
 * has none (dom/patch-protocol.ts focusEmulation, dom/focus-emulation.ts holdPageFocus), on a fixture page made to
 * behave as Chrome makes a page with no focus (dom/focus.testkit.ts: it says it has none, and the browser's own focus
 * events never reach it, while the focus still moves):
 * - armed, a focus() or blur() that moved the focus gives the page blur and focusout, then focus and focusin, untrusted,
 *   each the other's relatedTarget; unarmed, nothing, as Chrome gives nothing;
 * - a page that has its focus hears the browser's own events and nothing more;
 * - the last release leaves the element the emulation focused, with its events, and puts the methods back as they were
 *   (a replacement the page made meanwhile kept);
 * - a hold asks the page's own world (focus.emulate) once the page has no focus, again when its window loses the focus
 *   and every FOCUS_RENEW_MS while it stands, and tells it the end (focus.release).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installPatches } from '../page/patches';
import { FOCUS_RENEW_MS, holdPageFocus } from './focus-emulation';
import { focusLog, withoutPageFocus } from './focus.testkit';
import { loadFixture, removeFixtures, type Fixture } from './fixture.testkit';
import { focusEmulation, PATCH_COMMAND } from './patch-protocol';

const undo: Array<() => void> = [];
afterEach(() => {
  for (const step of undo.splice(0).reverse()) step();
  vi.useRealTimers();
  removeFixtures(document);
});

async function page(): Promise<Fixture & { a: HTMLInputElement; b: HTMLInputElement }> {
  const fixture = await loadFixture(document, '<!doctype html><body><input id="a"><input id="b"></body>');
  return { ...fixture, a: fixture.doc.getElementById('a') as HTMLInputElement,
    b: fixture.doc.getElementById('b') as HTMLInputElement };
}

/** The ops the fixture's page patches are sent (the install's own probe left out). */
function opsSent(fixture: Fixture): string[] {
  const ops: string[] = [];
  fixture.doc.addEventListener(PATCH_COMMAND, (event) => {
    const op = (JSON.parse(String((event as CustomEvent<unknown>).detail)) as { op: string }).op;
    if (op.startsWith('focus.')) ops.push(op);
  }, true);
  return ops;
}

describe("a page with no focus, while a run's writes emulate it", () => {
  it('hears blur and focusout, then focus and focusin, for each move of its focus, and nothing while unarmed', async () => {
    const fixture = await page();
    undo.push(withoutPageFocus(fixture));
    const heard = focusLog(fixture);
    // As Chrome leaves a page with no focus: the focus moves, and nothing is heard.
    fixture.a.focus();
    expect(fixture.doc.activeElement).toBe(fixture.a);
    fixture.a.blur();
    expect(heard).toEqual([]);
    const emulation = focusEmulation(fixture.view);
    emulation.arm();
    fixture.a.focus();
    fixture.b.focus();
    fixture.b.blur();
    expect(heard).toEqual(['focus:a', 'focusin:a', 'blur:a>b', 'focusout:a>b', 'focus:b>a', 'focusin:b>a', 'blur:b',
      'focusout:b']);
    // A focus() that moves nothing (the element holds it already) gives nothing.
    fixture.a.focus();
    heard.length = 0;
    fixture.a.focus();
    expect(heard).toEqual([]);
    emulation.release();
  });

  it('leaves the element it focused, with its events, at the last release, and puts focus() and blur() back', async () => {
    const fixture = await page();
    undo.push(withoutPageFocus(fixture));
    const { focus, blur } = fixture.view.HTMLElement.prototype;
    const svgFocus = fixture.view.SVGElement.prototype.focus;
    const emulation = focusEmulation(fixture.view);
    emulation.arm();
    emulation.arm();
    expect(fixture.view.HTMLElement.prototype.focus).not.toBe(focus);
    expect(fixture.view.SVGElement.prototype.focus).not.toBe(svgFocus);
    fixture.a.focus();
    const heard = focusLog(fixture);
    emulation.release();
    expect(emulation.armed).toBe(true);
    expect(fixture.doc.activeElement).toBe(fixture.a);
    expect(heard).toEqual([]);
    emulation.release();
    expect(heard).toEqual(['blur:a', 'focusout:a']);
    expect(fixture.doc.activeElement).toBe(fixture.doc.body);
    expect(fixture.view.HTMLElement.prototype.focus).toBe(focus);
    expect(fixture.view.HTMLElement.prototype.blur).toBe(blur);
    expect(fixture.view.SVGElement.prototype.focus).toBe(svgFocus);
    emulation.release();
    expect(emulation.armed).toBe(false);
  });

  it('keeps a focus() the page put in place while armed', async () => {
    const fixture = await page();
    const emulation = focusEmulation(fixture.view);
    emulation.arm();
    const pages = function focus(this: HTMLElement) {
      return undefined;
    };
    fixture.view.HTMLElement.prototype.focus = pages;
    emulation.release();
    expect(fixture.view.HTMLElement.prototype.focus).toBe(pages);
  });
});

describe('a page that has its focus, while armed', () => {
  it("hears the browser's own events and nothing more", async () => {
    const fixture = await page();
    const heard = focusLog(fixture);
    const emulation = focusEmulation(fixture.view);
    emulation.arm();
    fixture.a.focus();
    fixture.b.focus();
    expect(heard).toEqual(['focus:a!', 'focusin:a!', 'blur:a>b!', 'focusout:a>b!', 'focus:b>a!', 'focusin:b>a!']);
    emulation.release();
    expect(fixture.doc.activeElement).toBe(fixture.b);
  });
});

describe('holdPageFocus', () => {
  it("emulates the run's own calls, asks the page's own world while the page has no focus, and tells it the end",
    async () => {
      const fixture = await page();
      const ops = opsSent(fixture);
      undo.push(installPatches(fixture.doc));
      undo.push(withoutPageFocus(fixture));
      const { focus } = fixture.view.HTMLElement.prototype;
      const heard = focusLog(fixture);
      const release = holdPageFocus(fixture.doc);
      expect(ops).toEqual(['focus.emulate']);
      fixture.a.focus();
      // Once, though both worlds are armed (in this test they are one world).
      expect(heard).toEqual(['focus:a', 'focusin:a']);
      const inner = holdPageFocus(fixture.doc);
      inner();
      inner();
      expect(ops).toEqual(['focus.emulate']);
      release();
      expect(ops).toEqual(['focus.emulate', 'focus.release']);
      expect(heard).toEqual(['focus:a', 'focusin:a', 'blur:a', 'focusout:a']);
      expect(fixture.view.HTMLElement.prototype.focus).toBe(focus);
      release();
      expect(ops).toEqual(['focus.emulate', 'focus.release']);
    });

  it("asks the page's own world only once the page has no focus: when its window loses it, then every renewal",
    async () => {
      const fixture = await page();
      const ops = opsSent(fixture);
      undo.push(installPatches(fixture.doc));
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      const proto = fixture.view.Document.prototype;
      const own = Object.getOwnPropertyDescriptor(proto, 'hasFocus')!;
      let has = true;
      Object.defineProperty(proto, 'hasFocus', { configurable: true, writable: true, value: () => has });
      undo.push(() => Object.defineProperty(proto, 'hasFocus', own));
      const release = holdPageFocus(fixture.doc);
      expect(ops).toEqual([]);
      vi.advanceTimersByTime(FOCUS_RENEW_MS);
      expect(ops).toEqual([]);
      has = false;
      fixture.view.dispatchEvent(new fixture.view.FocusEvent('blur'));
      expect(ops).toEqual(['focus.emulate']);
      // Renewed while the hold stands, whatever the page's focus by then.
      has = true;
      vi.advanceTimersByTime(FOCUS_RENEW_MS);
      expect(ops).toEqual(['focus.emulate', 'focus.emulate']);
      release();
      vi.advanceTimersByTime(FOCUS_RENEW_MS * 3);
      expect(ops).toEqual(['focus.emulate', 'focus.emulate', 'focus.release']);
    });

  it("asks nothing where the page's world holds no patches, and still emulates the run's own calls", async () => {
    const fixture = await page();
    const ops = opsSent(fixture);
    undo.push(withoutPageFocus(fixture));
    const heard = focusLog(fixture);
    const release = holdPageFocus(fixture.doc);
    fixture.b.focus();
    release();
    expect(heard).toEqual(['focus:b', 'focusin:b', 'blur:b', 'focusout:b']);
    // Asked, unanswered (no patches here), and never told an end it did not take.
    expect(ops).toEqual(['focus.emulate']);
  });
});
