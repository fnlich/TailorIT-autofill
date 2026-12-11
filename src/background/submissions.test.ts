/*
 * Recording "applied" (submissions.ts) across a stopped worker and a token change, through the real worker against
 * the fake TailorIT (the audit of 2026-11-06): the run's job and resume named after Chrome stopped the idle worker
 * (M6), Try again after it (m4), the side panel told where recording stands, and a token change that drops the arms
 * and the page states together (m4).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { applicationOf } from '../adapters';
import type { StorageArea } from '../platform/types';
import { createEngineConfirm, type ConfirmFrame } from './engine-confirm';
import { createRateLimit } from './locks';
import type { ContentChannel } from './router';
import { CONFIRMATION_PAGE_MS, createSubmissions, type SubmissionsDeps } from './submissions';
import {
  beginRun, contentSender, fieldSpec, goldens, LEVER_URL, pageSender, restartTestWorker, startTestWorker, tokenRecord,
  type TestWorker,
} from './worker.testkit';

const KEY = applicationOf(new URL(LEVER_URL))!.applicationKey;
const page = (worker: TestWorker, message: Record<string, unknown>) => worker.deliver({ v: 1, ...message }, pageSender());
const bodyOf = (worker: TestWorker, route: string) =>
  worker.tailorit.requests.filter((request) => `${request.method} ${request.path}` === route)
    .map((request) => JSON.parse(request.body ?? '{}') as Record<string, unknown>);

/** A connected worker whose tab 7 shows a Lever form in frame 0. */
async function withForm(): Promise<TestWorker> {
  const worker = await startTestWorker({ token: tokenRecord() });
  await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: true }, contentSender());
  worker.fakes.frameAnswers = async (sent) => {
    const message = sent.message as { type?: string };
    if (message.type === 'frame/ping') return { ok: true, data: { pong: true } };
    return { ok: true, data: {} };
  };
  return worker;
}

afterEach(() => vi.restoreAllMocks());

