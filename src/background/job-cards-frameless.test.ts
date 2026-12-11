/*
 * 2026-12-10 (the audit's D6, G-ENGINE-ONLY-NO-CARD, D1-frameless-posting; the owner: "some ats platform like gem,
 * adp, ukg is same. You should check if `Add This Job In One Click` is shown, and then if it is clicked, job is
 * added"): the job card and its Add on a posting the autofill engine fills with no frame of ours in the tab
 * (job-cards.ts framelessCard, framelessAdd), through the real worker: read in the tab's top document on the panel's
 * ask alone, at an address the engine supports that names one posting, never in a private tab.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import type { AutofillLookupResponse } from '../contract/tailorit';
import type { StorageArea } from '../platform/types';
import { createJobCards, framelessPosting, JOB_RELAY_LIMIT, lookupAddressOf, type JobCardsDeps } from './job-cards';
import { createRateLimit } from './locks';
import type { PageJob } from './page-jobs';
import { goldens, pageSender, startTestWorker, tokenRecord, type TestWorker } from './worker.testkit';

const LOOKUP = 'POST /api/autofill/lookup';
const ADD = 'POST /api/autofill/jobs';
const FROM_PAGE = 'POST /api/autofill/jobs/from-page';
const golden = goldens.lookup as unknown as AutofillLookupResponse;
const NOT_FOUND = { ...golden, job: null, application: null, match: null };

/** ADP MyJobs' details of a requisition: an employee HR system's candidate posting route, which no pattern names (no
 *  Add by its link). */
const MYJOBS = 'https://myjobs.adp.com/acme/cx/job-details?reqId=1';
/** A Zoho Recruit posting: one of TailorIT's posting patterns (Add by its link, cut to the pattern's address). */
const ZOHO = 'https://zenatta.zohorecruit.com/jobs/Careers/421829000008174004/Bookkeeper?source=CareerSite';
const ZOHO_POSTING = 'https://zenatta.zohorecruit.com/jobs/Careers/421829000008174004/Bookkeeper';
const PAGE_JOB: PageJob = { title: 'Payroll Specialist', company: 'Acme', location: 'Roseland, NJ',
  description: 'Run payroll for our teams.' };

/** The top document of each tab the test opened: its id and address (the fake's topDocument). */
let tops = new Map<number, { documentId: string; url: string }>();
/** The tabs whose top document the worker asked Chrome to name (a function run in the page), in order. */
let named: number[] = [];

/**
 * A connected worker with the engine on (`engineSupports`, every address by default). Each tab's top document is the
 * one `open` gave it. The function the worker runs there to learn whether the tab is private (no arguments) answers
 * `privateTab` (false by default); the job page's reader (its limits) answers `page`.
 */
async function framelessWorker(options: { privateTab?: unknown; page?: PageJob | null;
  engineSupports?: (url: string) => boolean } = {}): Promise<TestWorker> {
  tops = new Map();
  named = [];
  return startTestWorker({ token: tokenRecord(), engineSupports: options.engineSupports ?? (() => true),
    before: (fakes) => {
      fakes.topDocument = (tabId) => {
        named.push(tabId);
        return tops.get(tabId) ?? null;
      };
      fakes.probeAnswer = (probe) => (probe.args.length === 0 ? ('privateTab' in options ? options.privateTab : false)
        : options.page ?? undefined);
    } });
}

/** A tab at `url` with no frame of ours, its top document `doc-<id>`. */
async function open(url: string): Promise<number> {
  const tab = await fakeBrowser.tabs.create({ url });
  tops.set(tab.id!, { documentId: `doc-${tab.id!}`, url });
  return tab.id!;
}

const card = (worker: TestWorker, tabId: number) =>
  worker.deliver({ v: 1, type: 'panel/job', tabId }, pageSender()) as Promise<{ ok: boolean; data: { tabId: number;
    card: { state: string; job?: { title: string } | null; addable?: boolean } | null } }>;
const add = (worker: TestWorker, tabId: number) => worker.deliver({ v: 1, type: 'panel/addJob', tabId }, pageSender());
const page = async (worker: TestWorker, tabId: number) =>
  ((await worker.deliver({ v: 1, type: 'panel/reports', tabId }, pageSender())) as { data: { page: Record<string,
    unknown> } }).data.page;
const bodyOf = (worker: TestWorker, route: string) =>
  worker.tailorit.requests.filter((request) => `${request.method} ${request.path}` === route)
    .map((request) => JSON.parse(request.body ?? '{}') as Record<string, unknown>);
