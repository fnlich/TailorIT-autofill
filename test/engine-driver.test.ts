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

// 2026-12-10 (the audit's S3-02): a fill a filler begins itself while the driver runs none (its own next page after the
// person's Next: ADP's tax-credit screening, a questionnaire's continuation, Apple's step) is asked of the worker, and run
// as the run it adopts it as; and a questionnaire's continuation waits for the driver, not the reference's sidebar.
// 2026-12-10 (the audit's review, B-1): one the worker refuses or does not answer never runs, and its filler's armed
// continuation is dropped (`drop`).
interface SelfFills {
  createSelfFills(deps: {
    post(message: Record<string, unknown>): boolean;
    busy(): boolean;
    probe(): unknown;
    adopt(filler: unknown, start: Record<string, unknown>,
      fill: (signal: AbortSignal, shouldContinue: () => boolean) => Promise<unknown>): Promise<unknown>;
    decline(runId: string): void;
    drop(filler: unknown): void;
  }): { hear(filler: { fillForm: (...args: unknown[]) => unknown }): void; answered(message: Record<string, unknown>): void };
}
const SELF_FILL = '../engine/src/driver/self-fill.ts';
const READINESS = '../engine/src/sites/native-questionnaire/readiness.ts';
const DRIVER_CONSTANTS = '../engine/src/constants/driver.ts';

/** A driver's self-fills over a filler whose fillForm records its arguments; what the driver posted, adopted, declined
 *  and dropped. */
async function selfFills(options: { busy?: () => boolean } = {}) {
  const { createSelfFills } = await load<SelfFills>(SELF_FILL);
  const posted: Array<Record<string, unknown>> = [];
  const adopted: Array<Record<string, unknown>> = [];
  const declined: string[] = [];
  const dropped: unknown[] = [];
  const calls: unknown[][] = [];
  const filler = { fillForm: async (...args: unknown[]) => (calls.push(args), 'filled') };
  const fills = createSelfFills({
    post: (message) => (posted.push(message), true),
    busy: options.busy ?? (() => false),
    probe: () => ({ site: 'adpTaxCredits' }),
    adopt: async (_filler, start, fill) => {
      adopted.push(start);
      const controller = new AbortController();
      return fill(controller.signal, () => !controller.signal.aborted);
    },
    decline: (runId) => void declined.push(runId),
    drop: (made) => void dropped.push(made),
  });
  fills.hear(filler);
  return { fills, filler, posted, adopted, declined, dropped, calls };
}

