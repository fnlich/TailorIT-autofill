/*
 * 2026-12-10 (the audit's S2-02 (b)): a Submit of ours that nothing confirmed within the wait never advises submitting
 * again where the site's success can only be read from a sign the extension cannot read (a rule of the network alone
 * with no watcher, or no rule): the review says to check the page instead (submit-unread).
 * - successUnreadOf (submitted.ts): a platform's own signs, its adapter's, a watched network sign (Oracle's, BrassRing's
 *   on its hosts) or the engine's rules that read the page each read the success; a company's own page with no engine,
 *   or a frame whose engine rules read the network alone, does not.
 * - The runtime: a press of ours on a company's page that draws nothing ends with submit-unread, never
 *   submit-unconfirmed; Greenhouse's own page still says submit-unconfirmed (press.browser.test.ts).
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi, type MockInstance } from 'vitest';
import { greenhouseAdapter } from '../adapters/greenhouse';
import type { Adapter } from '../adapters/types';
import { ultiproAdapter } from '../adapters/ultipro';
import { DEFAULT_SETTINGS } from '../core/types/settings';
import { loadFixture, removeFixtures } from '../dom/fixture.testkit';
import { deadline } from '../dom/time';
import { createFakeWorker, testVocab } from './content.testkit';
import { startContentRuntime, type ContentRuntime } from './runtime';
import { netWatchedOf, successUnreadOf } from './submitted';

const SITE = 'https://careers.example.org/apply/s2-02-unread';
const BRASSRING = 'https://sjobs.brassring.com/TGnewUI/Search/Home/HomeWithPreLoad?partnerid=25678&siteid=5275'
  + '&PageType=JobDetails&jobid=4321';

/** A Greenhouse-shaped form whose Submit draws nothing (a company's page that confirms by a sign the extension cannot
 *  read, or by none). */
function quietPage(): string {
  return `<!doctype html><html><head><title>Apply: Engineer at Northwind</title></head><body>
  <main class="main"><h1>Engineer</h1>
  <form id="application-form" class="application--form">
    <div class="field-wrapper"><label for="first_name">First Name<span>*</span></label>
      <input id="first_name" name="first_name" type="text" aria-required="true"></div>
    <div class="field-wrapper"><label for="last_name">Last Name<span>*</span></label>
      <input id="last_name" name="last_name" type="text" aria-required="true" value="Rivera"></div>
    <div class="application--submit"><button id="submit" class="btn btn--pill" type="submit">Submit application</button></div>
  </form></main>
  <script>
    document.getElementById('application-form').addEventListener('submit', (event) => event.preventDefault());
  </script></body></html>`;
}

describe('successUnreadOf: whether a Submit’s success can only be read from a sign the extension cannot read', () => {
  const plain: Adapter = { ...greenhouseAdapter };
  const signs: Adapter = { ...greenhouseAdapter, successSigns: () => [] };
  const after: Adapter = { ...greenhouseAdapter, confirmationAfter: () => false };

  it('reads a platform’s own signs, its adapter’s, a watched network sign and the engine’s page rules', () => {
    expect(successUnreadOf('greenhouse', plain, 'https://job-boards.greenhouse.io/x/jobs/1', null, true)).toBe(false);
    expect(successUnreadOf('workday', plain, 'https://acme.wd5.myworkdayjobs.com/x', false, true)).toBe(false);
    expect(successUnreadOf('oracle', plain, 'https://elhr.fa.us2.oraclecloud.com/hcmUI/x', false, true)).toBe(false);
    expect(successUnreadOf('site', signs, SITE, null, true)).toBe(false);
    expect(successUnreadOf('site', after, SITE, false, true)).toBe(false);
    expect(successUnreadOf('site', plain, BRASSRING, false, true)).toBe(false);
    expect(successUnreadOf('site', plain, SITE, true, true)).toBe(false);
    // UltiPro's engine rules name no success; its page after submitting is its adapter's (confirmationAfter).
    expect(successUnreadOf('ultipro', ultiproAdapter, 'https://recruiting2.ultipro.com/ACM1000ACME/JobBoard/x', false,
      true)).toBe(false);
  });

  it('reads nothing on a company’s page with no engine, nor where the engine’s rules read the network alone', () => {
    expect(successUnreadOf('site', plain, SITE, null, true)).toBe(true);
    expect(successUnreadOf('site', plain, SITE, false, true)).toBe(true);
    // BrassRing's address on another host (no watcher there): its rule reads the network alone.
    expect(successUnreadOf('site', plain, BRASSRING.replace('sjobs.brassring.com', 'www.brassring.com'), false, true))
      .toBe(true);
  });

  // 2026-12-10 (the audit's review, C-3): BrassRing's watcher installs in the top frame alone, and signs only where the
  // page's address names its job (HomeWithPreLoad's partnerid, siteid and jobid).
  it('reads BrassRing’s receipt only in the top frame, at a page whose address names the job', () => {
    expect(netWatchedOf('site', BRASSRING, true)).toBe('brassring');
    expect(netWatchedOf('site', BRASSRING, false)).toBeNull();
    expect(successUnreadOf('site', plain, BRASSRING, false, false)).toBe(true);
    const search = 'https://sjobs.brassring.com/TGnewUI/Search/Home/Home?partnerid=25678&siteid=5275'
      + '#jobDetails=4321_5275';
    expect(netWatchedOf('site', search, true)).toBeNull();
    expect(successUnreadOf('site', plain, search, false, true)).toBe(true);
    // A platform's own network sign is as it was.
    expect(netWatchedOf('workday', 'https://acme.wd5.myworkdayjobs.com/x', false)).toBe('workday');
  });
});

