/*
 * 2026-12-10 (wave 2, F2; the owner: "sometimes myworkday", the next step not filled by itself after a page turn, with
 * Next and After page turn on Auto, in a tab in front, a background tab and an unfocused window): what follows a step
 * the autofill engine filled (orchestrator.ts engineFillStep, engineJudged):
 * - the owner's D9 ("Whatever the engine leaves empty on a step is filled by TailorIT's own fill afterwards: only fields
 *   still empty, never overwriting"): TailorIT's own fill writes the fields the filler left empty, never one the filler,
 *   the page or the person set, never after a Submit was pressed in the document; Next follows as for any step;
 * - the owner's D10 ("if a step is unchanged about 45 s after the extension pressed Next and shows no error, press Next
 *   once more"; workday FX3): a Next the page swallowed is pressed once more at the transition cap, never a third time;
 *   the cap is longer while the tab is hidden; a rest the page's busy sign caused is read again once it is quiet, and
 *   Next pressed;
 * - workday FX2: the step is filled once the adapter says it is drawn (Adapter.stepReady), the step it turned to
 *   meanwhile the one filled; the first scan of a run that goes on waits the same;
 * - wave 1's D2 note: the engine step's cap counts from the filler's last change in progress, and a step stopped at
 *   that cap is never remembered as filled.
 * The engine is the fake worker's stand-in (content.testkit.ts `engine`); the page's step is its form's state.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { genericAdapter } from '../adapters/generic';
import type { Adapter } from '../adapters/types';
import { CAUTIOUS_SETTINGS } from '../core/plan/settings.testkit';
import type { Settings } from '../core/types/settings';
import { loadFixture, removeFixtures, type Fixture } from '../dom/fixture.testkit';
import { monotonicNow, startDeadline } from '../dom/time';
import { createFakeWorker, fakePdf, GOLDEN_RESUME, goldenProfile, testVocab, trapUrl, type FakeEngineState,
  type FakeWorker, type FakeWorkerOptions } from './content.testkit';
import { startContentRuntime, type ContentRuntime, type RuntimeOptions } from './runtime';

const PAGE = `<!doctype html><html><body><main>
  <form id="app" data-state="one" data-ready="yes">
    <h2 id="title">Your details</h2>
    <label for="first">First name</label><input id="first" name="first" required>
    <label for="last">Last name</label><input id="last" name="last" required>
    <label for="city">City</label><input id="city" name="city" required>
    <button type="button" id="next">Next</button>
  </form>
</main></body></html>`;

const NEXT_AUTO: Settings = { ...CAUTIOUS_SETTINGS, modes: { ...CAUTIOUS_SETTINGS.modes, next: 'auto' } };

const stateOf = (doc: Document) => doc.getElementById('app')?.getAttribute('data-state') ?? '';

/** The page's step is its form's state; 'review' is its last. */
function adapterOf(more: Partial<Adapter> = {}): Adapter {
  return {
    ...genericAdapter,
    stepSignature: (doc: Document) => ({ anchors: [`state:${stateOf(doc)}`] }),
    nextButton: (root: Element) => root.querySelector<HTMLElement>('#next'),
    isFinalStep: (doc: Document) => (stateOf(doc) === 'review' ? 'final' : 'not-final'),
    ...more,
  } as Adapter;
}

beforeAll(() => {
  testVocab();
});

const runtimes: ContentRuntime[] = [];
const ownForms: Element[] = [];
afterEach(() => {
  for (const runtime of runtimes.splice(0)) runtime.stop();
  for (const form of ownForms.splice(0)) form.remove();
  removeFixtures(document);
});

