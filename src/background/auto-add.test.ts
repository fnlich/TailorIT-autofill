/*
 * v3.9.1 (TailorIT's v391 AUTO; its SP PLAN X-a, X-e): the automatic job adds through the real worker (auto-add.ts,
 * auto-add-setting.ts, server-client.ts jobReport, job-cards.ts knownPosting) with a fake tabs.onUpdated: what is sent
 * (a posting TailorIT's patterns name: its address alone, Bullhorn's #/jobs/<id> kept), what never is (no match, a
 * private window, the setting off, no connection, the disclosure not acknowledged, no jobs:add), once a day per posting,
 * a single-page move, a posting a frame looked up already, an older TailorIT's 404 and a 429, and what the browser keeps.
 * Undo proofs: drop index.ts's onAddress listener and the first test fails; read the setting as off when absent and it
 * fails too; let a private tab through and the private test fails; send tailoritAddressOf's address for Bullhorn and the
 * fragment test fails.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { DISCLOSURE_VERSION } from '../shared/stored';
import { AUTO_ADD_LIMIT, AUTO_ADD_OFF_KEY, AUTO_ADD_SEEN_KEY, AUTO_ADD_SEEN_MS, reportAddressOf } from './auto-add';
import { AUTO_ADD_KEY, addNewJobsAutomatically, setAddNewJobsAutomatically } from './auto-add-setting';
import { contentSender, LEVER_URL, pageSender, startTestWorker, tokenRecord, type TestWorker, type TestWorkerOptions } from './worker.testkit';

const REPORT = 'POST /api/autofill/jobs/report';
const SR = 'https://jobs.smartrecruiters.com/AcmeRobotics1/744000100000001-robotics-engineer?trid=0a1b2c3d';
const SR_ADDRESS = 'https://jobs.smartrecruiters.com/AcmeRobotics1/744000100000001';
const DAYFORCE = 'https://jobs.dayforcehcm.com/en-US/acmeinsurance/CANDIDATEPORTAL/jobs/2468?jr_id=6b04';
const BULLHORN = 'https://www.northwind-staffing.dev/wp-content/plugins/bullhorn-oscp/?jr_id=6af7a6088242286400647607#/jobs/188';
const BULLHORN_ADDRESS = 'https://www.northwind-staffing.dev/wp-content/plugins/bullhorn-oscp/#/jobs/188';

afterEach(() => {
  fakeBrowser.reset();
  vi.restoreAllMocks();
});

/** A connected worker with the automatic adds on, TailorIT answering each report 202 queued. */
async function connected(options: TestWorkerOptions = {}): Promise<TestWorker> {
  const worker = await startTestWorker({ token: tokenRecord(), autoAdd: true, ...options });
  worker.tailorit.reply(REPORT, { status: 202, json: { queued: true } });
  return worker;
}

/** Chrome's tabs.onUpdated for tab `tabId`: its address changed (`change.url`), or it finished loading. */
async function updated(tabId: number, change: { url?: string; status?: string }, tab: { url?: string; incognito?: boolean } = {}) {
  await fakeBrowser.tabs.onUpdated.trigger(tabId, change as never, { id: tabId, url: change.url, incognito: false, ...tab } as never);
  for (let tick = 0; tick < 40; tick += 1) await new Promise((resolve) => setImmediate(resolve));
}

const sent = (worker: TestWorker) => worker.tailorit.requests.filter((request) => `${request.method} ${request.path}` === REPORT)
  .map((request) => JSON.parse(request.body ?? '{}') as Record<string, unknown>);

