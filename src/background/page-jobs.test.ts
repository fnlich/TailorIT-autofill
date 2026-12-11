/*
 * 2026-12-06: "Add this job" on a page Autofill does not work on (page-jobs.ts): the page read on the person's click in
 * the tab's top document, the request TailorIT's from-page route takes, nothing sent for a page that names no job or an
 * address that is not https, and what TailorIT answered.
 */
import { describe, expect, it, vi } from 'vitest';
import type { AutofillLookupResponse } from '../contract/tailorit';
import { createRateLimit } from './locks';
import {
  createDocumentAdd, createPageJobs, fromPageRequestOf, PAGE_JOB_LIMIT, type PageJob, type PageJobsDeps,
} from './page-jobs';
import type { ServerResult } from './server-client';

const PAGE: PageJob = { title: 'Senior Backend Engineer', company: 'Northwind', location: 'Austin, TX',
  description: 'Build the platform.' };
const URL_OF = 'https://careers.northwind.example/jobs/42';

function deps(over: Partial<PageJobsDeps> = {}, answer: PageJob | null = PAGE,
  sent: ServerResult<{ created: boolean; lookup: never }> = { ok: true, value: { created: true, lookup: undefined as never } }) {
  const addFromPage = vi.fn(async () => sent);
  const run = vi.fn(async () => answer);
  const built: PageJobsDeps = {
    server: { addFromPage } as unknown as PageJobsDeps['server'],
    scripting: { run },
    topDocument: async () => ({ documentId: 'doc-1', url: URL_OF }),
    connected: async () => true,
    limit: createRateLimit(PAGE_JOB_LIMIT.count, PAGE_JOB_LIMIT.windowMs, () => 0),
    ...over,
  };
  return { built, addFromPage, run };
}

const ask = (built: PageJobsDeps) => createPageJobs(built)({ v: 1, type: 'panel/addFromPage', tabId: 7 });

describe('"Add this job" from a page (2026-12-06)', () => {
  it('reads the top document Chrome names, and sends its job to TailorIT: added, or saved when it had it', async () => {
    const { built, addFromPage, run } = deps();
    expect(await ask(built)).toEqual({ ok: true, data: { outcome: 'added' } });
    expect(run).toHaveBeenCalledWith(7, { frameId: 0, documentId: 'doc-1' }, expect.any(Function),
      [{ title: 300, company: 200, location: 300, description: 20_000 }]);
    expect(addFromPage).toHaveBeenCalledWith({ url: URL_OF, title: PAGE.title, company: PAGE.company,
      location: PAGE.location, description: PAGE.description });
    const had = deps({}, PAGE, { ok: true, value: { created: false, lookup: undefined as never } });
    expect(await ask(had.built)).toEqual({ ok: true, data: { outcome: 'saved' } });
  });

  it('sends nothing for a page that names no title, company or text, nor for an address that is not https', async () => {
    for (const page of [{ ...PAGE, company: '' }, { ...PAGE, title: ' ' }, { ...PAGE, description: '' }]) {
      const { built, addFromPage } = deps({}, page);
      expect(await ask(built)).toEqual({ ok: true, data: { outcome: 'unreadable' } });
      expect(addFromPage).not.toHaveBeenCalled();
    }
    const refused = deps({ topDocument: async () => null });
    expect(await ask(refused.built)).toEqual({ ok: true, data: { outcome: 'unreadable' } });
    const broken = deps({}, 'not a page' as unknown as PageJob);
    expect(await ask(broken.built)).toEqual({ ok: true, data: { outcome: 'unreadable' } });
    const plain = deps({ topDocument: async () => ({ documentId: 'doc-1', url: 'http://jobs.example/1' }) });
    expect(await ask(plain.built)).toEqual({ ok: true, data: { outcome: 'unsupported' } });
    expect(plain.run).not.toHaveBeenCalled();
  });

  it('says not connected, rate limited, and what a refusal of TailorIT means', async () => {
    expect(await ask(deps({ connected: async () => false }).built)).toEqual({ ok: true, data: { outcome: 'not-connected' } });
    const { built } = deps();
    for (let n = 0; n < PAGE_JOB_LIMIT.count; n += 1) await ask(built);
    expect(await ask(built)).toEqual({ ok: true, data: { outcome: 'rate-limited' } });
    const forbidden = deps({}, PAGE, { ok: false, failure: 'forbidden', status: 403 } as never);
    expect(await ask(forbidden.built)).toEqual({ ok: true, data: { outcome: 'not-allowed' } });
    const unsupported = deps({}, PAGE, { ok: false, failure: 'bad-request', status: 400, code: 'unsupported' } as never);
    expect(await ask(unsupported.built)).toEqual({ ok: true, data: { outcome: 'unsupported' } });
  });

  it('cuts each text to TailorIT\'s cap at a word, and leaves an empty location out', () => {
    const long = 'word '.repeat(100);
    const request = fromPageRequestOf(URL_OF, { ...PAGE, title: long, location: '' })!;
    expect(request.title.length).toBeLessThanOrEqual(300);
    expect(request).not.toHaveProperty('location');
  });
});

