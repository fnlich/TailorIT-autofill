/*
 * 2026-12-08 (the owner, from Chrome's Errors page: "Uncaught Error: Extension context invalidated." and "Uncaught (in
 * promise) Error: Extension context invalidated.", engine.js, on Rippling's and Greenhouse's applications): a page the
 * autofill engine fills outlives the extension that fills it (reloaded, updated, removed). The reference's code stays in
 * the page: the fill under way, and what it does when the person types or presses the page's own Submit (its field
 * progress, its submit tracking), ask the worker, which is gone, and read the extension's version. None of it may throw
 * on the page now (engine/src/platform/chrome-content.ts, engine/src/platform/runtime.ts).
 *
 * It reloads the extension, so it runs last (the extension's suite in one worker, files in order); nothing after it
 * leans on the worker it had.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '../fixtures.ts';
import { GOLDEN } from '../helpers/golden.ts';
import type { RouteAnswer, RouteMap } from '../routes.ts';

const FORM = 'https://job-boards.greenhouse.io/affirm/jobs/8011375003';
const BOARD_API = 'https://boards.greenhouse.io/v1/boards/affirm/education';
/** The application's own Submit. */
const SUBMIT = 'button[type="submit"]';
/** In the engine's world: its site filler (engine/src/entries/content.ts publishes the getter) asks the worker to resolve an
 *  answer (greenhouse/index.js resolveEducationOperation), without a catch, as the reference awaits its asks. */
const ASK = `(() => {
  const filler = globalThis.__tailoritGetAutofillInstance?.();
  if (!filler || typeof filler.resolveEducationOperation !== 'function') return 'no filler';
  void filler.resolveEducationOperation({ kind: 'school', value: 'The University of Texas at Austin' });
  return 'asked';
})()`;
const routesOf = (fixture: string) => JSON.parse(readFileSync(resolve(`fixtures/${fixture}.routes.json`), 'utf8')) as RouteMap;
const searchAnswer = (texts: readonly string[]): RouteAnswer => ({ contentType: 'application/json',
  body: JSON.stringify({ items: texts.map((text, id) => ({ id: id + 1, text })), meta: { more: false } }) });

test.describe('the autofill engine once its extension is gone', () => {
  test('a page it filled throws nothing when the extension reloads and the person then types and submits',
    async ({ extContext, worker, connected: ext, routeLog }) => {
      test.setTimeout(180_000);
      await worker.evaluate(() => (globalThis as unknown as { chrome: { storage: { session: {
        set(entries: Record<string, unknown>): Promise<void> } } } }).chrome.storage.session.set({ 'e2e:engine': true }));
      routeLog.serve({
        ...routesOf('greenhouse/affirm-job'),
        [`${BOARD_API}/schools?term=The+University+of+Texas+at+Austin&page=1`]:
          searchAnswer(['The University of Texas at Austin', 'The University of Texas at Dallas']),
        [`${BOARD_API}/disciplines?term=Computer+Science&page=1`]: searchAnswer(['Computer Science', 'Computer Engineering']),
      });
      const page = await extContext.newPage();
      // Every uncaught error and rejection in the page's every world, the extension's isolated one included.
      const cdp = await extContext.newCDPSession(page);
      const thrown: string[] = [];
      cdp.on('Runtime.exceptionThrown', ({ exceptionDetails }) => {
        const words = exceptionDetails.exception?.description ?? exceptionDetails.text;
        const where = exceptionDetails.url ?? exceptionDetails.stackTrace?.callFrames[0]?.url ?? '';
        thrown.push(`${words.split('\n')[0]} @ ${where}`);
      });
      // The page's worlds: the engine runs in the extension's own (isolated) one.
      const worlds: Array<{ id: number; name: string; auxData?: { type?: string; frameId?: string } }> = [];
      cdp.on('Runtime.executionContextCreated', ({ context }) => worlds.push(context));
      await cdp.send('Runtime.enable');
      await page.goto(FORM);
      await expect(page.locator('#first_name')).toBeVisible();
      await ext.fill(page);
      await expect(page.locator('#first_name')).toHaveValue(GOLDEN.first, { timeout: 60_000 });
      await expect(page.locator('#last_name')).toHaveValue(GOLDEN.last);
      expect(thrown).toEqual([]);

      // The extension reloads (as the person's reload in chrome://extensions, or an update, does): its worker goes, and
      // the page's copy of the engine is cut off from it (a new worker starts only when something wakes it).
      const gone = new Promise<void>((done) => worker.once('close', () => done()));
      await worker.evaluate(() => (globalThis as unknown as { chrome: { runtime: { reload(): void } } }).chrome.runtime
        .reload()).catch(() => undefined);
      await gone;
      await page.waitForTimeout(3_000);

      // The person types, then presses the page's own Submit (its form kept from leaving: the page stays to be read).
      await page.evaluate(() => document.addEventListener('submit', (event) => event.preventDefault(), true));
      await page.locator('#last_name').fill('Rivera-Lopez');
      await page.locator('#last_name').press('Tab');
      await page.locator(SUBMIT).first().click();
      await page.waitForTimeout(3_000);
      expect(thrown).toEqual([]);

      // The site filler the engine left asks the worker, as its own listeners and timers do (Rippling's location,
      // Greenhouse's education): the ask goes unanswered, and nothing is thrown.
      const engineWorld = worlds.filter((context) => context.auxData?.type === 'isolated'
        && !context.name.startsWith('__playwright')).at(-1);
      expect(engineWorld?.name).toBeTruthy();
      const { result } = await cdp.send('Runtime.evaluate', { contextId: engineWorld!.id, returnByValue: true, expression: ASK });
      expect(result.value).toBe('asked');
      await page.waitForTimeout(2_000);
      expect(thrown).toEqual([]);
    });
});
