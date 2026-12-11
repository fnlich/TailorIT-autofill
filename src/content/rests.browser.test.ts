/*
 * 2026-12-10 (wave 2 F3, "rests, resumes and the person's own actions"): a run that rests for its Next under Next mode
 * Auto, and what the person does meanwhile.
 * - The owner's D10: "When the person fills the last missing required field while the run waits, Next is pressed (Next
 *   = Auto)": their committed answer (a change, a click) is read (orchestrator.ts answerAtRest, recheckNow with the
 *   step's counts read now), never a half-typed one (typingNow), and never behind their own press of Next
 *   (transition.ts: once their Next is heard in the wait, it is theirs).
 * The 4-step wizard (fixtures/synthetic/wizard-4-step) through the real content runtime and the fake worker; a trusted
 * click or key press (userEvent) is the person's. Made-up pages and values only.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi, type MockInstance } from 'vitest';
import { userEvent } from 'vitest/browser';
import html from '../../fixtures/synthetic/wizard-4-step/index.html?raw';
import { genericAdapter } from '../adapters/generic';
import { e2eAdaptersFor, WIZARD_URL } from '../adapters/test';
import type { Adapter } from '../adapters/types';
import type { RunState } from '../core/types/run';
import { CAUTIOUS_SETTINGS } from '../core/plan/settings.testkit';
import { loadFixture, removeFixtures, type Fixture } from '../dom/fixture.testkit';
import { capFor } from '../dom/thresholds';
import { deadline } from '../dom/time';
import { COPY } from '../shared/copy';
import type { FrameReport } from '../shared/report';
import { createFakeWorker, testVocab, type FakeWorker, type FakeWorkerOptions } from './content.testkit';
import { startContentRuntime, type ContentRuntime, type RuntimeOptions } from './runtime';
import { awaitTransition, type TransitionOutcome } from './transition';

const ADAPTER: Adapter = e2eAdaptersFor(new URL(WIZARD_URL))[0]!;
const AUTO = { settings: { ...CAUTIOUS_SETTINGS, modes: { ...CAUTIOUS_SETTINGS.modes, next: 'auto' as const } } } satisfies FakeWorkerOptions;

let logs: MockInstance;
beforeAll(() => {
  testVocab();
  logs = vi.spyOn(console, 'info');
});
afterAll(() => logs.mockRestore());

const runtimes: ContentRuntime[] = [];
afterEach(() => {
  for (const runtime of runtimes.splice(0)) runtime.stop();
  removeFixtures(document);
});

interface Wizard {
  step: number;
  next: Array<{ step: number; trusted: boolean }>;
}

/** The wizard whose first step also asks a required "Badge number" no profile answers: the run rests there for it. */
const BADGE = html.replace('<input id="phone" name="phone" type="tel">',
  '<input id="phone" name="phone" type="tel">\n        <label for="badge">Badge number</label>\n        <input id="badge" name="badge" required>');

async function load(worker: FakeWorker, page = BADGE, more: Partial<RuntimeOptions> & { adapter?: Adapter } = {}):
  Promise<{ fixture: Fixture; runtime: ContentRuntime }> {
  const { adapter = ADAPTER, ...options } = more;
  const fixture = await loadFixture(document, page, { width: 900, height: 1400 });
  const runtime = await startContentRuntime(worker.platform, fixture.doc, { href: () => WIZARD_URL, isTop: true,
    adapters: () => [adapter], settle: { quietMs: 60 }, ...options });
  runtimes.push(runtime);
  return { fixture, runtime };
}

/** The page's toast of `kind` (its sentence), or null. */
const toastOf = (runtime: ContentRuntime, kind: string) =>
  runtime.ui?.shadow.querySelector(`.toast[data-kind="${kind}"] .notice`)?.textContent ?? null;
const codes = (report: FrameReport | undefined) => report?.notices.map((notice) => notice.code) ?? [];

const wizard = (fixture: Fixture) => JSON.parse(JSON.stringify((fixture.view as unknown as { __wizard: Wizard })
  .__wizard)) as Wizard;
const byId = <T extends HTMLElement = HTMLInputElement>(fixture: Fixture, id: string) => fixture.doc.getElementById(id) as T;
const lastState = (worker: FakeWorker): RunState => worker.runStates.at(-1)!;
const lastReport = (worker: FakeWorker): FrameReport => worker.reports.at(-1)!;

/** The person's own (trusted) click at an element inside the fixture's frame. */
async function personClick(fixture: Fixture, el: Element): Promise<void> {
  el.scrollIntoView({ block: 'center' });
  const box = el.getBoundingClientRect();
  await userEvent.click(fixture.frame, { position: { x: box.left + box.width / 2, y: box.top + box.height / 2 } });
}