// 2026-12-10 (the audit's G-NO-ADD-UNREADABLE, D6): the job card's own Add, where TailorIT cannot add the job by its
// link, reads the card's own document (its frame's, or a frameless page's top document) and sends that document's
// address; the lookup TailorIT answers goes back to the card (job-cards.ts keeps it).
describe("the job card's add from what one document shows (2026-12-10)", () => {
  const LOOKUP = { job: { id: 1 } } as unknown as AutofillLookupResponse;
  const FRAME = 'https://recruiting.paylocity.com/Recruiting/Jobs/Details/12345';

  it('reads the document the card names, and answers the outcome with the lookup TailorIT gave', async () => {
    const { built, addFromPage, run } = deps({}, PAGE,
      { ok: true, value: { created: false, lookup: LOOKUP as never } });
    const add = createDocumentAdd(built);
    expect(await add(7, { frameId: 3, documentId: 'doc-3' }, FRAME)).toEqual({ outcome: 'saved', lookup: LOOKUP });
    expect(run).toHaveBeenCalledWith(7, { frameId: 3, documentId: 'doc-3' }, expect.any(Function),
      [{ title: 300, company: 200, location: 300, description: 20_000 }]);
    // 2026-12-11 (the review's A-4): by the address every lookup names the page by (its application's, Paylocity's).
    expect(addFromPage).toHaveBeenCalledWith({ url: 'https://recruiting.paylocity.com/Recruiting/Jobs/Apply/12345',
      title: PAGE.title, company: PAGE.company, location: PAGE.location, description: PAGE.description });
    const added = deps();
    expect(await createDocumentAdd(added.built)(7, { frameId: 0 }, FRAME)).toEqual({ outcome: 'added', lookup: null });
  });

  it('sends nothing for an address that is not https or a page that names no job, and holds to its limit', async () => {
    const plain = deps();
    expect(await createDocumentAdd(plain.built)(7, { frameId: 0 }, 'http://jobs.example/1'))
      .toEqual({ outcome: 'unsupported', lookup: null });
    expect(plain.run).not.toHaveBeenCalled();
    const empty = deps({}, { ...PAGE, company: '' });
    expect(await createDocumentAdd(empty.built)(7, { frameId: 0 }, FRAME))
      .toEqual({ outcome: 'unreadable', lookup: null });
    expect(empty.addFromPage).not.toHaveBeenCalled();
    const forbidden = deps({}, PAGE, { ok: false, failure: 'forbidden', status: 403 } as never);
    expect(await createDocumentAdd(forbidden.built)(7, { frameId: 0 }, FRAME))
      .toEqual({ outcome: 'not-allowed', lookup: null });
    const { built, addFromPage } = deps();
    const add = createDocumentAdd(built);
    for (let n = 0; n < PAGE_JOB_LIMIT.count; n += 1) await add(7, { frameId: 0 }, FRAME);
    expect(await add(7, { frameId: 0 }, FRAME)).toEqual({ outcome: 'rate-limited', lookup: null });
    expect(addFromPage).toHaveBeenCalledTimes(PAGE_JOB_LIMIT.count);
    // Another tab has its own.
    expect(await add(8, { frameId: 0 }, FRAME)).toEqual({ outcome: 'added', lookup: null });
  });

  // The review of 2026-12-11 (A-4): the card's add sends the document's address as every lookup names it, never the
  // page's session or query token; Add this job sends the page's address as it is, as its contract says (TailorIT keeps
  // the parameter that names its job, a company page's ?id=). Undo proof: send `url` as it is in createDocumentAdd and
  // the sessions go to TailorIT.
  it('sends the address the card looks the job up by, never a session of the page', async () => {
    const cases: [string, string][] = [
      ['https://career4.sapsf.com/career?career_ns=job_listing&company=ACME&career_job_req_id=12345&_s.crb=SECRET',
        'https://career4.sapsf.com/career?career_ns=job_listing&company=ACME&career_job_req_id=12345'],
      ['https://myjobs.adp.com/acme/cx/job-details?reqId=123&token=SECRET',
        'https://myjobs.adp.com/acme/cx/job-details?reqId=123'],
      ['https://secure.saashr.com/ta/6123.careers?ApplyToJob=123&ActiveSessionId=SECRET&sft=SECRET',
        'https://secure.saashr.com/ta/6123.careers'],
      ['https://careers.acme.com/job?id=123&session=SECRET', 'https://careers.acme.com/job'],
    ];
    for (const [shown, named] of cases) {
      const { built, addFromPage } = deps();
      expect((await createDocumentAdd(built)(7, { frameId: 0 }, shown)).outcome).toBe('added');
      expect(addFromPage).toHaveBeenCalledWith(expect.objectContaining({ url: named }));
      expect(JSON.stringify(addFromPage.mock.calls)).not.toContain('SECRET');
    }
    const board = 'https://careers.acme.com/job?id=123';
    const { built, addFromPage } = deps({ topDocument: async () => ({ documentId: 'doc-1', url: board }) });
    await ask(built);
    expect(addFromPage).toHaveBeenCalledWith(expect.objectContaining({ url: board }));
  });
});