describe('the automatic job adds (v3.9.1)', () => {
  it("sends a posting TailorIT's patterns name, by its address alone, with the connection's token", async () => {
    const worker = await connected();
    await updated(5, { url: SR, status: 'loading' });
    expect(sent(worker)).toEqual([{ url: SR_ADDRESS }]);
    const request = worker.tailorit.requests.find((each) => each.path === '/api/autofill/jobs/report')!;
    expect(request.headers.authorization).toMatch(/^Bearer tia_/);
    // Its load's end and a reload the same day send nothing more.
    await updated(5, { status: 'complete' }, { url: SR });
    await updated(9, { url: SR });
    expect(sent(worker)).toHaveLength(1);
    // What this browser keeps: a fingerprint and a time, never the address.
    const kept = JSON.stringify(await fakeBrowser.storage.session.get(null)) + JSON.stringify(await fakeBrowser.storage.local.get(null));
    expect(kept).not.toContain('smartrecruiters');
    expect(kept).not.toContain('744000100000001');
    const seen = (await fakeBrowser.storage.session.get(AUTO_ADD_SEEN_KEY))[AUTO_ADD_SEEN_KEY] as Array<{ h: string; at: number }>;
    expect(seen).toHaveLength(1);
    expect(seen[0]!.h).toMatch(/^[0-9a-f]{32}$/);
  });

  it('sends nothing for an address no pattern names, or a company page naming an embedded posting', async () => {
    const worker = await connected();
    for (const url of ['https://www.example.com/news/today', 'https://jobs.smartrecruiters.com/AcmeRobotics1',
      'https://careers.acme-robotics.dev/jobs/robotics-engineer?gh_jid=4012345678', 'chrome://extensions/',
      'http://jobs.smartrecruiters.com/AcmeRobotics1/744000100000001-robotics-engineer']) {
      await updated(5, { url });
    }
    expect(sent(worker)).toEqual([]);
  });

  it('sends nothing from a private window', async () => {
    const worker = await connected();
    await updated(5, { url: SR }, { incognito: true });
    expect(sent(worker)).toEqual([]);
  });

  it('follows a single-page move to another posting, and keeps a Bullhorn portal\'s #/jobs/<id> (its fragment move too)', async () => {
    const worker = await connected();
    await updated(5, { url: 'https://www.northwind-staffing.dev/wp-content/plugins/bullhorn-oscp/#/jobs' });
    expect(sent(worker)).toEqual([]);
    await updated(5, { url: BULLHORN });
    await updated(5, { url: DAYFORCE });
    // Dayforce's page by its address as every request names it (the guest application's first step: adapters'
    // tailoritAddressOf), which TailorIT cleans to the posting.
    expect(sent(worker)).toEqual([{ url: BULLHORN_ADDRESS },
      { url: 'https://jobs.dayforcehcm.com/en-US/acmeinsurance/CANDIDATEPORTAL/jobs/2468/apply/manualApplication?applicationSource=Manual' }]);
  });

  it('sends nothing with the setting off, disconnected, before the disclosure is acknowledged, or without jobs:add', async () => {
    const off = await connected({ before: () => fakeBrowser.storage.local.set({ [AUTO_ADD_KEY]: false }) });
    await updated(5, { url: SR });
    expect(sent(off)).toEqual([]);
    const disconnected = await startTestWorker({ token: null, autoAdd: true });
    await updated(5, { url: SR });
    expect(sent(disconnected)).toEqual([]);
    const older = await connected({ disclosure: DISCLOSURE_VERSION - 1 });
    await updated(5, { url: SR });
    expect(sent(older)).toEqual([]);
    const narrow = await connected({ token: tokenRecord({ scopes: ['profile:read', 'jobs:lookup', 'resumes:read'] }) });
    await updated(5, { url: SR });
    expect(sent(narrow)).toEqual([]);
  });

  it('sends a posting again a day later, and at most AUTO_ADD_LIMIT a minute, the rest once the minute allows', async () => {
    const worker = await connected();
    await updated(5, { url: SR });
    worker.clock.now += AUTO_ADD_SEEN_MS + 1;
    await updated(5, { url: SR });
    expect(sent(worker)).toHaveLength(2);
    const fresh = await connected();
    for (let id = 0; id < AUTO_ADD_LIMIT.count + 2; id += 1) {
      await updated(5, { url: `https://jobs.lever.co/acmerobotics/0b9a5f7e-1c2d-4e3f-8a9b-0c1d2e3f4a${String(id).padStart(2, '0')}` });
    }
    expect(sent(fresh)).toHaveLength(AUTO_ADD_LIMIT.count);
    // The two past the limit waited in memory (nothing stored for them) and go once the minute allows.
    expect(JSON.stringify(await fakeBrowser.storage.session.get(null))).not.toContain('lever');
    fresh.clock.now += AUTO_ADD_LIMIT.windowMs;
    fresh.timers.advance(AUTO_ADD_LIMIT.windowMs);
    await updated(5, { status: 'complete' }, { url: 'https://www.example.com/' });
    expect(sent(fresh)).toHaveLength(AUTO_ADD_LIMIT.count + 2);
  });

  it("stops for the session at an older TailorIT's 404, waits after a 429, and asks again after a failure", async () => {
    const worker = await startTestWorker({ token: tokenRecord(), autoAdd: true });
    // One-off answers go first in the order they were scripted last-first: a 503, then a 202, then the route's default.
    worker.tailorit.reply(REPORT, { status: 202, json: { queued: true } }, { once: true });
    worker.tailorit.reply(REPORT, { status: 503, json: { error: { code: 'internal', message: 'x' } } }, { once: true });
    await updated(5, { url: SR });
    await updated(5, { url: SR });
    expect(sent(worker)).toHaveLength(2);
    // The fake's default for the route: 404 (an older TailorIT has no such route).
    await updated(5, { url: DAYFORCE });
    expect((await fakeBrowser.storage.session.get(AUTO_ADD_OFF_KEY))[AUTO_ADD_OFF_KEY]).toBe(true);
    await updated(5, { url: BULLHORN });
    expect(sent(worker)).toHaveLength(3);

    const limited = await startTestWorker({ token: tokenRecord(), autoAdd: true });
    limited.tailorit.reply(REPORT, { status: 202, json: { queued: true } });
    limited.tailorit.reply(REPORT, { status: 429, json: { error: { code: 'rate_limited', message: 'Wait.', retryAfterSeconds: 30 } } }, { once: true });
    await updated(5, { url: SR });
    await updated(5, { url: DAYFORCE });
    expect(sent(limited)).toHaveLength(1);
    limited.clock.now += 31_000;
    await updated(5, { url: DAYFORCE });
    expect(sent(limited)).toHaveLength(2);
  });

  it('sends nothing for a posting a frame of the tab looked up and TailorIT answered with its job', async () => {
    const worker = await connected();
    const sender = contentSender();
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: true }, sender);
    worker.fakes.frameAnswers = async (message) => {
      const asked = message.message as { type?: string };
      if (asked.type !== 'job/refresh') return { ok: true, data: {} };
      const answer = (await worker.deliver({ v: 1, type: 'job/lookup' }, sender)) as { ok: boolean };
      return answer.ok ? { ok: true, data: {} } : answer;
    };
    await worker.deliver({ v: 1, type: 'panel/job', tabId: 7 }, pageSender());
    await updated(7, { url: LEVER_URL });
    expect(sent(worker)).toEqual([]);
    // Known for the day: another tab's page of the same posting sends nothing either; another posting goes.
    await updated(8, { url: LEVER_URL });
    expect(sent(worker)).toEqual([]);
    await updated(7, { url: SR });
    expect(sent(worker)).toEqual([{ url: SR_ADDRESS }]);
  });

  it("stops at TailorIT's 403 (a connection that may not add jobs) until the token changes", async () => {
    const worker = await startTestWorker({ token: tokenRecord(), autoAdd: true });
    worker.tailorit.reply(REPORT, { status: 202, json: { queued: true } });
    worker.tailorit.reply(REPORT, { status: 403, json: { error: { code: 'forbidden', message: 'No.' } } }, { once: true });
    await updated(5, { url: SR });
    await updated(5, { url: DAYFORCE });
    expect(sent(worker)).toHaveLength(1);
    // A new connection (a code redeemed: a new token): it asks again.
    expect(await worker.deliver({ v: 1, type: 'auth/redeemCode', code: 'K7QM-2XRD-9VHT-PA3C' }, pageSender('options.html')))
      .toMatchObject({ ok: true });
    await updated(5, { url: DAYFORCE });
    expect(sent(worker)).toHaveLength(2);
  });
});

