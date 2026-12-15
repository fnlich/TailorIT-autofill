/*
 * 2026-12-10 (wave 2, package F1: iCIMS end to end, and sign-in for unattended runs). The owner's report: "It is not run
 * automatically even if I have already selected auto setting on setting. It happens on icims ... especially, next run is
 * not applied on icims. And also password on icims is not applied even if I register the password on extension."
 * iCIMS draws each step as a document of its own (careers-sentinel's "Enter Your Information" gate, then its "Basic
 * Information" with "Create your profile"), so its runs go on across documents. Through the real content runtime on the
 * owner's captures (fixtures/icims/jr6-sentinel-basic-info, the gates), with the fake worker planning with the real core
 * (content.testkit) and the golden profile:
 * - the owner's D11: a new document that shows another step goes on filling by itself though the run rested at review
 *   (not the same step reloaded, not after a Submit);
 * - iCIMS FX2: the gate scanned again in a new document keeps its attempt;
 * - iCIMS FX3: a run/start that comes while the page's own resume is still starting is never lost;
 * - iCIMS FX6: run/begin refused for its rate is waited out and begun again (L4: bounded);
 * - iCIMS FX9: a fresh run's RunState is stored before its run/begin, so a gate document replaced meanwhile resumes.
 * Values are the golden profile's; nothing of the captures is read but markup.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { applicationOf } from '../adapters';
import { icimsAdapter } from '../adapters/icims';
import type { Adapter } from '../adapters/types';
import { SNAPSHOT_VIEWPORT } from '../adapters/test/expectations.testkit';
import { createRunState } from '../core/steps/machine';
import { stepSignature } from '../core/steps/signature';
import type { RunState } from '../core/types/run';
import { DEFAULT_SETTINGS, type Settings } from '../core/types/settings';
import { loadFixture, removeFixtures, type Fixture } from '../dom/fixture.testkit';
import { deadline } from '../dom/time';
import { COPY } from '../shared/copy';
import { createFakeWorker, fakePdf, goldenProfile, testVocab, type FakeWorker, type FakeWorkerOptions } from './content.testkit';
import { startContentRuntime, type ContentRuntime, type RuntimeOptions } from './runtime';

beforeAll(() => {
  testVocab();
});
const runtimes: ContentRuntime[] = [];
afterEach(() => {
  for (const runtime of runtimes.splice(0)) runtime.stop();
  removeFixtures(document);
});

const PAGES = import.meta.glob('../../fixtures/icims/*.html', { query: '?raw', import: 'default', eager: true }) as
  Record<string, string>;
const byFile = (file: string): string => Object.entries(PAGES).find(([path]) => path.endsWith(`/${file}`))?.[1] ?? '';

/** careers-sentinel's application (fixtures/icims/jr6-sentinel-basic-info.routes.json): its gate's frame, and its Basic
 *  Information's, at the addresses the portal draws them at (the same posting, so one application key). */
const SENTINEL = 'https://careers-sentinel.icims.com/jobs/5157/azure-REDACTED-%e2%80%93-release-coordinator';
const GATE_ADDRESS = `${SENTINEL}/login?in_iframe=1`;
const BASIC_ADDRESS = `${SENTINEL}/candidate?from=login&eem=REDACTED&code=REDACTED&in_iframe=1`;
const APPLICATION = applicationOf(new URL(BASIC_ADDRESS))!.applicationKey;
/** The gate's step, as the adapter's stepSignature reads form#enterEmailForm at /login (iCIMS FX2). */
const GATE_STEP = stepSignature({ urlPart: 'login', anchors: ['enterEmailForm'] });

/** A capture loaded at `address` (its base, so its forms resolve there), its own submissions held. */
async function page(file: string, address: string): Promise<Fixture> {
  const fixture = await loadFixture(document, byFile(file), SNAPSHOT_VIEWPORT);
  const base = fixture.doc.createElement('base');
  base.href = address;
  fixture.doc.head.prepend(base);
  fixture.doc.addEventListener('submit', (event) => event.preventDefault(), true);
  return fixture;
}

/** The settings the fake worker plans with and tells the frame: the person's own modes over the defaults. */
function settingsWith(modes: Partial<Settings['modes']> = {}): Settings {
  return { ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, ...modes } };
}

/** The content runtime in `fixture` at `address`, the iCIMS adapter alone. */
async function runtimeIn(fixture: Fixture, address: string, worker: FakeWorker, more: Partial<RuntimeOptions> = {}):
  Promise<ContentRuntime> {
  const runtime = await startContentRuntime(worker.platform, fixture.doc, { href: () => address, isTop: true,
    adapters: () => [icimsAdapter], settle: { quietMs: 40 }, ...more });
  runtimes.push(runtime);
  return runtime;
}

/** A RunState of careers-sentinel's application resting at review on `step`, as a run stored it `ago` ms before now. */
function restingAt(step: string, ago = 1_000, patch: Partial<RunState> = {}): RunState {
  const now = Date.now();
  return { ...createRunState({ applicationKey: APPLICATION, platform: 'icims', now: now - ago }), status: 'review',
    stepSignature: step, stepAttempts: { [step]: 2 }, updatedAt: now - ago, ...patch };
}

/** A fake worker holding `stored` for the application (runstate/get answers it), the run's clock the page's. */
function workerHolding(stored: RunState | null, options: FakeWorkerOptions = {}): FakeWorker {
  const worker = createFakeWorker({ settings: settingsWith(), ...options });
  worker.platform.now = () => Date.now();
  if (stored !== null) void worker.platform.runtime.send({ v: 1, type: 'runstate/put', runState: stored });
  return worker;
}

const valueOf = (doc: Document, id: string) => (doc.getElementById(id) as HTMLInputElement).value;

// 2026-12-10 (wave 2 F3; the owner's D4: "Email verification stays manual (iCIMS's emailed link ...); afterwards the run
// resumes by itself, including in the new tab the email link opens"): the link's Candidate Profile in a tab of its own.
// Its document's start-up read asks the worker to carry the run resting at the email step here (runstate/get `adopt`;
// the worker's side: runstate-store.test.ts), and the run goes on past its pause by itself.
describe('the owner’s D4: the run goes on in the tab the email’s verification link opens', () => {
  it('Basic Information from the link: its start-up read asks for the carried run, which fills it by itself', async () => {
    const worker = workerHolding(restingAt(GATE_STEP, 1_000, { status: 'handoff', pauseReason: 'email-code',
      resumeStatus: 'validate', stepAttempts: { [GATE_STEP]: 1 } }));
    const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
    await vi.waitFor(() => expect(valueOf(fixture.doc, 'PersonProfileFields.FirstName'))
      .toBe(goldenProfile().identity.firstName), { timeout: 30_000 });
    expect(worker.of('runstate/get')[0]).toMatchObject({ applicationKey: APPLICATION, adopt: true });
    expect(runtime.run?.trigger).toBe('resume');
    expect(worker.of('run/begin')).toEqual([expect.objectContaining({ trigger: 'resume' })]);
  }, 60_000);
});