/** What the worker ran in the tabs' documents: the private-tab question (no arguments) and the job page's reader. */
const privateAsks = (worker: TestWorker) => worker.fakes.probes.filter((probe) => probe.args.length === 0);
const pageReads = (worker: TestWorker) => worker.fakes.probes.filter((probe) => probe.args.length === 1);

afterEach(() => vi.restoreAllMocks());

describe('the job card on a posting the engine fills with no frame of ours (2026-12-10)', () => {
  it("looks the job up by the top document's address, on the panel's ask, and answers it from memory", async () => {
    const worker = await framelessWorker();
    const tabId = await open(MYJOBS);
    expect(await page(worker, tabId)).toMatchObject({ support: 'no-form', posting: true, frameless: true });
    // Nothing is read as the page loads, or before the panel asks.
    expect(worker.tailorit.count(LOOKUP)).toBe(0);
    expect(worker.fakes.probes).toEqual([]);
    const answered = await card(worker, tabId);
    expect(answered.data.card).toMatchObject({ state: 'answered', job: { title: 'Senior Backend Engineer' },
      addable: false });
    expect(bodyOf(worker, LOOKUP)).toEqual([{ url: MYJOBS, includePostingText: false }]);
    // Whether the tab is private was asked in that very document.
    expect(privateAsks(worker).map((probe) => probe.target)).toEqual([{ tabId, documentIds: [`doc-${tabId}`] }]);
    expect(await card(worker, tabId)).toEqual(answered);
    expect(worker.tailorit.count(LOOKUP)).toBe(1);
  });

  it('reads the card again for another address of the same document, and keeps one per tab', async () => {
    const worker = await framelessWorker();
    const tabId = await open(MYJOBS);
    await card(worker, tabId);
    // A single-page application's next posting: the same document, another address.
    const next = 'https://myjobs.adp.com/acme/cx/job-details?reqId=2';
    tops.set(tabId, { documentId: `doc-${tabId}`, url: next });
    await fakeBrowser.tabs.update(tabId, { url: next });
    await card(worker, tabId);
    expect(bodyOf(worker, LOOKUP).map((body) => body.url)).toEqual([MYJOBS, next]);
    // Its page state's key follows the address (a hash, never the address).
    const key = (await page(worker, tabId)).formKey;
    expect(key).toMatch(/^top~[0-9a-f]{8}$/);
    expect(JSON.stringify(key)).not.toContain('myjobs');
  });

  it('says unavailable when TailorIT fails, and holds the reads to the panel budget for the top frame', async () => {
    const worker = await framelessWorker();
    const tabId = await open(MYJOBS);
    worker.tailorit.reply(LOOKUP, { status: 500, json: { error: { code: 'internal', message: 'x' } } });
    expect((await card(worker, tabId)).data.card).toEqual({ state: 'unavailable' });
    for (let i = 1; i < JOB_RELAY_LIMIT.count; i += 1) {
      worker.clock.now += 60_000 / JOB_RELAY_LIMIT.count / 2;
      await card(worker, tabId);
    }
    expect(worker.tailorit.count(LOOKUP)).toBeLessThanOrEqual(JOB_RELAY_LIMIT.count);
  });

  it('is refused in a private tab, and where the private question has no answer', async () => {
    for (const privateTab of [true, undefined]) {
      const worker = await framelessWorker({ privateTab });
      const tabId = await open(MYJOBS);
      expect((await card(worker, tabId)).data.card, String(privateTab)).toBeNull();
      expect(await add(worker, tabId), String(privateTab)).toEqual({ ok: true, data: { outcome: 'unavailable' } });
      expect(worker.tailorit.requests.filter((request) => request.path.startsWith('/api/autofill/lookup')
        || request.path.startsWith('/api/autofill/jobs')), String(privateTab)).toEqual([]);
      expect(pageReads(worker), String(privateTab)).toEqual([]);
    }
  });

  it("is refused on an employee HR system's page, LinkedIn, a sign-in, a list or ADP's tax credits", async () => {
    const worker = await framelessWorker();
    for (const url of ['https://wd5.myworkday.com/acme/d/home.htmld', 'https://www.linkedin.com/jobs/view/1',
      'https://myjobs.adp.com/acme/cx', 'https://myjobs.adp.com/acme/#view=login',
      'https://recruiting.adp.com/srccar/public/RTI.home?c=1&d=ExternalCareerSite',
      'https://tcs.adp.com/txcs-ui/taxcredits', 'https://career41.sapsf.com/career?company=acme',
      'https://career41.sapsf.com/career?company=acme&career_job_req_id=12&login_ns=register',
      'https://career41.sapsf.com/career?career_company=acme&company=acme&loginFlowRequired=true&career_job_req_id=12',
      'https://acme.bamboohr.com/jobs/embed2.php', 'https://app.eightfold.ai/careers?domain=acme.com']) {
      const tabId = await open(url);
      expect((await card(worker, tabId)).data.card, url).toBeNull();
      expect(await add(worker, tabId), url).toEqual({ ok: true, data: { outcome: 'unavailable' } });
    }
    expect(worker.tailorit.count(LOOKUP) + worker.tailorit.count(ADD) + worker.tailorit.count(FROM_PAGE)).toBe(0);
    // Their addresses are read inside the worker: nothing runs in those pages.
    expect(named).toEqual([]);
    expect(worker.fakes.probes).toEqual([]);
  });

  it('is refused without the engine, or where the engine does not support the address', async () => {
    for (const engineSupports of [undefined, (url: string) => !url.startsWith('https://myjobs.adp.com/')]) {
      tops = new Map();
      const worker = engineSupports === undefined
        ? await startTestWorker({ token: tokenRecord(), before: (fakes) => {
          fakes.topDocument = (tabId) => tops.get(tabId) ?? null;
          fakes.probeAnswer = () => false;
        } })
        : await framelessWorker({ engineSupports });
      const tabId = await open(MYJOBS);
      expect(await page(worker, tabId)).not.toHaveProperty('frameless');
      expect((await card(worker, tabId)).data.card).toBeNull();
      expect(await add(worker, tabId)).toEqual({ ok: true, data: { outcome: 'unavailable' } });
      expect(worker.tailorit.requests.filter((request) => request.path.startsWith('/api/autofill/lookup')
        || request.path.startsWith('/api/autofill/jobs'))).toEqual([]);
      expect(worker.fakes.probes).toEqual([]);
    }
  });

  it("reads each HR system's candidate posting route, and TailorIT's posting patterns", () => {
    for (const url of [MYJOBS,
      'https://recruiting.adp.com/srccar/public/RTI.home?c=1&d=ExternalCareerSite&r=5000123',
      'https://n12.ultipro.com/ACM1000/JobBoard/abc/OpportunityDetail?opportunityId=1',
      'https://app.eightfold.ai/careers?domain=acme.com&pid=1', 'https://acme.bamboohr.com/jobs/view.php?id=1',
      'https://career41.sapsf.com/career?company=acme&career_job_req_id=12&career_ns=job_listing',
      'https://chp.tbe.taleo.net/chp02/ats/careers/v2/viewRequisition?org=ACME&cws=3&rid=2741', ZOHO]) {
      expect(framelessPosting(url), url).toBe(true);
    }
    for (const url of ['http://acme.bamboohr.com/jobs/view.php?id=1',
      'https://acme.bamboohr.com/jobs/view.php?id=1&id=2',
      'https://acme.bamboohr.com/jobs/view.php?id=x', 'https://jobs.lever.co/acme', 'not an address']) {
      expect(framelessPosting(url), url).toBe(false);
    }
  });
});

