/*
 * 2026-12-09 (the owner: "every element filled and the application completed end to end with no human, in every case,
 * including background tabs and unfocused windows"): the engine's waits while their document is hidden. Chrome checks a
 * hidden page's timers once a second, and a chain of them once a minute after five minutes hidden; the reference had the
 * worker time Workday's delays of 2 s or less (on *.myworkdayjobs.com alone). Every wait of every site is timed so now:
 * - fill/methods/cancellation.ts cancellableDelay (and so utils/delay, getTargetOrTimeout and Workday's delay, of any
 *   length): while hidden, the worker's answer to `workdayDelay` ends the wait once its time passed on the page's clock,
 *   the page's own timer held back as a hidden page's is (fake timers never advanced); a longer wait asks again for what
 *   is left; a cancel or skip still ends it at once; a refused or early answer leaves it to the page's timer; shown, the
 *   worker is asked nothing;
 * - fill/methods/observer.ts waitForCondition: while hidden, the condition is read at each change of the whole document
 *   (with no observeTarget) and at each poll the worker times, and its timeout is the clock's;
 * - background/handlers/workdayDelay.ts: answers every frame of the engine (myworkdaysite.com and iCIMS too), up to 30 s.
 * Engine modules, loaded afresh for each test with the page's world stood in for (chrome's port, the document's
 * visibility, its clock); the tools' typecheck does not read them.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Sent = { kind: string; id: number; name: string; body: { ms: number } };
interface Cancellation {
  cancellableDelay(ms: number): Promise<void>;
  withCancellation<T>(signal: AbortSignal, task: () => Promise<T>, shouldContinue?: () => boolean): Promise<T>;
  withSkip<T>(task: () => Promise<T>): Promise<T>;
  skipCurrentField(): void;
}
interface Observer {
  waitForCondition(condition: () => unknown, options?: Record<string, unknown>): Promise<boolean>;
}

const CANCELLATION = '../engine/src/fill/methods/cancellation.ts';
const OBSERVER = '../engine/src/fill/methods/observer.ts';
const WORKDAY_DELAY = '../engine/src/sites/myworkday/delay.ts';
const HANDLER = '../engine/src/background/handlers/workdayDelay.ts';

const sent: Sent[] = [];
let listeners: Array<(message: unknown) => void> = [];
let clock = 0;
let visibility: 'hidden' | 'visible' = 'hidden';
const visibilityListeners = new Set<() => void>();

/** The page's document as the engine reads it: its visibility, its root and its visibilitychange. */
const page = {
  get visibilityState() {
    return visibility;
  },
  documentElement: { nodeType: 1 },
  addEventListener: (type: string, listener: () => void) => {
    if (type === 'visibilitychange') visibilityListeners.add(listener);
  },
  removeEventListener: (type: string, listener: () => void) => {
    if (type === 'visibilitychange') visibilityListeners.delete(listener);
  },
};

/** The page's MutationObservers: each records what it watches, and a test calls them back. */
class PageObserver {
  static made: PageObserver[] = [];
  target: unknown = null;
  disconnected = false;
  constructor(private readonly callback: () => void) {
    PageObserver.made.push(this);
  }
  observe(target: unknown) {
    this.target = target;
  }
  disconnect() {
    this.disconnected = true;
  }
  /** The page changed what it watches. */
  change() {
    if (!this.disconnected) this.callback();
  }
}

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
  // The answer's promise callbacks.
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
  visibilityListeners.clear();
  PageObserver.made = [];
  // The page's own timers, held back as a hidden page's are: nothing advances them unless a test does.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.stubGlobal('chrome', fakeChrome());
  vi.stubGlobal('document', page);
  vi.stubGlobal('MutationObserver', PageObserver);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a hidden document's waits, timed by the worker", () => {
  it('ends when the worker says its time passed, the page timer held back', async () => {
    const { cancellableDelay } = await load<Cancellation>(CANCELLATION);
    const waited = cancellableDelay(5_000);
    expect(sent).toEqual([{ kind: 'req', id: 1, name: 'workdayDelay', body: { ms: 5_000 } }]);
    await answer(1, { elapsed: true }, 5_000);
    expect(await outcome(waited)).toBe('resolved');
  });

  it('asks again for what is left of a wait longer than the worker times at once', async () => {
    const { cancellableDelay } = await load<Cancellation>(CANCELLATION);
    const waited = cancellableDelay(45_000);
    expect(sent.map((message) => message.body.ms)).toEqual([30_000]);
    await answer(1, { elapsed: true }, 30_000);
    expect(sent.map((message) => message.body.ms)).toEqual([30_000, 15_000]);
    expect(await outcome(waited)).toBe('pending');
    await answer(2, { elapsed: true }, 15_000);
    expect(await outcome(waited)).toBe('resolved');
  });

  it('leaves the wait to the page timer when the worker refuses, or answers before its time', async () => {
    const { cancellableDelay } = await load<Cancellation>(CANCELLATION);
    const refused = cancellableDelay(500);
    await answer(1, { elapsed: false }, 500);
    expect(await outcome(refused)).toBe('pending');
    const early = cancellableDelay(800);
    await answer(2, { elapsed: true }, 100);
    expect(await outcome(early)).toBe('pending');
    expect(sent).toHaveLength(2);
    vi.advanceTimersByTime(800);
    expect(await outcome(refused)).toBe('resolved');
    expect(await outcome(early)).toBe('resolved');
  });

  it("is cancelled and skipped at once within a fill, and the worker's late answer changes nothing", async () => {
    const { cancellableDelay, withCancellation, withSkip, skipCurrentField } = await load<Cancellation>(CANCELLATION);
    const stop = new AbortController();
    const cancelled = withCancellation(stop.signal, () => cancellableDelay(2_000));
    stop.abort();
    expect(await outcome(cancelled)).toBe('rejected CancelledError');
    await answer(1, { elapsed: true }, 2_000);
    const skipped = withSkip(() => cancellableDelay(2_000));
    skipCurrentField();
    expect(await outcome(skipped)).toBe('rejected SkippedError');
    await answer(2, { elapsed: true }, 2_000);
    expect(sent).toHaveLength(2);
  });

  it("times Workday's delays of any length (the reference's 2 s and less alone)", async () => {
    const { delay } = await load<{ delay(ms: number): Promise<void> }>(WORKDAY_DELAY);
    const waited = delay(2_500);
    expect(sent.map((message) => [message.name, message.body.ms])).toEqual([['workdayDelay', 2_500]]);
    await answer(1, { elapsed: true }, 2_500);
    expect(await outcome(waited)).toBe('resolved');
  });

  it('asks the worker nothing while the document is shown: the page timer alone', async () => {
    visibility = 'visible';
    const { cancellableDelay } = await load<Cancellation>(CANCELLATION);
    const waited = cancellableDelay(100);
    expect(sent).toEqual([]);
    expect(await outcome(waited)).toBe('pending');
    vi.advanceTimersByTime(100);
    expect(await outcome(waited)).toBe('resolved');
  });
});

