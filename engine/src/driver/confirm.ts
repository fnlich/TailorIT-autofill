// 2026-12-10 (the audit's S2-01 = S5-02): the page after a Submit that loads as a new document, read for the site's
// success rules. The reference carried a Submit pressed on its own page to the next document of its tab: its background
// kept the pending submission, and the next page's content script resumed the watch (sites/ats-job-applied-click.ts
// resumeAtsSubmission, read at 0, 100, 500 and 1500 ms, then watched with no baseline, ended at once by the site's
// submission errors; Jacobs' page after submitting confirmed by its address alone: sites/ats-job-applied.ts
// resumeAtsJobApplied, "jacobs-url-confirm"). The extension's worker keeps its own arm of the Submit (with the site the
// reference's rules named in the arming document, and that document's address, memory only), and injects the driver
// into the tab's next document of the same origin (src/background/engine-confirm.ts); the driver's `confirm` reads it
// here, against the armed address, and answers a rule's id alone (entries/content.ts). Nothing of the page leaves.
//
// 2026-12-10 (the audit's review, C-11): the site's errors end the read only where they are new since the document's
// first read began (an error element not shown then, or its words changed), as the reference's watch counted them
// against the errors shown as it began (baselineErrorTexts), resumed or not; on iCIMS any error shown ends it, as the
// reference's resumed watch had it there. A document read again (the worker's second read of it) counts against the
// errors of its first read, so an error that ended one read ends the next.
// 2026-12-10 (the audit's review, C-12): never SuccessFactors' page (isRuleSite).
import { ATS_SUBMISSION_RULES, findCompletionMatches, isSubmissionElementVisible, submissionText } from "../sites/ats-submission-rules";
import { isAtsSubmissionConfirmationUrl } from "../core/ats-submission";
import { CONFIRM_READ_DELAYS_MS, CONFIRM_READ_GAP_MS, CONFIRM_RULE_ID, CONFIRM_WATCH_MS, JACOBS_SUCCESS_PATH, JACOBS_URL_CONFIRM_RULE } from "../constants/driver";
import { MPHASIS_THANK_YOU_ROUTE_RULE } from "../constants/core";

/** Whether `site` names one of the reference's submission rules (ATS_SUBMISSION_RULES), as its own key, that a new
 *  document is read for. 2026-12-10 (the audit's review, C-12): never SuccessFactors'. The reference took its page's
 *  "Your application has been sent" only with the receipt bound to the posting armed (sites/ats-job-applied-click.ts:
 *  readSuccessFactorsDomReceipt, against the company and job read from the arming page's own inputs), and its other
 *  rule is the network's; the worker's arm carries no such binding, so a page of another posting's application, or one
 *  restored, would be taken for this Submit's. */
function isRuleSite(site) {
  return typeof site === 'string' && Object.prototype.hasOwnProperty.call(ATS_SUBMISSION_RULES, site)
    && site !== 'successfactors';
}

/** The site's submission errors a person can see in `doc` now, each with its words (ATS_SUBMISSION_RULES[site].errors;
 *  the reference's findVisibleErrors). */
function errorTexts(doc, site) {
  const shown = new Map();
  for (const selector of ATS_SUBMISSION_RULES[site].errors || []) {
    try {
      for (const element of Array.from(doc.querySelectorAll(selector))) {
        const text = isSubmissionElementVisible(element) ? submissionText(element) : '';
        if (text) shown.set(element, text);
      }
    } catch {
      // A selector this document cannot read: none of its errors.
    }
  }
  return shown;
}

/** Whether the site's submission errors show in `doc` now. 2026-12-10 (the audit's review, C-11): `before`, the errors
 *  shown as the read began: only one not among them, or whose words changed since, counts, except on iCIMS (module
 *  header); with none given, any error counts. */
function errorsShown(doc, site, before) {
  for (const [element, text] of errorTexts(doc, site)) {
    if (site === 'icims' || !before || before.get(element) !== text) return true;
  }
  return false;
}

/** 2026-12-10 (the audit's review, C-11): by document, the site its first read was for and the errors shown as that
 *  read began (errorsAtFirstRead). */
const firstReads = new WeakMap();

/** The errors `doc` showed as its first read for `site` began (taken now, at its first). */
function errorsAtFirstRead(doc, site) {
  const first = firstReads.get(doc);
  if (first && first.site === site) return first.errors;
  let errors;
  try {
    errors = errorTexts(doc, site);
  } catch {
    // Unread: every error counts.
    errors = new Map();
  }
  firstReads.set(doc, { site, errors });
  return errors;
}

