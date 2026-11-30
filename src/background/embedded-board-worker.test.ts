/*
 * v3.9 X1-X3 (TailorIT's v3.9 plan; the owner's request of 2026-11-27: "extension should report embedded link (not full
 * career link) to server") through the real worker (index.ts, frames.ts, job-cards.ts, closed-reports.ts,
 * server-client.ts) over WXT's fake browser and a fake TailorIT: a company page the sentinel recognised, whose top frame
 * names the posting of the Greenhouse or Ashby board it embeds (the site adapter's tailoritAddress), is TailorIT's by
 * that posting's own link in every report its card makes (the lookup, Add, Report as closed), never by the company
 * page's address; the worker takes only that link's one form (no embed's token or validityToken); the page is never
 * looked up as it loads (P3); the board's own frame, once it shows its form, names the same posting (as before); and a
 * resume chosen on such a card keeps it. Autofill API 9 is unchanged: the `url` field carries the board's link.
 * Made-up companies, boards and ids.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import type { AutofillLookupResponse } from '../contract/tailorit';
import { SITES_MATCH } from '../shared/hosts';
import { SITES_KEY } from './sites';
import { contentSender, goldens, pageSender, startTestWorker, tokenRecord, type TestWorker } from './worker.testkit';

const COMPANY = 'https://www.brindlewood-labs.example/job/4100000001/?gh_jid=4100000001&utm_source=mail';
const BOARD = 'https://job-boards.greenhouse.io/brindlewood/jobs/4100000001';
const EMBED = 'https://job-boards.greenhouse.io/embed/job_app?for=brindlewood&validityToken=bWFkZS11cC10b2tlbg&token=4100000001';
const ASHBY = 'https://jobs.ashbyhq.com/orchardvale/3f2a9c10-5b7d-4e21-9a08-6c4d2e1f7b35';
const LOOKUP = 'POST /api/autofill/lookup';
const ADD = 'POST /api/autofill/jobs';
const CLOSED = 'POST /api/autofill/jobs/1042/closed';
const golden = goldens.lookup as unknown as AutofillLookupResponse;

/** The company page's top frame (the injected content script's), and the board's own frame inside it. */
const top = (url = COMPANY) => contentSender({ url, tab: { id: 7, url }, frameId: 0, documentId: 'doc-co' });
const boardFrame = contentSender({ url: EMBED, tab: { id: 7, url: COMPANY }, frameId: 3, documentId: 'doc-gh' });

let worker: TestWorker;

afterEach(() => {
  fakeBrowser.reset();
  vi.restoreAllMocks();
});

/** A connected worker with the career sites on, whose tab 7 shows the company page the sentinel recognised by its
 *  JobPosting, its top frame naming `named` in its form-less hello; each frame relays the worker's job/refresh. */
async function onCompanyPage(named: string | undefined, options: { closedCheck?: boolean; url?: string } = {}) {
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  worker = await startTestWorker({ token: tokenRecord(), lookupOnLoad: true, closedCheck: options.closedCheck === true,
    before: async (fakes) => {
      fakes.granted.add(SITES_MATCH);
      await fakeBrowser.storage.local.set({ [SITES_KEY]: { sites: true } });
    } });
  const page = top(options.url);
  // Each frame relays from its hello on (a lookup as the page loads would be relayed too).
  worker.fakes.frameAnswers = async (sent) => {
    const message = sent.message as { type?: string; action?: string };
    if (message.type === 'frame/ping') return { ok: true, data: { pong: true } };
    if (message.type !== 'job/refresh') return { ok: true, data: {} };
    const from = sent.options?.frameId === 3 ? boardFrame : page;
    const answer = (await worker.deliver({ v: 1, type: message.action === 'add' ? 'job/add' : 'job/lookup' }, from)) as {
      ok: boolean };
    return answer.ok ? { ok: true, data: {} } : answer;
  };
  worker.tailorit.reply(CLOSED, { json: { outcome: 'queued' } });
  expect(await worker.deliver({ v: 1, type: 'page/recognised', reason: 'job-posting' }, page)).toMatchObject({ ok: true });
  expect(await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false,
    ...(named === undefined ? {} : { tailoritAddress: named }) }, page)).toMatchObject({ ok: true });
  return page;
}

const settle = async () => {
  for (let tick = 0; tick < 20; tick += 1) await new Promise((resolve) => setImmediate(resolve));
};
const card = async () => ((await worker.deliver({ v: 1, type: 'panel/job', tabId: 7 }, pageSender())) as {
  data: { card: Record<string, unknown> | null } }).data.card;