describe('a fill its filler began itself (driver/self-fill.ts)', () => {
  it('posts self-start for a fill the driver did not start, and runs it as the run the worker adopts it as', async () => {
    const env = await selfFills();
    const filled = env.filler.fillForm(true);
    expect(env.posted).toEqual([{ kind: 'event', event: 'self-start', ref: 1, data: { site: 'adpTaxCredits' } }]);
    expect(env.calls).toEqual([]);
    env.fills.answered({ kind: 'cmd', cmd: 'adopt', ref: 1, runId: 'run-2', disableUploadResume: false });
    expect(await filled).toBe('filled');
    expect(env.adopted).toEqual([{ kind: 'cmd', cmd: 'adopt', ref: 1, runId: 'run-2', disableUploadResume: false }]);
    // Its own first argument (fromAgent), and the run's stop: the person's Cancel reaches it.
    expect(env.calls).toHaveLength(1);
    expect(env.calls[0]![0]).toBe(true);
    expect(env.calls[0]![1]).toBeInstanceOf(AbortSignal);
    expect((env.calls[0]![2] as () => boolean)()).toBe(true);
  });

  // 2026-12-10 (the audit's review, B-1): the worker refuses it under After page turn Manual, after a Stop, past the
  // while, beside a press or a run of TailorIT's own: no run stands behind it, so nothing of it runs.
  it('drops a fill the worker refuses: nothing of it runs, and its filler\'s armed continuation goes', async () => {
    const env = await selfFills();
    const filled = env.filler.fillForm(false);
    env.fills.answered({ kind: 'cmd', cmd: 'adopt', ref: 1, runId: null });
    expect(await filled).toBeUndefined();
    expect(env.adopted).toEqual([]);
    expect(env.calls).toEqual([]);
    expect(env.dropped).toEqual([env.filler]);
  });

  it('drops a fill nothing can be asked about (no port), and one begun while another is asked about', async () => {
    const { createSelfFills } = await load<SelfFills>(SELF_FILL);
    const calls: unknown[][] = [];
    const dropped: unknown[] = [];
    const filler = { fillForm: async (...args: unknown[]) => (calls.push(args), 'filled') };
    const unheard = createSelfFills({ post: () => false, busy: () => false, probe: () => ({}), adopt: async () => 'x',
      decline: () => undefined, drop: (made) => void dropped.push(made) });
    unheard.hear(filler);
    expect(await filler.fillForm(false)).toBeUndefined();
    expect(calls).toEqual([]);
    expect(dropped).toEqual([filler]);
    // Two of its own at once: the second waits for nothing and fills nothing; the first one's answer decides.
    const env = await selfFills();
    const first = env.filler.fillForm(false);
    expect(await env.filler.fillForm(false)).toBeUndefined();
    expect(env.posted).toHaveLength(1);
    env.fills.answered({ kind: 'cmd', cmd: 'adopt', ref: 1, runId: null });
    expect(await first).toBeUndefined();
    expect(env.calls).toEqual([]);
  });

  it("passes the driver's own fill, and a fill begun inside one, through untouched", async () => {
    const env = await selfFills({ busy: () => true });
    expect(await env.filler.fillForm(false, 'signal', 'shouldContinue')).toBe('filled');
    expect(env.posted).toEqual([]);
    expect(env.calls).toEqual([[false, 'signal', 'shouldContinue']]);
  });

  it("drops a fill not answered within SELF_START_WAIT_MS, and ends the worker's run answered too late, "
    + "or overtaken by the driver's own fill", async () => {
    const { SELF_START_WAIT_MS } = await load<{ SELF_START_WAIT_MS: number }>(DRIVER_CONSTANTS);
    const late = await selfFills();
    const filled = late.filler.fillForm(false);
    vi.advanceTimersByTime(SELF_START_WAIT_MS - 1);
    expect(await outcome(filled)).toBe('pending');
    vi.advanceTimersByTime(1);
    // 2026-12-10 (the audit's review, B-1): no answer in time, no run behind it: nothing of it runs.
    expect(await filled).toBeUndefined();
    expect(late.calls).toEqual([]);
    expect(late.dropped).toEqual([late.filler]);
    late.fills.answered({ kind: 'cmd', cmd: 'adopt', ref: 1, runId: 'run-late' });
    expect(late.declined).toEqual(['run-late']);
    // The person pressed Autofill while the worker was asked: the press's fill fills the page, this one never runs.
    let busy = false;
    const overtaken = await selfFills({ busy: () => busy });
    const begun = overtaken.filler.fillForm(false);
    busy = true;
    overtaken.fills.answered({ kind: 'cmd', cmd: 'adopt', ref: 1, runId: 'run-3' });
    expect(await begun).toBeUndefined();
    expect(overtaken.declined).toEqual(['run-3']);
    expect(overtaken.calls).toEqual([]);
    // The press's fill goes on: nothing of its filler is dropped under it.
    expect(overtaken.dropped).toEqual([]);
    // Refused while the press's fill goes on: the same.
    const refused = await selfFills({ busy: () => busy });
    busy = false;
    const asked = refused.filler.fillForm(false);
    busy = true;
    refused.fills.answered({ kind: 'cmd', cmd: 'adopt', ref: 1, runId: null });
    expect(await asked).toBeUndefined();
    expect([refused.calls, refused.dropped, refused.declined]).toEqual([[], [], []]);
  });

  it("is the driver's own handling of every filler it makes (entries/content.ts)", async () => {
    const { readFileSync } = await import('node:fs');
    const source = readFileSync(new URL(`../${CONTENT_ENTRY}`, import.meta.url), 'utf8');
    expect(source).toMatch(/setAutofillInstance\(made\);\s*selfFills\.hear\(made\);/);
    expect(source).toMatch(/message\.cmd === 'adopt'\) selfFills\.answered\(message\)/);
    // 2026-12-10 (the audit's review, B-6): the wake makes only a filler that goes on by itself on a new page, and the
    // probe says whether the frame's does (the class's `continuesOnNextPage`: the native questionnaires').
    expect(source).toMatch(/message\.cmd === 'wake'\) \{[\s\S]{0,700}?if \(continuesOnNextPage\(\)\) keeper\.get\(\);/);
    expect(source).toContain("continues: !!site && continuesOnNextPage()");
    const factory = readFileSync(new URL('../engine/src/fill/crawler/factory.ts', import.meta.url), 'utf8')
      .replace(/\s+/g, ' ');
    expect(factory).toContain('static continuesOnNextPage() { const targetName = getTargetName(); return !!targetName '
      + '&& (SITE_AUTOFILL_CLASSES[targetName] as { continuesOnNextPage?: boolean } | undefined) '
      + '?.continuesOnNextPage === true; }');
    expect(source).toMatch(/idle: \(\) => run === null/);
    // 2026-12-10 (the audit's review, B-1): a refused fill's filler drops its armed continuation, and so does the
    // worker's cancel where no fill goes on (the person's Stop or Cancel after the run ended, the agent letting go).
    const flat = source.replace(/\s+/g, ' ');
    expect(flat).toContain('drop: filler => dropContinuation(filler)');
    expect(flat).toMatch(new RegExp(String.raw`function cancel\(runId\) \{[^}]{0,400}`
      + String.raw`if \(!run\) \{ dropContinuation\(keeper\.current\(\)\); return; \}`));
  });

  // 2026-12-10 (the audit's review, B-1): each filler that fills its next page by itself drops what it armed for it, on
  // the driver's word and in its own cancel (the person's Stop of a run).
  it('has every filler that fills its next page by itself drop what it armed for it (dropContinuation)', async () => {
    const { readFileSync } = await import('node:fs');
    const flat = (path: string) => readFileSync(new URL(`../engine/src/sites/${path}`, import.meta.url), 'utf8')
      .replace(/\s+/g, ' ');
    const questionnaire = flat('native-questionnaire/index.ts');
    expect(questionnaire).toContain('dropContinuation() { this.stopTransition?.(); this.restoring = false; '
      + 'this.continuationActive = false; clearContinuation(sessionStorage); }');
    expect(questionnaire).toContain('this.cancel = async () => { this.dropContinuation(); await originalCancel(); };');
    const adp = flat('adp-taxcredits/index.ts');
    expect(adp).toContain('dropContinuation() { this.stopContinuation?.(); this.stopContinuation = null; }');
    expect(adp).toContain('this.cancel = async () => { this.dropContinuation(); this.stopProgress?.(); '
      + 'await baseCancel(); };');
    const apple = flat('apple/index.ts');
    expect(apple).toContain('dropContinuation() { if (this.continueRefillCaptureHandler) { '
      + 'document.removeEventListener("click", this.continueRefillCaptureHandler, true); } '
      + 'this.continueRefillCaptureHandler = null; }');
    expect(apple).toContain('this.cancel = async () => { this.dropContinuation(); await baseCancel(); };');
    const icims = flat('icims/index.ts');
    expect(icims).toContain('async dropContinuation() { this.authAutofillCancelled = true; '
      + 'this.continueAutofillContext = null; '
      + 'await sendToBackground({ name: "icimsTabContinuation", body: { action: "cancel" } }).catch(() => null); '
      + 'await sendToBackground({ name: "icimsAuthContinuation", body: { action: "cancel" } }).catch(() => null); '
      + 'try { clearIcimsJobDetailAutofill(window.sessionStorage); } catch {} }');
    expect(icims).toContain('this.stopCredentialProgress = null; await this.dropContinuation(); await baseCancel(); '
      + 'this.executionOwner?.cancel(); };');
  });
});

