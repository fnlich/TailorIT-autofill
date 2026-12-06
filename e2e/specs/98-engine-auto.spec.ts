/*
 * The auto-apply agent and the sequential queue with the autofill engine on (engine/README.md "Steps of a run" and
 * "Next, Submit and the confirmation"), on Greenhouse's application as a person reaches it (fixtures/greenhouse/
 * affirm-job, served at its real address):
 * - the run attaches the engine (engine/attach) and has its step filled by the reference's Greenhouse filler
 *   (engine/fill, then engine/poll: the worker's log says so);
 * - the agent's Submit is the one the reference's submission rules name (ATS_SUBMISSION_RULES.greenhouse.button),
 *   pressed the way the reference pressed it, under the extension's own checks (Submit mode Auto for the agent, the
 *   required fields left); the confirmation Greenhouse draws in place is read by the reference's success rules
 *   (findCompletionMatches, new since the press), and the mock is told the result (submitted);
 * - a queued tab fills the same way with the person's own settings (Submit Manual): its run rests for the person, its
 *   job Ready for you, nothing submitted.
 * A converted snapshot runs no script of Greenhouse's, so its react-select questions (country and phone code, location,
 * the education block, the screening and demographic questions) cannot be answered by any filler there: the page's
 * own small script below takes them out as the page loads, leaving the questions a page without React still answers
 * (names, email, the resume, the links, the company), and stands for Greenhouse's on submit: it posts nothing, draws
 * Greenhouse's confirmation (div.confirmation > div.confirmation__content) in the form's place at /confirmation, and
 * counts the submissions on the body. Greenhouse's public board, which the filler asks for the job's country when the
 * page names none, answers 404 (not listed).
 * The e2e build runs the engine only where a spec turns it on (storage.session `e2e:engine`, background/index.ts).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Page, Worker } from '@playwright/test';
import { DEFAULT_SETTINGS } from '../helpers/settings.ts';
import { expect, test } from '../fixtures.ts';
import type { Extension } from '../helpers/extension.ts';
import { GOLDEN, GOLDEN_PROFILE } from '../helpers/golden.ts';
import { mock } from '../helpers/mock.ts';
import type { RouteMap } from '../routes.ts';

const FORM = 'https://job-boards.greenhouse.io/affirm/jobs/8011375003';
const BOARD = 'https://boards-api.greenhouse.io/v1/boards/affirm/jobs/8011375003';
const NOT_LISTED = { body: '{"status":404}', contentType: 'application/json', status: 404 };

const routesOf = (fixture: string) => JSON.parse(readFileSync(resolve(`fixtures/${fixture}.routes.json`), 'utf8')) as RouteMap;

/** The page's own script (module header): the react-select questions out, Greenhouse's submit stood for. */
const PAGE_SCRIPT = `<script>
(() => {
  const combo = '[role="combobox"], .select__container';
  for (const block of document.querySelectorAll('.application--questions > *')) if (block.querySelector(combo)) block.remove();
  document.querySelector('.education--container')?.remove();
  document.querySelector('#demographic-section')?.remove();
  document.body.dataset.submitted = '0';
  const form = document.getElementById('application-form');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    document.body.dataset.submitted = String(Number(document.body.dataset.submitted) + 1);
    const box = document.createElement('div');
    box.className = 'confirmation';
    const content = document.createElement('div');
    content.className = 'confirmation__content';
    const heading = document.createElement('h1');
    heading.textContent = 'Thank you for applying to Affirm!';
    content.append(heading);
    box.append(content);
    document.querySelector('main').replaceChildren(box);
    history.pushState({}, '', location.pathname + '/confirmation');
  });
})();
</script>`;

/** Greenhouse's application with the page's own script (module header), at its real address. */
function formRoutes(): RouteMap {
  const html = readFileSync(resolve('fixtures/greenhouse/affirm-job.html'), 'utf8');
  return { ...routesOf('greenhouse/affirm-job'), [BOARD]: NOT_LISTED,
    [FORM]: { body: html.replace('</body>', `${PAGE_SCRIPT}</body>`), contentType: 'text/html; charset=utf-8' } };
}

/** A queue task, as TailorIT's GET /agent/next (and the queue's opened route) answers it. */
function task(n: number, title: string) {
  return { id: `0000000${n}-cccc-4bbb-8ccc-00000000980${n}`, jobId: 9800 + n, url: FORM, company: 'Affirm', title,
    resumeId: null };
}

const results = async () => (await mock.agent()).results;

/** Turns the engine on (or off) for the runs that follow (the e2e build's switch). */
async function engine(worker: Worker, on: boolean): Promise<void> {
  await worker.evaluate((value) => (globalThis as unknown as { chrome: { storage: { session: {
    set(entries: Record<string, unknown>): Promise<void> } } } }).chrome.storage.session.set({ 'e2e:engine': value }), on);
}