describe('the owner’s D11: a new document showing another step, the run resting at review', () => {
  it('Basic Information after the gate rested at review: filled by itself, no press of Autofill', async () => {
    const worker = workerHolding(restingAt(GATE_STEP));
    const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
    await vi.waitFor(() => expect(valueOf(fixture.doc, 'PersonProfileFields.FirstName'))
      .toBe(goldenProfile().identity.firstName), { timeout: 30_000 });
    expect(valueOf(fixture.doc, 'PersonProfileFields.LastName')).toBe(goldenProfile().identity.lastName);
    expect(runtime.run?.trigger).toBe('resume');
    expect(worker.of('run/begin')).toEqual([expect.objectContaining({ trigger: 'resume' })]);
    // Its step is a new one, its first attempt: the gate's attempts stay the gate's.
    await vi.waitFor(() => expect(runtime.run?.ended).not.toBeNull(), { timeout: 30_000 });
    const stored = worker.runStates.at(-1)!;
    expect(stored.stepSignature).not.toBe(GATE_STEP);
    expect(stored.stepAttempts).toMatchObject({ [GATE_STEP]: 2, [stored.stepSignature!]: 1 });
  }, 60_000);

  it('the same step reloaded at review: Continue offered, nothing written', async () => {
    const probe = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    const same = stepSignature(icimsAdapter.stepSignature!(probe.doc));
    removeFixtures(document);
    const worker = workerHolding(restingAt(same));
    const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
    await vi.waitFor(() => expect(runtime.run?.ended).toBe('paused'), { timeout: 15_000 });
    await deadline(300);
    expect(valueOf(fixture.doc, 'PersonProfileFields.FirstName')).toBe('');
    expect(runtime.ui!.launcher.view).toMatchObject({ action: 'continue' });
  }, 60_000);

  it('after a Submit pressed in the tab (the worker’s arm), or under Autofill after page turn: Manually: Continue offered',
    async () => {
      for (const [name, options] of [
        ['a Submit armed', { script: { 'runstate/get': [{ ok: true, data: { runState: restingAt(GATE_STEP),
          submitted: true } }] } as FakeWorkerOptions['script'] }],
        ['Manually', { settings: settingsWith({ afterPageTurn: 'manual' }) }],
      ] as const) {
        const worker = workerHolding(restingAt(GATE_STEP), options);
        const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
        const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
        await vi.waitFor(() => expect(runtime.run?.ended, name).toBe('paused'), { timeout: 15_000 });
        await deadline(300);
        expect(valueOf(fixture.doc, 'PersonProfileFields.FirstName'), name).toBe('');
        runtimes.splice(0).forEach((each) => each.stop());
        removeFixtures(document);
      }
    }, 60_000);
});

/** Holds `type`'s messages until `release` (each one waits for it; later ones go at once): the resume's run/begin, say,
 *  still at TailorIT's lookup. */
function holdMessages(worker: FakeWorker, type: string): { held: () => number; release: () => void } {
  const runtime = worker.platform.runtime;
  const send = runtime.send.bind(runtime);
  let open: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    open = resolve;
  });
  let held = 0;
  runtime.send = async (message: unknown) => {
    if ((message as { type?: unknown }).type === type) {
      held += 1;
      await gate;
    }
    return send(message);
  };
  return { held: () => held, release: () => open() };
}

describe('iCIMS FX3: a run/start while the run the page’s load resumed is still starting', () => {
  it('is never lost: the resume that only offers Continue is continued, and the page fills', async () => {
    const probe = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    const same = stepSignature(icimsAdapter.stepSignature!(probe.doc));
    removeFixtures(document);
    // At review after one attempt (errors it could not fix, say): the reload offers Continue.
    const worker = workerHolding(restingAt(same, 1_000, { stepAttempts: { [same]: 1 } }));
    const begin = holdMessages(worker, 'run/begin');
    const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
    await vi.waitFor(() => expect(begin.held()).toBe(1), { timeout: 10_000 });
    expect(runtime.run?.trigger).toBe('resume');
    // The queue's start (or the panel's, or a grant's) comes while the resume's run/begin waits.
    const started = worker.platform.deliver({ v: 1, type: 'run/start', dryRun: false });
    await deadline(100);
    begin.release();
    expect(await started).toEqual({ ok: true, data: {} });
    await vi.waitFor(() => expect(valueOf(fixture.doc, 'PersonProfileFields.FirstName'))
      .toBe(goldenProfile().identity.firstName), { timeout: 30_000 });
    expect(worker.of('run/begin').map((message) => message.trigger)).toEqual(['resume', 'panel']);
  }, 60_000);

  it('a resume that fills by itself answers it: the step is filled once, never a second run over it', async () => {
    const worker = workerHolding(restingAt(GATE_STEP));
    const begin = holdMessages(worker, 'run/begin');
    const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
    await vi.waitFor(() => expect(begin.held()).toBe(1), { timeout: 10_000 });
    const started = worker.platform.deliver({ v: 1, type: 'run/start', dryRun: false });
    await deadline(100);
    begin.release();
    expect(await started).toEqual({ ok: true, data: {} });
    await vi.waitFor(() => expect(valueOf(fixture.doc, 'PersonProfileFields.FirstName'))
      .toBe(goldenProfile().identity.firstName), { timeout: 30_000 });
    await vi.waitFor(() => expect(runtime.run?.ended).not.toBeNull(), { timeout: 30_000 });
    await deadline(300);
    expect(worker.of('run/begin').map((message) => message.trigger)).toEqual(['resume']);
  }, 60_000);
});

describe('iCIMS FX6: run/begin refused for its rate (six a minute a tab)', () => {
  it('is waited out and begun again, and the step fills', async () => {
    const worker = workerHolding(null, { script: { 'run/begin': [{ ok: false, error: 'rate_limited',
      retryAfterSeconds: 1 }] } as FakeWorkerOptions['script'] });
    const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
    const ended = runtime.fill();
    await vi.waitFor(() => expect(valueOf(fixture.doc, 'PersonProfileFields.FirstName'))
      .toBe(goldenProfile().identity.firstName), { timeout: 30_000 });
    expect(await ended).not.toBe('error');
    expect(worker.of('run/begin')).toHaveLength(2);
  }, 60_000);

  it('a bounded number of times (L4): then the run fails, as before, and says so', async () => {
    const refused = { ok: false, error: 'rate_limited', retryAfterSeconds: 1 };
    const worker = workerHolding(null, { script: { 'run/begin': [refused, refused, refused] } as
      FakeWorkerOptions['script'] });
    const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
    expect(await runtime.fill()).toBe('error');
    expect(worker.of('run/begin')).toHaveLength(3);
    expect(valueOf(fixture.doc, 'PersonProfileFields.FirstName')).toBe('');
  }, 60_000);

  // 2026-12-10 (the audit of 2026-12-10, R1-01): the person's Stop during the wait is a stop, not a failure.
  it('a Stop during the wait ends the run stopped: no error launcher, no RunState stored at review', async () => {
    const worker = workerHolding(null, { script: { 'run/begin': [{ ok: false, error: 'rate_limited',
      retryAfterSeconds: 30 }] } as FakeWorkerOptions['script'] });
    const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
    const ended = runtime.fill();
    await vi.waitFor(() => expect(worker.of('run/begin')).toHaveLength(1), { timeout: 10_000 });
    await deadline(200);
    // FX9's RunState, stored at detect before the run/begin.
    expect(worker.runStates.map((state) => state.status)).toEqual(['detect']);
    void worker.platform.deliver({ v: 1, type: 'run/cancel' });
    expect(await ended).toBe('stopped');
    expect(runtime.run?.ended).toBe('stopped');
    expect(worker.of('run/begin')).toHaveLength(1);
    expect(runtime.ui!.launcher.view.state).toBe('idle');
    // Stored stopped, as a hidden form's run is (FIX-1): no load offers Continue for it.
    expect(worker.runStates.map((state) => state.status)).toEqual(['detect', 'stopped']);
    // No report: run/begin never gave the run its id.
    expect(worker.reports).toEqual([]);
    expect(valueOf(fixture.doc, 'PersonProfileFields.FirstName')).toBe('');
  }, 60_000);
});

