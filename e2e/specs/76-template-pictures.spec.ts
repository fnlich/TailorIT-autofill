/*
 * 2026-12-06 (the owner: "make template image correctly and store them as image so that can be user-friendly. so
 * extension does not include any template UI code (only have image)"), end to end: the Resume card's template list
 * shows each template as the picture TailorIT's own code drew (public/templates/<name>.webp), which the worker reads
 * from the extension's own package (panel/templatePicture) and the panel draws on a canvas:
 * - in Chrome's side panel;
 * - in the sidebar on a job page whose CSP lets no image load (img-src 'none'), where the page reports no violation
 *   and reads nothing: no file of ours is web-accessible, and nothing is fetched for the pictures.
 * The mock's template list (the contract's golden): "Slate" and "Double Column", each with its picture, and the
 * resume's own template; its letters are "Classic" (no TailorIT letter of that name: a blank page) and "My letter"
 * (a person's own). TIA_TEMPLATE_SHOTS names a folder: each list is saved there.
 * The spec runs in a browser of its own: a sidebar that opens by itself shows its job card only within the lookups a
 * minute allows as a page loads (LOOKUP_ON_LOAD_LIMIT), which the specs before it in the shared one have spent.
 */
import { join } from 'node:path';
import { expect, launchExtension, test as base } from '../fixtures.ts';
import { PRODUCT_SETTINGS } from '../helpers/settings.ts';
import { PageUi } from '../helpers/page-ui.ts';
import { spyRecord } from '../helpers/spies.ts';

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

const SHOTS = process.env.TIA_TEMPLATE_SHOTS ?? '';
const PAGE_FILE = 'fixtures/synthetic/strict-csp.html';
const SIDE_PANEL_PAGE = 'https://jobs.lever.co/tailorit-fixture/00000000-0000-4000-8000-0000000076a1/apply';
const NO_IMAGES = 'https://jobs.lever.co/tailorit-fixture/template-pictures-csp/apply';

test('the side panel’s template lists show TailorIT’s own pictures, read from the package', async ({ extContext, connected: ext, routeLog }) => {
  routeLog.serve({ [SIDE_PANEL_PAGE]: 'fixtures/synthetic/policy-apply.html' });
  const page = await extContext.newPage();
  await page.goto(SIDE_PANEL_PAGE);
  const tabId = await ext.tabIdOf(page);
  await ext.frameWithForm(tabId);
  const panel = await ext.reportPage(tabId);
  await panel.bringToFront();
  await expect(panel.locator('[data-job-card]')).toHaveAttribute('data-job-state', 'found');
  await panel.locator('button[data-job-action="templates"]').click();
  const list = panel.locator('dialog[data-modal="templates"]');
  await expect(list).toBeVisible();
  const thumbs = list.locator('canvas.tia-thumb');
  await expect(thumbs).toHaveCount(3);
  await expect(list.locator('canvas.tia-thumb[data-thumb-drawn]')).toHaveCount(3);
  expect(await thumbs.evaluateAll((all) => all.map((each) => (each as HTMLElement).dataset.thumb)))
    .toEqual(['resume-own', 'resume-one-column-slate', 'resume-double-column']);
  // A picture, not a blank page: Slate's slate band across the top of its page.
  const band = await list.locator('canvas[data-thumb="resume-one-column-slate"]').evaluate((canvas) =>
    [...(canvas as HTMLCanvasElement).getContext('2d')!.getImageData(160, 12, 1, 1).data]);
  expect(band.slice(0, 3).map((value) => Math.round(value / 16))).toEqual([5, 6, 8]);
  if (SHOTS !== '') await list.locator('[data-dialog-box]').screenshot({ path: join(SHOTS, 'templates-resume-side-panel.png') });
  await panel.keyboard.press('Escape');
  await expect(list).toHaveCount(0);

  // The Cover Letter card is folded on a form that asks for no letter: opened first.
  const letterCard = panel.locator('[data-doc-card="coverLetter"]');
  if (await letterCard.locator('button[data-doc-toggle]').getAttribute('aria-expanded') !== 'true') {
    await letterCard.locator('button[data-doc-toggle]').click();
  }
  await letterCard.locator('button[data-job-action="letter-templates"]').click();
  await expect(list.locator('canvas.tia-thumb')).toHaveCount(3);
  await expect(list.locator('canvas.tia-thumb[data-thumb-drawn]')).toHaveCount(2);
  expect(await list.locator('canvas.tia-thumb').evaluateAll((all) => all.map((each) => (each as HTMLElement).dataset.thumb)))
    .toEqual(['letter-none', 'blank', 'letter-yours']);
  if (SHOTS !== '') await list.locator('[data-dialog-box]').screenshot({ path: join(SHOTS, 'templates-letter-side-panel.png') });
  await panel.close();
  await page.close();
});

test('the sidebar draws them on a page whose CSP lets no image load, with no violation', async ({ extContext, connected: ext, routeLog }) => {
  await ext.data({ v: 1, type: 'settings/save', settings: PRODUCT_SETTINGS });
  routeLog.serve({ [NO_IMAGES]: { file: PAGE_FILE,
    headers: { 'Content-Security-Policy': "img-src 'none'; style-src 'none'; connect-src 'none'" } } });
  const page = await extContext.newPage();
  await page.goto(NO_IMAGES);
  const tabId = await ext.tabIdOf(page);
  await ext.frameWithForm(tabId);
  await page.bringToFront();
  const ui = await PageUi.of(page);
  try {
    await expect.poll(async () => (await ui.elements('[data-sidebar] [data-job-card][data-job-state="found"]')).length,
      { message: 'the sidebar never showed the job card', timeout: 20_000 }).toBe(1);
    const [open] = (await ui.elements('[data-sidebar] button[data-job-action="templates"]')).filter((each) => each.shown);
    await ui.click(open!);
    await expect.poll(async () => (await ui.elements('dialog[data-modal="templates"] canvas.tia-thumb[data-thumb-drawn]')).length,
      { message: 'the pictures were never drawn' }).toBe(3);
    // Over the page's middle, not the sidebar's column.
    const [box] = await ui.elements('dialog[data-modal="templates"] [data-dialog-box]');
    const at = (await ui.box(box!))!;
    const width = page.viewportSize()!.width;
    expect(Math.abs(at.x + at.width / 2 - width / 2)).toBeLessThan(2);
    if (SHOTS !== '') await page.screenshot({ path: join(SHOTS, 'templates-resume-sidebar.png') });
    expect((await spyRecord(page.mainFrame())).cspViolations, 'violations the page reported').toEqual([]);
  } finally {
    await ui.close();
    await page.close();
  }
});
