var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "RATING_PENDING_SESSION_KEY", () => RATING_PENDING_SESSION_KEY),
  parcelHelpers.export(exports, "RATING_DECISION_MESSAGE", () => RATING_DECISION_MESSAGE),
  parcelHelpers.export(exports, "createPriorityState", () => createPriorityState),
  parcelHelpers.export(exports, "isRatingSite", () => isRatingSite),
  parcelHelpers.export(exports, "beginSubmissionRating", () => beginSubmissionRating),
  parcelHelpers.export(
    exports,
    "withSubmissionRatingPriority",
    () => withSubmissionRatingPriority
  ),
  parcelHelpers.export(exports, "setRatingModalVisible", () => setRatingModalVisible),
  parcelHelpers.export(
    exports,
    "subscribeRatingModalVisibility",
    () => subscribeRatingModalVisibility
  ),
  parcelHelpers.export(exports, "canResumeSubmissionRating", () => canResumeSubmissionRating),
  parcelHelpers.export(exports, "readPendingRating", () => readPendingRating),
  parcelHelpers.export(exports, "shouldSuppressAppliedPopup", () => shouldSuppressAppliedPopup);
var _atsSubmission = require("./ats-submission");
let RATING_PENDING_SESSION_KEY = "TAILORIT_STAR_RATING_PENDING_SUCCESS",
  RATING_DECISION_MESSAGE = "atsSubmissionPopupRatingDecision",
  PRIORITY_STATE_GLOBAL_KEY = "__tailoritSubmissionPromptPriorityV1",
  RATING_SITES = new Set(["greenhouse", "lever", "ashby"]),
  RATING_WAIT_TIMEOUT_MS = 3e4;
