/*
 * 2026-12-10 (wave 2 F4; the owner's D2: "every element filled and the application completed end to end with no
 * human, in every case, including background tabs and unfocused windows"): the content runtime's wiring of wave 1's
 * hidden-tab parts (handoff D-background).
 * - The wake source (runtime.ts, dom/time.ts setWakeSource): a content deadline started while the document is hidden
 *   also ends on the worker's time/wake answer, while its page timer is held back as a hidden page's are; none is asked
 *   once the runtime stopped.
 * - The embedded-board watch of a company's own page (runtime.ts watchEmbed): a board drawn while the tab is hidden,
 *   where no animation frame comes, is still looked at (frameOrTimer).
 * - The frame check (S1) of a frame inside another page whose document is hidden (runtime.ts frameShown; background
 *   FX2, iCIMS FX11): the worker's frame/shown answers it, never the launcher's IntersectionObserver (which never
 *   reports there); not seen where the worker says hidden or cannot say. An IForm leaf holding no step facts yet waits
 *   for its claim frame's first, and is seen as they say.
 * - The page's focus while a step writes (orchestrator.ts fillStep): emulated from the step's first write to its fill's
 *   end in a page without focus (dom/focus-emulation.ts holdPageFocus), given back after; never in a dry run.
 * The document is hidden as D2's tests hide one: its visibilityState says so; this test page's own timers run on unless
 * a test fakes them.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { applicationOf } from '../adapters';
import { icimsAdapter } from '../adapters/icims';
import { SNAPSHOT_VIEWPORT } from '../adapters/test/expectations.testkit';
import type { ChainStepFacts } from '../adapters/types';
import { CAUTIOUS_SETTINGS } from '../core/plan/settings.testkit';
import { loadFixture, removeFixtures } from '../dom/fixture.testkit';
import { withoutPageFocus } from '../dom/focus.testkit';
import { PATCH_COMMAND } from '../dom/patch-protocol';
import { deadline, FRAME_HIDDEN_MS, startDeadline } from '../dom/time';
import { createFakeWorker, createTestPlatform, testVocab, trapUrl } from './content.testkit';
import { startContentRuntime, type ContentRuntime } from './runtime';

beforeAll(() => testVocab());

const runtimes: ContentRuntime[] = [];
/** The documents a test made say hidden. */
const hiddenDocs: Document[] = [];
/** What a test changed in a fixture's page, undone after it. */
const undo: Array<() => void> = [];
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  for (const runtime of runtimes.splice(0)) runtime.stop();
  for (const step of undo.splice(0).reverse()) step();
  for (const doc of hiddenDocs.splice(0)) delete (doc as unknown as { visibilityState?: unknown }).visibilityState;
  removeFixtures(document);
});

/** Makes `doc` say it is hidden (a background tab) until the test ends. */
function hide(doc: Document): void {
  Object.defineProperty(doc, 'visibilityState', { configurable: true, get: () => 'hidden' });
  hiddenDocs.push(doc);
}

/** Lets the promises already settled run on (the channel's request and the race's answer: microtasks only). */
async function flush(): Promise<void> {
  for (let turn = 0; turn < 20; turn += 1) await Promise.resolve();
}

describe("the worker's wake for a hidden document's deadlines (runtime.ts setWakeSource)", () => {
  it("ends a deadline started while hidden at the worker's time/wake, its page timer held back, and asks none once stopped",
    async () => {
      const fixture = await loadFixture(document, '<!doctype html><title>Apply</title><main><h1>Apply</h1></main>');
      const fake = createFakeWorker();
      const wakes: Array<{ ms: number; answer: (answer: unknown) => void }> = [];
      const platform = createTestPlatform(async (message) => {
        const sent = message as { type?: string; ms?: number };
        if (sent.type === 'time/wake') return new Promise((resolve) => wakes.push({ ms: sent.ms!, answer: resolve }));
        return fake.platform.runtime.send(message);
      });
      const runtime = await startContentRuntime(platform, fixture.doc, { href: () => trapUrl('wake'), isTop: true });
      runtimes.push(runtime);
      expect(wakes).toEqual([]);
      // A background tab: hidden, its timers held back (fake), the clock the test's own.
      let clock = 10_000;
      vi.spyOn(performance, 'now').mockImplementation(() => clock);
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      hide(document);
      const ended = vi.fn();
      startDeadline(400, ended);
      await flush();
      expect(wakes.map((wake) => wake.ms)).toEqual([400]);
      clock += 400;
      wakes[0]!.answer({ ok: true, data: {} });
      await flush();
      expect(ended).toHaveBeenCalledTimes(1);
      // The runtime gone (the document left, or the extension reloaded): the page's timers alone, nothing asked.
      runtime.stop();
      const after = vi.fn();
      startDeadline(400, after);
      await flush();
      expect(wakes).toHaveLength(1);
      expect(after).not.toHaveBeenCalled();
      vi.advanceTimersByTime(400);
      expect(after).toHaveBeenCalledTimes(1);
    });
});

