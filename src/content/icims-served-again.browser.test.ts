/*
 * 2026-12-15 (the owner: "on icims, If error is occured when I submit, it is recognized as new page, so it is re-filled
 * again. resume upload, autofilling, ..."; docs/SPEC-AMENDMENTS.md §47): iCIMS serves a step whose Submit it refused
 * (its own, or the application's) again as a new document, with its "Error: Invalid Data Error" banner and what was
 * posted (the résumé on record, the answers). The run the document's load resumes (content/runtime.ts resumeStored)
 * scanned it as the step's next attempt, and the autofill engine's filler ran over it again: it put the résumé in again
 * ("Replace Resume", whose parse replaces the form's data) and wrote every field again. Now (orchestrator.ts
 * servedAgain), on an adapter whose server serves a refused step again (quirks.errorsUntilPosted: iCIMS's), a step the
 * run filled in an earlier document is judged as it stands, and TailorIT's own fill writes only what is empty
 * (engineGapFill). A document that replaced one mid-attempt (the résumé's parse reloading the profile) still has its
 * step filled by the filler, and so does any other adapter's step.
 * Through the real content runtime, with the fake worker's engine stand-in (content.testkit.ts `engine`) and a RunState
 * stored by the run before, as the worker keeps it for the tab.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { applicationOf } from '../adapters';
import { genericAdapter } from '../adapters/generic';
import type { Adapter } from '../adapters/types';
import { createRunState } from '../core/steps/machine';
import { stepSignature } from '../core/steps/signature';
import type { RunState, RunStatus } from '../core/types/run';
import { loadFixture, removeFixtures } from '../dom/fixture.testkit';
import { createFakeWorker, testVocab, trapUrl, type FakeWorker } from './content.testkit';
import { startContentRuntime, type ContentRuntime } from './runtime';

/** The step as the page's server serves it again: the answer posted kept ("Posted"), one box left empty. */
const PAGE = `<!doctype html><html><body><main>
  <form id="app">
    <h2>Candidate Profile</h2>
    <div role="alert" id="banner">Error: Invalid Data Error. Please check all information before trying again.</div>
    <label for="first">First name</label><input id="first" name="first" value="Posted">
    <label for="city">City</label><input id="city" name="city">
    <button type="button" id="next">Submit Profile</button>
  </form>
</main></body></html>`;

const ADDRESS = trapUrl('icims-served-again');
const APPLICATION = applicationOf(new URL(ADDRESS))!.applicationKey;
/** The step's signature, as the adapter below reads it. */
const STEP = stepSignature({ anchors: ['profile'] });

/** One step, not the last; `served`: the server serves a refused step again (iCIMS's quirk). */
function adapterOf(served: boolean): Adapter {
  return {
    ...genericAdapter,
    stepSignature: () => ({ anchors: ['profile'] }),
    nextButton: (root: Element) => root.querySelector<HTMLElement>('#next'),
    isFinalStep: () => 'not-final',
    ...(served ? { quirks: { errorsUntilPosted: true as const } } : {}),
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

/** The run's RunState as the earlier document left it on the step, `status`, its attempt counted once. */
function storedAt(status: RunStatus): RunState {
  const now = Date.now() - 1_000;
  return { ...createRunState({ applicationKey: APPLICATION, platform: 'lever', now }), status, stepSignature: STEP,
    stepAttempts: { [STEP]: 1 }, updatedAt: now };
}

/** The page loaded with `stored` held by the worker for the tab: the runtime starts as a new document's does. */
async function load(stored: RunState, adapter: Adapter) {
  const fixture = await loadFixture(document, PAGE);
  let fills = 0;
  const worker: FakeWorker = createFakeWorker({ engine: { fill: () => {
    fills += 1;
    // The filler writes every field again, as the reference's did over the step.
    for (const id of ['first', 'city']) {
      const input = fixture.doc.getElementById(id) as HTMLInputElement;
      input.value = 'Filler';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  } } });
  worker.platform.now = () => Date.now();
  await worker.platform.runtime.send({ v: 1, type: 'runstate/put', runState: stored });
  const runtime = await startContentRuntime(worker.platform, fixture.doc, { href: () => ADDRESS, isTop: true,
    settle: { quietMs: 60 }, engine: { pollMs: 20 }, adapters: () => [adapter] });
  runtimes.push(runtime);
  return { fixture, worker, runtime, fills: () => fills };
}

const valueOf = (doc: Document, id: string) => (doc.getElementById(id) as HTMLInputElement).value;

describe('a refused step the page’s server serves again (2026-12-15, iCIMS)', () => {
  it('is never filled by the filler again: judged as it stands, only its empty box written', async () => {
    // The run pressed the step's Submit in the earlier document (it waited for the page to turn); the server refused it.
    const { fixture, worker, runtime, fills } = await load(storedAt('wait-transition'), adapterOf(true));
    await vi.waitFor(() => expect(runtime.run?.ended).not.toBeNull(), { timeout: 20_000 });
    expect(runtime.run?.trigger).toBe('resume');
    expect(fills()).toBe(0);
    expect(worker.messages.filter((message) => message.type === 'engine/fill')).toHaveLength(0);
    // What was posted stays; the box left empty is TailorIT's own fill's (engineGapFill), never the filler's.
    expect(valueOf(fixture.doc, 'first')).toBe('Posted');
    expect(valueOf(fixture.doc, 'city')).not.toBe('');
    expect(valueOf(fixture.doc, 'city')).not.toBe('Filler');
    // The step's second attempt.
    expect(worker.runStates.at(-1)!.stepAttempts[STEP]).toBe(2);
  }, 30_000);

  it('still has the filler fill a step whose document replaced one mid-attempt (the résumé’s parse reloading it)',
    async () => {
      const { fixture, worker, runtime, fills } = await load(storedAt('fill-step'), adapterOf(true));
      await vi.waitFor(() => expect(runtime.run?.ended).not.toBeNull(), { timeout: 20_000 });
      expect(fills()).toBe(1);
      expect(worker.messages.filter((message) => message.type === 'engine/fill')).toHaveLength(1);
      expect(valueOf(fixture.doc, 'first')).toBe('Filler');
      // The attempt under way goes on (machine.ts MAX_STEP_RELOADS).
      expect(worker.runStates.at(-1)!.stepAttempts[STEP]).toBe(1);
    }, 30_000);

  it('leaves any other adapter’s step to the filler, as before', async () => {
    const { worker, runtime, fills } = await load(storedAt('wait-transition'), adapterOf(false));
    await vi.waitFor(() => expect(runtime.run?.ended).not.toBeNull(), { timeout: 20_000 });
    expect(fills()).toBe(1);
    expect(worker.messages.filter((message) => message.type === 'engine/fill')).toHaveLength(1);
  }, 30_000);
});
