/*
 * The practice page (2026-12-07, docs/SPEC-AMENDMENTS.md §32) end to end, in the e2e build against the mock TailorIT:
 * - the tour walked from its welcome to "Application Submitted!" as a new person walks it: the pill's click opens the
 *   panel, Autofill fills page 1 with the connected profile (the mock's golden first name), Continue goes to page 2,
 *   whose draft is typed in, and Submit Application ends on the done view. Every request the page made reads the
 *   profile or the account: none asks AI, none writes, and nothing is submitted (the fixture's strict mode);
 * - the panel's Settings view opens the page in a new tab.
 * TIA_TUTORIAL_SHOTS names a folder: the tour's steps at 1440 × 900 are saved there.
 */
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { PAGE_COPY } from '../../src/shared/copy';
import { TUTORIAL_COPY } from '../../src/ui/tutorial/copy';
import { expect, test } from '../fixtures.ts';
import { GOLDEN } from '../helpers/golden.ts';

const FORM = 'https://jobs.lever.co/tailorit-fixture/00000000-0000-4000-8000-000000000001/apply';
const SHOTS = process.env.TIA_TUTORIAL_SHOTS ?? '';

/** Saves the page as it is now into TIA_TUTORIAL_SHOTS (nothing without it). */
async function shoot(page: Page, name: string): Promise<void> {
  if (SHOTS === '') return;
  await page.screenshot({ path: join(SHOTS, `${name}.png`) });
}

/** The tour's step on show, or null. */
const stepOf = (page: Page) => page.locator('[data-tour="step"]');

test.describe('the practice page', () => {
  test('walks a new person from the welcome to Application Submitted!, asking no AI and sending nothing', async ({
    extContext, connected: ext, tailorit, logs }) => {
    test.setTimeout(120_000);
    const page = await extContext.newPage();
    await page.setViewportSize({ width: 1440, height: 900 });
    const since = Date.now();
    await page.goto(ext.url('tutorial.html'));
    const next = page.locator('[data-tour-action="next"]');

    // The welcome, then step 1 on the pill, which a real click opens the panel from.
    await expect(page.locator('[data-tour="welcome"] h2')).toHaveText(TUTORIAL_COPY.welcome.title);
    await shoot(page, 'tutorial-01-welcome');
    await page.locator('[data-tour-action="start"]').click();
    await expect(stepOf(page)).toHaveAttribute('data-tour-step', '1');
    await expect(page.locator('[data-tour-counter]')).toHaveText('1 of 9');
    await shoot(page, 'tutorial-02-pill');
    await page.locator('[data-tutorial-controls] .edge').hover({ force: true });
    await page.locator('[data-tutorial-controls] .launcher').click();
    await expect(page.locator('[data-practice-panel]')).toBeVisible();
    await expect(stepOf(page)).toHaveAttribute('data-tour-step', '2');
    await shoot(page, 'tutorial-03-job');
    await next.click();
    await expect(stepOf(page)).toHaveAttribute('data-tour-step', '3');
    await next.click();
    await expect(stepOf(page)).toHaveAttribute('data-tour-step', '4');

    // Autofill fills page 1 with the person's own profile; step 5's Next waits for the fill to end.
    await page.locator('[data-tour-target="autofill"] button.tia-cta').click();
    await expect(stepOf(page)).toHaveAttribute('data-tour-step', '5');
    await expect(next).toBeEnabled({ timeout: 20_000 });
    await expect(page.locator('[data-field="first"] input')).toHaveValue(GOLDEN.first);
    await shoot(page, 'tutorial-04-filled');
    await next.click();
    await expect(stepOf(page)).toHaveAttribute('data-tour-step', '6');

    // Continue goes to page 2, whose draft is typed in before step 7 goes on.
    await page.locator('.tia-dock button.tia-dock__button').click();
    await expect(stepOf(page)).toHaveAttribute('data-tour-step', '7');
    await expect(page.locator('.tia-tutorial__progress')).toContainText('Step 2 of 2');
    await expect(page.locator('.tia-dock [data-step-action="submit"]')).toBeVisible({ timeout: 20_000 });
    await expect(next).toBeEnabled();
    await expect(page.locator('[data-tour-target="whyFit"] textarea')).toHaveValue(TUTORIAL_COPY.practice.draft);
    await shoot(page, 'tutorial-05-draft');
    await next.click();
    await expect(stepOf(page)).toHaveAttribute('data-tour-step', '8');
    await next.click();
    await expect(stepOf(page)).toHaveAttribute('data-tour-step', '9');

    // Submit Application: the made-up employer's thanks, then the done view.
    await page.locator('.tia-dock [data-step-action="submit"]').click();
    await expect(page.locator('[data-practice-thanks]')).toContainText(TUTORIAL_COPY.posting.thanks);
    await page.locator('[data-tour-action="finish"]').click();
    await expect(page.locator('[data-tour]')).toHaveCount(0);
    await expect(page.locator('[data-practice-done] .tia-tutorial__applied h2')).toHaveText(PAGE_COPY.applied.title);
    await shoot(page, 'tutorial-06-done');

    // Only reads: the profile and the account, never AI, never a write.
    const asked = (await tailorit.requests()).filter((request) => request.at >= since);
    expect(asked.filter((request) => request.path.startsWith('/api/autofill/ai'))).toEqual([]);
    expect(asked.filter((request) => request.method !== 'GET').map((request) => `${request.method} ${request.path}`))
      .toEqual([]);
    const errors = logs().filter((entry) => entry.url.includes('/tutorial.html') && /error/i.test(entry.text));
    expect(errors).toEqual([]);
  });

  test('the panel’s Settings view opens the practice page in a new tab', async ({ extContext, connected: ext }) => {
    const site = await extContext.newPage();
    await site.goto(FORM);
    const panel = await ext.reportPage(await ext.tabIdOf(site));
    await panel.locator('button[data-panel-settings]').click();
    const opened = extContext.waitForEvent('page');
    await panel.locator('[data-settings-view] a[data-open-tutorial]').click();
    const tutorial = await opened;
    await tutorial.waitForLoadState();
    expect(tutorial.url()).toBe(ext.url('tutorial.html'));
    await expect(tutorial.locator('[data-tour="welcome"]')).toBeVisible();
  });
});
