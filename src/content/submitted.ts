/*
 * The platforms' signs that an application was sent (v3 Phase 4; docs/ARCHITECTURE.md "v3 Phase 4"), read in the
 * isolated world only. A sign counts only after a Submit was pressed in this tab (the runtime arms it: the person's
 * trusted click on the adapter's own Submit, or the panel's or Submit mode Auto's press), and the worker takes it only
 * for an application this tab armed: page text alone never says an application was sent.
 * - Lever: the page after submitting, /<site>/<posting>/thanks (adapters/lever/url.ts reads it as the confirmation
 *   page), a new document.
 * - Greenhouse: /<board>/jobs/<id>/confirmation (adapters/greenhouse/url.ts), whose page shows
 *   main > div.confirmation > div.confirmation__content with "Thank you for applying to <company>!" (a read-only GET of
 *   a live posting's confirmation address, 2026-11-02: nothing was submitted); the same block drawn in the form's own
 *   document counts too.
 * - Ashby: .ashby-application-form-success-container in the form's place, the same address (the Ashby capture,
 *   adapters/ashby ashbySubmitted).
 * - Workable: [data-ui=successful-submit] drawn in the page, the same address (Jobright 1.25.2's selector, not seen live:
 *   adapters/workable workableSubmitted).
 * - The configured platforms (DESIGN-NEW-ATS Phase 0): the `success` element their config names (adapters/configured
 *   ATS_CONFIGS), drawn in the form's place, under the same rules as every sign drawn in the form's own document; a
 *   confirmation page their address reading names is a new document's to confirm, as Lever's is.
 * - iCIMS (the owner's snapshots of 2026-11-06, docs/ARCHITECTURE.md, the snapshot build of 2026-11-06; core-x, item 5): the page after the last step's
 *   Submit, /jobs/<id>/<slug>/job?mode=submit_apply (adapters/icims/url.ts reads it as the confirmation page), shows
 *   div.iCIMS_Message.iCIMS_SuccessMessage "Your application has been submitted successfully." (uscareers-nyu's,
 *   adapters/icims icimsSubmitted); the same block drawn in the form's own document counts too.
 * The generic adapter reads none (v5 p2-detect: Workday's and SuccessFactors' drawn signs are below, beside their network
 * signs).
 * v5 p2-detect (PLAN decision 14; the engine audit's J11 and gap 3): the platforms whose page after submitting no
 * snapshot shows are told sent by other signs, each from Jobright's observed behaviour (never its code):
 * - a confirmation address (each platform's url.ts reads it as the application's page after submitting, under its
 *   key, so it counts as Lever's /thanks does): Rippling's ?step=confirmation, CareerPlug's /jobs/<id>/apps/<n>,
 *   Paylocity's /recruiting/jobs/success/<id>, SmartRecruiters' .../publication/<uuid>/success, Paycor's
 *   ShowConfirmation.action, Jobvite's .../applyConfirmation and Dayforce's .../apply/success;
 * - the answer to the platform's own request that sends the application, which the page-world submit watcher sees
 *   (page/submit-watch.ts; dom/submit-net-protocol.ts): Workday's finalize answered naming the application (its answer's
 *   id, no errors), ClearCompany's last answers and completed message (status alone), Oracle's CREATE then CONFIRM for
 *   the page's posting (the request's action, the answers' submissionId and flags) and SuccessFactors' applyJob callback
 *   saying it took this posting's new application, each a yes or no the watcher reads and drops. watchNetworkSigns
 *   reads them in this document while a Submit is armed, in the platform's order, and the runtime takes them only while
 *   the page shows no error (content/press.ts refusalNow): `submit/detected` with evidence 'network', which the worker
 *   takes only from the frame and document that armed it. The P2 review (security 1): on an employer's own domain
 *   (Oracle's Candidate Experience there) the signs alone never count: the document must show the app moved on from its
 *   form as well (content/runtime.ts oracleLeftForm);
 * - drawn signs from Jobright's rules (adapters/success.ts): Workday's and SuccessFactors' (signsOf below), BambooHR's
 *   and JazzHR's (their configs).
 *
 * A sign drawn in the form's own document (the v3 Phase 4 review, M1 and M6) counts only when it is new: not one of the
 * signs the page showed when the Submit was pressed (shownSignsOf, read at the press: the behaviour review of
 * 2026-11-06, M1, a sign hidden then is not among them), shown where the form was (the form
 * root, as the press found it, is gone or hidden), and never inside the posting's own text (Adapter.postingText), which
 * a posting's author writes.
 * jr6 ENGINE E2 (FIXPLAN §6.2 item 10, ADP-6): a sign its platform's rule reads under an open modal (SuccessRule
 * .underModal: ADP's promo pane, whose focus trap hides "Thank You! We have received your application.") is shown for
 * shownSignsOf, successShown and newSuccessSign as it is for the rule (adapters/success.ts shownUnderRule). And (the
 * JOBVITE package's JV-24) the form's place counts as left once the adapter finds no form root in the document any
 * more, where its root is a page element that stays shown (Jobvite's body.jv-page-apply, its form gone when the page
 * turns to /applyConfirmation in the same document): formRootLeft.
 */