/** The run rests at step 1 for the badge it left (flagged), its Next unpressed. */
async function restsForBadge(worker: FakeWorker, fixture: Fixture, runtime: ContentRuntime): Promise<void> {
  expect(await runtime.fill()).toBe('waiting');
  expect(byId(fixture, 'badge').value).toBe('');
  expect(lastState(worker)).toMatchObject({ status: 'wait-transition', lastFill: { flagged: 1 } });
  expect(wizard(fixture)).toMatchObject({ step: 1, next: [] });
}

describe('wave 2 F3, D10: the person fills the last missing required field while the run waits', () => {
  it('presses Next once their answer is in, never while they still type it', async () => {
    const worker = createFakeWorker(AUTO);
    const { fixture, runtime } = await load(worker);
    await restsForBadge(worker, fixture, runtime);
    await personClick(fixture, byId(fixture, 'badge'));
    await userEvent.keyboard('B-1234');
    // Still in the box: no press, however long the run waits (a half-typed answer is no answer).
    await deadline(800);
    expect(wizard(fixture).next).toEqual([]);
    // They leave the box (its change): the run presses Next itself, once.
    await userEvent.keyboard('{Tab}');
    await vi.waitFor(() => expect(wizard(fixture)).toMatchObject({ step: 2, next: [{ step: 1, trusted: false }] }),
      { timeout: 10_000, interval: 50 });
    expect(byId(fixture, 'badge').value).toBe('B-1234');
    expect(logs.mock.calls.filter(([line]) => line === '[tailorit-autofill] content.next-pressed')).toHaveLength(1);
  });

  it('leaves Next to the person under Next mode Manual', async () => {
    const worker = createFakeWorker();
    const { fixture, runtime } = await load(worker);
    expect(await runtime.fill()).toBe('waiting');
    await personClick(fixture, byId(fixture, 'badge'));
    await userEvent.keyboard('B-1234{Tab}');
    await deadline(800);
    expect(wizard(fixture)).toMatchObject({ step: 1, next: [] });
    expect(lastState(worker).status).toBe('wait-transition');
  });

  it('never presses Next behind the person’s own press of it', async () => {
    const worker = createFakeWorker(AUTO);
    const { fixture, runtime } = await load(worker);
    await restsForBadge(worker, fixture, runtime);
    await personClick(fixture, byId(fixture, 'badge'));
    await userEvent.keyboard('B-1234');
    // Their own Next, straight from the box (its change fires as they leave it): theirs alone.
    await personClick(fixture, byId<HTMLButtonElement>(fixture, 'next-details'));
    await vi.waitFor(() => expect(wizard(fixture).step).toBe(2), { timeout: 10_000, interval: 50 });
    await deadline(600);
    // Step 1's Next was pressed once, by them (the run goes on to fill step 2 by itself, as Next Auto does).
    expect(wizard(fixture).next.filter((click) => click.step === 1)).toEqual([{ step: 1, trusted: true }]);
    expect(lastReport(worker).status).not.toBe('stopped');
  });
});

/** A one-step page: a box and its Next, whose signature never changes. */
const STEP = `<!doctype html><html><body><form id="f"><label for="a">Answer</label><input id="a">
  <button type="button" id="next">Next</button></form></body></html>`;

