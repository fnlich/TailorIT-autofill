/*
 * 2026-12-10 (the audit's review, B-1): a fill the autofill engine's filler begins by itself (its own next page after
 * the person's Next; here JobCredits' questionnaire going on from its saved continuation, whose fill types the person's
 * Social Security number before anything else), the driver running none, that the worker refuses, or does not answer
 * within SELF_START_WAIT_MS: nothing of it runs. The boxes stay empty, the worker is asked for nothing, and what the
 * questionnaire armed to go on by itself goes: its saved continuation, and the Next that would arm the next one. The
 * person's Stop of the run that armed it drops the same, and so for Apple's Continue listener, which fills its next
 * step in the same page. The engine's own modules run here (engine/src/driver/self-fill.ts, engine/src/sites), over a
 * stand-in for the worker's port; the worker's refusals (After page turn Manual, a Stop, the while past) are
 * src/background/engine/service.test.ts's, the driver's wiring test/engine-driver.test.ts's. 2026-12-10 (the audit's
 * review, B-6): only the questionnaires go on by themselves on a new page (`continuesOnNextPage`).
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { deadline } from '../dom/time';

interface SelfFills {
  createSelfFills(deps: {
    post(message: Record<string, unknown>): boolean;
    busy(): boolean;
    probe(): unknown;
    adopt(filler: unknown, start: Record<string, unknown>,
      fill: (signal: AbortSignal, shouldContinue: () => boolean) => Promise<unknown>): Promise<unknown>;
    decline(runId: string): void;
    drop(filler: unknown): void;
  }): {
    hear(filler: { fillForm: (...args: unknown[]) => unknown }): void;
    answered(message: Record<string, unknown>): void;
  };
}
/** The engine's JobCredits filler, as much of it as the tests read or stand in for. */
interface Questionnaire {
  fillForm(...args: unknown[]): Promise<unknown>;
  cancel(): Promise<void>;
  dropContinuation(): void;
  readRules: () => unknown[];
  navigationButton: () => Element | null;
  identifySurvey: (url: string) => string | null;
  continuationActive: boolean;
}

/** The engine's Apple filler: its Continue listener, which fills the next step itself. */
interface AppleFiller {
  fillForm(...args: unknown[]): Promise<unknown>;
  cancel(): Promise<void>;
  dropContinuation(): void;
  bindContinueRefillListener(): void;
}

/** Page scripts the tools' typecheck does not read (a glob: Vite finds the modules, and what they import, before the
 *  tests run). */
const ENGINE = import.meta.glob(['../../engine/src/driver/self-fill.ts', '../../engine/src/sites/jobcredits/index.ts',
  '../../engine/src/constants/driver.ts', '../../engine/src/sites/native-questionnaire/continuation.ts',
  '../../engine/src/sites/apple/index.ts', '../../engine/src/sites/adp-taxcredits/index.ts']);
const engineModule = async <T>(path: string): Promise<T> => {
  const load = ENGINE[`../../engine/src/${path}`];
  if (load === undefined) throw new Error(`no engine module ${path}`);
  return await load() as T;
};

/** A made-up number, in the form the person's profile writes it. */
const SSN = '123-45-6789';
const SURVEY = 'jobcredits:survey-1';
const DRIVER_KEY = Symbol.for('tailorit-autofill.engine');

/** What the engine asked the worker, by name (platform/runtime.ts's port; the profile's answer carries the number). */
const asked: string[] = [];

beforeAll(() => {
  const listeners: Array<(message: unknown) => void> = [];
  const port = {
    name: 'tia-engine',
    onMessage: { addListener: (listener: (message: unknown) => void) => void listeners.push(listener) },
    onDisconnect: { addListener: () => undefined },
    postMessage: (message: { kind?: string; id?: number; name?: string }) => {
      if (message.kind !== 'req') return;
      asked.push(String(message.name));
      const data = message.name === 'getAutofillInfo' ? { additionalApplicationInfo: `SSN: ${SSN}` } : null;
      queueMicrotask(() => {
        for (const listener of listeners) listener({ kind: 'res', id: message.id, data });
      });
    },
    disconnect: () => undefined,
  };
  vi.stubGlobal('chrome', { runtime: { id: 'tailorit-test', connect: () => port,
    getManifest: () => ({ version: '4.0.0' }), lastError: undefined } });
});