describe("a hidden document's waitForCondition", () => {
  it('reads its condition at each change of the whole document, with no observeTarget', async () => {
    const { waitForCondition } = await load<Observer>(OBSERVER);
    let ready = false;
    const waited = waitForCondition(() => ready, { timeout: 60_000, interval: 50 });
    const [observer] = PageObserver.made;
    expect(observer?.target).toBe(page.documentElement);
    observer!.change();
    expect(await outcome(waited)).toBe('pending');
    ready = true;
    observer!.change();
    expect(await outcome(waited)).toBe('resolved');
    await expect(waited).resolves.toBe(true);
    expect(observer!.disconnected).toBe(true);
  });

  it('polls on the worker\'s timer and times out on the clock, the page timers held back', async () => {
    const { waitForCondition } = await load<Observer>(OBSERVER);
    let reads = 0;
    const waited = waitForCondition(() => {
      reads += 1;
      return false;
    }, { timeout: 250, interval: 50 });
    // One read at once; each poll is asked of the worker at HIDDEN_POLL_MIN_MS at most (100 ms here).
    expect(reads).toBe(1);
    expect(sent.map((message) => message.body.ms)).toEqual([100]);
    await answer(1, { elapsed: true }, 100);
    expect(reads).toBe(2);
    await answer(2, { elapsed: true }, 100);
    expect(reads).toBe(3);
    // What is left of the timeout: 50 ms.
    expect(sent.map((message) => message.body.ms)).toEqual([100, 100, 50]);
    await answer(3, { elapsed: true }, 50);
    await expect(waited).resolves.toBe(false);
  });

  it('watches nothing more and asks the worker nothing while the document is shown', async () => {
    visibility = 'visible';
    const { waitForCondition } = await load<Observer>(OBSERVER);
    let ready = false;
    const waited = waitForCondition(() => ready, { timeout: 1_000, interval: 50 });
    expect(PageObserver.made).toEqual([]);
    expect(sent).toEqual([]);
    // Hidden meanwhile: from then on the whole document and the worker's polls too.
    visibility = 'hidden';
    for (const listener of visibilityListeners) listener();
    expect(PageObserver.made).toHaveLength(1);
    expect(sent).toHaveLength(1);
    ready = true;
    vi.advanceTimersByTime(50);
    await expect(waited).resolves.toBe(true);
  });
});

describe("the worker's timer for a hidden document's waits (workdayDelay)", () => {
  type Handler = (req: { body?: unknown; sender?: unknown }, res: { send(data: unknown): void }) => Promise<void>;

  async function asked(body: unknown, url: string): Promise<unknown> {
    const { default: handler } = await load<{ default: Handler }>(HANDLER);
    let said: unknown = 'unanswered';
    const done = handler({ body, sender: { url, tab: { id: 7, url } } }, { send: (data) => {
      said = data;
    } });
    await vi.advanceTimersByTimeAsync(30_000);
    await done;
    return said;
  }

  it('answers every frame of the engine after its time, Workday\'s myworkdaysite.com and iCIMS among them', async () => {
    expect(await asked({ ms: 1_500 }, 'https://acme.wd5.myworkdaysite.com/recruiting/acme/jobs/apply')).toEqual({ elapsed: true });
    expect(await asked({ ms: 30_000 }, 'https://careers-acme.icims.com/jobs/1/job/login')).toEqual({ elapsed: true });
  });

  it('refuses a wait of nothing, of more than 30 s or of no number', async () => {
    const url = 'https://careers-acme.icims.com/jobs/1/job/login';
    expect(await asked({ ms: 0 }, url)).toEqual({ elapsed: false });
    expect(await asked({ ms: 30_001 }, url)).toEqual({ elapsed: false });
    expect(await asked({ ms: '5' }, url)).toEqual({ elapsed: false });
    expect(await asked(undefined, url)).toEqual({ elapsed: false });
  });
});
