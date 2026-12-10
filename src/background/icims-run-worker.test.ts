/*
 * 2026-12-10 (wave 2, package F1: iCIMS end to end, and sign-in for unattended runs), the worker's part, through the real
 * worker (worker.testkit) and the panel's handlers:
 * - the owner's D11 "not after a Submit": runstate/get says `submitted` while a Submit of the application was pressed in
 *   the tab lately (its arm), so a run resting at review never goes on by itself at the next document past it;
 * - iCIMS FX4: the panel's Autofill (and the queue's, which presses it) never starts the engine's own run on an iCIMS
 *   application frame whose hello said no form yet (its gate's frame after the wrapper reloaded itself): its content run
 *   fills it, started by the tab's fill grant once its form shows;
 * - password FX4: an iCIMS frame embedded on a company's own page (another origin) is the tab's claim frame, so its
 *   gate's email and its sign-in are answered there;
 * - the lead's L2: iCIMS's own sign-in (login.icims.com) says hello as an identity page, and its walls are answered
 *   under Sign-in Auto.
 */
import { describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import type { StorageArea } from '../platform/types';
import { registerFrame } from './frames';
import { createPanelHandlers } from './panel';
import type { Reports } from './reports';
import type { Grant, GrantPlace } from './sign-up';
import { SUBMIT_ARM_MS, SUBMIT_ARM_PREFIX } from './submissions';
import { DEFAULT_SETTINGS } from '../core/types/settings';
import { contentSender, LEVER_KEY, pageSender, runState, saveSignup, SIGNUP_EMAIL, START_MS, startTestWorker,
  tokenRecord } from './worker.testkit';

describe('runstate/get’s `submitted` (the owner’s D11: “not after a Submit”)', () => {
  it('says so while a Submit of the application was armed in the tab within SUBMIT_ARM_MS, and only then', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    const frame = contentSender();
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: true }, frame);
    expect(await worker.deliver({ v: 1, type: 'runstate/put', runState: runState() }, frame)).toMatchObject({ ok: true });
    const get = () => worker.deliver({ v: 1, type: 'runstate/get', applicationKey: LEVER_KEY }, frame);
    expect(await get()).toEqual({ ok: true, data: { runState: expect.objectContaining({ status: 'review' }) } });
    // The arm submissions.ts keeps for a Submit pressed in tab 7 (the person's own, the panel's or Auto's).
    await fakeBrowser.storage.session.set({ [`${SUBMIT_ARM_PREFIX}7|${LEVER_KEY}`]: { at: START_MS, by: 'page',
      frameId: 0, documentId: 'doc-1', jobId: null, resumeId: null } });
    expect(await get()).toMatchObject({ ok: true, data: { submitted: true } });
    // Another tab's frame never hears this tab's arm.
    const other = contentSender({ tab: { id: 8 } });
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: true }, other);
    expect(await worker.deliver({ v: 1, type: 'runstate/get', applicationKey: LEVER_KEY }, other))
      .toEqual({ ok: true, data: { runState: null } });
    // Past SUBMIT_ARM_MS the arm says nothing more.
    worker.clock.now = START_MS + SUBMIT_ARM_MS + 1;
    expect(await get()).not.toMatchObject({ data: { submitted: true } });
  });
});

/** A storage area in memory. */
function memoryArea(): StorageArea {
  const data = new Map<string, unknown>();
  return {
    get: async (key) => data.get(key),
    getMany: async (prefix) => Object.fromEntries([...data].filter(([key]) => key.startsWith(prefix))),
    set: async (entries) => {
      for (const [key, value] of Object.entries(entries)) data.set(key, value);
    },
    remove: async (keys) => {
      for (const key of keys) data.delete(key);
    },
    restrictToTrustedContexts: async () => undefined,
  };
}