/** What the tests mounted, taken out after each. */
const mounted: HTMLElement[] = [];
afterEach(() => {
  for (const host of mounted.splice(0)) host.remove();
  delete (globalThis as Record<symbol, unknown>)[DRIVER_KEY];
  sessionStorage.clear();
  asked.length = 0;
  vi.useRealTimers();
});

/**
 * JobCredits' questionnaire page with its Social Security number boxes, the continuation the person's run on the page
 * before saved (its Next; none where `continued` is false), and the questionnaire's filler made on it as the driver
 * makes it, its fill heard by the driver's self-fills. JobCredits reads its questionnaire on jobcredits.com alone:
 * here, this page's boxes and Next.
 */
async function questionnaire(continued = true) {
  const { saveContinuation, CONTINUATION_KEY } = await engineModule<{ CONTINUATION_KEY: string;
    saveContinuation(storage: Storage, continuation: object): void; }>('sites/native-questionnaire/continuation.ts');
  const { createSelfFills } = await engineModule<SelfFills>('driver/self-fill.ts');
  const { JobCredits } = await engineModule<{ JobCredits: new () => Questionnaire }>('sites/jobcredits/index.ts');
  const host = document.createElement('div');
  host.setHTMLUnsafe(`<form id="form1">
    <label for="SSN">Social Security Number</label><input id="SSN" type="text">
    <label for="SSNConfirm">Confirm Social Security Number</label><input id="SSNConfirm" type="text">
    <button type="button" id="next">Next</button>
  </form>`);
  document.body.append(host);
  mounted.push(host);
  const box = (id: string) => host.querySelector<HTMLInputElement>(`#${id}`)!;
  if (continued) {
    saveContinuation(sessionStorage, { survey: SURVEY, signature: 'the page before', at: Date.now(),
      fromAgent: false });
  }
  // The frame's driver, there and running no fill of its own (driver/presence.ts): the continuation goes on.
  (globalThis as Record<symbol, unknown>)[DRIVER_KEY] = { idle: () => true };
  const posted: Array<Record<string, unknown>> = [];
  const declined: string[] = [];
  const adopted: unknown[] = [];
  const dropped: unknown[] = [];
  const filler = new JobCredits();
  filler.readRules = () => ['SSN', 'SSNConfirm'].map((id) => ({ label: id, type: 'text', required: true,
    $input: box(id) }));
  filler.navigationButton = () => host.querySelector('#next');
  filler.identifySurvey = () => SURVEY;
  const fills = createSelfFills({
    post: (message) => (posted.push(message), true),
    busy: () => false,
    probe: () => ({ site: 'jobcredits' }),
    adopt: async (made, start, fill) => (adopted.push(start), await fill(new AbortController().signal, () => true)),
    decline: (runId) => void declined.push(runId),
    // The driver's own drop (entries/content.ts dropContinuation).
    drop: (made) => {
      dropped.push(made);
      (made as Questionnaire).dropContinuation();
    },
  });
  fills.hear(filler);
  const saved = () => sessionStorage.getItem(CONTINUATION_KEY);
  return { filler, fills, posted, declined, adopted, dropped, box, saved,
    next: () => host.querySelector<HTMLElement>('#next')! };
}

type Page = Awaited<ReturnType<typeof questionnaire>>;

/** Nothing of the questionnaire's own fill ran, and what it armed is gone: the boxes empty, the worker asked for no
 *  profile, no continuation saved, and its Next arms none. */
function nothingRan(page: Page) {
  expect([page.box('SSN').value, page.box('SSNConfirm').value]).toEqual(['', '']);
  expect(asked).not.toContain('getAutofillInfo');
  expect(page.adopted).toEqual([]);
  expect(page.dropped).toEqual([page.filler]);
  expect(page.filler.continuationActive).toBe(false);
  expect(page.saved()).toBeNull();
  page.next().click();
  expect(page.saved()).toBeNull();
}

