import { isAtsSubmissionConfirmationUrl } from "./ats-submission";
import { RATING_PENDING_SESSION_KEY, RATING_DECISION_MESSAGE, PRIORITY_STATE_GLOBAL_KEY, RATING_SITES, RATING_WAIT_TIMEOUT_MS } from "../constants/core";
export { RATING_PENDING_SESSION_KEY };
export { RATING_DECISION_MESSAGE };
export function createPriorityState() {
  return {
    visible: false,
    listeners: new Set()
  };
}
function getPriorityState() {
  const globalScope = globalThis;
  return globalScope[PRIORITY_STATE_GLOBAL_KEY] ||= createPriorityState();
}
export function isRatingSite(site) {
  return RATING_SITES.has(site);
}
function matchesSubmissionContext(ratingContext, submission) {
  if (ratingContext.site !== submission.site) return false;
  try {
    const applicationUrl = new URL(ratingContext.applicationUrl);
    return [submission.applicationUrl, submission.confirmationUrl].some(candidateHref => {
      if (!candidateHref) return false;
      const candidateUrl = new URL(candidateHref);
      if (applicationUrl.origin !== candidateUrl.origin || applicationUrl.pathname !== candidateUrl.pathname) return false;
      const applicationJrIds = applicationUrl.searchParams.getAll("ti_id");
      const candidateJrIds = candidateUrl.searchParams.getAll("ti_id");
      return applicationJrIds.length <= 1 && candidateJrIds.length <= 1 && (!applicationJrIds.length || !candidateJrIds.length || applicationJrIds[0] === candidateJrIds[0]);
    });
  } catch {
    return false;
  }
}
export function beginSubmissionRating(context, state = getPriorityState(), expiresAt = Date.now() + RATING_WAIT_TIMEOUT_MS) {
  let resolveRating;
  if (!isRatingSite(context.site)) return () => {};
  const resultPromise = new Promise(resolve => {
    resolveRating = resolve;
  });
  state.latest = {
    context,
    expiresAt,
    result: resultPromise
  };
  return resolveRating;
}
export async function withSubmissionRatingPriority(site, task) {
  const applicationUrl = typeof window === "undefined" ? "" : window.location?.href || "";
  const finishRating = beginSubmissionRating({
    site,
    applicationUrl
  });
  try {
    return await task();
  } finally {
    finishRating(false);
  }
}
export function setRatingModalVisible(visible) {
  const state = getPriorityState();
  if (state.visible !== visible) {
    state.visible = visible;
    state.listeners.forEach(listener => listener(visible));
  }
}
export function subscribeRatingModalVisibility(listener) {
  const state = getPriorityState();
  state.listeners.add(listener);
  listener(state.visible);
  return () => {
    state.listeners.delete(listener);
  };
}
export function canResumeSubmissionRating(pending, currentHref, now = Date.now()) {
  if (!pending?.pageUrl || !Number.isFinite(pending.expiresAt) || pending.expiresAt <= now || !isRatingSite(pending.siteName)) return false;
  try {
    const pendingUrl = new URL(pending.pageUrl);
    const currentUrl = new URL(currentHref);
    const expectedDomain = {
      greenhouse: "greenhouse.io",
      lever: "lever.co",
      ashby: "ashbyhq.com"
    }[pending.siteName];
    if (pendingUrl.protocol !== "https:" || pendingUrl.origin !== currentUrl.origin || !(pendingUrl.hostname === expectedDomain || pendingUrl.hostname.endsWith(`.${expectedDomain}`))) return false;
    const pendingJrIds = pendingUrl.searchParams.getAll("ti_id");
    const currentJrIds = currentUrl.searchParams.getAll("ti_id");
    if (pendingJrIds.length > 1 || currentJrIds.length > 1 || pendingJrIds.some(pendingJrId => !pendingJrId.trim()) || currentJrIds.some(currentJrId => !currentJrId.trim()) || pendingJrIds.length && currentJrIds.length && pendingJrIds[0] !== currentJrIds[0]) return false;
    const normalizePath = url => url.pathname.replace(/\/$/, "");
    if (normalizePath(currentUrl) !== normalizePath(pendingUrl) && !(pending.siteName === "greenhouse" && normalizePath(currentUrl) === `${normalizePath(pendingUrl)}/confirmation`) && !(pending.siteName === "lever" && isAtsSubmissionConfirmationUrl("lever", pendingUrl.href, currentUrl.href))) return false;
    if (pending.siteName === "greenhouse" && pendingUrl.pathname.startsWith("/embed/")) return ["for", "token"].every(paramName => {
      const pendingValues = pendingUrl.searchParams.getAll(paramName);
      const currentValues = currentUrl.searchParams.getAll(paramName);
      return pendingValues.length <= 1 && currentValues.length <= 1 && pendingValues.length === currentValues.length && pendingValues[0] === currentValues[0];
    });
    return true;
  } catch {
    return false;
  }
}
export function readPendingRating() {
  try {
    const rawPending = window.sessionStorage.getItem(RATING_PENDING_SESSION_KEY);
    if (!rawPending) return null;
    const pending = JSON.parse(rawPending);
    return typeof pending?.siteName === "string" && Number.isFinite(pending.expiresAt) && Array.isArray(pending.selectors) ? pending : null;
  } catch {
    return null;
  }
}
export async function shouldSuppressAppliedPopup(submission, options: Record<string, any> = {}) {
  const state = options.state || getPriorityState();
  const readPending = options.readPending || readPendingRating;
  const now = options.now || Date.now;
  const sleep = options.sleep || (delayMs => new Promise(resolve => setTimeout(resolve, delayMs)));
  const deadline = now() + RATING_WAIT_TIMEOUT_MS;
  for (;;) {
    if (state.visible) return true;
    const latest = state.latest;
    if (latest && matchesSubmissionContext(latest.context, submission)) {
      let timeoutId;
      const waitMs = Math.min(latest.expiresAt, deadline) - now();
      const ratingResult = await Promise.race([latest.result, new Promise(resolve => {
        timeoutId = setTimeout(() => resolve(true), Math.max(0, waitMs));
      })]);
      clearTimeout(timeoutId);
      if (latest !== state.latest) continue;
      return state.visible || ratingResult;
    }
    if (!isRatingSite(submission.site)) return false;
    const pending = readPending();
    if (!pending || pending.siteName !== submission.site || pending.expiresAt <= now() || pending.pageUrl && !matchesSubmissionContext({
      site: pending.siteName,
      applicationUrl: pending.pageUrl
    }, submission)) return false;
    const pendingRemainingMs = Math.min(pending.expiresAt, deadline) - now();
    if (pendingRemainingMs <= 0 || (await sleep(Math.min(50, pendingRemainingMs)), now() >= Math.min(pending.expiresAt, deadline))) return true;
  }
}