import { ashbySubmitted } from '../adapters/ashby';
import { configuredSuccessSigns } from '../adapters/configured';
import { ATS_CONFIGS } from '../adapters/configured/registry';
import { icimsSubmitted } from '../adapters/icims';
import type { Adapter } from '../adapters/types';
import { workableSubmitted } from '../adapters/workable';
import type { Platform } from '../core/enums';
import { newScanCache, type ScanCache } from '../dom/scan-cache';
// ── v5 p2-detect ──
import { brassringJobOf, isNetPlatform, isNetWatched, NET_SEQUENCES, parseNetSign, SUBMIT_NET_EVENT,
  type NetWatched } from '../dom/submit-net-protocol';
import { shownUnderRule, successSignsOf, type SuccessRule } from '../adapters/success';
import { SUCCESSFACTORS_SUCCESS } from '../adapters/successfactors';
import { WORKDAY_SUCCESS } from '../adapters/workday';
// ── end v5 p2-detect ──
import { isUserVisible } from '../dom/visibility';

/** How long after the panel's or Submit mode Auto's press the platform's confirmation is waited for in the form's own
 *  document, before the review says to check the page (submit-unconfirmed). A page that navigates is the next
 *  document's to confirm. */
export const SUBMIT_CONFIRM_MS = 45_000;

/** How long after a press its platform's sign is still watched for in the form's own document, quietly, once
 *  SUBMIT_CONFIRM_MS has passed (the audit of 2026-11-06, m10): a sign a slow platform draws later still records the
 *  application. The worker's SUBMIT_ARM_MS (background/submissions.ts), for which it keeps the tab's arm: the same ten
 *  minutes (src/content/submit-watch.test.ts holds them equal). */
export const SUBMIT_WATCH_MS = 10 * 60_000;

/** jr7 AUTO-7 (WD7-04, AUTO7-06): how often an armed Submit's document is read again for its sign while it waits (until
 *  SUBMIT_CONFIRM_MS), besides its mutations and its animations' and transitions' ends: a sign whose fade-in ends
 *  changes no node (Workday's dialogs, snapshot7 workday2 and workday3; Jobright re-checks every 200 ms). */
export const SIGN_RECHECK_MS = 250;

/** What a press of ours reads just before its click (the review, M1 and M6): the application and platform the page
 *  shows, its form root and adapter, and the success signs already there. The click may move the page (a confirmation
 *  drawn in place, an address the parser does not read) before the press is armed. */
export interface PressSnapshot {
  applicationKey: string;
  platform: Platform;
  root: Element;
  adapter: Adapter;
  signs: ReadonlySet<Element>;
  /** jr7 AUTO-7 (AUTO7-06): the document's address at the press (memory only, never sent): the `armed` address its
   *  adapter's confirmationAfter reads the next one against. Absent: the address when it was armed. */
  url?: string;
}

// ── jr7 AUTO-7 (FIX7PLAN §6.4 item 8: jr7-O2's and J7-SR-4's wiring) ──
/** The application a Submit was armed for, as its adapter's own drawn signs are read for it (Adapter.successSigns):
 *  only after a press, and only for that application's key (never "any active tile": D-10). */
export interface ArmedFor {
  adapter: Adapter;
  applicationKey: string;
}

/** The adapter's own signs for the armed application; none where it declares none or throws. */
function adapterSignsOf(doc: Document, armed: ArmedFor | undefined): Element[] {
  if (armed?.adapter.successSigns === undefined) return [];
  try {
    return armed.adapter.successSigns(doc, armed.applicationKey);
  } catch {
    return [];
  }
}
// ── end jr7 AUTO-7 ──

/** The platform's success blocks in the document (shown or not). jr7 AUTO-7: with `armed`, the adapter's own signs for
 *  that armed application too (Adapter.successSigns: Oracle's my-profile tile, SmartRecruiters' drawn confirmation). */
export function signsOf(doc: Document, platform: Platform, armed?: ArmedFor): Element[] {
  const own = adapterSignsOf(doc, armed); // jr7 AUTO-7
  const platformSigns = platformSignsOf(doc, platform);
  return own.length === 0 ? platformSigns : [...new Set([...platformSigns, ...own])];
}

