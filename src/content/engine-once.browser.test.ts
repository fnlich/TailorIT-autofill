/*
 * 2026-12-07 (the owner: "sometimes, autofill is applied twice or more on some platforms (especially, ultipro, sometimes
 * workday, sometimes smartrecruiter)"): a step the autofill engine fills is filled by the reference's site filler once
 * per press, as the reference filled it (orchestrator.ts engineFillStep, core/steps/machine.ts FILLED):
 * - a filler that moves the page through the adapter's states itself (UltiPro's uploads the resume into its review and
 *   saves it back; Apple's chooses to apply by hand and presses its own Continue) leaves the step it filled: the run
 *   validates that one, never reading it as a step changed under it to fill again;
 * - the errors an engine step shows are the person's: no fix pass runs the filler over the whole step again.
 * 2026-12-08 (the owner: "In applytojob, first, all field is filled. but it is re-filled after I verify reCAPTCHA",
 * "Oraclecloud is same. when I submit, it is refilled again", and UltiPro's refill once its Submit was pressed): what
 * the filler did in a document is the document's (RunEnv.engineSteps). A run that goes on after its pause judges the
 * step it filled as it stands, a step drawn after a Submit was pressed is never filled by itself, and a fresh press of
 * Autofill fills its step again, as each press of the reference's did. The person's Cancel while the filler fills tells
 * it to stop and ends the run stopped, with nothing filled again after it.
 * The engine is the fake worker's stand-in (content.testkit.ts `engine`): engine/fill runs a function that writes the
 * page as a filler would. The reference's own page watch (Workday's, SmartRecruiters') is engine-nav.browser.test.ts's.
 * 2026-12-10 (wave 2; the owner's "sometimes myworkday": the next step not filled by itself after a page turn):
 * - (workday FX7) the step a filler leaves is the step filled only where the adapter says its filler moves the page
 *   itself (quirks.engineMovesSteps: UltiPro); elsewhere (Workday) a step the page turned to meanwhile is filled;
 * - (workday FX1) a filler that ended its own fill ('moved': Workday's own step check) is followed to the step the page
 *   shows; a stop asked of the filler ('stopped') still ends the run at once, the person's Cancel the worker told the
 *   filler before the frame heard it among them;
 * - (workday FX8) a frame whose filler still ends an earlier step's fill ('busy') is asked again.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, type Settings } from '../core/types/settings';
import { genericAdapter } from '../adapters/generic';
import type { Adapter } from '../adapters/types';
import { loadFixture, removeFixtures } from '../dom/fixture.testkit';
import { deadline } from '../dom/time';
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

/** The page's step is its form's state, as UltiPro's adapter reads its application and its resume review (2026-12-10:
 *  `quirks`, UltiPro's engineMovesSteps where a test's filler moves the page itself). */
