/*
 * The reference build's navigation in the extension's run (engine-nav.ts), with a stand-in for the engine's driver in
 * the frame's world (engine/src/entries/content.ts keeps itself under Symbol.for('tailorit-autofill.engine')):
 * - no driver, or one that does not own the frame, or one of another interface: the adapter reads untouched;
 * - the reference's target is the step's Next ('continue') or Submit ('submit'), and says whether the step is the last;
 *   where it names none, the adapter's own hooks answer;
 * - the step machine's Next and the Submit exception press through the reference (pressOwn) only for the element it
 *   names, after the door's own checks; anything else takes the door's plain click;
 * - the reference's success signs, address rule and submission errors join the adapter's own;
 * - a page change the reference's watch saw is a step only where the adapter tells no steps apart itself, on a site
 *   whose pages it watches (2026-12-07: never beside the adapter's own signature); the wait for the next step hears it.
 * - 2026-12-10 (the audit's S2-01, S2-02 (b)): the site its rules name and whether they read a success in the page;
 *   (S2-01) the driver's reading of the page after a Submit, a new document (engine/src/driver/confirm.ts); (S2-03)
 *   Mphasis's thank-you route on RippleHire, a success by its address alone.
 */
import { afterEach, describe, expect, it } from 'vitest';
import type { Adapter } from '../adapters/types';
import { clickIfAllowed } from '../dom/fillers';
import { deadline, startDeadline, type Cancel } from '../dom/time';
import { adapterBehind, engineNav, engineReadsSuccess, engineSubmissionSite, withEngineNav } from './engine-nav';

const DRIVER_KEY = Symbol.for('tailorit-autofill.engine');

interface FakeNav {
  target: { type: 'continue' | 'submit'; element: HTMLElement } | null;
  pressed: Array<{ type: string; element: HTMLElement }>;
  signs: Element[];
  errors: Element[];
  routeConfirms: boolean;
  paginated: boolean;
  turns: number;
  listeners: Set<() => void>;
}

function install(nav: FakeNav, options: { fills?: boolean; version?: number } = {}): void {
  (globalThis as Record<symbol, unknown>)[DRIVER_KEY] = {
    version: options.version ?? 1,
    fills: () => options.fills ?? true,
    nav: {
      target: () => nav.target,
      press: (type: string, element: HTMLElement) => {
        nav.pressed.push({ type, element });
        element.click();
        return true;
      },
      signs: () => nav.signs,
      routeConfirms: () => nav.routeConfirms,
      errors: () => nav.errors,
      paginated: () => nav.paginated,
      turns: () => nav.turns,
      onTurn: (listener: () => void) => {
        nav.listeners.add(listener);
        return () => nav.listeners.delete(listener);
      },
    },
  };
}

function fakeNav(): FakeNav {
  return { target: null, pressed: [], signs: [], errors: [], routeConfirms: false, paginated: false, turns: 0,
    listeners: new Set() };
}

function form(): { root: HTMLElement; next: HTMLButtonElement; submit: HTMLButtonElement; other: HTMLButtonElement } {
  const root = document.createElement('form');
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.name = 'name';
  label.append('Name ', input);
  const button = (id: string, text: string) => {
    const made = document.createElement('button');
    made.type = 'button';
    made.id = id;
    made.textContent = text;
    return made;
  };
  root.append(label, button('own-next', 'Continue'), button('ref-next', 'Save and continue'),
    button('ref-submit', 'Send it'));
  document.body.append(root);
  return { root, next: root.querySelector('#own-next')!, submit: root.querySelector('#ref-submit')!,
    other: root.querySelector('#ref-next')! };
}

function adapterOf(page: ReturnType<typeof form>): Adapter {
  return {
    id: 'generic',
    matchesUrl: () => true,
    canonicalApplicationUrl: () => null,
    detect: () => ({ formRoot: page.root }),
    nextButton: () => page.next,
    submitButton: () => null,
    isFinalStep: () => 'not-final',
    errors: () => [],
  } as unknown as Adapter;
}

afterEach(() => {
  delete (globalThis as Record<symbol, unknown>)[DRIVER_KEY];
  document.body.replaceChildren();
});