describe('iCIMS FX9: a fresh run’s RunState stored before its run/begin', () => {
  it('a gate document the wrapper replaces while its run/begin waits: the next one resumes by itself and fills the gate',
    async () => {
      const worker = workerHolding(null);
      const begin = holdMessages(worker, 'run/begin');
      const first = await page('eastwestbank-email-gate.frame-1.html', GATE_ADDRESS);
      const before = await runtimeIn(first, GATE_ADDRESS, worker);
      void before.fill();
      await vi.waitFor(() => expect(begin.held()).toBe(1), { timeout: 10_000 });
      // Stored at detect before anything was asked of TailorIT.
      expect(worker.runStates.map((state) => state.status)).toEqual(['detect']);
      expect(worker.runStates[0]).toMatchObject({ applicationKey: APPLICATION, stepAttempts: {} });
      // The wrapper reloads itself: the document goes, its run with it.
      before.stop();
      removeFixtures(document);
      begin.release();
      const second = await page('eastwestbank-email-gate.frame-1.html', GATE_ADDRESS);
      const after = await runtimeIn(second, GATE_ADDRESS, worker);
      await vi.waitFor(() => expect((second.doc.querySelector('input#email') as HTMLInputElement).value)
        .toBe(goldenProfile().contact.email), { timeout: 30_000 });
      expect(after.run?.trigger).toBe('resume');
    }, 60_000);
});

// ── iCIMS FX5, password FX2 and the owner's D8: "Create your profile"'s Login, Password and Password (Re-enter) ──────

/** A synthetic job-site sign-in that meets careers-sentinel's own password rules (8+, upper, lower, digit, special, not
 *  the login), as the worker answers it for the form's account section (typed alone: press false). */
const SIGNUP = { email: 'alex.rivera.jobs@example.com', password: 'Synthetic-Pass-2026!' } as const;
const SECTION_CREDENTIAL = { ok: true, data: { host: '*', email: SIGNUP.email, password: SIGNUP.password,
  press: false } } as const;
const accountBoxes = (doc: Document) => ({ login: valueOf(doc, 'PersonProfileFields.Login'),
  password: valueOf(doc, 'PersonProfileFields.Password'), confirm: valueOf(doc, 'PersonProfileFields.Password_Confirm') });
const TYPED = { login: SIGNUP.email, password: SIGNUP.password, confirm: SIGNUP.password };
const EMPTY = { login: '', password: '', confirm: '' };
/** A document the person cannot see (a queued tab in the background), and a way to show it. */
function hidden(doc: Document): () => void {
  let state: DocumentVisibilityState = 'hidden';
  Object.defineProperty(doc, 'visibilityState', { configurable: true, get: () => state });
  return () => {
    state = 'visible';
    doc.dispatchEvent(new Event('visibilitychange'));
  };
}
const noticesOf = (worker: FakeWorker) => worker.reports.at(-1)?.notices.map((notice) => notice.code) ?? [];
const signInToast = (runtime: ContentRuntime) =>
  runtime.ui?.shadow.querySelector('.toast[data-kind="sign-in"] .notice')?.textContent ?? null;

describe('the owner’s D8: unattended runs sign in as Sign-in Auto says, in a hidden tab and the agent’s window', () => {
  it('Sign-in Auto, a password saved, the tab hidden: Login, Password and Re-enter typed, nothing pressed', async () => {
    const worker = workerHolding(null, { settings: settingsWith({ signIn: 'auto' }), typeSignIn: true,
      script: { 'signin/credential': [SECTION_CREDENTIAL] } as FakeWorkerOptions['script'] });
    const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    hidden(fixture.doc);
    const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
    expect(await runtime.fill()).not.toBe('error');
    expect(accountBoxes(fixture.doc)).toEqual(TYPED);
    expect(worker.of('signin/credential')).toEqual([expect.objectContaining({ wall: 'create-account', typing: true })]);
    expect(valueOf(fixture.doc, 'PersonProfileFields.FirstName')).toBe(goldenProfile().identity.firstName);
    expect(noticesOf(worker)).not.toContain('sign-in-manual');
    // The password goes nowhere but the page's password boxes: no report, no RunState, no other message carries it.
    const sent = JSON.stringify(worker.messages.filter((message) => message.type !== 'signin/credential'));
    expect(sent).not.toContain(SIGNUP.password);
    expect(JSON.stringify(worker.reports)).not.toContain(SIGNUP.password);
    expect(JSON.stringify(worker.runStates)).not.toContain(SIGNUP.password);
  }, 60_000);

  it('the auto-apply agent’s window (Sign-in Auto, its frames never told a password may be typed on Manual): typed',
    async () => {
      const worker = workerHolding(null, { settings: settingsWith({ signIn: 'auto', next: 'auto' }),
        script: { 'signin/credential': [SECTION_CREDENTIAL] } as FakeWorkerOptions['script'] });
      const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
      hidden(fixture.doc);
      const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
      await runtime.fill({ trigger: 'agent' });
      expect(accountBoxes(fixture.doc)).toEqual(TYPED);
      expect(worker.of('run/begin').at(-1)).toMatchObject({ trigger: 'agent' });
    }, 60_000);

  it('Sign-in Manual: never typed unattended, and the run’s report and the page say why', async () => {
    const worker = workerHolding(null, { settings: settingsWith({ signIn: 'manual' }) });
    const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
    expect(await runtime.fill()).not.toBe('error');
    expect(accountBoxes(fixture.doc)).toEqual(EMPTY);
    expect(worker.of('signin/credential')).toEqual([]);
    expect(noticesOf(worker)).toContain('sign-in-manual');
    await vi.waitFor(() => expect(signInToast(runtime)).toBe(COPY.toasts.signInManual));
  }, 60_000);

  it('Sign-in Auto held (no password saved; the notice not accepted): never typed, and the hold’s reason said',
    async () => {
      for (const [reason, code] of [['password', 'sign-in-held-password'], ['disclosure', 'sign-in-held-disclosure']] as
        const) {
        const worker = workerHolding(null, { settings: settingsWith({ signIn: 'manual' }), signInHeld: [reason] });
        const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
        const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
        await runtime.fill();
        expect(accountBoxes(fixture.doc), reason).toEqual(EMPTY);
        expect(noticesOf(worker), reason).toContain(code);
        await vi.waitFor(() => expect(signInToast(runtime), reason).toBe(COPY.toasts.signInHeld(reason)));
        runtimes.splice(0).forEach((each) => each.stop());
        removeFixtures(document);
      }
    }, 60_000);
});