const bodies = (route: string) => worker.tailorit.requests.filter((request) => `${request.method} ${request.path}` === route)
  .map((request) => JSON.parse(request.body ?? '{}') as Record<string, unknown>);
const entry = async (frameId = 0) => (await fakeBrowser.storage.session.get(`frames:7:${frameId}`))[`frames:7:${frameId}`] as
  Record<string, unknown> | undefined;
/** Everything the worker sent TailorIT, as text. */
const sentText = () => JSON.stringify(worker.tailorit.requests.map((request) => [request.url, request.body]));

describe('v3.9 X1-X2: a company page embedding a board is TailorIT’s by the board’s posting link', () => {
  it('keeps the checked link on its top frame, a posting card frame, and looks nothing up as the page loads (P3)', async () => {
    await onCompanyPage(BOARD);
    expect(await entry()).toMatchObject({ platform: 'site', hasForm: false, posting: true, tailoritUrl: BOARD });
    await settle();
    expect(worker.tailorit.count(LOOKUP)).toBe(0);
    // The page shows the posting's card (no form yet: the board's frame has not drawn it).
    expect(await worker.deliver({ v: 1, type: 'panel/reports', tabId: 7 }, pageSender()))
      .toMatchObject({ ok: true, data: { page: { support: 'no-form', platform: 'site', posting: true } } });
  });

  it('asks TailorIT with the board’s link for the card and Add, never the company page’s address', async () => {
    await onCompanyPage(BOARD);
    worker.tailorit.reply(LOOKUP, { json: { ...golden, job: null, application: null, match: null } }, { once: true });
    expect(await card()).toMatchObject({ state: 'answered', job: null, addable: true });
    worker.tailorit.reply(ADD, { json: { created: true, lookup: golden } });
    expect(await worker.deliver({ v: 1, type: 'panel/addJob', tabId: 7 }, pageSender()))
      .toEqual({ ok: true, data: { outcome: 'added' } });
    expect(bodies(LOOKUP).map((body) => body.url)).toEqual([BOARD]);
    expect(bodies(ADD)).toEqual([{ url: BOARD }]);
    expect(sentText()).not.toMatch(/brindlewood-labs|gh_jid|validityToken|token=|utm_source/);
  });

  it('names an Ashby board’s posting alike', async () => {
    await onCompanyPage(ASHBY, { url: 'https://careers.orchardvale.example/open-roles?ashby_jid=3f2a9c10-5b7d-4e21-9a08-6c4d2e1f7b35' });
    expect(await card()).toMatchObject({ state: 'answered', addable: true });
    expect(bodies(LOOKUP).map((body) => body.url)).toEqual([ASHBY]);
  });

  it('reports the posting closed by the board’s link (Report as closed)', async () => {
    await onCompanyPage(BOARD, { closedCheck: true });
    expect(await card()).toMatchObject({ state: 'answered', reportable: true });
    expect(await worker.deliver({ v: 1, type: 'panel/reportClosed', tabId: 7 }, pageSender()))
      .toEqual({ ok: true, data: { outcome: 'reported' } });
    expect(bodies(CLOSED)).toEqual([expect.objectContaining({ url: BOARD, signal: 'person', via: 'person' })]);
  });

  it('keeps the card when the person chooses another resume on it (read under the frame’s own application)', async () => {
    await onCompanyPage(BOARD);
    expect(await card()).toMatchObject({ state: 'answered' });
    const other = goldens.resumes.items[1]!.id;
    expect(await worker.deliver({ v: 1, type: 'panel/setResume', tabId: 7, resumeId: other }, pageSender()))
      .toEqual({ ok: true, data: {} });
    expect(await card()).toMatchObject({ state: 'answered' });
    expect(bodies(LOOKUP).at(-1)).toEqual({ url: BOARD, includePostingText: false, resumeId: other });
  });

  // v3.9.2 (TailorIT's plan E5-e): TailorIT reads Greenhouse's EU boards now (its posting patterns name their hosts), so
  // the card offers Add for an EU board's posting too, and sends its EU link as is (it was "no Add" before).
  it('keeps the EU host, and offers Add for it now that TailorIT reads EU boards (v3.9.2)', async () => {
    const eu = 'https://job-boards.eu.greenhouse.io/brindlewood/jobs/4100000001';
    await onCompanyPage(eu);
    worker.tailorit.reply(LOOKUP, { json: { ...golden, job: null, application: null, match: null } }, { once: true });
    expect(await card()).toMatchObject({ state: 'answered', addable: true });
    worker.tailorit.reply(ADD, { json: { created: true, lookup: golden } });
    expect(await worker.deliver({ v: 1, type: 'panel/addJob', tabId: 7 }, pageSender()))
      .toEqual({ ok: true, data: { outcome: 'added' } });
    expect(bodies(LOOKUP).map((body) => body.url)).toEqual([eu]);
    expect(bodies(ADD)).toEqual([{ url: eu }]);
  });

  it('refuses an embed’s own address or another platform’s: the page is no card frame, and nothing is asked', async () => {
    for (const named of [EMBED, 'https://boards.greenhouse.io/brindlewood/jobs/4100000001',
      'https://jobs.lever.co/brindlewood/3f2a9c10-5b7d-4e21-9a08-6c4d2e1f7b35']) {
      await onCompanyPage(named);
      expect((await entry())?.tailoritUrl, named).toBeUndefined();
      expect((await entry())?.posting, named).toBeUndefined();
      expect(await card(), named).toBeNull();
      expect(worker.tailorit.count(LOOKUP), named).toBe(0);
    }
    // Today's page: no posting named, so no card until the board's frame shows its form.
    await onCompanyPage(undefined);
    expect(await card()).toBeNull();
  });

  it('takes the board’s own frame as the card frame once it shows its form: the same posting, its validityToken dropped', async () => {
    await onCompanyPage(BOARD);
    expect(await worker.deliver({ v: 1, type: 'frame/hello', isTop: false, hasForm: true }, boardFrame))
      .toMatchObject({ ok: true });
    // The board's page is looked up as it loads (an ATS page), by the posting's canonical address.
    await vi.waitFor(() => expect(worker.tailorit.count(LOOKUP)).toBe(1));
    expect(await card()).toMatchObject({ state: 'answered' });
    worker.tailorit.reply(ADD, { json: { created: false, lookup: golden } });
    expect(await worker.deliver({ v: 1, type: 'panel/addJob', tabId: 7 }, pageSender()))
      .toEqual({ ok: true, data: { outcome: 'saved' } });
    expect(bodies(LOOKUP).map((body) => body.url)).toEqual([BOARD]);
    // v3.9.1 FIX-EXT (D1): Add from the board's own frame names the page TailorIT's posting patterns name (the embed's
    // form) by the pattern's address, its `for` and `token` (the board and the posting's id) alone, as TailorIT's
    // posting-links.json writes it; before, the board's posting link. Its validityToken still never goes.
    expect(bodies(ADD)).toEqual([{ url: 'https://job-boards.greenhouse.io/embed/job_app?for=brindlewood&token=4100000001' }]);
    expect(sentText()).not.toMatch(/brindlewood-labs|validityToken|bWFkZS11cC10b2tlbg/);
  });
});