describe("the reference's navigation in the run", () => {
  it('reads the adapter untouched with no driver, one that does not own the frame, or one of another interface', () => {
    const page = form();
    const base = adapterOf(page);
    const wrapped = withEngineNav(base);
    expect(engineNav()).toBeNull();
    expect(wrapped.nextButton?.(page.root)).toBe(page.next);
    expect(wrapped.pressOwn).toBeUndefined();
    expect(adapterBehind(wrapped)).toBe(base);
    expect(adapterBehind(base)).toBe(base);
    const nav = fakeNav();
    nav.target = { type: 'submit', element: page.submit };
    install(nav, { fills: false });
    expect(engineNav()).toBeNull();
    expect(wrapped.isFinalStep?.(document)).toBe('not-final');
    install(nav, { version: 2 });
    expect(engineNav()).toBeNull();
    expect(wrapped.nextButton?.(page.root)).toBe(page.next);
  });

  it("takes the reference's target as the step's Next or Submit, and the adapter's own where it names none", () => {
    const page = form();
    const wrapped = withEngineNav(adapterOf(page));
    const nav = fakeNav();
    install(nav);
    expect(wrapped.nextButton?.(page.root)).toBe(page.next);
    expect(wrapped.isFinalStep?.(document)).toBe('not-final');
    nav.target = { type: 'continue', element: page.other };
    expect(wrapped.nextButton?.(page.root)).toBe(page.other);
    expect(wrapped.isFinalStep?.(document)).toBe('not-final');
    nav.target = { type: 'submit', element: page.submit };
    expect(wrapped.nextButton?.(page.root)).toBeNull();
    expect(wrapped.submitButton?.(page.root)).toBe(page.submit);
    expect(wrapped.isFinalStep?.(document)).toBe('final');
    // Its id, its quirks and every other hook are the adapter's.
    expect(wrapped.id).toBe('generic');
  });

  it("presses the step's Next through the reference only for the element it names, after the door's checks", () => {
    const page = form();
    const wrapped = withEngineNav(adapterOf(page));
    const nav = fakeNav();
    nav.target = { type: 'continue', element: page.other };
    install(nav);
    const clicks: string[] = [];
    page.root.addEventListener('click', (event) => clicks.push((event.target as HTMLElement).id));
    expect(clickIfAllowed(page.other, { adapter: wrapped, root: page.root, allowNext: true })).toBe(true);
    expect(nav.pressed).toEqual([{ type: 'continue', element: page.other }]);
    expect(clicks).toEqual(['ref-next']);
    // The door still refuses what it refuses: a submit word, whatever the reference names.
    nav.target = { type: 'continue', element: page.submit };
    expect(clickIfAllowed(page.submit, { adapter: wrapped, root: page.root, allowNext: true })).toBe(false);
    nav.target = { type: 'continue', element: page.other };
    // Without the step machine's word, the reference's Next is never pressed.
    expect(clickIfAllowed(page.other, { adapter: wrapped, root: page.root })).toBe(false);
    expect(nav.pressed).toHaveLength(1);
    // An element the reference does not name takes the door's plain click.
    nav.target = null;
    expect(clickIfAllowed(page.next, { adapter: wrapped, root: page.root, allowNext: true })).toBe(true);
    expect(nav.pressed).toHaveLength(1);
    expect(clicks).toEqual(['ref-next', 'own-next']);
  });

  it("joins the reference's success signs, address rule and submission errors to the adapter's own", () => {
    const page = form();
    const wrapped = withEngineNav(adapterOf(page));
    const nav = fakeNav();
    install(nav);
    const sign = document.createElement('div');
    const error = document.createElement('p');
    document.body.append(sign, error);
    nav.signs = [sign];
    nav.errors = [error];
    expect(wrapped.successSigns?.(document, 'greenhouse:acme:1')).toEqual([sign]);
    expect(wrapped.errors?.(page.root)).toEqual([{ el: error }]);
    const here = new URL(location.href);
    expect(wrapped.confirmationAfter?.(new URL('/apply', here), here)).toBe(false);
    nav.routeConfirms = true;
    expect(wrapped.confirmationAfter?.(new URL('/apply', here), here)).toBe(true);
    expect(wrapped.confirmationAfter?.(new URL('/apply', here), new URL('/elsewhere', here))).toBe(false);
  });

  // 2026-12-07 (the owner: "autofill is applied twice or more ... sometimes workday, sometimes smartrecruiter"): a turn
  // counted beside the adapter's own signature was the same Next seen twice, at two moments, and its step filled twice.
  it("keeps an adapter's own step signature as it reads it, whatever the reference's watch saw", () => {
    const page = form();
    let heading = 'Step 1';
    const base = { ...adapterOf(page), stepSignature: () => ({ heading, anchors: [] as string[] }) } as Adapter;
    const wrapped = withEngineNav(base);
    const nav = fakeNav();
    nav.paginated = true;
    install(nav);
    expect(wrapped.stepSignature?.(document)).toEqual({ heading: 'Step 1', anchors: [] });
    // The adapter's step moved on first, the reference's watch after it (Workday's waits for the step's body): one step.
    heading = 'Step 2';
    expect(wrapped.stepSignature?.(document)).toEqual({ heading: 'Step 2', anchors: [] });
    nav.turns = 1;
    expect(wrapped.stepSignature?.(document)).toEqual({ heading: 'Step 2', anchors: [] });
    // A turn only the reference's watch saw (SmartRecruiters' page showing its errors after Next) is no step either.
    nav.turns = 2;
    expect(wrapped.stepSignature?.(document)).toEqual({ heading: 'Step 2', anchors: [] });
    // The wait for the next step still hears each change the reference saw, a reason to look again.
    let heard = 0;
    const off = wrapped.onPageTurn?.(() => (heard += 1));
    for (const listener of nav.listeners) listener();
    off?.();
    expect(heard).toBe(1);
    expect(nav.listeners.size).toBe(0);
  });

  it("gives an adapter with no step signature of its own the reference's page changes as its steps", () => {
    const page = form();
    const wrapped = withEngineNav(adapterOf(page));
    const nav = fakeNav();
    install(nav);
    // A one-page application: no signature unless the reference watches the site's pages.
    expect(wrapped.stepSignature).toBeUndefined();
    nav.paginated = true;
    expect(wrapped.stepSignature?.(document)).toEqual({ anchors: ['engine-turn:0'] });
    nav.turns = 1;
    expect(wrapped.stepSignature?.(document)).toEqual({ anchors: ['engine-turn:1'] });
    expect(wrapped.stepSignature?.(document)).toEqual({ anchors: ['engine-turn:1'] });
  });
});

