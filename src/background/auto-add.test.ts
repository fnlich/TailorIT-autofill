/*
 * v3.9.1 (TailorIT's v391 AUTO; its SP PLAN X-a, X-e): the automatic job adds through the real worker (auto-add.ts,
 * auto-add-setting.ts, server-client.ts jobReport, job-cards.ts knownPosting) with a fake tabs.onUpdated: what is sent
 * (a posting TailorIT's patterns name: its address alone, Bullhorn's #/jobs/<id> kept), what never is (no match, a
 * private window, the setting off, no connection, the disclosure not acknowledged, no jobs:add), once a day per posting,
 * a single-page move, a posting a frame looked up already, an older TailorIT's 404 and a 429, and what the browser keeps.
 * Undo proofs: drop index.ts's onAddress listener and the first test fails; read the setting as off when absent and it
 * fails too; let a private tab through and the private test fails; send tailoritAddressOf's address for Bullhorn and the
 * fragment test fails.
 * v3.9.1 FIX-EXT (TailorIT's SP v391 FIXES D1, D7; the review's ext-H1 (a), M1, M2, L3): the address sent is the
 * pattern's (every posting-links.json example's `address`, with made-up extra parameters and a fragment dropped; a
 * SmartRecruiters uuid whose first group is all digits kept; Dayforce's locale kept), for the report and the card's Add;
 * a fingerprint is kept for a posting sent only, one a day old leaves storage.session at the next read or write, or at
 * the alarm, and a posting's page and its application's page are one posting. Undo proofs: send tailoritAddressOf's
 * address again and "the address sent" fails on the sapsf, Taleo Business Edition, SmartRecruiters and Dayforce
 * examples; mark a posting a frame looked up and "keeps no fingerprint" fails; filter on read without writing back and
 * "prunes on read" fails; drop the alarm and "drops a day-old fingerprint at the alarm" fails; hash the address sent
 * instead of its posting key and "one posting" fails.
 * v3.9.2 (TailorIT's plan E5-d X-add): a company page's top frame naming the posting of the Greenhouse or Ashby board it
 * embeds has that posting sent by the board's own address, never the company page's, under every rule above. Undo
 * proof: drop index.ts's frame/hello call to autoAdd.tabAddress and "sends the board's posting" fails.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { tailoritAddressOf } from '../adapters/tailorit-address';
import { postingPatternOf } from '../contract/tailorit-extension';
import postingLinks from '../contract/tailorit-extension/v1/fixtures/posting-links.json';
import { SITES_MATCH } from '../shared/hosts'; // v3.9.2
import { DISCLOSURE_FEATURES } from '../shared/stored';
import { AUTO_ADD_ALARM, AUTO_ADD_LIMIT, AUTO_ADD_OFF_KEY, AUTO_ADD_SEEN_KEY, AUTO_ADD_SEEN_MS, postingKeyOf, reportAddressOf }
  from './auto-add';
import { AUTO_ADD_KEY, addNewJobsAutomatically, setAddNewJobsAutomatically } from './auto-add-setting';
import { addAddressOf } from './posting-address';
import { SITES_KEY } from './sites'; // v3.9.2
import { contentSender, LEVER_URL, pageSender, startTestWorker, tokenRecord, type TestWorker, type TestWorkerOptions } from './worker.testkit';

const REPORT = 'POST /api/autofill/jobs/report';
const SR = 'https://jobs.smartrecruiters.com/AcmeRobotics1/744000100000001-robotics-engineer?trid=0a1b2c3d';
// FIX-EXT D1: the posting as its link writes it (the title's words in the path kept), its query dropped.
const SR_ADDRESS = 'https://jobs.smartrecruiters.com/AcmeRobotics1/744000100000001-robotics-engineer';
const DAYFORCE = 'https://jobs.dayforcehcm.com/en-US/acmeinsurance/CANDIDATEPORTAL/jobs/2468?jr_id=6b04';
const DAYFORCE_ADDRESS = 'https://jobs.dayforcehcm.com/en-US/acmeinsurance/CANDIDATEPORTAL/jobs/2468';
const BULLHORN = 'https://www.northwind-staffing.dev/wp-content/plugins/bullhorn-oscp/?jr_id=6af7a6088242286400647607#/jobs/188';
const BULLHORN_ADDRESS = 'https://www.northwind-staffing.dev/wp-content/plugins/bullhorn-oscp/#/jobs/188';

afterEach(() => {
  fakeBrowser.reset();
  vi.restoreAllMocks();
});

/**
 * v3.9.1 FIX-EXT: the work of the latest worker started here that the event loop's turns do not wait for: its SHA-256s
 * (the thread pool) and its requests to TailorIT, counted by wrapping its platform's own (the worker reads both at
 * each call). `started` counts every one begun. The browser fake holds one worker's listeners at a time (each start
 * resets it), so the latest is the one events reach.
 */
