/*
 * v3 Phase 6 end to end: Sign-in mode Auto on a Workday tenant's account views (fixtures/synthetic/workday/account.html,
 * drawn with the markup of the public capture of 2026-11-04/05), with a synthetic job-site sign-in saved in this
 * browser's Sign-up Information (jr6: never TailorIT's, which is asked nothing; nothing real is ever submitted: the page
 * posts nothing, and routes.ts fails a test that reaches /__submitted or any address it does not serve):
 * - jr6: the password set on the options page (Sign-up Information), then Sign up & Autofill on Create Account: the email,
 *   the password twice, the terms, Create Account pressed; no log line and no request holds the password;
 * - from the landing, Sign-in Auto presses "Sign in with email" (its prelude), types the email and the password into
 *   Workday's form, which has no method and no action, presses the visible click_filter (never the aria-hidden button
 *   under it), never types into the beecatcher honeypot, and keeps the browser from sending the form itself as a GET
 *   while it watches; the run then fills the step that follows in the same flow page;
 * - on Create Account it types the password twice and ticks the account's own terms box, which the page marks required
 *   nowhere;
 * - Forgot Password is the person's: the run pauses there, types nothing and asks for nothing, Auto or not;
 * - jr6: with Sign-in on Manual and a password saved, "Sign in with email" is pressed and the email and the password
 *   typed, Sign In left to the person, whose own press then never lets the browser send the form as a GET (the jr6
 *   review's sec-1); with none saved the landing is the person's, and nothing is asked.
 * jr6 SHELL-A (FIXPLAN §6.12 items 1 and 4; WD-02, WD-05), Sign-in on Auto with the dummies saved, on the same page's
 * jr6 states (its header):
 * - Create Account whose "Password Requirements" ask more characters than the saved password has: nothing typed (not even
 *   the email) and nothing pressed, the page's toast naming the rule in our words, the log naming the rule's kind alone
 *   (never the password or its length); the same list with its minimum met: typed and pressed as before;
 * - Sign In showing on arrival that the account waits for its email to be verified: nothing typed or pressed, the toast
 *   saying to confirm the email first;
 * - Sign In the site refuses (a wrong email or password), on Auto: pressed once, never again; since 2026-12-08 its
 *   Create Account pressed next, the account made and the next step filled (before, the toast said the site did not
 *   accept the saved sign-in).
 * The application's steps (the owner's signed-in snapshots of 2026-11-06; fixtures/synthetic/workday/steps.html, drawn
 * with their markup), Next on Auto:
 * - My Information: the Country dropdown chosen through its own list (its button's click, then the option's), the names
 *   and the address typed, then its Save and Continue pressed by the run, once;
 * - My Experience: "Add Another" pressed once for the profile's second position, both blocks filled and the current
 *   job's "I currently work here" ticked; its Next left to the person while the required From date (Workday's 1 px spin
 *   buttons, never written) is empty;
 * - Review, the bar's last step: the run rests at review, and its Submit is never pressed (Submit on Manual).
 */
import type { Page } from '@playwright/test';
import { applicationKey } from '../../src/adapters/application-key';
import { parseWorkdayUrl } from '../../src/adapters/workday/url';
import { COPY } from '../../src/shared/copy';
import { DEFAULT_SETTINGS } from '../helpers/settings.ts';
import { expect, test } from '../fixtures.ts';
import type { Extension } from '../helpers/extension.ts';
import { mock } from '../helpers/mock.ts';
import { PageUi } from '../helpers/page-ui.ts';
import { deletePassword, savePassword, SIGNUP_DUMMY } from '../helpers/signup.ts';
import { runAt } from '../helpers/wizard.ts';

const ACCOUNT_PAGE = 'fixtures/synthetic/workday/account.html';
const HOST = 'tailoritfixture.wd5.myworkdayjobs.com';
const ACCOUNT = `https://${HOST}/en-US/careers/job/x/Fixture-Engineer_JR-0000001/apply/applyManually`;
/** The sign-in saved in Sign-up Information: the fixture's own dummies. */
const DUMMY = SIGNUP_DUMMY;