describe('a Submit after the worker was stopped, and a token change (the audit of 2026-11-06)', () => {
  const detected = (worker: TestWorker) => worker.deliver({ v: 1, type: 'submit/detected', applicationKey: KEY,
    evidence: 'success-message' }, contentSender());
  const reportsOf = async (worker: TestWorker) =>
    ((await page(worker, { type: 'panel/reports', tabId: 7 })) as { data: { page: Record<string, unknown> } }).data.page;

  it('names the run’s job and the resume it attached when the worker was stopped before the Submit (M6)', async () => {
    const worker = await withForm();
    const runId = await beginRun(worker, { applicationKey: KEY });
    const upload = fieldSpec(1, { kind: 'file' });
    await worker.deliver({ v: 1, type: 'plan/request', runId, pass: 0, specs: [upload], planKeys: [upload.key],
      canaries: [], notices: [] }, contentSender());
    // The person reviews for a while: Chrome stops the idle worker, and its memory goes.
    const restarted = await restartTestWorker(worker, { token: tokenRecord() });
    restarted.tailorit.reply('POST /api/autofill/applied', { json: goldens.lookup });
    expect(await restarted.deliver({ v: 1, type: 'submit/armed', applicationKey: KEY, by: 'panel', runId, resume: true },
      contentSender())).toEqual({ ok: true, data: {} });
    expect(await detected(restarted)).toEqual({ ok: true, data: {} });
    expect(bodyOf(restarted, 'POST /api/autofill/applied')).toEqual([{ jobId: goldens.lookup.job.id,
      resumeId: goldens.lookup.suggestedResume.id }]);
    // The record holds ids, never an address or a name.
    const runs = JSON.stringify(Object.entries(await fakeBrowser.storage.session.get(null))
      .filter(([key]) => key.startsWith('runs:')));
    expect(runs).not.toContain('lever.co');
    expect(runs).not.toContain(goldens.lookup.suggestedResume.fileName);
  });

  it('Try again after the worker was stopped still records, by the posting’s address (m4)', async () => {
    const worker = await withForm();
    worker.tailorit.reply('POST /api/autofill/applied', { status: 503, json: { error: { code: 'unavailable',
      message: 'x' } } }, { once: true });
    await worker.deliver({ v: 1, type: 'submit/armed', applicationKey: KEY, by: 'page' }, contentSender());
    await detected(worker);
    expect(await reportsOf(worker)).toMatchObject({ submitted: 'not-recorded' });
    const restarted = await restartTestWorker(worker, { token: tokenRecord() });
    restarted.tailorit.reply('POST /api/autofill/applied', { json: goldens.lookup });
    expect(await page(restarted, { type: 'panel/retryApplied', tabId: 7 })).toEqual({ ok: true, data: {} });
    // The first ask (503), then Try again's, with the posting's canonical address the arm kept.
    expect(bodyOf(restarted, 'POST /api/autofill/applied')).toEqual([1, 2].map(() => ({
      url: 'https://jobs.lever.co/tailorit-fixture/0b9f2d3e-1c4a-4e8b-9a7d-5f6e3c2b1a00' })));
    expect(await reportsOf(restarted)).toMatchObject({ submitted: 'recorded' });
  });

  it('tells a side panel watching the tab where recording stands (the panel told of recording)', async () => {
    const worker = await withForm();
    worker.tailorit.reply('POST /api/autofill/applied', { json: goldens.lookup });
    const port = worker.connect('panel', pageSender());
    port.post({ v: 1, type: 'panel/watch', tabId: 7 });
    await vi.waitFor(() => expect(port.received.length).toBeGreaterThan(0));
    const before = port.received.length;
    await worker.deliver({ v: 1, type: 'submit/armed', applicationKey: KEY, by: 'page' }, contentSender());
    await detected(worker);
    await vi.waitFor(() => expect(port.received.slice(before).some((message) =>
      (message as { page?: { submitted?: string } }).page?.submitted === 'recorded')).toBe(true));
  });

  it('a token change drops the arms and the page states together: nothing recorded, no Try again offered (m4)', async () => {
    const worker = await withForm();
    worker.tailorit.reply('POST /api/autofill/applied', { status: 503, json: { error: { code: 'unavailable',
      message: 'x' } } });
    // One Submit whose recording failed (Try again offered), and one armed whose sign has not come yet.
    await worker.deliver({ v: 1, type: 'submit/armed', applicationKey: KEY, by: 'page' }, contentSender());
    await detected(worker);
    expect(await reportsOf(worker)).toMatchObject({ submitted: 'not-recorded' });
    const other = 'https://jobs.lever.co/tailorit-fixture/11111111-2222-4333-8444-555555555555/apply';
    const otherKey = applicationOf(new URL(other))!.applicationKey;
    const tab8 = contentSender({ url: other, tab: { id: 8, url: other } });
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: true }, tab8);
    expect(await worker.deliver({ v: 1, type: 'submit/armed', applicationKey: otherKey, by: 'page' }, tab8))
      .toEqual({ ok: true, data: {} });
    await worker.deliver({ v: 1, type: 'auth/disconnect' }, pageSender('options.html'));
    await worker.deliver({ v: 1, type: 'auth/redeemCode', code: 'K7QM-2XRD-9VHT-PA3C' }, pageSender('options.html'));
    await vi.waitFor(async () => expect(Object.keys(await fakeBrowser.storage.session.get(null))
      .filter((key) => key.startsWith('submit-arm:') || key.startsWith('submitted:'))).toEqual([]));
    const sent = worker.tailorit.count('POST /api/autofill/applied');
    // The old connection's Submit is neither offered again nor recorded under the new one.
    expect(await reportsOf(worker)).not.toHaveProperty('submitted');
    expect(await page(worker, { type: 'panel/retryApplied', tabId: 7 })).toEqual({ ok: false, error: 'expired' });
    expect(await worker.deliver({ v: 1, type: 'submit/detected', applicationKey: otherKey, evidence: 'success-message' },
      tab8)).toEqual({ ok: false, error: 'expired' });
    expect(worker.tailorit.count('POST /api/autofill/applied')).toBe(sent);
  });
});