describe('wave 2 F3: the rest\'s watch (transition.ts)', () => {
  const adapterOf = (): Adapter => ({ ...genericAdapter, nextButton: (root: Element) => root.querySelector('#next') as
    HTMLElement | null, stepSignature: () => ({ anchors: ['one'] }) });

  it('looks again when asked (lookNow), with no change on the page', async () => {
    const fixture = await loadFixture(document, STEP);
    const root = fixture.doc.getElementById('f')!;
    const own = new AbortController();
    let say = false;
    let asks = 0;
    let lookNow: (() => void) | null = null;
    const ended = awaitTransition({ doc: fixture.doc, adapter: adapterOf(), root: () => root, signature: () => 'same',
      from: 'same', capMs: null, signal: own.signal, watchNext: true, settle: { quietMs: 30 },
      recheck: () => {
        asks += 1;
        return say;
      }, lookNow: (look) => {
        lookNow = look;
      } });
    await vi.waitFor(() => expect(asks).toBeGreaterThan(0));
    const before = asks;
    say = true;
    (lookNow as (() => void) | null)?.();
    await expect(ended).resolves.toEqual({ kind: 'recheck' } satisfies TransitionOutcome);
    expect(asks).toBe(before + 1);
    own.abort();
  });

  it('never asks recheck again once the person’s own Next was heard in the wait (F2’s double-press race)', async () => {
    // The page takes the person's click by marking its form busy for longer than the look's settle may wait, then
    // shows the step as it was for a while: it neither moves on nor disables its Next.
    const busy = STEP.replace('</form>', `</form><script>
      document.getElementById('next').addEventListener('click', () => {
        const form = document.getElementById('f');
        form.setAttribute('aria-busy', 'true');
        setTimeout(() => form.removeAttribute('aria-busy'), 500);
      });</script>`);
    const fixture = await loadFixture(document, busy);
    const root = fixture.doc.getElementById('f')!;
    const own = new AbortController();
    let pressed = false;
    let asked = 0;
    let lookNow: (() => void) | null = null;
    const outcome: { value: TransitionOutcome | null } = { value: null };
    void awaitTransition({ doc: fixture.doc, adapter: adapterOf(), root: () => root, signature: () => 'same',
      from: 'same', capMs: null, signal: own.signal, watchNext: true, settle: { quietMs: 30, capMs: 200 },
      // A re-read that would press once the page is quiet again: asked after the person's press, it would end the
      // wait ('recheck') and the run would press Next a second time.
      recheck: () => {
        if (pressed) asked += 1;
        return pressed;
      }, lookNow: (look) => {
        lookNow = look;
      } }).then((ended) => {
      outcome.value = ended;
    });
    await deadline(150);
    pressed = true;
    await personClick(fixture, fixture.doc.getElementById('next')!);
    await vi.waitFor(() => expect(root.hasAttribute('aria-busy')).toBe(false), { timeout: 3000 });
    (lookNow as (() => void) | null)?.();
    await deadline(400);
    expect(asked).toBe(0);
    expect(outcome.value).toBeNull();
    own.abort();
    await vi.waitFor(() => expect(outcome.value).toEqual({ kind: 'aborted' }));
  });
});

/** The wizard's first step with a Next the page never moves on from (a button of its own the adapter names). */
const DEAD_NEXT = html.replace('<button type="button" id="next-details" data-action="next">Next</button>',
  '<button type="button" id="next-details" data-action="next">Next</button><button type="button" id="dead">Next</button>');