/*
 * v3.9 FIX-EXT (the v3.9 ext review's M1; its probe, turned into these tests): the company page names TailorIT another
 * posting of its board without leaving its document (the embed's frame moves to another posting: the same document and
 * navigation; or the page's own pushState to another ?gh_jid=: the same origin and path, so the same application). The
 * card, the side panel's page key, the closed check and Report as closed follow the posting named now, never the first.
 */
describe('v3.9 FIX-EXT (ext-M1): the company page names another posting in the same document', () => {
  const PAGE1 = 'https://www.brindlewood-labs.example/careers/?gh_jid=4100000001';
  const PAGE2 = 'https://www.brindlewood-labs.example/careers/?gh_jid=4100000002';
  const BOARD2 = 'https://job-boards.greenhouse.io/brindlewood/jobs/4100000002';
  const CLOSED2 = 'POST /api/autofill/jobs/1043/closed';
  const second = { ...golden, job: { ...golden.job!, id: 1043, title: 'Staff Platform Engineer' } };
  const lookups = () => bodies(LOOKUP).map((body) => body.url);
  const pageKey = async () => ((await worker.deliver({ v: 1, type: 'panel/reports', tabId: 7 }, pageSender())) as {
    data: { page: { formKey: string | null } } }).data.page.formKey;

  /** The page at PAGE1 naming BOARD (the board's first posting), its card read; `move` names the page's address now
   *  (each relay through the top frame then comes from it). */
  async function readFirst(options: { closedCheck?: boolean } = {}) {
    let current = top(PAGE1);
    await onCompanyPage(BOARD, { url: PAGE1, ...options });
    worker.fakes.frameAnswers = async (sent) => {
      const message = sent.message as { type?: string; action?: string };
      if (message.type === 'frame/ping') return { ok: true, data: { pong: true } };
      if (message.type !== 'job/refresh') return { ok: true, data: {} };
      const answer = (await worker.deliver({ v: 1, type: message.action === 'add' ? 'job/add' : 'job/lookup' }, current)) as {
        ok: boolean };
      return answer.ok ? { ok: true, data: {} } : answer;
    };
    // The first lookup answers the first posting's job, every later one the second's.
    worker.tailorit.reply(LOOKUP, { json: second });
    worker.tailorit.reply(LOOKUP, { json: golden }, { once: true });
    expect(await card()).toMatchObject({ state: 'answered', job: { title: 'Senior Backend Engineer' } });
    expect(lookups()).toEqual([BOARD]);
    return { move: (url: string) => (current = top(url)) };
  }

  it('the embed’s frame moves (the same document and navigation): the card is read again for the new posting', async () => {
    await readFirst();
    const before = await pageKey();
    expect(await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false, tailoritAddress: BOARD2 }, top(PAGE1)))
      .toMatchObject({ ok: true });
    // The side panel's read key moves (by a hash: never the address), so it asks for the card again.
    const after = await pageKey();
    expect(after).not.toBe(before);
    expect(after).not.toMatch(/greenhouse|brindlewood|4100000002/);
    expect(await card()).toMatchObject({ state: 'answered', job: { title: 'Staff Platform Engineer' } });
    expect(lookups()).toEqual([BOARD, BOARD2]);
    // The same posting named again keeps its card and its key.
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false, tailoritAddress: BOARD2 }, top(PAGE1));
    expect(await pageKey()).toBe(after);
    expect(await card()).toMatchObject({ job: { title: 'Staff Platform Engineer' } });
    expect(lookups()).toEqual([BOARD, BOARD2]);
  });

  it('the page’s own pushState to another gh_jid (navigation 1, the same application): the card is read again', async () => {
    const page = await readFirst();
    expect(await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false, nav: 1, tailoritAddress: BOARD2 },
      page.move(PAGE2))).toMatchObject({ ok: true });
    expect(await card()).toMatchObject({ state: 'answered', job: { title: 'Staff Platform Engineer' } });
    expect(lookups()).toEqual([BOARD, BOARD2]);
  });

  it('Report as closed after the move names the new posting’s job and link, and the closed check looks for it', async () => {
    const page = await readFirst({ closedCheck: true });
    worker.tailorit.reply(CLOSED2, { json: { outcome: 'queued' } });
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false, nav: 1, tailoritAddress: BOARD2 },
      page.move(PAGE2));
    expect(await card()).toMatchObject({ state: 'answered', job: { title: 'Staff Platform Engineer' }, reportable: true });
    expect(await worker.deliver({ v: 1, type: 'panel/reportClosed', tabId: 7 }, pageSender()))
      .toEqual({ ok: true, data: { outcome: 'reported' } });
    expect(worker.tailorit.count(CLOSED)).toBe(0);
    expect(bodies(CLOSED2)).toEqual([expect.objectContaining({ url: BOARD2, signal: 'person', via: 'person' })]);
  });

  it('the job and the resume chosen for the first posting go with it', async () => {
    await readFirst();
    worker.tailorit.reply('GET /api/autofill/jobs/search', { json: { items: [
      { jobId: 1077, title: 'Backend Engineer, Payments', company: 'Northwind', location: '' }] } });
    await worker.deliver({ v: 1, type: 'panel/jobSearch', tabId: 7, query: 'payments' }, pageSender());
    expect(await worker.deliver({ v: 1, type: 'panel/chooseJob', tabId: 7, ref: 'j0' }, pageSender()))
      .toEqual({ ok: true, data: {} });
    const other = goldens.resumes.items[1]!.id;
    await worker.deliver({ v: 1, type: 'panel/setResume', tabId: 7, resumeId: other }, pageSender());
    await card();
    expect(bodies(LOOKUP).at(-1)).toMatchObject({ url: BOARD, jobId: 1077, resumeId: other });
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false, tailoritAddress: BOARD2 }, top(PAGE1));
    await card();
    expect(bodies(LOOKUP).at(-1)).toEqual({ url: BOARD2, includePostingText: false });
  });

  it('the page naming no posting any more shows no card; naming one again reads it afresh', async () => {
    await readFirst();
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false }, top(PAGE1));
    expect(await card()).toBeNull();
    await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false, tailoritAddress: BOARD }, top(PAGE1));
    expect(await card()).toMatchObject({ state: 'answered' });
    expect(lookups()).toEqual([BOARD, BOARD]);
  });
});