function adapterOf(errors: () => Element[] = () => [], quirks?: Adapter['quirks']): Adapter {
  return {
    ...genericAdapter,
    stepSignature: (doc: Document) => ({ anchors: [`state:${doc.getElementById('app')?.getAttribute('data-state') ?? ''}`] }),
    nextButton: (root: Element) => root.querySelector<HTMLElement>('#next'),
    isFinalStep: () => 'not-final',
    errors: (root: Element) => [...(genericAdapter.errors?.(root) ?? []), ...errors().map((el) => ({ el }))],
    ...(quirks === undefined ? {} : { quirks }),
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

async function fillWith(filler: (doc: Document) => void, adapter: Adapter, settings?: Settings) {
  const fixture = await loadFixture(document, PAGE);
  let fills = 0;
  const worker = createFakeWorker({ ...(settings === undefined ? {} : { settings }), engine: { fill: () => {
    fills += 1;
    filler(fixture.doc);
  } } });
  const runtime = await startContentRuntime(worker.platform, fixture.doc, {
    href: () => trapUrl('engine-once'), isTop: true, settle: { quietMs: 60 }, engine: { pollMs: 20 },
    adapters: () => [adapter],
  });
  runtimes.push(runtime);
  const end = await runtime.fill({ dryRun: false });
  return { fixture, worker, runtime, end, fills: () => fills };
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
      // 2026-12-10 (workday FX7): an adapter whose filler moves the page itself says so (UltiPro's quirk).
    }, adapterOf(undefined, { engineMovesSteps: true }));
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

  it('judges the step it filled as it stands once a pause the page showed goes, never filling it again', async () => {
    // applytojob: the filler fills the form, the page's reCAPTCHA is left to the person; once they solved it, the run
    // carries on by itself, over the same step.
    const { fixture, worker, runtime, end, fills } = await fillWith((doc) => {
      write(doc, 'first', 'Alex');
      write(doc, 'city', 'Austin');
      const check = doc.createElement('div');
      check.className = 'g-recaptcha';
      check.setAttribute('data-sitekey', '6Lc_test');
      check.style.cssText = 'display:block;width:304px;height:78px';
      doc.getElementById('app')!.append(check);
    }, adapterOf());
    expect(end).toBe('paused');
    expect(worker.runStates.at(-1)).toMatchObject({ status: 'handoff', pauseReason: 'captcha' });
    fixture.doc.querySelector('.g-recaptcha')!.remove();
    await vi.waitFor(() => expect(worker.of('run/begin')).toHaveLength(2), { timeout: 5_000 });
    await vi.waitFor(() => expect(runtime.run?.ended).toBe('waiting'), { timeout: 10_000 });
    expect(fills()).toBe(1);
    expect(worker.messages.filter((message) => message.type === 'engine/fill')).toHaveLength(1);
    // What the filler wrote is still the step's.
    expect((fixture.doc.getElementById('first') as HTMLInputElement).value).toBe('Alex');
    expect(worker.reports.at(-1)!.fields.find((row) => row.label === 'First name')).toMatchObject({ status: 'filled' });
  });

  it('never fills a step the page draws after a Submit was pressed (UltiPro\'s documents dialog, Oracle\'s next page)',
    async () => {
      const auto: Settings = { ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, submit: 'auto' } };
      let presses = 0;
      const adapter = {
        ...adapterOf(),
        nextButton: () => null,
        submitButton: (root: Element) => root.querySelector<HTMLElement>('#next'),
        isFinalStep: (doc: Document) => (doc.getElementById('app')?.getAttribute('data-state') === 'choice'
          ? 'final' : 'unknown'),
      } as Adapter;
      const { fixture, worker, runtime, fills } = await fillWith((doc) => {
        write(doc, 'first', 'Alex');
        write(doc, 'city', 'Austin');
        doc.getElementById('next')!.addEventListener('click', () => {
          presses += 1;
          // The page asks something of its own after the Submit, drawn over the application.
          doc.getElementById('app')!.setAttribute('data-state', 'documents');
        });
      }, adapter, auto);
      await vi.waitFor(() => expect(presses).toBe(1), { timeout: 10_000 });
      expect(worker.of('submit/armed')).toHaveLength(1);
      await vi.waitFor(() => expect(worker.runStates.at(-1)!.stepSignature).not.toBe(
        worker.runStates.find((state) => state.status === 'validate')!.stepSignature), { timeout: 10_000 });
      await vi.waitFor(() => expect(runtime.run?.ended).toBe('review'), { timeout: 10_000 });
      expect(fills()).toBe(1);
      expect(worker.messages.filter((message) => message.type === 'engine/fill')).toHaveLength(1);
      expect(fixture.doc.getElementById('app')!.getAttribute('data-state')).toBe('documents');
    });

  it('fills the step again at a fresh press of Autofill, as each press of the reference\'s did', async () => {
    const { worker, runtime, end, fills } = await fillWith((doc) => {
      write(doc, 'first', 'Alex');
      write(doc, 'city', 'Austin');
    }, adapterOf());
    expect(end).toBe('waiting');
    expect(await runtime.fill({ dryRun: false })).toBe('waiting');
    expect(fills()).toBe(2);
    expect(worker.messages.filter((message) => message.type === 'engine/fill')).toHaveLength(2);
  });

  it('stops the step at the person\'s Cancel while the filler fills: the filler told, the run stopped, nothing again',
    async () => {
      const fixture = await loadFixture(document, PAGE);
      let fills = 0;
      let stops = 0;
      const worker = createFakeWorker({ engine: {
        fill: () => {
          fills += 1;
          write(fixture.doc, 'first', 'Alex');
        },
        // The filler goes on until it is told to stop, as the reference's does at its next checkpoint.
        poll: (stop) => {
          if (stop) stops += 1;
          return stops > 0 ? 'stopped' : 'filling';
        },
      } });
      const runtime = await startContentRuntime(worker.platform, fixture.doc, {
        href: () => trapUrl('engine-once'), isTop: true, settle: { quietMs: 60 }, engine: { pollMs: 20 },
        adapters: () => [adapterOf()],
      });
      runtimes.push(runtime);
      const ended = runtime.fill({ dryRun: false });
      await vi.waitFor(() => expect(fills).toBe(1));
      expect(await worker.platform.deliver({ v: 1, type: 'run/cancel' })).toEqual({ ok: true, data: {} });
      expect(await ended).toBe('stopped');
      expect(stops).toBe(1);
      expect(worker.runStates.at(-1)!.status).toBe('stopped');
      // Nothing goes on by itself after it.
      await deadline(600);
      expect(fills).toBe(1);
      expect(worker.of('run/begin')).toHaveLength(1);
      expect((fixture.doc.getElementById('first') as HTMLInputElement).value).toBe('Alex');
    });

  it('stops at once at the person\'s Cancel the worker told the filler before the frame heard it (2026-12-10): nothing '
    + 'filled after it', async () => {
    const fixture = await loadFixture(document, PAGE);
    let fills = 0;
    let polls = 0;
    const worker = createFakeWorker({ engine: {
      fill: () => {
        fills += 1;
        write(fixture.doc, 'first', 'Alex');
      },
      // The panel's Cancel (panel.ts): the worker tells the filler first, so its end reads 'stopped' though this run
      // asked nothing, before run/cancel reaches the frame (it never does here).
      poll: () => ((polls += 1) > 2 ? 'stopped' : 'filling'),
    } });
    const runtime = await startContentRuntime(worker.platform, fixture.doc, {
      href: () => trapUrl('engine-once'), isTop: true, settle: { quietMs: 60 }, engine: { pollMs: 20 },
      adapters: () => [adapterOf()],
    });
    runtimes.push(runtime);
    expect(await runtime.fill({ dryRun: false })).toBe('stopped');
    expect(worker.runStates.at(-1)!.status).toBe('stopped');
    // Nothing of TailorIT's own fill (the owner's D9) ran after it: City, which the profile answers, stays empty.
    expect(worker.of('plan/request')).toHaveLength(0);
    expect((fixture.doc.getElementById('city') as HTMLInputElement).value).toBe('');
    await deadline(600);
    expect(fills).toBe(1);
    expect(worker.of('engine/fill')).toHaveLength(1);
    expect(worker.of('run/begin')).toHaveLength(1);
  });

  it('fills the step the page turned to right after its fill, where the filler never moves the page itself (2026-12-10, '
    + 'workday FX7)', async () => {
    const { worker, end, fills } = await fillWith((doc) => {
      // Workday: the filler fills its step, and the page shows the next one by the time the run reads it (a late Save
      // and Continue, the person's Next).
      write(doc, 'first', 'Alex');
      write(doc, 'city', 'Austin');
      doc.getElementById('app')!.setAttribute('data-state', 'application');
    }, adapterOf());
    expect(end).toBe('waiting');
    // The step the page turned to is filled as the step it is, the one before remembered under its own signature.
    expect(fills()).toBe(2);
    const steps = worker.of('engine/fill').map((message) => message.step);
    expect(steps).toHaveLength(2);
    expect(steps[0]).toMatch(/^[a-f0-9]{16}$/);
    expect(steps[1]).toMatch(/^[a-f0-9]{16}$/);
    expect(steps[1]).not.toBe(steps[0]);
    const stored = worker.runStates.at(-1)!;
    expect(stored.status).toBe('wait-transition');
    expect(stored.stepSignature).toBe(steps[1]);
    expect(Object.values(stored.stepAttempts)).toEqual([1, 1]);
  });

  it('follows the step the page shows when the filler ended its own fill (\'moved\': Workday\'s own step check), never '
    + 'reading it as a Stop (2026-12-10, workday FX1)', async () => {
    const fixture = await loadFixture(document, PAGE);
    let fills = 0;
    let polls = 0;
    const worker = createFakeWorker({ engine: {
      fill: () => {
        fills += 1;
        write(fixture.doc, 'first', 'Alex');
      },
      poll: () => {
        if (fills > 1) return 'done';
        if ((polls += 1) < 2) return 'filling';
        // Workday's bar shows the next step mid-fill: the filler's own check ends its fill, nobody asking.
        fixture.doc.getElementById('app')!.setAttribute('data-state', 'application');
        return 'moved';
      },
    } });
    const runtime = await startContentRuntime(worker.platform, fixture.doc, {
      href: () => trapUrl('engine-once'), isTop: true, settle: { quietMs: 60 }, engine: { pollMs: 20 },
      adapters: () => [adapterOf()],
    });
    runtimes.push(runtime);
    expect(await runtime.fill({ dryRun: false })).toBe('waiting');
    expect(worker.runStates.some((state) => state.status === 'stopped')).toBe(false);
    // The next step is filled, by the filler, under its own signature.
    expect(fills).toBe(2);
    const steps = worker.of('engine/fill').map((message) => message.step);
    expect(new Set(steps).size).toBe(2);
    expect(worker.runStates.at(-1)!.stepSignature).toBe(steps[1]);
  });

  it('judges the step as it stands when the filler ended its own fill with no other step shown, never a Stop '
    + '(2026-12-10, workday FX1)', async () => {
    const fixture = await loadFixture(document, PAGE);
    let fills = 0;
    const worker = createFakeWorker({ engine: {
      fill: () => {
        fills += 1;
        write(fixture.doc, 'first', 'Alex');
        write(fixture.doc, 'city', 'Austin');
      },
      poll: () => 'moved',
    } });
    const runtime = await startContentRuntime(worker.platform, fixture.doc, {
      href: () => trapUrl('engine-once'), isTop: true, settle: { quietMs: 60 }, engine: { pollMs: 20 },
      adapters: () => [adapterOf()],
    });
    runtimes.push(runtime);
    expect(await runtime.fill({ dryRun: false })).toBe('waiting');
    expect(fills).toBe(1);
    expect(worker.runStates.at(-1)!.status).toBe('wait-transition');
    expect(worker.reports.at(-1)!.fields.find((row) => row.label === 'First name')).toMatchObject({ status: 'filled' });
  });

  it('asks again while the frame\'s filler still ends an earlier step\'s fill (\'busy\'), never reading that fill as '
    + 'this step\'s (2026-12-10, workday FX8)', async () => {
    const fixture = await loadFixture(document, PAGE);
    let asks = 0;
    let fills = 0;
    const worker = createFakeWorker({ engine: {
      fill: () => {
        asks += 1;
        if (asks < 3) return 'busy';
        fills += 1;
        write(fixture.doc, 'first', 'Alex');
        write(fixture.doc, 'city', 'Austin');
        return undefined;
      },
    } });
    const runtime = await startContentRuntime(worker.platform, fixture.doc, {
      href: () => trapUrl('engine-once'), isTop: true, settle: { quietMs: 60 }, engine: { pollMs: 20 },
      adapters: () => [adapterOf()],
    });
    runtimes.push(runtime);
    expect(await runtime.fill({ dryRun: false })).toBe('waiting');
    expect(fills).toBe(1);
    const asked = worker.of('engine/fill').map((message) => message.step);
    expect(asked).toHaveLength(3);
    expect(new Set(asked).size).toBe(1);
    // The filler filled the step: TailorIT's own fill had nothing left to write.
    expect(worker.of('plan/request')).toHaveLength(0);
    expect((fixture.doc.getElementById('city') as HTMLInputElement).value).toBe('Austin');
  });
});