function write(doc: Document, id: string, value: string): void {
  const input = doc.getElementById(id) as HTMLInputElement;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

const valueOf = (doc: Document, id: string) => (doc.getElementById(id) as HTMLInputElement).value;

/** The labels of the fields TailorIT's own fill asked the planner about. */
const plannedLabels = (worker: FakeWorker) => new Set(worker.of('plan/request')
  .flatMap((message) => (message.specs as Array<{ label: string }>).map((spec) => spec.label)));

/** A run over `fixture` with a fake engine and `adapter`, its waits short. */
async function runIn(fixture: Fixture | Document, worker: FakeWorker, adapter: Adapter, more: Partial<RuntimeOptions> = {}):
  Promise<ContentRuntime> {
  const doc = 'doc' in fixture ? fixture.doc : fixture;
  const runtime = await startContentRuntime(worker.platform, doc, {
    href: () => trapUrl('engine-followthrough'), isTop: true, settle: { quietMs: 60 }, engine: { pollMs: 20 },
    adapters: () => [adapter], ...more,
  });
  runtimes.push(runtime);
  return runtime;
}

function engineWorker(options: { fill: (step?: string) => void | 'busy' | Promise<void | 'busy'>;
  poll?: (stop: boolean) => FakeEngineState | { state: FakeEngineState; progress?: unknown }; settings?: Settings }):
  FakeWorker {
  return createFakeWorker({ ...(options.settings === undefined ? {} : { settings: options.settings }),
    engine: { fill: options.fill, ...(options.poll === undefined ? {} : { poll: options.poll }) } } as FakeWorkerOptions);
}

/** Counts the page's Next presses; `onPress` decides what each does. */
function nextPresses(doc: Document, onPress: (press: number) => void): { at: number[] } {
  const at: number[] = [];
  doc.getElementById('next')!.addEventListener('click', () => {
    at.push(monotonicNow());
    onPress(at.length);
  });
  return { at };
}

describe("the owner's D9: TailorIT's own fill writes what the engine left empty", () => {
  it('writes the required fields the filler left empty, nothing else, and Next follows (Next Auto)', async () => {
    const fixture = await loadFixture(document, PAGE);
    let fills = 0;
    const worker = engineWorker({ settings: NEXT_AUTO, fill: () => {
      fills += 1;
      if (stateOf(fixture.doc) === 'one') write(fixture.doc, 'first', 'Alex');
    } });
    const presses = nextPresses(fixture.doc, () => fixture.doc.getElementById('app')!.setAttribute('data-state', 'review'));
    const runtime = await runIn(fixture, worker, adapterOf());
    expect(await runtime.fill({ dryRun: false })).toBe('review');
    expect(valueOf(fixture.doc, 'first')).toBe('Alex');
    expect(valueOf(fixture.doc, 'last')).toBe(goldenProfile().identity.lastName);
    expect(valueOf(fixture.doc, 'city')).toBe(goldenProfile().address?.city);
    // Only the fields the filler left empty were the planner's to answer.
    expect(plannedLabels(worker)).toEqual(new Set(['Last name', 'City']));
    expect(presses.at).toHaveLength(1);
    expect(fills).toBe(2);
    const rows = worker.reports.find((report) => report.fields.some((row) => row.label === 'City' && row.wrote))!.fields;
    expect(rows.find((row) => row.label === 'City')).toMatchObject({ status: 'filled', wrote: true });
    // The filler's own row stands for the field it filled; TailorIT's for the ones it wrote.
    expect(rows.find((row) => row.label === 'First name')).toMatchObject({ status: 'filled' });
    expect(rows.filter((row) => row.label === 'City')).toHaveLength(1);
  });

  it('writes the required fields it fills before the others (D9: "Required fields first")', async () => {
    // City is optional here and drawn first; Last name is required and drawn after it.
    const fixture = await loadFixture(document, PAGE.replace('<input id="city" name="city" required>',
      '<input id="city" name="city">').replace(/(<label for="last">[\s\S]*?required>)([\s\S]*?)(<label for="city">[\s\S]*?">)/,
      '$3$2$1'));
    const order: string[] = [];
    for (const id of ['last', 'city']) {
      fixture.doc.getElementById(id)!.addEventListener('input', () => {
        if (!order.includes(id)) order.push(id);
      });
    }
    const worker = engineWorker({ fill: () => write(fixture.doc, 'first', 'Alex') });
    const runtime = await runIn(fixture, worker, adapterOf());
    expect(await runtime.fill({ dryRun: false })).toBe('waiting');
    expect(fixture.doc.getElementById('city')!.compareDocumentPosition(fixture.doc.getElementById('last')!)
      & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(order).toEqual(['last', 'city']);
  });

  it("never writes over the filler's answer, the page's own value or a field the person touched", async () => {
    // In the test's own document, where the person's typing (userEvent: trusted events) reaches the form.
    const form = Object.assign(document.createElement('form'), { id: 'app' });
    form.setAttribute('data-state', 'one');
    for (const [id, words] of [['first', 'First name'], ['last', 'Last name'], ['city', 'City']] as const) {
      form.append(Object.assign(document.createElement('label'), { htmlFor: id, textContent: words }),
        Object.assign(document.createElement('input'), { id, name: id, required: true }));
    }
    form.append(Object.assign(document.createElement('button'), { type: 'button', id: 'next', textContent: 'Next' }));
    document.body.append(form);
    ownForms.push(form);
    (document.getElementById('last') as HTMLInputElement).value = 'Page-Default';
    const city = document.getElementById('city') as HTMLInputElement;
    const worker = engineWorker({ fill: async () => {
      write(document, 'first', 'Engine-Answer');
      // The person types in City while the filler works, and empties it again: theirs.
      await userEvent.fill(city, 'Dallas');
      await userEvent.clear(city);
    } });
    const runtime = await runIn(document, worker, adapterOf());
    expect(await runtime.fill({ dryRun: false })).toBe('waiting');
    expect(valueOf(document, 'first')).toBe('Engine-Answer');
    expect(valueOf(document, 'last')).toBe('Page-Default');
    expect(city.value).toBe('');
    expect(worker.of('plan/request')).toHaveLength(0);
  });

  it("never puts the résumé in after the engine: an upload widget empties its input once it has the file (2026-12-14)", async () => {
    const fixture = await loadFixture(document, PAGE.replace('<button type="button" id="next">',
      '<label for="cv">Resume</label><input id="cv" name="cv" type="file" required><button type="button" id="next">'));
    const cv = fixture.doc.getElementById('cv') as HTMLInputElement;
    let changes = 0;
    cv.addEventListener('change', () => {
      changes += 1;
    });
    // The filler uploaded the résumé, and the page's widget emptied its input as it took it (Workable's).
    const worker = createFakeWorker({ resume: { bytes: fakePdf(4096), name: GOLDEN_RESUME.fileName,
      mime: 'application/pdf' }, engine: { fill: () => write(fixture.doc, 'first', 'Alex') } } as FakeWorkerOptions);
    const runtime = await runIn(fixture, worker, adapterOf());
    expect(await runtime.fill({ dryRun: false })).toBe('waiting');
    expect(valueOf(fixture.doc, 'last')).toBe(goldenProfile().identity.lastName);
    expect(plannedLabels(worker)).toEqual(new Set(['Last name', 'City']));
    expect(cv.files?.length ?? 0).toBe(0);
    expect(changes).toBe(0);
  });

  it("still puts the run's cover letter in, which the engine is never given (2026-12-14)", async () => {
    const fixture = await loadFixture(document, PAGE.replace('<button type="button" id="next">',
      '<label for="cv">Resume</label><input id="cv" name="cv" type="file" required>'
      + '<label for="letter">Cover letter</label><input id="letter" name="letter" type="file" required>'
      + '<button type="button" id="next">'));
    const letterBytes = fakePdf(3000);
    const worker = createFakeWorker({ resume: { bytes: fakePdf(4096), name: GOLDEN_RESUME.fileName,
      mime: 'application/pdf' }, letter: { state: { state: 'ready', aiWritten: false }, file: { bytes: letterBytes,
      name: 'Cover Letter.pdf', mime: 'application/pdf' } },
    engine: { fill: () => write(fixture.doc, 'first', 'Alex') } } as FakeWorkerOptions);
    const runtime = await runIn(fixture, worker, adapterOf());
    expect(await runtime.fill({ dryRun: false })).toBe('waiting');
    const planned = plannedLabels(worker);
    expect(planned.has('Cover letter')).toBe(true);
    expect(planned.has('Resume')).toBe(false);
    const letter = (fixture.doc.getElementById('letter') as HTMLInputElement).files;
    expect([letter?.length, letter?.[0]?.name, letter?.[0]?.size]).toEqual([1, 'Cover Letter.pdf', letterBytes.length]);
    expect((fixture.doc.getElementById('cv') as HTMLInputElement).files?.length ?? 0).toBe(0);
  });

  it('never fills what the page draws once a Submit of the application was pressed in the document', async () => {
    const fixture = await loadFixture(document, PAGE);
    const settings: Settings = { ...NEXT_AUTO, modes: { ...NEXT_AUTO.modes, submit: 'auto' } };
    let fills = 0;
    const worker = engineWorker({ settings, fill: () => {
      fills += 1;
      write(fixture.doc, 'first', 'Alex');
      write(fixture.doc, 'last', 'Rivera');
      write(fixture.doc, 'city', 'Austin');
    } });
    fixture.doc.getElementById('app')!.setAttribute('data-state', 'review');
    let submits = 0;
    fixture.doc.getElementById('next')!.addEventListener('click', () => {
      submits += 1;
      // The page asks something of its own after the Submit, its City drawn again empty.
      fixture.doc.getElementById('app')!.setAttribute('data-state', 'documents');
      write(fixture.doc, 'city', '');
    });
    const adapter = adapterOf({ nextButton: () => null,
      submitButton: (root: Element) => root.querySelector<HTMLElement>('#next'),
      isFinalStep: (doc: Document) => (stateOf(doc) === 'review' ? 'final' : 'unknown') });
    const runtime = await runIn(fixture, worker, adapter);
    void runtime.fill({ dryRun: false });
    await vi.waitFor(() => expect(submits).toBe(1), { timeout: 10_000 });
    await vi.waitFor(() => expect(runtime.run?.ended).toBe('review'), { timeout: 10_000 });
    await vi.waitFor(() => expect(worker.runStates.at(-1)!.stepSignature).not.toBe(
      worker.runStates.find((state) => state.status === 'validate')!.stepSignature), { timeout: 10_000 });
    expect(fills).toBe(1);
    expect(valueOf(fixture.doc, 'city')).toBe('');
    expect(plannedLabels(worker).has('City')).toBe(false);
  });
});

describe("the owner's D10 (workday FX3): Next pressed once more, and a rest read again", () => {
  it('presses a Next the page swallowed once more at the transition cap, never a third time', async () => {
    const fixture = await loadFixture(document, PAGE);
    const worker = engineWorker({ settings: NEXT_AUTO, fill: () => {
      write(fixture.doc, 'first', 'Alex');
      write(fixture.doc, 'last', 'Rivera');
      write(fixture.doc, 'city', 'Austin');
    } });
    // Every press is swallowed (Workday's click lost while it saved).
    const presses = nextPresses(fixture.doc, () => undefined);
    const runtime = await runIn(fixture, worker, adapterOf(), { transition: { capMs: 300 } });
    expect(await runtime.fill({ dryRun: false })).toBe('waiting');
    expect(presses.at).toHaveLength(2);
    expect(worker.runStates.at(-1)).toMatchObject({ status: 'wait-transition', stepPresses: 2 });
  });

  it('goes on to the next step when the second press takes', async () => {
    const fixture = await loadFixture(document, PAGE);
    const worker = engineWorker({ settings: NEXT_AUTO, fill: () => {
      write(fixture.doc, 'first', 'Alex');
      write(fixture.doc, 'last', 'Rivera');
      write(fixture.doc, 'city', 'Austin');
    } });
    const presses = nextPresses(fixture.doc, (press) => {
      if (press === 2) fixture.doc.getElementById('app')!.setAttribute('data-state', 'review');
    });
    const runtime = await runIn(fixture, worker, adapterOf(), { transition: { capMs: 300 } });
    expect(await runtime.fill({ dryRun: false })).toBe('review');
    expect(presses.at).toHaveLength(2);
    expect(stateOf(fixture.doc)).toBe('review');
  });

  it('waits the longer cap while the tab is hidden before it presses once more', async () => {
    const fixture = await loadFixture(document, PAGE);
    Object.defineProperty(fixture.doc, 'visibilityState', { configurable: true, get: () => 'hidden' });
    const worker = engineWorker({ settings: NEXT_AUTO, fill: () => {
      write(fixture.doc, 'first', 'Alex');
      write(fixture.doc, 'last', 'Rivera');
      write(fixture.doc, 'city', 'Austin');
    } });
    const presses = nextPresses(fixture.doc, () => undefined);
    const runtime = await runIn(fixture, worker, adapterOf(), { transition: { capMs: 200 } });
    expect(await runtime.fill({ dryRun: false })).toBe('waiting');
    expect(presses.at).toHaveLength(2);
    // capFor(200) while hidden: max(3 × 200, 200 + 3 000) ms.
    expect(presses.at[1]! - presses.at[0]!).toBeGreaterThanOrEqual(3_000);
  }, 20_000);

  it('reads a rest the page\'s busy sign caused again once the page is quiet, and presses Next', async () => {
    const fixture = await loadFixture(document, PAGE);
    let busy = true;
    const worker = engineWorker({ settings: NEXT_AUTO, fill: () => {
      write(fixture.doc, 'first', 'Alex');
      write(fixture.doc, 'last', 'Rivera');
      write(fixture.doc, 'city', 'Austin');
      // Workday's loading panel stays a while after the fill (a save, the resume's parse).
      startDeadline(900, () => {
        busy = false;
        fixture.doc.getElementById('title')!.setAttribute('data-loaded', 'yes');
      });
    } });
    const presses = nextPresses(fixture.doc, () => fixture.doc.getElementById('app')!.setAttribute('data-state', 'review'));
    const runtime = await runIn(fixture, worker, adapterOf({ isBusy: () => busy }),
      { settle: { quietMs: 60, capMs: 300 } });
    void runtime.fill({ dryRun: false });
    // At rest first: the page was still busy when the step was judged.
    await vi.waitFor(() => expect(worker.runStates.some((state) => state.status === 'wait-transition')).toBe(true),
      { timeout: 5_000 });
    await vi.waitFor(() => expect(presses.at).toHaveLength(1), { timeout: 10_000 });
    await vi.waitFor(() => expect(runtime.run?.ended).toBe('review'), { timeout: 10_000 });
    expect(stateOf(fixture.doc)).toBe('review');
  });
});

describe('workday FX2: a step filled once the adapter says it is drawn', () => {
  /** Ready while the form says so (Workday's loading panel, its skeleton, its bar still on the step before). */
  const readyAdapter = () => adapterOf({ stepReady: (doc: Document) =>
    doc.getElementById('app')?.getAttribute('data-ready') === 'yes' });

  it('fills the step the page turned to while it was still drawing, never the one before', async () => {
    const fixture = await loadFixture(document, PAGE);
    fixture.doc.getElementById('app')!.setAttribute('data-ready', 'no');
    const steps: Array<string | undefined> = [];
    const worker = engineWorker({ fill: (step) => {
      steps.push(step);
      write(fixture.doc, 'first', 'Alex');
      write(fixture.doc, 'last', 'Rivera');
      write(fixture.doc, 'city', 'Austin');
    } });
    startDeadline(500, () => {
      const app = fixture.doc.getElementById('app')!;
      app.setAttribute('data-state', 'two');
      app.setAttribute('data-ready', 'yes');
    });
    const runtime = await runIn(fixture, worker, readyAdapter(), { stepReady: { capMs: 10_000 } });
    expect(await runtime.fill({ dryRun: false })).toBe('waiting');
    expect(steps).toHaveLength(1);
    expect(steps[0]).toBe(worker.runStates.at(-1)!.stepSignature);
    expect(stateOf(fixture.doc)).toBe('two');
  });

  it('fills the step as it is once the wait reached its cap', async () => {
    const fixture = await loadFixture(document, PAGE);
    fixture.doc.getElementById('app')!.setAttribute('data-ready', 'no');
    let fills = 0;
    const worker = engineWorker({ fill: () => {
      fills += 1;
      write(fixture.doc, 'first', 'Alex');
    } });
    const started = monotonicNow();
    const runtime = await runIn(fixture, worker, readyAdapter(), { stepReady: { capMs: 400 } });
    expect(await runtime.fill({ dryRun: false })).toBe('waiting');
    expect(fills).toBe(1);
    expect(monotonicNow() - started).toBeGreaterThanOrEqual(400);
  });

  it('waits the same at the first scan of a run that goes on (the pause gone), and scans the step drawn then', async () => {
    const fixture = await loadFixture(document, PAGE);
    const steps: Array<string | undefined> = [];
    const worker = engineWorker({ fill: (step) => {
      steps.push(step);
      write(fixture.doc, 'first', 'Alex');
      write(fixture.doc, 'last', 'Rivera');
      write(fixture.doc, 'city', 'Austin');
      if (steps.length > 1) return;
      // The page asks for its CAPTCHA (the person's), as Workday's sign-in does before the next step.
      const check = fixture.doc.createElement('div');
      check.className = 'g-recaptcha';
      check.setAttribute('data-sitekey', '6Lc_test');
      check.style.cssText = 'display:block;width:304px;height:78px';
      fixture.doc.getElementById('app')!.append(check);
    } });
    const runtime = await runIn(fixture, worker, readyAdapter(), { stepReady: { capMs: 10_000 } });
    expect(await runtime.fill({ dryRun: false })).toBe('paused');
    const before = worker.runStates.length;
    // The CAPTCHA goes, and the page draws the next step in place: its bar on the step before a moment.
    const app = fixture.doc.getElementById('app')!;
    app.setAttribute('data-ready', 'no');
    fixture.doc.querySelector('.g-recaptcha')!.remove();
    startDeadline(700, () => {
      app.setAttribute('data-state', 'two');
      app.setAttribute('data-ready', 'yes');
    });
    await vi.waitFor(() => expect(worker.of('run/begin')).toHaveLength(2), { timeout: 5_000 });
    await vi.waitFor(() => expect(runtime.run?.ended).toBe('waiting'), { timeout: 10_000 });
    const two = worker.runStates.at(-1)!.stepSignature;
    // The run that went on scanned the step drawn then, never the step before.
    const scanned = worker.runStates.slice(before).filter((state) => state.status === 'fill-step');
    expect(scanned.length).toBeGreaterThan(0);
    expect(scanned.every((state) => state.stepSignature === two)).toBe(true);
    expect(steps).toEqual([expect.any(String), two]);
  });
});

describe("wave 1's D2 note: the engine step's cap", () => {
  /** The reference's tracker as it moves: `filled` field labels so far. */
  const progressOf = (filled: number) => ({ fields: [{ label: 'First name', required: true }], current: null,
    filled: Array.from({ length: filled }, (_, at) => `Field ${at}`), missing: [], sections: [] });

  it('never stops a fill whose progress still moves, however long it takes past the cap', async () => {
    const fixture = await loadFixture(document, PAGE);
    let polls = 0;
    const worker = engineWorker({ fill: () => write(fixture.doc, 'first', 'Alex'),
      poll: () => ((polls += 1) < 20 ? { state: 'filling', progress: progressOf(polls) }
        : { state: 'done', progress: progressOf(polls) }) });
    const runtime = await runIn(fixture, worker, adapterOf(), { engine: { pollMs: 20, capMs: 150 } });
    expect(await runtime.fill({ dryRun: false })).toBe('waiting');
    expect(polls).toBe(20);
    expect(worker.of('engine/poll').some((message) => message.stop === true)).toBe(false);
  });

  it('stops a fill whose progress stalled at the cap, and never remembers its step as filled', async () => {
    const fixture = await loadFixture(document, PAGE);
    let fills = 0;
    const worker = engineWorker({
      fill: () => {
        fills += 1;
        write(fixture.doc, 'first', 'Alex');
        write(fixture.doc, 'last', 'Rivera');
        write(fixture.doc, 'city', 'Austin');
        if (fills > 1) return;
        const check = fixture.doc.createElement('div');
        check.className = 'g-recaptcha';
        check.setAttribute('data-sitekey', '6Lc_test');
        check.style.cssText = 'display:block;width:304px;height:78px';
        fixture.doc.getElementById('app')!.append(check);
      },
      // The first fill never ends by itself (a hidden tab's throttled filler), until the run stops it at its cap.
      poll: (stop) => (fills > 1 ? 'done' : stop ? 'stopped' : { state: 'filling', progress: progressOf(1) }),
    });
    const runtime = await runIn(fixture, worker, adapterOf(), { engine: { pollMs: 20, capMs: 200 } });
    expect(await runtime.fill({ dryRun: false })).toBe('paused');
    expect(worker.of('engine/poll').some((message) => message.stop === true)).toBe(true);
    // Once the pause goes, the run that goes on fills the step again: it was never remembered as filled.
    fixture.doc.querySelector('.g-recaptcha')!.remove();
    await vi.waitFor(() => expect(worker.of('run/begin')).toHaveLength(2), { timeout: 5_000 });
    await vi.waitFor(() => expect(runtime.run?.ended).toBe('waiting'), { timeout: 10_000 });
    expect(fills).toBe(2);
  });
});
