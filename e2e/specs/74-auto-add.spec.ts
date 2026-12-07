/*
 * v3.9.1 (TailorIT's v391 AUTO; its SP PLAN X-a, X-e, X-f, X-g; the owner: "In extension, the link is supported by
 * TailorIT, it will report the link to server automatically. so the job will be added") end to end, against the mock
 * TailorIT (POST /jobs/report: the extension's contract outside the autofill folder), on made-up companies' pages:
 * - a SmartRecruiters posting the person opens is sent to TailorIT by itself, by its address alone (as its link writes
 *   it, no tracking parameter: FIX-EXT D1), once: its reload sends nothing more; the side panel's card offers Add on it
 *   (SmartRecruiters: a platform TailorIT reads, which Add needed before);
 * - a page that is no posting is never sent; a Bullhorn career portal on a staffing firm's own site is sent with its
 *   #/jobs/<id>, a move of its fragment to another job too;
 * - with Options › Job postings › "Add new jobs I open to TailorIT automatically" off, nothing is sent by itself;
 * - an older TailorIT's 404 stops the adds for the session.
 * TIA_AUTO_ADD_SHOTS names a folder: the options card and the card's Add, at 1440 and 390 px wide, are saved there.
 * The spec runs in a browser of its own: in the shared one the specs before it open dozens of postings of every platform,
 * whose reports (four a minute) would still be waiting their turn.
 */
import { join } from 'node:path';
import type { Locator, Page } from '@playwright/test';
import { COPY } from '../../src/shared/copy';
import { V391_COPY } from '../../src/ui/options/copy-v391';
import { expect, launchExtension, test as base } from '../fixtures.ts';
import type { Extension } from '../helpers/extension.ts';
import { mock } from '../helpers/mock.ts';

const test = base.extend({
  extContext: [
    async ({ extensionPath, build }, use) => {
      const launched = await launchExtension(extensionPath, build);
      await use(launched.context);
      await launched.close();
    },
    { scope: 'worker' },
  ],
});

const SR_POSTING = 'https://jobs.smartrecruiters.com/BrindlewoodLabs/744000100000777-robotics-engineer?trid=e2e-0a1b';
// v3.9.1 FIX-EXT (D1): the posting as its link writes it, cut to what names it (its query dropped).
const SR_ADDRESS = 'https://jobs.smartrecruiters.com/BrindlewoodLabs/744000100000777-robotics-engineer';
const SR_CANONICAL = 'https://jobs.smartrecruiters.com/BrindlewoodLabs/744000100000777';
const SR_OTHER = 'https://jobs.smartrecruiters.com/BrindlewoodLabs/744000100000778-field-technician';
const PORTAL = 'https://www.northwind-staffing.example/wp-content/plugins/bullhorn-oscp/?jr_id=e2e-6af7';
const PORTAL_SITE = 'https://www.northwind-staffing.example/wp-content/plugins/bullhorn-oscp/';
const PLAIN = 'https://www.orchardvale.example/about';
const ROUTES = {
  [SR_POSTING]: 'fixtures/synthetic/auto-add/smartrecruiters-posting.html',
  [SR_ADDRESS]: 'fixtures/synthetic/auto-add/smartrecruiters-posting.html',
  [SR_CANONICAL]: 'fixtures/synthetic/auto-add/smartrecruiters-posting.html',
  [SR_OTHER]: 'fixtures/synthetic/auto-add/smartrecruiters-posting.html',
  [PORTAL]: 'fixtures/synthetic/auto-add/bullhorn-portal.html',
  [PLAIN]: 'fixtures/synthetic/auto-add/plain-page.html',
};
const REPORT = 'POST /api/autofill/jobs/report';
/** The minute of src/background/auto-add.ts AUTO_ADD_LIMIT (four reports a minute across tabs). */
const MINUTE_LIMIT_MS = 60_000;
const SHOTS = process.env.TIA_AUTO_ADD_SHOTS ?? '';

/** Saves `page` (and, when given, `part` of it alone) at 1440 and 390 px wide into TIA_AUTO_ADD_SHOTS (nothing
 *  without it). */
async function shoot(page: Page, name: string, part?: Locator): Promise<void> {
  if (SHOTS === '') return;
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.screenshot({ path: join(SHOTS, `${name}-${width}.png`), fullPage: true });
    if (part) {
      await part.scrollIntoViewIfNeeded();
      await part.screenshot({ path: join(SHOTS, `${name}-card-${width}.png`) });
    }
  }
}

async function setAutoAdd(ext: Extension, on: boolean): Promise<void> {
  expect(await ext.send({ v: 1, type: 'reports/newAuto', on })).toEqual({ ok: true, data: { on } });
}