// ── 2026-12-10 (the audit's S2-01, S2-02 (b), S2-03) ──
describe("the site the engine's rules name, and whether they read a success in the page", () => {
  function withSite(site: unknown, reads: unknown, fills = true): void {
    install(fakeNav(), { fills });
    const driver = (globalThis as Record<symbol, { nav: Record<string, unknown> }>)[DRIVER_KEY]!;
    driver.nav.site = () => site;
    driver.nav.readsSuccess = () => reads;
  }

  it('reads them from the driver that owns the frame, and nothing else', () => {
    expect([engineSubmissionSite(), engineReadsSuccess()]).toEqual([null, null]);
    withSite('jacobs', true);
    expect([engineSubmissionSite(), engineReadsSuccess()]).toEqual(['jacobs', true]);
    withSite('brassring', false);
    expect([engineSubmissionSite(), engineReadsSuccess()]).toEqual(['brassring', false]);
    withSite('Not A Site!', 'yes');
    expect([engineSubmissionSite(), engineReadsSuccess()]).toEqual([null, null]);
    withSite('jacobs', true, false);
    expect([engineSubmissionSite(), engineReadsSuccess()]).toEqual([null, null]);
  });
});

/** Engine modules (a glob: Vite finds them, and what they import, before the tests run). */
const ENGINE = import.meta.glob(['../../engine/src/driver/confirm.ts', '../../engine/src/sites/ats-submission-rules.ts',
  '../../engine/src/driver/navigation.ts']);