describe('iCIMS FX4: the panel’s Autofill and the engine’s own runs', () => {
  const WRAPPER = 'https://careers-sentinel.icims.com/jobs/5157/release-coordinator/login';
  const GATE = `${WRAPPER}?in_iframe=1`;

  async function tab(options: { gateForm: boolean }) {
    const session = memoryArea();
    // The wrapper (its hello: it wraps the application) and its iframe#icims_content_iframe (it claims it).
    await registerFrame(session, { tabId: 7, frameId: 0, documentId: 'doc-top', url: WRAPPER, isTop: true,
      hasForm: false, wraps: true }, START_MS);
    await registerFrame(session, { tabId: 7, frameId: 3, documentId: 'doc-gate', url: GATE, isTop: false,
      hasForm: options.gateForm, claimed: true }, START_MS);
    const sent: Array<{ frameId: number | undefined; message: unknown }> = [];
    const excepted: Array<ReadonlySet<number> | undefined> = [];
    const grants: Array<{ grant: Grant; place: (GrantPlace & { documentId?: string | null }) | null }> = [];
    const panel = createPanelHandlers({
      platform: { storage: { session } as never, sidePanel: {} as never,
        tabs: { sendToFrame: async (_tabId: number, message: unknown, target?: { frameId?: number }) => {
          sent.push({ frameId: target?.frameId, message });
          return { ok: true, data: {} };
        } } as never },
      reports: { ofTab: async () => [] } as unknown as Reports,
      connected: async () => true,
      engine: { fill: async (_tabId, except) => {
        excepted.push(except);
        return { owned: [0, 3], started: 0 };
      }, cancel: () => 0, skip: () => false, owns: () => false },
      signUp: async (_tabId, grant, place) => {
        grants.push({ grant, place });
      },
    });
    return { panel, sent, excepted, grants };
  }

  it('a gate frame that said no form yet is the content run’s: excepted from the engine, its form started as it shows',
    async () => {
      const { panel, sent, excepted, grants } = await tab({ gateForm: false });
      expect(await panel.fill({ v: 1, type: 'panel/fill', tabId: 7, dryRun: false })).toEqual({ ok: true,
        data: { frames: 0 } });
      // The wrapper's top frame too (its /login reads as the application): neither is the engine's own run.
      expect([...(excepted[0] ?? [])].sort()).toEqual([0, 3]);
      expect(grants).toEqual([{ grant: { signIn: false, fill: true }, place: { origin: 'https://careers-sentinel.icims.com',
        applicationKey: expect.stringMatching(/^icims:[0-9a-f]{16}$/), documentId: 'doc-gate' } }]);
      expect(sent).toEqual([]);
    });

  it('a gate frame with its form: run/start to it, excepted from the engine, no grant needed', async () => {
    const { panel, sent, excepted, grants } = await tab({ gateForm: true });
    expect(await panel.fill({ v: 1, type: 'panel/fill', tabId: 7, dryRun: false })).toEqual({ ok: true,
      data: { frames: 1 } });
    expect([...(excepted[0] ?? [])].sort()).toEqual([0, 3]);
    expect(grants).toEqual([]);
    expect(sent).toEqual([{ frameId: 3, message: { v: 1, type: 'run/start', dryRun: false } }]);
  });
});

// 2026-12-10 (password FX4, iCIMS RC9): careers-<co>.icims.com framed by the company's own site, of another origin.
describe('password FX4: an iCIMS application embedded on a company’s own page', () => {
  const GATE = 'https://careers-acme.icims.com/jobs/1234/engineer/login?in_iframe=1';

  it('is the tab’s claim frame: its email gate is answered there, as a claim frame’s; never a second one', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    await saveSignup(worker);
    const frame = contentSender({ frameId: 3, documentId: 'doc-3', url: GATE });
    // The company's page (another origin) has no frame of ours; the portal's frame says it claims the application there.
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: false, hasForm: true, claimed: true, embedded: true }, frame);
    // 2026-12-10 (FIX-1, the privacy review's finding 1): answered while the page around it shows its frame element
    // (frame-shown.ts, read in every frame of the tab); hidden there, or unread, nothing.
    let shown: unknown = [[3, true]];
    worker.fakes.everyFrameAnswer = () => [{ frameId: 0, result: shown }];
    expect(await worker.deliver({ v: 1, type: 'signin/credential', wall: 'email-gate' }, frame))
      .toMatchObject({ ok: true, data: { email: SIGNUP_EMAIL, press: false } });
    for (const hidden of [[[3, false]], []]) {
      shown = hidden;
      expect(await worker.deliver({ v: 1, type: 'signin/credential', wall: 'email-gate' }, frame), JSON.stringify(hidden))
        .toEqual({ ok: false, error: 'bad_sender' });
    }
    shown = [[3, true]];
    // A second embedded frame claiming it: unsure, so neither is answered.
    const second = contentSender({ frameId: 4, documentId: 'doc-4', url: GATE });
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: false, hasForm: true, claimed: true, embedded: true }, second);
    expect(await worker.deliver({ v: 1, type: 'signin/credential', wall: 'email-gate' }, frame))
      .toEqual({ ok: false, error: 'bad_sender' });
  });

  it('a frame that says nothing of being embedded is answered no more than before', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    await saveSignup(worker);
    const frame = contentSender({ frameId: 3, documentId: 'doc-3', url: GATE });
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: false, hasForm: true, claimed: true }, frame);
    expect(await worker.deliver({ v: 1, type: 'signin/credential', wall: 'email-gate' }, frame))
      .toEqual({ ok: false, error: 'bad_sender' });
  });
});

