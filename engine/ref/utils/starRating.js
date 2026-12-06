var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isTargetSite", () => isTargetSite),
  parcelHelpers.export(exports, "computeModificationRate", () => computeModificationRate),
  parcelHelpers.export(exports, "computeFillRate", () => computeFillRate),
  parcelHelpers.export(exports, "handleSubmitStarRating", () => handleSubmitStarRating),
  parcelHelpers.export(exports, "resumePendingStarRating", () => resumePendingStarRating),
  parcelHelpers.export(exports, "recordStarRatingClicked", () => recordStarRatingClicked),
  parcelHelpers.export(exports, "recordStarRatingNoClick", () => recordStarRatingNoClick);
var _storage = require("@plasmohq/storage"),
  _submitSuccessObserver = require("~contents/methods/submit-success-observer"),
  _submissionPromptPriority = require("~core/submission-prompt-priority"),
  _storage2 = require("~enums/storage"),
  _feedback = require("~store/feedback");
let SUBMIT_SUCCESS_TIMEOUT_MS = 3e4,
  storage = new _storage.Storage,
  EXPOSURE_COOLDOWN_MS = 1728e5,
  TARGET_SITES = ["greenhouse", "lever", "ashby"],
  PENDING_RATING_SESSION_KEY = _submissionPromptPriority.RATING_PENDING_SESSION_KEY;
