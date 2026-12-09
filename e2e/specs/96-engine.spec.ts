/*
 * The autofill engine end to end (engine/README.md): on a page whose frame one of the reference extension's site
 * fillers owns, the panel's Autofill starts the extension's run there as before, which attaches the engine
 * (engine/attach) and has each step filled by that filler (engine.js, injected by the worker: engine/fill, then
 * engine/poll), not by the extension's own adapters. Greenhouse's application (fixtures/greenhouse/affirm-job, served
 * at its real address, its school and discipline searches answered by stand-ins of Greenhouse's board API):
 * - while the filler works, the frame's live report is the engine's (its rows keyed `engine|...`, adapter greenhouse);
 * - the filler writes the golden profile into the page's own boxes (names, email, the phone without its country code,
 *   the LinkedIn and GitHub links, the current company), its answers coming from the worker's planner under the run;
 * - the snapshot's selects are react-select without React (a converted page runs no script), so the filler keeps
 *   waiting on their menus: Stop reaches it, and the run's report rests as stopped with what the page shows filled
 *   (content/engine-step.ts);
 * - nothing is submitted, and nothing reaches a request the routes do not serve.
 * Lever's application (fixtures/lever/location-open) and Jobvite's first step (fixtures/jobvite/jr6-sikich-step1-resume):
 * - the reference's Lever and Jobvite fillers fill the top frame; the run's rows are what the page then shows: Lever's
 *   one page rests for review, Jobvite's first step (the reference names its Next, a step that is not the last) waits
 *   for the person's Next (Next mode Manual, the default);
 * - the page's hCaptcha frame (Lever) and LinkedIn's apply widget (Jobvite) name the ATS page in their address, which
 *   the reference's frame rule matches as text, yet the engine enters neither: a CAPTCHA vendor's frame and LinkedIn's
 *   run no script of the extension (bridge.ts engineMayEnter), so the top frame is the tab's only report;
 * - both resume boxes take the person's resume from TailorIT.
 * Workday's Self Identify step (fixtures/workday/danafarber-self-identify), 2026-12-08 (the owner: "This is not working on
 * extension (can't select)"): the reference's Workday filler ticks the disability form's box for the profile's answer
 * (the golden profile declines: "I do not want to answer"), the worker having planned the boxes under the form's title
 * (background/engine/answerer.ts plannedLabel). A converted page runs no script, so the page's own state of a box
 * (aria-checked, which the filler reads) follows its check as Workday's React keeps it.
 * Ashby's application (fixtures/ashby/incident-closed), 2026-12-08 (the owner, on an Ashby form whose screening Yes/No
 * questions were left empty): the reference's Ashby filler presses the Yes or the No of each question, the profile's
 * answer to visa sponsorship (No) and TailorIT's AI's to a question no rule reads ("Are you happy to work from our office
 * at least 3 days a week?": the mock answers a choice with its first option, Yes), the worker having planned each pair
 * as one choice (background/engine/answerer.ts isYesNoPair). A converted page runs no script, so a button's
 * aria-pressed (which the filler reads) follows its click as Ashby's React keeps it.
 * UltiPro's application (fixtures/ultipro/jr7-ultipro2-apply-1), 2026-12-08: the reference sends a group of radio
 * buttons as a checkbox rule; the engine's build marks it (engine/build.mjs SOURCE_PATCHES), the worker plans it as one
 * choice, and the reference's UltiPro filler chooses the profile's answer: "Please select the highest level of education
 * you have attained." takes the golden profile's Bachelor's degree.
 * The e2e build runs the engine only where a spec turns it on (storage.session `e2e:engine`, background/index.ts), so
 * the other specs keep testing the extension's own adapters, which fill every frame no reference filler claims.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '../fixtures.ts';
import { GOLDEN, GOLDEN_PROFILE } from '../helpers/golden.ts';
import type { Extension } from '../helpers/extension.ts';
import type { RouteAnswer, RouteMap } from '../routes.ts';
import type { FrameReport } from '../../src/shared/report';
import type { Worker } from '@playwright/test';

const FORM = 'https://job-boards.greenhouse.io/affirm/jobs/8011375003';
const BOARD_API = 'https://boards.greenhouse.io/v1/boards/affirm/education';
const LEVER = 'https://jobs.lever.co/thinkahead/19f1f5f1-4d28-4d0d-b047-b3f9b6031091/apply';
const JOBVITE = 'https://jobs.jobvite.com/sikichcareers/job/oEB1AfwA/apply';
const WORKDAY_SELF_IDENTIFY = 'https://danafarber.wd5.myworkdayjobs.com/en-US/dana-farbernonrecruit/job/'
  + 'Boston-Job-Posting-Location/REDACTED-II_JR-8845/apply/autofillWithResume';
const ASHBY_INCIDENT = 'https://jobs.ashbyhq.com/incident/3273dd8c-b333-4cf1-859a-431fba8e7f17/application';
const ULTIPRO_APPLY = 'https://recruiting.ultipro.com/pre1019prsd/JobBoard/4c05f321-903e-43d5-a4c0-5d9dd55dc34d/'
  + 'OpportunityApply?opportunityId=4d20739d-b2f5-4343-8f02-4a1fb28b5cc2';

const routesOf = (fixture: string) => JSON.parse(readFileSync(resolve(`fixtures/${fixture}.routes.json`), 'utf8')) as RouteMap;

/** A page of Greenhouse's education search, as its board API answers one. */
function searchAnswer(texts: readonly string[]): RouteAnswer {
  return { body: JSON.stringify({ items: texts.map((text, id) => ({ id: id + 1, text })), meta: { more: false } }),
    contentType: 'application/json' };
}

