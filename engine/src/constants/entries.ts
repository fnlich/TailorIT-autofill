// Constant values of entries: each defined here once and imported where it is used.
// entries/content
export const PROGRESS_EVERY_MS = 300;
/** How long `enter` waits for the application its press draws (the worker's ENGINE_ENTER_MS covers it). */
export const ENTER_WAIT_MS = 10_000;
export const ENTER_POLL_MS = 100;
/** Once the application's iframe is drawn, how long `enter` waits for its load, at most. */
export const ENTER_LOAD_MS = 4_000;
/** How long `enter` waits for the site's control to be drawn: a single-page posting draws it late (RippleHire's at
 *  Mphasis, 2026-12-07: about 9 s after its document loaded, in each of three loads), and the person may press Autofill
 *  before. The worker's ENGINE_ENTER_MS covers this wait, ENTER_WAIT_MS and ENTER_LOAD_MS. */
export const ENTER_FIND_MS = 12_000;
/**
 * 2026-12-06 (the owner: "Apply is not working on comeet"): the sites whose reference filler fills only an application
 * already open, and the site's own control that opens it, by the filler's site name (fill/crawler/target.ts getTargetName).
 * The person's Autofill presses it first (`enter`, asked of the top frame by the worker: src/background/engine/bridge.ts),
 * as the extension presses an Apply on the sites it reads itself (src/adapters/*: entryControl).
 * - comeet: a posting on www.comeet.com draws no application until its <button id="showApplyForm" ng-click=
 *   "state.showApplyForm = !state.showApplyForm;">Apply for this job</button> is pressed; the press draws
 *   <div id="applyFormWrapper"><iframe title="Job Application form" src="https://www.comeet.co/jobs/<company>/<id>/apply?...">
 *   in place (the public posting of that day), the frame the Comeet filler fills (sites/comeet/rules.ts
 *   isRunningInComeetIframe); its top frame waits for that frame's result (sites/comeet/index.ts doFillForm). Pressed again,
 *   the button closes the application: never pressed while the iframe shows.
 * - gohire (2026-12-07, the live check of TailorIT's API 10 platforms: the application's frame was never the engine's):
 *   a posting on jobs.gohire.io draws its application in a drawer, <iframe src="https://app.gohire.io/widget/<key>/<id>
 *   ?host=jobs.gohire.io">, once its "Apply Now" is pressed; the GoHire filler of the top frame presses it itself, but
 *   the drawn frame then holds no engine to answer it (sites/gohire/index.ts fillFormInWidgetIframe). Its control is the
 *   reference's own APPLY_BUTTON_XPATH (an <a> or <button> reading "Apply Now", or whose onclick calls apply(), the first
 *   in the document), as `xpath`.
 * - ripplehire (2026-12-07, the owner: "fix RippleHire too"): a posting, <tenant>.ripplehire.com/candidate/#detail/job/
 *   <id>, opens its application (#apply/job/<id>: its terms, then form#savecandidate) on <button type="button"
 *   id="btn-apply">. The reference's filler presses it itself only while it reads "Apply now"
 *   (sites/ripplehire/entry-navigation.ts findUniqueButton); a tenant's own words differ (Mphasis's public posting of that
 *   day: "APPLY"), and the filler then waited its 15 s and filled nothing. Pressed here by its id alone; the filler
 *   goes on from the application's step as it reads it.
 */
export const ENTRIES = {
  comeet: {
    control: 'button#showApplyForm',
    open: '#applyFormWrapper iframe'
  },
  gohire: {
    xpath: '//a[contains(normalize-space(.), "Apply Now") or contains(@onclick, "apply(")]' + ' | //button[contains(normalize-space(.), "Apply Now") or contains(@onclick, "apply(")]',
    open: 'iframe[src*="app.gohire.io/widget/"]'
  },
  ripplehire: {
    control: 'button#btn-apply',
    open: 'form#savecandidate, button#accept'
  }
};