interface ConfirmModule {
  confirmSubmission(doc: Document, site: string, armedHref: string, watchMs?: number): Promise<string | null>;
  confirmationNow(doc: Document, site: string, armedHref: string): string | null;
}
interface RulesModule {
  findCompletionMatches(doc: Document, site: string, submitHref: string, options?: Record<string, unknown>):
    Array<{ ruleId: string; node: Element | null }>;
  ATS_SUBMISSION_RULES: Record<string, { success?: Array<{ networkOnly?: boolean }> }>;
}
interface NavigationModule {
  submissionReadsSuccess(site?: string | null): boolean;
  historyOf(nav: unknown): { ids: string[]; current: string } | null;
  routeCountsAfterPress(ruleId: string, atPress: { ids: string[]; current: string } | null,
    now: { ids: string[]; current: string } | null): boolean;
}
const engineModule = async <T>(path: string): Promise<T> => {
  const load = ENGINE[`../../engine/src/${path}.ts`];
  if (load === undefined) throw new Error(`no engine module ${path}`);
  return await load() as T;
};

/** The nodes `html` parses to, built in this document. */
const nodesOf = (html: string): Node[] =>
  [...document.importNode(new DOMParser().parseFromString(html, 'text/html').body, true).childNodes];

/** A page's own setTimeout and clearTimeout, on the extension's timers (dom/time.ts). */
function pageTimers(): { setTimeout(run: () => void, ms?: number): number; clearTimeout(id: number): void } {
  const pending = new Map<number, Cancel>();
  let next = 0;
  return {
    setTimeout: (run, ms = 0) => {
      next += 1;
      const id = next;
      pending.set(id, startDeadline(ms, () => {
        pending.delete(id);
        run();
      }));
      return id;
    },
    clearTimeout: (id) => {
      pending.get(id)?.();
      pending.delete(id);
    },
  };
}

/** A page at `href` holding `html` (drawn in this document, so a person could see it), as the driver reads a document:
 *  its address, its timers and its changes. */
function pageAt(href: string, html = ''): { doc: Document; host: HTMLElement } {
  const host = document.createElement('div');
  host.append(...nodesOf(html));
  document.body.append(host);
  const view = { location: { href }, ...pageTimers(), MutationObserver: window.MutationObserver } as Record<string, unknown>;
  view.top = view;
  const doc = { defaultView: view, documentElement: host, querySelectorAll: (css: string) => host.querySelectorAll(css) };
  return { doc: doc as unknown as Document, host };
}