describe('wave 2 F3, pinpoint FX9 and L4: a silent rest is read again with a growing wait, then said', () => {
  it('reads a Next the adapter finds only later again after its waits, with no change on the page, and presses it', async () => {
    let drawn = false;
    const adapter: Adapter = { ...ADAPTER, nextButton: (root, facts) => (drawn ? ADAPTER.nextButton!(root, facts) : null) };
    const worker = createFakeWorker(AUTO);
    const { fixture, runtime } = await load(worker, html, { adapter, recheck: { waitsMs: [500, 1000, 2000] } });
    expect(await runtime.fill()).toBe('waiting');
    expect(lastReport(worker)).toMatchObject({ status: 'wait-transition', resting: true, rechecking: true });
    expect(toastOf(runtime, 'next-held')).toBeNull();
    // Once the page is quiet, the adapter finds the step's Next: nothing on the page changes (no mutation to look
    // again at); the next of the growing waits' looks reads it.
    await deadline(1200);
    drawn = true;
    await vi.waitFor(() => expect(wizard(fixture).next).toEqual([{ step: 1, trusted: false }]),
      { timeout: 10_000, interval: 50 });
  });

  it('says why once its re-reads are over (no Next it may press), the report too; nothing pressed', async () => {
    const adapter: Adapter = { ...ADAPTER, nextButton: () => null };
    const worker = createFakeWorker(AUTO);
    const { fixture, runtime } = await load(worker, html, { adapter, recheck: { windowMs: 700, waitsMs: [200] } });
    expect(await runtime.fill()).toBe('waiting');
    expect(toastOf(runtime, 'next-held')).toBeNull();
    expect(codes(lastReport(worker))).not.toContain('next-held');
    await vi.waitFor(() => expect(toastOf(runtime, 'next-held')).toBe(COPY.toasts.nextHeld['no-next']),
      { timeout: 10_000, interval: 50 });
    await vi.waitFor(() => expect(codes(lastReport(worker))).toContain('next-held'));
    expect(lastReport(worker).rechecking).toBeUndefined();
    expect(wizard(fixture).next).toEqual([]);
  });

  // 2026-12-10 (wave 2 F4; D2, F3's note): in a hidden document (a queued tab in the background) the window is longer
  // (thresholds.ts capFor), as a slow page's own timers wake once a second there.
  it('reads a hidden tab’s rest for longer before it says why (the window scaled while hidden)', async () => {
    const adapter: Adapter = { ...ADAPTER, nextButton: () => null };
    const worker = createFakeWorker(AUTO);
    const { fixture, runtime } = await load(worker, html, { adapter, recheck: { windowMs: 700, waitsMs: [200] } });
    Object.defineProperty(fixture.doc, 'visibilityState', { configurable: true, get: () => 'hidden' });
    expect(capFor(700, fixture.doc)).toBeGreaterThanOrEqual(3_000);
    expect(await runtime.fill()).toBe('waiting');
    // Past the shown window: still re-reading.
    await deadline(1_500);
    expect(toastOf(runtime, 'next-held')).toBeNull();
    expect(lastReport(worker).rechecking).toBe(true);
    await vi.waitFor(() => expect(toastOf(runtime, 'next-held')).toBe(COPY.toasts.nextHeld['no-next']),
      { timeout: 10_000, interval: 50 });
    expect(wizard(fixture).next).toEqual([]);
  });

  it('says a required field holds Next once its re-reads are over; the person’s answer then presses it', async () => {
    const worker = createFakeWorker(AUTO);
    const { fixture, runtime } = await load(worker, BADGE, { recheck: { windowMs: 500, waitsMs: [200] } });
    await restsForBadge(worker, fixture, runtime);
    await vi.waitFor(() => expect(toastOf(runtime, 'next-held')).toBe(COPY.toasts.nextHeld.required),
      { timeout: 10_000, interval: 50 });
    await personClick(fixture, byId(fixture, 'badge'));
    await userEvent.keyboard('B-1234{Tab}');
    await vi.waitFor(() => expect(wizard(fixture).next).toEqual(expect.arrayContaining([{ step: 1, trusted: false }])),
      { timeout: 10_000, interval: 50 });
  });

  it('waits for a page its press did not move on, the report saying so, then says it (a timeout, never pressed again)',
    async () => {
      const adapter: Adapter = { ...ADAPTER, nextButton: (root) => root.ownerDocument.getElementById('dead') };
      const worker = createFakeWorker(AUTO);
      const { fixture, runtime } = await load(worker, DEAD_NEXT, { adapter, transition: { capMs: 300 },
        recheck: { windowMs: 900 } });
      const dead = byId<HTMLButtonElement>(fixture, 'dead');
      const pressed = vi.fn();
      dead.addEventListener('click', pressed);
      await runtime.fill();
      await vi.waitFor(() => expect(lastReport(worker)).toMatchObject({ status: 'wait-transition', resting: true,
        rechecking: true }), { timeout: 10_000, interval: 25 });
      expect(lastState(worker).lastFill).toBeNull();
      await vi.waitFor(() => expect(toastOf(runtime, 'next-held')).toBe(COPY.toasts.nextHeld['not-moved']),
        { timeout: 10_000, interval: 50 });
      expect(pressed).toHaveBeenCalledTimes(1);
      expect(wizard(fixture).step).toBe(1);
    });

  // 2026-12-10 (FIX-1, the run-flow review's finding 1): the re-reads end with every way out of the rest.
  it('ends its re-reads with the person’s Stop: nothing said, reported or begun for the stopped run once the window passes',
    async () => {
      const adapter: Adapter = { ...ADAPTER, nextButton: () => null };
      const worker = createFakeWorker(AUTO);
      const { runtime } = await load(worker, html, { adapter, recheck: { windowMs: 700, waitsMs: [200, 300] } });
      expect(await runtime.fill()).toBe('waiting');
      expect(lastReport(worker)).toMatchObject({ status: 'wait-transition', resting: true, rechecking: true });
      await worker.platform.deliver({ v: 1, type: 'run/cancel' });
      await vi.waitFor(() => expect(lastReport(worker).status).toBe('stopped'), { timeout: 5_000, interval: 25 });
      const reports = worker.reports.length;
      const begins = worker.of('run/begin').length;
      await deadline(1_500);
      expect(worker.reports.length).toBe(reports);
      expect(worker.of('run/begin').length).toBe(begins);
      expect(codes(lastReport(worker))).not.toContain('next-held');
      expect(lastReport(worker).resting).toBeUndefined();
      expect(toastOf(runtime, 'next-held')).toBeNull();
    });

  it('says nothing under Next mode Manual', async () => {
    const worker = createFakeWorker();
    const { runtime } = await load(worker, BADGE, { recheck: { windowMs: 300, waitsMs: [100] } });
    expect(await runtime.fill()).toBe('waiting');
    await deadline(800);
    expect(toastOf(runtime, 'next-held')).toBeNull();
    expect(codes(lastReport(worker))).not.toContain('next-held');
  });
});