describe('iCIMS FX5, password FX2: the account section typed reliably', () => {
  it('Sign-in Manual with a password saved, the tab hidden: typed once the person shows the tab, the run at rest',
    async () => {
      const worker = workerHolding(null, { settings: settingsWith({ signIn: 'manual' }), typeSignIn: true,
        script: { 'signin/credential': [SECTION_CREDENTIAL] } as FakeWorkerOptions['script'] });
      const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
      const show = hidden(fixture.doc);
      const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
      await runtime.fill();
      expect(accountBoxes(fixture.doc)).toEqual(EMPTY);
      expect(noticesOf(worker)).toContain('sign-in-manual');
      show();
      await vi.waitFor(() => expect(accountBoxes(fixture.doc)).toEqual(TYPED), { timeout: 10_000 });
      expect(worker.of('signin/credential')).toHaveLength(1);
      await vi.waitFor(() => expect(noticesOf(worker)).not.toContain('sign-in-manual'), { timeout: 10_000 });
    }, 60_000);

  it('a password saved while the run rests (settings/changed): typed then', async () => {
    const worker = workerHolding(null, { settings: settingsWith({ signIn: 'manual' }),
      script: { 'signin/credential': [SECTION_CREDENTIAL] } as FakeWorkerOptions['script'] });
    const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
    await runtime.fill();
    expect(accountBoxes(fixture.doc)).toEqual(EMPTY);
    const settings = { panel: 'page', view: 'expanded', modes: { next: 'manual', afterPageTurn: 'auto', submit: 'manual',
      agentSkip: { requiredEmpty: true, noAi: true, legalGuess: false }, signIn: 'auto', noMatch: 'other',
      notifications: 'until-closed' }, llm: { ...DEFAULT_SETTINGS.llm }, offerToSaveAnswers: true, typeSignIn: true };
    await worker.platform.deliver({ v: 1, type: 'settings/changed', settings });
    await vi.waitFor(() => expect(accountBoxes(fixture.doc)).toEqual(TYPED), { timeout: 10_000 });
  }, 60_000);

  // 2026-12-10 (wave 2 F3; the owner's D10, F1's note): the section typed at rest leaves nothing holding Next, and
  // under Next mode Auto the run presses it then (Submit Profile), once.
  it('typed at rest under Next mode Auto: the run then presses Next itself', async () => {
    // The résumé served, so the step's one other required field is answered: only the section holds Next.
    const worker = workerHolding(null, { settings: settingsWith({ signIn: 'manual', next: 'auto' }),
      resume: { bytes: fakePdf(4096), name: 'Alex Rivera Resume.pdf', mime: 'application/pdf' },
      script: { 'signin/credential': [SECTION_CREDENTIAL] } as FakeWorkerOptions['script'] });
    const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
    expect(await runtime.fill()).toBe('waiting');
    expect(accountBoxes(fixture.doc)).toEqual(EMPTY);
    expect(worker.runStates.some((state) => state.status === 'advance')).toBe(false);
    const settings = { panel: 'page', view: 'expanded', modes: { next: 'auto', afterPageTurn: 'auto', submit: 'manual',
      agentSkip: { requiredEmpty: true, noAi: true, legalGuess: false }, signIn: 'auto', noMatch: 'other',
      notifications: 'until-closed' }, llm: { ...DEFAULT_SETTINGS.llm }, offerToSaveAnswers: true, typeSignIn: true };
    await worker.platform.deliver({ v: 1, type: 'settings/changed', settings });
    await vi.waitFor(() => expect(accountBoxes(fixture.doc)).toEqual(TYPED), { timeout: 10_000 });
    await vi.waitFor(() => expect(worker.runStates.filter((state) => state.status === 'advance')).toHaveLength(1),
      { timeout: 10_000 });
    expect(worker.runStates.at(-1)).toMatchObject({ status: 'wait-transition', stepPresses: 1 });
  }, 60_000);

  // 2026-12-10 (the owner's D9; wave 2 F2, F1's note): TailorIT's own fill after the engine's step keeps out of the
  // account section, which Sign-in mode alone types.
  it('the engine’s step left empty: TailorIT’s own fill writes the names, never the account section (Sign-in Manual)',
    async () => {
      const worker = workerHolding(null, { settings: settingsWith({ signIn: 'manual' }),
        // The stand-in for the reference's iCIMS filler: it fills nothing.
        engine: { fill: () => undefined } });
      const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
      const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
      expect(await runtime.fill()).not.toBe('error');
      expect(worker.of('engine/fill')).toHaveLength(1);
      expect(valueOf(fixture.doc, 'PersonProfileFields.FirstName')).toBe(goldenProfile().identity.firstName);
      expect(valueOf(fixture.doc, 'PersonProfileFields.LastName')).toBe(goldenProfile().identity.lastName);
      expect(accountBoxes(fixture.doc)).toEqual(EMPTY);
      const planned = worker.of('plan/request').flatMap((message) => (message.specs as Array<{ label: string }>)
        .map((spec) => spec.label));
      expect(planned.length).toBeGreaterThan(0);
      expect(planned.some((label) => /login|password/i.test(label))).toBe(false);
      expect(noticesOf(worker)).toContain('sign-in-manual');
    }, 60_000);

  it('boxes the engine’s step (or the page redrawing it) left empty are typed again after it, twice a step at most',
    async () => {
      let clear = (): void => undefined;
      const worker = workerHolding(null, { settings: settingsWith({ signIn: 'auto' }), typeSignIn: true,
        script: { 'signin/credential': [SECTION_CREDENTIAL, SECTION_CREDENTIAL, SECTION_CREDENTIAL] } as
          FakeWorkerOptions['script'],
        // The stand-in for the reference's iCIMS filler: it redraws the account rows empty as it fills.
        engine: { fill: () => clear() } });
      const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
      clear = () => {
        for (const id of ['PersonProfileFields.Login', 'PersonProfileFields.Password',
          'PersonProfileFields.Password_Confirm']) (fixture.doc.getElementById(id) as HTMLInputElement).value = '';
      };
      const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
      await runtime.fill();
      expect(accountBoxes(fixture.doc)).toEqual(TYPED);
      expect(worker.of('signin/credential')).toHaveLength(2);
    }, 60_000);
});