describe('Add on a posting the engine fills with no frame of ours (2026-12-10)', () => {
  it('adds by its link where TailorIT can, sending the cut address, and the answer becomes the card', async () => {
    const worker = await framelessWorker();
    const tabId = await open(ZOHO);
    worker.tailorit.reply(LOOKUP, { json: NOT_FOUND });
    expect((await card(worker, tabId)).data.card).toMatchObject({ state: 'answered', job: null, addable: true });
    worker.tailorit.reply(ADD, { json: { created: true,
      lookup: { ...golden, job: { ...golden.job, title: 'Bookkeeper' } } } });
    expect(await add(worker, tabId)).toEqual({ ok: true, data: { outcome: 'added' } });
    expect(bodyOf(worker, ADD)).toEqual([{ url: ZOHO_POSTING }]);
    expect(worker.tailorit.count(FROM_PAGE)).toBe(0);
    expect(pageReads(worker)).toEqual([]);
    expect((await card(worker, tabId)).data.card?.job?.title).toBe('Bookkeeper');
    expect(worker.tailorit.count(LOOKUP)).toBe(1);
  });

  it('adds what the top document shows where TailorIT cannot add by the link, and the answer becomes the card',
    async () => {
      const worker = await framelessWorker({ page: PAGE_JOB });
      const tabId = await open(MYJOBS);
      worker.tailorit.reply(LOOKUP, { json: NOT_FOUND });
      expect((await card(worker, tabId)).data.card).toMatchObject({ state: 'answered', job: null, addable: false });
      worker.tailorit.reply(FROM_PAGE, { json: { created: false,
        lookup: { ...golden, job: { ...golden.job, title: 'Payroll Specialist' } } } });
      expect(await add(worker, tabId)).toEqual({ ok: true, data: { outcome: 'saved' } });
      expect(worker.tailorit.count(ADD)).toBe(0);
      expect(bodyOf(worker, FROM_PAGE)).toEqual([{ url: MYJOBS, ...PAGE_JOB }]);
      expect(pageReads(worker).map((probe) => probe.target)).toEqual([{ tabId, documentIds: [`doc-${tabId}`] }]);
      expect((await card(worker, tabId)).data.card?.job?.title).toBe('Payroll Specialist');
      expect(worker.tailorit.count(LOOKUP)).toBe(1);
    });

  it('sends nothing for a top document that names no job', async () => {
    const worker = await framelessWorker({ page: null });
    const tabId = await open(MYJOBS);
    expect(await add(worker, tabId)).toEqual({ ok: true, data: { outcome: 'unreadable' } });
    expect(worker.tailorit.count(ADD) + worker.tailorit.count(FROM_PAGE)).toBe(0);
  });

  // The review of 2026-12-11 (A-3, A-4): an HR system's posting page is named to TailorIT by what names its posting
  // alone, in the lookup and in the Add from what it shows: never its session. Undo proof: drop hrPostingAddressOf from
  // tailoritAddressOf and _s.crb goes in the lookup; send the address as it is in createDocumentAdd and it goes there.
  it("names an HR system's posting by what names it alone, never its session", async () => {
    const worker = await framelessWorker({ page: PAGE_JOB });
    const cut = 'https://career4.sapsf.com/career?career_ns=job_listing&company=ACME&career_job_req_id=12345';
    const tabId = await open(`${cut}&navBarLevel=JOB_SEARCH&_s.crb=SECRET`);
    worker.tailorit.reply(LOOKUP, { json: NOT_FOUND });
    expect((await card(worker, tabId)).data.card).toMatchObject({ state: 'answered', addable: false });
    expect(bodyOf(worker, LOOKUP)).toEqual([{ url: cut, includePostingText: false }]);
    worker.tailorit.reply(FROM_PAGE, { json: { created: true, lookup: golden } });
    expect(await add(worker, tabId)).toEqual({ ok: true, data: { outcome: 'added' } });
    expect(bodyOf(worker, FROM_PAGE)).toEqual([{ url: cut, ...PAGE_JOB }]);
    expect(JSON.stringify(worker.tailorit.requests.map((request) => request.body))).not.toContain('SECRET');
  });
});

