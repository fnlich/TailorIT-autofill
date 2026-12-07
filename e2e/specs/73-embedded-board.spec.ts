/*
 * v3.9 X1-X3 end to end (TailorIT's v3.9 plan; the owner's request of 2026-11-27: "extension should report embedded
 * link (not full career link) to server"), on made-up companies' pages and the mock TailorIT, in a browser holding the
 * career sites' host permission (helpers/sites.ts):
 * - a company's job page the sentinel recognises by its JobPosting, embedding its Greenhouse board as the live pages do
 *   (an empty #grnhse_app and the board's loader, the posting in the page's ?gh_jid=): its top frame names the board's
 *   posting link, so the side panel's card and Add work before the board's frame is drawn, and TailorIT is asked with
 *   https://job-boards.greenhouse.io/<board>/jobs/<id> alone, never the company page's address;
 * - the board's frame drawn later, with a validityToken in its address (the owner's screenshot's shape): its form's own
 *   frame takes the card, still by the same posting link (its token and validityToken never sent);
 * - an Ashby board's page alike (its loader, the page's ?ashby_jid=).
 * Autofill API 9 is unchanged: POST /jobs and /lookup carry the link in `url`.
 * v3.9.2 (TailorIT's plan E5-d X-add): the posting such a page names is also sent for TailorIT to add by itself (POST
 * /jobs/report), by the board's posting link alone, never the company page's address.
 */
import type { BrowserContext, Page } from '@playwright/test';
import { COPY } from '../../src/shared/copy';
import { expect, test as base } from '../fixtures.ts';
import type { Extension } from '../helpers/extension.ts';
import { mock } from '../helpers/mock.ts';
import { launchWithSites } from '../helpers/sites.ts';
import type { RouteLog } from '../routes.ts';

const test = base.extend({
  extContext: [
    async ({ extensionPath, build }, use) => {
      const launched = await launchWithSites(extensionPath, build);
      await use(launched.context);
      await launched.close();
    },
    { scope: 'worker' },
  ],
});

const GREENHOUSE_PAGE = 'https://www.brindlewood-labs.example/job/4100000001/?gh_jid=4100000001&utm_source=e2e';
const GREENHOUSE_LINK = 'https://job-boards.greenhouse.io/brindlewood/jobs/4100000001';
const GREENHOUSE_FRAME = 'https://job-boards.greenhouse.io/embed/job_app?for=brindlewood&validityToken=bWFkZS11cC1lMmU&token=4100000001';
const ASHBY_ID = '3f2a9c10-5b7d-4e21-9a08-6c4d2e1f7b35';
const ASHBY_PAGE = `https://careers.orchardvale.example/open-roles/data-analyst?ashby_jid=${ASHBY_ID}`;
const ASHBY_LINK = `https://jobs.ashbyhq.com/orchardvale/${ASHBY_ID}`;
const EMPTY_SCRIPT = { body: '', contentType: 'text/javascript; charset=utf-8' };

const ROUTES = {
  [GREENHOUSE_PAGE]: 'fixtures/synthetic/sites/embed-board-greenhouse.html',
  'https://boards.greenhouse.io/embed/job_board/js?for=brindlewood': EMPTY_SCRIPT,
  [GREENHOUSE_FRAME]: 'fixtures/smoke/form.html',
  [ASHBY_PAGE]: 'fixtures/synthetic/sites/embed-board-ashby.html',
  'https://jobs.ashbyhq.com/orchardvale/embed?version=2': EMPTY_SCRIPT,
};

const LOOKUP = 'POST /api/autofill/lookup';
const ADD = 'POST /api/autofill/jobs';
const REPORT = 'POST /api/autofill/jobs/report'; // v3.9.2
/** How long a page may take to be recognised: the sentinel runs once the page and its frames are idle. */
const RECOGNISED_WITHIN_MS = 15_000;

const bodies = async (route: string) => (await mock.requestsTo(route)).map((request) => JSON.parse(request.body) as Record<string, unknown>);

/** The page at `url`, its routes served, once its top frame said hello naming `link`. */
async function open(extContext: BrowserContext, routeLog: RouteLog, ext: Extension, url: string, link: string):
  Promise<{ page: Page; tabId: number }> {
  routeLog.serve(ROUTES);
  // Company career sites on, in the panel's Settings (2026-12-06; Options until then).
  const settings = await ext.settings();
  const toggle = settings.locator('input[data-setting="sites.on"]');
  await expect(toggle).toBeEnabled();
  if (!(await toggle.isChecked())) await toggle.click();
  await expect(toggle).toBeChecked();
  await settings.close();
  const page = await extContext.newPage();
  await page.goto(url);
  const tabId = await ext.tabIdOf(page);
  await expect.poll(async () => (await ext.session())[`frames:${tabId}:0`], { timeout: RECOGNISED_WITHIN_MS })
    .toMatchObject({ platform: 'site', hasForm: false, posting: true, tailoritUrl: link });
  return { page, tabId };
}

