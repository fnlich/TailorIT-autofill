/*
 * 2026-12-17 (the owner, with two screenshots: a compensation box they typed "160000" into, and "Do you have any
 * relatives working at ...?" with "No" chosen, each still an empty circle in the panel's list: "I did change some input,
 * but extension bullets is not updated.(not checked) / currently sync with extension bullets and input is not working
 * well / Find the reason and fix it"): the person's input while the run still works (the engine's fill, TailorIT's own
 * fill after it, a draft it waits for) was dropped (orchestrator.ts personInput reads input at rest only), and the rows
 * the run then rested with were read before it: the lists kept the field empty until the person's next input on the
 * page. Now the rows are read again once the run rests (end), as the person's input at rest reads them.
 * The run's own fill is held at its first plan (the worker's answer waits) while the person clicks and types, so their
 * input is heard while the run works.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { genericAdapter } from '../adapters/generic';
import type { Adapter } from '../adapters/types';
import { CAUTIOUS_SETTINGS } from '../core/plan/settings.testkit';
import { loadFixture, removeFixtures, type Fixture } from '../dom/fixture.testkit';
import { rowProgressOf, type FrameReport } from '../shared/report';
import { createFakeWorker, testVocab, trapUrl, type FakeWorker, type TestPlatform } from './content.testkit';
import { startContentRuntime, type ContentRuntime } from './runtime';

const COMPENSATION = 'What are your total compensation expectations? What is important to you regarding compensation?';
const RELATIVES = 'Do you have any relatives working at Acme?';

const PAGE = `<!doctype html><html><body><main>
  <form id="app" data-state="one">
    <label for="first">First name</label><input id="first" name="first" required>
    <p id="note">Answer each question below.</p>
    <label for="comp">${COMPENSATION}</label><textarea id="comp" name="comp" required></textarea>
    <fieldset><legend>${RELATIVES}</legend>
      <label><input type="radio" name="rel" id="rel-yes" value="yes" required> Yes</label>
      <label><input type="radio" name="rel" id="rel-no" value="no"> No</label>
    </fieldset>
    <button type="button" id="next">Next</button>
  </form>
</main></body></html>`;

/** The generic adapter, with the page's one step and its Next. */
function adapterOf(): Adapter {
  return {
    ...genericAdapter,
    stepSignature: (doc: Document) => ({ anchors: [`state:${doc.getElementById('app')?.getAttribute('data-state')}`] }),
    nextButton: (root: Element) => root.querySelector<HTMLElement>('#next'),
    isFinalStep: () => 'not-final',
  } as Adapter;
}

/** The reference filler's list of the step: it filled the first name and left the two questions. */
const PROGRESS = { fields: [{ label: 'First name', required: true }, { label: COMPENSATION, required: true },
  { label: RELATIVES, required: true }], current: null, filled: ['First name'], missing: [COMPENSATION, RELATIVES],
  sections: [] };

beforeAll(() => {
  testVocab();
});

const runtimes: ContentRuntime[] = [];
afterEach(() => {
  for (const runtime of runtimes.splice(0)) runtime.stop();
  removeFixtures(document);
});

/** `platform` with the run's first plan request held until `release`: the run works on meanwhile, waiting for it. */
function holdingFirstPlan(platform: TestPlatform): { platform: TestPlatform; held: Promise<void>; release: () => void } {
  let release = (): void => undefined;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  let reached = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    reached = resolve;
  });
  let first = true;
  const runtime = Object.create(platform.runtime, {
    send: { value: async (message: unknown) => {
      if (first && (message as { type?: string } | null)?.type === 'plan/request') {
        first = false;
        reached();
        await released;
      }
      return platform.runtime.send(message as Parameters<TestPlatform['runtime']['send']>[0]);
    } },
  }) as TestPlatform['runtime'];
  return { platform: { ...platform, runtime }, held, release };
}

