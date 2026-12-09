import { PENDING_AUTOFILL_STORAGE_KEY, PENDING_AUTOFILL_TTL_MS, ICIMS_JOB_STEP_PATH_PATTERN, KNOWN_FORM_IDS } from "../../constants/sites/icims";
function logContinuation(reason) {
  console.info(`[IcimsJobDetailContinuation] ${JSON.stringify({
    reason
  })}`);
}
export function isIcimsSameContinuationStep(previousSignature, currentSignature) {
  if (previousSignature === undefined || currentSignature == null) return false;
  if (previousSignature === currentSignature) return true;
  try {
    const previousParsed = JSON.parse(previousSignature);
    const currentParsed = JSON.parse(currentSignature);
    if (Array.isArray(previousParsed) && Array.isArray(currentParsed) && previousParsed[0] === "" && currentParsed[0] === "") {
      const getSingleFormId = parsedSignature => {
        const formEntries = parsedSignature[1];
        if (!Array.isArray(formEntries) || formEntries.length !== 1) return;
        const formEntry = formEntries[0];
        return Array.isArray(formEntry) && KNOWN_FORM_IDS.has(formEntry[0]) ? formEntry[0] : undefined;
      };
      const previousFormId = getSingleFormId(previousParsed);
      const currentFormId = getSingleFormId(currentParsed);
      if (previousFormId && currentFormId && previousFormId !== currentFormId) return false;
    }
    return Array.isArray(previousParsed) && Array.isArray(currentParsed) && typeof previousParsed[0] === "string" && previousParsed[0] === currentParsed[0];
  } catch {
    return false;
  }
}
export function clearIcimsJobDetailAutofill(storage) {
  try {
    storage.removeItem(PENDING_AUTOFILL_STORAGE_KEY);
  } catch {
    logContinuation("storage-clear-unavailable");
  }
}
export function saveIcimsJobDetailAutofill(storage, currentHref, intent, startedAt = Date.now(), sourceSignature?) {
  try {
    const currentUrl = new URL(currentHref);
    const jobId = currentUrl.pathname.match(ICIMS_JOB_STEP_PATH_PATTERN)?.[1];
    if (!currentUrl.hostname.endsWith(".icims.com") || !jobId) return false;
    storage.setItem(PENDING_AUTOFILL_STORAGE_KEY, JSON.stringify({
      ...intent,
      origin: currentUrl.origin,
      jobId,
      sourceSignature,
      sourcePath: currentUrl.pathname,
      startedAt
    }));
    logContinuation("intent-saved");
    return true;
  } catch {
    logContinuation("storage-save-unavailable");
    return false;
  }
}
export async function resumeIcimsJobDetailAutofill(storage, currentHref, waitForForm, runAutofill, getStepSignature, onUnchangedStep, onWaitingForForm) {
  try {
    const rawIntent = storage.getItem(PENDING_AUTOFILL_STORAGE_KEY);
    if (!rawIntent) return;
    const intent = JSON.parse(rawIntent);
    const elapsedMs = Date.now() - intent.startedAt;
    if (!Number.isFinite(intent.startedAt) || elapsedMs < 0 || elapsedMs > PENDING_AUTOFILL_TTL_MS) {
      clearIcimsJobDetailAutofill(storage);
      logContinuation("intent-expired");
      return;
    }
    const currentUrl = new URL(currentHref);
    const pathMatch = currentUrl.pathname.match(ICIMS_JOB_STEP_PATH_PATTERN);
    if (currentUrl.origin !== intent.origin || pathMatch?.[1] !== intent.jobId) {
      clearIcimsJobDetailAutofill(storage);
      logContinuation("unrelated-destination");
      return;
    }
    if (/^(?:review|submit|complete|completed|confirmation|finish|success|thank-you)$/i.test(pathMatch[2])) {
      clearIcimsJobDetailAutofill(storage);
      logContinuation("final-destination");
      return;
    }
    if (pathMatch[2].toLowerCase() === "job" && currentUrl.searchParams.get("mode") !== "apply" && currentUrl.searchParams.get("apply") !== "yes") return;
    onWaitingForForm?.();
    logContinuation("waiting-for-form");
    const isFormReady = await waitForForm();
    if (storage.getItem(PENDING_AUTOFILL_STORAGE_KEY) !== rawIntent) return;
    clearIcimsJobDetailAutofill(storage);
    if (storage.getItem(PENDING_AUTOFILL_STORAGE_KEY) === rawIntent) {
      logContinuation("intent-consume-failed");
      return;
    }
    if (!isFormReady || Date.now() - intent.startedAt > PENDING_AUTOFILL_TTL_MS) {
      logContinuation("form-not-ready");
      return;
    }
    const currentSignature = getStepSignature?.();
    if (currentSignature === null || intent.sourceSignature !== undefined && intent.sourcePath === currentUrl.pathname && isIcimsSameContinuationStep(intent.sourceSignature, currentSignature)) {
      if (currentSignature !== null) onUnchangedStep?.(intent);
      logContinuation("unchanged-or-final-page");
      return;
    }
    logContinuation("resume-autofill");
    await runAutofill(intent);
    logContinuation("autofill-finished");
  } catch {
    clearIcimsJobDetailAutofill(storage);
    logContinuation("resume-failed");
  }
}
