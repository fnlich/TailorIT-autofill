/*
 * 2026-12-09 (D2; the owner: "every element filled and the application completed end to end with no human, in every
 * case, including background tabs and unfocused windows"): pass.ts awaitDependents in a hidden document (a background
 * tab, a window minimized or covered), where a page's own timers wake once a second, so a dependent's list loads later:
 * its wait is longer there (thresholds.ts capFor), up to capFor(DEPENDENT_WAIT_CAP_MS). The page of
 * jr6-depends.browser.test.ts (Country, then the State list its change reloads, as iCIMS's does), whose reload here comes
 * past the shown cap of 8 s, run by the content runtime with the generic adapter and the platform packages' dependsOn,
 * the real planner and the golden profile behind the fake worker. The document is hidden as D2's tests hide one
 * (dom/widgets/widgets-hidden.browser.test.ts): its visibilityState says so; this test page's own timers run on.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { genericAdapter } from '../adapters/generic';
import type { Adapter } from '../adapters/types';
import { DEFAULT_SETTINGS } from '../core/types/settings';
import { loadFixture, removeFixtures } from '../dom/fixture.testkit';
import { capFor, DEPENDENT_WAIT_CAP_MS } from '../dom/thresholds';
import { createFakeWorker, testVocab } from './content.testkit';
import { startContentRuntime, type ContentRuntime } from './runtime';

const HREF = 'https://careers.example.org/apply/hidden-depends';
/** State's list reloads this long after Country changes: past the shown cap, within the hidden one. */
const RELOAD_MS = DEPENDENT_WAIT_CAP_MS + 1_000;

/** State (drawn first), then Country, whose change marks State busy and, RELOAD_MS later, reloads its list (the answer
 *  it held lost: window.__resets). window.__order: each change, in order. */
const PAGE = `<!doctype html><html><head><title>Apply</title></head><body>
<form id="app" action="about:blank">
  <p><label for="state">State</label>
    <select id="state" name="state"><option value="">Select a state</option><option>Alabama</option><option>Texas</option>
    </select></p>
  <p><label for="country">Country</label>
    <select id="country" name="country"><option value="">Select a country</option><option>Canada</option>
      <option>United States</option></select></p>
</form>
<script>
  window.__order = [];
  window.__resets = 0;
  const LISTS = { 'Canada': ['Ontario', 'Quebec'], 'United States': ['Alabama', 'Texas'] };
  const state = document.getElementById('state');
  const country = document.getElementById('country');
  country.addEventListener('change', () => {
    window.__order.push('country:' + country.value);
    state.setAttribute('aria-busy', 'true');
    setTimeout(() => {
      if (state.value !== '') window.__resets += 1;
      state.replaceChildren(new Option('Select a state', ''), ...(LISTS[country.value] || []).map((name) => new Option(name)));
      state.removeAttribute('aria-busy');
    }, ${RELOAD_MS});
  });
  state.addEventListener('change', () => { window.__order.push('state:' + state.value); });
</script></body></html>`;

/** The generic adapter with the platform packages' rule: State is reset by Country's write (Adapter.dependsOn). */
function dependsAdapter(doc: Document): Adapter {
  return { ...genericAdapter, dependsOn: (control: Element) => (control.id === 'state' ? doc.getElementById('country')
    : null) };
}

beforeAll(() => testVocab());
const runtimes: ContentRuntime[] = [];
afterEach(() => {
  for (const runtime of runtimes.splice(0)) runtime.stop();
  removeFixtures(document);
});

describe("a dependent's wait in a hidden document (pass.ts awaitDependents)", () => {
  it("waits past the shown cap for State's list, and writes State once, after the reload, never lost to it", async () => {
    const fixture = await loadFixture(document, PAGE, { width: 1100, height: 900 });
    const doc = fixture.doc;
    Object.defineProperty(doc, 'visibilityState', { configurable: true, get: () => 'hidden' });
    expect(capFor(DEPENDENT_WAIT_CAP_MS, doc)).toBeGreaterThan(RELOAD_MS + 1_000);
    const worker = createFakeWorker({ settings: DEFAULT_SETTINGS });
    const runtime = await startContentRuntime(worker.platform, doc, { href: () => HREF, isTop: true,
      adapters: () => [dependsAdapter(doc)], settle: { quietMs: 40 } });
    runtimes.push(runtime);
    await runtime.fill();
    await vi.waitFor(() => expect(runtime.run?.ended).toBeDefined(), { timeout: 40_000 });
    const view = fixture.view as unknown as { __order: string[]; __resets: number };
    expect(view.__order).toEqual(['country:United States', 'state:Texas']);
    expect(view.__resets).toBe(0);
    expect((doc.getElementById('state') as HTMLSelectElement).value).toBe('Texas');
    const rows = new Map(worker.reports.at(-1)!.fields.map((row) => [row.label, row] as const));
    expect(rows.get('State')).toMatchObject({ status: 'verified', wrote: true });
  }, 60_000);
});