describe("a questionnaire's continuation (sites/native-questionnaire/readiness.ts)", () => {
  it('is ready once the driver is there and runs no fill of its own, never on the reference\'s sidebar', async () => {
    const { isSidebarReady } = await load<{ isSidebarReady(root?: unknown): boolean }>(READINESS);
    const key = Symbol.for('tailorit-autofill.engine');
    const world = globalThis as Record<symbol, unknown>;
    const before = world[key];
    try {
      delete world[key];
      expect(isSidebarReady()).toBe(false);
      let idle = true;
      world[key] = { idle: () => idle };
      expect(isSidebarReady()).toBe(true);
      // The person's press fills the page now: the continuation waits, and the press's fill clears it (`restoring`).
      idle = false;
      expect(isSidebarReady()).toBe(false);
    } finally {
      if (before === undefined) delete world[key];
      else world[key] = before;
    }
  });
});

// 2026-12-10 (the audit's S2-01): the page after a Submit, a new document, read for the worker by the site's rules.
describe("the driver's confirm (entries/content.ts, driver/confirm.ts)", () => {
  it("answers the worker's confirm with the matching rule's id alone, and null when the read fails", async () => {
    const { readFileSync } = await import('node:fs');
    const source = readFileSync(new URL(`../${CONTENT_ENTRY}`, import.meta.url), 'utf8');
    expect(source).toMatch(new RegExp(String.raw`message\.cmd === 'confirm'\) \{[\s\S]{0,400}?event: 'confirm',\s*`
      + String.raw`ref: message\.ref,\s*data: \{\s*ruleId\s*\}\s*\}\);\s*void confirmSubmission\(document, message\.site, `
      + String.raw`message\.armedHref\)\.then\(answer, \(\) => answer\(null\)\);`));
  });
});