test.describe('a company page embedding a job board (v3.9 X1-X3)', () => {
  test('names the Greenhouse posting link for the card and Add before the frame is drawn, and its form frame keeps it', async ({
    extContext, connected: ext, routeLog, tailorit }) => {
    await tailorit.scenario('lookup-not-found', { times: 1 });
    const { page, tabId } = await open(extContext, routeLog, ext, GREENHOUSE_PAGE, GREENHOUSE_LINK);
    // No lookup as the page loads (a company's page: the Phase 8 review, P3).
    expect(await mock.requestsTo(LOOKUP)).toEqual([]);
    const panel = await ext.reportPage(tabId);
    const card = panel.locator('[data-job-card]');
    await expect(card).toHaveAttribute('data-job-state', 'not-found');
    await panel.getByRole('button', { name: COPY.mainView.addJob, exact: true }).click();
    await expect(card.locator('[data-job-outcome]')).toHaveText(COPY.job.addOutcomes.added);
    await expect(card).toHaveAttribute('data-job-state', 'found');
    expect(await bodies(LOOKUP)).toEqual([{ url: GREENHOUSE_LINK, includePostingText: false }]);
    expect(await bodies(ADD)).toEqual([{ url: GREENHOUSE_LINK }]);
    // v3.9.2 (X-add): the automatic add sent the board's posting link alone.
    await expect.poll(async () => mock.jobReports(), { timeout: 20_000 }).toEqual([{ url: GREENHOUSE_LINK }]);
    expect(JSON.stringify(await mock.requestsTo(REPORT))).not.toMatch(/brindlewood-labs|gh_jid|utm_source/);

    // The loader draws the board's frame later, a validityToken in its address: its form's frame takes the card.
    await page.evaluate((src) => {
      const frame = document.createElement('iframe');
      frame.id = 'grnhse_iframe';
      frame.title = 'Greenhouse Job Board';
      frame.style.cssText = 'width:900px;height:600px;border:0';
      frame.src = src;
      document.getElementById('grnhse_app')!.append(frame);
    }, GREENHOUSE_FRAME);
    await expect.poll(async () => Object.entries(await ext.session()).filter(([key, entry]) => key.startsWith(`frames:${tabId}:`)
      && key !== `frames:${tabId}:0` && (entry as { hasForm?: boolean }).hasForm === true).length).toBe(1);
    await panel.reload();
    await expect(card).toHaveAttribute('data-job-state', 'found');
    // Every lookup and add named the board's posting link alone: never the company page, its query, the embed's token.
    await expect.poll(async () => (await bodies(LOOKUP)).length).toBeGreaterThan(1);
    for (const body of [...(await bodies(LOOKUP)), ...(await bodies(ADD))]) expect(body.url).toBe(GREENHOUSE_LINK);
    const sent = JSON.stringify(await mock.requestsTo(LOOKUP)) + JSON.stringify(await mock.requestsTo(ADD));
    for (const text of ['brindlewood-labs', 'gh_jid', 'validityToken', 'token=', 'utm_source']) expect(sent).not.toContain(text);
  });

  test('names the Ashby posting link for Add from the loader and the page’s ashby_jid', async ({
    extContext, connected: ext, routeLog, tailorit }) => {
    await tailorit.scenario('lookup-not-found', { times: 1 });
    const { tabId } = await open(extContext, routeLog, ext, ASHBY_PAGE, ASHBY_LINK);
    const panel = await ext.reportPage(tabId);
    const card = panel.locator('[data-job-card]');
    await expect(card).toHaveAttribute('data-job-state', 'not-found');
    await panel.getByRole('button', { name: COPY.mainView.addJob, exact: true }).click();
    await expect(card.locator('[data-job-outcome]')).toHaveText(COPY.job.addOutcomes.added);
    expect(await bodies(LOOKUP)).toEqual([{ url: ASHBY_LINK, includePostingText: false }]);
    expect(await bodies(ADD)).toEqual([{ url: ASHBY_LINK }]);
    // v3.9.2 (X-add): and its automatic add, by the Ashby posting link alone.
    await expect.poll(async () => mock.jobReports(), { timeout: 20_000 }).toEqual([{ url: ASHBY_LINK }]);
    expect(JSON.stringify(await mock.requestsTo(REPORT))).not.toMatch(/orchardvale\.example|ashby_jid/);
  });
});