function createPriorityState() {
  return { visible: false, listeners: new Set }
}
function getPriorityState() {
  let globalScope = globalThis;
  return globalScope[PRIORITY_STATE_GLOBAL_KEY] ||= createPriorityState()
}
function isRatingSite(site) {
  return RATING_SITES.has(site)
}
function matchesSubmissionContext(ratingContext, submission) {
  if (ratingContext.site !== submission.site) return false;
  try {
    let applicationUrl = new URL(ratingContext.applicationUrl);
    return [submission.applicationUrl, submission.confirmationUrl].some(candidateHref => {
      if (!candidateHref) return false;
      let candidateUrl = new URL(candidateHref);
      if (applicationUrl.origin !== candidateUrl.origin || applicationUrl.pathname !== candidateUrl.pathname) return false;
      let applicationJrIds = applicationUrl.searchParams.getAll("ti_id"),
        candidateJrIds = candidateUrl.searchParams.getAll("ti_id");
      return applicationJrIds.length <= 1
        && candidateJrIds.length <= 1
        && (!applicationJrIds.length || !candidateJrIds.length || applicationJrIds[0] === candidateJrIds[0])
    })
  } catch {
    return false
  }
}
function beginSubmissionRating(context, state = getPriorityState(), expiresAt = Date.now() + RATING_WAIT_TIMEOUT_MS) {
  let resolveRating;
  if (!isRatingSite(context.site)) return () => {};
  let resultPromise = new Promise(resolve => {
    resolveRating = resolve
  });
  return state.latest = { context: context, expiresAt: expiresAt, result: resultPromise },
    resolveRating
}
async function withSubmissionRatingPriority(site, task) {
  let applicationUrl = "undefined" == typeof window ? "" : window.location?.href || "",
    finishRating = beginSubmissionRating({ site: site, applicationUrl: applicationUrl });
  try {
    return await task()
  } finally {
    finishRating(false)
  }
}
function setRatingModalVisible(visible) {
  let state = getPriorityState();
  state.visible !== visible && (state.visible = visible,
    state.listeners.forEach(listener => listener(visible)))
}
function subscribeRatingModalVisibility(listener) {
  let state = getPriorityState();
  return state.listeners.add(listener),
    listener(state.visible),
    () => {
      state.listeners.delete(listener)
    }
}
function canResumeSubmissionRating(pending, currentHref, now = Date.now()) {
  if (!pending?.pageUrl
    || !Number.isFinite(pending.expiresAt)
    || pending.expiresAt <= now
    || !isRatingSite(pending.siteName)) return false;
  try {
    let pendingUrl = new URL(pending.pageUrl),
      currentUrl = new URL(currentHref),
      expectedDomain = { greenhouse: "greenhouse.io", lever: "lever.co", ashby: "ashbyhq.com" }[pending.siteName];
    if ("https:" !== pendingUrl.protocol
      || pendingUrl.origin !== currentUrl.origin
      || !(pendingUrl.hostname === expectedDomain || pendingUrl.hostname.endsWith(`.${expectedDomain}`)))
      return false;
    let pendingJrIds = pendingUrl.searchParams.getAll("ti_id"),
      currentJrIds = currentUrl.searchParams.getAll("ti_id");
    if (pendingJrIds.length > 1
      || currentJrIds.length > 1
      || pendingJrIds.some(pendingJrId => !pendingJrId.trim())
      || currentJrIds.some(currentJrId => !currentJrId.trim())
      || pendingJrIds.length && currentJrIds.length && pendingJrIds[0] !== currentJrIds[0])
      return false;
    let normalizePath = url => url.pathname.replace(/\/$/, "");
    if (normalizePath(currentUrl) !== normalizePath(pendingUrl)
      && !("greenhouse" === pending.siteName && normalizePath(currentUrl) === `${normalizePath(pendingUrl)}/confirmation`)
      && !("lever" === pending.siteName
        && (0, _atsSubmission.isAtsSubmissionConfirmationUrl)("lever", pendingUrl.href, currentUrl.href)))
      return false;
    if ("greenhouse" === pending.siteName && pendingUrl.pathname.startsWith("/embed/"))
      return ["for", "token"].every(paramName => {
        let pendingValues = pendingUrl.searchParams.getAll(paramName),
          currentValues = currentUrl.searchParams.getAll(paramName);
        return pendingValues.length <= 1
          && currentValues.length <= 1
          && pendingValues.length === currentValues.length
          && pendingValues[0] === currentValues[0]
      });
    return true
  } catch {
    return false
  }
}
function readPendingRating() {
  try {
    let rawPending = window.sessionStorage.getItem(RATING_PENDING_SESSION_KEY);
    if (!rawPending) return null;
    let pending = JSON.parse(rawPending);
    return "string" == typeof pending?.siteName && Number.isFinite(pending.expiresAt) && Array.isArray(pending.selectors)
      ? pending
      : null
  } catch {
    return null
  }
}
async function shouldSuppressAppliedPopup(submission, options = {}) {
  let state = options.state || getPriorityState(),
    readPending = options.readPending || readPendingRating,
    now = options.now || Date.now,
    sleep = options.sleep || (delayMs => new Promise(resolve => setTimeout(resolve, delayMs))),
    deadline = now() + RATING_WAIT_TIMEOUT_MS;
  for (;;) {
    if (state.visible) return true;
    let latest = state.latest;
    if (latest && matchesSubmissionContext(latest.context, submission)) {
      let timeoutId;
      let waitMs = Math.min(latest.expiresAt, deadline) - now(),
        ratingResult = await Promise.race([
          latest.result,
          new Promise(resolve => {
            timeoutId = setTimeout(() => resolve(true), Math.max(0, waitMs))
          })
        ]);
      if (clearTimeout(timeoutId), latest !== state.latest) continue;
      return state.visible || ratingResult
    }
    if (!isRatingSite(submission.site)) return false;
    let pending = readPending();
    if (!pending
      || pending.siteName !== submission.site
      || pending.expiresAt <= now()
      || pending.pageUrl && !matchesSubmissionContext(
        { site: pending.siteName, applicationUrl: pending.pageUrl },
        submission
      ))
      return false;
    let pendingRemainingMs = Math.min(pending.expiresAt, deadline) - now();
    if (pendingRemainingMs <= 0
      || (await sleep(Math.min(50, pendingRemainingMs)),
        now() >= Math.min(pending.expiresAt, deadline))) return true
  }
}
