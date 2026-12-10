/*
 * 2026-12-09 (D2; the owner: "every element filled and the application completed end to end with no human, in every
 * case, including background tabs and unfocused windows"): a widget's waits in a hidden document, where the page's own
 * timers (a search's debounce, a list's load) wake once a second, are longer (thresholds.ts capFor): a page that
 * answers an action 2.5 s after it, past the shown cap of 2 s, is heard while hidden. And a declared focus activation
 * goes with its focusin, which React 17 and later hear as onFocus.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { loadFixture, removeFixtures, type Fixture } from '../fixture.testkit';
import { capFor, HIDDEN_CAP_MIN_EXTRA_MS, OPTIONS_CAP_MS, WIDGET_CAP_MS } from '../thresholds';
import type { WidgetTarget } from '../types';
import { activate, afterAction } from './interact';

afterEach(() => removeFixtures(document));

/** A widget whose busy sign the page clears `ms` after `answerAfter` is called. */
async function slowWidget(): Promise<{ fixture: Fixture; widget: WidgetTarget; root: Element; answerAfter(ms: number): void }> {
  const fixture = await loadFixture(document, `<!doctype html><body><form id="f"><div id="box" role="combobox"
    aria-expanded="false" style="width:200px;height:30px">Choose<span id="busy" aria-busy="true"
    style="display:inline-block;width:20px;height:20px">...</span></div></form>
    <script>window.answerAfter = (ms) => setTimeout(() => document.getElementById('busy').removeAttribute('aria-busy'), ms);
    </script></body>`);
  const box = fixture.doc.getElementById('box')!;
  const widget: WidgetTarget = { kind: 'combobox', element: box, input: null, opener: box as HTMLElement, members: [],
    activation: [], declared: false };
  return { fixture, widget, root: fixture.doc.getElementById('f')!,
    answerAfter: (ms) => (fixture.view as unknown as { answerAfter(ms: number): void }).answerAfter(ms) };
}

describe("a widget's caps in a hidden document", () => {
  it('are max(3 × cap, cap + 3 s) while hidden, and the cap itself while shown', () => {
    expect(capFor(WIDGET_CAP_MS, { visibilityState: 'hidden' } as Document)).toBe(WIDGET_CAP_MS * 3);
    expect(capFor(OPTIONS_CAP_MS, { visibilityState: 'hidden' } as Document)).toBe(OPTIONS_CAP_MS * 3);
    expect(capFor(500, { visibilityState: 'hidden' } as Document)).toBe(500 + HIDDEN_CAP_MIN_EXTRA_MS);
    expect(capFor(WIDGET_CAP_MS, { visibilityState: 'visible' } as Document)).toBe(WIDGET_CAP_MS);
    expect(capFor(WIDGET_CAP_MS, null)).toBe(WIDGET_CAP_MS);
  });

  it("hears a page that answers past the shown cap while the tab is hidden; not while it is shown", async () => {
    const shown = await slowWidget();
    shown.answerAfter(WIDGET_CAP_MS + 500);
    expect(await afterAction(shown.widget, { adapter: null, root: shown.root })).toEqual({ mutated: false,
      aborted: false });
    const hidden = await slowWidget();
    Object.defineProperty(hidden.fixture.doc, 'visibilityState', { configurable: true, get: () => 'hidden' });
    hidden.answerAfter(WIDGET_CAP_MS + 500);
    expect(await afterAction(hidden.widget, { adapter: null, root: hidden.root })).toEqual({ mutated: true,
      aborted: false });
  }, 15_000);
});

describe('a declared focus activation', () => {
  it('goes with its focusin, which bubbles to a React root, and focuses nothing', async () => {
    const { fixture, widget, root } = await slowWidget();
    const heard: string[] = [];
    for (const type of ['focus', 'focusin', 'click', 'mousedown']) {
      root.addEventListener(type, (event) => heard.push(`${type}${event.isTrusted ? '!' : ''}`), true);
    }
    const bubbled: string[] = [];
    root.addEventListener('focusin', () => bubbled.push('focusin'));
    expect(activate({ ...widget, activation: ['focus'] }, { adapter: null, root })).toBe(true);
    expect(heard).toEqual(['focus', 'focusin']);
    expect(bubbled).toEqual(['focusin']);
    expect(fixture.doc.activeElement).toBe(fixture.doc.body);
  });
});