const datasetOf = (page: Page, key: string) => page.evaluate((name) => document.body.dataset[name] ?? null, key);

/** jr6: the dummies saved in this browser's Sign-up Information, and Sign-in on `mode`. */
async function withSignIn(ext: Extension, mode: 'auto' | 'manual' = 'auto'): Promise<void> {
  await savePassword(ext);
  await ext.data({ v: 1, type: 'settings/save', settings: { ...DEFAULT_SETTINGS,
    modes: { ...DEFAULT_SETTINGS.modes, signIn: mode } } });
}

test.afterEach(async ({ ext }) => {
  await ext.data({ v: 1, type: 'settings/save', settings: DEFAULT_SETTINGS });
  await deletePassword(ext);
  await ext.send({ v: 1, type: 'auth/disconnect' });
});

test.describe('Sign-in mode Auto on Workday (v3 Phase 6)', () => {
  test('signs in from the landing: "Sign in with email", the email and the password, the click_filter, never a GET; then fills the next step', async ({ extContext, connected: ext, routeLog }) => {
    await withSignIn(ext);
    const page = await extContext.newPage();
    routeLog.serve({ [ACCOUNT]: ACCOUNT_PAGE });
    await page.goto(ACCOUNT);
    const tabId = await ext.fill(page);
    await expect.poll(() => datasetOf(page, 'submits'), { timeout: 30_000 }).toBe('1');
    expect(await datasetOf(page, 'emailOk')).toBe('true');
    expect(await datasetOf(page, 'passwordOk')).toBe('true');
    expect(await datasetOf(page, 'beeEmpty')).toBe('true');
    await expect.poll(() => datasetOf(page, 'nativeGet')).toBe('prevented');
    // jr6: the sign-in is this browser's own: TailorIT is asked for none.
    expect(await mock.requestsTo('GET /api/autofill/credentials')).toEqual([]);
    // The run goes on: the step that follows in the same flow page is filled.
    await expect.poll(async () => page.locator('#first').inputValue(), { timeout: 30_000 }).not.toBe('');
    const report = (await ext.reports(tabId)).find((each) => each.frameId === 0);
    expect(report?.notices.map((notice) => notice.code)).not.toContain('sign-in-failed');
    // Nothing of the password reached storage, the address or a request the routes did not serve.
    expect(JSON.stringify(await ext.storage())).not.toContain(DUMMY.password);
    expect(page.url()).toBe(ACCOUNT);
    expect(routeLog.unexpected).toEqual([]);
    expect(routeLog.submitted).toEqual([]);
  });

  test('jr6: the password set in Options; Sign up & Autofill on Create Account types it twice, ticks the terms and presses; no log line and no request holds it', async ({ extContext, connected: ext, routeLog, logs }) => {
    // Options › Sign-up Information, as the person fills it: the email, the password, the rules met, Save.
    const options = await ext.page();
    await options.goto(ext.url('options.html#settings-signup'));
    const card = options.locator('[data-card="signup"]');
    await expect(card.locator('[data-signup]')).toHaveAttribute('data-signup-state', 'not-set');
    await card.locator('input[data-signup-email]').fill(DUMMY.email);
    await card.locator('input[data-signup-password]').fill(DUMMY.password);
    await expect(card.locator('[data-signup-rules] li[data-met="false"]')).toHaveCount(0);
    await card.locator('button[data-action="signup-save"]').click();
    await expect(card.locator('[data-signup]')).toHaveAttribute('data-signup-state', 'set');
    await expect(card.locator('input[data-signup-password]')).toHaveValue('');
    // Sign-in stays on Manual: the side panel's Sign up & Autofill is what presses here.
    const page = await extContext.newPage();
    const url = `${ACCOUNT}?view=create`;
    routeLog.serve({ [url]: ACCOUNT_PAGE });
    await page.goto(url);
    await ext.fill(page);
    await expect.poll(() => datasetOf(page, 'submits'), { timeout: 30_000 }).toBe('1');
    expect(await datasetOf(page, 'emailOk')).toBe('true');
    expect(await datasetOf(page, 'passwordOk')).toBe('true');
    expect(await datasetOf(page, 'confirmOk')).toBe('true');
    expect(await datasetOf(page, 'terms')).toBe('true');
    expect(await datasetOf(page, 'beeEmpty')).toBe('true');
    await expect.poll(() => datasetOf(page, 'nativeGet')).toBe('prevented');
    expect(routeLog.unexpected).toEqual([]);
    // Nothing secret in a log line (the pages', the content scripts', the worker's, the extension pages'), in a request
    // to TailorIT, or stored in the clear.
    const secretForms = [DUMMY.password, encodeURIComponent(DUMMY.password), Buffer.from(DUMMY.password).toString('base64')];
    const logged = JSON.stringify(logs());
    for (const form of secretForms) expect(logged).not.toContain(form);
    const requests = await mock.requests();
    expect(requests.length).toBeGreaterThan(0);
    const decoded = (text: string) => {
      try {
        return decodeURIComponent(text);
      } catch {
        return text;
      }
    };
    for (const request of requests) {
      const sent = JSON.stringify([request.path, request.query, decoded(request.query), request.headers, request.body]);
      for (const form of secretForms) expect(sent, request.path).not.toContain(form);
    }
    expect(await mock.requestsTo('GET /api/autofill/credentials')).toEqual([]);
    expect(JSON.stringify(await ext.storage())).not.toContain(DUMMY.password);
  });

  test('creates the account on Auto: the password twice, and the account’s own terms box ticked', async ({ extContext, connected: ext, routeLog }) => {
    await withSignIn(ext);
    const page = await extContext.newPage();
    const url = `${ACCOUNT}?view=create`;
    routeLog.serve({ [url]: ACCOUNT_PAGE });
    await page.goto(url);
    await ext.fill(page, { plain: true });
    await expect.poll(() => datasetOf(page, 'submits'), { timeout: 30_000 }).toBe('1');
    expect(await datasetOf(page, 'emailOk')).toBe('true');
    expect(await datasetOf(page, 'passwordOk')).toBe('true');
    expect(await datasetOf(page, 'confirmOk')).toBe('true');
    expect(await datasetOf(page, 'terms')).toBe('true');
    expect(await datasetOf(page, 'beeEmpty')).toBe('true');
    await expect.poll(() => datasetOf(page, 'nativeGet')).toBe('prevented');
    expect(routeLog.unexpected).toEqual([]);
  });

  test('pauses at Forgot Password for the person: nothing typed, nothing pressed, nothing asked', async ({ extContext, connected: ext, routeLog }) => {
    await withSignIn(ext);
    const page = await extContext.newPage();
    const url = `${ACCOUNT}?view=forgot`;
    routeLog.serve({ [url]: ACCOUNT_PAGE });
    await page.goto(url);
    const tabId = await ext.fill(page);
    const report = await ext.settled(tabId);
    expect(report.status).toBe('handoff');
    expect(report.pauseReason).toBe('forgot-password');
    expect(await page.locator('input[data-automation-id="email"]').inputValue()).toBe('');
    expect(await datasetOf(page, 'reset')).toBeNull();
    expect(await mock.requestsTo('GET /api/autofill/credentials')).toEqual([]);
  });

  test('jr6: with Sign-in on Manual and a password saved, types the sign-in and leaves Sign In to the person', async ({ extContext, connected: ext, routeLog }) => {
    await withSignIn(ext, 'manual');
    const page = await extContext.newPage();
    routeLog.serve({ [ACCOUNT]: ACCOUNT_PAGE });
    await page.goto(ACCOUNT);
    // A plain Autofill (the page's own launcher's): at this wall the side panel's button is Sign up & Autofill, which
    // would grant Sign-in Auto for the run (v4).
    const tabId = await ext.fill(page, { plain: true });
    // "Sign in with email" (no submission) shows the form, which gets the email and the password; Sign In is the person's.
    await expect(page.locator('input[data-automation-id="password"]')).toHaveValue(DUMMY.password, { timeout: 30_000 });
    await expect(page.locator('input[data-automation-id="email"]')).toHaveValue(DUMMY.email);
    const report = await ext.settled(tabId);
    expect(report.status).toBe('auth-needed');
    expect(report.notices.map((notice) => notice.code)).not.toContain('sign-in-auto');
    expect(await datasetOf(page, 'submits')).toBe('0');
    expect(await mock.requestsTo('GET /api/autofill/credentials')).toEqual([]);
    // The jr6 review (sec-1): the person's own press of Sign In, whose page script then clicks the hidden submit button,
    // never lets the browser send the form (no method, no action: a GET with the password in the address).
    await page.locator('[data-automation-id="click_filter"]').click();
    await expect.poll(() => datasetOf(page, 'submits')).toBe('1');
    expect(await datasetOf(page, 'passwordOk')).toBe('true');
    await expect.poll(() => datasetOf(page, 'nativeGet')).toBe('prevented');
    expect(page.url()).toBe(ACCOUNT);
    expect(routeLog.unexpected).toEqual([]);
    expect(routeLog.submitted).toEqual([]);
  });

  test('with Sign-in on Manual and no password saved leaves the landing to the person and asks for nothing', async ({ extContext, connected: ext, routeLog }) => {
    await ext.data({ v: 1, type: 'settings/save', settings: DEFAULT_SETTINGS });
    const page = await extContext.newPage();
    routeLog.serve({ [ACCOUNT]: ACCOUNT_PAGE });
    await page.goto(ACCOUNT);
    const tabId = await ext.fill(page, { plain: true });
    const report = await ext.settled(tabId);
    expect(report.status).toBe('auth-needed');
    expect(report.notices.map((notice) => notice.code)).not.toContain('sign-in-auto');
    // The landing stays as it was: no prelude pressed, nothing asked.
    await expect(page.locator('button[data-automation-id="SignInWithEmailButton"]')).toBeVisible();
    expect(await mock.requestsTo('GET /api/autofill/credentials')).toEqual([]);
  });
});

