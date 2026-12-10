/*
 * 2026-12-10 (wave 2 F4; the owner's D2: "every element filled and the application completed end to end with no
 * human, in every case, including background tabs and unfocused windows"; background FX3): in the real worker
 * (index.ts injectIntoJobTab), a queued job's tab that finished loading a page where, JOB_TAB_HELLO_WAIT_MS later, no
 * frame of ours said hello from a document still there (a company's own careers page the posting led to, which the
 * sentinel never reads while the tab is hidden) gets the content script injected by the worker (sites.ts
 * injectOpened), once per document; never a tab where a frame of ours said hello, a tab the queue or the agent does not
 * hold, or a private tab.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import type { QueueTabs } from '../platform/types';
import { CONTENT_SCRIPT_FILE, SITES_MATCH } from '../shared/hosts';
import { JOB_TAB_HELLO_WAIT_MS } from './index';
import { contentSender, pageSender, startTestWorker, tokenRecord, type TestWorker } from './worker.testkit';

const OPTIONS = pageSender('options.html');
const GREENHOUSE = 'https://job-boards.greenhouse.io/northwind/jobs/5512345002';
/** The company's own careers page the posting led to (it embeds the board). */
const COMPANY = 'https://careers.northwind.example/jobs?gh_jid=5512345002';
const ROW = { id: '7c1e4f2a-9b3d-4a6e-8f50-2d9c1b7e3a64', jobId: 1042, url: GREENHOUSE, company: 'Northwind',
  title: 'Senior Backend Engineer', location: 'Remote', active: true, state: 'queued', reason: null, source: 'manual',
  attempts: 0, aiGuesses: null, createdAt: '2026-11-10T08:00:00.000Z', startedAt: null, finishedAt: null,
  applyUrl: GREENHOUSE, run: null };
const QUEUED_TAB = 51;

let logs: MockInstance;
beforeEach(() => {
  logs = vi.spyOn(console, 'info').mockImplementation(() => undefined);
});
afterEach(() => logs.mockRestore());

/** The worker with the career sites on and one queued job opened in tab QUEUED_TAB, whose top document is now at
 *  `top` (the fake executeScript's reading). */
async function queuedAt(top: string): Promise<TestWorker> {
  const live = new Set<number>();
  const tabs: QueueTabs = {
    async open() {
      live.add(QUEUED_TAB);
      return QUEUED_TAB;
    },
    navigate: async (tabId) => live.has(tabId),
    focus: async (tabId) => live.has(tabId),
    state: async (tabId) => (live.has(tabId) ? 'background' : 'gone'),
    close: async (tabId) => void live.delete(tabId),
  };
  const worker = await startTestWorker({ token: tokenRecord(), queueTabs: tabs,
    before: (fakes) => void fakes.granted.add(SITES_MATCH) });
  worker.fakes.topDocument = () => ({ documentId: 'doc-top', url: top });
  worker.tailorit.reply('GET /api/autofill/agent/queue', { json: { items: [ROW], total: 1, limit: 100 } });
  worker.tailorit.reply(`POST /api/autofill/agent/${ROW.id}/opened`, { json: { item: { id: ROW.id, jobId: ROW.jobId,
    url: ROW.url, company: ROW.company, title: ROW.title, resumeId: null }, state: 'running', reason: null } });
  worker.tailorit.reply('GET /api/autofill/agent/next', { json: { item: null } });
  expect(await worker.deliver({ v: 1, type: 'queue/start' }, OPTIONS)).toMatchObject({ ok: true,
    data: { phase: 'running', opened: 1 } });
  return worker;
}

/** The tab's load completing (tabs.onUpdated status complete), then the hello wait run out on the worker's timers. */
async function loaded(worker: TestWorker, tabId: number, incognito = false): Promise<void> {
  const before = worker.timers.pending;
  await fakeBrowser.tabs.onUpdated.trigger(tabId, { status: 'complete' },
    { id: tabId, index: 0, windowId: 1, incognito, url: COMPANY } as never);
  // The ownership read first, then the wait (none for a tab that is not a job's).
  for (let turn = 0; turn < 30 && worker.timers.pending <= before; turn += 1) await new Promise((r) => setImmediate(r));
  worker.timers.advance(JOB_TAB_HELLO_WAIT_MS);
  for (let turn = 0; turn < 30; turn += 1) await new Promise((r) => setImmediate(r));
}

const contentInjections = (worker: TestWorker) => worker.fakes.injections
  .filter((injection) => injection.files.includes(CONTENT_SCRIPT_FILE));

describe("a job tab's content script, injected by the worker where none said hello (index.ts injectIntoJobTab)", () => {
  it("injects into the company page a queued job's tab loaded, once per document", async () => {
    const worker = await queuedAt(COMPANY);
    await loaded(worker, QUEUED_TAB);
    expect(contentInjections(worker)).toEqual([{ target: { tabId: QUEUED_TAB, documentIds: ['doc-top'] },
      files: [CONTENT_SCRIPT_FILE] }]);
    // Loaded again (its fragments, a frame): the same document, not again.
    await loaded(worker, QUEUED_TAB);
    expect(contentInjections(worker)).toHaveLength(1);
  });

  it('injects nothing where a frame of ours said hello from a document still in the tab', async () => {
    const worker = await queuedAt(COMPANY);
    expect(await worker.deliver({ v: 1, type: 'frame/hello', isTop: true, hasForm: false },
      contentSender({ url: GREENHOUSE, tab: { id: QUEUED_TAB, url: GREENHOUSE }, documentId: 'doc-top' })))
      .toMatchObject({ ok: true });
    await loaded(worker, QUEUED_TAB);
    expect(contentInjections(worker)).toEqual([]);
  });

  it('injects nothing into a tab the queue or the agent does not hold, or a private tab', async () => {
    const worker = await queuedAt(COMPANY);
    await loaded(worker, 77);
    await loaded(worker, QUEUED_TAB, true);
    expect(contentInjections(worker)).toEqual([]);
  });
});