/** The platform's own success blocks (its rules here and its config's). */
function platformSignsOf(doc: Document, platform: Platform): Element[] {
  if (platform === 'ashby') {
    return ashbySubmitted(doc) ? [...doc.querySelectorAll('.ashby-application-form-success-container')] : [];
  }
  // The live confirmation page: <main class="main ..."><div class="confirmation">...<div class="confirmation__content">
  if (platform === 'greenhouse') return [...doc.querySelectorAll('.confirmation .confirmation__content')];
  if (platform === 'workable') {
    return workableSubmitted(doc) ? [...doc.querySelectorAll('[data-ui="successful-submit"]')] : [];
  }
  // ── snapshot build 2026-11-06 (core-x, item 5): iCIMS's success message (fixtures/icims/nyu-submitted.frame-1.html) ──
  if (platform === 'icims') {
    return icimsSubmitted(doc) ? [...doc.querySelectorAll('.iCIMS_Message.iCIMS_SuccessMessage')] : [];
  }
  // ── v5 p2-detect: Workday's and SuccessFactors' pages after submitting (adapters/success.ts rules, Jobright's) ──
  if (platform === 'workday') return successSignsOf(doc, WORKDAY_SUCCESS);
  if (platform === 'successfactors') return successSignsOf(doc, SUCCESSFACTORS_SUCCESS);
  // DESIGN-NEW-ATS Phase 0: a configured platform's own sign (AtsConfig.success).
  return configuredSuccessSigns(doc, ATS_CONFIGS[platform]);
}

// ── jr6 ENGINE E2 (FIXPLAN §6.2 item 10, ADP-6) ──
/** The platform's drawn success rules (adapters/success.ts): Workday's, SuccessFactors' and a configured platform's;
 *  none for the platforms whose signs signsOf reads otherwise. */
function successRulesOf(platform: Platform): readonly SuccessRule[] {
  if (platform === 'workday') return WORKDAY_SUCCESS;
  if (platform === 'successfactors') return SUCCESSFACTORS_SUCCESS;
  const rule = ATS_CONFIGS[platform]?.success;
  return rule === undefined ? [] : [rule];
}

/** Whether a person sees the platform's success sign `sign`, or one of its rules matching it reads it shown under that
 *  rule's open modal (shownUnderRule). */
function signShown(sign: Element, platform: Platform, cache: ScanCache): boolean {
  if (isUserVisible(sign, cache)) return true;
  return successRulesOf(platform).some((rule) => {
    if (rule.underModal === undefined) return false;
    try {
      return sign.matches(rule.css) && shownUnderRule(sign, rule, cache);
    } catch {
      return false;
    }
  });
}

/** jr6 ENGINE E2 (the JOBVITE package's JV-24; its cases jr6-vhl-confirmation and jr6-sikich-confirmation): whether
 *  the adapter finds no form root in `doc` any more (detect answers none), so a root that stays shown (Jobvite's
 *  body) has left the form's place; a hook that throws: no. A root it still answers, or another one, is not left. */
function formRootLeft(doc: Document, adapter: Adapter): boolean {
  try {
    return (adapter.detect(doc)?.formRoot ?? null) === null;
  } catch {
    return false;
  }
}
// ── end jr6 ENGINE E2 item 10 ──

/** The behaviour review of 2026-11-06 (M1): the platform's success signs a person can see now, what a press is armed
 *  with (PressSnapshot.signs). A sign the page holds hidden from the start (Breezy's confirmation, ng-hide in the form
 *  page: fixtures/breezy/concurrent-form) is not among them, so once the page shows it after the Submit it is new. */
export function shownSignsOf(doc: Document, platform: Platform, armed?: ArmedFor): Set<Element> {
  const cache = newScanCache();
  return new Set(signsOf(doc, platform, armed).filter((sign) => signShown(sign, platform, cache))); // jr6 ENGINE, jr7
}

/** Whether the document shows the platform's success message (shown, anywhere). */
export function successShown(doc: Document, platform: Platform): boolean {
  const cache = newScanCache();
  return signsOf(doc, platform).some((sign) => signShown(sign, platform, cache)); // jr6 ENGINE
}

/** A success sign that is this Submit's (module header): shown now, not among `before` (the signs at the press), the
 *  form root gone or hidden (or, jr6 ENGINE, no form root left: formRootLeft), and outside the posting's own text. Null
 *  when there is none. */
