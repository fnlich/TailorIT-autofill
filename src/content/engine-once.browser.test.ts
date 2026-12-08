/*
 * 2026-12-07 (the owner: "sometimes, autofill is applied twice or more on some platforms (especially, ultipro, sometimes
 * workday, sometimes smartrecruiter)"): a step the autofill engine fills is filled by the reference's site filler once
 * per press, as the reference filled it (orchestrator.ts engineFillStep, core/steps/machine.ts FILLED):
 * - a filler that moves the page through the adapter's states itself (UltiPro's uploads the resume into its review and
 *   saves it back; Apple's chooses to apply by hand and presses its own Continue) leaves the step it filled: the run
 *   validates that one, never reading it as a step changed under it to fill again;
 * - the errors an engine step shows are the person's: no fix pass runs the filler over the whole step again.
 * The engine is the fake worker's stand-in (content.testkit.ts `engine`): engine/fill runs a function that writes the
 * page as a filler would. The reference's own page watch (Workday's, SmartRecruiters') is engine-nav.browser.test.ts's.
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { genericAdapter } from '../adapters/generic';
import type { Adapter } from '../adapters/types';
import { loadFixture, removeFixtures } from '../dom/fixture.testkit';
import { createFakeWorker, testVocab, trapUrl } from './content.testkit';
import { startContentRuntime, type ContentRuntime } from './runtime';

const PAGE = `<!doctype html><html><body><main>
  <form id="app" data-state="choice">
    <h2 id="title">How would you like to apply?</h2>
    <label for="first">First name</label><input id="first" name="first">
    <label for="city">City</label><input id="city" name="city">
    <label for="ref">Reference number</label><input id="ref" name="ref" readonly value="R-1">
    <button type="button" id="next">Next</button>
  </form>
</main></body></html>`;

/** The page's step is its form's state, as UltiPro's adapter reads its application and its resume review. */
function adapterOf(errors: () => Element[] = () => []): Adapter {
  return {
    ...genericAdapter,
    stepSignature: (doc: Document) => ({ anchors: [`state:${doc.getElementById('app')?.getAttribute('data-state') ?? ''}`] }),
    nextButton: (root: Element) => root.querySelector<HTMLElement>('#next'),
    isFinalStep: () => 'not-final',
    errors: (root: Element) => [...(genericAdapter.errors?.(root) ?? []), ...errors().map((el) => ({ el }))],
  } as Adapter;
}

beforeAll(() => {
  testVocab();
});

const runtimes: ContentRuntime[] = [];
afterEach(() => {
  for (const runtime of runtimes.splice(0)) runtime.stop();
  removeFixtures(document);
});

async function fillWith(filler: (doc: Document) => void, adapter: Adapter) {
  const fixture = await loadFixture(document, PAGE);
  let fills = 0;
  const worker = createFakeWorker({ engine: { fill: () => {
    fills += 1;
    filler(fixture.doc);
  } } });
  const runtime = await startContentRuntime(worker.platform, fixture.doc, {
    href: () => trapUrl('engine-once'), isTop: true, settle: { quietMs: 60 }, engine: { pollMs: 20 },
    adapters: () => [adapter],
  });
  runtimes.push(runtime);
  const end = await runtime.fill({ dryRun: false });
  return { fixture, worker, end, fills: () => fills };
}

function write(doc: Document, id: string, value: string): void {
  const input = doc.getElementById(id) as HTMLInputElement;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('a step the engine fills is filled once', () => {
  it('validates the step the filler left, when the filler moved the page through the adapter\'s states itself', async () => {
    const { worker, end, fills } = await fillWith((doc) => {
      // The filler chooses to apply by hand, the form its choice draws is the application, and it fills it.
      doc.getElementById('app')!.setAttribute('data-state', 'application');
      doc.getElementById('title')!.textContent = 'Your application';
      write(doc, 'first', 'Alex');
      write(doc, 'city', 'Austin');
    }, adapterOf());
    // Auto-advance off: the run rests on the step the filler left, for the person's Next.
    expect(end).toBe('waiting');
    expect(fills()).toBe(1);
    expect(worker.messages.filter((message) => message.type === 'engine/fill')).toHaveLength(1);
    // The run's state names the step as the filler left it, tried once.
    const stored = worker.runStates.at(-1)!;
    expect(stored.status).toBe('wait-transition');
    expect(Object.keys(stored.stepAttempts)).toHaveLength(2);
    expect(stored.stepAttempts[stored.stepSignature!]).toBe(1);
  });

  it('leaves the errors an engine step shows to the person, never filling the step again', async () => {
    // The page marks a field the person cannot answer (read-only) invalid once the filler wrote the form: one a fix pass
    // would have filled again.
    let invalid: Element | null = null;
    const { worker, end, fills } = await fillWith((doc) => {
      write(doc, 'first', 'Alex');
      write(doc, 'city', 'Austin');
      invalid = doc.getElementById('ref');
    }, adapterOf(() => (invalid === null ? [] : [invalid])));
    expect(end).toBe('review');
    expect(fills()).toBe(1);
    expect(worker.messages.filter((message) => message.type === 'engine/fill')).toHaveLength(1);
    expect(worker.reports.at(-1)!.notices.map((notice) => notice.code)).toContain('validation');
  });
});