/** Turns the engine on (or off) for the presses that follow (the e2e build's switch). */
async function engine(worker: Worker, on: boolean): Promise<void> {
  await worker.evaluate((value) => (globalThis as unknown as { chrome: { storage: { session: {
    set(entries: Record<string, unknown>): Promise<void> } } } }).chrome.storage.session.set({ 'e2e:engine': value }), on);
}

/** A label's words as the run's rows compare them (content/engine-step.ts labelWords). */
const words = (label: string) => label.toLowerCase().replace(/\brequired\b/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** The labels of a report's filled rows, as words. */
const filledLabels = (report: FrameReport) => report.fields.filter((row) => row.status === 'filled')
  .map((row) => words(row.label));

/** The top frame's report once its run waits for the person's Next. */
async function waitingForNext(ext: Extension, tabId: number): Promise<FrameReport> {
  const held: { report: FrameReport | null } = { report: null };
  await expect.poll(async () => {
    held.report = (await ext.reports(tabId)).find((each) => each.frameId === 0) ?? null;
    return held.report === null ? 'no report' : `${held.report.mode} ${held.report.status}`;
  }, { timeout: 60_000, intervals: [200, 300, 500] }).toBe('fill wait-transition');
  return held.report!;
}

test.describe('the autofill engine (the reference site fillers)', () => {
  test.beforeEach(async ({ worker }) => engine(worker, true));
  test.afterEach(async ({ worker }) => engine(worker, false));

  test("fills Greenhouse's application with the reference filler, reports it, and stops on Stop", async ({ extContext,
    connected: ext, routeLog }) => {
    test.setTimeout(120_000);
    routeLog.serve({
      ...routesOf('greenhouse/affirm-job'),
      [`${BOARD_API}/schools?term=The+University+of+Texas+at+Austin&page=1`]:
        searchAnswer(['The University of Texas at Austin', 'The University of Texas at Dallas']),
      [`${BOARD_API}/disciplines?term=Computer+Science&page=1`]: searchAnswer(['Computer Science', 'Computer Engineering']),
    });
    const page = await extContext.newPage();
    await page.goto(FORM);
    await expect(page.locator('#first_name')).toBeVisible();
    const tabId = await ext.fill(page);

    await expect(page.locator('#first_name')).toHaveValue(GOLDEN.first, { timeout: 60_000 });
    await expect(page.locator('#last_name')).toHaveValue(GOLDEN.last);
    await expect(page.locator('#email')).toHaveValue(GOLDEN.email);
    await expect(page.locator('#phone')).toHaveValue('5125550147');
    await expect(page.locator('#question_32965827003')).toHaveValue(GOLDEN_PROFILE.links.linkedin);
    await expect(page.locator('#question_32965836003')).toHaveValue(GOLDEN_PROFILE.links.github);
    await expect(page.locator('#question_32965828003')).toHaveValue(GOLDEN_PROFILE.experience[0]!.company);

    await expect.poll(async () => {
      const report = (await ext.reports(tabId)).find((each) => each.frameId === 0);
      return report?.fields.filter((row) => row.key.startsWith('engine|') && row.status === 'filled').map((row) => row.label);
    }, { timeout: 30_000 }).toEqual(expect.arrayContaining(['First Name', 'Last Name', 'Email', 'Phone']));
    const live = (await ext.reports(tabId)).find((each) => each.frameId === 0)!;
    expect(live.adapter).toBe('greenhouse');

    await ext.data({ v: 1, type: 'panel/cancel', tabId });
    const stopped = await ext.settled(tabId, { timeout: 30_000 });
    expect(stopped.status).toBe('stopped');
    expect(filledLabels(stopped)).toEqual(expect.arrayContaining(['first name', 'last name', 'email', 'phone']));
    expect(page.url()).toBe(FORM);
    expect(routeLog.submitted).toEqual([]);
  });

  test("fills Lever's application with the reference filler, and never enters its hCaptcha frame", async ({ extContext,
    connected: ext, routeLog }) => {
    test.setTimeout(120_000);
    routeLog.serve(routesOf('lever/location-open'));
    const page = await extContext.newPage();
    // 2026-12-08 (the owner, from Chrome's Errors page): Lever's email pattern is no regular expression to Chrome, which
    // says so the first time the box's validity is read with a value in it. The engine's reads never compile it
    // (engine/entries/validity.js), so that message is never the extension's.
    const patternSaid: string[] = [];
    page.on('console', (message) => {
      if (message.text().startsWith('Pattern attribute value')) patternSaid.push(message.location().url);
    });
    await page.goto(LEVER);
    await expect(page.locator('input[name="name"]')).toBeVisible();
    const tabId = await ext.fill(page);

    await expect(page.locator('input[name="name"]')).toHaveValue(GOLDEN.full, { timeout: 60_000 });
    await expect(page.locator('input[name="email"]')).toHaveValue(GOLDEN.email);
    await expect.poll(async () => (await page.locator('input[name="phone"]').inputValue()).replace(/\D/g, ''))
      .toBe(GOLDEN.phoneDigits);
    await expect(page.locator('input[name="org"]')).toHaveValue(GOLDEN_PROFILE.experience[0]!.company);
    await expect(page.locator('input[name="urls[LinkedIn]"]')).toHaveValue(GOLDEN_PROFILE.links.linkedin);
    await expect(page.locator('input[name="urls[GitHub]"]')).toHaveValue(GOLDEN_PROFILE.links.github);

    const settled = await ext.settled(tabId, { timeout: 60_000 });
    expect(settled.adapter).toBe('lever');
    expect(filledLabels(settled))
      .toEqual(expect.arrayContaining(['full name', 'email', 'phone', 'current company', 'linkedin url', 'resume cv']));
    expect(await page.locator('input[type="file"]').first().evaluate((input) => (input as HTMLInputElement).files?.length))
      .toBe(1);
    expect((await ext.reports(tabId)).map((report) => report.frameId)).toEqual([0]);
    expect(patternSaid.filter((url) => url.startsWith('chrome-extension://'))).toEqual([]);
    expect(page.url()).toBe(LEVER);
    expect(routeLog.submitted).toEqual([]);
  });

  test("fills Jobvite's first step with the reference filler, its resume too, and never enters LinkedIn's widget",
    async ({ extContext, connected: ext, routeLog }) => {
      test.setTimeout(120_000);
      routeLog.serve(routesOf('jobvite/jr6-sikich-step1-resume'));
      const page = await extContext.newPage();
      await page.goto(JOBVITE);
      const first = page.locator('#jv-field-yfOf0fw2');
      await expect(first).toBeVisible();
      const tabId = await ext.fill(page);

      await expect(first).toHaveValue(GOLDEN.first, { timeout: 60_000 });
      await expect(page.locator('#jv-field-ygOf0fw3')).toHaveValue(GOLDEN.last);
      await expect(page.locator('#jv-field-yhOf0fw4')).toHaveValue(GOLDEN.email);
      await expect(page.locator('#jv-field-ymOf0fw9')).toHaveValue(GOLDEN.city);

      const waiting = await waitingForNext(ext, tabId);
      expect(waiting.adapter).toBe('jobvite');
      expect(filledLabels(waiting))
        .toEqual(expect.arrayContaining(['first name', 'last name', 'email address', 'phone']));
      expect(await page.locator('input[type="file"]').first().evaluate((input) => (input as HTMLInputElement).files?.length))
        .toBe(1);
      expect((await ext.reports(tabId)).map((report) => report.frameId)).toEqual([0]);
      expect(page.url()).toBe(JOBVITE);
      expect(routeLog.submitted).toEqual([]);
    });

  test("ticks the box of Workday's disability form for the profile's answer, with the reference filler",
    async ({ extContext, connected: ext, routeLog }) => {
      test.setTimeout(120_000);
      routeLog.serve(routesOf('workday/danafarber-self-identify'));
      const page = await extContext.newPage();
      // Workday's React keeps a box's aria-checked with its check; the converted page runs none of it.
      await page.addInitScript(() => document.addEventListener('change', (event) => {
        const box = event.target;
        if (box instanceof HTMLInputElement && box.type === 'checkbox') box.setAttribute('aria-checked', String(box.checked));
      }, true));
      await page.goto(WORKDAY_SELF_IDENTIFY);
      const box = (words: string) => page.locator('fieldset[data-automation-id="disabilityStatus-CheckboxGroup"] '
        + 'div[role="cell"]').filter({ hasText: words }).locator('input[type="checkbox"]');
      await expect(box('I do not want to answer')).toBeVisible();
      const tabId = await ext.fill(page);

      await expect(box('I do not want to answer')).toHaveAttribute('aria-checked', 'true', { timeout: 60_000 });
      await expect(box('I do not want to answer')).toBeChecked();
      for (const other of ['Yes, I have a disability', 'No, I do not have a disability']) {
        await expect(box(other)).not.toBeChecked();
      }
      expect((await ext.reports(tabId)).find((report) => report.frameId === 0)?.adapter).toBe('workday');

      await ext.data({ v: 1, type: 'panel/cancel', tabId });
      await ext.settled(tabId, { timeout: 30_000 });
      expect(page.url()).toBe(WORKDAY_SELF_IDENTIFY);
      expect(routeLog.submitted).toEqual([]);
    });

  test("presses Ashby's Yes or No for the profile's answer and the AI's, with the reference filler",
    async ({ extContext, connected: ext, routeLog, tailorit }) => {
      // Each field waits up to 15 s for Ashby's save of it (the reference's ashby/save-commit.js), which a converted page
      // never makes, so the questions are reached a minute or more in.
      test.setTimeout(240_000);
      await tailorit.scenario('ai-answer');
      routeLog.serve(routesOf('ashby/incident-closed'));
      const page = await extContext.newPage();
      // Ashby's place search finds nothing for the profile's city and its school search answers nothing (Location is left
      // for the person; not this test's subject). The worker asks for places, so the context's route answers them.
      await extContext.route(/^https:\/\/jobs\.ashbyhq\.com\/api\/non-user-graphql\?/, (route) => (route.request().url()
        .includes('op=ApiAutocompleteGeoLocation') ? route.fulfill({ contentType: 'application/json',
          body: JSON.stringify({ data: { autocompleteGeoLocation: { suggestions: [] } } }) })
        : route.abort('blockedbyclient')));
      // Ashby's React keeps a Yes/No button's aria-pressed with its click; the converted page runs none of it.
      await page.addInitScript(() => document.addEventListener('click', (event) => {
        const pressed = event.target instanceof Element
          ? event.target.closest('.ashby-application-form-input-yesno-option') : null;
        if (pressed === null || pressed.parentElement === null) return;
        for (const option of pressed.parentElement.querySelectorAll('.ashby-application-form-input-yesno-option')) {
          option.setAttribute('aria-pressed', String(option === pressed));
        }
      }, true));
      await page.goto(ASHBY_INCIDENT);
      const option = (question: string, answer: 'yes' | 'no') => page.locator('.ashby-application-form-field-entry')
        .filter({ has: page.locator('label', { hasText: question }) }).locator(`button[data-option="${answer}"]`);
      const OFFICE = 'Are you happy to work from our office at least 3 days a week?';
      const SPONSORSHIP = 'Do you require visa sponsorship to work in the United States?';
      await expect(option(OFFICE, 'yes')).toBeVisible();
      const tabId = await ext.fill(page);

      await expect(option(OFFICE, 'yes')).toHaveAttribute('aria-pressed', 'true', { timeout: 150_000 });
      await expect(option(OFFICE, 'no')).toHaveAttribute('aria-pressed', 'false');
      await expect(option(SPONSORSHIP, 'no')).toHaveAttribute('aria-pressed', 'true', { timeout: 60_000 });
      await expect(option(SPONSORSHIP, 'yes')).toHaveAttribute('aria-pressed', 'false');
      expect((await ext.reports(tabId)).find((report) => report.frameId === 0)?.adapter).toBe('ashby');

      await ext.data({ v: 1, type: 'panel/cancel', tabId });
      await ext.settled(tabId, { timeout: 30_000 });
      expect(page.url()).toBe(ASHBY_INCIDENT);
      expect(routeLog.submitted).toEqual([]);
    });

  test("chooses UltiPro's radio button for the profile's answer, with the reference filler",
    async ({ extContext, connected: ext, routeLog }) => {
      test.setTimeout(120_000);
      routeLog.serve(routesOf('ultipro/jr7-ultipro2-apply-1'));
      const page = await extContext.newPage();
      await page.goto(ULTIPRO_APPLY);
      const education = page.locator('input[name="MultipleChoiceResponse3"]');
      const choice = (words: string) => page.locator('label.radio').filter({ hasText: words })
        .locator('input[name="MultipleChoiceResponse3"]');
      await expect(education.first()).toBeAttached();
      const tabId = await ext.fill(page);

      await expect(choice("Bachelor's level degree")).toBeChecked({ timeout: 60_000 });
      await expect(page.locator('input[name="MultipleChoiceResponse3"]:checked')).toHaveCount(1);
      expect((await ext.reports(tabId)).find((report) => report.frameId === 0)?.adapter).toBe('ultipro');

      await ext.data({ v: 1, type: 'panel/cancel', tabId });
      await ext.settled(tabId, { timeout: 30_000 });
      expect(routeLog.submitted).toEqual([]);
    });
});
