/*
 * v3.9.2 (TailorIT's plan X-1, X-3, X-4, X-5, X-6; DECISIONS E-1..E-9) end to end, against the mock TailorIT:
 * - the set-up view's step 1: one consent line under it, the notice folded; GO pairs at once (TailorIT's connect page
 *   opens in a new tab, `?tab=extension&connect=1&state=…`), nothing unfolding first; step 2's GO is a link to TailorIT's
 *   Settings › Autofill in a new tab, and the step ticks once the person comes back with the profile completed there;
 * - the Autofill tab's red strips: no resume yet (with Upload in TailorIT), and the AI use used up for today in
 *   TailorIT's words (GET /ai/usage, the route TailorIT v3.9.2 adds);
 * - a page Autofill does not work on: one grey row, "Autofill Not Supported" and Submit Request.
 * TIA_V392_SHOTS names a folder: the side panel's views at the panel's size (400 px), and Options › Connection at 1440
 * and 390 px wide, are saved there.
 */
import { join } from 'node:path';
import type { BrowserContext, Page } from '@playwright/test';
import { COPY } from '../../src/shared/copy';
import { expect, test } from '../fixtures.ts';
import type { Extension } from '../helpers/extension.ts';
import { AI_USAGE_USED_UP, MOCK_CONTROL } from '../helpers/mock.ts';
import { CONNECT_PAGE, connectOnPage, nextConnectPage } from '../helpers/pairing.ts';
import { MOCK_ORIGIN } from '../routes.ts';

const FORM = 'https://jobs.lever.co/tailorit-fixture/00000000-0000-4000-8000-000000000001/apply';
const PANEL = { width: 400, height: 860 } as const;
const SHOTS = process.env.TIA_V392_SHOTS ?? '';
const RED = 'rgb(180, 38, 37)';
const RED_TINT = 'rgb(251, 229, 229)';

/** Saves the page as it is now into TIA_V392_SHOTS (nothing without it). */
async function shoot(page: Page, name: string): Promise<void> {
  if (SHOTS === '') return;
  await page.screenshot({ path: join(SHOTS, `${name}.png`) });
}

/** The side panel (the report page pinned to the tab showing `url`), at the panel's size. */
async function panelFor(extContext: BrowserContext, ext: Extension, url = FORM) {
  const page = await extContext.newPage();
  await page.goto(url);
  const tabId = await ext.tabIdOf(page);
  const panel = await ext.reportPage(tabId);
  await panel.setViewportSize(PANEL);
  await panel.bringToFront();
  return { page, tabId, panel };
}