// v5 p1-panel (PLAN decision 5): the page's "Application Submitted!" window.
describe('the applied popup: the tab’s top frame told once TailorIT recorded the application', () => {
  const detected = (worker: TestWorker) => worker.deliver({ v: 1, type: 'submit/detected', applicationKey: KEY,
    evidence: 'success-message' }, contentSender());
  const popups = (worker: TestWorker) => worker.fakes.tabMessages.filter((sent) =>
    (sent.message as { type?: string }).type === 'applied/popup');

  it('tells the top frame once, when the tracker recorded it, and never again for the same sign', async () => {
    const worker = await withForm();
    worker.tailorit.reply('POST /api/autofill/applied', { json: goldens.lookup });
    await worker.deliver({ v: 1, type: 'submit/armed', applicationKey: KEY, by: 'page' }, contentSender());
    await detected(worker);
    await vi.waitFor(() => expect(popups(worker)).toHaveLength(1));
    const [sent] = popups(worker);
    expect(sent!.message).toEqual({ v: 1, type: 'applied/popup' });
    expect([sent!.tabId, sent!.options?.frameId]).toEqual([7, 0]);
    // A second sign of the same Submit records nothing more, and shows nothing more.
    expect(await detected(worker)).toEqual({ ok: false, error: 'expired' });
    expect(popups(worker)).toHaveLength(1);
  });

  it('says nothing while the tracker could not be told, and tells the top frame once Try again recorded it', async () => {
    const worker = await withForm();
    worker.tailorit.reply('POST /api/autofill/applied', { status: 503, json: { error: { code: 'unavailable',
      message: 'x' } } }, { once: true });
    await worker.deliver({ v: 1, type: 'submit/armed', applicationKey: KEY, by: 'page' }, contentSender());
    await detected(worker);
    expect(popups(worker)).toEqual([]);
    worker.tailorit.reply('POST /api/autofill/applied', { json: goldens.lookup });
    expect(await page(worker, { type: 'panel/retryApplied', tabId: 7 })).toEqual({ ok: true, data: {} });
    await vi.waitFor(() => expect(popups(worker)).toHaveLength(1));
  });

  it('says nothing when TailorIT refused it for good', async () => {
    const worker = await withForm();
    worker.tailorit.reply('POST /api/autofill/applied', { status: 403, json: { error: { code: 'forbidden',
      message: 'x' } } });
    await worker.deliver({ v: 1, type: 'submit/armed', applicationKey: KEY, by: 'page' }, contentSender());
    await detected(worker);
    expect(popups(worker)).toEqual([]);
  });
});

// ── v5 p2-detect: a network sign (the page-world submit watcher's, content/submitted.ts watchNetworkSigns) ──
describe('a network sign: only from the frame and document that armed the Submit (v5 p2-detect)', () => {
  const network = (worker: TestWorker, sender = contentSender()) => worker.deliver({ v: 1, type: 'submit/detected',
    applicationKey: KEY, evidence: 'network' }, sender);

  it('records the application when the arming document tells it', async () => {
    const worker = await withForm();
    worker.tailorit.reply('POST /api/autofill/applied', { json: goldens.lookup });
    await worker.deliver({ v: 1, type: 'submit/armed', applicationKey: KEY, by: 'page' }, contentSender());
    expect(await network(worker)).toEqual({ ok: true, data: {} });
    expect(worker.tailorit.count('POST /api/autofill/applied')).toBe(1);
    // Once: the same Submit's second sign records nothing more.
    expect(await network(worker)).toEqual({ ok: false, error: 'expired' });
    expect(worker.tailorit.count('POST /api/autofill/applied')).toBe(1);
  });

  it('refuses one from another document of the frame, or another frame of the tab, and one with no Submit armed', async () => {
    const worker = await withForm();
    worker.tailorit.reply('POST /api/autofill/applied', { json: goldens.lookup });
    expect(await network(worker)).toEqual({ ok: false, error: 'expired' });
    await worker.deliver({ v: 1, type: 'submit/armed', applicationKey: KEY, by: 'page' }, contentSender());
    expect(await network(worker, contentSender({ documentId: 'doc-2' }))).toEqual({ ok: false, error: 'expired' });
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: false, hasForm: true }, contentSender({ frameId: 3,
      documentId: 'doc-3' }));
    expect(await network(worker, contentSender({ frameId: 3, documentId: 'doc-3' }))).toEqual({ ok: false, error: 'expired' });
    expect(worker.tailorit.count('POST /api/autofill/applied')).toBe(0);
    // The arming document's own still counts afterwards: a refused sign takes nothing from the arm.
    expect(await network(worker)).toEqual({ ok: true, data: {} });
    expect(worker.tailorit.count('POST /api/autofill/applied')).toBe(1);
  });
});
// ── end v5 p2-detect ──