describe('the page after a Submit, a new document, read by the engine’s rules (driver/confirm.ts, S2-01)', () => {
  const HT_JOB = 'https://acme.hiringthing.com/job/123/engineer';
  const HT_SURVEY = 'https://acme.hiringthing.com/jobs/eop_survey/456';
  const HT_THANKS = '<div class="jobs-content"><div class="eop_survey"><div class="user-content"><p>Thank you! We have '
    + 'received your application.</p></div></div></div>';

  it("answers the site's success rule that matches, drawn at once or later", async () => {
    const { confirmSubmission } = await engineModule<ConfirmModule>('driver/confirm');
    expect(await confirmSubmission(pageAt(HT_SURVEY, HT_THANKS).doc, 'hiringthing', HT_JOB, 2_000))
      .toBe('hiringthing-application-received');
    const later = pageAt(HT_SURVEY);
    void deadline(1_800).then(() => later.host.append(...nodesOf(HT_THANKS)));
    expect(await confirmSubmission(later.doc, 'hiringthing', HT_JOB, 4_000)).toBe('hiringthing-application-received');
  });

  it("confirms Jacobs' page after submitting by its address, for the review's own job alone", async () => {
    const { confirmSubmission } = await engineModule<ConfirmModule>('driver/confirm');
    const review = 'https://careers.jacobs.com/en_US/careers/ApplicationReview?jobId=1234';
    expect(await confirmSubmission(pageAt('https://careers.jacobs.com/en_US/careers/Success?jobId=1234').doc, 'jacobs',
      review, 300)).toBe('jacobs-url-confirm');
    expect(await confirmSubmission(pageAt('https://careers.jacobs.com/en_US/careers/Success?jobId=999').doc, 'jacobs',
      review, 300)).toBeNull();
  });

  it("answers nothing for another page, a name no rule has, an address that is none, or while the site's errors show",
    async () => {
      const { confirmSubmission } = await engineModule<ConfirmModule>('driver/confirm');
      expect(await confirmSubmission(pageAt('https://acme.hiringthing.com/job/123/engineer/apply', HT_THANKS).doc,
        'hiringthing', HT_JOB, 300)).toBeNull();
      expect(await confirmSubmission(pageAt(HT_SURVEY, HT_THANKS).doc, 'toString', HT_JOB, 300)).toBeNull();
      expect(await confirmSubmission(pageAt(HT_SURVEY, HT_THANKS).doc, 'hiringthing', 'not an address', 300)).toBeNull();
      // Okta's page with its form's error shown: refused at the first reading after it, long before the watch ends.
      // 2026-12-10 (the audit's review, C-11): an error drawn after the read began (one shown as it began: below).
      const okta = 'https://www.okta.com/company/careers/engineer-1234/';
      const errors = pageAt(okta, '<form id="okta-careers-job-form"></form>');
      void deadline(300).then(() => errors.host.querySelector('form')!.append(...nodesOf('<div class="messages--error">'
        + 'Please fill in the required fields.</div>')));
      const started = performance.now();
      expect(await confirmSubmission(errors.doc, 'okta', okta, 5_000)).toBeNull();
      expect(performance.now() - started).toBeLessThan(2_000);
    });

  // ── 2026-12-10 (the audit's review, C-11): the site's errors, against those shown as the document's read began ──
  const BREEZY_APPLY = 'https://acme.breezy.hr/p/0a1b2c3d4e5f-senior-engineer/apply';
  const BREEZY_ERROR = '<div class="error-container"><div class="error">Please upload your resume.</div></div>';
  const BREEZY_SENT = '<div class="confirmation-container" ng-show="applied"><div class="application-confirmed">'
    + 'Application submitted</div></div>';

  it("reads on past an error shown as the read began, and is ended by one shown, or reworded, after it (C-11)",
    async () => {
      const { confirmSubmission } = await engineModule<ConfirmModule>('driver/confirm');
      // Shown as the read began (drawn before the page was read): the success drawn after it is answered.
      const shown = pageAt(BREEZY_APPLY, BREEZY_ERROR);
      void deadline(600).then(() => shown.host.append(...nodesOf(BREEZY_SENT)));
      expect(await confirmSubmission(shown.doc, 'breezy', BREEZY_APPLY, 3_000)).toBe('breezy-confirmation');
      // Drawn after the read began: it ends the read, the success drawn after it unread.
      const later = pageAt(BREEZY_APPLY);
      void deadline(300).then(() => later.host.append(...nodesOf(BREEZY_ERROR)));
      void deadline(900).then(() => later.host.append(...nodesOf(BREEZY_SENT)));
      expect(await confirmSubmission(later.doc, 'breezy', BREEZY_APPLY, 3_000)).toBeNull();
      // The one shown as it began, its words changed after: a new error.
      const reworded = pageAt(BREEZY_APPLY, BREEZY_ERROR);
      void deadline(300).then(() => {
        reworded.host.querySelector('.error')!.textContent = 'Please enter your email.';
      });
      void deadline(900).then(() => reworded.host.append(...nodesOf(BREEZY_SENT)));
      expect(await confirmSubmission(reworded.doc, 'breezy', BREEZY_APPLY, 3_000)).toBeNull();
    });

  it("ends a read of the document again at an error that ended its first, and on iCIMS at any error shown (C-11)",
    async () => {
      const { confirmSubmission } = await engineModule<ConfirmModule>('driver/confirm');
      // The worker's second read of a document whose first an error ended: counted against the first read's errors.
      const page = pageAt(BREEZY_APPLY);
      void deadline(300).then(() => page.host.append(...nodesOf(BREEZY_ERROR)));
      expect(await confirmSubmission(page.doc, 'breezy', BREEZY_APPLY, 3_000)).toBeNull();
      page.host.append(...nodesOf(BREEZY_SENT));
      let started = performance.now();
      expect(await confirmSubmission(page.doc, 'breezy', BREEZY_APPLY, 5_000)).toBeNull();
      expect(performance.now() - started).toBeLessThan(2_000);
      // iCIMS: an error shown as the read began ends it, as the reference's resumed watch had it there.
      const icims = 'https://careers-acme.icims.com/jobs/1234/engineer/candidate';
      const errors = pageAt(icims, '<div class="iCIMS_ErrorMessage">Please correct the errors below.</div>');
      started = performance.now();
      expect(await confirmSubmission(errors.doc, 'icims', icims, 5_000)).toBeNull();
      expect(performance.now() - started).toBeLessThan(2_000);
    });
  // ── end C-11 ──

  // 2026-12-10 (the audit's review, C-12): the reference took SuccessFactors' sent page only with its receipt bound to
  // the posting armed (the company and job read from the arming page), which the worker's arm does not carry.
  it("never takes SuccessFactors' sent page in a new document, its message and its button there (C-12)", async () => {
    const { confirmationNow, confirmSubmission } = await engineModule<ConfirmModule>('driver/confirm');
    const armed = 'https://career4.successfactors.com/career?company=ACME&career_ns=job_application'
      + '&career_job_req_id=1234';
    const sent = '<div id="jobAppPageTitle"><h1 id="candidateProfileTitle">Engineer (1234)</h1>'
      + '<div id="success_message">Your application has been sent. Thank you!</div>'
      + '<button id="fbja_jobsApplied">Return to Jobs applied</button>'
      + '<button id="fbja_jobSearch">Search</button></div>';
    expect(confirmationNow(pageAt(armed, sent).doc, 'successfactors', armed)).toBeNull();
    expect(await confirmSubmission(pageAt(armed, sent).doc, 'successfactors', armed, 300)).toBeNull();
  });
});