/** The person's own click at an element. */
async function personClicks(fixture: Fixture, el: Element): Promise<void> {
  el.scrollIntoView({ block: 'center' });
  const box = el.getBoundingClientRect();
  await userEvent.click(fixture.frame, { position: { x: box.left + box.width / 2, y: box.top + box.height / 2 } });
}

const lastReport = (worker: FakeWorker): FrameReport => worker.reports.at(-1)!;
function progressOfRow(worker: FakeWorker, label: string): string {
  const row = lastReport(worker).fields.find((candidate) => candidate.label === label);
  if (row === undefined) throw new Error(`no row "${label}"`);
  return rowProgressOf(row);
}

/** A run on the page, by the engine's filler (`engine`) or TailorIT's own, held at its first plan while `person` acts;
 *  the run's end, its worker and the page. */
async function runWhile(engine: boolean, person: (fixture: Fixture) => Promise<void>):
  Promise<{ end: string; worker: FakeWorker; fixture: Fixture }> {
  const fixture = await loadFixture(document, PAGE);
  const worker = createFakeWorker({ settings: CAUTIOUS_SETTINGS, ...(engine ? { engine: {
    fill: () => {
      const input = fixture.doc.getElementById('first') as HTMLInputElement;
      input.value = 'Alex';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    },
    poll: () => ({ state: 'done', progress: PROGRESS }) } } : {}) });
  const holding = holdingFirstPlan(worker.platform);
  const runtime = await startContentRuntime(holding.platform, fixture.doc, {
    href: () => trapUrl('answered-while-working'), isTop: true, settle: { quietMs: 60 }, engine: { pollMs: 20 },
    adapters: () => [adapterOf()],
  });
  runtimes.push(runtime);
  const filling = runtime.fill({ dryRun: false });
  await holding.held;
  await person(fixture);
  holding.release();
  return { end: await filling, worker, fixture };
}

/** The person answers both questions: types a figure, and chooses "No". */
async function answersBoth(fixture: Fixture): Promise<void> {
  await personClicks(fixture, fixture.doc.getElementById('comp')!);
  await userEvent.keyboard('160000');
  await personClicks(fixture, fixture.doc.getElementById('rel-no')!);
}

describe('the person’s answers while the run works', () => {
  for (const engine of [true, false]) {
    it(`read filled once the run rests, with no input after it (${engine ? 'the engine’s step' : 'TailorIT’s own fill'})`,
      async () => {
        const { end, worker, fixture } = await runWhile(engine, answersBoth);
        // Every required field answered: the run rests for the person's own Next.
        expect(end).toBe('waiting');
        expect((fixture.doc.getElementById('comp') as HTMLTextAreaElement).value).toBe('160000');
        expect((fixture.doc.getElementById('rel-no') as HTMLInputElement).checked).toBe(true);
        // The rest's own read (LEFT_REFRESH_MS after it began) and its report.
        await vi.waitFor(() => {
          expect(progressOfRow(worker, COMPENSATION)).toBe('filled');
          expect(progressOfRow(worker, RELATIVES)).toBe('filled');
        }, { timeout: 3_000 });
        // Theirs, never the run's: nothing written by it.
        for (const label of [COMPENSATION, RELATIVES]) {
          expect(lastReport(worker).fields.find((row) => row.label === label)).toMatchObject({ wrote: false,
            detail: { filledByYou: true } });
        }
      });
  }

  it('leaves a field the person did not answer missing, whatever else they clicked', async () => {
    const { worker } = await runWhile(true, async (fixture) => {
      await personClicks(fixture, fixture.doc.getElementById('note')!);
      await personClicks(fixture, fixture.doc.getElementById('rel-no')!);
    });
    await vi.waitFor(() => expect(progressOfRow(worker, RELATIVES)).toBe('filled'), { timeout: 3_000 });
    expect(progressOfRow(worker, COMPENSATION)).toBe('missing');
  });
});