let work = { pending: 0, started: 0 };

/** startTestWorker, its hashes and requests counted (`work`). */
async function start(options: TestWorkerOptions): Promise<TestWorker> {
  const worker = await startTestWorker(options);
  const counted = { pending: 0, started: 0 };
  const count = <A extends unknown[], R>(call: (...args: A) => Promise<R>) => (...args: A): Promise<R> => {
    counted.pending += 1;
    counted.started += 1;
    return call(...args).finally(() => {
      counted.pending -= 1;
    });
  };
  const { sha256, fetch } = worker.platform;
  worker.platform.sha256 = count((bytes: Uint8Array) => sha256.call(worker.platform, bytes));
  worker.platform.fetch = count((url: string, init: RequestInit) => fetch(url, init));
  work = counted;
  return worker;
}

/** The event loop's turns that run every other step of a report (the browser fake's storage and alarms, the answer's
 *  reading): promises alone. */
async function turns(): Promise<void> {
  for (let turn = 0; turn < 40; turn += 1) await new Promise((resolve) => setImmediate(resolve));
}

/**
 * Waits until the worker settled: no hash or request in flight, and none begun over a whole run of turns after the
 * last one ended, so whatever an event set off (a report sent, or let go, and its fingerprint kept) has happened.
 * A condition, not a count of turns: under load a hash can outlast any fixed number of them.
 */
async function settled(): Promise<void> {
  for (let round = 0; round < 100; round += 1) {
    await vi.waitFor(() => {
      if (work.pending > 0) throw new Error('the worker is still hashing or asking TailorIT');
    }, { timeout: 10_000, interval: 2 });
    const before = work.started;
    await turns();
    if (work.pending === 0 && work.started === before) return;
  }
  throw new Error('the worker never settled');
}

/** A connected worker with the automatic adds on, TailorIT answering each report 202 queued. */
async function connected(options: TestWorkerOptions = {}): Promise<TestWorker> {
  const worker = await start({ token: tokenRecord(), autoAdd: true, ...options });
  worker.tailorit.reply(REPORT, { status: 202, json: { queued: true } });
  return worker;
}

/** Chrome's tabs.onUpdated for tab `tabId`: its address changed (`change.url`), or it finished loading; then the worker
 *  settles (`settled`). */