// 2026-12-15 (the owner: "password and confirm password is not filled even if I registered the password"): iCIMS serves
// "Create your profile" again as a new document (its Submit refused, the page reloaded) with every box as posted but
// Password and Password (Re-enter), which no page draws back. The run had rested at review on it, so that document only
// offers Continue; the account section alone is typed there, as at review (orchestrator.ts offeredAtFilled).
describe('the owner’s report of 2026-12-15: the profile served again after the run rested there', () => {
  /** A fake worker holding the run resting at review on the profile (`at`: its step, by default the profile's own), and
   *  the profile served again: its Login as posted, its password boxes empty. */
  async function servedAgain(options: FakeWorkerOptions, at?: string): Promise<{ worker: FakeWorker; fixture: Fixture;
    runtime: ContentRuntime }> {
    const probe = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    const profile = stepSignature(icimsAdapter.stepSignature!(probe.doc));
    removeFixtures(document);
    const worker = workerHolding(restingAt(at ?? profile), options);
    const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    (fixture.doc.getElementById('PersonProfileFields.Login') as HTMLInputElement).value = SIGNUP.email;
    return { worker, fixture, runtime: await runtimeIn(fixture, BASIC_ADDRESS, worker) };
  }

  it('Sign-in Auto, a password saved: Password and Re-enter typed, Continue still offered, nothing else written',
    async () => {
      const { worker, fixture, runtime } = await servedAgain({ settings: settingsWith({ signIn: 'auto' }),
        typeSignIn: true, script: { 'signin/credential': [SECTION_CREDENTIAL] } as FakeWorkerOptions['script'] });
      await vi.waitFor(() => expect(accountBoxes(fixture.doc)).toEqual(TYPED), { timeout: 15_000 });
      expect(runtime.run?.ended).toBe('paused');
      expect(runtime.ui!.launcher.view).toMatchObject({ action: 'continue' });
      expect(worker.of('signin/credential')).toEqual([expect.objectContaining({ wall: 'create-account', typing: true })]);
      await deadline(300);
      expect(valueOf(fixture.doc, 'PersonProfileFields.FirstName')).toBe('');
      expect(worker.of('plan/request')).toEqual([]);
      const sent = JSON.stringify(worker.messages.filter((message) => message.type !== 'signin/credential'));
      expect(sent).not.toContain(SIGNUP.password);
      expect(JSON.stringify(worker.runStates)).not.toContain(SIGNUP.password);
    }, 60_000);

  it('Sign-in Manual with a password saved, the tab hidden: typed once the person shows it', async () => {
    const probe = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    const profile = stepSignature(icimsAdapter.stepSignature!(probe.doc));
    removeFixtures(document);
    const worker = workerHolding(restingAt(profile), { settings: settingsWith({ signIn: 'manual' }), typeSignIn: true,
      script: { 'signin/credential': [SECTION_CREDENTIAL] } as FakeWorkerOptions['script'] });
    const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    (fixture.doc.getElementById('PersonProfileFields.Login') as HTMLInputElement).value = SIGNUP.email;
    const show = hidden(fixture.doc);
    const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
    await vi.waitFor(() => expect(runtime.run?.ended).toBe('paused'), { timeout: 15_000 });
    await deadline(300);
    expect(accountBoxes(fixture.doc)).toEqual({ ...EMPTY, login: SIGNUP.email });
    expect(worker.of('signin/credential')).toEqual([]);
    show();
    await vi.waitFor(() => expect(accountBoxes(fixture.doc)).toEqual(TYPED), { timeout: 10_000 });
    expect(worker.of('signin/credential')).toHaveLength(1);
  }, 60_000);

  it('Continue offered on a step the run never filled (Autofill after page turn: Manually): nothing typed', async () => {
    const { worker, fixture, runtime } = await servedAgain({ settings: settingsWith({ signIn: 'auto',
      afterPageTurn: 'manual' }), typeSignIn: true,
    script: { 'signin/credential': [SECTION_CREDENTIAL] } as FakeWorkerOptions['script'] }, GATE_STEP);
    await vi.waitFor(() => expect(runtime.run?.ended).toBe('paused'), { timeout: 15_000 });
    await deadline(500);
    expect(accountBoxes(fixture.doc)).toEqual({ ...EMPTY, login: SIGNUP.email });
    expect(worker.of('signin/credential')).toEqual([]);
  }, 60_000);

  // 2026-12-15 (the owner: "Password is sometimes filled on icims, but sometimes, not filled"): the run's second attempt
  // at the profile was validating or pressing its Submit when iCIMS served the profile again; the step's attempts are
  // spent, so it rests at review unfilled (machine.ts scanned: step-retry-limit), and the account section alone is
  // typed there (orchestrator.ts reviewAtFilled).
  it.each(['validate', 'advance', 'wait-transition'] as const)(
    'served again while the second attempt was at %s: review, Password and Re-enter typed, nothing else written',
    async (status) => {
      const probe = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
      const profile = stepSignature(icimsAdapter.stepSignature!(probe.doc));
      removeFixtures(document);
      const worker = workerHolding(restingAt(profile, 1_000, { status }), { settings: settingsWith({ signIn: 'auto',
        next: 'auto' }), typeSignIn: true,
      script: { 'signin/credential': [SECTION_CREDENTIAL] } as FakeWorkerOptions['script'] });
      const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
      (fixture.doc.getElementById('PersonProfileFields.Login') as HTMLInputElement).value = SIGNUP.email;
      const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
      await vi.waitFor(() => expect(accountBoxes(fixture.doc)).toEqual(TYPED), { timeout: 15_000 });
      expect(runtime.run?.ended).toBe('review');
      expect(runtime.ui!.launcher.view).toMatchObject({ action: 'open-review' });
      expect(worker.of('signin/credential')).toEqual([expect.objectContaining({ wall: 'create-account', typing: true })]);
      await deadline(300);
      expect(valueOf(fixture.doc, 'PersonProfileFields.FirstName')).toBe('');
      expect(worker.of('plan/request')).toEqual([]);
      const sent = JSON.stringify(worker.messages.filter((message) => message.type !== 'signin/credential'));
      expect(sent).not.toContain(SIGNUP.password);
      expect(JSON.stringify(worker.runStates)).not.toContain(SIGNUP.password);
    }, 60_000);

  it('the same review with Sign-in Manual and no password saved: nothing typed', async () => {
    const probe = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    const profile = stepSignature(icimsAdapter.stepSignature!(probe.doc));
    removeFixtures(document);
    const worker = workerHolding(restingAt(profile, 1_000, { status: 'wait-transition' }),
      { settings: settingsWith({ signIn: 'manual', next: 'auto' }), typeSignIn: false,
        script: { 'signin/credential': [SECTION_CREDENTIAL] } as FakeWorkerOptions['script'] });
    const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    (fixture.doc.getElementById('PersonProfileFields.Login') as HTMLInputElement).value = SIGNUP.email;
    const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
    await vi.waitFor(() => expect(runtime.run?.ended).toBe('review'), { timeout: 15_000 });
    await deadline(500);
    expect(accountBoxes(fixture.doc)).toEqual({ ...EMPTY, login: SIGNUP.email });
    expect(worker.of('signin/credential')).toEqual([]);
  }, 60_000);
});