describe("a company page's embedded board in a hidden tab (runtime.ts watchEmbed)", () => {
  const AT = 'https://careers.acme-fixture.example/positions/1/apply';
  const POSTING = '<script type="application/ld+json">{"@type":"JobPosting","title":"Platform Engineer"}</script>';
  const BOARD_FRAME = 'https://job-boards.greenhouse.io/embed/job_app?for=brindlewood&validityToken=bWFkZS11cA&token=4100000001';
  const BOARD_LINK = 'https://job-boards.greenhouse.io/brindlewood/jobs/4100000001';

  it('looks at a board drawn while the tab is hidden, where no frame is drawn, and says hello naming its posting',
    async () => {
      const { doc, view } = await loadFixture(document,
        `<!doctype html><title>Platform Engineer</title>${POSTING}<h1>Platform Engineer</h1>`);
      const fake = createFakeWorker();
      const runtime = await startContentRuntime(fake.platform, doc, { href: () => AT, isTop: true, settle: { quietMs: 60 } });
      runtimes.push(runtime);
      const hellos = () => fake.messages.filter((message) => message.type === 'frame/hello');
      expect(hellos()).toEqual([expect.objectContaining({ hasForm: false })]);
      // A background tab: hidden, and its next frame never drawn.
      hide(doc);
      const frames = vi.spyOn(view, 'requestAnimationFrame').mockImplementation(() => 1);
      const holder = doc.createElement('div');
      holder.id = 'grnhse_app';
      const drawn = doc.createElement('iframe');
      drawn.srcdoc = '<!doctype html><title>offline</title>';
      drawn.src = BOARD_FRAME;
      holder.append(drawn);
      doc.body.append(holder);
      await vi.waitFor(() => expect(hellos().at(-1)).toMatchObject({ hasForm: false, tailoritAddress: BOARD_LINK }),
        { timeout: FRAME_HIDDEN_MS * 8 });
      expect(frames).toHaveBeenCalled();
    });
});