export function newSuccessSign(doc: Document, platform: Platform, armedWith: { before: ReadonlySet<Element>;
  root: Element; adapter: Adapter; applicationKey?: string }): Element | null {
  const cache = newScanCache();
  const rootGone = !armedWith.root.isConnected || !isUserVisible(armedWith.root, cache)
    || formRootLeft(doc, armedWith.adapter); // jr6 ENGINE
  if (!rootGone) return null;
  let posting: Element | null = null;
  try {
    posting = armedWith.adapter.postingText?.(doc) ?? null;
  } catch {
    posting = null;
  }
  // jr7 AUTO-7: with the armed application's own signs (its key: the arm's).
  const armed = armedWith.applicationKey === undefined ? undefined
    : { adapter: armedWith.adapter, applicationKey: armedWith.applicationKey };
  return signsOf(doc, platform, armed).find((sign) => !armedWith.before.has(sign) && signShown(sign, platform, cache)
    && (posting === null || !posting.contains(sign))) ?? null;
}

// ── v5 p2-detect: the platform's network signs (module header; dom/submit-net-protocol.ts) ──────────────────────────
/** Listens in this document, until `signal` aborts, for the page-world watcher's signs of the platform's application
 *  being sent, and calls `onSent` once each time they have all come in the platform's order (NET_SEQUENCES); a sign out
 *  of its turn, or any other event of that name, changes nothing. A platform with no network sign adds no listener at
 *  all (nothing keyed to the extension sits on a page that has no use for it). */
export function watchNetworkSigns(doc: Document, platform: Platform | NetWatched | null, signal: AbortSignal,
  onSent: () => void): void {
  if (platform === null || !isNetWatched(platform) || signal.aborted) return;
  const order = NET_SEQUENCES[platform];
  let next = 0;
  doc.addEventListener(SUBMIT_NET_EVENT, (event) => {
    const sign = parseNetSign((event as CustomEvent<unknown>).detail);
    if (sign === null || sign !== order[next]) return;
    next += 1;
    if (next < order.length) return;
    next = 0;
    onSent();
  }, { signal });
}
// ── end v5 p2-detect ──

// ── 2026-12-10 (the audit's S2-02) ──
/** What the page-world watcher tells network signs for in a document of `platform` at `href`: the platform's own
 *  (NET_PLATFORMS), else BrassRing's Talent Gateway (a company's page to the extension: dom/submit-net-protocol.ts
 *  brassringWatchAt), else none. 2026-12-10 (the audit's review, C-3): BrassRing's only in the tab's top frame (`top`),
 *  where its watcher installs (entrypoints/submit-watch.content.ts), and only where the address names the job its
 *  receipt is checked against (brassringJobOf: HomeWithPreLoad's partnerid, siteid and jobid), the one place it
 *  signs. */
export function netWatchedOf(platform: Platform, href: string, top: boolean): NetWatched | null {
  if (isNetPlatform(platform)) return platform;
  return top && brassringJobOf(href) !== null ? 'brassring' : null;
}

/** The platforms whose own success blocks platformSignsOf reads beside a configured platform's (ATS_CONFIGS success). */
const OWN_SIGN_PLATFORMS: ReadonlySet<Platform> = new Set<Platform>(['ashby', 'greenhouse', 'workable', 'icims', 'workday',
  'successfactors']);

/** S2-02 (b): whether the extension reads a success of `platform` in a document itself, beside the autofill engine's
 *  rules: the platform's own blocks (platformSignsOf), its adapter's signs or its page after submitting by address
 *  (Adapter.successSigns, confirmationAfter). `adapter`: the adapter itself (engine-nav.ts adapterBehind). */
export function readsOwnSuccess(platform: Platform, adapter: Adapter): boolean {
  return OWN_SIGN_PLATFORMS.has(platform) || ATS_CONFIGS[platform]?.success !== undefined
    || adapter.successSigns !== undefined || adapter.confirmationAfter !== undefined;
}

/** S2-02 (b): whether the site's success, after a Submit on `platform`'s page at `href`, can only be read from a sign
 *  the extension cannot read in this document: no network sign the page-world watcher tells there (netWatchedOf), no
 *  success of the platform's own nor of its adapter (readsOwnSuccess), and the autofill engine, owning the frame, has no
 *  rule that reads one in the page (`engineReads` false: a rule of the network alone, or no rule). Where no engine owns
 *  the frame (`engineReads` null), only a company's own page (`site`): a platform's page after submitting is still read
 *  by its address (the worker's parsers), a company's is not. `adapter`: the adapter itself (adapterBehind). `top`:
 *  whether the document is the tab's top frame's (2026-12-10, the audit's review C-3: netWatchedOf). */
export function successUnreadOf(platform: Platform, adapter: Adapter, href: string, engineReads: boolean | null,
  top: boolean): boolean {
  if (netWatchedOf(platform, href, top) !== null || readsOwnSuccess(platform, adapter)) return false;
  return engineReads === null ? platform === 'site' : !engineReads;
}
// ── end S2-02 ──