describe('the address sent (reportAddressOf)', () => {
  it("is TailorIT's address of the page while it names the posting, else the pattern's own form", () => {
    expect(reportAddressOf(SR)?.address).toBe(SR_ADDRESS);
    expect(reportAddressOf(BULLHORN)?.address).toBe(BULLHORN_ADDRESS);
    expect(reportAddressOf('https://job-boards.greenhouse.io/embed/job_app?for=acmerobotics&validityToken=Zq81&token=4012345679')?.address)
      .toBe('https://job-boards.greenhouse.io/acmerobotics/jobs/4012345679');
    expect(reportAddressOf('https://www.example.com/jobs/1')).toBeNull();
  });
});

describe('Add new jobs I open to TailorIT automatically (auto-add-setting.ts)', () => {
  it('reads as on when absent or unreadable, and keeps the choice', async () => {
    const storage = new Map<string, unknown>();
    const area = {
      get: async (key: string) => storage.get(key),
      getMany: async () => ({}),
      set: async (entries: Record<string, unknown>) => {
        for (const [key, value] of Object.entries(entries)) storage.set(key, value);
      },
      remove: async () => undefined,
      restrictToTrustedContexts: async () => undefined,
    };
    expect(await addNewJobsAutomatically(area)).toBe(true);
    expect(await setAddNewJobsAutomatically(area, false)).toBe(false);
    expect(storage.get(AUTO_ADD_KEY)).toBe(false);
    expect(await setAddNewJobsAutomatically(area, true)).toBe(true);
    expect(await addNewJobsAutomatically({ ...area, get: async () => {
      throw new Error('unreadable');
    } })).toBe(true);
  });

  it('is the options page\'s reports/newAuto, read and set, never the sidebar\'s', async () => {
    const worker = await startTestWorker({ token: tokenRecord() });
    expect(await worker.deliver({ v: 1, type: 'reports/newAuto' }, pageSender('options.html'))).toEqual({ ok: true, data: { on: true } });
    expect(await worker.deliver({ v: 1, type: 'reports/newAuto', on: false }, pageSender('options.html'))).toEqual({ ok: true, data: { on: false } });
    expect((await fakeBrowser.storage.local.get(AUTO_ADD_KEY))[AUTO_ADD_KEY]).toBe(false);
    expect(await worker.deliver({ v: 1, type: 'reports/newAuto' }, pageSender('options.html'))).toEqual({ ok: true, data: { on: false } });
  });
});
