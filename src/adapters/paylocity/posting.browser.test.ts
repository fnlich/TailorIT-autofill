/*
 * 2026-12-06 (the owner: "Apply is not working on paylocity"): Paylocity's posting page, /Recruiting/Jobs/Details/<id>,
 * on the public capture of that day (fixtures/paylocity/details-ochin). Before, no adapter read the address, so its page
 * said no hello and Autofill handed it to the engine, whose filler found no form there and pressed nothing. Now:
 * - the address is the posting of /Recruiting/Jobs/Apply/<id> (url.ts), under that application's key;
 * - the page shows no application, its description is the posting's text, and of its three Apply links the one shown is
 *   the entry, never pressed by a run (config.ts posting);
 * - in the content runtime the page says hello with no form, offers the entry, and run/start presses that Apply once.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import detailsHtml from '../../../fixtures/paylocity/details-ochin.html?raw';
import detailsRoutes from '../../../fixtures/paylocity/details-ochin.routes.json';
import { openAt, runtimeAt, servedAdapter, sourceOf, wallsOf } from '../../content/apply.testkit';
import { testVocab } from '../../content/content.testkit';
import type { ContentRuntime } from '../../content/runtime';
import { loadFixture, removeFixtures } from '../../dom/fixture.testkit';
import { configuredAdapter } from '../configured';
import { adaptersFor, applicationOf } from '../index';
import { SNAPSHOT_VIEWPORT } from '../test/expectations.testkit';
import { PAYLOCITY_CONFIG, paylocityAdapter } from './index';
import { parsePaylocityUrl } from './url';

const DETAILS = 'https://recruiting.paylocity.com/Recruiting/Jobs/Details/4709025';
const APPLY = 'https://recruiting.paylocity.com/Recruiting/Jobs/Apply/4709025';
const ENTRY = 'a.apply-link-marker';

const runtimes: ContentRuntime[] = [];
beforeAll(() => {
  testVocab();
});
afterEach(() => {
  for (const runtime of runtimes.splice(0)) runtime.stop();
  removeFixtures(document);
});

describe("Paylocity's posting page (2026-12-06)", () => {
  it('is the capture of the posting, read as the posting of its application, under that application\'s key', () => {
    expect(sourceOf(detailsHtml)).toBe(DETAILS);
    expect(Object.keys(detailsRoutes)).toEqual([DETAILS]);
    expect(parsePaylocityUrl(new URL(DETAILS))).toEqual({ platform: 'paylocity', board: null, jobId: '4709025',
      page: 'posting', applicationUrl: APPLY });
    expect(parsePaylocityUrl(new URL(`${DETAILS.toLowerCase()}/?x=1`))?.page).toBe('posting');
    expect(applicationOf(new URL(DETAILS))?.applicationKey).toBe(applicationOf(new URL(APPLY))?.applicationKey);
    expect(adaptersFor(new URL(DETAILS))[0]).toBe(paylocityAdapter);
  });

  it('shows no application; its text is the description, and its shown Apply is the entry, never a run\'s', async () => {
    const page = await loadFixture(document, detailsHtml, SNAPSHOT_VIEWPORT);
    expect(paylocityAdapter.detect(page.doc)?.formRoot ?? null).toBeNull();
    expect(paylocityAdapter.postingText?.(page.doc)?.matches('div.job-preview-details')).toBe(true);
    // Three links to the application, one shown at this width: the header's.
    expect(page.doc.querySelectorAll(ENTRY)).toHaveLength(3);
    const entry = paylocityAdapter.entryControl?.(page.doc);
    expect(entry?.matches(ENTRY)).toBe(true);
    expect(entry?.closest('[data-automation-id="btnPublicApply"]')).not.toBeNull();
    expect(entry?.textContent?.trim()).toBe('Apply');
    expect((entry as HTMLAnchorElement).href).toBe(APPLY);
    expect(paylocityAdapter.entryNeverPressed).toBe(true);
    expect(paylocityAdapter.neverPress?.(page.doc.body)).toEqual(expect.arrayContaining([...page.doc.querySelectorAll(ENTRY)]));
    // The rule undone: no entry, no text.
    const { posting: _undone, ...rest } = PAYLOCITY_CONFIG;
    expect(configuredAdapter(rest).entryControl?.(page.doc)).toBeNull();
    expect(configuredAdapter(rest).postingText?.(page.doc)).toBeNull();
  });

  it('a narrow window shows the mobile Apply instead, and that one is the entry', async () => {
    const page = await loadFixture(document, detailsHtml, { width: 480, height: 900 });
    const entry = paylocityAdapter.entryControl?.(page.doc);
    expect(entry?.matches(ENTRY)).toBe(true);
    expect(entry?.closest('[data-automation-id="btnPublicApply"]')).toBeNull();
  });

  it('says hello with no form, offers the entry, and run/start presses the shown Apply once', async () => {
    const { doc, clicks } = await openAt(detailsHtml, DETAILS);
    const pressed: string[] = [];
    doc.addEventListener('click', (event) => {
      const link = (event.target as Element).closest('a');
      pressed.push(link?.closest('[data-automation-id]')?.getAttribute('data-automation-id') ?? link?.className ?? '?');
    }, true);
    const adapters = (url: URL) => adaptersFor(url, doc).map((adapter) => servedAdapter(adapter, DETAILS));
    expect(adapters(new URL(DETAILS))[0]?.id).toBe('paylocity');
    const { worker, runtime } = await runtimeAt(doc, DETAILS, adapters);
    runtimes.push(runtime);
    await vi.waitFor(() => expect(worker.of('frame/hello').length).toBeGreaterThan(0), { timeout: 10_000 });
    expect(worker.of('frame/hello')[0]).toMatchObject({ hasForm: false });
    await vi.waitFor(() => expect(wallsOf(worker).at(-1)).toMatchObject({ entry: true }), { timeout: 10_000 });
    await worker.platform.deliver({ v: 1, type: 'run/start', dryRun: false });
    await vi.waitFor(() => expect(pressed).toEqual(['btnPublicApply']), { timeout: 10_000 });
    expect(clicks).toHaveLength(1);
  }, 45_000);
});
