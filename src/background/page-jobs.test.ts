/*
 * 2026-12-06: "Add this job" on a page Autofill does not work on (page-jobs.ts): the page read on the person's click in
 * the tab's top document, the request TailorIT's from-page route takes, nothing sent for a page that names no job or an
 * address that is not https, and what TailorIT answered.
 */
import { describe, expect, it, vi } from 'vitest';
import { createRateLimit } from './locks';
import { createPageJobs, fromPageRequestOf, PAGE_JOB_LIMIT, type PageJob, type PageJobsDeps } from './page-jobs';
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