// ── v5 p2-detect: a page after submitting that names its posting but not the whole application (JazzHR's) ──
describe("a confirmation page keyed by its posting alone, as Jobright matches it (v5 p2-detect: JazzHR's /apply/confirm)", () => {
  const FORM = 'https://invaluable.applytojob.com/apply/bopFMbElHx/Senior-Backend-Engineer';
  const CONFIRM = 'https://invaluable.applytojob.com/apply/confirm/bopFMbElHx';
  const formKey = applicationOf(new URL(FORM))!.applicationKey;
  const confirmKey = applicationOf(new URL(CONFIRM))!.applicationKey;
  const at = (url: string, more: Record<string, unknown> = {}) => contentSender({ url, tab: { id: 7, url }, ...more });

  async function armed(): Promise<TestWorker> {
    const worker = await startTestWorker({ token: tokenRecord() });
    worker.tailorit.reply('POST /api/autofill/applied', { json: goldens.lookup });
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: true }, at(FORM));
    expect(await worker.deliver({ v: 1, type: 'submit/armed', applicationKey: formKey, by: 'page' }, at(FORM)))
      .toEqual({ ok: true, data: {} });
    return worker;
  }
  const confirmed = (worker: TestWorker, sender = at(CONFIRM, { documentId: 'doc-2' })) => worker.deliver({ v: 1,
    type: 'submit/detected', applicationKey: confirmKey, evidence: 'confirmation-page' }, sender);

  it("takes the confirmation for the tab's Submit armed in the same frame on the same posting", async () => {
    expect(confirmKey).not.toBe(formKey);
    const worker = await armed();
    expect(await confirmed(worker)).toEqual({ ok: true, data: {} });
    expect(worker.tailorit.count('POST /api/autofill/applied')).toBe(1);
    // Once.
    expect(await confirmed(worker)).toEqual({ ok: false, error: 'expired' });
  });

  it('refuses one from another frame, for another posting, a success message by that key, or past the minute', async () => {
    const worker = await armed();
    expect(await confirmed(worker, at(CONFIRM, { frameId: 2, documentId: 'doc-3' }))).toEqual({ ok: false, error: 'expired' });
    const other = 'https://invaluable.applytojob.com/apply/confirm/Harslv6cNi';
    expect(await worker.deliver({ v: 1, type: 'submit/detected', applicationKey: applicationOf(new URL(other))!.applicationKey,
      evidence: 'confirmation-page' }, at(other, { documentId: 'doc-2' }))).toEqual({ ok: false, error: 'expired' });
    expect(await worker.deliver({ v: 1, type: 'submit/detected', applicationKey: confirmKey, evidence: 'success-message' },
      at(CONFIRM, { documentId: 'doc-2' }))).toEqual({ ok: false, error: 'expired' });
    expect(worker.tailorit.count('POST /api/autofill/applied')).toBe(0);
    worker.clock.now += 61_000;
    expect(await confirmed(worker)).toEqual({ ok: false, error: 'expired' });
    expect(worker.tailorit.count('POST /api/autofill/applied')).toBe(0);
  });
});
// ── end v5 p2-detect ──