test.describe('v3.9.2: the set-up view, the red strips, the unsupported row', () => {
  test('step 1’s GO pairs at once under its consent line; step 2’s GO opens TailorIT’s Settings › Autofill', async ({
    extContext, connected: ext, tailorit }) => {
    test.setTimeout(120_000);
    await tailorit.scenario('profile-no-phone');
    await ext.data({ v: 1, type: 'auth/disconnect' });
    const { panel } = await panelFor(extContext, ext);
    await expect(panel.locator('[data-setup]')).toBeVisible();
    // One visible line under step 1; the notice folded under it; no "Before you connect", no Connect button.
    const line = panel.locator('[data-step="account"] [data-consent-fold] > summary');
    await expect(line).toHaveText(COPY.options.connection.consentBy(COPY.setup.go));
    await expect(panel.locator('[data-step="account"] [data-disclosure-summary]')).toBeHidden();
    await expect(panel.getByRole('button', { name: COPY.options.connection.connect })).toHaveCount(0);
    await shoot(panel, 'v392-01-setup-consent-line');
    await line.click();
    await expect(panel.locator('[data-step="account"] [data-disclosure-summary]')).toBeVisible();
    await shoot(panel, 'v392-02-setup-notice-open');
    await line.click();

    // GO pairs at once: TailorIT's connect page opens in a new tab, ready for its one press.
    const opened = nextConnectPage(extContext);
    await panel.locator('button[data-step-action="account"]').click();
    const connect = await opened;
    const address = new URL(connect.url());
    expect(`${address.origin}${address.pathname}`).toBe(CONNECT_PAGE);
    expect([address.searchParams.get('tab'), address.searchParams.get('connect')]).toEqual(['extension', '1']);
    expect(address.searchParams.get('state')).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await connectOnPage(connect)).toBe('connected');
    await connect.close();
    await panel.bringToFront();
    // The panel hears the connection: step 1 ticked; step 2 waits on the profile (no phone), its GO a link.
    await expect(panel.locator('[data-step="account"]')).toHaveAttribute('data-step-state', 'done');
    const go = panel.locator('a[data-step-action="profile"]');
    await expect(go).toHaveAttribute('href', `${MOCK_ORIGIN}/settings/autofill`);
    await expect(go).toHaveAttribute('target', '_blank');
    await shoot(panel, 'v392-03-setup-step2-go');
    const settings = extContext.waitForEvent('page');
    await go.click();
    const autofill = await settings;
    await autofill.waitForURL((url) => url.href.startsWith(CONNECT_PAGE));
    expect(autofill.url()).toBe(CONNECT_PAGE);
    // The person completes the profile there (TailorIT saves it), then comes back to the panel.
    const envelope = await (await fetch(`${MOCK_CONTROL}/api/autofill/profile`)).json() as {
      revision: number; profile: { contact: { phone: Record<string, unknown> } } };
    const profile = { ...envelope.profile, contact: { ...envelope.profile.contact,
      phone: { ...envelope.profile.contact.phone, number: '+1 512 555 0147' } } };
    const saved = await fetch(`${MOCK_CONTROL}/api/autofill/profile`, { method: 'PUT',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ revision: envelope.revision, profile }) });
    expect(saved.status).toBe(200);
    await autofill.close();
    await panel.bringToFront();
    // Headless Chromium keeps every page visible and focused, so the return is told as the browser would.
    await expect.poll(async () => {
      await panel.evaluate(() => window.dispatchEvent(new Event('focus')));
      return panel.locator('[data-step="profile"]').getAttribute('data-step-state');
    }, { timeout: 30_000, intervals: [1000, 2000, 3000] }).toBe('done');
    await expect(panel.locator('button[data-action="start-applying"]')).toBeEnabled();
  });

  test('says there is no resume yet, and that the AI use is used up, in red, in the Autofill tab', async ({
    extContext, connected: ext, tailorit }) => {
    await tailorit.scenario('resumes-none');
    await tailorit.scenario('ai-usage-used-up');
    const { panel } = await panelFor(extContext, ext);
    const noResume = panel.locator('[data-strip="no-resume"]');
    await expect(noResume).toHaveText(`${COPY.mainView.noResumeYet} ${COPY.mainView.uploadResume}`);
    await expect(noResume.getByRole('link', { name: COPY.mainView.uploadResume }))
      .toHaveAttribute('href', `${MOCK_ORIGIN}/documents?tab=resumes`);
    const usedUp = panel.locator('[data-strip="ai-used-up"]');
    await expect(usedUp).toHaveText(AI_USAGE_USED_UP);
    for (const strip of [noResume, usedUp]) {
      expect(await strip.evaluate((node) => [getComputedStyle(node).color, getComputedStyle(node).backgroundColor]))
        .toEqual([RED, RED_TINT]);
    }
    await shoot(panel, 'v392-04-red-strips');
  });

  test('shows a page Autofill does not work on as one grey row with Submit Request', async ({ extContext, connected: ext }) => {
    // Company career sites off (as 36-panel-3b does): example.com is then a page Autofill does not work on.
    const options = await ext.page();
    await options.reload();
    const toggle = options.locator('input[data-setting="sites.on"]');
    await expect(toggle).toBeChecked();
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    try {
      const { page, panel } = await panelFor(extContext, ext, 'https://example.com/');
      const section = panel.locator('section[data-unsupported=""]');
      await expect(section.locator('.tia-unsupported-row')).toHaveText(
        `${COPY.panel.unsupported.heading}${COPY.panel.siteRequest.ask}`);
      await expect(section.locator('ul, [data-helptip]')).toHaveCount(0);
      await shoot(panel, 'v392-05-unsupported-row');
      await section.locator('button[data-action="site-request"]').click();
      await expect(section).toHaveAttribute('data-site-request', 'sent');
      await shoot(panel, 'v392-05b-unsupported-sent');
      await page.close();
    } finally {
      await options.reload();
      await options.locator('input[data-setting="sites.on"]').click();
      await expect(options.locator('input[data-setting="sites.on"]')).toBeChecked();
    }
  });

  test('Options › Connection: the consent line before Connect, the notice folded', async ({ extContext, connected: ext }) => {
    await ext.data({ v: 1, type: 'auth/disconnect' });
    const options = await extContext.newPage();
    await options.goto(ext.url('options.html'));
    const connection = options.locator('[data-card="connection"]');
    await expect(connection.locator('[data-consent-fold] > summary'))
      .toHaveText(COPY.options.connection.consentBy(COPY.options.connection.connect));
    await expect(connection.locator('[data-disclosure-summary]')).toBeHidden();
    if (SHOTS !== '') {
      for (const width of [1440, 390]) {
        await options.setViewportSize({ width, height: 900 });
        await connection.scrollIntoViewIfNeeded();
        await connection.screenshot({ path: join(SHOTS, `v392-06-options-connection-${width}.png`) });
      }
    }
    await options.close();
  });
});
