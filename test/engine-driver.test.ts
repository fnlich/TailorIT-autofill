/*
 * 2026-12-10 (wave 2; the owner: "sometimes myworkday", the next step not filled by itself after a page turn, with Next
 * and After page turn on Auto, in a tab in front, a background tab and an unfocused window): the driver's two changes
 * (engine/src/driver/fill-end.ts, used by engine/src/entries/content.ts):
 * - fillEnd: how a filler's run ended. A stop asked of it (the worker's `cancel`: the person's Cancel, the run's own stop
 *   at its cap) is 'cancelled' whatever it threw; the reference's CancelledError nobody asked for (the filler's own check
 *   of the page: Workday's step ownership once its bar shows another step) is 'moved', which the extension's run follows
 *   to the step the page shows; anything else it threw is 'failed'. Read as 'cancelled' before, it ended the run as the
 *   person's Stop;
 * - driverWait: the waits of the driver's `enter` (its control drawn, the application it opens drawn) are timed by the
 *   worker too while the document is hidden, as cancellableDelay times every fill's wait; a fill's Cancel or Skip never
 *   ends one, and a pending Skip is never taken by one. Shown, the page's timer alone, as before.
 * Engine modules, loaded afresh for each test with the page's world stood in for (chrome's port, the document's
 * visibility, its clock), as test/engine-hidden-waits.test.ts does; the tools' typecheck does not read them.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Sent = { kind: string; id: number; name: string; body: { ms: number } };
interface Cancellation {
  CancelledError: new () => Error;
  SkippedError: new () => Error;
  cancellableDelay(ms: number): Promise<void>;
  withCancellation<T>(signal: AbortSignal, task: () => Promise<T>, shouldContinue?: () => boolean): Promise<T>;
  withSkip<T>(task: () => Promise<T>): Promise<T>;
  skipCurrentField(): void;
}
interface FillEnd {
  fillEnd(error: unknown, stopAsked: boolean): 'cancelled' | 'moved' | 'failed';
  driverWait(ms: number): Promise<void>;
}

const CANCELLATION = '../engine/src/fill/methods/cancellation.ts';
const FILL_END = '../engine/src/driver/fill-end.ts';
const CONTENT_ENTRY = 'engine/src/entries/content.ts';

const sent: Sent[] = [];
let listeners: Array<(message: unknown) => void> = [];
let clock = 0;
let visibility: 'hidden' | 'visible' = 'hidden';

function fakeChrome() {
  return {
    runtime: {
      id: 'extension',
      lastError: undefined,
      connect: () => ({
        onMessage: { addListener: (listener: (message: unknown) => void) => listeners.push(listener) },
        onDisconnect: { addListener: () => undefined },
        postMessage: (message: Sent) => void sent.push(message),
      }),
    },
  };
}

/** The worker answers request `id` with `data`, `elapsedMs` later on the page's clock. */
async function answer(id: number, data: unknown, elapsedMs = 0): Promise<void> {
  clock += elapsedMs;
  for (const listener of listeners) listener({ kind: 'res', id, data });
  for (let turn = 0; turn < 5; turn += 1) await Promise.resolve();
}

/** Whether `promise` settled by now (after its pending callbacks): its outcome, or 'pending'. */
async function outcome(promise: Promise<unknown>): Promise<string> {
  let said = 'pending';
  promise.then(() => {
    said = 'resolved';
  }, (error: Error) => {
    said = `rejected ${error.name}`;
  });
  for (let turn = 0; turn < 10; turn += 1) await Promise.resolve();
  return said;
}

async function load<T>(path: string): Promise<T> {
  return await import(/* @vite-ignore */ path) as T;
}