describe("a frameless page's card under the application the engine keys the page by (2026-12-10)", () => {
  /** storage.session in memory. */
  function memoryArea(): StorageArea {
    const held = new Map<string, unknown>();
    return {
      get: async (key) => held.get(key),
      getMany: async (prefix) => Object.fromEntries([...held].filter(([key]) => key.startsWith(prefix))),
      set: async (entries) => {
        for (const [key, value] of Object.entries(entries)) held.set(key, value);
      },
      remove: async (keys) => {
        for (const key of keys) held.delete(key);
      },
      restrictToTrustedContexts: async () => undefined,
    };
  }

  // The review of 2026-12-11 (A-5): a single-page application's move while the card's lookup is on its way. The read
  // at the new address asks for its own and answers its card; the earlier read, ending after it, answers the page's
  // card as it is now, and the earlier address's answer is not kept. Undo proof: key the reads by the document alone
  // and the read at the new address waits for the earlier lookup and answers no card.
  it('reads its own card at a new address while the earlier lookup is on its way, and keeps the newer one', async () => {
    const asked: string[] = [];
    const answers = new Map<string, (value: unknown) => void>();
    const lookup = (request: { url: string }) => new Promise((resolve) => {
      asked.push(request.url);
      answers.set(request.url, resolve);
    });
    let url = MYJOBS;
    const next = 'https://myjobs.adp.com/acme/cx/job-details?reqId=2';
    const cards = createJobCards({ session: memoryArea(), tabs: { sendToFrame: async () => undefined },
      server: { lookup } as unknown as JobCardsDeps['server'], connected: async () => true, generation: () => 1,
      now: () => 0, limit: createRateLimit(JOB_RELAY_LIMIT.count, JOB_RELAY_LIMIT.windowMs, () => 0),
      frameless: { page: async () => true, shown: async (_tabId, test) => test(url), supports: () => true,
        topDocument: async () => ({ documentId: 'doc-top', url }), privateTab: async () => false } });
    const first = cards.card({ v: 1, type: 'panel/job', tabId: 7 });
    await vi.waitFor(() => expect(asked).toEqual([MYJOBS]));
    url = next;
    const second = cards.card({ v: 1, type: 'panel/job', tabId: 7 });
    await vi.waitFor(() => expect(asked).toEqual([MYJOBS, next]));
    answers.get(next)!({ ok: true, value: golden });
    const answered = { ok: true, data: { tabId: 7, card: { state: 'answered', job: { title: golden.job!.title } } } };
    expect(await second).toMatchObject(answered);
    answers.get(MYJOBS)!({ ok: true, value: NOT_FOUND });
    expect(await first).toMatchObject(answered);
    expect(await cards.card({ v: 1, type: 'panel/job', tabId: 7 })).toMatchObject(answered);
    expect(asked).toHaveLength(2);
  });

  // The review of 2026-12-11 (minor): a tab Chrome says is private is refused before anything runs in its page. Undo
  // proof: drop tabPrivate from framelessAt and its top document is named and asked first.
  it('is refused in a tab Chrome says is private before anything runs in its page', async () => {
    const ran: string[] = [];
    const cards = createJobCards({ session: memoryArea(), tabs: { sendToFrame: async () => undefined },
      server: { lookup: async () => ({ ok: true, value: golden }) } as unknown as JobCardsDeps['server'],
      connected: async () => true, generation: () => 1, now: () => 0,
      limit: createRateLimit(JOB_RELAY_LIMIT.count, JOB_RELAY_LIMIT.windowMs, () => 0),
      frameless: { page: async () => true, supports: () => true, tabPrivate: async () => true,
        shown: async (_tabId, test) => {
          ran.push('shown');
          return test(MYJOBS);
        },
        topDocument: async () => {
          ran.push('topDocument');
          return { documentId: 'doc-top', url: MYJOBS };
        },
        privateTab: async () => {
          ran.push('privateTab');
          return false;
        } } });
    expect(await cards.card({ v: 1, type: 'panel/job', tabId: 7 })).toMatchObject({ ok: true, data: { card: null } });
    expect(await cards.add({ v: 1, type: 'panel/addJob', tabId: 7 })).toMatchObject({ ok: true });
    expect(ran).toEqual([]);
  });

  it('looks the job up with the job and the resume the Queue gave that application, as a frame does', async () => {
    const asked: unknown[] = [];
    const lookup = async (request: unknown) => {
      asked.push(request);
      return { ok: true as const, value: golden };
    };
    const engineKey = (url: string) => `site:${url.length}`;
    const cards = createJobCards({ session: memoryArea(), tabs: { sendToFrame: async () => undefined },
      server: { lookup } as unknown as JobCardsDeps['server'], connected: async () => true, generation: () => 1,
      now: () => 0, limit: createRateLimit(JOB_RELAY_LIMIT.count, JOB_RELAY_LIMIT.windowMs, () => 0),
      frameless: { page: async () => true, shown: async (_tabId, test) => test(ZOHO), supports: () => true,
        topDocument: async () => ({ documentId: 'doc-top', url: ZOHO }), privateTab: async () => false,
        appOf: engineKey } });
    // Another application's assignment is not this page's.
    cards.assign(7, 'site:another', 41, 'resume-1');
    expect((await cards.card({ v: 1, type: 'panel/job', tabId: 7 })).ok).toBe(true);
    expect(asked).toEqual([{ url: lookupAddressOf(ZOHO), includePostingText: false }]);
    cards.assign(7, engineKey(ZOHO), 42, 'resume-2');
    expect(await cards.card({ v: 1, type: 'panel/job', tabId: 7 })).toMatchObject({ ok: true,
      data: { tabId: 7, card: { state: 'answered' } } });
    expect(asked.at(-1)).toEqual({ url: lookupAddressOf(ZOHO), includePostingText: false, resumeId: 'resume-2',
      jobId: 42 });
    // Kept for that choice: answered from memory.
    await cards.card({ v: 1, type: 'panel/job', tabId: 7 });
    expect(asked).toHaveLength(2);
  });
});