// ── 2026-12-10 (the audit's S2-01 = S5-02) ──
describe("a Submit armed where the engine owned the frame: its page after submitting, a new document (S2-01)", () => {
  const REVIEW = 'https://careers.jacobs.com/en_US/careers/ApplicationReview?jobId=1234';
  const SUCCESS = 'https://careers.jacobs.com/en_US/careers/Success?jobId=1234';
  const SITE_KEY = applicationOf(new URL(REVIEW))?.applicationKey ?? 'site:0123456789abcdef';
  const channel = (url: string, more: Partial<ContentChannel> = {}): ContentChannel => ({ kind: 'content', tabId: 7,
    frameId: 0, documentId: 'doc-1', url, ...more });

  /** The worker's submissions over memory storage, TailorIT answering POST /applied. */
  function direct() {
    const clock = { now: 1_000_000 };
    const data = new Map<string, unknown>();
    const session: StorageArea = {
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
    const applied: unknown[] = [];
    /** 2026-12-10 (the audit's review, C-1): the tab's frames now, and when each document began (its time origin). */
    const tab = { shown: [] as ConfirmFrame[], began: new Map<string, number>() };
    const deps: SubmissionsDeps = {
      server: { applied: async (body) => {
        applied.push(body);
        return { ok: true, value: goldens.lookup } as Awaited<ReturnType<SubmissionsDeps['server']['applied']>>;
      } },
      session,
      runs: { find: async () => null, memo: () => ({}) } as unknown as SubmissionsDeps['runs'],
      jobs: { remember: () => undefined, epoch: () => 0, chosen: () => null, chosenJob: () => null, without: () => false,
      } as unknown as SubmissionsDeps['jobs'],
      generation: () => 1,
      now: () => clock.now,
      limit: createRateLimit(100, 60_000, () => clock.now),
      recordOwn: async () => true,
      frameKey: async () => SITE_KEY,
      disclosed: async () => true,
      changed: () => undefined,
      documentsOf: async () => tab.shown.map(({ frameId, documentId }) => ({ frameId, documentId })),
    };
    const submissions = createSubmissions(deps);
    const arm = (engineSite?: string, from = channel(REVIEW)) => submissions.armed({ v: 1, type: 'submit/armed',
      applicationKey: SITE_KEY, by: 'panel', ...(engineSite === undefined ? {} : { engineSite }) }, from);
    /** C-1: a Submit pressed in the top frame's document `documentId` at `href`, the engine owning it
     *  (`engineSite`). */
    const armAt = (href: string, documentId: string, engineSite = 'example') => submissions.armed({ v: 1,
      type: 'submit/armed', applicationKey: applicationOf(new URL(href))!.applicationKey, by: 'panel', engineSite },
    channel(href, { documentId }));
    /** C-1: the tab's frames now: [frameId, documentId, address, when the document began]. */
    const show = (...frames: Array<[number, string, string, number]>) => {
      tab.shown = frames.map(([frameId, documentId, url]) => ({ frameId, documentId, url }));
      for (const [, documentId, , began] of frames) tab.began.set(documentId, began);
    };
    /** C-1: the engine's reading of the tab's documents as index.ts wires it, its rules answering by `rule`. */
    const asked: Array<{ documentId: string; armedHref: string }> = [];
    const reader = (rule: (frame: ConfirmFrame, armedHref: string) => string | null) => createEngineConfirm({
      waiting: (tabId) => submissions.engineWaiting(tabId),
      frames: async () => tab.shown,
      mayEnter: () => true,
      startedAt: async (_tabId, frame) => tab.began.get(frame.documentId) ?? null,
      confirm: async (frame, _site, armedHref) => {
        asked.push({ documentId: frame.documentId, armedHref });
        return rule(frame, armedHref);
      },
      confirmed: (applicationKey, from, ruleId) => submissions.engineConfirmed(applicationKey, from, ruleId),
    });
    return { submissions, clock, data, applied, arm, armAt, show, reader, asked };
  }

  it("lists the arm with the engine's site and the frame's address, kept in memory alone", async () => {
    const { submissions, data, arm } = direct();
    expect(await arm('jacobs')).toEqual({ ok: true, data: {} });
    // 2026-12-10 (the audit's review, C-1): the tab's newest press alone, with its time and baseline (none listed
    // here).
    expect(await submissions.engineWaiting(7)).toEqual({ applicationKey: SITE_KEY, frameId: 0, documentId: 'doc-1',
      site: 'jacobs', armedHref: REVIEW, at: 1_000_000, baseline: [] });
    // storage.session holds the site's name and the posting's canonical address as before, never the address the frame
    // was at.
    expect(JSON.stringify([...data.values()])).toContain('"engineSite":"jacobs"');
    expect(JSON.stringify([...data.values()])).not.toContain('jobId=1234');
    expect(await submissions.engineWaiting(8)).toBeNull();
  });

  it('lists none armed without the engine, nor once its window passed', async () => {
    const { submissions, clock, arm } = direct();
    await arm();
    expect(await submissions.engineWaiting(7)).toBeNull();
    await arm('jacobs');
    clock.now += CONFIRMATION_PAGE_MS + 1;
    expect(await submissions.engineWaiting(7)).toBeNull();
  });

  it("records the application once, from the tab's next document of the armed origin", async () => {
    const { submissions, applied, arm } = direct();
    await arm('jacobs');
    expect(await submissions.engineConfirmed(SITE_KEY, channel(SUCCESS, { documentId: 'doc-2' }),
      'jacobs-application-complete')).toEqual({ ok: true, data: {} });
    expect(applied).toHaveLength(1);
    expect(await submissions.stateOf(7)).toBe('recorded');
    // Once: the arm is taken.
    expect(await submissions.engineWaiting(7)).toBeNull();
    expect(await submissions.engineConfirmed(SITE_KEY, channel(SUCCESS, { documentId: 'doc-3' }), 'jacobs-url-confirm'))
      .toEqual({ ok: false, error: 'expired' });
    expect(applied).toHaveLength(1);
  });

  it('refuses the arming document itself, another origin, a private tab, an arm without the engine, and one too late',
    async () => {
      const { submissions, clock, applied, arm } = direct();
      await arm('jacobs');
      const refused = { ok: false, error: 'expired' };
      expect(await submissions.engineConfirmed(SITE_KEY, channel(REVIEW), 'x')).toEqual(refused);
      expect(await submissions.engineConfirmed(SITE_KEY, channel('https://jacobs.example.com/Success',
        { documentId: 'doc-2' }), 'x')).toEqual(refused);
      expect(await submissions.engineConfirmed(SITE_KEY, channel(SUCCESS, { documentId: 'doc-2', incognito: true }), 'x'))
        .toEqual(refused);
      clock.now += CONFIRMATION_PAGE_MS + 1;
      expect(await submissions.engineConfirmed(SITE_KEY, channel(SUCCESS, { documentId: 'doc-2' }), 'x')).toEqual(refused);
      const plain = direct();
      await plain.arm();
      expect(await plain.submissions.engineConfirmed(SITE_KEY, channel(SUCCESS, { documentId: 'doc-2' }), 'x'))
        .toEqual(refused);
      expect([...applied, ...plain.applied]).toEqual([]);
    });

  it('forgets the addresses with the tab, and with a token change', async () => {
    const { submissions, arm } = direct();
    await arm('jacobs');
    await submissions.forgetTab(7);
    expect(await submissions.engineWaiting(7)).toBeNull();
    await arm('jacobs');
    await submissions.dropTokenData();
    expect(await submissions.engineWaiting(7)).toBeNull();
  });

  // ── 2026-12-10 (the audit's review, C-1): one page never confirms another application's Submit ──
  const APPLY_100 = 'https://mphasis.ripplehire.com/candidate/?source=CAREERSITE#apply/job/100';
  const APPLY_200 = 'https://mphasis.ripplehire.com/candidate/?source=CAREERSITE#apply/job/200';
  const THANKS_555 = 'https://mphasis.ripplehire.com/candidate/?source=CAREERSITE#thankyou/id/555';
  const THANKS_9001 = 'https://mphasis.ripplehire.com/candidate/?source=CAREERSITE#thankyou/id/9001';
  /** Mphasis's thank-you route as FIX-G3 read it: any thank-you id after any job (the review's C-4). */
  const anyThankYou = (frame: ConfirmFrame) => (/#thankyou\/id\/\d+$/.test(frame.url)
    ? 'ripplehire-mphasis-thank-you-route' : null);

  it("reads only the tab's newest press: a later Submit of another posting of the site takes its place", async () => {
    const { submissions, data, applied, armAt, show, reader, asked, clock } = direct();
    const JOB_100 = 'https://careers.example.com/jobs/100/apply';
    const JOB_200 = 'https://careers.example.com/jobs/200/apply';
    show([0, 'doc-1', JOB_100, 990_000]);
    await armAt(JOB_100, 'doc-1');
    // Nothing the extension reads came of it; within the minute the person applies to job 200, a new document.
    clock.now += 10_000;
    show([0, 'doc-2', JOB_200, 1_005_000]);
    await armAt(JOB_200, 'doc-2');
    clock.now += 5_000;
    show([0, 'doc-3', 'https://careers.example.com/jobs/200/thank-you', 1_014_000]);
    await reader(() => 'site-confirmation').loaded(7, false);
    // Read once, for job 200's press alone: job 100's arm still waits, never taken by job 200's page.
    expect(asked).toEqual([{ documentId: 'doc-3', armedHref: JOB_200 }]);
    expect(applied).toHaveLength(1);
    const key100 = applicationOf(new URL(JOB_100))!.applicationKey;
    expect((data.get(`submit-arm:7|${key100}`) as { detectedAt?: number }).detectedAt).toBeUndefined();
    expect(await submissions.engineConfirmed(key100, channel('https://careers.example.com/jobs/200/thank-you',
      { documentId: 'doc-3' }), 'site-confirmation')).toEqual({ ok: false, error: 'expired' });
    expect(applied).toHaveLength(1);
  });

  it("the review's RippleHire steps: job 200's press takes job 100's place, and its thank-you page loaded again later "
    + 'records nothing more', async () => {
    const { submissions, applied, armAt, show, reader, asked, clock } = direct();
    // 1. A Submit on job 100 that nothing confirms.
    show([0, 'doc-1', APPLY_100, 900_000]);
    await armAt(APPLY_100, 'doc-1', 'ripplehire');
    // 2. Within the minute, job 200 autofilled and submitted in the same document: RippleHire keys every job of the
    // site alike (the hash is not in its key), so its press takes job 100's place; its thank-you route is read there.
    clock.now += 20_000;
    show([0, 'doc-1', APPLY_200, 900_000]);
    await armAt(APPLY_200, 'doc-1', 'ripplehire');
    const KEY = applicationOf(new URL(APPLY_200))!.applicationKey;
    expect(await submissions.detected({ v: 1, type: 'submit/detected', applicationKey: KEY,
      evidence: 'confirmation-page' }, channel(THANKS_9001, { documentId: 'doc-1' }))).toEqual({ ok: true, data: {} });
    expect(applied).toHaveLength(1);
    // 3-5. An older thank-you address loaded again, as a new document: no arm waits, nothing is read or recorded.
    clock.now += 10_000;
    show([0, 'doc-2', THANKS_555, clock.now - 500]);
    await reader(anyThankYou).loaded(7, false);
    expect(asked).toEqual([]);
    expect(applied).toHaveLength(1);
  });

  it('never reads an older page back from the back-forward cache: it began long before the press', async () => {
    const { applied, armAt, show, reader, asked, clock } = direct();
    // An earlier application's thank-you page (doc-0), then job 100's form as a new document, and its Submit.
    show([0, 'doc-1', APPLY_100, 940_000]);
    await armAt(APPLY_100, 'doc-1', 'ripplehire');
    // Nothing came of it; Back restores doc-0 as it was (its document id and time origin its own).
    clock.now += 15_000;
    show([0, 'doc-0', THANKS_555, 400_000]);
    const read = reader(anyThankYou);
    await read.loaded(7, false);
    expect(asked).toEqual([]);
    expect(applied).toEqual([]);
    // The press's own page after submitting, a document begun after it, is still read and taken.
    clock.now += 1_000;
    show([0, 'doc-2', THANKS_9001, clock.now - 300]);
    await read.loaded(7, false);
    expect(asked).toEqual([{ documentId: 'doc-2', armedHref: APPLY_100 }]);
    expect(applied).toHaveLength(1);
  });

  it('never reads a frame the tab showed at the press (one that already showed a success), however new', async () => {
    const { applied, arm, show, reader, asked, clock } = direct();
    const WIDGET = 'https://careers.jacobs.com/en_US/careers/Success?widget=1';
    // A same-origin child frame drawn 5 s before the press: within ENGINE_PRESS_SLACK_MS, so its time alone would not
    // tell it from the press's own page.
    show([0, 'doc-1', REVIEW, 900_000], [3, 'doc-c', WIDGET, 995_000]);
    await arm('jacobs');
    clock.now += 2_000;
    const read = reader(() => 'jacobs-application-complete');
    await read.loaded(7, false);
    expect(asked).toEqual([]);
    expect(applied).toEqual([]);
    // A frame drawn after the press is read.
    show([0, 'doc-1', REVIEW, 900_000], [3, 'doc-c', WIDGET, 995_000], [4, 'doc-n', SUCCESS, clock.now - 500]);
    await read.loaded(7, false);
    expect(asked).toEqual([{ documentId: 'doc-n', armedHref: REVIEW }]);
    expect(applied).toHaveLength(1);
  });

  it("keeps no baseline where the press's own navigation had begun as the tab was listed", async () => {
    const { applied, arm, show, reader, asked, clock } = direct();
    // Listed at the press, the arming frame already shows its next document (doc-2): nothing listed is kept out.
    show([0, 'doc-2', SUCCESS, clock.now - 100]);
    await arm('jacobs');
    clock.now += 1_000;
    await reader(() => 'jacobs-application-complete').loaded(7, false);
    expect(asked).toEqual([{ documentId: 'doc-2', armedHref: REVIEW }]);
    expect(applied).toHaveLength(1);
  });
  // ── end C-1 ──

  it("keeps the engine's site on a company's own page alone: a platform's page after submitting its own content script "
    + 'reads (the review\'s C-2 (b))', async () => {
    const { submissions, data, armAt, show } = direct();
    const LEVER = 'https://jobs.lever.co/acme/0b9f2d3e-1c4a-4e8b-9a7d-5f6e3c2b1a00/apply';
    show([0, 'doc-1', LEVER, 990_000]);
    expect(await armAt(LEVER, 'doc-1', 'lever')).toEqual({ ok: true, data: {} });
    expect(await submissions.engineWaiting(7)).toBeNull();
    expect(JSON.stringify([...data.values()])).not.toContain('engineSite');
  });

  // ── 2026-12-10 (the audit's review, C-6): one press, one record ──
  it('records a press once, though its content script and the engine take it at the same moment', async () => {
    const { submissions, applied, arm } = direct();
    await arm('jacobs');
    const answers = await Promise.all([
      submissions.detected({ v: 1, type: 'submit/detected', applicationKey: SITE_KEY, evidence: 'success-message' },
        channel(REVIEW)),
      submissions.engineConfirmed(SITE_KEY, channel(SUCCESS, { documentId: 'doc-2' }), 'jacobs-application-complete'),
    ]);
    expect(answers.filter((answer) => answer.ok)).toHaveLength(1);
    expect(applied).toHaveLength(1);
  });

  it('records a press once, though two documents of the tab match it at once', async () => {
    const { applied, arm, show, reader, asked, clock } = direct();
    show([0, 'doc-1', REVIEW, 900_000]);
    await arm('jacobs');
    clock.now += 1_000;
    show([0, 'doc-1', REVIEW, 900_000], [3, 'doc-3', SUCCESS, clock.now - 200], [4, 'doc-4', SUCCESS, clock.now - 100]);
    await reader(() => 'jacobs-application-complete').loaded(7, false);
    expect(asked).toHaveLength(2);
    expect(applied).toHaveLength(1);
  });
  // ── end C-6 ──
});
// ── end S2-01 ──