// ── jr6 SHELL-A (FIXPLAN §6.12 items 1 and 4; WD-02, WD-05) ──
test.describe('the page’s own password rules and its account errors (jr6 SHELL-A)', () => {
  /** The page's account boxes, as they read now. */
  const boxes = async (page: Page) => Promise.all(['email', 'password', 'verifyPassword'].map((id) =>
    page.locator(`input[data-automation-id="${id}"]`).count().then((count) => count === 0 ? null
      : page.locator(`input[data-automation-id="${id}"]`).inputValue())));
  /** Waits for the page's toast to say `words`. */
  async function toastSays(page: Page, words: string): Promise<void> {
    const ui = await PageUi.of(page);
    try {
      await expect.poll(() => ui.noticeTexts(), { timeout: 30_000 }).toContain(words);
    } finally {
      await ui.close();
    }
  }

  test('item 1: Create Account asking more characters than the saved password has: nothing typed or pressed, the rule said, never the password or its length', async ({ extContext, connected: ext, routeLog, logs }) => {
    await withSignIn(ext);
    const page = await extContext.newPage();
    const url = `${ACCOUNT}?view=create&rules=40`;
    routeLog.serve({ [url]: ACCOUNT_PAGE });
    await page.goto(url);
    await expect(page.locator('[data-automation-id="passwordRulesList"]')).toBeVisible();
    await ext.fill(page, { plain: true });
    await toastSays(page, COPY.toasts.passwordRule('length', 40));
    // Nothing typed, not even the email; Create Account untouched; the terms box left as it was.
    expect(await boxes(page)).toEqual(['', '', '']);
    expect(await datasetOf(page, 'submits')).toBe('0');
    expect(await page.locator('input[data-automation-id="createAccountCheckbox"]').isChecked()).toBe(false);
    // The log names the rule by its kind's place alone (length: 0), never the password or its length.
    const lines = logs().map((entry) => entry.text);
    expect(lines).toContain('[tailorit-autofill] content.sign-in-refused {rules: 0}');
    const length = String(DUMMY.password.length);
    for (const line of lines.filter((text) => text.includes('sign-in'))) {
      expect(line).not.toContain(DUMMY.password);
      expect(line.match(/\d+/g) ?? [], line).not.toContain(length);
    }
    expect(routeLog.unexpected).toEqual([]);
    expect(routeLog.submitted).toEqual([]);
  });

  test('item 1: the same list with its minimum met: typed twice, the terms ticked and Create Account pressed', async ({ extContext, connected: ext, routeLog }) => {
    await withSignIn(ext);
    const page = await extContext.newPage();
    const url = `${ACCOUNT}?view=create&rules=8`;
    routeLog.serve({ [url]: ACCOUNT_PAGE });
    await page.goto(url);
    await ext.fill(page, { plain: true });
    await expect.poll(() => datasetOf(page, 'submits'), { timeout: 30_000 }).toBe('1');
    expect(await datasetOf(page, 'emailOk')).toBe('true');
    expect(await datasetOf(page, 'passwordOk')).toBe('true');
    expect(await datasetOf(page, 'confirmOk')).toBe('true');
    expect(await datasetOf(page, 'terms')).toBe('true');
    await expect.poll(() => datasetOf(page, 'nativeGet')).toBe('prevented');
    expect(routeLog.unexpected).toEqual([]);
  });

  test('item 4: an account waiting for its email to be verified, shown on arrival: nothing typed or pressed, the toast says to confirm it first', async ({ extContext, connected: ext, routeLog }) => {
    await withSignIn(ext);
    const page = await extContext.newPage();
    const url = `${ACCOUNT}?view=signin&alert=verify`;
    routeLog.serve({ [url]: ACCOUNT_PAGE });
    await page.goto(url);
    await ext.fill(page, { plain: true });
    await toastSays(page, COPY.toasts.account['verify-email']);
    expect((await boxes(page)).slice(0, 2)).toEqual(['', '']);
    expect(await datasetOf(page, 'submits')).toBe('0');
    expect(routeLog.unexpected).toEqual([]);
    expect(routeLog.submitted).toEqual([]);
  });

  // 2026-12-08 (the owner: "On myworkday, after create account(I should click `create account` manually. you should fix
  // it too)"): before, the refusal was the person's to answer (the toast said the site did not accept it).
  test('item 4: Sign In the site refuses (a wrong email or password) on Auto: pressed once, then its Create Account, whose account is made, and the next step filled', async ({ extContext, connected: ext, routeLog }) => {
    await withSignIn(ext);
    const page = await extContext.newPage();
    const url = `${ACCOUNT}?view=signin&refuse=wrong`;
    routeLog.serve({ [url]: ACCOUNT_PAGE });
    await page.goto(url);
    await ext.fill(page, { plain: true });
    // Sign In's press, then Create Account's: the password twice, the terms ticked.
    await expect.poll(() => datasetOf(page, 'submits'), { timeout: 45_000 }).toBe('2');
    expect(await datasetOf(page, 'emailOk')).toBe('true');
    expect(await datasetOf(page, 'passwordOk')).toBe('true');
    expect(await datasetOf(page, 'confirmOk')).toBe('true');
    expect(await datasetOf(page, 'terms')).toBe('true');
    await expect.poll(() => datasetOf(page, 'nativeGet')).toBe('prevented');
    // The run goes on: the step that follows in the same flow page is filled.
    await expect.poll(async () => page.locator('#first').inputValue(), { timeout: 30_000 }).not.toBe('');
    // Sign In is never pressed again.
    await page.waitForTimeout(2_000);
    expect(await datasetOf(page, 'submits')).toBe('2');
    expect(page.url()).toBe(url);
    expect(routeLog.unexpected).toEqual([]);
    expect(routeLog.submitted).toEqual([]);
  });
});
// ── end jr6 SHELL-A ──