describe('the frame check of a frame whose document is hidden (runtime.ts frameShown)', () => {
  const INNER = `<!doctype html><html><body style="margin:0;background:#fff"><form action="/__submitted">
    <label for="first">First name</label><input id="first" name="first" style="border:1px solid #888">
    <label for="email">Email</label><input id="email" name="email" type="email" style="border:1px solid #888">
    </form></body></html>`;
  /** frame/shown answered `shown` as many times as asked. */
  const shownAnswers = (shown: boolean | null) => Array.from({ length: 30 }, () => ({ ok: true, data: { shown } }));

  /** The runtime in a frame inside a company page that shows it, the frame's own document hidden (a background tab). */
  async function inHiddenTab(shown: boolean | null) {
    const outer = await loadFixture(document, `<!doctype html><body style="margin:0"><p>Company page</p>
      <iframe id="ats" style="width:600px;height:300px;border:0" srcdoc="${INNER.replace(/"/g, '&quot;')}"></iframe>
      </body>`, { width: 900, height: 700 });
    const frame = outer.doc.getElementById('ats') as HTMLIFrameElement;
    if (frame.contentDocument?.readyState !== 'complete' || frame.contentDocument.getElementById('first') === null) {
      await new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
    }
    const inner = frame.contentDocument!;
    const worker = createFakeWorker({ script: { 'frame/shown': shownAnswers(shown) } });
    const runtime = await startContentRuntime(worker.platform, inner, { href: () => trapUrl('hidden-tab-frame'),
      isTop: false, settle: { quietMs: 60 } });
    runtimes.push(runtime);
    hide(inner);
    const launcher = vi.spyOn(runtime.ui!, 'launcherShown');
    return { inner, worker, runtime, launcher };
  }

  it('fills a frame the worker reads as shown in the pages around it, and never asks the launcher', async () => {
    const { inner, worker, runtime, launcher } = await inHiddenTab(true);
    expect(await worker.platform.deliver({ v: 1, type: 'run/start', dryRun: false })).toEqual({ ok: true, data: {} });
    await vi.waitFor(() => expect(runtime.run?.ended).toBe('review'), { timeout: 10_000 });
    expect((inner.getElementById('first') as HTMLInputElement).value).toBe('Alex');
    expect(worker.of('frame/shown').length).toBeGreaterThan(0);
    expect(worker.of('frame/shown')[0]).toEqual({ v: 1, type: 'frame/shown' });
    expect(launcher).not.toHaveBeenCalled();
    expect(worker.reports.at(-1)!.notices.map((notice) => notice.code)).not.toContain('form-hidden');
  });

  it.each([[false], [null]] as const)('fills nothing where the worker reads the frame hidden or cannot say (%s), and says why',
    async (shown) => {
      const { inner, worker, runtime, launcher } = await inHiddenTab(shown);
      expect(await worker.platform.deliver({ v: 1, type: 'run/start', dryRun: false })).toEqual({ ok: true, data: {} });
      await vi.waitFor(() => expect(runtime.run?.ended).toBe('stopped'), { timeout: 10_000 });
      expect([(inner.getElementById('first') as HTMLInputElement).value,
        (inner.getElementById('email') as HTMLInputElement).value]).toEqual(['', '']);
      expect(worker.of('plan/request')).toEqual([]);
      expect(worker.reports.at(-1)!.notices.map((notice) => notice.code)).toContain('form-hidden');
      expect(launcher).not.toHaveBeenCalled();
      // 2026-12-10 (FIX-1, the run-flow review's finding 3): the fresh run's RunState stored at detect (iCIMS FX9) is
      // stored stopped, so the frame's next document never resumes it by itself.
      expect(worker.runStates.map((state) => state.status)).toEqual(['detect', 'stopped']);
    });

  // iCIMS FX11's test: an IForm leaf (jr6-chain-facts.browser.test.ts's NYU signature form) in a hidden tab, its claim
  // frame's facts coming a second after the run began.
  it('an IForm leaf with no facts yet waits for its claim frame’s, and is seen as they say: it fills', async () => {
    testVocab();
    const PAGES = import.meta.glob('../../fixtures/icims/jr6-nyu-iform-signature.frame-2.html',
      { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    const ROUTES = import.meta.glob('../../fixtures/icims/jr6-nyu-iform-signature.routes.json',
      { import: 'default', eager: true }) as Record<string, Record<string, string>>;
    const routes = Object.values(ROUTES)[0]!;
    const addressOf = (name: string) => Object.entries(routes).find(([, path]) => path === `fixtures/icims/${name}.html`)![0];
    const leafAddress = addressOf('jr6-nyu-iform-signature.frame-2');
    const portalAddress = addressOf('jr6-nyu-iform-signature.frame-1');
    const leaf = await loadFixture(document, Object.values(PAGES)[0]!, SNAPSHOT_VIEWPORT);
    const base = leaf.doc.createElement('base');
    base.href = leafAddress;
    leaf.doc.head.prepend(base);
    const key = applicationOf(new URL(portalAddress))!.applicationKey;
    const button = leaf.doc.querySelector<HTMLInputElement>('input[name="icims_submit"]')!;
    const clicked = vi.fn();
    button.addEventListener('click', clicked);
    icimsAdapter.detect(leaf.doc)!.formRoot.addEventListener('submit', (event) => event.preventDefault());
    const settings = { panel: CAUTIOUS_SETTINGS.panel, modes: { next: CAUTIOUS_SETTINGS.modes.next,
      afterPageTurn: CAUTIOUS_SETTINGS.modes.afterPageTurn, submit: CAUTIOUS_SETTINGS.modes.submit,
      agentSkip: CAUTIOUS_SETTINGS.modes.agentSkip, signIn: CAUTIOUS_SETTINGS.modes.signIn },
    llm: { ...CAUTIOUS_SETTINGS.llm }, offerToSaveAnswers: CAUTIOUS_SETTINGS.offerToSaveAnswers };
    const hello = (applicationKey?: string) => ({ ok: true, data: { frameId: 3, connected: true, settings,
      ...(applicationKey === undefined ? {} : { chained: { applicationKey } }) } });
    const worker = createFakeWorker({ settings: { ...CAUTIOUS_SETTINGS, modes: { ...CAUTIOUS_SETTINGS.modes, next: 'auto',
      submit: 'manual' } }, script: { 'frame/hello': [hello(key), hello(), hello(), hello()],
      // Were the worker asked, it could not read the portal around the leaf: not seen.
      'frame/shown': shownAnswers(null) } });
    const runtime = await startContentRuntime(worker.platform, leaf.doc, { href: () => leafAddress, isTop: false,
      ancestors: () => [], referrer: () => `${new URL(portalAddress).origin}/`, adapters: () => [icimsAdapter],
      settle: { quietMs: 40 }, leafFactsWaitMs: 4_000 });
    runtimes.push(runtime);
    await expect.poll(() => runtime.page?.app.applicationKey ?? null).toBe(key);
    hide(leaf.doc);
    const facts: ChainStepFacts = { stepId: 'Step_perPortalSubmittalFormsStep', lastStep: false, packet: { n: 4, m: 4 },
      counters: 1, shown: true };
    void runtime.fill();
    await deadline(1_000);
    expect(worker.of('plan/request')).toEqual([]);
    expect(await worker.platform.deliver({ v: 1, type: 'chain/leafFacts', facts })).toEqual({ ok: true, data: {} });
    await expect.poll(() => clicked.mock.calls.length, { timeout: 15_000 }).toBe(1);
    expect(worker.of('frame/shown')).toEqual([]);
    expect(worker.reports.flatMap((report) => report.notices.map((notice) => notice.code))).not.toContain('form-hidden');
  });
});

describe("the page's focus while a step writes (orchestrator.ts fillStep)", () => {
  const FORM = `<!doctype html><html><body><form action="/__submitted">
    <label for="first">First name</label><input id="first" name="first">
    <label for="email">Email</label><input id="email" name="email" type="email"></form></body></html>`;

  /** A run on a page without focus (a background tab, an unfocused window): whether the page's focus() was emulated at
   *  each of the run's writes, the patch commands its page heard, and the page's own focus() after the run. */
  async function runWithoutFocus(dryRun: boolean) {
    const fixture = await loadFixture(document, FORM);
    undo.push(withoutPageFocus(fixture));
    const ops: string[] = [];
    fixture.doc.addEventListener(PATCH_COMMAND, (event) => {
      const op = (JSON.parse(String((event as CustomEvent<unknown>).detail)) as { op: string }).op;
      if (op.startsWith('focus.')) ops.push(op);
    }, true);
    const { focus } = fixture.view.HTMLElement.prototype;
    const emulatedAtWrite: boolean[] = [];
    for (const id of ['first', 'email']) {
      fixture.doc.getElementById(id)!.addEventListener('input',
        () => emulatedAtWrite.push(fixture.view.HTMLElement.prototype.focus !== focus));
    }
    const worker = createFakeWorker();
    const runtime = await startContentRuntime(worker.platform, fixture.doc, { href: () => trapUrl('focus-hold'),
      isTop: true, settle: { quietMs: 60 } });
    runtimes.push(runtime);
    const end = await runtime.fill({ dryRun });
    return { end, ops, emulatedAtWrite, focusGivenBack: fixture.view.HTMLElement.prototype.focus === focus,
      first: (fixture.doc.getElementById('first') as HTMLInputElement).value };
  }

  it('is emulated at each of the step’s writes, and given back when its fill ends', async () => {
    const ran = await runWithoutFocus(false);
    expect(ran.end).toBe('review');
    expect(ran.first).toBe('Alex');
    expect(ran.emulatedAtWrite.length).toBeGreaterThan(0);
    expect(ran.emulatedAtWrite.every(Boolean)).toBe(true);
    // The page's own world asked too, as the page has no focus.
    expect(ran.ops[0]).toBe('focus.emulate');
    expect(ran.focusGivenBack).toBe(true);
  });

  it('is never emulated in a dry run', async () => {
    const ran = await runWithoutFocus(true);
    expect(ran.first).toBe('');
    expect(ran.ops).toEqual([]);
    expect(ran.focusGivenBack).toBe(true);
  });
});