function savePendingRating(pendingRating) {
  try {
    window.sessionStorage.setItem(PENDING_RATING_SESSION_KEY, JSON.stringify(pendingRating))
  } catch {}
}
function loadPendingRating() {
  try {
    let rawPendingRating = window.sessionStorage.getItem(PENDING_RATING_SESSION_KEY);
    if (!rawPendingRating) return null;
    let pendingRating = JSON.parse(rawPendingRating);
    if (!pendingRating
      || "string" != typeof pendingRating.siteName
      || !Array.isArray(pendingRating.selectors)
      || "number" != typeof pendingRating.expiresAt)
      return null;
    return pendingRating
  } catch {
    return null
  }
}
function clearPendingRating() {
  try {
    window.sessionStorage.removeItem(PENDING_RATING_SESSION_KEY)
  } catch {}
}
function isTargetSite(siteName) {
  return TARGET_SITES.includes(siteName)
}
function computeModificationRate(autofilledValues, currentValues) {
  let fieldKeys = Object.keys(autofilledValues);
  if (0 === fieldKeys.length) return 0;
  let modifiedKeys = fieldKeys.filter(fieldKey => {
    let autofilledValue = String(autofilledValues[fieldKey] ?? ""),
      currentValue = String(currentValues[fieldKey] ?? "");
    return autofilledValue !== currentValue
  });
  return modifiedKeys.length / fieldKeys.length
}
function computeFillRate(fillStats) {
  let requiredLabels = fillStats.fieldRequiredStatus.filter(fieldStatus => fieldStatus.required)
    .map(fieldStatus => fieldStatus.label);
  if (0 === requiredLabels.length) return 1;
  let filledRequiredLabels = requiredLabels.filter(label => fillStats.filledFields.includes(label));
  return filledRequiredLabels.length / requiredLabels.length
}
async function handleSubmitStarRating(siteName, autofilledValues, submittedValues, fillStats, submitSelectors = [], abortSignal) {
  if (!isTargetSite(siteName) || abortSignal?.aborted) return;
  let pageUrl = window.location.href,
    finishSubmissionRating = (0, _submissionPromptPriority.beginSubmissionRating)({ site: siteName, applicationUrl: pageUrl }),
    wasShown = false;
  try {
    let fillRate = computeFillRate(fillStats),
      modificationRate = computeModificationRate(autofilledValues, submittedValues);
    if (fillRate < .9 || modificationRate > .1 || !submitSelectors || 0 === submitSelectors.length) return;
    let[hasClicked, noClickExposureCount, lastExposureTime] = await Promise.all([
      storage.get(_storage2.STORAGE_KEY.STAR_RATING_CLICKED),
      storage.get(_storage2.STORAGE_KEY.STAR_RATING_EXPOSURE_COUNT_NO_CLICK),
      storage.get(_storage2.STORAGE_KEY.STAR_RATING_LAST_EXPOSURE_TIME)
    ]);
    if (abortSignal?.aborted
      || hasClicked
      || (noClickExposureCount || 0) >= 3
      || Date.now() - (lastExposureTime || 0) < EXPOSURE_COOLDOWN_MS) return;
    let expiresAt = Date.now() + SUBMIT_SUCCESS_TIMEOUT_MS;
    savePendingRating({
      pageUrl: pageUrl,
      siteName: siteName,
      selectors: submitSelectors,
      expiresAt: expiresAt
    });
    let isSubmitSuccess = await (0, _submitSuccessObserver.waitForSubmitSuccess)(
      submitSelectors,
      { timeout: SUBMIT_SUCCESS_TIMEOUT_MS, signal: abortSignal }
    );
    if (!isSubmitSuccess || abortSignal?.aborted) return;
    clearPendingRating(), wasShown = await tryShowStarRatingModal()
  } catch (error) {
    throw wasShown = true, error
  } finally {
    finishSubmissionRating(wasShown)
  }
}
async function resumePendingStarRating() {
  if ("undefined" == typeof window) return;
  let pendingRating = loadPendingRating();
  if (!pendingRating) return;
  let remainingMs = pendingRating.expiresAt - Date.now();
  if (remainingMs <= 0) {
    clearPendingRating();
    return
  }
  if (!(0, _submissionPromptPriority.canResumeSubmissionRating)(
    pendingRating,
    window.location.href
  )) {
    console.info("[submission-rating] resume skipped", { reason: "unrelated_pending_context" });
    return
  }
  console.info(
    "[submission-rating] resume started",
    { site: pendingRating.siteName, topFrame: window.self === window.top }
  );
  let finishSubmissionRating = (0, _submissionPromptPriority.beginSubmissionRating)(
      {
        site: pendingRating.siteName,
        applicationUrl: pendingRating.pageUrl || window.location.href
      },
      undefined,
      pendingRating.expiresAt
    ),
    wasShown = false;
  try {
    let isSubmitSuccess = await (0, _submitSuccessObserver.waitForSubmitSuccess)(
      pendingRating.selectors,
      { timeout: remainingMs, matchExisting: true }
    );
    if (!isSubmitSuccess) return;
    clearPendingRating(), wasShown = await tryShowStarRatingModal()
  } catch (error) {
    throw wasShown = true, error
  } finally {
    console.info("[submission-rating] resume settled", { shown: wasShown }),
      finishSubmissionRating(wasShown)
  }
}
let isShowingStarRating = false;
async function tryShowStarRatingModal() {
  if (isShowingStarRating) return true;
  isShowingStarRating = true;
  try {
    let[siteFills, hasClicked, noClickExposureCount, lastExposureTime] = await Promise.all([
      storage.get(_storage2.STORAGE_KEY.STAR_RATING_SITE_FILLS),
      storage.get(_storage2.STORAGE_KEY.STAR_RATING_CLICKED),
      storage.get(_storage2.STORAGE_KEY.STAR_RATING_EXPOSURE_COUNT_NO_CLICK),
      storage.get(_storage2.STORAGE_KEY.STAR_RATING_LAST_EXPOSURE_TIME)
    ]);
    if (hasClicked || (noClickExposureCount || 0) >= 3 || Date.now() - (lastExposureTime || 0) < EXPOSURE_COOLDOWN_MS) return false;
    let currentSiteFills = "number" != typeof siteFills || isNaN(siteFills) ? 0 : siteFills,
      nextSiteFills = currentSiteFills + 1;
    if (nextSiteFills < 1) return await storage.set(_storage2.STORAGE_KEY.STAR_RATING_SITE_FILLS, nextSiteFills),
      false;
    return await storage.set(_storage2.STORAGE_KEY.STAR_RATING_LAST_EXPOSURE_TIME, Date.now()),
      await storage.set(_storage2.STORAGE_KEY.STAR_RATING_SITE_FILLS, 0),
      window.self === window.top
        ? (0, _feedback.useFeedbackStore).setState({ showStarRatingModal: true })
        : window.top?.postMessage({ type: "TAILORIT_SHOW_STAR_RATING_MODAL" }, { targetOrigin: "*" }),
      true
  } finally {
    isShowingStarRating = false
  }
}
async function recordStarRatingClicked() {
  await storage.set(_storage2.STORAGE_KEY.STAR_RATING_CLICKED, true)
}
async function recordStarRatingNoClick() {
  let noClickExposureCount = await storage.get(_storage2.STORAGE_KEY.STAR_RATING_EXPOSURE_COUNT_NO_CLICK) || 0;
  await storage.set(
    _storage2.STORAGE_KEY.STAR_RATING_EXPOSURE_COUNT_NO_CLICK,
    noClickExposureCount + 1
  )
}
