var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isIcimsSameContinuationStep",
    () => isIcimsSameContinuationStep
  ),
  parcelHelpers.export(
    exports,
    "clearIcimsJobDetailAutofill",
    () => clearIcimsJobDetailAutofill
  ),
  parcelHelpers.export(exports, "saveIcimsJobDetailAutofill", () => saveIcimsJobDetailAutofill),
  parcelHelpers.export(
    exports,
    "resumeIcimsJobDetailAutofill",
    () => resumeIcimsJobDetailAutofill
  );
let PENDING_AUTOFILL_STORAGE_KEY = "tailorit:icims:job-detail-pending-autofill",
  PENDING_AUTOFILL_TTL_MS = 6e4,
  ICIMS_JOB_STEP_PATH_PATTERN = /^\/jobs\/(\d+)\/(?:[^/]+\/)?([^/]+)\/?$/i;
function logContinuation(reason) {
  console.info(`[IcimsJobDetailContinuation] ${JSON.stringify({ reason: reason })}`)
}
function isIcimsSameContinuationStep(previousSignature, currentSignature) {
  if (undefined === previousSignature || null == currentSignature) return false;
  if (previousSignature === currentSignature) return true;
  try {
    let previousParsed = JSON.parse(previousSignature),
      currentParsed = JSON.parse(currentSignature);
    if (Array.isArray(previousParsed) && Array.isArray(currentParsed) && "" === previousParsed[0] && "" === currentParsed[0]) {
      let knownFormIds = new Set(["enterEmailForm", "profileForm", "iCIMS_MainForm"]),
        getSingleFormId = parsedSignature => {
          let formEntries = parsedSignature[1];
          if (!Array.isArray(formEntries) || 1 !== formEntries.length) return;
          let formEntry = formEntries[0];
          return Array.isArray(formEntry) && knownFormIds.has(formEntry[0]) ? formEntry[0] : undefined
        },
        previousFormId = getSingleFormId(previousParsed),
        currentFormId = getSingleFormId(currentParsed);
      if (previousFormId && currentFormId && previousFormId !== currentFormId) return false
    }
    return Array.isArray(previousParsed)
      && Array.isArray(currentParsed)
      && "string" == typeof previousParsed[0]
      && previousParsed[0] === currentParsed[0]
  } catch {
    return false
  }
}
function clearIcimsJobDetailAutofill(storage) {
  try {
    storage.removeItem(PENDING_AUTOFILL_STORAGE_KEY)
  } catch {
    logContinuation("storage-clear-unavailable")
  }
}
function saveIcimsJobDetailAutofill(storage, currentHref, intent, startedAt = Date.now(), sourceSignature) {
  try {
    let currentUrl = new URL(currentHref),
      jobId = currentUrl.pathname.match(ICIMS_JOB_STEP_PATH_PATTERN)?.[1];
    if (!currentUrl.hostname.endsWith(".icims.com") || !jobId) return false;
    return storage.setItem(
      PENDING_AUTOFILL_STORAGE_KEY,
      JSON.stringify({
        ...intent,
        origin: currentUrl.origin,
        jobId: jobId,
        sourceSignature: sourceSignature,
        sourcePath: currentUrl.pathname,
        startedAt: startedAt
      })
    ),
      logContinuation("intent-saved"),
      true
  } catch {
    return logContinuation("storage-save-unavailable"), false
  }
}
async function resumeIcimsJobDetailAutofill(storage, currentHref, waitForForm, runAutofill, getStepSignature, onUnchangedStep, onWaitingForForm) {
  try {
    let rawIntent = storage.getItem(PENDING_AUTOFILL_STORAGE_KEY);
    if (!rawIntent) return;
    let intent = JSON.parse(rawIntent),
      elapsedMs = Date.now() - intent.startedAt;
    if (!Number.isFinite(intent.startedAt) || elapsedMs < 0 || elapsedMs > PENDING_AUTOFILL_TTL_MS) {
      clearIcimsJobDetailAutofill(storage),
        logContinuation("intent-expired");
      return
    }
    let currentUrl = new URL(currentHref),
      pathMatch = currentUrl.pathname.match(ICIMS_JOB_STEP_PATH_PATTERN);
    if (currentUrl.origin !== intent.origin || pathMatch?.[1] !== intent.jobId) {
      clearIcimsJobDetailAutofill(storage),
        logContinuation("unrelated-destination");
      return
    }
    if (/^(?:review|submit|complete|completed|confirmation|finish|success|thank-you)$/i.test(pathMatch[2])) {
      clearIcimsJobDetailAutofill(storage),
        logContinuation("final-destination");
      return
    }
    if ("job" === pathMatch[2].toLowerCase()
      && "apply" !== currentUrl.searchParams.get("mode")
      && "yes" !== currentUrl.searchParams.get("apply"))
      return;
    onWaitingForForm?.(), logContinuation("waiting-for-form");
    let isFormReady = await waitForForm();
    if (storage.getItem(PENDING_AUTOFILL_STORAGE_KEY) !== rawIntent) return;
    if (clearIcimsJobDetailAutofill(storage),
      storage.getItem(PENDING_AUTOFILL_STORAGE_KEY) === rawIntent) {
      logContinuation("intent-consume-failed");
      return
    }
    if (!isFormReady || Date.now() - intent.startedAt > PENDING_AUTOFILL_TTL_MS) {
      logContinuation("form-not-ready");
      return
    }
    let currentSignature = getStepSignature?.();
    if (null === currentSignature
      || undefined !== intent.sourceSignature
        && intent.sourcePath === currentUrl.pathname
        && isIcimsSameContinuationStep(intent.sourceSignature, currentSignature)) {
      null !== currentSignature && onUnchangedStep?.(intent),
        logContinuation("unchanged-or-final-page");
      return
    }
    logContinuation("resume-autofill"),
      await runAutofill(intent),
      logContinuation("autofill-finished")
  } catch {
    clearIcimsJobDetailAutofill(storage),
      logContinuation("resume-failed")
  }
}