describe("whether the engine's rules read a site's success in its pages (navigation.ts submissionReadsSuccess, S2-02 (b))",
  () => {
    it('reads none only where the rules are the network’s alone (BrassRing’s, Oracle’s, HRMDirect’s) or the site has none',
      async () => {
        const { submissionReadsSuccess } = await engineModule<NavigationModule>('driver/navigation');
        const { ATS_SUBMISSION_RULES } = await engineModule<RulesModule>('sites/ats-submission-rules');
        const unread = Object.keys(ATS_SUBMISSION_RULES).filter((site) => !submissionReadsSuccess(site)).sort();
        // Teamtailor and UltiPro have a Submit rule and no success rule (UltiPro's page after submitting is the
        // extension's own adapter's: adapters/ultipro confirmationAfter, so it is read; submitted.ts readsOwnSuccess).
        expect(unread).toEqual(['brassring', 'hrmdirect', 'oraclecloud', 'teamtailor', 'ultipro']);
        expect(ATS_SUBMISSION_RULES.teamtailor?.success).toEqual([]);
        expect([submissionReadsSuccess('hiringthing'), submissionReadsSuccess('jacobs'),
          submissionReadsSuccess('ripplehire')]).toEqual([true, true, true]);
        expect([submissionReadsSuccess('toString'), submissionReadsSuccess('no-such-site'), submissionReadsSuccess(null)])
          .toEqual([false, false, false]);
      });
  });