// ── iCIMS FX7: a refilled step moves on past the server's stale error banner, once ────────────────────────────────────

/** careers-githubinc's Job Specific Questions as iCIMS serves it again after refusing its Submit
 *  (fixtures/icims/githubinc-job-questions-error.frame-1: the banner, div[role=alert].iCIMS_ErrorMessage, and the
 *  .iCIMS_HasError row of select#Q6596 left at its prompt). */
const GITHUB = 'https://careers-githubinc.icims.com/jobs/6961/senior-REDACTED%2c-compute-platform';
const QUESTIONS_ADDRESS = `${GITHUB}/questions?back=&global=&csrf=REDACTED&in_iframe=1&hashed=REDACTED`;
const QUESTIONS_KEY = applicationOf(new URL(QUESTIONS_ADDRESS))!.applicationKey;

describe('iCIMS FX7: a step iCIMS refused, refilled, past its stale errors', () => {
  /** 2026-12-10 (F2, F1's note): `final`, the step read as the application's last, under Submit mode Auto; `unanswered`:
   *  TailorIT's own fill (the owner's D9, after the engine's step) has no answer either, so a field the filler left
   *  empty stays so. */
  async function refused(fill: (doc: Document) => void, options: { final?: true; unanswered?: true } = {}) {
    const probe = await page('githubinc-job-questions-error.frame-1.html', QUESTIONS_ADDRESS);
    const step = stepSignature(icimsAdapter.stepSignature!(probe.doc));
    removeFixtures(document);
    // The first attempt filled the step and pressed its Submit; iCIMS served it again with its errors.
    const now = Date.now();
    const waiting: RunState = { ...createRunState({ applicationKey: QUESTIONS_KEY, platform: 'icims', now: now - 2_000 }),
      status: 'wait-transition', stepSignature: step, stepAttempts: { [step]: 1 }, lastFill: { flagged: 0, blocked: 0,
        unresolved: 0 }, updatedAt: now - 2_000 };
    let doc: Document | null = null;
    const worker = workerHolding(waiting, { settings: settingsWith({ next: 'auto',
      ...(options.final === true ? { submit: 'auto' as const } : {}) }), engine: { fill: () => fill(doc!) },
      ...(options.unanswered === true ? { editPlan: (plan) => ({ ...plan, writes: [] }) } : {}) });
    const fixture = await page('githubinc-job-questions-error.frame-1.html', QUESTIONS_ADDRESS);
    doc = fixture.doc;
    let presses = 0;
    fixture.doc.addEventListener('click', (event) => {
      if ((event.target as Element | null)?.id === 'quesp_form_submit_i') presses += 1;
    }, true);
    const last: Adapter = { ...icimsAdapter, isFinalStep: () => 'final', nextButton: () => null,
      submitButton: (root: Element) => root.ownerDocument.getElementById('quesp_form_submit_i') };
    const runtime = await runtimeIn(fixture, QUESTIONS_ADDRESS, worker,
      options.final === true ? { adapters: () => [last] } : {});
    return { fixture, worker, runtime, step, presses: () => presses };
  }
  /** The stand-in for the reference's iCIMS filler: every question of the step answered "Yes" (select#Q6596, the one
   *  the page marks, among them). */
  const answer = (doc: Document) => {
    for (const select of Array.from(doc.querySelectorAll<HTMLSelectElement>('form#questions select'))) {
      const yes = Array.from(select.options).find((option) => option.value === 'Yes');
      if (yes === undefined || select.value !== '') continue;
      select.value = 'Yes';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
  };

  it('every field its errors mark answered by the refill: Next (its Submit) pressed once more, on the second attempt',
    async () => {
      const { worker, runtime, step, presses } = await refused(answer);
      await vi.waitFor(() => expect(presses()).toBe(1), { timeout: 30_000 });
      expect(runtime.run?.trigger).toBe('resume');
      expect(worker.runStates.some((state) => state.stepSignature === step && state.stepAttempts[step] === 2
        && state.status === 'wait-transition')).toBe(true);
    }, 60_000);

  // 2026-12-10 (the owner's D9, wave 2 F2): a field the filler left empty is TailorIT's own fill's to answer since; here
  // neither has an answer for it.
  it('a field it marks still empty: the errors stand, review, nothing pressed', async () => {
    const { runtime, presses } = await refused(() => undefined, { unanswered: true });
    await vi.waitFor(() => expect(runtime.run?.ended).toBe('review'), { timeout: 30_000 });
    await deadline(300);
    expect(presses()).toBe(0);
  }, 60_000);

  // 2026-12-10 (wave 2 F2, F1's note to F2/F3): Submit mode Auto's last look before its press leaves the same stale
  // errors out, so a final step iCIMS serves again past its banner is submitted, never held (submit-held-check).
  it('on the application’s last step under Submit mode Auto: its Submit pressed past the stale banner, once',
    async () => {
      const { worker, presses } = await refused(answer, { final: true });
      await vi.waitFor(() => expect(presses()).toBe(1), { timeout: 30_000 });
      expect(worker.of('submit/armed')).toHaveLength(1);
      expect(noticesOf(worker)).not.toContain('submit-held-check');
    }, 60_000);

  it('on the last step, a field it marks still empty: Submit held, nothing pressed', async () => {
    const { runtime, presses } = await refused(() => undefined, { final: true, unanswered: true });
    await vi.waitFor(() => expect(runtime.run?.ended).toBe('review'), { timeout: 30_000 });
    await deadline(300);
    expect(presses()).toBe(0);
  }, 60_000);
});

// ── iCIMS FX10: a gate a person cannot see as the frame's script starts ───────────────────────────────────────────────

describe('iCIMS FX10: a gate drawn hidden at start-up (a consent modal over it, a frame not sized yet)', () => {
  it('is watched for: once shown, the frame says hello with its form and a stored run resumes', async () => {
    const worker = workerHolding(restingAt(GATE_STEP, 1_000, { status: 'fill-step', stepAttempts: { [GATE_STEP]: 1 } }));
    const fixture = await page('eastwestbank-email-gate.frame-1.html', GATE_ADDRESS);
    const gate = fixture.doc.querySelector<HTMLElement>('form#enterEmailForm')!;
    gate.style.display = 'none';
    const runtime = await runtimeIn(fixture, GATE_ADDRESS, worker);
    expect(runtime.page).toBeNull();
    expect(worker.of('frame/hello').at(-1)).toMatchObject({ hasForm: false });
    gate.style.display = '';
    await vi.waitFor(() => expect(worker.of('frame/hello').at(-1)).toMatchObject({ hasForm: true }), { timeout: 10_000 });
    expect(runtime.page).not.toBeNull();
    await vi.waitFor(() => expect((fixture.doc.querySelector('input#email') as HTMLInputElement).value)
      .toBe(goldenProfile().contact.email), { timeout: 30_000 });
  }, 60_000);
});

// ── iCIMS FX8: "Create your profile" never an account wall ─────────────────────────────────────────────────────────

describe('iCIMS FX8: a portal whose create-login rows hold more than their boxes', () => {
  it('a "Show password" box in the Password row: no account wall; the names filled; the section typed on Auto',
    async () => {
      const worker = workerHolding(null, { settings: settingsWith({ signIn: 'auto' }), typeSignIn: true,
        script: { 'signin/credential': [SECTION_CREDENTIAL] } as FakeWorkerOptions['script'] });
      const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
      const row = fixture.doc.getElementById('PersonProfileFields.Password')!.closest('.iCIMS_TableRow')!;
      const toggle = fixture.doc.createElement('input');
      toggle.type = 'checkbox';
      toggle.setAttribute('aria-label', 'Show password');
      row.append(toggle);
      const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
      expect(await runtime.fill()).not.toBe('paused');
      expect(valueOf(fixture.doc, 'PersonProfileFields.FirstName')).toBe(goldenProfile().identity.firstName);
      expect(valueOf(fixture.doc, 'PersonProfileFields.LastName')).toBe(goldenProfile().identity.lastName);
      expect(accountBoxes(fixture.doc)).toEqual(TYPED);
      expect(toggle.checked).toBe(false);
    }, 60_000);

  it('a Login row that holds another question: the three boxes are still the account part, never a wall', async () => {
    const worker = workerHolding(null, { settings: settingsWith({ signIn: 'auto' }), typeSignIn: true,
      script: { 'signin/credential': [SECTION_CREDENTIAL] } as FakeWorkerOptions['script'] });
    const fixture = await page('jr6-sentinel-basic-info.frame-1.html', BASIC_ADDRESS);
    const row = fixture.doc.getElementById('PersonProfileFields.Login')!.closest('.iCIMS_TableRow')!;
    const other = fixture.doc.createElement('input');
    other.type = 'text';
    other.id = 'nickname';
    row.append(other);
    const runtime = await runtimeIn(fixture, BASIC_ADDRESS, worker);
    expect(await runtime.fill()).not.toBe('paused');
    expect(valueOf(fixture.doc, 'PersonProfileFields.FirstName')).toBe(goldenProfile().identity.firstName);
    expect(accountBoxes(fixture.doc)).toEqual(TYPED);
  }, 60_000);
});

// ── password FX4 (iCIMS RC9): a portal frame a company's own page embeds, of another origin ─────────────────────────

describe('password FX4: the gate in a frame a company’s own page embeds', () => {
  const GATE_CREDENTIAL = { ok: true, data: { host: '*', email: SIGNUP.email, press: false } } as const;

  it('claims the application, embedded: its gate is filled as a step and Sign-in types its email', async () => {
    const worker = workerHolding(null, { settings: settingsWith({ signIn: 'manual' }),
      script: { 'signin/credential': [GATE_CREDENTIAL] } as FakeWorkerOptions['script'] });
    const fixture = await page('eastwestbank-email-gate.frame-1.html', GATE_ADDRESS);
    const runtime = await runtimeIn(fixture, GATE_ADDRESS, worker, { isTop: false, foreignTop: () => true,
      ancestors: () => [], wrapper: () => null });
    expect(worker.of('frame/hello').at(-1)).toMatchObject({ isTop: false, hasForm: true, claimed: true,
      embedded: true });
    expect(await runtime.fill()).toBe('paused');
    await vi.waitFor(() => expect((fixture.doc.querySelector('input#email') as HTMLInputElement).value)
      .toBe(SIGNUP.email), { timeout: 15_000 });
    expect(worker.of('signin/credential')).toEqual([{ v: 1, type: 'signin/credential', wall: 'email-gate',
      typing: true }]);
  }, 60_000);

  // 2026-12-10 (wave 2 F4; F1's note, the owner's D2): such a frame has no wrapper it can read, so in a hidden tab
  // (where its launcher's IntersectionObserver never reports) the worker judges it in the company's page (frame/shown).
  it.each([[true], [false]] as const)('in a hidden tab, is seen as the worker reads it in the company’s page (%s)',
    async (shown) => {
      const worker = workerHolding(null, { settings: settingsWith({ signIn: 'manual' }),
        script: { 'signin/credential': [GATE_CREDENTIAL],
          'frame/shown': Array.from({ length: 20 }, () => ({ ok: true, data: { shown } })) } as FakeWorkerOptions['script'] });
      const fixture = await page('eastwestbank-email-gate.frame-1.html', GATE_ADDRESS);
      const runtime = await runtimeIn(fixture, GATE_ADDRESS, worker, { isTop: false, foreignTop: () => true,
        ancestors: () => [], wrapper: () => null });
      hidden(fixture.doc);
      const end = await runtime.fill();
      expect(worker.of('frame/shown').length).toBeGreaterThan(0);
      const email = (fixture.doc.querySelector('input#email') as HTMLInputElement).value;
      if (shown) {
        expect(end).not.toBe('stopped');
        expect(email).not.toBe('');
        expect(noticesOf(worker)).not.toContain('form-hidden');
      } else {
        expect(end).toBe('stopped');
        expect(email).toBe('');
        expect(noticesOf(worker)).toContain('form-hidden');
      }
    }, 60_000);

  // 2026-12-10 (FIX-1, the privacy review's finding 1): at a wall with no form (a sign-in), the embedded frame signs in
  // only while the worker reads it as seen in the company's page (frame/shown): nothing asked, typed or pressed in a
  // frame that page hides.
  it.each([[true], [false]] as const)('signs in to a wall with no form only while it is seen in the company’s page (%s)',
    async (shown) => {
      const WALL = `<!doctype html><html><body><form action="/login" method="post">
        <label for="e">Email</label><input id="e" name="e" type="email" autocomplete="username">
        <label for="p">Password</label><input id="p" name="p" type="password" autocomplete="current-password">
        <button type="submit">Sign In</button></form></body></html>`;
      const worker = workerHolding(null, { settings: settingsWith({ signIn: 'auto' }), typeSignIn: true,
        script: { 'signin/credential': [{ ok: true, data: { host: '*', email: SIGNUP.email, password: SIGNUP.password,
          press: false } }], 'frame/shown': Array.from({ length: 5 }, () => ({ ok: true, data: { shown } })) } as
          FakeWorkerOptions['script'] });
      const fixture = await loadFixture(document, WALL, SNAPSHOT_VIEWPORT);
      const base = fixture.doc.createElement('base');
      base.href = GATE_ADDRESS;
      fixture.doc.head.prepend(base);
      fixture.doc.addEventListener('submit', (event) => event.preventDefault(), true);
      // The standard rule reads this synthetic sign-in (no iCIMS markup of its own).
      const { signInForm: _iCimsOwn, ...standard } = icimsAdapter;
      await runtimeIn(fixture, GATE_ADDRESS, worker, { isTop: false, foreignTop: () => true, ancestors: () => [],
        wrapper: () => null, adapters: () => [standard] });
      expect(worker.of('frame/hello').at(-1)).toMatchObject({ isTop: false, hasForm: false, claimed: true,
        embedded: true });
      expect(await worker.platform.deliver({ v: 1, type: 'run/start', dryRun: false })).toEqual({ ok: true, data: {} });
      await vi.waitFor(() => expect(worker.of('frame/shown').length).toBeGreaterThan(0), { timeout: 10_000 });
      await deadline(1_000);
      expect(worker.of('signin/credential').length > 0).toBe(shown);
      if (!shown) expect((fixture.doc.getElementById('p') as HTMLInputElement).value).toBe('');
    }, 60_000);

  it('claims nothing embedded below a top it can read, nor at an address drawn for no frame', async () => {
    for (const [name, address, foreign] of [['a readable top', GATE_ADDRESS, false],
      ['no in_iframe', `${SENTINEL}/login`, true]] as const) {
      const worker = workerHolding(null);
      const fixture = await page('eastwestbank-email-gate.frame-1.html', address);
      await runtimeIn(fixture, address, worker, { isTop: false, foreignTop: () => foreign, ancestors: () => [],
        wrapper: () => null });
      const said = worker.of('frame/hello').at(-1)!;
      expect(said.claimed, name).toBeUndefined();
      expect(said.embedded, name).toBeUndefined();
      runtimes.splice(0).forEach((each) => each.stop());
      removeFixtures(document);
    }
  }, 60_000);
});

// ── the lead's L2 (password FX6): a returning account at iCIMS's own sign-in, login.icims.com ──────────────────────

/** Auth0 Universal Login's two pages as login.icims.com draws them (synthetic, from Auth0's markup: no capture is in the
 *  repo), each a document of its own. */
const AUTH0_IDENTIFIER = `<!doctype html><html><head><title>Log in | iCIMS</title></head><body><main class="login-id">
  <h1>Welcome</h1><p>Log in to continue to iCIMS.</p>
  <form method="POST" class="_form-login-id" data-form-primary="true"><input type="hidden" name="state" value="s1">
    <label for="username">Email address</label>
    <input class="input" inputmode="email" name="username" id="username" type="text" required autocomplete="email"
      style="width:300px;height:30px">
    <button type="submit" name="action" value="default" class="_button-login-id">Continue</button></form>
  <p>Don't have an account? <a href="/u/signup?state=s1">Sign up</a></p></main></body></html>`;
const AUTH0_PASSWORD = `<!doctype html><html><head><title>Log in | iCIMS</title></head><body><main class="login-password">
  <h1>Enter your password</h1>
  <form method="POST" class="_form-login-password" data-form-primary="true"><input type="hidden" name="state" value="s2">
    <input type="hidden" name="username" value="someone"><span>Your email</span> <a href="/u/login/identifier?state=s2">Edit</a>
    <label for="password">Password</label>
    <input class="input" name="password" id="password" type="password" required autocomplete="current-password"
      style="width:300px;height:30px">
    <a href="/u/reset-password/request/x?state=s2">Forgot password?</a>
    <button type="submit" name="action" value="default" class="_button-login-password">Continue</button></form>
  </main></body></html>`;
const IDENTIFIER_ADDRESS = 'https://login.icims.com/u/login/identifier?state=s1';
const PASSWORD_ADDRESS = 'https://login.icims.com/u/login/password?state=s2';

describe('the lead’s L2: iCIMS’s own sign-in for a returning account (password FX6)', () => {
  async function identityPage(html: string, address: string, mode: 'auto' | 'manual', referrer: string,
    answer: unknown) {
    const worker = workerHolding(null, { settings: settingsWith({ signIn: mode }), typeSignIn: true,
      script: { 'signin/credential': [answer] } as FakeWorkerOptions['script'] });
    const fixture = await loadFixture(document, html, SNAPSHOT_VIEWPORT);
    fixture.doc.addEventListener('submit', (event) => event.preventDefault(), true);
    let presses = 0;
    fixture.doc.addEventListener('click', (event) => {
      if ((event.target as Element | null)?.matches('button[name="action"]') === true) presses += 1;
    }, true);
    const runtime = await startContentRuntime(worker.platform, fixture.doc, { href: () => address, isTop: true,
      referrer: () => referrer, settle: { quietMs: 40 } });
    runtimes.push(runtime);
    return { worker, fixture, runtime, presses: () => presses };
  }

  it('the identifier page, reached from a portal, under Sign-in Auto: the Sign-up email typed and Continue pressed',
    async () => {
      const { worker, fixture, presses } = await identityPage(AUTH0_IDENTIFIER, IDENTIFIER_ADDRESS, 'auto',
        'https://careers-sentinel.icims.com/', { ok: true, data: { host: '*', email: SIGNUP.email, press: true } });
      expect(worker.of('frame/hello').at(-1)).toMatchObject({ isTop: true, hasForm: false, identity: true });
      await vi.waitFor(() => expect(presses()).toBe(1), { timeout: 15_000 });
      expect((fixture.doc.getElementById('username') as HTMLInputElement).value).toBe(SIGNUP.email);
      expect(worker.of('signin/credential')).toEqual([{ v: 1, type: 'signin/credential', wall: 'email-gate' }]);
    }, 60_000);

  it('the password page after it: the saved password typed and Continue pressed', async () => {
    const { worker, fixture, presses } = await identityPage(AUTH0_PASSWORD, PASSWORD_ADDRESS, 'auto',
      IDENTIFIER_ADDRESS, { ok: true, data: { host: '*', email: SIGNUP.email, password: SIGNUP.password, press: true } });
    await vi.waitFor(() => expect(presses()).toBe(1), { timeout: 15_000 });
    expect((fixture.doc.getElementById('password') as HTMLInputElement).value).toBe(SIGNUP.password);
    // 2026-12-10 (FIX-1, the privacy review's finding 4): with the account the page names (its hidden username), which
    // the worker compares with the saved email where the run did not press this tab's identifier itself.
    expect(worker.of('signin/credential')).toEqual([{ v: 1, type: 'signin/credential', wall: 'sign-in',
      account: 'someone' }]);
  }, 60_000);

  it('never under Sign-in Manual, nor a sign-in page the person opened themselves (no portal behind it)', async () => {
    for (const [name, mode, referrer] of [['Manual', 'manual', 'https://careers-sentinel.icims.com/'],
      ['no referrer', 'auto', ''], ['another site', 'auto', 'https://www.example.com/']] as const) {
      const { worker, presses } = await identityPage(AUTH0_IDENTIFIER, IDENTIFIER_ADDRESS, mode, referrer,
        { ok: true, data: { host: '*', email: SIGNUP.email, press: true } });
      await deadline(800);
      expect(worker.of('signin/credential'), name).toEqual([]);
      expect(presses(), name).toBe(0);
      runtimes.splice(0).forEach((each) => each.stop());
      removeFixtures(document);
    }
  }, 60_000);
});