/** The next window the agent or the queue opens for the form: its page, once it shows that address. */
async function openedPage(ext: Extension): Promise<Page> {
  const page = await ext.context.waitForEvent('page', { predicate: (opened) => opened.url().startsWith(FORM)
    || opened.url() === 'about:blank', timeout: 30_000 });
  await page.waitForURL((address) => address.href.startsWith(FORM), { timeout: 30_000 });
  return page;
}

/** How many times the worker logged `code` with `flag: true` (its log, value-free). */
const logged = (logs: () => Array<{ source: string; text: string }>, code: string, flag: string) => logs()
  .filter((entry) => entry.source !== 'page' && entry.text.includes(code) && entry.text.includes(`${flag}: true`))
  .length;

/** The golden profile's answers in the boxes the page kept. */
async function expectFilled(page: Page): Promise<void> {
  await expect(page.locator('#first_name')).toHaveValue(GOLDEN.first, { timeout: 60_000 });
  await expect(page.locator('#last_name')).toHaveValue(GOLDEN.last);
  await expect(page.locator('#email')).toHaveValue(GOLDEN.email);
  await expect(page.locator('#question_32965827003')).toHaveValue(GOLDEN_PROFILE.links.linkedin);
  await expect(page.locator('#question_32965828003')).toHaveValue(GOLDEN_PROFILE.experience[0]!.company);
}

test.beforeEach(async ({ worker }) => engine(worker, true));
test.afterEach(async ({ ext, worker }) => {
  await ext.send({ v: 1, type: 'agent/set', on: false });
  await ext.send({ v: 1, type: 'queue/stop' });
  await ext.data({ v: 1, type: 'settings/save', settings: DEFAULT_SETTINGS });
  await engine(worker, false);
});

test.describe('auto-apply with the autofill engine', () => {
  test("the agent fills with the reference filler, submits with the reference's Submit and reads its confirmation",
    async ({ connected: ext, routeLog, logs }) => {
      test.setTimeout(180_000);
      routeLog.serve(formRoutes());
      await mock.queueAgent([task(1, 'Senior Backend Engineer')]);
      const opened = openedPage(ext);
      const answer = await ext.data<{ on: boolean }>({ v: 1, type: 'agent/set', on: true, confirmed: true });
      expect(answer.on).toBe(true);
      const page = await opened;

      await expect.poll(async () => (await results()).length, { timeout: 120_000 }).toBeGreaterThanOrEqual(1);
      expect((await results())[0]).toMatchObject({ id: task(1, '').id, body: { state: 'submitted', reason: null,
        submitPressed: true } });
      expect(logged(logs, 'engine.attached', 'attached')).toBeGreaterThanOrEqual(1);
      expect(logged(logs, 'engine.step-started', 'started')).toBeGreaterThanOrEqual(1);
      await expect.poll(() => page.isClosed(), { timeout: 15_000 }).toBe(true);
      expect(await mock.requestsTo('POST /api/autofill/applied')).toEqual([]);
      expect(routeLog.submitted).toEqual([]);
      expect((await mock.agent()).rows.map((row) => row.state)).toEqual(['submitted']);
    });

  test('a queued tab fills with the reference filler and rests for the person, its job Ready for you', async ({
    connected: ext, routeLog, logs }) => {
    test.setTimeout(150_000);
    routeLog.serve(formRoutes());
    await mock.queueAgent([task(4, 'Site Engineer')]);
    await ext.data({ v: 1, type: 'settings/save', settings: { ...DEFAULT_SETTINGS,
      queue: { ...DEFAULT_SETTINGS.queue, durationSec: 1.5, accelerationSec: 0.5 } } });
    const opened = openedPage(ext);
    expect(await ext.data({ v: 1, type: 'queue/start' })).toMatchObject({ phase: 'running', total: 1 });
    const page = await opened;
    await expectFilled(page);
    await expect.poll(async () => (await ext.data<{ items: Array<{ status: string }> }>({ v: 1, type: 'queue/list',
      offset: 0 })).items.map((item) => item.status), { timeout: 60_000 }).toEqual(['ready']);
    expect(logged(logs, 'engine.attached', 'attached')).toBeGreaterThanOrEqual(1);
    expect(logged(logs, 'engine.step-started', 'started')).toBeGreaterThanOrEqual(1);
    expect(await page.evaluate(() => document.body.dataset.submitted)).toBe('0');
    expect(routeLog.submitted).toEqual([]);
    expect((await mock.agent()).results).toEqual([]);
  });
});
