/*
 * 2026-12-11 (the content script's budget): a company page that is itself a posting of a platform TailorIT reads there
 * (adapters/site/own-posting.ts READ_AS_COMPANY_PAGES) is named to TailorIT by its posting's canonical address, which
 * the worker reads off the top frame's own address (frames.ts ownPostingOfPage) when its form-less hello names nothing;
 * the hello's answer says so (`named`), so the content script relays the page's card. Before, the site adapter named it
 * in the hello, which put TailorIT's whole address reader in every content script (scripts/check-build.mjs). Through
 * the real worker over WXT's fake browser and a fake TailorIT. Comeet's addresses (TailorIT's API 10, in the pulled
 * contract). Undo proof: make ownPostingOfPage answer null and the page's hello names nothing, so its card is none.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import type { AutofillLookupResponse } from '../contract/tailorit';
import { SITES_MATCH } from '../shared/hosts';
import { SITES_KEY } from './sites';
import { contentSender, goldens, pageSender, startTestWorker, tokenRecord, type TestWorker } from './worker.testkit';

const PAGE = 'https://www.comeet.com/jobs/port/59.004/account-executive---mid-market/aa.57a/?coref=1.10.r6';
const OWN = 'https://www.comeet.com/jobs/port/59.004/account-executive---mid-market/AA.57A';
const OTHER = 'https://www.comeet.com/jobs/port/59.004/sales-lead/BB.11B';
const LOOKUP = 'POST /api/autofill/lookup';
const golden = goldens.lookup as unknown as AutofillLookupResponse;

const top = (url: string) => contentSender({ url, tab: { id: 7, url }, frameId: 0, documentId: 'doc-co' });

let worker: TestWorker;

afterEach(() => {
  fakeBrowser.reset();
  vi.restoreAllMocks();
});

/** A connected worker with the career sites on; tab 7's top frame relays the worker's job/refresh as `page`. */
async function start(url: string) {
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  worker = await startTestWorker({ token: tokenRecord(), lookupOnLoad: true,
    before: async (fakes) => {
      fakes.granted.add(SITES_MATCH);
      await fakeBrowser.storage.local.set({ [SITES_KEY]: { sites: true } });
    } });
  const page = top(url);
  worker.fakes.frameAnswers = async (sent) => {
    const message = sent.message as { type?: string; action?: string };
    if (message.type === 'frame/ping') return { ok: true, data: { pong: true } };
    if (message.type !== 'job/refresh') return { ok: true, data: {} };
    const answer = (await worker.deliver({ v: 1, type: message.action === 'add' ? 'job/add' : 'job/lookup' }, page)) as {
      ok: boolean };
    return answer.ok ? { ok: true, data: {} } : answer;
  };
  expect(await worker.deliver({ v: 1, type: 'page/recognised', reason: 'job-posting' }, page)).toMatchObject({ ok: true });
  return page;
}

const hello = async (page: ReturnType<typeof top>, extra: Record<string, unknown> = {}) =>
  (await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false, ...extra }, page)) as {
    ok: boolean; data: Record<string, unknown> };
const entry = async () => (await fakeBrowser.storage.session.get('frames:7:0'))['frames:7:0'] as
  Record<string, unknown> | undefined;
const card = async () => ((await worker.deliver({ v: 1, type: 'panel/job', tabId: 7 }, pageSender())) as {
  data: { card: Record<string, unknown> | null } }).data.card;
const lookups = () => worker.tailorit.requests.filter((request) => `${request.method} ${request.path}` === LOOKUP)
  .map((request) => JSON.parse(request.body ?? '{}') as Record<string, unknown>);

describe('2026-12-11: a company page’s own posting, read by the worker', () => {
  it('is the top frame’s TailorIT address when its hello names none, its answer says so, and its card reads it',
    async () => {
      const page = await start(PAGE);
      const answer = await hello(page);
      expect(answer).toMatchObject({ ok: true, data: { named: true } });
      expect((await entry())?.tailoritUrl).toBe(OWN);
      worker.tailorit.reply(LOOKUP, { json: golden });
      expect(await card()).not.toBeNull();
      expect(lookups().map((body) => body.url)).toEqual([OWN]);
    });

  it('names nothing on a page whose own address names no posting', async () => {
    const page = await start('https://www.comeet.com/jobs/port/59.004');
    const answer = await hello(page);
    expect(answer.ok).toBe(true);
    expect(answer.data.named).toBeUndefined();
    expect((await entry())?.tailoritUrl).toBeUndefined();
  });

  it('reads none for a frame that shows a form of its own, which is named by its own address as before', async () => {
    const page = await start(PAGE);
    const answer = await hello(page, { hasForm: true });
    expect(answer.ok).toBe(true);
    expect(answer.data.named).toBeUndefined();
    expect((await entry())?.tailoritUrl).toBeUndefined();
  });

  it('refuses a posting the page names itself: the worker reads its own, and says nothing of it', async () => {
    const page = await start(PAGE);
    const answer = await hello(page, { tailoritAddress: OTHER });
    expect(answer.ok).toBe(true);
    expect(answer.data.named).toBeUndefined();
    expect((await entry())?.tailoritUrl).toBeUndefined();
  });
});