const STEPS_PAGE = 'fixtures/synthetic/workday/steps.html';
const STEPS = `https://${HOST}/en-US/careers/job/x/Fixture-Steps_JR-0000002/apply/applyManually`;

/** What the synthetic steps page records (its header). */
interface StepsRecord {
  step: number;
  next: Array<{ step: number; trusted: boolean }>;
  add: Array<{ step: number; trusted: boolean }>;
  submit: Array<{ step: number; trusted: boolean }>;
  values: Record<string, Record<string, string | boolean>>;
}
const stepsRecord = (page: Page) => page.evaluate(() =>
  JSON.parse(JSON.stringify((window as unknown as { __wd: unknown }).__wd)) as StepsRecord);

test.describe('the Workday application steps (the owner’s snapshots of 2026-11-06)', () => {
  test('Next on Auto: My Information filled and advanced, My Experience filled and left to the person while a required date is empty, Review never submitted', async ({ extContext, connected: ext, routeLog }) => {
    await ext.data({ v: 1, type: 'settings/save', settings: { ...DEFAULT_SETTINGS,
      modes: { ...DEFAULT_SETTINGS.modes, next: 'auto' } } });
    const page = await extContext.newPage();
    routeLog.serve({ [STEPS]: STEPS_PAGE });
    await page.goto(STEPS);
    // The key the extension files a Workday application under (the Workday parser's canonical address).
    const key = applicationKey('workday', parseWorkdayUrl(new URL(STEPS))!.applicationUrl);
    const tabId = await ext.fill(page);

    // My Information: filled from the dummy profile, then its Save and Continue pressed by the run, once.
    await expect.poll(async () => (await stepsRecord(page)).step, { timeout: 45_000 }).toBe(2);
    let record = await stepsRecord(page);
    expect(record.next).toEqual([{ step: 1, trusted: false }]);
    expect(record.values['1']).toMatchObject({ 'country--country': 'United States of America',
      'name--legalName--firstName': 'Alex', 'name--legalName--lastName': 'Rivera', 'address--city': 'Austin',
      'address--postalCode': '78701' });

    // My Experience: both positions, the run's own Add once, and its Next left to the person (the date is empty). v5
    // review (T1): the run rests there for the person's Next, its step filled; never the brief wait-transition of its own
    // Next on My Information, which passed while My Experience was still being filled.
    await runAt(ext, tabId, key, { statuses: ['wait-transition'],
      until: (state) => state.stepIndex === 1 && state.lastFill !== null });
    await expect.poll(async () => page.locator('input[id="workExperience-62--companyName"]').inputValue(), { timeout: 30_000 })
      .not.toBe('');
    expect(await page.locator('input[id="workExperience-61--jobTitle"]').inputValue()).toBe('Senior Software Engineer');
    expect(await page.locator('input[id="workExperience-61--companyName"]').inputValue()).toBe('Quillfeather Labs');
    expect(await page.locator('input[id="workExperience-62--companyName"]').inputValue()).toBe('Marrowgate Systems');
    expect(await page.locator('input[id="workExperience-61--currentlyWorkHere"]').isChecked()).toBe(true);
    record = await stepsRecord(page);
    expect(record.add).toEqual([{ step: 2, trusted: false }]);
    expect(record.next.filter((press) => press.step === 2)).toEqual([]);
    // The date was never written: the person's.
    for (const part of await page.locator('input[role="spinbutton"]').all()) expect(await part.inputValue()).toBe('');
    const report = (await ext.reports(tabId)).find((each) => each.frameId === 0);
    expect(report?.step?.progress).toBe('current step 2 of 3');

    // The person writes the dates and presses Save and Continue: Review, the final step, where the run rests.
    await page.evaluate(() => {
      for (const part of Array.from(document.querySelectorAll<HTMLInputElement>('input[role="spinbutton"]'))) {
        part.value = part.getAttribute('aria-label') === 'Month' ? '06' : '2021';
      }
    });
    await page.locator('[data-automation-id="pageFooterNextButton"]').click();
    await expect.poll(async () => (await ext.runState(key))?.status, { timeout: 45_000 }).toBe('review');
    record = await stepsRecord(page);
    expect(record.step).toBe(3);
    expect(record.next.filter((press) => press.step === 2)).toEqual([{ step: 2, trusted: true }]);
    expect(record.submit).toEqual([]);
    expect(page.url()).toBe(STEPS);
    expect(routeLog.unexpected).toEqual([]);
    expect(routeLog.submitted).toEqual([]);
  });
});