beforeEach(() => {
  vi.resetModules();
  sent.length = 0;
  listeners = [];
  clock = 0;
  visibility = 'hidden';
  // The page's own timers, held back as a hidden page's are: nothing advances them unless a test does.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.stubGlobal('chrome', fakeChrome());
  vi.stubGlobal('document', { get visibilityState() {
    return visibility;
  } });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("how the driver says a filler's run ended (fillEnd)", () => {
  it("is 'moved' for the filler's own end nobody asked for, 'cancelled' for a stop asked, 'failed' for the rest", async () => {
    const { CancelledError, SkippedError } = await load<Cancellation>(CANCELLATION);
    const { fillEnd } = await load<FillEnd>(FILL_END);
    expect(fillEnd(new CancelledError(), false)).toBe('moved');
    expect(fillEnd(new CancelledError(), true)).toBe('cancelled');
    // Whatever a filler throws once it was told to stop is the stop's.
    expect(fillEnd(new Error('detached'), true)).toBe('cancelled');
    expect(fillEnd(new Error('detached'), false)).toBe('failed');
    expect(fillEnd(new SkippedError(), false)).toBe('failed');
    expect(fillEnd('not an error', false)).toBe('failed');
  });

  it("reads a fill its own page check ended (Workday's step ownership) as 'moved', and the worker's cancel as "
    + "'cancelled'", async () => {
    visibility = 'visible';
    const { cancellableDelay, withCancellation } = await load<Cancellation>(CANCELLATION);
    const { fillEnd } = await load<FillEnd>(FILL_END);
    // The filler owns its step while its bar shows it (sites/myworkday captureSiteFillOwnership): the bar moves on.
    let owns = true;
    const own = new AbortController();
    const moved = withCancellation(own.signal, () => cancellableDelay(1_000), () => owns).catch((error: unknown) => error);
    owns = false;
    vi.advanceTimersByTime(1_000);
    expect(fillEnd(await moved, own.signal.aborted)).toBe('moved');
    // The worker's `cancel` (the person's Cancel, the run's stop at its cap) aborts the driver's controller.
    const asked = new AbortController();
    const cancelled = withCancellation(asked.signal, () => cancellableDelay(1_000), () => true)
      .catch((error: unknown) => error);
    asked.abort();
    expect(fillEnd(await cancelled, asked.signal.aborted)).toBe('cancelled');
  });

  it("is the driver's own reading of every end of a filler's run (entries/content.ts start)", async () => {
    const { readFileSync } = await import('node:fs');
    const source = readFileSync(new URL(`../${CONTENT_ENTRY}`, import.meta.url), 'utf8');
    expect(source).toMatch(/outcome = fillEnd\(error, controller\.signal\.aborted\);/);
    expect(source).not.toMatch(/instanceof CancelledError/);
    // The enter loops' wait is driverWait.
    expect(source).toMatch(/function wait\(ms\) \{\s*return driverWait\(ms\);\s*\}/);
  });
});

describe("the driver's waits (driverWait)", () => {
  it("ends on the worker's answer while the document is hidden, the page timer held back", async () => {
    const { driverWait } = await load<FillEnd>(FILL_END);
    const waited = driverWait(1_500);
    expect(sent).toEqual([{ kind: 'req', id: 1, name: 'workdayDelay', body: { ms: 1_500 } }]);
    expect(await outcome(waited)).toBe('pending');
    await answer(1, { elapsed: true }, 1_500);
    expect(await outcome(waited)).toBe('resolved');
  });

  it('asks the worker nothing while the document is shown: the page timer alone, as before', async () => {
    visibility = 'visible';
    const { driverWait } = await load<FillEnd>(FILL_END);
    const waited = driverWait(400);
    expect(sent).toEqual([]);
    expect(await outcome(waited)).toBe('pending');
    vi.advanceTimersByTime(400);
    expect(await outcome(waited)).toBe('resolved');
  });

  it("is never ended by a fill's Cancel or Skip, and never takes a Skip meant for the fill", async () => {
    visibility = 'visible';
    const { cancellableDelay, withCancellation, withSkip, skipCurrentField } = await load<Cancellation>(CANCELLATION);
    const { driverWait } = await load<FillEnd>(FILL_END);
    // A fill begins (and is cancelled) while `enter` waits.
    const stop = new AbortController();
    const fill = withCancellation(stop.signal, () => cancellableDelay(5_000));
    const waited = driverWait(300);
    stop.abort();
    expect(await outcome(fill)).toBe('rejected CancelledError');
    expect(await outcome(waited)).toBe('pending');
    // A Skip asked with no field under way waits for the fill's next field, never for the driver's wait.
    skipCurrentField();
    vi.advanceTimersByTime(300);
    expect(await outcome(waited)).toBe('resolved');
    const field = withSkip(() => cancellableDelay(100));
    expect(await outcome(field)).toBe('rejected SkippedError');
  });
});