describe('a fill the engine’s questionnaire begins by itself, refused or not answered', () => {
  it('types nothing when the worker refuses it (After page turn Manual, a Stop, the while past)', async () => {
    const page = await questionnaire();
    // The continuation saved on the page before goes on by itself: the worker is asked.
    await vi.waitFor(() => expect(page.posted).toHaveLength(1), { timeout: 5_000 });
    expect(page.posted[0]).toMatchObject({ kind: 'event', event: 'self-start', ref: 1, data: { site: 'jobcredits' } });
    page.fills.answered({ kind: 'cmd', cmd: 'adopt', ref: 1, runId: null });
    // Long enough for the fill's first step (its Social Security number, from the profile) to be typed, had it run.
    await deadline(500);
    nothingRan(page);
  });

  it('types nothing when the worker does not answer within SELF_START_WAIT_MS, nor runs on its late answer',
    async () => {
      const { SELF_START_WAIT_MS } = await engineModule<{ SELF_START_WAIT_MS: number }>('constants/driver.ts');
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
      const page = await questionnaire();
      for (let waited = 0; page.posted.length === 0 && waited < 5_000; waited += 200) {
        await vi.advanceTimersByTimeAsync(200);
      }
      expect(page.posted).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(SELF_START_WAIT_MS);
      vi.useRealTimers();
      // Its answer, come too late: the run the worker opened for it ends, and nothing of the fill runs.
      page.fills.answered({ kind: 'cmd', cmd: 'adopt', ref: 1, runId: 'run-late' });
      expect(page.declined).toEqual(['run-late']);
      await deadline(500);
      nothingRan(page);
    });

  it('drops what the questionnaire armed when the person stops the run that armed it', async () => {
    const page = await questionnaire(false);
    // The person's run filled the page (its doFillForm arms the continuation) and they pressed Next: it is saved.
    page.filler.continuationActive = true;
    page.next().click();
    expect(JSON.parse(page.saved() ?? 'null')).toMatchObject({ survey: SURVEY });
    // The person's Stop (the driver's cancel, a run or none: the questionnaire's own cancel, or its drop).
    await page.filler.cancel();
    expect(page.filler.continuationActive).toBe(false);
    expect(page.saved()).toBeNull();
    page.next().click();
    expect(page.saved()).toBeNull();
    expect(page.posted).toEqual([]);
  });

  it("drops Apple's Continue listener when its fill is refused or the person stops the run that bound it", async () => {
    const { Apple } = await engineModule<{ Apple: new () => AppleFiller }>('sites/apple/index.ts');
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    /** Apple's step with its Continue: pressed, the next step drawn, and whether the filler filled it by itself. */
    const pressed = async (end: 'kept' | 'refused' | 'stopped') => {
      const host = document.createElement('div');
      host.setHTMLUnsafe(`<ol><li class="apply-progress-step" aria-current="step">
        <span class="apply-progress-label"><span>Contact</span></span></li></ol>
        <main><button type="button" id="apply-step-continue-button">Continue</button></main>`);
      document.body.append(host);
      mounted.push(host);
      const apple = new Apple();
      const fills = vi.fn(async () => undefined);
      apple.fillForm = fills;
      // The run's fill bound it (Apple's doFillForm).
      apple.bindContinueRefillListener();
      // Refused: the driver's drop (self-fill.ts); stopped: the filler's own cancel, the driver's on the person's Stop.
      if (end === 'refused') apple.dropContinuation();
      if (end === 'stopped') await apple.cancel();
      host.querySelector<HTMLElement>('#apply-step-continue-button')!.click();
      host.querySelector('.apply-progress-label span')!.textContent = 'Experience';
      await vi.advanceTimersByTimeAsync(3_000);
      apple.dropContinuation();
      host.remove();
      return fills.mock.calls.length;
    };
    // Kept, it fills the next step by itself; dropped, nothing.
    expect(await pressed('kept')).toBe(1);
    expect(await pressed('refused')).toBe(0);
    expect(await pressed('stopped')).toBe(0);
  });

  it('has only the questionnaires go on by themselves on a new page', async () => {
    const { JobCredits } = await engineModule<{ JobCredits: { continuesOnNextPage?: boolean } }>(
      'sites/jobcredits/index.ts');
    const { Apple } = await engineModule<{ Apple: { continuesOnNextPage?: boolean } }>('sites/apple/index.ts');
    const { AdpTaxCredits } = await engineModule<{ AdpTaxCredits: { continuesOnNextPage?: boolean } }>(
      'sites/adp-taxcredits/index.ts');
    expect([JobCredits.continuesOnNextPage, Apple.continuesOnNextPage, AdpTaxCredits.continuesOnNextPage])
      .toEqual([true, undefined, undefined]);
  });
});