// 2026-12-10 (FIX-1, the run-flow review's finding 6: "the old tab's run stops on run/carried whatever it is doing"):
// the application's run was carried to the tab the email's link opened while this tab's run went on by itself past its
// pause: it stops here as at the person's Stop, and stores nothing over the run the other tab holds now.
describe('FIX-1: a run carried to another tab (run/carried) stops whatever it is doing', () => {
  it('stops a run that rests for its Next, storing nothing, and presses nothing at the person’s answer', async () => {
    const worker = createFakeWorker(AUTO);
    const { fixture, runtime } = await load(worker);
    await restsForBadge(worker, fixture, runtime);
    const stored = worker.runStates.length;
    const key = runtime.page!.app.applicationKey;
    expect(await worker.platform.deliver({ v: 1, type: 'run/carried', applicationKey: key }))
      .toEqual({ ok: true, data: {} });
    await vi.waitFor(() => expect(lastReport(worker).status).toBe('stopped'), { timeout: 5_000, interval: 25 });
    expect(worker.runStates).toHaveLength(stored);
    await personClick(fixture, byId(fixture, 'badge'));
    await userEvent.keyboard('B-1234{Tab}');
    await deadline(800);
    expect(wizard(fixture).next).toEqual([]);
    expect(worker.runStates).toHaveLength(stored);
  });
});

// 2026-12-10 (FIX-1, the run-flow review's finding 4): the side panel's (or the in-page panel's) Next pressed at rest is
// the person's press: the rest's re-read, set off by the change of the box they just left, never presses Next behind it
// on a page slow to move on (iCIMS posts the step and keeps the old document until the answer).
describe("FIX-1: the panels' Next is the person's press", () => {
  const SLOW = BADGE.replace('if (wizard.step < LAST) go(wizard.step + 1);', `if (wizard.step < LAST) {
            const from = wizard.step;
            setTimeout(() => { if (wizard.step === from) go(from + 1); }, 2000);
          }`);

  // 2026-12-10 (audit): the person's committed answer at rest presses Next by itself (D10), so it races the panel's
  // press: whichever comes first presses, and the other is 'busy' (the run already went on). Under load the answer's
  // own press always won, and the test, which asked for 'pressed', failed. Either way Next is pressed once.
  it('never presses Next again behind the side panel’s press', async () => {
    const worker = createFakeWorker(AUTO);
    const { fixture, runtime } = await load(worker, SLOW);
    await restsForBadge(worker, fixture, runtime);
    await personClick(fixture, byId(fixture, 'badge'));
    await userEvent.keyboard('B-1234{Tab}');
    const answer = await worker.platform.deliver({ v: 1, type: 'run/press', target: 'next', confirmed: false });
    expect(answer).toMatchObject({ ok: true });
    expect(['pressed', 'busy']).toContain((answer as { data: { outcome: string } }).data.outcome);
    await vi.waitFor(() => expect(wizard(fixture).step).toBe(2), { timeout: 10_000, interval: 50 });
    await deadline(600);
    expect(wizard(fixture).next.filter((click) => click.step === 1)).toEqual([{ step: 1, trusted: false }]);
  });
});

// 2026-12-10 (FIX-1, the run-flow review's finding 7): the person's Enter in a step's box submits the step's form (its
// Next): no Submit is armed (which would keep the next step's document from going on by itself, D11, for 10 minutes);
// on the last step (the form's Submit) it is armed, as before.
describe("FIX-1: the person's Enter arms a Submit on the last step only", () => {
  const FORM = (button: string) => `<!doctype html><html><body><form id="f" onsubmit="event.preventDefault()">
    <label for="a">Answer</label><input id="a" name="a"><button type="submit" id="b">${button}</button></form></body></html>`;
  const adapterOf = (final: boolean): Adapter => ({ ...genericAdapter,
    nextButton: (root: Element) => (final ? null : root.querySelector<HTMLElement>('#b')),
    submitButton: (root: Element) => (final ? root.querySelector<HTMLElement>('#b') : null),
    isFinalStep: () => (final ? 'final' : 'not-final') });

  // (Enter's implicit submission also clicks the form's default button: on the last step that click on the Submit arms
  // too, as it did before.)
  it.each([['a step’s Next', false], ['the last step’s Submit', true]] as const)('%s', async (_name, final) => {
    const worker = createFakeWorker();
    const { fixture } = await load(worker, FORM(final ? 'Submit application' : 'Next'), { adapter: adapterOf(final) });
    await personClick(fixture, byId(fixture, 'a'));
    await userEvent.keyboard('x{Enter}');
    await deadline(400);
    expect(worker.of('submit/armed').length > 0).toBe(final);
  });
});