describe("Mphasis's thank-you route on RippleHire, its success by address alone (S2-03)", () => {
  const APPLY = 'https://mphasis.ripplehire.com/candidate/?source=CAREERSITE#apply/job/31337';
  const THANKS = 'https://mphasis.ripplehire.com/candidate/?source=CAREERSITE#thankyou/id/9001';
  const ROUTE_RULE = 'ripplehire-mphasis-thank-you-route';

  it("is a success when the address moved from the application to its thank-you route, nothing else of it changed",
    async () => {
      const { findCompletionMatches } = await engineModule<RulesModule>('sites/ats-submission-rules');
      expect(findCompletionMatches(pageAt(THANKS).doc, 'ripplehire', APPLY)).toEqual([
        { ruleId: 'ripplehire-mphasis-thank-you-route', node: null, signature: THANKS }]);
      // At the press (the arm's baseline), the application's own address is none.
      expect(findCompletionMatches(pageAt(APPLY).doc, 'ripplehire', APPLY, { domBaseline: true })).toEqual([]);
    });

  it('is none for another route, query, tenant or path, or from a page that was not the application', async () => {
    const { findCompletionMatches } = await engineModule<RulesModule>('sites/ats-submission-rules');
    for (const [armed, here] of [
      [APPLY, 'https://mphasis.ripplehire.com/candidate/?source=CAREERSITE#detail/job/31337'],
      [APPLY, 'https://mphasis.ripplehire.com/candidate/?source=OTHER#thankyou/id/9001'],
      [APPLY, 'https://mphasis.ripplehire.com/candidate/?source=CAREERSITE#thankyou/id/0'],
      ['https://acme.ripplehire.com/candidate/?source=CAREERSITE#apply/job/31337',
        'https://acme.ripplehire.com/candidate/?source=CAREERSITE#thankyou/id/9001'],
      ['https://mphasis.ripplehire.com/candidate/?source=CAREERSITE#detail/job/31337', THANKS],
    ] as const) {
      expect(findCompletionMatches(pageAt(here).doc, 'ripplehire', armed), `${armed} -> ${here}`).toEqual([]);
    }
  });

  // ── 2026-12-10 (the audit's review, C-4): the thank-you route tied to the press that led to it ──
  /** A document's Navigation API as historyOf reads it: its entries' ids, the current one at `at`. */
  const navOf = (ids: string[], at: number) => ({ entries: () => ids.map((id) => ({ id })),
    currentEntry: { id: ids[at] } });

  it('reads the document’s history through the Navigation API, and nothing where it offers none', async () => {
    const { historyOf } = await engineModule<NavigationModule>('driver/navigation');
    expect(historyOf(navOf(['e1', 'e2'], 1))).toEqual({ ids: ['e1', 'e2'], current: 'e2' });
    expect([historyOf(undefined), historyOf({}), historyOf({ entries: () => [], currentEntry: null })])
      .toEqual([null, null, null]);
  });

  it("never takes an older thank-you route the person went Back to as the Submit's (the review's steps)", async () => {
    const { historyOf, routeCountsAfterPress } = await engineModule<NavigationModule>('driver/navigation');
    // #apply/job/100 (e1) → #thankyou/id/555 (e2) → #jobs (e3) → #apply/job/200 (e4), where Submit is pressed.
    const atPress = historyOf(navOf(['e1', 'e2', 'e3', 'e4'], 3));
    // Nothing came of it; Back twice reaches #thankyou/id/555.
    expect(routeCountsAfterPress(ROUTE_RULE, atPress, historyOf(navOf(['e1', 'e2', 'e3', 'e4'], 1)))).toBe(false);
    // Nor any other site's route rule read on a page there at the press.
    expect(routeCountsAfterPress('dayforce-apply-success', atPress, historyOf(navOf(['e1', 'e2', 'e3', 'e4'], 1))))
      .toBe(false);
    // The press's own thank-you route: a page pushed after it (or the press's own page replaced: a new entry id).
    expect(routeCountsAfterPress(ROUTE_RULE, atPress, historyOf(navOf(['e1', 'e2', 'e3', 'e4', 'e5'], 4)))).toBe(true);
    expect(routeCountsAfterPress(ROUTE_RULE, atPress, historyOf(navOf(['e1', 'e2', 'e3', 'e6'], 3)))).toBe(true);
  });

  it("takes Mphasis's route only where the history says the page is new since the press; other routes as before",
    async () => {
      const { routeCountsAfterPress } = await engineModule<NavigationModule>('driver/navigation');
      const atPress = { ids: ['e1', 'e2'], current: 'e2' };
      expect(routeCountsAfterPress(ROUTE_RULE, null, null)).toBe(false);
      expect(routeCountsAfterPress(ROUTE_RULE, atPress, null)).toBe(false);
      expect(routeCountsAfterPress('dayforce-apply-success', null, null)).toBe(true);
    });

  it('never reads the thank-you route in a new document (a reload, a page restored), its message there still',
    async () => {
      const { confirmationNow } = await engineModule<ConfirmModule>('driver/confirm');
      expect(confirmationNow(pageAt(THANKS).doc, 'ripplehire', APPLY)).toBeNull();
      const message = '<div id="features"><p class="msg-text-1 g-color text-center">You have successfully applied for '
        + 'Engineer</p></div>';
      expect(confirmationNow(pageAt(THANKS, message).doc, 'ripplehire', APPLY)).toBe('ripplehire-confirmation');
    });
  // ── end C-4 ──
});
// ── end S2-01, S2-02 (b), S2-03 ──