async function updated(tabId: number, change: { url?: string; status?: string }, tab: { url?: string; incognito?: boolean } = {}) {
  await fakeBrowser.tabs.onUpdated.trigger(tabId, change as never, { id: tabId, url: change.url, incognito: false, ...tab } as never);
  await settled();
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
    // FIX-EXT D1 (the review's M2): Dayforce's posting as its link writes it (its locale, no guest application step).
    expect(sent(worker)).toEqual([{ url: BULLHORN_ADDRESS }, { url: DAYFORCE_ADDRESS }]);
  });

  it('sends nothing with the setting off, disconnected, before the disclosure is acknowledged, or without jobs:add', async () => {
    const off = await connected({ before: () => fakeBrowser.storage.local.set({ [AUTO_ADD_KEY]: false }) });
    await updated(5, { url: SR });
    expect(sent(off)).toEqual([]);
    const disconnected = await start({ token: null, autoAdd: true });
    await updated(5, { url: SR });
    expect(sent(disconnected)).toEqual([]);
    // 2026-12-09 (D1b): the version every feature but pay to the AI reads (DISCLOSURE_FEATURES.base), unacknowledged.
    const older = await connected({ disclosure: DISCLOSURE_FEATURES.base - 1 });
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
    const worker = await start({ token: tokenRecord(), autoAdd: true });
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

    const limited = await start({ token: tokenRecord(), autoAdd: true });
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
    await updated(7, { status: 'complete' }, { url: LEVER_URL });
    expect(sent(worker)).toEqual([]);
    // FIX-EXT D7 (the review's L3): no fingerprint for a posting not sent. Another tab, whose frames looked nothing up,
    // sends it (TailorIT answers that it has the job: `queued: false`), and that one is kept for the day.
    expect((await fakeBrowser.storage.session.get(AUTO_ADD_SEEN_KEY))[AUTO_ADD_SEEN_KEY]).toBeUndefined();
    worker.tailorit.reply(REPORT, { status: 200, json: { queued: false } });
    await updated(8, { url: LEVER_URL });
    await updated(9, { url: LEVER_URL });
    expect(sent(worker)).toEqual([{ url: LEVER_URL }]);
    await updated(7, { url: SR });
    expect(sent(worker)).toEqual([{ url: LEVER_URL }, { url: SR_ADDRESS }]);
  });

  it("stops at TailorIT's 403 (a connection that may not add jobs) until the token changes", async () => {
    const worker = await start({ token: tokenRecord(), autoAdd: true });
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

// ── v3.9.1 FIX-EXT (D1; the review's ext-H1 (a), M1, M2; its probes 1-3) ──
type PostingLink = { url: string; kind: string | null; address: string | null };
const LINKS = (postingLinks as { cases: PostingLink[] }).cases;
const POSITIVE = LINKS.filter((link): link is PostingLink & { kind: string; address: string } => link.kind !== null);

/** `url` with made-up parameters a posting's address never carries (an email, SuccessFactors' session crumb, a tracking
 *  id), and a fragment (after the posting's own fragment route, where it has one). */
function withExtras(url: string): string {
  const parsed = new URL(url);
  parsed.searchParams.append('email', 'ada.lovelace@example.com');
  parsed.searchParams.append('_s.crb', 'MADEUPCRUMB');
  parsed.searchParams.append('utm_source', 'MADEUPSOURCE');
  parsed.hash = parsed.hash === '' ? '#MADEUPFRAG' : `${parsed.hash}?x=MADEUPFRAG`;
  return parsed.href;
}
const EXTRAS = ['ada.lovelace', 'MADEUPCRUMB', 'MADEUPSOURCE', 'MADEUPFRAG'];

describe('the address sent, by the report and by the card\'s Add (FIX-EXT D1)', () => {
  it("is each posting-links.json example's address, for the report and for Add, extra parameters and fragments dropped", () => {
    expect(POSITIVE.length).toBeGreaterThan(100);
    for (const { url, kind, address } of POSITIVE) {
      for (const page of [url, withExtras(url)]) {
        const report = reportAddressOf(page);
        expect(report?.pattern.kind ?? null, page).toBe(kind);
        expect(report?.address, page).toBe(address);
        expect(addAddressOf(page), page).toBe(address);
        for (const extra of EXTRAS) expect(report?.address, page).not.toContain(extra);
      }
    }
    // A link TailorIT's patterns do not name is never reported.
    for (const { url } of LINKS.filter((link) => link.kind === null)) expect(reportAddressOf(url), url).toBeNull();
  });

  // (SuccessFactors on sapsf.com was one; TailorIT's SP v391 FIXES D2 takes it out of the patterns: the no-leak test below
  // holds either way.)
  it('keeps the parts that name the posting on the hosts tailoritAddressOf has no parser for (the review\'s probe 3)', () => {
    const extras = '&_s.crb=SECRETCRUMB&email=LEAKMAIL#LEAKFRAG';
    for (const [page, address] of [
      ['https://chp.tbe.taleo.net/chp02/ats/careers/v2/viewRequisition?org=ACME&cws=3&rid=2741&utm_source=LinkedIn' + extras,
        'https://chp.tbe.taleo.net/chp02/ats/careers/v2/viewRequisition?org=ACME&cws=3&rid=2741'],
      ['https://secure7.saashr.com/ta/AcmeCo21.careers?ShowJob=987654321' + extras,
        'https://secure7.saashr.com/ta/AcmeCo21.careers?ShowJob=987654321'],
    ] as const) {
      // What the extension names other requests by: since the review of 2026-12-11 (A-3) no longer the whole address
      // (Taleo Business Edition's by its pattern's address, UKG Ready's by its parser's), so none of it leaks there.
      for (const leak of ['SECRETCRUMB', 'LEAKMAIL', 'LEAKFRAG', 'utm_source']) {
        expect(tailoritAddressOf(page), page).not.toContain(leak);
      }
      expect(reportAddressOf(page)?.address, page).toBe(address);
      expect(addAddressOf(page), page).toBe(address);
    }
  });

  it("keeps a SmartRecruiters uuid whose first group is all digits, and Dayforce's locale", () => {
    for (const [page, address] of [
      ['https://jobs.smartrecruiters.com/AcmeRobotics1/11111111-2222-4333-8444-555555555555?jr_id=6a5961a3',
        'https://jobs.smartrecruiters.com/AcmeRobotics1/11111111-2222-4333-8444-555555555555'],
      ['https://jobs.smartrecruiters.com/Versant3/12345678-07d9-4784-b561-607e8a5ab80e#x',
        'https://jobs.smartrecruiters.com/Versant3/12345678-07d9-4784-b561-607e8a5ab80e'],
      ['https://jobs.dayforcehcm.com/en-GB/acmeinsurance/candidateportal/jobs/2468?jr_id=6b04',
        'https://jobs.dayforcehcm.com/en-GB/acmeinsurance/candidateportal/jobs/2468'],
      ['https://jobs.dayforcehcm.com/fr-CA/acmeinsurance/candidateportal/jobs/2468?source=LinkedIn',
        'https://jobs.dayforcehcm.com/fr-CA/acmeinsurance/candidateportal/jobs/2468'],
    ] as const) {
      expect(reportAddressOf(page)?.address, page).toBe(address);
      expect(addAddressOf(page), page).toBe(address);
    }
  });

  it('names a page no pattern names for Add as before v3.9.1 (tailoritAddressOf), and reports none', () => {
    for (const page of ['https://jobs.lever.co/tailorit-fixture/job-card-elsewhere/apply?lever-source=x',
      'https://careers.acme-robotics.dev/jobs/robotics-engineer?gh_jid=4012345678&utm_source=x',
      'https://www.dice.com/job-applications/3a06d5dd-fb34-4b05-b96c-47bf093651e0/wizard']) {
      expect(reportAddressOf(page), page).toBeNull();
      expect(addAddressOf(page), page).toBe(tailoritAddressOf(page));
    }
  });

  // The review's probes 2 and 3 (made-up companies): link forms and host variants the patterns take, each with a
  // made-up secret parameter and fragment. Whatever a pattern names (or, once TailorIT narrows a host, no longer
  // names), nothing of those reaches the address sent or Add's.
  it('sends none of a made-up secret parameter or fragment on any link form or host variant (the review\'s probes 2, 3)', () => {
    const secrets = '_s.crb=SECRETCRUMB&email=LEAKMAIL#LEAKFRAG';
    const forms = [
      'https://jobs.smartrecruiters.com/AcmeRobotics1/74b92769-07d9-4784-b561-607e8a5ab80e',
      'https://jobs.smartrecruiters.com/oneclick-ui/company/AcmeRobotics1/publication/74b92769-07d9-4784-b561-607e8a5ab80e?dcr_ci=AcmeRobotics1&jr_id=6a5961a3686b4755d1e104e2',
      'https://jobs.smartrecruiters.com/oneclick-ui/company/AcmeRobotics1/publication/12345678-07d9-4784-b561-607e8a5ab80e?dcr_ci=AcmeRobotics1',
      'https://jobs.smartrecruiters.com/external-referrals/company/AcmeRobotics1/publication/74b92769-07d9-4784-b561-607e8a5ab80e?trid=abc',
      'https://jobs.smartrecruiters.com/AcmeRobotics1/744000012345678-some-title?trid=abc',
      'https://jobs.dayforcehcm.com/fr-CA/northwindtraders/NWTCorporateCareers/jobs/10501?source=LinkedIn',
      'https://jobs.dover.com/acme-robotics/bcfaf4f9-199a-47f5-9c02-023c1127efd6?src=abc',
      'https://app.dover.com/apply/acme-robotics/bcfaf4f9-199a-47f5-9c02-023c1127efd6',
      'https://acme-robotics.dover.com/acme-robotics/bcfaf4f9-199a-47f5-9c02-023c1127efd6',
      'https://performancemanager4.successfactors.com/career?career_ns=job_listing&company=AcmeCo&career_job_req_id=4821',
      'https://career5.successfactors.eu/career?career_ns=job_listing&company=AcmeCo&career_job_req_id=4821',
      'https://hcm22.sapsf.com/career?career_ns=job_listing&company=AcmeCo&career_job_req_id=4821',
      'https://career4.successfactors.com/career?career_ns=job_listing&company=AcmeCo&career_job_req_id=4821',
      'https://secure7.saashr.com/ta/AcmeCo21.careers?ShowJob=987654321',
      'https://secure7.saashr.com/ta/7300001.careers?ShowJob=987654321',
      'https://secure5.entertimeonline.com/ta/AcmeCo21401.careers?ShowJob=512345678&lang=en-US',
      'https://chp.tbe.taleo.net/chp02/ats/careers/v2/viewRequisition?org=ACME&cws=3&rid=2741',
      'https://acme.taleo.net/careersection/ext/jobdetail.ftl?job=2600417X&lang=en',
      'https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?cid=abc&jobId=123',
      'https://acmerobotics.rec.pro.ukg.net/ACM1001ACME/JobBoard/0f6c1a2b-3d4e-4f50-8a61-7b8c9d0e1f23/OpportunityDetail?opportunityId=5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d',
      'https://acme-robotics.eightfold.ai/careers?pid=1000000000001',
      'https://acme.careers.hibob.com/jobs/0b9a5f7e-1c2d-4e3f-8a9b-0c1d2e3f4a5b',
      'https://acme.jibeapply.com/jobs/123',
      'https://acme.isolvedhire.com/jobs/123',
      'https://acme.applicantpro.com/jobs/123.html',
      'https://careers.hireology.com/acme/123/description',
      'https://acme.careerplug.com/jobs/123',
      'https://acme.bamboohr.com/careers/12',
      'https://acme.zohorecruit.eu/jobs/Careers/123456789',
      'https://www.join.com/companies/acme/123',
      'https://acme.avature.net/careers/JobDetail/123',
      'https://jobs.gem.com/acme/abcdef12',
      'https://acme.recruitee.com/o/engineer',
      'https://acme.teamtailor.com/jobs/123-eng',
      'https://www.recruiterflow.com/acme/jobs/12',
      'https://acme.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/job/77',
      'https://www.northwind-staffing.dev/wp-content/plugins/bullhorn-oscp/#/jobs/188',
    ];
    let named = 0;
    for (const form of forms) {
      const [base, fragment = ''] = form.split('#');
      const page = `${base}${base!.includes('?') ? '&' : '?'}${secrets.replace('#LEAKFRAG', '')}#${fragment === '' ? 'LEAKFRAG' : `${fragment}?x=LEAKFRAG`}`;
      const report = reportAddressOf(page);
      // A page no pattern names is never reported (nor offered Add on these platforms).
      if (report === null) continue;
      named += 1;
      for (const address of [report.address, addAddressOf(page)]) {
        for (const secret of ['SECRETCRUMB', 'LEAKMAIL', 'LEAKFRAG']) expect(address, page).not.toContain(secret);
      }
    }
    expect(named).toBeGreaterThan(25);
  });
});

// ── v3.9.1 FIX-EXT (D7; the review's ext-L2, L3) ──
describe('the fingerprints this browser keeps (FIX-EXT D7)', () => {
  const seenOf = async () => (await fakeBrowser.storage.session.get(AUTO_ADD_SEEN_KEY))[AUTO_ADD_SEEN_KEY] as
    Array<{ h: string; at: number }> | undefined;
  const alarmOf = () => fakeBrowser.alarms.get(AUTO_ADD_ALARM);
  /** Chrome fires AUTO_ADD_ALARM at `now`, and the worker's handling settles. */
  const fire = async (now: number) => {
    await fakeBrowser.alarms.onAlarm.trigger({ name: AUTO_ADD_ALARM, scheduledTime: now, persistAcrossSessions: false });
    await settled();
  };

  it('keeps one only for a posting sent: none after a failure, an older TailorIT or a refusal', async () => {
    const worker = await start({ token: tokenRecord(), autoAdd: true });
    worker.tailorit.reply(REPORT, { status: 503, json: { error: { code: 'internal', message: 'x' } } }, { once: true });
    await updated(5, { url: SR });
    expect(sent(worker)).toHaveLength(1);
    expect(await seenOf()).toBeUndefined();
    expect(await alarmOf()).toBeUndefined();
    await updated(5, { url: DAYFORCE });
    expect(sent(worker)).toHaveLength(2);
    expect(await seenOf()).toBeUndefined();
    const refused = await start({ token: tokenRecord(), autoAdd: true });
    refused.tailorit.reply(REPORT, { status: 403, json: { error: { code: 'forbidden', message: 'No.' } } }, { once: true });
    await updated(5, { url: SR });
    expect(sent(refused)).toHaveLength(1);
    expect(await seenOf()).toBeUndefined();
  });

  it('prunes a day-old one at the next read, and at the next write', async () => {
    const worker = await connected();
    const old = { h: 'a'.repeat(32), at: worker.clock.now - AUTO_ADD_SEEN_MS - 1 };
    const fresh = { h: 'b'.repeat(32), at: worker.clock.now - 1000 };
    await fakeBrowser.storage.session.set({ [AUTO_ADD_SEEN_KEY]: [old, fresh] });
    // A write: a posting sent; the day-old one goes with it.
    await updated(5, { url: SR });
    expect(sent(worker)).toHaveLength(1);
    const written = (await seenOf())!;
    expect(written).toHaveLength(2);
    expect(written[0]).toEqual(fresh);
    const mine = written[1]!;
    expect(mine.at).toBe(worker.clock.now);
    // A read alone: the same posting again (sent today, so nothing is written for it); a day-old one goes all the same.
    await fakeBrowser.storage.session.set({ [AUTO_ADD_SEEN_KEY]: [old, fresh, mine] });
    await updated(6, { url: SR });
    expect(sent(worker)).toHaveLength(1);
    expect(await seenOf()).toEqual([fresh, mine]);
    // A list that does not read leaves too.
    await fakeBrowser.storage.session.set({ [AUTO_ADD_SEEN_KEY]: 'not a list' });
    await updated(6, { url: DAYFORCE });
    expect(sent(worker)).toHaveLength(2);
    expect((await seenOf())!).toHaveLength(1);
  });

  it('drops a day-old one at the alarm, when no posting is opened, and clears the alarm with the last', async () => {
    const worker = await connected();
    await updated(5, { url: SR });
    expect(await seenOf()).toHaveLength(1);
    // The alarm is set for when the oldest turns a day old.
    expect((await alarmOf())?.periodInMinutes).toBe(AUTO_ADD_SEEN_MS / 60_000);
    worker.clock.now += 6 * 60 * 60_000;
    await updated(5, { url: DAYFORCE });
    expect(sent(worker)).toHaveLength(2);
    // Still set for the first one's day: eighteen hours on now.
    expect((await alarmOf())?.periodInMinutes).toBe(18 * 60);
    worker.clock.now += AUTO_ADD_SEEN_MS - 6 * 60 * 60_000 + 1;
    await fire(worker.clock.now);
    expect(await seenOf()).toHaveLength(1);
    // The next alarm: when the second turns a day old (six hours on).
    expect((await alarmOf())?.periodInMinutes).toBeCloseTo(6 * 60, 3);
    worker.clock.now += 6 * 60 * 60_000;
    await fire(worker.clock.now);
    expect(await seenOf()).toBeUndefined();
    expect(await alarmOf()).toBeUndefined();
    // An alarm with nothing kept does nothing.
    await fire(worker.clock.now);
    expect(await seenOf()).toBeUndefined();
  });

  it("sends a posting once a day whichever of its pages the person opens (its application's, another locale)", async () => {
    const worker = await connected();
    for (const page of ['https://jobs.lever.co/acmerobotics/0b9a5f7e-1c2d-4e3f-8a9b-0c1d2e3f4a5b?lever-source=x',
      'https://jobs.lever.co/acmerobotics/0b9a5f7e-1c2d-4e3f-8a9b-0c1d2e3f4a5b/apply',
      'https://jobs.dayforcehcm.com/en-GB/acmeinsurance/candidateportal/jobs/2468',
      'https://jobs.dayforcehcm.com/fr-CA/acmeinsurance/candidateportal/jobs/2468/apply/manualApplication',
      'https://acmehealth.taleo.net/careersection/acme_external/jobdetail.ftl?job=2600417X',
      'https://acmehealth.taleo.net/careersection/acme_external/jobapply.ftl?job=2600417X&lang=en']) {
      await updated(5, { url: page });
    }
    expect(sent(worker).map((body) => body.url)).toEqual([
      'https://jobs.lever.co/acmerobotics/0b9a5f7e-1c2d-4e3f-8a9b-0c1d2e3f4a5b',
      'https://jobs.dayforcehcm.com/en-GB/acmeinsurance/candidateportal/jobs/2468',
      'https://acmehealth.taleo.net/careersection/acme_external/jobdetail.ftl?job=2600417X']);
    // Two postings of one Bullhorn portal are two (its #/jobs/<id> names the posting).
    const portal = await connected();
    await updated(5, { url: BULLHORN });
    await updated(5, { url: BULLHORN.replace('#/jobs/188', '#/jobs/190') });
    expect(sent(portal)).toHaveLength(2);
  });

  it('keys a posting by its address as tailoritAddressOf names it while that names the same kind, else the address sent', () => {
    const lever = reportAddressOf('https://jobs.lever.co/acmerobotics/0b9a5f7e-1c2d-4e3f-8a9b-0c1d2e3f4a5b/apply')!;
    expect(postingKeyOf(lever)).toBe('https://jobs.lever.co/acmerobotics/0b9a5f7e-1c2d-4e3f-8a9b-0c1d2e3f4a5b');
    const bullhorn = reportAddressOf(BULLHORN)!;
    expect(postingKeyOf(bullhorn)).toBe(BULLHORN_ADDRESS);
    for (const { url, kind } of POSITIVE) {
      const posting = reportAddressOf(url)!;
      expect(postingPatternOf(postingKeyOf(posting))?.kind, url).toBe(kind);
    }
  });
});
// ── end v3.9.1 FIX-EXT ──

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

// ── v3.9.2 (TailorIT's plan E5-d X-add; the owner: "greenhouse, or ashby embedded job should be applied by auto-fill
// extension as well. but server will recognize this job real embedded greenhouse or embedded ashby link (not career page
// link)") ──
describe('v3.9.2: the posting a company page embeds, sent by the board’s own address', () => {
  const COMPANY = 'https://www.brindlewood-labs.example/job/4100000001/?gh_jid=4100000001&utm_source=mail';
  const BOARD = 'https://job-boards.greenhouse.io/brindlewood/jobs/4100000001';
  const ASHBY = 'https://jobs.ashbyhq.com/orchardvale/3f2a9c10-5b7d-4e21-9a08-6c4d2e1f7b35';

  /** A connected worker (automatic adds on unless `options` says) whose tab 7 shows a company page the sentinel
   *  recognised; its top frame says hello naming `named` (the board's posting, as the site adapter reads it). */
  async function companyPage(named: string | undefined, options: TestWorkerOptions & { incognito?: boolean } = {}) {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const { incognito, ...rest } = options;
    const worker = await connected({ ...rest, before: async (fakes) => {
      fakes.granted.add(SITES_MATCH);
      await fakeBrowser.storage.local.set({ [SITES_KEY]: { sites: true } });
      await rest.before?.(fakes);
    } });
    const page = contentSender({ url: COMPANY, tab: { id: 7, url: COMPANY, ...(incognito === true ? { incognito: true } : {}) },
      frameId: 0, documentId: 'doc-co' });
    await worker.deliver({ v: 1, type: 'page/recognised', reason: 'job-posting' }, page);
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false,
      ...(named === undefined ? {} : { tailoritAddress: named }) }, page);
    await settled();
    return { worker, page };
  }
  const everything = (worker: TestWorker) => JSON.stringify(worker.tailorit.requests.map((each) => [each.url, each.body]));

  it("sends the board's posting, never the company page's address, once for the document", async () => {
    const { worker, page } = await companyPage(BOARD);
    expect(sent(worker)).toEqual([{ url: BOARD }]);
    expect(everything(worker)).not.toContain('brindlewood-labs');
    // The same document's hello again (a single-page move naming the same posting) sends nothing more.
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false, tailoritAddress: BOARD, nav: 1 }, page);
    await settled();
    expect(sent(worker)).toHaveLength(1);
  });

  it('sends an Ashby board\'s posting the same way', async () => {
    const { worker } = await companyPage(ASHBY);
    expect(sent(worker)).toEqual([{ url: ASHBY }]);
  });

  it('sends nothing with the setting off, or for a page naming no posting', async () => {
    expect(sent((await companyPage(BOARD, { before: async () => {
      await fakeBrowser.storage.local.set({ [AUTO_ADD_KEY]: false });
    } })).worker)).toEqual([]);
    fakeBrowser.reset();
    expect(sent((await companyPage(undefined)).worker)).toEqual([]);
  });

  // v392 FIX-EXT2 (TailorIT's SP v392 FIXES DX3; the ext review's LOW-4): a private window's company page is never
  // recognised (sites.ts), so its hello is refused before X-add; and X-add's own gate (index.ts frame/hello passes the
  // sender's incognito to autoAdd.tabAddress) holds for a private sender of a document the worker did accept. Undo
  // proof: pass false there instead of from.incognito === true and the second half fails.
  it('sends nothing from a private window: its page is never recognised, and X-add checks the sender itself', async () => {
    const outer = await companyPage(BOARD, { incognito: true });
    expect(sent(outer.worker)).toEqual([]);
    expect(await outer.worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false, tailoritAddress: BOARD,
      nav: 1 }, outer.page)).toMatchObject({ ok: false, error: 'bad_sender' });
    fakeBrowser.reset();
    const { worker, page } = await companyPage(undefined);
    const accepted = await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false, tailoritAddress: BOARD,
      nav: 1 }, { ...page, tab: { ...page.tab, incognito: true } } as typeof page);
    await settled();
    // The worker took the private sender's hello (the document is one it injected), and X-add sent nothing for it.
    expect(accepted).toMatchObject({ ok: true });
    expect(sent(worker)).toEqual([]);
    // The normal window's sender naming the board's next posting has it sent: the path itself is open.
    const next = 'https://job-boards.greenhouse.io/brindlewood/jobs/4100000002';
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false, tailoritAddress: next, nav: 2 }, page);
    await settled();
    expect(sent(worker)).toEqual([{ url: next }]);
  });

  // v392 FIX-EXT2 (TailorIT's SP v392 FIXES DX2; the ext review's MEDIUM-1): disclosure 19 adds the clause that names
  // the posting a careers page shows from its board; a browser that acknowledged 18 alone sends none until it presses
  // I understand. Undo proof: leave DISCLOSURE_VERSION at 18 and the first half fails.
  it('sends the embedded posting only once disclosure 19 is acknowledged, never on 18 alone', async () => {
    expect(sent((await companyPage(BOARD, { disclosure: 18 })).worker)).toEqual([]);
    fakeBrowser.reset();
    expect(sent((await companyPage(BOARD, { disclosure: 19 })).worker)).toEqual([{ url: BOARD }]);
  });
});
// ── end v3.9.2 ──