// 2026-12-10 (the lead's L2, password FX6): iCIMS's own sign-in, login.icims.com, an identity page.
describe('L2: iCIMS’s own sign-in (an identity page) under Sign-in Auto', () => {
  it('its hello registers it (no application); its walls are answered as a top frame’s, pressed once a host', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    await saveSignup(worker);
    const auto = { ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, signIn: 'auto' as const } };
    expect(await worker.deliver({ v: 1, type: 'settings/save', settings: auto }, pageSender('options.html')))
      .toMatchObject({ ok: true });
    const identity = contentSender({ url: 'https://login.icims.com/u/login/identifier?state=s1' });
    expect(await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false, identity: true }, identity))
      .toMatchObject({ ok: true, data: { settings: { modes: { signIn: 'auto' } } } });
    expect(await worker.deliver({ v: 1, type: 'signin/credential', wall: 'email-gate' }, identity))
      .toMatchObject({ ok: true, data: { email: SIGNUP_EMAIL, press: true } });
    const password = contentSender({ url: 'https://login.icims.com/u/login/password?state=s2', documentId: 'doc-2' });
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false, identity: true }, password);
    expect(await worker.deliver({ v: 1, type: 'signin/credential', wall: 'sign-in' }, password))
      .toMatchObject({ ok: true, data: { email: SIGNUP_EMAIL, press: true } });
    // The same wall of the same host again within SIGN_IN_ONCE_MS: typed for the person, never pressed again.
    expect(await worker.deliver({ v: 1, type: 'signin/credential', wall: 'sign-in' }, password))
      .toMatchObject({ ok: true, data: { press: false } });
  });

  // 2026-12-10 (FIX-1, the privacy review's finding 4): a password page the run did not reach through its own press of
  // the tab's identifier step (the person opened the sign-in themselves and typed an email there) gets the saved password
  // only for the account it was saved for.
  it('answers the password page only after the run’s own identifier press, or for the saved account', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    await saveSignup(worker);
    const auto = { ...DEFAULT_SETTINGS, modes: { ...DEFAULT_SETTINGS.modes, signIn: 'auto' as const } };
    await worker.deliver({ v: 1, type: 'settings/save', settings: auto }, pageSender('options.html'));
    const password = contentSender({ url: 'https://login.icims.com/u/login/password?state=s3', documentId: 'doc-3' });
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false, identity: true }, password);
    for (const account of [undefined, 'someone.else@example.com']) {
      expect(await worker.deliver({ v: 1, type: 'signin/credential', wall: 'sign-in',
        ...(account === undefined ? {} : { account }) }, password), String(account))
        .toEqual({ ok: false, error: 'unavailable' });
    }
    expect(await worker.deliver({ v: 1, type: 'signin/credential', wall: 'sign-in',
      account: ` ${SIGNUP_EMAIL.toUpperCase()} ` }, password))
      .toMatchObject({ ok: true, data: { email: SIGNUP_EMAIL, press: true } });
    // Elsewhere (a portal's own sign-in) the rule is not this one: answered as before.
    const portal = contentSender({ url: 'https://careers-acme.icims.com/jobs/1/engineer/login', tab: { id: 9 },
      documentId: 'doc-9' });
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false }, portal);
    expect(await worker.deliver({ v: 1, type: 'signin/credential', wall: 'sign-in' }, portal))
      .toMatchObject({ ok: true, data: { email: SIGNUP_EMAIL } });
  });
});
