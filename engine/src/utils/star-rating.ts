import { Storage } from "../platform/storage";
import { waitForSubmitSuccess } from "../fill/methods/submit-success-observer";
import { RATING_PENDING_SESSION_KEY, beginSubmissionRating, canResumeSubmissionRating } from "../core/submission-prompt-priority";
import { STORAGE_KEY } from "../constants/storage";
import { useFeedbackStore } from "../store/feedback";
import { SUBMIT_SUCCESS_TIMEOUT_MS, EXPOSURE_COOLDOWN_MS, TARGET_SITES } from "../constants/utils";
const storage = new Storage();
const PENDING_RATING_SESSION_KEY = RATING_PENDING_SESSION_KEY;
function savePendingRating(pendingRating) {
  try {
    window.sessionStorage.setItem(PENDING_RATING_SESSION_KEY, JSON.stringify(pendingRating));
  } catch {}
}
function loadPendingRating() {
  try {
    const rawPendingRating = window.sessionStorage.getItem(PENDING_RATING_SESSION_KEY);
    if (!rawPendingRating) return null;
    const pendingRating = JSON.parse(rawPendingRating);
    if (!pendingRating || typeof pendingRating.siteName !== "string" || !Array.isArray(pendingRating.selectors) || typeof pendingRating.expiresAt !== "number") return null;
    return pendingRating;
  } catch {
    return null;
  }
}
function clearPendingRating() {
  try {
    window.sessionStorage.removeItem(PENDING_RATING_SESSION_KEY);
  } catch {}
}
export function isTargetSite(siteName) {
  return TARGET_SITES.includes(siteName);
}
export function computeModificationRate(autofilledValues, currentValues) {
  const fieldKeys = Object.keys(autofilledValues);
  if (fieldKeys.length === 0) return 0;
  const modifiedKeys = fieldKeys.filter(fieldKey => {
    const autofilledValue = String(autofilledValues[fieldKey] ?? "");
    const currentValue = String(currentValues[fieldKey] ?? "");
    return autofilledValue !== currentValue;
  });
  return modifiedKeys.length / fieldKeys.length;
}
export function computeFillRate(fillStats) {
  const requiredLabels = fillStats.fieldRequiredStatus.filter(fieldStatus => fieldStatus.required).map(fieldStatus => fieldStatus.label);
  if (requiredLabels.length === 0) return 1;
  const filledRequiredLabels = requiredLabels.filter(label => fillStats.filledFields.includes(label));
  return filledRequiredLabels.length / requiredLabels.length;
}
export async function handleSubmitStarRating(siteName, autofilledValues, submittedValues, fillStats, submitSelectors = [], abortSignal?) {
  if (!isTargetSite(siteName) || abortSignal?.aborted) return;
  const pageUrl = window.location.href;
  const finishSubmissionRating = beginSubmissionRating({
    site: siteName,
    applicationUrl: pageUrl
  });
  let wasShown = false;
  try {
    const fillRate = computeFillRate(fillStats);
    const modificationRate = computeModificationRate(autofilledValues, submittedValues);
    if (fillRate < 0.9 || modificationRate > 0.1 || !submitSelectors || submitSelectors.length === 0) return;
    const [hasClicked, noClickExposureCount, lastExposureTime] = await Promise.all([storage.get(STORAGE_KEY.STAR_RATING_CLICKED), storage.get(STORAGE_KEY.STAR_RATING_EXPOSURE_COUNT_NO_CLICK), storage.get(STORAGE_KEY.STAR_RATING_LAST_EXPOSURE_TIME)]);
    if (abortSignal?.aborted || hasClicked || (noClickExposureCount || 0) >= 3 || Date.now() - (lastExposureTime || 0) < EXPOSURE_COOLDOWN_MS) return;
    const expiresAt = Date.now() + SUBMIT_SUCCESS_TIMEOUT_MS;
    savePendingRating({
      pageUrl,
      siteName,
      selectors: submitSelectors,
      expiresAt
    });
    const isSubmitSuccess = await waitForSubmitSuccess(submitSelectors, {
      timeout: SUBMIT_SUCCESS_TIMEOUT_MS,
      signal: abortSignal
    });
    if (!isSubmitSuccess || abortSignal?.aborted) return;
    clearPendingRating();
    wasShown = await tryShowStarRatingModal();
  } catch (error) {
    wasShown = true;
    throw error;
  } finally {
    finishSubmissionRating(wasShown);
  }
}
export async function resumePendingStarRating() {
  if (typeof window === "undefined") return;
  const pendingRating = loadPendingRating();
  if (!pendingRating) return;
  const remainingMs = pendingRating.expiresAt - Date.now();
  if (remainingMs <= 0) {
    clearPendingRating();
    return;
  }
  if (!canResumeSubmissionRating(pendingRating, window.location.href)) {
    console.info("[submission-rating] resume skipped", {
      reason: "unrelated_pending_context"
    });
    return;
  }
  console.info("[submission-rating] resume started", {
    site: pendingRating.siteName,
    topFrame: window.self === window.top
  });
  const finishSubmissionRating = beginSubmissionRating({
    site: pendingRating.siteName,
    applicationUrl: pendingRating.pageUrl || window.location.href
  }, undefined, pendingRating.expiresAt);
  let wasShown = false;
  try {
    const isSubmitSuccess = await waitForSubmitSuccess(pendingRating.selectors, {
      timeout: remainingMs,
      matchExisting: true
    });
    if (!isSubmitSuccess) return;
    clearPendingRating();
    wasShown = await tryShowStarRatingModal();
  } catch (error) {
    wasShown = true;
    throw error;
  } finally {
    console.info("[submission-rating] resume settled", {
      shown: wasShown
    });
    finishSubmissionRating(wasShown);
  }
}
let isShowingStarRating = false;
async function tryShowStarRatingModal() {
  if (isShowingStarRating) return true;
  isShowingStarRating = true;
  try {
    const [siteFills, hasClicked, noClickExposureCount, lastExposureTime] = await Promise.all([storage.get(STORAGE_KEY.STAR_RATING_SITE_FILLS), storage.get(STORAGE_KEY.STAR_RATING_CLICKED), storage.get(STORAGE_KEY.STAR_RATING_EXPOSURE_COUNT_NO_CLICK), storage.get(STORAGE_KEY.STAR_RATING_LAST_EXPOSURE_TIME)]);
    if (hasClicked || (noClickExposureCount || 0) >= 3 || Date.now() - (lastExposureTime || 0) < EXPOSURE_COOLDOWN_MS) return false;
    const currentSiteFills = typeof siteFills !== "number" || isNaN(siteFills) ? 0 : siteFills;
    const nextSiteFills = currentSiteFills + 1;
    if (nextSiteFills < 1) {
      await storage.set(STORAGE_KEY.STAR_RATING_SITE_FILLS, nextSiteFills);
      return false;
    }
    await storage.set(STORAGE_KEY.STAR_RATING_LAST_EXPOSURE_TIME, Date.now());
    await storage.set(STORAGE_KEY.STAR_RATING_SITE_FILLS, 0);
    if (window.self === window.top) useFeedbackStore.setState({
      showStarRatingModal: true
    });else window.top?.postMessage({
      type: "TAILORIT_SHOW_STAR_RATING_MODAL"
    }, {
      targetOrigin: "*"
    });
    return true;
  } finally {
    isShowingStarRating = false;
  }
}
export async function recordStarRatingClicked() {
  await storage.set(STORAGE_KEY.STAR_RATING_CLICKED, true);
}
export async function recordStarRatingNoClick() {
  const noClickExposureCount = (await storage.get(STORAGE_KEY.STAR_RATING_EXPOSURE_COUNT_NO_CLICK)) || 0;
  await storage.set(STORAGE_KEY.STAR_RATING_EXPOSURE_COUNT_NO_CLICK, noClickExposureCount + 1);
}