let logs: MockInstance;
beforeAll(() => {
  testVocab();
  logs = vi.spyOn(console, 'info');
});
afterAll(() => logs.mockRestore());

const runtimes: ContentRuntime[] = [];
afterEach(() => {
  for (const runtime of runtimes.splice(0)) runtime.stop();
  removeFixtures(document);
});

describe('a press of ours that nothing confirmed, on a site whose success the extension cannot read', () => {
  it('says to check the page, never to submit again', async () => {
    const fixture = await loadFixture(document, quietPage(), { width: 1100, height: 1200 });
    const worker = createFakeWorker({ settings: DEFAULT_SETTINGS });
    const runtime = await startContentRuntime(worker.platform, fixture.doc, { href: () => SITE, isTop: true,
      adapters: () => [greenhouseAdapter], settle: { quietMs: 40 }, submitConfirmMs: 2_500 });
    runtimes.push(runtime);
    expect(await runtime.fill()).toBe('review');
    expect(await worker.platform.deliver({ v: 1, type: 'run/press', target: 'submit', confirmed: true }))
      .toEqual({ ok: true, data: { outcome: 'pressed' } });
    await vi.waitFor(() => expect(worker.of('submit/armed')).toEqual([expect.objectContaining({ by: 'panel' })]));
    // No engine owns the frame here: the arm names no engine site.
    expect(worker.of('submit/armed')[0]).not.toHaveProperty('engineSite');
    await vi.waitFor(() => expect(worker.reports.at(-1)!.notices).toContainEqual({ code: 'submit-unread' }),
      { timeout: 6_000 });
    expect(worker.reports.at(-1)!.notices).not.toContainEqual({ code: 'submit-unconfirmed' });
    expect(worker.of('submit/detected')).toEqual([]);
  });
});

// ── 2026-12-10 (the audit's review, C-2) ──
describe('a confirmation the worker took from another document reaches the run (C-2)', () => {
  const DRIVER_KEY = Symbol.for('tailorit-autofill.engine');
  afterEach(() => {
    delete (globalThis as Record<symbol, unknown>)[DRIVER_KEY];
  });

  /** An engine driver that owns the frame and names `site` for its submission rules, pressing and reading nothing. */
  function installDriver(site: string): void {
    (globalThis as Record<symbol, unknown>)[DRIVER_KEY] = { version: 1, fills: () => true, nav: {
      target: () => null, press: () => false, signs: () => [], routeConfirms: () => false, errors: () => [],
      paginated: () => false, turns: () => 0, onTurn: () => () => undefined, site: () => site,
      readsSuccess: () => true } };
  }

  async function pressedAt(href: string) {
    const fixture = await loadFixture(document, quietPage(), { width: 1100, height: 1200 });
    const worker = createFakeWorker({ settings: DEFAULT_SETTINGS });
    const runtime = await startContentRuntime(worker.platform, fixture.doc, { href: () => href, isTop: true,
      adapters: () => [greenhouseAdapter], settle: { quietMs: 40 }, submitConfirmMs: 1_500 });
    runtimes.push(runtime);
    expect(await runtime.fill()).toBe('review');
    expect(await worker.platform.deliver({ v: 1, type: 'run/press', target: 'submit', confirmed: true }))
      .toEqual({ ok: true, data: { outcome: 'pressed' } });
    await vi.waitFor(() => expect(worker.of('submit/armed')).toHaveLength(1));
    return { worker, applicationKey: worker.of('submit/armed')[0]!.applicationKey };
  }

  it('ends the arm and marks the run done on the worker’s submit/taken: nothing says to submit again', async () => {
    const { worker, applicationKey } = await pressedAt(SITE);
    // The worker's own script alone is heard.
    expect(await worker.platform.deliverFrom({ v: 1, type: 'submit/taken', applicationKey },
      { id: worker.platform.runtime.id, url: SITE })).toEqual({ ok: false, error: 'bad_sender' });
    expect(await worker.platform.deliver({ v: 1, type: 'submit/taken', applicationKey }))
      .toEqual({ ok: true, data: {} });
    await vi.waitFor(() => expect(worker.runStates.at(-1)?.status).toBe('done'));
    // Past the wait (submitConfirmMs): neither "submit again" nor "check the page". 2026-12-10 (the audit's review,
    // FIX-C's lint): on the extension's timers (dom/time.ts deadline), as the content script's own waits are.
    await deadline(2_000);
    expect(worker.reports.at(-1)!.notices).not.toContainEqual({ code: 'submit-unconfirmed' });
    expect(worker.reports.at(-1)!.notices).not.toContainEqual({ code: 'submit-unread' });
    expect(worker.of('submit/detected')).toEqual([]);
  });

  it('names the engine’s site at a press on a company’s own page alone, never on a platform’s (C-2 (b), C-7)',
    async () => {
      installDriver('example');
      const site = await pressedAt(SITE);
      expect(site.worker.of('submit/armed')[0]).toMatchObject({ engineSite: 'example' });
      for (const runtime of runtimes.splice(0)) runtime.stop();
      removeFixtures(document);
      const greenhouse = await pressedAt('https://job-boards.greenhouse.io/northwind/jobs/4012345');
      expect(greenhouse.applicationKey).toMatch(/^greenhouse:/);
      expect(greenhouse.worker.of('submit/armed')[0]).not.toHaveProperty('engineSite');
    });
});
// ── end C-2 ──