test.describe('the automatic job adds (v3.9.1)', () => {
  test('sends a SmartRecruiters posting the person opens by its address alone, once, and its card offers Add', async ({
    extContext, connected: ext, routeLog, tailorit }) => {
    test.setTimeout(150_000);
    await tailorit.scenario('lookup-not-found');
    await setAutoAdd(ext, true);
    routeLog.serve(ROUTES);
    const page = await extContext.newPage();
    await page.goto(SR_POSTING);
    // Within the minute's limit (four), or, when the specs before spent it in this browser, once the minute allows.
    await expect.poll(async () => mock.jobReports(), { timeout: MINUTE_LIMIT_MS + 15_000 }).toEqual([{ url: SR_ADDRESS }]);
    // Nothing of the page: its title, its words, its company or the tracking parameter.
    const sent = (await mock.requestsTo(REPORT)).map((request) => request.body).join('\n');
    for (const text of ['Robotics Engineer', 'greenhouse benches', 'trid', 'e2e-0a1b']) expect(sent).not.toContain(text);
    // A reload the same day sends nothing more.
    await page.reload();
    await page.waitForTimeout(1500);
    expect(await mock.jobReports()).toHaveLength(1);
    // The side panel's card: not in TailorIT, and Add offered (a platform TailorIT reads).
    const tabId = await ext.tabIdOf(page);
    const panel = await ext.reportPage(tabId);
    const card = panel.locator('[data-job-card]');
    await expect(card).toHaveAttribute('data-job-state', 'not-found');
    await expect(panel.getByRole('button', { name: COPY.mainView.addJob, exact: true })).toBeVisible();
    await shoot(panel, 'card-add-smartrecruiters');
    expect(routeLog.unexpected).toEqual([]);
    await page.close();
  });

  test("never sends a page that is no posting; sends a Bullhorn portal's job with its #/jobs/<id>, and its next one", async ({
    extContext, connected: ext, routeLog }) => {
    await setAutoAdd(ext, true);
    routeLog.serve(ROUTES);
    const plain = await extContext.newPage();
    await plain.goto(PLAIN);
    await plain.waitForTimeout(1500);
    expect(await mock.jobReports()).toEqual([]);
    const page = await extContext.newPage();
    await page.goto(`${PORTAL}#/jobs`);
    await page.waitForTimeout(1000);
    expect(await mock.jobReports()).toEqual([]);
    await page.evaluate(() => {
      location.hash = '#/jobs/188';
    });
    await expect.poll(async () => mock.jobReports(), { timeout: 20_000 }).toEqual([{ url: `${PORTAL_SITE}#/jobs/188` }]);
    await page.evaluate(() => {
      location.hash = '#/jobs/190/apply';
    });
    await expect.poll(async () => mock.jobReports(), { timeout: 20_000 })
      .toEqual([{ url: `${PORTAL_SITE}#/jobs/188` }, { url: `${PORTAL_SITE}#/jobs/190` }]);
    const sent = (await mock.requestsTo(REPORT)).map((request) => request.body).join('\n');
    for (const text of ['orchardvale', 'jr_id', 'e2e-6af7']) expect(sent).not.toContain(text);
    await plain.close();
    await page.close();
  });

  test('sends nothing with "Add new jobs I open to TailorIT automatically" off, shown in Settings › TailorIT', async ({
    extContext, connected: ext, routeLog }) => {
    // 2026-12-06: the panel's Settings, Autofill Settings' TailorIT group (Options › Job postings until then).
    const options = await ext.settings();
    const card = options.locator('[data-setting-section="tailorit"]');
    await expect(card.locator('h4')).toHaveText(COPY.settingsView.groups.tailorit);
    await expect(card).toContainText(V391_COPY.options.toggle);
    const toggle = card.locator('input[data-setting="reports.newAuto"]');
    await expect(toggle).toBeChecked();
    await shoot(options, 'settings-tailorit', card);
    await toggle.click();
    await expect.poll(async () => (await ext.local())['reports:newAuto']).toBe(false);
    routeLog.serve(ROUTES);
    const page = await extContext.newPage();
    await page.goto(SR_OTHER);
    await page.waitForTimeout(2000);
    expect(await mock.jobReports()).toEqual([]);
    await setAutoAdd(ext, true);
    await page.close();
  });

  test("stops for the session at an older TailorIT's 404", async ({ extContext, connected: ext, routeLog, tailorit }) => {
    await setAutoAdd(ext, true);
    await tailorit.scenario('job-report-missing', { times: 1 });
    routeLog.serve(ROUTES);
    const page = await extContext.newPage();
    await page.goto(SR_OTHER);
    await expect.poll(async () => (await mock.requestsTo(REPORT)).length, { timeout: 20_000 }).toBe(1);
    await expect.poll(async () => (await ext.session())['autoadd:off'], { timeout: 10_000 }).toBe(true);
    await page.goto(`${PORTAL}#/jobs/77`);
    await page.waitForTimeout(1500);
    expect(await mock.requestsTo(REPORT)).toHaveLength(1);
    expect(await mock.jobReports()).toEqual([]);
    // A new connection asks again (a test after this one starts clean).
    await ext.send({ v: 1, type: 'auth/disconnect' });
    await page.close();
  });
});