/** Jacobs' page after submitting by its address alone, in the tab's top frame: /en_US/careers/Success with the jobId of
 *  the application review the Submit was pressed on (core/ats-submission.ts isAtsSubmissionConfirmationUrl 'jacobs').
 *  The reference also asked its own tracking id (ti_id) there (core/jacobs-submission-attribution.ts
 *  getJacobsSuccessUrlJobId), which the extension's addresses never carry; the armed review's jobId stands for it. */
function jacobsAddressConfirms(doc, armedHref) {
  const view = doc.defaultView;
  if (!view || view.top !== view) return false;
  const here = new URL(view.location.href);
  return here.pathname === JACOBS_SUCCESS_PATH && isAtsSubmissionConfirmationUrl('jacobs', armedHref, here.href);
}

/** One reading of `doc`, the page after the Submit armed at `armedHref` on `site`: the first success rule of the site
 *  that matches it (findCompletionMatches, against the armed address, no baseline: the document is new), or Jacobs' by
 *  its address; 'errors' while the site's submission errors show; else null. 2026-12-10 (the audit's review, C-4):
 *  never Mphasis's thank-you route, a hash of its candidate page: a new document there is the page loaded again or
 *  restored (an earlier application's thank-you), never the Submit's own result, which changes the hash in place.
 *  2026-12-10 (the audit's review, C-11): `before`, the errors shown as the read began (errorsShown). */
export function confirmationNow(doc, site, armedHref, before?) {
  if (!isRuleSite(site)) return null;
  try {
    if (errorsShown(doc, site, before)) return 'errors';
    if (site === 'jacobs' && jacobsAddressConfirms(doc, armedHref)) return JACOBS_URL_CONFIRM_RULE;
    const match = findCompletionMatches(doc, site, armedHref, {})
      .find(found => found.ruleId !== MPHASIS_THANK_YOU_ROUTE_RULE);
    return match && typeof match.ruleId === 'string' && CONFIRM_RULE_ID.test(match.ruleId) ? match.ruleId : null;
  } catch {
    return null;
  }
}

/** Reads `doc` as the page after the Submit armed at `armedHref` on `site` (module header): at the reference's delays,
 *  then at each change of the page (CONFIRM_READ_GAP_MS apart at most once a change came) until `watchMs`; resolves the
 *  first matching rule's id, or null (no rule matched, the site's errors showed, or what it was given names no rule or
 *  no address). 2026-12-10 (the audit's review, C-11): the site's errors, only those new since the document's first
 *  read began (iCIMS: any). */
export function confirmSubmission(doc, site, armedHref, watchMs = CONFIRM_WATCH_MS): Promise<string | null> {
  if (!isRuleSite(site) || typeof armedHref !== 'string' || !doc || !doc.defaultView) return Promise.resolve(null);
  try {
    new URL(armedHref);
  } catch {
    return Promise.resolve(null);
  }
  const view = doc.defaultView;
  const before = errorsAtFirstRead(doc, site);
  return new Promise(resolve => {
    let done = false;
    let observer = null;
    let queued = null;
    const timers = [];
    const finish = ruleId => {
      if (done) return;
      done = true;
      for (const timer of timers) view.clearTimeout(timer);
      if (queued !== null) view.clearTimeout(queued);
      observer?.disconnect();
      resolve(ruleId);
    };
    const read = () => {
      if (done) return;
      const found = confirmationNow(doc, site, armedHref, before);
      // The reference ended its resumed watch once the site's submission errors showed: the Submit was refused.
      if (found === 'errors') finish(null);
      else if (found !== null) finish(found);
    };
    for (const delay of CONFIRM_READ_DELAYS_MS) timers.push(view.setTimeout(read, delay));
    try {
      observer = new view.MutationObserver(() => {
        if (done || queued !== null) return;
        queued = view.setTimeout(() => {
          queued = null;
          read();
        }, CONFIRM_READ_GAP_MS);
      });
      observer.observe(doc.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        characterData: true
      });
    } catch {
      observer = null;
    }
    timers.push(view.setTimeout(() => {
      read();
      finish(null);
    }, Math.max(watchMs, CONFIRM_READ_DELAYS_MS[CONFIRM_READ_DELAYS_MS.length - 1])));
  });
}
