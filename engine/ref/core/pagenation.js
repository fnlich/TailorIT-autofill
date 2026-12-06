let hrmdirectObserverState;
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "PAGINATION_AUTOFILL_START_DELAY_MS",
    () => PAGINATION_AUTOFILL_START_DELAY_MS
  ),
  parcelHelpers.export(
    exports,
    "RIPPLEHIRE_ADVANCE_BUTTON_SELECTOR",
    () => RIPPLEHIRE_ADVANCE_BUTTON_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "TALEO_CWS_V2_NEXT_BUTTON_SELECTOR",
    () => TALEO_CWS_V2_NEXT_BUTTON_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "TALEO_CLASSIC_SAVE_AND_CONTINUE_SELECTOR",
    () => TALEO_CLASSIC_SAVE_AND_CONTINUE_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "resolvePaginationAutofillStartDelay",
    () => resolvePaginationAutofillStartDelay
  ),
  parcelHelpers.export(exports, "getHrmdirectStepState", () => getHrmdirectStepState),
  parcelHelpers.export(
    exports,
    "runHrmdirectPaginationCheck",
    () => runHrmdirectPaginationCheck
  ),
  parcelHelpers.export(exports, "getTaleoStepState", () => getTaleoStepState),
  parcelHelpers.export(exports, "runTaleoPaginationCheck", () => runTaleoPaginationCheck),
  parcelHelpers.export(exports, "getRipplehireStepState", () => getRipplehireStepState),
  parcelHelpers.export(
    exports,
    "runRipplehirePaginationCheck",
    () => runRipplehirePaginationCheck
  ),
  parcelHelpers.export(
    exports,
    "shouldRegisterPaginationObserver",
    () => shouldRegisterPaginationObserver
  ),
  parcelHelpers.export(
    exports,
    "SUCCESSFACTORS_PENDING_CONTINUE_AUTOFILL_KEY",
    () => SUCCESSFACTORS_PENDING_CONTINUE_AUTOFILL_KEY
  ),
  parcelHelpers.export(
    exports,
    "registerPaginationAdvanceCheck",
    () => registerPaginationAdvanceCheck
  ),
  parcelHelpers.export(exports, "getPaginationAdvanceCheck", () => getPaginationAdvanceCheck),
  parcelHelpers.export(
    exports,
    "markSuccessFactorsContinueAutofillPending",
    () => markSuccessFactorsContinueAutofillPending
  ),
  parcelHelpers.export(
    exports,
    "ADP_WORKFORCENOW_RECAPTCHA_CONTINUE_BUTTON_ID",
    () => ADP_WORKFORCENOW_RECAPTCHA_CONTINUE_BUTTON_ID
  ),
  parcelHelpers.export(
    exports,
    "ADP_WORKFORCENOW_RECAPTCHA_CONTINUE_BUTTON_SELECTOR",
    () => ADP_WORKFORCENOW_RECAPTCHA_CONTINUE_BUTTON_SELECTOR
  ),
  parcelHelpers.export(exports, "claimIcimsContinuationStep", () => claimIcimsContinuationStep),
  parcelHelpers.export(
    exports,
    "JACOBS_SAVE_BUTTON_SELECTOR",
    () => JACOBS_SAVE_BUTTON_SELECTOR
  ),
  parcelHelpers.export(exports, "JACOBS_NAV_BUTTON_SELECTOR", () => JACOBS_NAV_BUTTON_SELECTOR),
  parcelHelpers.export(
    exports,
    "JOBVITE_ADVANCE_BUTTON_SELECTOR",
    () => JOBVITE_ADVANCE_BUTTON_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "DAYFORCE_ADVANCE_BUTTON_SELECTOR",
    () => DAYFORCE_ADVANCE_BUTTON_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "DAYFORCE_SUBMIT_BUTTON_SELECTOR",
    () => DAYFORCE_SUBMIT_BUTTON_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "SMARTRECRUITERS_ADVANCE_BUTTON_SELECTOR",
    () => SMARTRECRUITERS_ADVANCE_BUTTON_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "SMARTRECRUITERS_PREPARE_ADVANCE_SOURCE",
    () => SMARTRECRUITERS_PREPARE_ADVANCE_SOURCE
  ),
  parcelHelpers.export(
    exports,
    "ADP_MYJOBS_ADVANCE_BUTTON_SELECTOR",
    () => ADP_MYJOBS_ADVANCE_BUTTON_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "PAYCOMONLINE_ADVANCE_BUTTON_SELECTOR",
    () => PAYCOMONLINE_ADVANCE_BUTTON_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "JOBDIVA_ADVANCE_BUTTON_SELECTOR",
    () => JOBDIVA_ADVANCE_BUTTON_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "isJobviteConsentAcceptButton",
    () => isJobviteConsentAcceptButton
  ),
  parcelHelpers.export(exports, "isDayforceContinueButton", () => isDayforceContinueButton),
  parcelHelpers.export(exports, "isAdpMyJobsAdvanceButton", () => isAdpMyJobsAdvanceButton),
  parcelHelpers.export(exports, "isAdpMyJobsContinueButton", () => isAdpMyJobsContinueButton),
  parcelHelpers.export(
    exports,
    "isPaycomOnlineAdvanceButton",
    () => isPaycomOnlineAdvanceButton
  ),
  parcelHelpers.export(
    exports,
    "isPaycomOnlineContinueButton",
    () => isPaycomOnlineContinueButton
  ),
  parcelHelpers.export(
    exports,
    "isSmartRecruitersAdvanceButton",
    () => isSmartRecruitersAdvanceButton
  ),
  parcelHelpers.export(exports, "isJobdivaAdvanceButton", () => isJobdivaAdvanceButton),
  parcelHelpers.export(
    exports,
    "isSmartRecruitersTerminalStep",
    () => isSmartRecruitersTerminalStep
  ),
  parcelHelpers.export(
    exports,
    "runSmartRecruitersPaginationCheck",
    () => runSmartRecruitersPaginationCheck
  ),
  parcelHelpers.export(exports, "getSuccessFactorsStepState", () => getSuccessFactorsStepState),
  parcelHelpers.export(
    exports,
    "runSuccessFactorsPaginationCheck",
    () => runSuccessFactorsPaginationCheck
  ),
  parcelHelpers.export(
    exports,
    "getAdpWorkforceNowStepIndex",
    () => getAdpWorkforceNowStepIndex
  ),
  parcelHelpers.export(
    exports,
    "isMyWorkdayAutofillPageReady",
    () => isMyWorkdayAutofillPageReady
  ),
  parcelHelpers.export(exports, "getMyWorkdayStepState", () => getMyWorkdayStepState),
  parcelHelpers.export(exports, "getMyWorkdayFillStepKey", () => getMyWorkdayFillStepKey),
  parcelHelpers.export(exports, "captureMyWorkdayFillStep", () => captureMyWorkdayFillStep),
  parcelHelpers.export(exports, "getJacobsStepState", () => getJacobsStepState),
  parcelHelpers.export(exports, "getDayforceUrlStepState", () => getDayforceUrlStepState),
  parcelHelpers.export(exports, "getDayforceStepState", () => getDayforceStepState),
  parcelHelpers.export(
    exports,
    "saveOracleCloudPendingAutofillForCurrentStep",
    () => saveOracleCloudPendingAutofillForCurrentStep
  ),
  parcelHelpers.export(
    exports,
    "runMyWorkdayPaginationCheck",
    () => runMyWorkdayPaginationCheck
  ),
  parcelHelpers.export(exports, "runIcimsPaginationCheck", () => runIcimsPaginationCheck),
  parcelHelpers.export(exports, "runJacobsPaginationCheck", () => runJacobsPaginationCheck),
  parcelHelpers.export(
    exports,
    "resolveWalmartAutofillScheduleKey",
    () => resolveWalmartAutofillScheduleKey
  ),
  parcelHelpers.export(exports, "getWalmartStepState", () => getWalmartStepState),
  parcelHelpers.export(exports, "runWalmartPaginationCheck", () => runWalmartPaginationCheck),
  parcelHelpers.export(exports, "runDayforcePaginationCheck", () => runDayforcePaginationCheck),
  parcelHelpers.export(exports, "isPhenomTerminalStep", () => isPhenomTerminalStep),
  parcelHelpers.export(exports, "runPhenomPaginationCheck", () => runPhenomPaginationCheck),
  parcelHelpers.export(exports, "getJobdivaStepState", () => getJobdivaStepState),
  parcelHelpers.export(
    exports,
    "getJobdivaModalStepSnapshot",
    () => getJobdivaModalStepSnapshot
  ),
  parcelHelpers.export(exports, "getOracleCloudStepState", () => getOracleCloudStepState),
  parcelHelpers.export(
    exports,
    "runOracleCloudPaginationCheck",
    () => runOracleCloudPaginationCheck
  ),
  parcelHelpers.export(exports, "isAdpMyJobsTerminalStep", () => isAdpMyJobsTerminalStep),
  parcelHelpers.export(
    exports,
    "isAdpMyJobsRestoredPendingAdvanceReady",
    () => isAdpMyJobsRestoredPendingAdvanceReady
  ),
  parcelHelpers.export(
    exports,
    "runAdpMyJobsPaginationCheck",
    () => runAdpMyJobsPaginationCheck
  ),
  parcelHelpers.export(exports, "isPaycomOnlineTerminalStep", () => isPaycomOnlineTerminalStep),
  parcelHelpers.export(
    exports,
    "runPaycomOnlinePaginationCheck",
    () => runPaycomOnlinePaginationCheck
  ),
  parcelHelpers.export(exports, "getAdpRecruitingStepKey", () => getAdpRecruitingStepKey),
  parcelHelpers.export(
    exports,
    "runAdpRecruitingPaginationCheck",
    () => runAdpRecruitingPaginationCheck
  ),
  parcelHelpers.export(exports, "GOOGLE_STEP_CHANGE_EVENT", () => GOOGLE_STEP_CHANGE_EVENT),
  parcelHelpers.export(exports, "CISCO_STEP_CHANGE_EVENT", () => CISCO_STEP_CHANGE_EVENT),
  parcelHelpers.export(
    exports,
    "MYWORKDAY_STEP_CHANGE_EVENT",
    () => MYWORKDAY_STEP_CHANGE_EVENT
  ),
  parcelHelpers.export(exports, "JACOBS_STEP_CHANGE_EVENT", () => JACOBS_STEP_CHANGE_EVENT),
  parcelHelpers.export(exports, "WALMART_STEP_CHANGE_EVENT", () => WALMART_STEP_CHANGE_EVENT),
  parcelHelpers.export(
    exports,
    "ORACLE_CLOUD_CONTINUE_EVENT",
    () => ORACLE_CLOUD_CONTINUE_EVENT
  ),
  parcelHelpers.export(exports, "OBSERVER_LIST", () => OBSERVER_LIST);
var _pagination = require("~contents/sites/zohorecruit/pagination"),
  _applicationState = require("~contents/sites/oraclecloud/application-state"),
  _pagination2 = require("~contents/sites/isolved/pagination"),
  _url = require("~contents/sites/oraclecloud/url"),
  _dom = require("./dom"),
  _observerScheduler = require("./observer-scheduler"),
  _xpath = require("./xpath"),
  _rulesContract = require("~contents/sites/myworkday/rules-contract");
let paginationAdvanceChecks = {},
  PAGINATION_AUTOFILL_START_DELAY_MS = 1e3,
  RIPPLEHIRE_ADVANCE_BUTTON_SELECTOR = '#btn-submit-app[type="submit"]',
  TALEO_CWS_V2_NEXT_BUTTON_SELECTOR = 'a.oracletaleocwsv2-arrow-nav-next[aria-label="next"]',
  TALEO_CLASSIC_SAVE_AND_CONTINUE_SELECTOR = 'input[value="Save and Continue"]';
function resolvePaginationAutofillStartDelay(extraDelayMs) {
  return PAGINATION_AUTOFILL_START_DELAY_MS + (extraDelayMs ?? 0)
}
function getHrmdirectStepState(root = document) {
  let progressHolder = root.querySelector(".form-progress-holder");
  if (progressHolder) {
    let stepItems = Array.from(progressHolder.querySelectorAll("li")),
      activeStep = stepItems.find(item => item.classList.contains("active"));
    if (!activeStep) return null;
    let pageClassName = (activeStep.getAttribute("class") || "").split(/\s+/).find(className => /^page-\d+$/.test(className)),
      stepIndex = pageClassName ? Number(pageClassName.slice(5)) + 1 : stepItems.indexOf(activeStep) + 1;
    return stepIndex > 0 && stepIndex <= stepItems.length
      ? {
        index: stepIndex,
        total: stepItems.length,
        ...activeStep.classList.contains("breadcrumbs-prescreen") ? { isPrescreen: true } : {}
      }
      : null
  }
  return root.querySelector("form#personal-info-form") ? { index: 0, total: 0 } : null
}
function runHrmdirectPaginationCheck({ cursor: cursor, state: state, handle: handle, hasClickedAutoFill: hasClickedAutoFill }) {
  if (!state) return cursor;
  let nextCursor = {
    didInitialSync: true,
    index: state.index,
    ...state.isPrescreen ? { isPrescreen: true } : {}
  };
  if (!cursor.didInitialSync) return nextCursor;
  let isLeavingPrescreen = true === cursor.isPrescreen && 0 === state.index && 0 === state.total;
  return (state.index > cursor.index && state.index <= state.total || isLeavingPrescreen)
    && hasClickedAutoFill
    && handle({ delay: 1e3, page_number: state.index }),
    nextCursor
}
function normalizeTaleoText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase()
}
function parseTaleoStepNumber(stepId) {
  let stepMatch = (stepId || "").match(/step-(\d+)/i),
    stepNumber = Number(stepMatch?.[1]);
  return Number.isInteger(stepNumber) && stepNumber > 0 ? stepNumber : null
}
function isTaleoTerminalStep({ index: index, total: total, title: title }) {
  return index >= total || /\b(review|submit|complete|confirmation|finish)\b/i.test(title)
}
function getTaleoStepState(root = document) {
  let activeStep = root.querySelector('.oracletaleocwsv2-step.oracletaleocwsv2-active[id^="step-"]'),
    stepId = activeStep?.getAttribute("id") || activeStep?.id || "",
    stepIndex = parseTaleoStepNumber(stepId),
    totalSteps = Number(root.querySelector(".oracletaleocwsv2-total-steps")?.textContent?.trim());
  if (!activeStep || null === stepIndex || !Number.isInteger(totalSteps) || totalSteps < 1) return null;
  let stepTitle = normalizeTaleoText(activeStep.querySelector(".oracletaleocwsv2-step-title .title")?.textContent
    || activeStep.querySelector('input[name="embeddedPageStepTitle"]')?.value
    || activeStep.textContent);
  return {
    id: stepId,
    index: stepIndex,
    total: totalSteps,
    title: stepTitle,
    isTerminal: isTaleoTerminalStep({ index: stepIndex, total: totalSteps, title: stepTitle })
  }
}
function runTaleoPaginationCheck({ cursor: cursor, state: state, handle: handle, hasClickedAutoFill: hasClickedAutoFill }) {
  if (!state) return cursor;
  let nextCursor = { id: state.id, index: state.index, didInitialSync: true };
  return cursor.didInitialSync
    && state.id !== cursor.id
    && !(state.index <= cursor.index)
    && hasClickedAutoFill
    && handle(state.isTerminal
      ? { clearOnly: true, page_number: state.index, page_title: state.title }
      : { page_number: state.index, page_title: state.title }),
    nextCursor
}
function getRipplehireStepState(root = document) {
  let advanceButton = root.querySelector(RIPPLEHIRE_ADVANCE_BUTTON_SELECTOR),
    buttonText = (advanceButton?.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
  return "continue" === buttonText ? "duplicate_check" : "submit application" === buttonText ? "application_form" : null
}
function runRipplehirePaginationCheck({
  hasSeenContinue: hasSeenContinue,
  hasPendingContinue: hasPendingContinue = false,
  state: state,
  handle: handle,
  hasClickedAutoFill: hasClickedAutoFill
}) {
  return "duplicate_check" === state
    || ("application_form" === state && (hasSeenContinue || hasPendingContinue)
      ? (hasClickedAutoFill && handle({ clearOnly: false, page_number: 2, page_title: "application_form" }),
        false)
      : hasSeenContinue)
}
function shouldRegisterPaginationObserver({ siteName: siteName, automaticallyTurnPage: automaticallyTurnPage, hasObserver: hasObserver }) {
  return hasObserver && ("Manually" !== automaticallyTurnPage || "ripplehire" === siteName)
}
let SUCCESSFACTORS_PENDING_CONTINUE_AUTOFILL_KEY = "successfactors_pending_continue_autofill",
  SUCCESSFACTORS_PENDING_CONTINUE_TTL_MS = 45e3,
  ADP_MYJOBS_PENDING_CONTINUE_KEY = "adp_myjobs_pending_continue",
  ADP_MYJOBS_PENDING_CONTINUE_TTL_MS = 1e4,
  RIPPLEHIRE_PENDING_CONTINUE_KEY = "ripplehire_pending_continue",
  RIPPLEHIRE_PENDING_CONTINUE_TTL_MS = 3e5;
function registerPaginationAdvanceCheck(siteName, advanceCheck) {
  paginationAdvanceChecks[siteName] = advanceCheck
}
function getPaginationAdvanceCheck(siteName) {
  return paginationAdvanceChecks[siteName]
}
function getSessionStorage() {
  try {
    if ("undefined" == typeof sessionStorage) return null;
    return sessionStorage
  } catch {
    return null
  }
}
function saveAdpMyJobsPendingContinue(stepState, startedAt = Date.now()) {
  if (!stepState.formFingerprint) return;
  let storage = getSessionStorage();
  if (storage)
    try {
      storage.setItem(
        ADP_MYJOBS_PENDING_CONTINUE_KEY,
        JSON.stringify({ formFingerprint: stepState.formFingerprint, startedAt: startedAt })
      )
    } catch {}
}
function readAdpMyJobsPendingContinue(now = Date.now()) {
  let storage = getSessionStorage();
  if (!storage) return null;
  try {
    let pendingContinue = JSON.parse(storage.getItem(ADP_MYJOBS_PENDING_CONTINUE_KEY) || "null");
    if (!pendingContinue?.formFingerprint
      || !Number.isFinite(pendingContinue.startedAt)
      || now - pendingContinue.startedAt > ADP_MYJOBS_PENDING_CONTINUE_TTL_MS)
      return storage.removeItem(ADP_MYJOBS_PENDING_CONTINUE_KEY), null;
    return pendingContinue
  } catch {
    return null
  }
}
function clearAdpMyJobsPendingContinue() {
  let storage = getSessionStorage();
  if (storage) try {
    storage.removeItem(ADP_MYJOBS_PENDING_CONTINUE_KEY)
  } catch {}
}
function getPendingContinueScope(siteName) {
  try {
    let currentUrl = new URL(window.location.href),
      jobId = "ripplehire" === siteName
        ? /^#(?:detail|apply)\/job\/(\d+)(?:[/?&]|$)/.exec(currentUrl.hash)?.[1]
          || currentUrl.searchParams.get("jobId")
          || currentUrl.searchParams.get("job_id")
        : currentUrl.searchParams.get("career_job_req_id")
          || document.querySelector('input[name="career_job_req_id"], input#career_job_req_id')?.value;
    return jobId
      ? `${siteName}|${currentUrl.origin}${currentUrl.pathname}|${currentUrl.searchParams.get("company") || ""}|${jobId}`
      : ""
  } catch {
    return ""
  }
}
function savePendingContinue(storageKey, siteName, startedAt, fromStepKey) {
  let storage = getSessionStorage(),
    scope = getPendingContinueScope(siteName);
  if (storage && scope)
    try {
      storage.setItem(
        storageKey,
        JSON.stringify({
          scope: scope,
          startedAt: startedAt,
          ...fromStepKey ? { fromStepKey: fromStepKey } : {}
        })
      )
    } catch {}
}
function hasPendingContinue(storageKey, siteName, ttlMs, now) {
  let storage = getSessionStorage();
  if (!storage) return false;
  try {
    let pendingContinue = JSON.parse(storage.getItem(storageKey) || "null"),
      currentScope = getPendingContinueScope(siteName);
    if (!currentScope
      || pendingContinue?.scope !== currentScope
      || !Number.isFinite(pendingContinue.startedAt)
      || now < pendingContinue.startedAt
      || now - pendingContinue.startedAt > ttlMs)
      return storage.removeItem(storageKey), false;
    return true
  } catch {
    try {
      storage.removeItem(storageKey)
    } catch {}
    return false
  }
}
function markRipplehireContinuePending(startedAt = Date.now()) {
  savePendingContinue(RIPPLEHIRE_PENDING_CONTINUE_KEY, "ripplehire", startedAt)
}
function hasRipplehirePendingContinue(now = Date.now()) {
  return hasPendingContinue(
    RIPPLEHIRE_PENDING_CONTINUE_KEY,
    "ripplehire",
    RIPPLEHIRE_PENDING_CONTINUE_TTL_MS,
    now
  )
}
function clearRipplehirePendingContinue() {
  let storage = getSessionStorage();
  if (storage) try {
    storage.removeItem(RIPPLEHIRE_PENDING_CONTINUE_KEY)
  } catch {}
}
function markSuccessFactorsContinueAutofillPending(startedAt = Date.now()) {
  let stepState = getSuccessFactorsStepState();
  stepState
    && savePendingContinue(
      SUCCESSFACTORS_PENDING_CONTINUE_AUTOFILL_KEY,
      "successfactors",
      startedAt,
      stepState.key
    )
}
function hasSuccessFactorsPendingContinueAutofill(currentStepKey, now = Date.now()) {
  if (!hasPendingContinue(
    SUCCESSFACTORS_PENDING_CONTINUE_AUTOFILL_KEY,
    "successfactors",
    SUCCESSFACTORS_PENDING_CONTINUE_TTL_MS,
    now
  )) return false;
  try {
    let pendingContinue = JSON.parse(getSessionStorage()?.getItem(SUCCESSFACTORS_PENDING_CONTINUE_AUTOFILL_KEY) || "null");
    if (currentStepKey && pendingContinue?.fromStepKey === currentStepKey) {
      let pageLoadedAt = globalThis.performance?.timeOrigin || 0;
      if (getSuccessFactorsStepState()?.key === currentStepKey && pendingContinue.startedAt < pageLoadedAt) return clearSuccessFactorsPendingContinueAutofill(), false;
      return true
    }
  } catch {}
  return clearSuccessFactorsPendingContinueAutofill(), false
}
function clearSuccessFactorsPendingContinueAutofill() {
  let storage = getSessionStorage();
  if (storage) try {
    storage.removeItem(SUCCESSFACTORS_PENDING_CONTINUE_AUTOFILL_KEY)
  } catch {}
}
let ADP_WORKFORCENOW_RECAPTCHA_CONTINUE_BUTTON_ID = "recruitment_login_recaptcha",
  ADP_WORKFORCENOW_RECAPTCHA_CONTINUE_BUTTON_SELECTOR = `#${ADP_WORKFORCENOW_RECAPTCHA_CONTINUE_BUTTON_ID}`;
function claimIcimsContinuationStep(stepElement, step) {
  let claimAttribute = "data-tailorit-icims-continuation-claimed",
    existingClaim = stepElement.getAttribute(claimAttribute),
    stepClaim = JSON.stringify([step.index, step.title]);
  return "pending" === existingClaim ? (stepElement.setAttribute(claimAttribute, stepClaim), true) : existingClaim === stepClaim
}
let JACOBS_SAVE_BUTTON_SELECTOR = 'form.tpt_wizard button[name="save"][type="submit"], form.tpt_wizard button.saveButton[type="submit"]',
  JACOBS_GOTO_BUTTON_SELECTOR = 'form.tpt_wizard button[name="goto"][type="submit"], form.tpt_wizard button.gotoButton[type="submit"]',
  JACOBS_NAV_BUTTON_SELECTOR = [JACOBS_SAVE_BUTTON_SELECTOR, JACOBS_GOTO_BUTTON_SELECTOR].join(", "),
  JOBVITE_ADVANCE_BUTTON_SELECTOR = '.jv-apply-form-actions button[ng-click*="nextStep"][type="button"]:not(.ng-hide), .jv-apply-form-actions button[type="submit"]:not(.ng-hide), div[ng-if="showAcceptReject"] button.jv-button-primary[type="submit"]:not(.ng-hide)',
  DAYFORCE_ADVANCE_BUTTON_SELECTOR = 'button[test-id="application-next-step"]',
  DAYFORCE_SUBMIT_BUTTON_SELECTOR = 'button[test-id="application-submit"]',
  SMARTRECRUITERS_ADVANCE_BUTTON_SELECTOR = 'spl-button[type="primary"], button[type="submit"]',
  SMARTRECRUITERS_PREPARE_ADVANCE_SOURCE = "next-button-before-click",
  ADP_MYJOBS_ADVANCE_BUTTON_SELECTOR = "sdf-button.wizard-next-step-btn, sdf-button.wizard-step-btn, .form-group.submit-button button.btn.btn-primary, button.btn.btn-primary[type='button'], button.btn.btn-primary[type='submit']",
  PAYCOMONLINE_ADVANCE_BUTTON_SELECTOR = "button:not([disabled]), input[type='button']:not([disabled]), input[type='submit']:not([disabled]), [role='button']:not([aria-disabled='true'])",
  JOBDIVA_ADVANCE_BUTTON_SELECTOR = ".modal.show .modal-content button, .modal.show .modal-content [role='button'], body:has(.modal-content .job-app-main) .modal-content button, body:has(.modal-content .job-app-main) .modal-content [role='button'], body:not(:has(.modal-content .job-app-main)) .justify-content-end button.jd-btn, body:not(:has(.modal-content .job-app-main)) .justify-content-end button.btn.jd-btn";
function isJobviteConsentAcceptButton(button) {
  if (!(button instanceof HTMLElement)) return false;
  let buttonText = (button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || "")
    .trim()
    .replace(
      /\s+/g,
      " "
    )
    .toLowerCase();
  if ("i accept" !== buttonText) return false;
  let consentContainer = button.closest('div[ng-if="showAcceptReject"]'),
    hasPolicyInput = !!consentContainer?.querySelector('input[name="policyIds"]');
  return !!consentContainer && hasPolicyInput
}
function isDayforceContinueButton(button) {
  if (!(button instanceof HTMLElement)) return false;
  let buttonText = (button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || "")
    .trim()
    .replace(
      /\s+/g,
      " "
    )
    .toLowerCase();
  return "next" === buttonText || buttonText.includes("continue")
}
function isAdpMyJobsAdvanceButton(button) {
  if (!(button instanceof HTMLElement)) return false;
  let buttonText = (button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || "")
    .trim()
    .replace(
      /\s+/g,
      " "
    )
    .toLowerCase();
  return "continue" === buttonText
    || "next" === buttonText
    || "submit" === buttonText
    || "apply" === buttonText
    || buttonText.includes("continue")
    || buttonText.includes("submit application")
}
function isAdpMyJobsContinueButton(button) {
  if (!isAdpMyJobsAdvanceButton(button)) return false;
  let buttonText = (button?.textContent || button?.getAttribute("value") || button?.getAttribute("aria-label") || "")
    .trim()
    .replace(
      /\s+/g,
      " "
    )
    .toLowerCase();
  return "continue" === buttonText || "next" === buttonText || buttonText.includes("continue")
}
function isPaycomOnlineAdvanceButton(button) {
  if (!(button instanceof HTMLElement)) return false;
  let buttonText = (button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || "")
    .trim()
    .replace(
      /\s+/g,
      " "
    )
    .toLowerCase();
  return !(!buttonText
      || "cancel" === buttonText
      || "back" === buttonText
      || "previous" === buttonText
      || buttonText.includes("save for later")
      || buttonText.includes("finish later"))
    && ("next" === buttonText
      || "continue" === buttonText
      || "submit" === buttonText
      || "apply" === buttonText
      || buttonText.includes("next")
      || buttonText.includes("continue")
      || buttonText.includes("submit application")
      || buttonText.includes("sign and submit"))
}
function isPaycomOnlineContinueButton(button) {
  if (!isPaycomOnlineAdvanceButton(button)) return false;
  let buttonText = (button?.textContent || button?.getAttribute("value") || button?.getAttribute("aria-label") || "")
    .trim()
    .replace(
      /\s+/g,
      " "
    )
    .toLowerCase();
  return "next" === buttonText || "continue" === buttonText || buttonText.includes("continue")
}
function isSmartRecruitersAdvanceButton(button) {
  if (!(button instanceof HTMLElement)) return false;
  let buttonText = (button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || "")
    .trim()
    .replace(
      /\s+/g,
      " "
    )
    .toLowerCase();
  return "next" === buttonText
    || "continue" === buttonText
    || "submit" === buttonText
    || "apply" === buttonText
    || buttonText.includes("continue")
    || buttonText.includes("submit")
}
function isJobdivaAdvanceButton(button) {
  if (!(button instanceof HTMLElement)) return false;
  let buttonText = (button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || "")
    .trim()
    .replace(
      /\s+/g,
      " "
    )
    .toLowerCase();
  return !!buttonText
    && "back" !== buttonText
    && "cancel" !== buttonText
    && ("next" === buttonText
      || "continue" === buttonText
      || "submit" === buttonText
      || "apply" === buttonText
      || "save" === buttonText
      || buttonText.includes("next")
      || buttonText.includes("continue")
      || buttonText.includes("submit"))
}
function isSmartRecruitersTerminalStep(stepState) {
  if (!stepState || stepState.isScreening) return false;
  let stepTitle = stepState.title.trim().toLowerCase();
  return stepState.isTerminal
    || stepTitle.includes("review")
    || stepTitle.includes("submit")
    || stepTitle.includes("confirmation")
    || stepTitle.includes("thank you")
}
function runSmartRecruitersPaginationCheck({
  currentIndex: currentIndex,
  getState: getState,
  handle: handle,
  hasClickedAutoFill: hasClickedAutoFill
}) {
  let stepState = getState();
  if (!stepState) return currentIndex;
  let nextIndex = currentIndex + 1;
  return hasClickedAutoFill
    && !isSmartRecruitersTerminalStep(stepState)
    && handle({
      delay: 1500,
      page_number: nextIndex,
      page_title: stepState.title || "smartrecruiters_next_page"
    }),
    nextIndex
}
function normalizeSuccessFactorsText(text) {
  return (text || "").trim().replace(/\s+/g, " ").toLowerCase()
}
function getSuccessFactorsElementText(element) {
  return normalizeSuccessFactorsText(element?.textContent)
}
function getSuccessFactorsInputValue(root, selector) {
  let input = root.querySelector(selector);
  return normalizeSuccessFactorsText(input?.value ?? input?.getAttribute("value"))
}
function getSuccessFactorsSectionSignature(root) {
  let seenTitles = new Set,
    sectionTitles = [],
    sectionTitleElements = Array.from(root.querySelectorAll(".templateSectionTitle"));
  for (let sectionTitleElement of sectionTitleElements) {
    let sectionTitle = getSuccessFactorsElementText(sectionTitleElement);
    if (!(!sectionTitle || seenTitles.has(sectionTitle))
      && (seenTitles.add(sectionTitle),
        sectionTitles.push(sectionTitle),
        sectionTitles.length >= 8)) break
  }
  return sectionTitles.join("|")
}
function getSuccessFactorsStepState({ document: sourceDocument, href: href = "undefined" == typeof window ? "" : window.location.href } = {}) {
  let root = sourceDocument ?? ("undefined" == typeof document ? null : document);
  if (!root) return null;
  if (root.querySelector(".profileUpperLayout")) return { key: "profile", title: "candidate_profile" };
  let pageTitle = getSuccessFactorsElementText(root.querySelector("#candidateProfileTitle") ?? root.querySelector("h1")),
    sectionSignature = getSuccessFactorsSectionSignature(root);
  if (root.querySelector("#questions"))
    return {
      key: ["questions", pageTitle || href, sectionSignature].filter(Boolean).join(":"),
      title: sectionSignature ? `questions ${sectionSignature}` : "questions_eeo"
    };
  let careerNamespace = getSuccessFactorsInputValue(root, 'input[name="career_ns"], input#career_ns'),
    jobReqId = getSuccessFactorsInputValue(
      root,
      'input[name="career_job_req_id"], input#career_job_req_id'
    ),
    careerForm = root.querySelector("form#careerform"),
    hasApplicationFormSection = sectionSignature.split("|").includes("application form");
  if (careerForm && ("job_application" === careerNamespace || hasApplicationFormSection)) {
    let applicationTitle = [pageTitle, "application form"].filter(Boolean).join(" ");
    return {
      key: ["job_application", jobReqId || "unknown", pageTitle || href, sectionSignature || "application form"].join(":"),
      title: applicationTitle || "application form"
    }
  }
  return null
}
function runSuccessFactorsPaginationCheck({
  cursor: cursor,
  getState: getState,
  handle: handle,
  hasPendingContinueAutofill: hasPendingContinueAutofill
}) {
  let stepState = getState();
  if (!stepState) return cursor;
  if (!cursor.didInitialSync || !cursor.key)
    return { key: stepState.key, pageNumber: cursor.pageNumber || 1, didInitialSync: true };
  if (stepState.key === cursor.key) return cursor;
  let nextPageNumber = cursor.pageNumber + 1;
  return hasPendingContinueAutofill
    && "profile" !== stepState.key
    && handle({
      delay: 2e3,
      page_number: nextPageNumber,
      page_title: stepState.title || "successfactors_next_page"
    }),
    { key: stepState.key, pageNumber: nextPageNumber, didInitialSync: true }
}
let ORACLE_CLOUD_APPLY_SECTION_INDEX_BASE = 100,
  isMyWorkdayExperienceStepTitle = title => (0, _rulesContract.paginationObserver).experienceStepTitleKeywords()
    .some(keyword => title.includes(keyword)),
  isMyWorkdayMyInformationStepTitle = title => (0, _rulesContract.paginationObserver).myInformationStepTitleKeywords()
    .some(keyword => title.includes(keyword)),
  JACOBS_STEP_LIST_SELECTOR = "ul.list--steps",
  JACOBS_STEP_ITEM_SELECTOR = "li.list__item",
  JACOBS_STEP_TITLE_SELECTOR = ".list__item__text__title",
  JACOBS_PENDING_AUTOFILL_KEY = "tailorit_jacobs_pending_autofill",
  JACOBS_PENDING_AUTOFILL_TTL_MS = 3e5,
  WALMART_FORM_CONTROL_SELECTOR = 'input:not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="reset"]), textarea, select, [role="combobox"], [aria-haspopup="listbox"], [aria-haspopup="menu"], button[aria-expanded][type="button"]',
  WALMART_STEP_CONTAINER_SELECTOR = 'form, main, [role="main"], [data-testid*="application" i], [data-testid*="apply" i], [data-testid*="step" i], [class*="application" i], [class*="apply" i], [class*="step" i], [id*="application" i], [id*="apply" i]',
  WALMART_TERMINAL_STEP_PATTERN = /\b(review|submit|submission|confirmation|confirm|complete|completed|success|thank you)\b/i,
  WALMART_KEY_SEPARATOR = "\x1e",
  WALMART_DIALOG_SELECTOR = 'dialog[aria-modal="true"], [role="dialog"][aria-modal="true"], [role="dialog"], [class*="mvk-popup-dialog" i], [class*="mvk-modal" i]',
  WALMART_ENTRY_EDITOR_DIALOG_PATTERN = /\b(add|edit)\s+(work experience|employment|education|languages?)\b|company name.*role title|school or university.*degree|reading proficiency.*speaking proficiency/i;
function collapseWhitespace(text) {
  return (text || "").replace(/\s+/g, " ").trim()
}
function normalizeLowerText(text) {
  return collapseWhitespace(text).toLowerCase()
}
function getAdpWorkforceNowStepIndex(root = document) {
  let headerItems = Array.from(root.querySelectorAll(".mdf-segmented-wizard-header-item")),
    currentItems = headerItems.filter(headerItem => "true" === headerItem.getAttribute("aria-current")
      || headerItem.classList.contains("mdf-segmented-wizard-header-current-item"));
  return 1 === currentItems.length ? headerItems.indexOf(currentItems[0]) : null
}
function isElementVisible(element) {
  if (!element) return false;
  let htmlElement = element;
  if (htmlElement.hidden || "true" === element.getAttribute("aria-hidden")) return false;
  if ("undefined" != typeof window && window.getComputedStyle) {
    let computedStyle = window.getComputedStyle(element);
    if ("none" === computedStyle.display || "hidden" === computedStyle.visibility) return false
  }
  if ("function" == typeof htmlElement.getBoundingClientRect) {
    let rect = htmlElement.getBoundingClientRect();
    if (0 === rect.width && 0 === rect.height) return false
  }
  return true
}
function isVisibleNonProgressControl(control) {
  return !(!isElementVisible(control) || control.closest((0, _rulesContract.paginationObserver).progressBarCss()))
}
function getRootBodyText(root) {
  return normalizeLowerText(root.body?.innerText || root.body?.textContent || root.innerText || root.textContent)
}
function matchesMyWorkdayStepBody(bodyText, step) {
  return !step
    || !bodyText
    || (isMyWorkdayExperienceStepTitle(step.title)
      ? (0, _rulesContract.paginationObserver).experienceStepBodyPattern().test(bodyText)
      : !isMyWorkdayMyInformationStepTitle(step.title)
        || (0, _rulesContract.paginationObserver).myInformationStepBodyPattern().test(bodyText))
}
function resolveMyWorkdayReadyRoot(root, step) {
  let readyRootAutomationIds = (0, _rulesContract.paginationObserver).applyFlowReadyRootAutomationIds(),
    candidateRoots = Array.from(root.querySelectorAll((0, _rulesContract.paginationObserver).applyFlowReadyRootCss()) || [])
      .filter(candidate => {
        let automationId = candidate.getAttribute?.("data-automation-id");
        return "function" == typeof candidate.querySelectorAll && readyRootAutomationIds.includes(automationId ?? "")
      });
  if (0 === candidateRoots.length) return root;
  let visibleRoots = candidateRoots.filter(isElementVisible),
    roots = visibleRoots.length > 0 ? visibleRoots : candidateRoots,
    stepTitle = normalizeLowerText(step?.title);
  if (stepTitle) {
    let matchingRoot = roots.find(candidateRoot => getRootBodyText(candidateRoot).includes(stepTitle));
    if (matchingRoot) return matchingRoot
  }
  return roots[roots.length - 1] || root
}
function logMyWorkdayAutofillDebug(label, details) {
  try {
    console.debug(`[MyWorkday][autofill-debug] ${label} ${JSON.stringify(details)}`)
  } catch {}
}
function isMyWorkdayAutofillPageReady(root = document, stepState) {
  let applyFlowRoot = resolveMyWorkdayReadyRoot(root, stepState),
    hasFillableControl = Array.from(applyFlowRoot.querySelectorAll((0, _rulesContract.paginationObserver).pageReadyFillableControlCss()))
      .some(isVisibleNonProgressControl),
    isExperienceStep = !!stepState && isMyWorkdayExperienceStepTitle(stepState.title),
    hasExperienceControl = isExperienceStep
      && Array.from(applyFlowRoot.querySelectorAll((0, _rulesContract.paginationObserver).pageReadyExperienceControlCss()))
        .some(isVisibleNonProgressControl);
  return (!!hasFillableControl || !!hasExperienceControl)
    && matchesMyWorkdayStepBody(getRootBodyText(applyFlowRoot), stepState)
}
function isEntryEditorDialog(dialog) {
  return !!(dialog && isElementVisible(dialog))
    && WALMART_ENTRY_EDITOR_DIALOG_PATTERN.test(collapseWhitespace(dialog.textContent))
}
function hasEntryEditorDialog(root) {
  return Array.from(root.querySelectorAll(WALMART_DIALOG_SELECTOR)).some(isEntryEditorDialog)
}
function isInsideEntryEditorDialog(element) {
  let dialog = element.closest?.(WALMART_DIALOG_SELECTOR);
  return isEntryEditorDialog(dialog)
}
function isSearchOrNavigationControl(control) {
  if (control.closest('[role="search"], [role="navigation"], header, footer, nav')) return true;
  let inputControl = control;
  return [
      inputControl.type,
      control.getAttribute("aria-label"),
      control.getAttribute("placeholder"),
      control.getAttribute("name"),
      control.id
    ].map(normalizeLowerText)
    .some(attributeText => attributeText.includes("search") || attributeText.includes("keyword") || attributeText.includes("team"))
}
function getExplicitLabelText(control, root) {
  if (!control.id) return "";
  let escapedId = "undefined" != typeof CSS && CSS.escape ? CSS.escape(control.id) : control.id.replace(/["\\]/g, "\\$&"),
    label = root.querySelector(`label[for="${escapedId}"]`);
  return collapseWhitespace(label?.textContent)
}
function getNearbyLabelText(control) {
  let wrappingLabel = control.closest("label");
  if (wrappingLabel?.textContent) return collapseWhitespace(wrappingLabel.textContent);
  let fieldContainer = control.closest('[data-testid*="field" i], [data-testid*="question" i], [class*="field" i], [class*="question" i], .form-group, fieldset, div'),
    containerLabel = fieldContainer?.querySelector("label, legend, [data-testid*='label' i], [class*='label' i]");
  return collapseWhitespace(containerLabel?.textContent)
}
function getControlLabel(control, root) {
  return getExplicitLabelText(control, root)
    || getNearbyLabelText(control)
    || collapseWhitespace(control.getAttribute("aria-label"))
    || collapseWhitespace(control.getAttribute("placeholder"))
    || collapseWhitespace(control.getAttribute("name"))
    || collapseWhitespace(control.id)
}
let DAYFORCE_APPLICATION_ROOT_SELECTOR = 'button[test-id="application-next-step"], [test-id="basic-layout"], [test-id*="application-step-questionnaire"], [test-id*="education-history"], [test-id*="work-history"], form[id*="personalInfo"]',
  DAYFORCE_STEPPER_SELECTOR = '[test-id*="application-stepper"], [test-id*="application-steps"], [test-id*="application-progress"], .ant-steps',
  DAYFORCE_STEP_ITEM_SELECTOR = '.ant-steps-item, [role="listitem"]',
  DAYFORCE_ACTIVE_STEP_SELECTOR = '.ant-steps-item-active, .ant-steps-item-process, [aria-current="step"], [data-status="process"]',
  DAYFORCE_STEP_TITLE_SELECTOR = '.ant-steps-item-title, [class*="step-title"], [title]',
  DAYFORCE_SECTION_STEPS = [
    {
      selector: 'form[id*="personalInfo"], [test-id*="personal-info"], [test-id*="personal-information"]',
      title: "personal information"
    },
    {
      selector: '[test-id*="application-step-questionnaire"]',
      title: "questionnaire"
    },
    {
      selector: '[test-id*="education-history"], form[id*="educationHistory"]',
      title: "education history"
    },
    {
      selector: '[test-id*="work-history"], form[id*="workHistory"]',
      title: "work history"
    },
    {
      selector: '[test-id*="application-review"], [test-id*="review"], [test-id*="submit"]',
      title: "review"
    }
  ],
  ORACLECLOUD_PENDING_AUTOFILL_KEY = "tailorit_oraclecloud_pending_autofill",
  ORACLECLOUD_PENDING_AUTOFILL_TTL_MS = 3e5,
  ORACLECLOUD_BUTTON_SELECTOR = "button, [role='button']";
function getMyWorkdayStepState(root = document) {
  let activeStep = root.querySelector((0, _rulesContract.paginationObserver).progressActiveStepCss());
  if (!activeStep) return null;
  let[stepIndex, stepCount] = (0, _dom.getElementIndex)(activeStep);
  if (stepIndex < 0 || stepCount <= 0) return null;
  let stepLabel = root.querySelector((0, _rulesContract.paginationObserver).progressActiveStepLabelCss())
      || activeStep.querySelector("label:last-of-type"),
    stepTitle = (stepLabel?.textContent || activeStep.textContent || "").trim().toLowerCase();
  return { index: stepIndex, total: stepCount, title: stepTitle }
}
function getMyWorkdayFillStepKey(root = "undefined" == typeof document ? undefined : document) {
  if (!root?.querySelector) return;
  let stepState = getMyWorkdayStepState(root);
  if (!stepState) return;
  let normalizedTitle = stepState.title.replace(/^current step\s+\d+\s+of\s+\d+\s*/i, "").replace(/\s+/g, " ").trim();
  return`${stepState.index}:${normalizedTitle}`
}
function captureMyWorkdayFillStep(root) {
  let stepKey = getMyWorkdayFillStepKey(root);
  if (!stepKey) return;
  let hasStepChanged = false;
  return {
    key: stepKey,
    isCurrent() {
      let currentStepKey = getMyWorkdayFillStepKey(root);
      return currentStepKey && currentStepKey !== stepKey && (hasStepChanged = true),
        !hasStepChanged
    }
  }
}
function getJacobsStepState(root = document) {
  let normalizeText = text => (text || "").replace(/\s+/g, " ").trim().toLowerCase(),
    stepList = root.querySelector(JACOBS_STEP_LIST_SELECTOR);
  if (!stepList) return null;
  let stepItems = Array.from(stepList.querySelectorAll(JACOBS_STEP_ITEM_SELECTOR));
  if (0 === stepItems.length) return null;
  let getStepTitle = stepItem => {
      let titleElement = stepItem.querySelector(JACOBS_STEP_TITLE_SELECTOR);
      return normalizeText(titleElement?.textContent || stepItem.textContent)
    },
    currentSteps = stepItems.filter(item => item.classList.contains("list__item--current") || !!item.querySelector('progress[aria-current="step"]')),
    activeStep = currentSteps.find(currentItem => getStepTitle(currentItem).includes("submit"))
      || currentSteps[currentSteps.length - 1];
  if (!activeStep) return null;
  let activeIndex = stepItems.indexOf(activeStep);
  return activeIndex < 0 ? null : {
    index: activeIndex,
    total: stepItems.length,
    title: getStepTitle(activeStep)
  }
}
function isSubmitStepTitle(stepTitle) {
  return stepTitle.trim().toLowerCase().includes("submit")
}
function normalizeStepText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase()
}
function parseStepParam(paramValue) {
  if (!paramValue) return null;
  let stepNumber = Number(paramValue);
  return !Number.isInteger(stepNumber) || stepNumber < 0 ? null : stepNumber
}
function getDayforceUrlStepState(href = "undefined" != typeof window ? window.location.href : undefined) {
  let url;
  if (!href) return null;
  try {
    url = new URL(href)
  } catch {
    return null
  }
  let pathname = url.pathname.toLowerCase();
  if ("jobs.dayforcehcm.com" !== url.hostname || !/^\/(?:[^/]+\/)+jobs\/[^/]+\/apply(?:\/|$)/.test(pathname))
    return null;
  let stepNumber = parseStepParam(url.searchParams.get("step")),
    questionNumber = parseStepParam(url.searchParams.get("q"));
  if (null === stepNumber) return { index: 0, total: Number.MAX_SAFE_INTEGER, title: "manual application" };
  let stepIndex = 100 * stepNumber + (questionNumber ?? 0),
    stepTitle = null === questionNumber ? `step ${stepNumber}` : `step ${stepNumber} question ${questionNumber}`;
  return { index: stepIndex, total: Number.MAX_SAFE_INTEGER, title: stepTitle }
}
function isRenderedVisible(element) {
  if (!(element instanceof HTMLElement)) return false;
  let currentNode = element;
  for (; currentNode;) {
    if (currentNode.hidden || "true" === currentNode.getAttribute("aria-hidden")) return false;
    let computedStyle = window.getComputedStyle?.(currentNode);
    if (computedStyle?.display === "none" || computedStyle?.visibility === "hidden") return false;
    if (currentNode === document.body) break;
    currentNode = currentNode.parentElement
  }
  return true
}
function getDayforceStepTitle(stepItem) {
  let titleElement = stepItem.querySelector(DAYFORCE_STEP_TITLE_SELECTOR) || stepItem;
  return normalizeStepText(titleElement.getAttribute("title") || titleElement.textContent)
}
function getDayforceStepperState(root) {
  let stepper = root.querySelector(DAYFORCE_STEPPER_SELECTOR);
  if (!stepper || !isRenderedVisible(stepper)) return null;
  let stepItems = Array.from(stepper.querySelectorAll(DAYFORCE_STEP_ITEM_SELECTOR)).filter(isRenderedVisible);
  if (0 === stepItems.length) return null;
  let activeStep = stepItems.find(item => item.matches(DAYFORCE_ACTIVE_STEP_SELECTOR))
    || stepItems.find(stepItem => !!stepItem.querySelector(DAYFORCE_ACTIVE_STEP_SELECTOR));
  if (!activeStep) return null;
  let activeIndex = stepItems.indexOf(activeStep);
  return activeIndex < 0 ? null : {
    index: activeIndex,
    total: stepItems.length,
    title: getDayforceStepTitle(activeStep)
  }
}
function getDayforceSectionStepState(root) {
  for (let[index, section]of DAYFORCE_SECTION_STEPS.entries()) {
    let sectionElement = root.querySelector(section.selector);
    if (isRenderedVisible(sectionElement)) return { index: index, total: DAYFORCE_SECTION_STEPS.length, title: section.title }
  }
  return null
}
function getDayforceSubmitStepState(root) {
  let submitButton = root.querySelector(DAYFORCE_SUBMIT_BUTTON_SELECTOR);
  return isRenderedVisible(submitButton)
    ? {
      index: Number.MAX_SAFE_INTEGER - 1,
      total: Number.MAX_SAFE_INTEGER,
      title: "submit"
    }
    : null
}
function getDayforceStepState(root = document) {
  let urlStepState = getDayforceUrlStepState(),
    submitStepState = getDayforceSubmitStepState(root);
  return submitStepState
    || urlStepState
    || (root.querySelector(DAYFORCE_APPLICATION_ROOT_SELECTOR)
      ? getDayforceStepperState(root) || getDayforceSectionStepState(root)
      : null)
}
function isDayforceTerminalStep(stepState) {
  let stepTitle = normalizeStepText(stepState.title);
  return stepTitle.includes("review")
    || stepTitle.includes("submit")
    || stepTitle.includes("apply")
    || stepState.index >= stepState.total - 1
}
function readJacobsPendingAutofill() {
  if ("undefined" == typeof sessionStorage) return null;
  try {
    return JSON.parse(sessionStorage.getItem(JACOBS_PENDING_AUTOFILL_KEY) || "null")
  } catch {
    return null
  }
}
function saveJacobsPendingAutofill(stepState) {
  if ("undefined" != typeof window && "undefined" != typeof sessionStorage)
    try {
      sessionStorage.setItem(
        JACOBS_PENDING_AUTOFILL_KEY,
        JSON.stringify({ href: window.location.href, index: stepState.index, startedAt: Date.now() })
      )
    } catch {}
}
function isSameOriginUrl(href) {
  if ("undefined" == typeof window) return false;
  try {
    return new URL(href).origin === window.location.origin
  } catch {
    return false
  }
}
function readOracleCloudPendingAutofill() {
  if ("undefined" == typeof sessionStorage) return null;
  try {
    return JSON.parse(sessionStorage.getItem(ORACLECLOUD_PENDING_AUTOFILL_KEY) || "null")
  } catch {
    return null
  }
}
function saveOracleCloudPendingAutofill(stepState) {
  if ("undefined" != typeof window
    && "undefined" != typeof sessionStorage
    && stepState.isApplySection
    && !stepState.isTerminal)
    try {
      sessionStorage.setItem(
        ORACLECLOUD_PENDING_AUTOFILL_KEY,
        JSON.stringify({ href: window.location.href, index: stepState.index, startedAt: Date.now() })
      )
    } catch {}
}
function saveOracleCloudPendingAutofillForCurrentStep() {
  let stepState = getOracleCloudStepState();
  return saveOracleCloudPendingAutofill(stepState), stepState
}
function clearOracleCloudPendingAutofill() {
  "undefined" != typeof sessionStorage && sessionStorage.removeItem(ORACLECLOUD_PENDING_AUTOFILL_KEY)
}
function isOracleCloudNavButton(button) {
  if (!(button instanceof HTMLElement) || button.closest("#tailorit-helper-id")) return false;
  let buttonText = (button.textContent?.trim()
        || button.getAttribute("value")?.trim()
        || button.getAttribute("aria-label")?.trim()
        || "").trim()
      .toLowerCase(),
    automationId = button.getAttribute("data-automation-id");
  return "next" === buttonText
    || "submit" === buttonText
    || "apply" === buttonText
    || buttonText.includes("next")
    || buttonText.includes("submit")
    || "pageFooterNextButton" === automationId
    || "bottom-navigation-next-button" === automationId
}
function isMyWorkdayNavButton(button) {
  if (!(button instanceof HTMLElement) || button.closest("#tailorit-helper-id, #tailorit-helper-plugin, plasmo-csui"))
    return false;
  let buttonText = normalizeLowerText(button.textContent || button.getAttribute("value") || button.getAttribute("aria-label")),
    automationId = button.getAttribute("data-automation-id");
  return (0, _rulesContract.paginationObserver).navButtonAutomationIds().includes(automationId ?? "")
    || (0, _rulesContract.paginationObserver).navButtonTexts().includes(buttonText)
    || (0, _rulesContract.paginationObserver).navButtonTextKeywords()
      .some(keyword => buttonText.includes(keyword))
}
function runMyWorkdayPaginationCheck({
  currentIndex: currentIndex,
  getState: getState = getMyWorkdayStepState,
  handle: handle,
  hasClickedAutoFill: hasClickedAutoFill,
  isPageReady: isPageReady = () => true,
  onStepChange: onStepChange
}) {
  let stepState = getState();
  if (!stepState) return currentIndex;
  let isForward = stepState.index > currentIndex,
    hasStepChanged = stepState.index !== currentIndex,
    isReviewStep = (0, _rulesContract.paginationObserver).reviewStepTitleKeywords()
      .some(keyword => stepState.title.includes(keyword)),
    isExperienceStep = 1 === stepState.index || isMyWorkdayExperienceStepTitle(stepState.title);
  if (hasStepChanged && onStepChange?.(stepState),
    !isForward
      && hasStepChanged
      && hasClickedAutoFill
      && handle({ clearOnly: true, page_number: stepState.index, page_title: stepState.title }),
    isForward
      && isReviewStep
      && hasClickedAutoFill
      && handle({ clearOnly: true, page_number: stepState.index, page_title: stepState.title }),
    isForward && stepState.index < stepState.total && hasClickedAutoFill && !isReviewStep) {
    if (!isPageReady(stepState))
      return logMyWorkdayAutofillDebug("pagination:page-not-ready", {
        currentIndex: currentIndex,
        nextIndex: stepState.index,
        title: stepState.title,
        total: stepState.total
      }),
        currentIndex;
    handle({
      delay: isExperienceStep
        ? (0, _rulesContract.paginationObserver).experienceAutofillDelayMs()
        : (0, _rulesContract.paginationObserver).defaultAutofillDelayMs(),
      page_number: stepState.index,
      page_title: stepState.title
    })
  }
  return stepState.index
}
function isIcimsTerminalStep(stepState) {
  let stepTitle = stepState.title.trim().toLowerCase();
  return stepTitle.includes("submit")
    || stepTitle.includes("review")
    || stepTitle.includes("complete")
    || stepTitle.includes("confirmation")
    || stepTitle.includes("finish")
}
function parseTitleProgress(title) {
  let progressMatch = title.match(/\((\d+)\s*\/\s*(\d+)\)/);
  if (!progressMatch) return null;
  let progressIndex = Number(progressMatch[1]),
    progressTotal = Number(progressMatch[2]);
  return !Number.isInteger(progressIndex)
    || !Number.isInteger(progressTotal)
    || progressIndex < 1
    || progressTotal < 1
    || progressIndex > progressTotal
    ? null
    : { index: progressIndex, total: progressTotal }
}
function hasIcimsStepAdvanced({ currentIndex: currentIndex, currentTitle: currentTitle, state: state }) {
  if (state.index > currentIndex) return true;
  if (state.index !== currentIndex || !currentTitle) return false;
  let currentProgress = parseTitleProgress(currentTitle),
    nextProgress = parseTitleProgress(state.title);
  return !!(currentProgress
    && nextProgress
    && currentProgress.total === nextProgress.total
    && nextProgress.index > currentProgress.index)
}
function runIcimsPaginationCheck({
  currentIndex: currentIndex,
  currentTitle: currentTitle,
  getState: getState,
  handle: handle,
  hasClickedAutoFill: hasClickedAutoFill
}) {
  let stepState = getState();
  if (!stepState) return currentIndex;
  let hasAdvanced = hasIcimsStepAdvanced({ currentIndex: currentIndex, currentTitle: currentTitle, state: stepState });
  return hasAdvanced
    && hasClickedAutoFill
    && (isIcimsTerminalStep(stepState)
      ? handle({ clearOnly: true, page_number: stepState.index, page_title: stepState.title })
      : stepState.continuationClaimed || handle({ delay: 1200, page_number: stepState.index, page_title: stepState.title })),
    stepState.index
}
function runJacobsPaginationCheck({
  currentIndex: currentIndex,
  getState: getState = getJacobsStepState,
  handle: handle,
  hasClickedAutoFill: hasClickedAutoFill,
  onStepChange: onStepChange
}) {
  let stepState = getState();
  if (!stepState) return currentIndex;
  let isForward = stepState.index > currentIndex,
    hasStepChanged = stepState.index !== currentIndex,
    isSubmitStep = isSubmitStepTitle(stepState.title);
  return hasStepChanged && onStepChange?.(stepState),
    isForward
      && hasClickedAutoFill
      && !isSubmitStep
      && handle({ delay: 200, page_number: stepState.index, page_title: stepState.title }),
    stepState.index
}
function collectVisibleTexts(root, selector) {
  return Array
    .from(root.querySelectorAll(selector))
    .filter(isElementVisible)
    .filter(candidate => !isInsideEntryEditorDialog(candidate))
    .map(visibleElement => collapseWhitespace(visibleElement.textContent))
    .filter(Boolean)
}
function getWalmartStepTitle(root) {
  let visibleContainers = Array.from(root.querySelectorAll(WALMART_STEP_CONTAINER_SELECTOR)).filter(isElementVisible),
    container = visibleContainers[0] ?? root;
  return (collectVisibleTexts(container, "h1, h2, h3")[0] || collectVisibleTexts(root, "h1, h2, h3")[0] || "").toLowerCase()
}
function getWalmartProgressSignature(root) {
  return collectVisibleTexts(
      root,
      '[role="progressbar"], [aria-current="step"], [class*="progress" i], [data-testid*="progress" i], [class*="stepper" i], [data-testid*="stepper" i]'
    )
    .map(progressText => progressText.toLowerCase())
    .filter((progressLabel, index, progressLabels) => progressLabels.indexOf(progressLabel) === index)
    .slice(
      0,
      3
    )
    .join("|")
}
function getWalmartControlsSignature(root) {
  return Array
    .from(root.querySelectorAll(WALMART_FORM_CONTROL_SELECTOR))
    .filter(control => {
      let isDisabled = control instanceof HTMLInputElement
        || control instanceof HTMLTextAreaElement
        || control instanceof HTMLSelectElement
        || control instanceof HTMLButtonElement
        ? control.disabled
        : "true" === control.getAttribute("aria-disabled");
      return isElementVisible(control)
        && !isDisabled
        && !isInsideEntryEditorDialog(control)
        && !isSearchOrNavigationControl(control)
    })
    .map(field => {
      let inputField = field,
        controlType = field instanceof HTMLInputElement
          ? inputField.type || "text"
          : field.getAttribute("role") || field.getAttribute("aria-haspopup") || field.tagName.toLowerCase(),
        controlLabel = getControlLabel(field, root).toLowerCase();
      return`${controlType}:${controlLabel}`
    })
    .filter(signaturePart => !!signaturePart.split(":")[1])
    .filter((part, index, parts) => parts.indexOf(part) === index)
    .join("|")
}
function buildWalmartNavigationKey({
  controlsSignature: controlsSignature,
  locationKey: locationKey,
  progressSignature: progressSignature,
  title: title
}) {
  return title || progressSignature
    ? [locationKey, title, progressSignature].join(WALMART_KEY_SEPARATOR)
    : [locationKey, controlsSignature].join(WALMART_KEY_SEPARATOR)
}
function getWalmartNavigationKey(state) {
  if (state.navigationKey) return state.navigationKey;
  let[locationKey, title, progressSignature, controlsSignature] = state.key.split(WALMART_KEY_SEPARATOR);
  return "string" == typeof controlsSignature
    ? buildWalmartNavigationKey({
      controlsSignature: controlsSignature,
      locationKey: locationKey,
      progressSignature: progressSignature,
      title: title
    })
    : state.key
}
function resolveWalmartAutofillScheduleKey(lastScheduledKey, state) {
  if (!state || state.isTransient) return null;
  let navigationKey = getWalmartNavigationKey(state);
  return navigationKey && navigationKey !== lastScheduledKey ? navigationKey : null
}
function getWalmartStepState(root = document) {
  let title = getWalmartStepTitle(root),
    progressSignature = getWalmartProgressSignature(root),
    isTransient = hasEntryEditorDialog(root),
    controlsSignature = title || progressSignature ? "" : getWalmartControlsSignature(root);
  if (!title && !progressSignature && !controlsSignature) return null;
  let locationKey = "undefined" != typeof window ? `${window.location.pathname}${window.location.search}${window.location.hash}` : "",
    terminalText = `${title} ${progressSignature}`,
    navigationKey = buildWalmartNavigationKey({
      controlsSignature: controlsSignature,
      locationKey: locationKey,
      progressSignature: progressSignature,
      title: title
    });
  return {
    key: [locationKey, title, progressSignature, controlsSignature].join(WALMART_KEY_SEPARATOR),
    navigationKey: navigationKey,
    title: title || progressSignature || "walmart_application_step",
    isTerminal: WALMART_TERMINAL_STEP_PATTERN.test(terminalText),
    isTransient: isTransient
  }
}
function runWalmartPaginationCheck({
  cursor: cursor,
  getState: getState = getWalmartStepState,
  handle: handle,
  hasClickedAutoFill: hasClickedAutoFill,
  onStepChange: onStepChange,
  now: now = Date.now(),
  cooldownMs: cooldownMs = 2500
}) {
  let stepState = getState();
  if (!stepState) return cursor;
  if (!cursor.didInitialSync || "" === cursor.key) {
    let initialNavigationKey = getWalmartNavigationKey(stepState);
    return {
      key: stepState.key,
      navigationKey: initialNavigationKey,
      pageNumber: Math.max(cursor.pageNumber, 1),
      didInitialSync: true
    }
  }
  if (stepState.isTransient || stepState.key === cursor.key) return cursor;
  let navigationKey = getWalmartNavigationKey(stepState),
    previousNavigationKey = cursor.navigationKey ?? getWalmartNavigationKey({ ...stepState, key: cursor.key });
  if (navigationKey === previousNavigationKey) return { ...cursor, key: stepState.key, navigationKey: navigationKey };
  onStepChange?.(stepState);
  let nextCursor = {
    key: stepState.key,
    navigationKey: navigationKey,
    pageNumber: cursor.pageNumber + 1,
    didInitialSync: true,
    lastHandledAt: cursor.lastHandledAt
  };
  if (hasClickedAutoFill) {
    if (cursor.lastHandledAt && now - cursor.lastHandledAt < cooldownMs) return nextCursor;
    handle(stepState.isTerminal
      ? {
        clearOnly: true,
        page_number: nextCursor.pageNumber,
        page_title: stepState.title
      }
      : {
        delay: 1500,
        page_number: nextCursor.pageNumber,
        page_title: stepState.title
      }),
      nextCursor.lastHandledAt = now
  }
  return nextCursor
}
function runDayforcePaginationCheck({
  currentIndex: currentIndex,
  getState: getState = getDayforceStepState,
  handle: handle,
  hasClickedAutoFill: hasClickedAutoFill
}) {
  let stepState = getState();
  if (!stepState) return currentIndex;
  let isForward = stepState.index > currentIndex;
  return isForward
    && hasClickedAutoFill
    && !isDayforceTerminalStep(stepState)
    && handle({ delay: 800, page_number: stepState.index, page_title: stepState.title }),
    stepState.index
}
function isPhenomTerminalStep(stepName) {
  let normalizedName = (stepName || "").toLowerCase();
  return normalizedName.includes("review") || normalizedName.includes("submit") || normalizedName.includes("summary")
}
let phenomStepCache = new WeakMap;
function runPhenomPaginationCheck({
  currentIndex: currentIndex,
  state: state,
  handle: handle,
  hasClickedAutoFill: hasClickedAutoFill
}) {
  if (!state || state.step <= 0) return currentIndex;
  if (state.step < currentIndex) return state.step;
  let isForward = state.step > currentIndex,
    isTerminal = isPhenomTerminalStep(state.stepName);
  return isTerminal
    ? isForward
      ? (handle({
        clearOnly: true,
        page_number: state.step,
        page_title: state.stepName || `step_${state.step}`
      }),
        state.step)
      : currentIndex
    : isForward
      ? (hasClickedAutoFill
        && handle({
          delay: 1500,
          page_number: state.step,
          page_title: state.stepName || `step_${state.step}`
        }),
        state.step)
      : currentIndex
}
function getJobdivaStepState(root = document) {
  let titleElement = root.querySelector(".jd-reg-title");
  if (!titleElement) return null;
  let titleText = (titleElement.textContent || "").replace(/\s+/g, " ").trim(),
    stepMatch = titleText.match(/Step\s+(\d+)\s+of\s+(\d+)/i);
  if (!stepMatch) return null;
  let stepIndex = Number(stepMatch[1]),
    stepTotal = Number(stepMatch[2]);
  if (!Number.isFinite(stepIndex) || !Number.isFinite(stepTotal) || stepTotal <= 0) return null;
  let stepTitle = titleText.replace(/Step\s+\d+\s+of\s+\d+/i, "").replace(/\s+/g, " ").trim().toLowerCase();
  return { index: stepIndex, total: stepTotal, title: stepTitle }
}
function isJobdivaElementVisible(element) {
  let supportsCheckVisibility = "function" == typeof element.checkVisibility;
  if (supportsCheckVisibility) return element.checkVisibility() ?? false;
  let computedStyle = window.getComputedStyle(element);
  return "none" !== computedStyle.display && "hidden" !== computedStyle.visibility && element.getClientRects().length > 0
}
function getJobdivaActiveModal(root) {
  let openModals = Array.from(root.querySelectorAll(".modal.show .modal-content")).filter(isJobdivaElementVisible);
  if (openModals.length > 0) return openModals[openModals.length - 1];
  let applicationModals = Array
    .from(root.querySelectorAll(".modal-content .job-app-main"))
    .map(applicationMain => applicationMain.closest(".modal-content") || applicationMain)
    .filter(isJobdivaElementVisible);
  return applicationModals[applicationModals.length - 1] || null
}
function hasJobdivaFillableFields(modal) {
  let fillableSelector = ".jd-form-layout, label.jd-checkbox, .radio-buttons-div input[type='radio'], input:not([type='hidden']):not([type='button']):not([type='submit']):not([type='reset']), textarea, select";
  return Array.from(modal.querySelectorAll(fillableSelector)).some(isJobdivaElementVisible)
}
function getJobdivaModalStepSnapshot(root = document) {
  let modal = getJobdivaActiveModal(root);
  if (!modal) return null;
  let modalText = (modal.textContent || "").replace(/\s+/g, " ").trim();
  if (!modalText) return null;
  let modalTitle = (modal.querySelector(".modal-title, h1, h2, h3, strong")?.textContent || modalText.slice(0, 80))
        .replace(
          /\s+/g,
          " "
        )
        .trim()
        .toLowerCase()
      || "jobdiva_modal_step",
    fieldSignature = Array
      .from(modal.querySelectorAll("input:not([type='hidden']), textarea, select"))
      .filter(element => element instanceof HTMLInputElement
        || element instanceof HTMLTextAreaElement
        || element instanceof HTMLSelectElement)
      .filter(isJobdivaElementVisible)
      .map(field => field.name || field.id || field.getAttribute("type") || field.getAttribute("aria-label") || field.tagName)
      .filter(Boolean)
      .join("|");
  return {
    key: `modal:${modalTitle}:${fieldSignature}`,
    title: modalTitle,
    hasFillableFields: hasJobdivaFillableFields(modal)
  }
}
function getOracleCloudSectionTitle(root = document) {
  let currentStepLink = Array.from(root.querySelectorAll('a[aria-current="step"], a[aria-current="page"], [aria-current="step"], [aria-current="page"], .oj-selected'))
      .find(candidate => {
        let text = candidate.textContent?.trim(),
          ariaLabel = candidate.getAttribute("aria-label")?.trim();
        return !!(text || ariaLabel)
      }),
    stepLabel = currentStepLink?.getAttribute("aria-label") || currentStepLink?.textContent || "",
    stepTitle = stepLabel.replace(/^\s*\d+\s*/, "").replace(/\s+/g, " ").trim().toLowerCase();
  if (stepTitle) return stepTitle;
  let documentTitle = "undefined" != typeof document ? document.title : "",
    pageTitle = root.querySelector("title")?.textContent || documentTitle,
    titlePrefix = pageTitle.split(" - ")[0]?.trim().toLowerCase();
  return titlePrefix || ""
}
function getOracleCloudStepState(options = {}) {
  let root = options.root ?? document,
    fallbackHref = "undefined" != typeof window ? window.location.href : "https://example.com/",
    href = options.href ?? fallbackHref,
    url = new URL(href, fallbackHref),
    pathname = url.pathname;
  if ((0, _applicationState.isOracleAlreadyAppliedPage)(root, href)) {
    let appliedSectionNumber = Number(pathname.match(/\/section\/(\d+)/)?.[1]) || 0;
    return {
      index: ORACLE_CLOUD_APPLY_SECTION_INDEX_BASE + appliedSectionNumber,
      title: "oraclecloud-already-applied",
      isApplySection: false,
      isTerminal: true
    }
  }
  let confirmIdentityHeading = Array.from(root.querySelectorAll("h1, h2, h3"))
      .find(heading => heading.textContent?.trim().toLowerCase() === "confirm your identity"),
    verifyButton = Array.from(root.querySelectorAll("button"))
      .find(button => button.textContent?.trim().toLowerCase() === "verify"),
    sendNewCodeLink = Array.from(root.querySelectorAll("a, button, div, span"))
      .find(element => element.textContent?.trim().toLowerCase() === "send new code"),
    codeInputs = Array.from(root.querySelectorAll("input"))
      .filter(input => {
        let inputElement = input,
          maxLength = Number(inputElement.maxLength || 0);
        return "text" === inputElement.type && 1 === maxLength && !inputElement.disabled
      });
  if ((0, _url.isOracleJobDetailPath)(pathname))
    return {
      index: 0,
      title: "oraclecloud-job-detail",
      isApplySection: false,
      isTerminal: false
    };
  if (/(?:^|\/)(?:job\/[^/]+|jobs\/preview\/[^/]+)\/easy-apply\/?$/.test(pathname)
    && root.querySelector("quick-profile-import"))
    return {
      index: 0,
      title: "oraclecloud-resume-import",
      isApplySection: false,
      isTerminal: false
    };
  if ((0, _url.isOracleEmailGatePath)(pathname))
    return {
      index: 1,
      title: "oraclecloud-email",
      isApplySection: false,
      isTerminal: false
    };
  if (confirmIdentityHeading && verifyButton && sendNewCodeLink && codeInputs.length >= 4)
    return {
      index: 2,
      title: "oraclecloud-verification",
      isApplySection: false,
      isTerminal: false
    };
  let sectionMatch = pathname.match(/\/(?:job\/[^/]+|jobs\/preview\/[^/]+)\/(?:apply|easy-apply)\/section\/(\d+)(?:\/|$)/);
  if (sectionMatch) {
    let sectionNumber = Number(sectionMatch[1]),
      blockMatch = pathname.includes("/easy-apply/") ? pathname.match(/\/block\/(\d+)(?:\/|$)/) : null,
      blockNumber = blockMatch ? Number(blockMatch[1]) : null,
      visibleBlock = null === blockNumber
        ? null
        : Array.from(root.querySelectorAll("quick-apply-flow-block"))
          .find(flowBlock => {
            let blockElement = flowBlock.querySelector(".apply-flow-block[data-block-number]") || flowBlock;
            return "function" == typeof blockElement.checkVisibility
              && blockElement.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
          }),
      blockTitle = visibleBlock?.querySelector("h2.apply-flow-block__title")?.textContent?.trim().toLowerCase(),
      stepTitle = blockTitle || getOracleCloudSectionTitle(root) || `oraclecloud-section-${sectionNumber}`;
    return {
      index: null === blockNumber ? ORACLE_CLOUD_APPLY_SECTION_INDEX_BASE + sectionNumber : 1e3 + 1e5 * sectionNumber + blockNumber,
      pageNumber: sectionNumber,
      title: stepTitle,
      isApplySection: true,
      isTerminal: null === blockNumber && (stepTitle.includes("review") || stepTitle.includes("submit"))
    }
  }
  if ((0, _url.isOracleApplyPath)(pathname)
    && (root.querySelector("apply-flow-block")
      || root.querySelector("quick-apply-flow-block, .quick-apply-flow__content"))) {
    let formTitle = getOracleCloudSectionTitle(root) || "oraclecloud-apply-form";
    return {
      index: ORACLE_CLOUD_APPLY_SECTION_INDEX_BASE,
      pageNumber: 1,
      title: formTitle,
      isApplySection: true,
      isTerminal: formTitle.includes("review") || formTitle.includes("submit")
    }
  }
  return {
    index: pageIndexBySite.oraclecloud || 0,
    title: "oraclecloud-unknown",
    isApplySection: false,
    isTerminal: false
  }
}
function runOracleCloudPaginationCheck({
  currentIndex: currentIndex,
  getState: getState = getOracleCloudStepState,
  handle: handle,
  hasClickedAutoFill: hasClickedAutoFill,
  pendingIndex: pendingIndex
}) {
  let stepState = getState(),
    isForward = stepState.index > currentIndex,
    isPastPending = "number" == typeof pendingIndex && stepState.index > pendingIndex;
  return stepState.index < currentIndex && !stepState.isApplySection
    || 0 === currentIndex && stepState.isApplySection && !isPastPending
    ? stepState.index
    : ((isForward || isPastPending)
      && stepState.isApplySection
      && hasClickedAutoFill
      && !stepState.isTerminal
      && handle({ delay: 1200, page_number: stepState.pageNumber, page_title: stepState.title }),
      isForward || stepState.index < currentIndex ? stepState.index : currentIndex)
}
function isAdpMyJobsTerminalStep(stepState) {
  if (!stepState) return false;
  let stepTitle = stepState.title.trim().toLowerCase();
  return stepState.isTerminal
    || stepTitle.includes("review")
    || stepTitle.includes("submit")
    || stepTitle.includes("confirmation")
    || stepTitle.includes("thank you")
}
function isAdpMyJobsRestoredPendingAdvanceReady({
  previousFormFingerprint: previousFormFingerprint,
  currentFormFingerprint: currentFormFingerprint,
  currentFormFieldCount: currentFormFieldCount
}) {
  return currentFormFieldCount > 0 && !!currentFormFingerprint && currentFormFingerprint !== previousFormFingerprint
}
function runAdpMyJobsPaginationCheck({
  currentIndex: currentIndex,
  getState: getState,
  handle: handle,
  hasClickedAutoFill: hasClickedAutoFill,
  previousFormKey: previousFormKey,
  previousKey: previousKey
}) {
  let stepState = getState();
  if (!stepState
    || previousKey && stepState.key === previousKey
    || previousFormKey && !stepState.formKey
    || previousFormKey && stepState.formKey && stepState.formKey === previousFormKey) return currentIndex;
  let nextIndex = currentIndex + 1;
  return hasClickedAutoFill
    && !isAdpMyJobsTerminalStep(stepState)
    && handle({
      delay: 1500,
      page_number: nextIndex,
      page_title: stepState.title || "adp_myjobs_next_page"
    }),
    nextIndex
}
function isPaycomOnlineTerminalStep(stepState) {
  if (!stepState) return false;
  let stepTitle = stepState.title.trim().toLowerCase();
  return stepState.isTerminal
    || stepTitle.includes("review")
    || stepTitle.includes("submit")
    || stepTitle.includes("confirmation")
    || stepTitle.includes("thank you")
}
function runPaycomOnlinePaginationCheck({
  currentIndex: currentIndex,
  getState: getState,
  handle: handle,
  hasClickedAutoFill: hasClickedAutoFill,
  previousFormKey: previousFormKey,
  previousKey: previousKey
}) {
  let stepState = getState();
  if (!stepState
    || previousKey && stepState.key === previousKey
    || previousFormKey && !stepState.formKey
    || previousFormKey && stepState.formKey && stepState.formKey === previousFormKey) return currentIndex;
  let nextIndex = currentIndex + 1;
  return hasClickedAutoFill
    && !isPaycomOnlineTerminalStep(stepState)
    && handle({
      delay: 1500,
      page_number: nextIndex,
      page_title: stepState.title || "paycomonline_next_page"
    }),
    nextIndex
}
function getAdpRecruitingStepKey(root = document) {
  let getText = selector => root.querySelector(selector)?.textContent?.replace(/\s+/g, " ").trim() ?? "",
    keyParts = [
      getText(".srccarSteps .step.active"),
      getText(".breadcrumbs .active, .bread-crumbs .active, .wizard .active, .dijitTabChecked"),
      getText(".appPanel .header"),
      getText("h1")
    ];
  return keyParts.some(Boolean) ? keyParts.join("\x1e") : ""
}
function runAdpRecruitingPaginationCheck({
  cursor: cursor,
  key: key,
  location: locationKey = "",
  handle: handle,
  hasClickedAutoFill: hasClickedAutoFill,
  pageNumber: pageNumber
}) {
  if (!key) return { cursor: cursor, fired: false };
  let combinedKey = `${locationKey}\x1e${key}`;
  if (!cursor.didInitialSync) return { cursor: { didInitialSync: true, key: combinedKey }, fired: false };
  if (combinedKey === cursor.key) return { cursor: cursor, fired: false };
  let nextCursor = { didInitialSync: true, key: combinedKey };
  return !hasClickedAutoFill || cursor.skipNextChange
    ? { cursor: nextCursor, fired: false }
    : (handle({ delay: 1500, page_number: pageNumber, page_title: "adp_recruiting_step_key" }),
      { cursor: nextCursor, fired: true })
}
let pageIndexBySite = {
    hrmdirect: 0,
    tesla: 0,
    jobdiva: 0,
    myworkday: 0,
    phenom: 0,
    adobe: 0,
    amazon: 0,
    apple: 0,
    adpRecruiting: 0,
    oraclecloud: 0,
    successfactors: 0,
    google: 0,
    jacobs: 0,
    icims: 0,
    cisco: 0,
    isolved: 0,
    adpWorkforceNow: 0,
    adpMyJobs: 0,
    brassring: 0,
    walmart: 0,
    jobvite: 0,
    dayforce: 0,
    paylocity: 0,
    smartrecruiters: 0,
    paycomonline: 0
  },
  GOOGLE_STEP_CHANGE_EVENT = "tailorit-google-step-changed",
  CISCO_STEP_CHANGE_EVENT = "tailorit-cisco-step-changed",
  MYWORKDAY_STEP_CHANGE_EVENT = "tailorit-myworkday-step-changed",
  JACOBS_STEP_CHANGE_EVENT = "tailorit-jacobs-step-changed",
  WALMART_STEP_CHANGE_EVENT = "tailorit-walmart-step-changed",
  ORACLE_CLOUD_CONTINUE_EVENT = "tailorit-oraclecloud-continue",
  OBSERVER_LIST = {
    zohorecruit: _pagination.observeZohoPagination,
    taleo: function (handle, hasClickedAutoFill) {
      let mutationObserver,
        waitTimeout,
        pollInterval,
        handleNextClick;
      let cursor = { id: "", index: 0, didInitialSync: false },
        siteName = "taleo",
        logPagination = (reason, state) => {
          console.debug(`[Taleo][pagination] ${reason}`, {
            id: state?.id ?? "",
            index: state?.index ?? 0,
            total: state?.total ?? 0,
            title: state?.title ?? ""
          })
        },
        checkPagination = (source = "mutation") => {
          let currentState = getTaleoStepState(), previousCursor = cursor;
          if (cursor = runTaleoPaginationCheck({
            cursor: cursor,
            state: currentState,
            handle: handle,
            hasClickedAutoFill: hasClickedAutoFill
          }),
            !currentState) {
            "mutation" !== source && "poll" !== source && logPagination("step-unreadable");
            return
          }
          if (!previousCursor.didInitialSync) {
            logPagination("initial-sync", currentState);
            return
          }
          if (currentState.id === previousCursor.id) {
            source.startsWith("next-button") && logPagination("step-unchanged", currentState);
            return
          }
          if (currentState.index <= previousCursor.index) {
            logPagination("non-forward-step", currentState);
            return
          }
          logPagination(currentState.isTerminal ? "terminal-step" : "forward-step", currentState)
        };
      function start() {
        let taleoForm = document.querySelector("form#TBE_theForm");
        if (!taleoForm) {
          waitTimeout = setTimeout(start, 100);
          return
        }
        registerPaginationAdvanceCheck(siteName, checkPagination),
          (mutationObserver = new MutationObserver(() => checkPagination())).observe(taleoForm, {
            attributes: true,
            attributeFilter: ["aria-hidden", "class", "hidden", "style"],
            childList: true,
            subtree: true
          }),
          checkPagination("initial"),
          pollInterval = setInterval(() => checkPagination("poll"), 600),
          handleNextClick = event => {
            hasClickedAutoFill
              && event.target instanceof Element
              && event.target.closest(TALEO_CWS_V2_NEXT_BUTTON_SELECTOR)
              && (setTimeout(() => checkPagination("next-button-800"), 800),
                setTimeout(() => checkPagination("next-button-1600"), 1600))
          },
          document.addEventListener("click", handleNextClick, true)
      }
      return [
        start,
        () => {
          registerPaginationAdvanceCheck(siteName, undefined),
            clearTimeout(waitTimeout),
            pollInterval && clearInterval(pollInterval),
            mutationObserver?.disconnect(),
            handleNextClick && document.removeEventListener("click", handleNextClick, true)
        }
      ]
    },
    ripplehire: function (handle, hasClickedAutoFill) {
      let mutationObserver;
      let hasSeenContinue = false,
        pendingScope = getPendingContinueScope("ripplehire"),
        checkPagination = () => {
          let currentScope = getPendingContinueScope("ripplehire");
          currentScope !== pendingScope && (hasSeenContinue = false, pendingScope = currentScope);
          let stepState = getRipplehireStepState(),
            hasPendingContinue = hasRipplehirePendingContinue(),
            shouldClearPending = "application_form" === stepState && (hasSeenContinue || hasPendingContinue);
          hasSeenContinue = runRipplehirePaginationCheck({
            hasSeenContinue: hasSeenContinue,
            hasPendingContinue: hasPendingContinue,
            state: stepState,
            handle: handle,
            hasClickedAutoFill: hasClickedAutoFill
          }),
            shouldClearPending && clearRipplehirePendingContinue()
        },
        handleAdvanceClick = event => {
          let target = event.target;
          if (!(target instanceof Element)) return;
          let advanceButton = target.closest(RIPPLEHIRE_ADVANCE_BUTTON_SELECTOR)
            || (target.matches("form#savecandidate") ? target.querySelector(RIPPLEHIRE_ADVANCE_BUTTON_SELECTOR) : null);
          advanceButton
            && "duplicate_check" === getRipplehireStepState(advanceButton.parentElement || document)
            && markRipplehireContinuePending()
        };
      return [
        function () {
          checkPagination(),
            document.body
              && (document.addEventListener("click", handleAdvanceClick, true),
                document.addEventListener("submit", handleAdvanceClick, true),
                (mutationObserver = new MutationObserver(checkPagination)).observe(
                  document.body,
                  { childList: true, subtree: true, characterData: true }
                ))
        },
        () => {
          mutationObserver?.disconnect(),
            document.removeEventListener("click", handleAdvanceClick, true),
            document.removeEventListener("submit", handleAdvanceClick, true)
        }
      ]
    },
    icims: function (handle, hasClickedAutoFill) {
      let pollInterval;
      let didInitialSync = false,
        lastStepTitle = "",
        siteName = "icims",
        collectDocuments = () => {
          let documents = [document];
          if (window.self !== window.top) return documents;
          for (let iframe of Array.from(document.querySelectorAll("iframe")))
            try {
              let frameDocument = iframe.contentDocument ?? iframe.contentWindow?.document;
              frameDocument && documents.push(frameDocument)
            } catch {}
          return documents
        },
        getStepState = () => {
          for (let candidateDocument of collectDocuments()) {
            let stepItems = Array.from(candidateDocument.querySelectorAll('li[id^="Step_"]'));
            if (0 === stepItems.length) continue;
            let currentStepIndex = stepItems.findIndex(stepItem => {
              let itemTitle = stepItem.getAttribute("title") ?? "",
                contentTitle = stepItem.querySelector(".iCIMS_Steps_Content")?.getAttribute("title") ?? "";
              return stepItem.classList.contains("iCIMS_Steps_Current")
                || /current step/i.test(itemTitle)
                || /current step/i.test(contentTitle)
            });
            if (-1 === currentStepIndex) continue;
            let stepTitle = (candidateDocument.querySelector(".iCIMS_PageStepText")?.textContent
                  || stepItems[currentStepIndex].querySelector(".iCIMS_Steps_Content")?.getAttribute("title")
                  || stepItems[currentStepIndex].getAttribute("title")
                  || "")
                .replace(
                  /\s+/g,
                  " "
                )
                .trim()
                .toLowerCase(),
              stepState = { index: currentStepIndex, total: stepItems.length, title: stepTitle };
            return stepState.continuationClaimed = claimIcimsContinuationStep(candidateDocument.documentElement, stepState),
              stepState
          }
          return null
        },
        checkPagination = () => {
          let state = getStepState();
          if (!state) return;
          if (!didInitialSync) {
            didInitialSync = true,
              pageIndexBySite[siteName] = state.index,
              lastStepTitle = state.title,
              console.debug(
                "[iCIMS pagination] initial-sync",
                { index: state.index, title: state.title, total: state.total }
              );
            return
          }
          let previousIndex = pageIndexBySite[siteName],
            previousTitle = lastStepTitle;
          pageIndexBySite[siteName] = runIcimsPaginationCheck({
            currentIndex: previousIndex,
            currentTitle: previousTitle,
            getState: () => state,
            handle: handle,
            hasClickedAutoFill: hasClickedAutoFill
          }),
            lastStepTitle = state.title,
            (state.index !== previousIndex || state.title !== previousTitle)
              && console.debug("[iCIMS pagination] state-change", {
                previousIndex: previousIndex,
                previousTitle: previousTitle,
                nextIndex: state.index,
                nextTitle: state.title,
                continuationClaimed: state.continuationClaimed,
                hasClickedAutoFill: hasClickedAutoFill
              })
        };
      return [
        function () {
          registerPaginationAdvanceCheck(siteName, checkPagination),
            checkPagination(),
            pollInterval = setInterval(checkPagination, 800)
        },
        () => {
          registerPaginationAdvanceCheck(siteName, undefined),
            pollInterval && clearInterval(pollInterval)
        }
      ]
    },
    paylocity: function (handle, hasClickedAutoFill) {
      let pollInterval;
      let didInitialSync = false, siteName = "paylocity";
      function getStepState() {
        let stepParagraph = Array.from(document.querySelectorAll("p"))
            .find(paragraph => /Step\s+\d+\s+of\s+\d+/i.test(paragraph.textContent || "")),
          stepText = stepParagraph?.textContent || "",
          stepMatch = stepText.match(/Step\s+(\d+)\s+of\s+(\d+)/i);
        if (!stepMatch) return null;
        let stepIndex = Number(stepMatch[1]),
          stepTotal = Number(stepMatch[2]);
        return Number.isFinite(stepIndex) && Number.isFinite(stepTotal)
          ? { index: stepIndex, total: stepTotal, title: stepText.trim().toLowerCase() }
          : null
      }
      return [
        function () {
          pollInterval = setInterval(
            () => {
              let state = getStepState();
              if (state) {
                if (!didInitialSync) {
                  didInitialSync = true, pageIndexBySite[siteName] = state.index;
                  return
                }
                state.index > pageIndexBySite[siteName]
                  && state.index < state.total
                  && hasClickedAutoFill
                  && handle({ delay: 1500, page_number: state.index, page_title: state.title }),
                  pageIndexBySite[siteName] = state.index
              }
            },
            800
          )
        },
        () => pollInterval && clearInterval(pollInterval)
      ]
    },
    hrmdirect: function (handle, hasClickedAutoFill) {
      let pollInterval;
      let siteName = "hrmdirect",
        currentPathname = document.location?.pathname || "";
      (hrmdirectObserverState?.root !== document || hrmdirectObserverState.pathname !== currentPathname)
        && (hrmdirectObserverState = {
          root: document,
          pathname: currentPathname,
          cursor: { didInitialSync: false, index: 0 }
        });
      let session = hrmdirectObserverState,
        checkPagination = () => {
          let state = getHrmdirectStepState(),
            previousCursor = session.cursor;
          session.cursor = runHrmdirectPaginationCheck({
            cursor: previousCursor,
            state: state,
            hasClickedAutoFill: hasClickedAutoFill,
            handle: autofillOptions => {
              console.debug("[HRMDirect][pagination] scheduling page autofill", {
                fromPage: previousCursor.index,
                toPage: state?.index,
                totalPages: state?.total
              }),
                handle(autofillOptions)
            }
          }),
            pageIndexBySite[siteName] = session.cursor.index,
            !previousCursor.didInitialSync
              && state
              && console.debug("[HRMDirect][pagination] initial page synchronized", {
                page: state.index,
                totalPages: state.total,
                hasClickedAutoFill: hasClickedAutoFill
              })
        };
      return [
        function () {
          checkPagination(),
            pollInterval = setInterval(checkPagination, 1e3)
        },
        () => clearInterval(pollInterval)
      ]
    },
    jobdiva: function (handle, hasClickedAutoFill) {
      let mutationObserver,
        waitTimeout,
        pollInterval,
        activeModalKey;
      let didInitialSync = false,
        siteName = "jobdiva",
        modalIndexByKey = new Map,
        maxSeenIndex = pageIndexBySite[siteName],
        advanceDeadline = 0,
        openAdvanceWindow = () => {
          advanceDeadline = Date.now() + 6e3
        },
        getStepState = () => {
          let numberedState = getJobdivaStepState();
          if (numberedState) return maxSeenIndex = Math.max(maxSeenIndex, numberedState.index),
            activeModalKey = undefined,
            {
              ...numberedState,
              key: `numbered:${numberedState.index}:${numberedState.title}`
            };
          let modalSnapshot = getJobdivaModalStepSnapshot();
          if (!modalSnapshot) return null;
          let knownIndex = modalIndexByKey.get(modalSnapshot.key);
          if (knownIndex)
            return activeModalKey = modalSnapshot.key,
              {
                index: knownIndex,
                total: Number.MAX_SAFE_INTEGER,
                title: modalSnapshot.title,
                key: modalSnapshot.key,
                hasFillableFields: modalSnapshot.hasFillableFields
              };
          let isWithinAdvanceWindow = Date.now() <= advanceDeadline,
            isInitialModal = !didInitialSync || !activeModalKey;
          if (!isWithinAdvanceWindow || isInitialModal) {
            let modalIndex = Math.max(pageIndexBySite[siteName], maxSeenIndex, 1);
            return modalIndexByKey.set(modalSnapshot.key, modalIndex),
              activeModalKey = modalSnapshot.key,
              maxSeenIndex = Math.max(maxSeenIndex, modalIndex),
              {
                index: modalIndex,
                total: Number.MAX_SAFE_INTEGER,
                title: modalSnapshot.title,
                key: modalSnapshot.key,
                hasFillableFields: modalSnapshot.hasFillableFields
              }
          }
          return maxSeenIndex = Math.max(maxSeenIndex + 1, pageIndexBySite[siteName] + 1),
            modalIndexByKey.set(modalSnapshot.key, maxSeenIndex),
            activeModalKey = modalSnapshot.key,
            {
              index: maxSeenIndex,
              total: Number.MAX_SAFE_INTEGER,
              title: modalSnapshot.title,
              key: modalSnapshot.key,
              hasFillableFields: modalSnapshot.hasFillableFields
            }
        },
        checkPagination = source => {
          source?.includes("next-button") && openAdvanceWindow();
          let state = getStepState();
          if (!state) return;
          let isForward = state.index > pageIndexBySite[siteName];
          if (!didInitialSync) {
            didInitialSync = true, pageIndexBySite[siteName] = state.index;
            return
          }
          isForward
            && hasClickedAutoFill
            && handle({
              clearOnly: false === state.hasFillableFields,
              delay: 1200,
              page_number: state.index,
              page_title: state.title || `step_${state.index}`
            }),
            isForward && (advanceDeadline = 0),
            pageIndexBySite[siteName] = state.index
        },
        handleAdvanceClick = event => {
          let target = event.target;
          if (!(target instanceof Element)) return;
          let button = target.closest("button, [role='button']");
          isJobdivaAdvanceButton(button) && openAdvanceWindow()
        };
      function start() {
        registerPaginationAdvanceCheck(siteName, checkPagination),
          document.addEventListener("click", handleAdvanceClick, true);
        let observeRoot = document.querySelector(".jd-reg-title") || document.querySelector(".modal-content .job-app-main") || document.body;
        observeRoot
          ? ((mutationObserver = new MutationObserver(() => checkPagination())).observe(
            observeRoot,
            { childList: true, subtree: true, characterData: true }
          ),
            checkPagination(),
            pollInterval = setInterval(checkPagination, 600))
          : waitTimeout = setTimeout(start, 100)
      }
      return [
        start,
        () => {
          clearTimeout(waitTimeout),
            pollInterval && clearInterval(pollInterval),
            mutationObserver && mutationObserver.disconnect(),
            document.removeEventListener("click", handleAdvanceClick, true),
            registerPaginationAdvanceCheck(siteName, undefined)
        }
      ]
    },
    tesla: function (handle, hasClickedAutoFill) {
      let pollInterval;
      let siteName = "tesla";
      return [
        function () {
          pollInterval = setInterval(
            () => {
              let stepEyebrow = (0, _xpath.getFirstOrderedNode)('//span[contains(@class, "ApplicationStepEyebrow")]');
              if (!stepEyebrow) return;
              let[stepNumber, totalSteps] = stepEyebrow.textContent.replace(/[^\d]/g, " ").trim().split(/\s+/).map(Number);
              if (0 === pageIndexBySite[siteName] && stepNumber >= 1) {
                pageIndexBySite[siteName] = stepNumber;
                return
              }
              stepNumber > pageIndexBySite[siteName]
                && stepNumber <= totalSteps
                && hasClickedAutoFill
                && (handle({ delay: 1e3, page_number: stepNumber }),
                  pageIndexBySite[siteName] = stepNumber)
            },
            1e3
          )
        },
        () => clearInterval(pollInterval)
      ]
    },
    myworkday: function (handle, hasClickedAutoFill) {
      let mutationObserver,
        waitTimeout,
        pollInterval,
        checkPagination;
      let advanceCheckTimers = [],
        siteName = "myworkday",
        scheduleAdvanceChecks = () => {
          advanceCheckTimers.forEach(clearTimeout),
            advanceCheckTimers.length = 0,
            (0, _rulesContract.paginationObserver).nativeAdvanceCheckDelaysMs()
              .forEach(delayMs => {
                advanceCheckTimers.push(setTimeout(() => {
                  checkPagination?.()
                }, delayMs))
              })
        },
        handleNavClick = event => {
          if (!hasClickedAutoFill) return;
          let target = event.target;
          if (!(target instanceof Element)) return;
          let navButton = target.closest((0, _rulesContract.paginationObserver).navClickTargetCss());
          isMyWorkdayNavButton(navButton) && scheduleAdvanceChecks()
        };
      function start() {
        let progressBar = document.querySelector((0, _rulesContract.paginationObserver).progressBarCss());
        progressBar
          ? (checkPagination = () => {
            let previousIndex = pageIndexBySite[siteName],
              state = getMyWorkdayStepState();
            pageIndexBySite[siteName] = runMyWorkdayPaginationCheck({
              currentIndex: previousIndex,
              getState: () => state,
              handle: handle,
              hasClickedAutoFill: hasClickedAutoFill,
              isPageReady: stepState => isMyWorkdayAutofillPageReady(document, stepState),
              onStepChange: changedState => {
                window.dispatchEvent(new CustomEvent(
                  MYWORKDAY_STEP_CHANGE_EVENT,
                  { detail: { previousIndex: previousIndex, state: changedState } }
                ))
              }
            })
          },
            document.addEventListener("click", handleNavClick, true),
            registerPaginationAdvanceCheck(siteName, () => checkPagination?.()),
            (mutationObserver = new MutationObserver(checkPagination)).observe(progressBar, {
              attributes: true,
              attributeFilter: ["aria-current", "aria-selected", "class", "data-automation-id"],
              childList: true,
              subtree: true
            }),
            checkPagination(),
            pollInterval = setInterval(
              checkPagination,
              (0, _rulesContract.paginationObserver).progressPollIntervalMs()
            ))
          : waitTimeout = setTimeout(start, (0, _rulesContract.paginationObserver).progressBarWaitRetryIntervalMs())
      }
      return [
        start,
        () => {
          document.removeEventListener("click", handleNavClick, true),
            registerPaginationAdvanceCheck(siteName, undefined),
            advanceCheckTimers.forEach(clearTimeout),
            advanceCheckTimers.length = 0,
            clearTimeout(waitTimeout),
            pollInterval && clearInterval(pollInterval),
            mutationObserver && mutationObserver.disconnect()
        }
      ]
    },
    jobvite: function (handle, hasClickedAutoFill) {
      let handleAdvanceClick;
      let siteName = "jobvite", lastAdvanceAt = 0, debounceMs = 2500;
      return [
        function () {
          handleAdvanceClick = event => {
            let target = event.target;
            if (!(target instanceof HTMLElement)) return;
            let advanceButton = target.closest(JOBVITE_ADVANCE_BUTTON_SELECTOR),
              buttonStyle = advanceButton ? window.getComputedStyle(advanceButton) : null;
            if (!advanceButton
              || !hasClickedAutoFill
              || "submit" === advanceButton.type && !isJobviteConsentAcceptButton(advanceButton)
              || advanceButton.classList.contains("ng-hide")
              || buttonStyle?.display === "none"
              || buttonStyle?.visibility === "hidden")
              return;
            let now = Date.now();
            now - lastAdvanceAt < debounceMs
              || (lastAdvanceAt = now,
                pageIndexBySite[siteName] += 1,
                handle({
                  delay: 1200,
                  page_number: pageIndexBySite[siteName],
                  page_title: "jobvite_next_page"
                }))
          },
            document.addEventListener("click", handleAdvanceClick, true)
        },
        () => {
          handleAdvanceClick && document.removeEventListener("click", handleAdvanceClick, true)
        }
      ]
    },
    dayforce: function (handle, hasClickedAutoFill) {
      let mutationObserver,
        waitTimeout,
        pollInterval,
        handleAdvanceClick;
      let siteName = "dayforce",
        didInitialSync = false,
        checkPagination = () => {
          let state = getDayforceStepState();
          if (state) {
            if (!didInitialSync) {
              didInitialSync = true, pageIndexBySite[siteName] = state.index;
              return
            }
            pageIndexBySite[siteName] = runDayforcePaginationCheck({
              currentIndex: pageIndexBySite[siteName],
              getState: () => state,
              handle: handle,
              hasClickedAutoFill: hasClickedAutoFill
            })
          }
        };
      function start() {
        let observeRoot = document.querySelector(DAYFORCE_STEPPER_SELECTOR)
          || document.querySelector('[test-id="basic-layout"]')
          || document.body;
        if (!observeRoot) {
          waitTimeout = setTimeout(start, 100);
          return
        }
        registerPaginationAdvanceCheck(siteName, checkPagination),
          (mutationObserver = new MutationObserver(checkPagination)).observe(observeRoot, {
            attributes: true,
            attributeFilter: ["aria-current", "aria-hidden", "class", "data-status", "hidden", "style", "test-id"],
            childList: true,
            subtree: true
          }),
          checkPagination(),
          pollInterval = setInterval(checkPagination, 600),
          handleAdvanceClick = event => {
            let target = event.target;
            if (!(target instanceof HTMLElement)) return;
            let advanceButton = target.closest(DAYFORCE_ADVANCE_BUTTON_SELECTOR);
            advanceButton
              && hasClickedAutoFill
              && isDayforceContinueButton(advanceButton)
              && (setTimeout(checkPagination, 800),
                setTimeout(checkPagination, 1600))
          },
          document.addEventListener("click", handleAdvanceClick, true)
      }
      return [
        start,
        () => {
          registerPaginationAdvanceCheck(siteName, undefined),
            clearTimeout(waitTimeout),
            pollInterval && clearInterval(pollInterval),
            mutationObserver && mutationObserver.disconnect(),
            handleAdvanceClick && document.removeEventListener("click", handleAdvanceClick, true)
        }
      ]
    },
    smartrecruiters: function (handle, hasClickedAutoFill) {
      let pollInterval, handleAdvanceClick;
      let didInitialSync = false,
        lastPageKey = "",
        pendingAdvanceKey = "",
        pendingAdvanceAt = 0,
        lastTransitionAt = 0,
        siteName = "smartrecruiters",
        transitionDebounceMs = 2500,
        pendingAdvanceTimeoutMs = 8e3,
        normalizeText = text => (text || "").replace(/\s+/g, " ").trim(),
        isVisible = element => {
          if (!(element instanceof HTMLElement)) return false;
          let computedStyle = window.getComputedStyle(element),
            rect = element.getBoundingClientRect();
          return rect.width > 0
            && rect.height > 0
            && "none" !== computedStyle.display
            && "hidden" !== computedStyle.visibility
            && "true" !== element.getAttribute("aria-hidden")
        },
        getPageSnapshot = () => {
          let applyRoot = document.querySelector("sr-apply") || document.querySelector("main") || document.body;
          if (!applyRoot) return null;
          let headings = Array
              .from(applyRoot.querySelectorAll('h1, h2, h3, legend, [role="heading"]'))
              .filter(isVisible)
              .map(heading => normalizeText(heading.textContent))
              .filter(Boolean),
            fieldKeys = Array
              .from(applyRoot.querySelectorAll('input:not([type="hidden"]), textarea, select, spl-text-field, spl-select, spl-autocomplete, spl-date-field, spl-phone-field, spl-dropzone'))
              .filter(isVisible)
              .map(field => normalizeText(field.getAttribute("name")
                || field.getAttribute("data-sr-id")
                || field.getAttribute("id")
                || field.getAttribute("aria-label")
                || field.textContent))
              .filter(Boolean)
              .slice(
                0,
                40
              ),
            advanceButtons = Array.from(applyRoot.querySelectorAll(SMARTRECRUITERS_ADVANCE_BUTTON_SELECTOR))
              .filter(button => isVisible(button) && isSmartRecruitersAdvanceButton(button)),
            isScreening = window.location.pathname.endsWith("/screening") || !!applyRoot.querySelector("sr-screening-questions-form"),
            isTerminal = !isScreening
              && advanceButtons.some(button => {
                let buttonLabel = normalizeText(button.textContent || button.getAttribute("value") || button.getAttribute("aria-label"))
                  .toLowerCase();
                return "submit" === buttonLabel || "apply" === buttonLabel || buttonLabel.includes("submit")
              }),
            pageTitle = headings[0] || document.title || "smartrecruiters_next_page",
            pageKey = [
              window.location.pathname,
              window.location.search,
              window.location.hash,
              document.title,
              headings.join("|"),
              fieldKeys.join("|")
            ].join("\x1e");
          return {
            key: pageKey,
            title: pageTitle.toLowerCase(),
            isTerminal: isTerminal,
            isScreening: isScreening
          }
        },
        handleTransition = (source, pageState) => {
          let willStartAutofill = hasClickedAutoFill && !isSmartRecruitersTerminalStep(pageState);
          return console.info("[SmartRecruiters][Pagination] transition-detected", {
            source: source || "poll",
            pageKind: pageState.isScreening ? "screening" : pageState.isTerminal ? "terminal" : "form",
            hasClickedAutoFill: hasClickedAutoFill,
            willStartAutofill: willStartAutofill
          }),
            runSmartRecruitersPaginationCheck({
              currentIndex: pageIndexBySite[siteName],
              getState: () => pageState,
              handle: handle,
              hasClickedAutoFill: hasClickedAutoFill
            })
        },
        findAdvanceButton = event => {
          let eventPath = event.composedPath(),
            splButton = eventPath.find(node => node instanceof HTMLElement && "spl-button" === node.tagName.toLowerCase() && isSmartRecruitersAdvanceButton(node));
          if (splButton) return splButton;
          let primaryButton = eventPath.find(node => node instanceof HTMLElement && node.classList.contains("c-spl-button--primary"));
          return primaryButton && isSmartRecruitersAdvanceButton(primaryButton) ? primaryButton : null
        },
        checkPagination = source => {
          let pageState = getPageSnapshot();
          if (!pageState) return;
          if (!didInitialSync) {
            didInitialSync = true,
              lastPageKey = pageState.key,
              pageIndexBySite[siteName] = 0;
            return
          }
          if (source === SMARTRECRUITERS_PREPARE_ADVANCE_SOURCE) {
            pendingAdvanceKey = lastPageKey || pageState.key,
              pendingAdvanceAt = Date.now();
            return
          }
          let isAdvancePending = pendingAdvanceKey && Date.now() - pendingAdvanceAt <= pendingAdvanceTimeoutMs;
          if (!isAdvancePending) {
            if (pendingAdvanceKey = "", pageState.key !== lastPageKey) {
              let previousKey = lastPageKey;
              if (lastPageKey = pageState.key,
                source?.startsWith("next-button-") && previousKey) {
                let transitionAt = Date.now();
                if (transitionAt - lastTransitionAt < transitionDebounceMs) return;
                lastTransitionAt = transitionAt,
                  pageIndexBySite[siteName] = handleTransition(source, pageState)
              }
            }
            return
          }
          if (pageState.key === pendingAdvanceKey) return;
          pendingAdvanceKey = "", lastPageKey = pageState.key;
          let now = Date.now();
          now - lastTransitionAt < transitionDebounceMs
            || (lastTransitionAt = now,
              pageIndexBySite[siteName] = handleTransition(source, pageState))
        };
      return [
        function () {
          handleAdvanceClick = event => {
            if (!hasClickedAutoFill) return;
            let advanceButton = findAdvanceButton(event);
            advanceButton?.isConnected
              && (pendingAdvanceKey = lastPageKey || getPageSnapshot()?.key || "",
                pendingAdvanceAt = Date.now(),
                setTimeout(checkPagination, 800),
                setTimeout(checkPagination, 1600))
          },
            document.addEventListener("click", handleAdvanceClick, true),
            checkPagination(),
            pollInterval = setInterval(checkPagination, 800),
            registerPaginationAdvanceCheck(siteName, checkPagination)
        },
        () => {
          registerPaginationAdvanceCheck(siteName, undefined),
            pollInterval && clearInterval(pollInterval),
            handleAdvanceClick && document.removeEventListener("click", handleAdvanceClick, true)
        }
      ]
    },
    jacobs: function (handle, hasClickedAutoFill) {
      let mutationObserver,
        waitTimeout,
        pollInterval,
        handleNavClick;
      let siteName = "jacobs";
      function start() {
        let stepList = document.querySelector(JACOBS_STEP_LIST_SELECTOR);
        if (stepList) {
          let checkPagination = () => {
            let previousIndex = pageIndexBySite[siteName],
              state = getJacobsStepState(),
              pendingAutofill = readJacobsPendingAutofill(),
              isPendingExpired = pendingAutofill && Date.now() - pendingAutofill.startedAt > JACOBS_PENDING_AUTOFILL_TTL_MS,
              isSameOrigin = (() => {
                if (!pendingAutofill) return false;
                try {
                  return new URL(pendingAutofill.href).origin === window.location.origin
                } catch {
                  return false
                }
              })();
            if (pendingAutofill
              && state
              && !isPendingExpired
              && isSameOrigin
              && state.index > pendingAutofill.index
              && !isSubmitStepTitle(state.title)) {
              saveJacobsPendingAutofill(state),
                pageIndexBySite[siteName] = state.index,
                handle({ delay: 1200, page_number: state.index, page_title: state.title });
              return
            }
            pendingAutofill
              && (isPendingExpired || !isSameOrigin || state && (state.index < pendingAutofill.index || isSubmitStepTitle(state.title)))
              && sessionStorage.removeItem(JACOBS_PENDING_AUTOFILL_KEY),
              pageIndexBySite[siteName] = runJacobsPaginationCheck({
                currentIndex: previousIndex,
                getState: () => state,
                handle: handle,
                hasClickedAutoFill: hasClickedAutoFill,
                onStepChange: nextState => {
                  window.dispatchEvent(new CustomEvent(
                    JACOBS_STEP_CHANGE_EVENT,
                    { detail: { previousIndex: previousIndex, state: nextState } }
                  ))
                }
              })
          };
          handleNavClick = event => {
            let target = event.target,
              pendingAutofill = readJacobsPendingAutofill(),
              hasFreshPending = pendingAutofill && Date.now() - pendingAutofill.startedAt <= JACOBS_PENDING_AUTOFILL_TTL_MS;
            if (!hasClickedAutoFill && !hasFreshPending
              || !(target instanceof HTMLElement)
              || !target.closest(JACOBS_NAV_BUTTON_SELECTOR)) return;
            let state = getJacobsStepState();
            state && !isSubmitStepTitle(state.title) && saveJacobsPendingAutofill(state)
          },
            registerPaginationAdvanceCheck(siteName, checkPagination),
            document.addEventListener("click", handleNavClick, true),
            (mutationObserver = new MutationObserver(checkPagination)).observe(stepList, {
              attributes: true,
              attributeFilter: ["aria-current", "class"],
              childList: true,
              characterData: true,
              subtree: true
            }),
            checkPagination(),
            pollInterval = setInterval(checkPagination, 600)
        } else waitTimeout = setTimeout(start, 100)
      }
      return [
        start,
        () => {
          registerPaginationAdvanceCheck(siteName, undefined),
            clearTimeout(waitTimeout),
            handleNavClick && document.removeEventListener("click", handleNavClick, true),
            pollInterval && clearInterval(pollInterval),
            mutationObserver && mutationObserver.disconnect()
        }
      ]
    },
    phenom: function (handle, hasClickedAutoFill) {
      let pollInterval;
      let didInitialSync = false,
        siteName = "phenom",
        getJobKey = () => {
          let url = new URL(window.location.href);
          return`${url.origin}${url.pathname}?jobSeqNo=${url.searchParams.get("jobSeqNo") || ""}`
        },
        jobKey = getJobKey(),
        cachedCursor = phenomStepCache.get(document);
      cachedCursor?.key === jobKey && (didInitialSync = true,
        pageIndexBySite[siteName] = cachedCursor.index);
      let getUrlStepState = () => {
          let url = new URL(window.location.href),
            step = Number(url.searchParams.get("step") || "0"),
            stepName = (url.searchParams.get("stepname") || "").toLowerCase();
          return { step: Number.isFinite(step) ? step : 0, stepName: stepName }
        },
        getProgressStepState = () => {
          let progressTrack = document.querySelector(".slick-list, .slick-track");
          if (!progressTrack) return null;
          let stepItems = Array.from(progressTrack.querySelectorAll('li[role="button"]'));
          if (0 === stepItems.length) return null;
          let currentItem = stepItems.find(item => "step" === item.getAttribute("aria-current")
              || item.classList.contains("progress-current")
              || item.classList.contains("slick-current")
              || item.classList.contains("active"))
            ?? null;
          if (!currentItem) return null;
          let currentIndex = stepItems.indexOf(currentItem);
          if (currentIndex < 0) return null;
          let stepName = currentItem.querySelector(".title")?.textContent?.trim().toLowerCase()
            || currentItem.getAttribute("atm-value")?.trim().toLowerCase()
            || currentItem.getAttribute("atm-id")?.trim().toLowerCase()
            || "";
          return { step: currentIndex + 1, stepName: stepName, totalLength: stepItems.length }
        };
      return [
        function () {
          let checkPagination = () => {
            let applicationForm = document.querySelector("form.rjsf");
            if (!applicationForm) return;
            let currentJobKey = getJobKey();
            currentJobKey !== jobKey && (jobKey = currentJobKey, didInitialSync = false);
            let urlState = getUrlStepState(),
              progressState = getProgressStepState(),
              step = (progressState?.step && progressState.step > 0 ? progressState.step : 0) || urlState.step,
              stepName = progressState?.stepName || urlState.stepName;
            if (!didInitialSync) {
              if (step <= 0) return;
              didInitialSync = true,
                pageIndexBySite[siteName] = step,
                phenomStepCache.set(document, { key: jobKey, index: step });
              return
            }
            let previousIndex = pageIndexBySite[siteName],
              isTerminal = isPhenomTerminalStep(stepName);
            if (pageIndexBySite[siteName] = runPhenomPaginationCheck({
              currentIndex: previousIndex,
              state: { step: step, stepName: stepName },
              handle: handle,
              hasClickedAutoFill: hasClickedAutoFill
            }),
              phenomStepCache.set(document, { key: jobKey, index: pageIndexBySite[siteName] }),
              !isTerminal && step > previousIndex && hasClickedAutoFill) {
              setTimeout(() => {
                document.dispatchEvent(new CustomEvent("CheckAgentCoverLetter"))
              }, 300),
                setTimeout(() => {
                  document.dispatchEvent(new CustomEvent("CheckAgentCoverLetter"))
                }, 1200);
              return
            }
          };
          checkPagination(),
            pollInterval = setInterval(checkPagination, 800)
        },
        () => {
          clearInterval(pollInterval)
        }
      ]
    },
    adpWorkforceNow: function (handle, hasClickedAutoFill) {
      let pollIntervalId, pendingAdvance, activeTransition;
      let nextButtonId = "ja_sv_cw_next_footer_btn",
        prevButtonId = "ja_sv_cw_prev_footer_btn",
        pendingAdvanceTtlMs = 1e4,
        retryTimeoutIds = new Set,
        suppressAdvanceUntil = 0;
      function clearPendingAdvance() {
        pendingAdvance = undefined,
          retryTimeoutIds.forEach(clearTimeout),
          retryTimeoutIds.clear()
      }
      function abortActiveTransition() {
        activeTransition?.controller.abort(),
          activeTransition = undefined
      }
      function resetState() {
        clearPendingAdvance(), abortActiveTransition()
      }
      function resetAndClearPage() {
        resetState(), handle({ clearOnly: true })
      }
      function checkStepAdvance() {
        let stepIndex = getAdpWorkforceNowStepIndex(),
          currentHref = window.location.href;
        if (activeTransition
          && (currentHref !== activeTransition.href || null !== stepIndex && stepIndex !== activeTransition.index)
          && (abortActiveTransition(), !pendingAdvance)) {
          handle({ clearOnly: true });
          return
        }
        if (!pendingAdvance) return;
        if (Date.now() >= pendingAdvance.expiresAt) {
          clearPendingAdvance();
          return
        }
        if (null === stepIndex || stepIndex === pendingAdvance.index) return;
        if (stepIndex < pendingAdvance.index) {
          resetAndClearPage();
          return
        }
        clearPendingAdvance();
        let abortController = new AbortController;
        activeTransition = { index: stepIndex, href: currentHref, controller: abortController },
          handle({
            delay: 1500,
            page_number: stepIndex + 1,
            page_title: "adp_wfn_next_click",
            transition: {
              signal: abortController.signal,
              isCurrent: () => window.location.href === currentHref && getAdpWorkforceNowStepIndex() === stepIndex
            }
          })
      }
      function handleClick(event) {
        if (!hasClickedAutoFill) return;
        let eventPath = event.composedPath();
        if (eventPath.some(node => node instanceof HTMLElement && node.id === ADP_WORKFORCENOW_RECAPTCHA_CONTINUE_BUTTON_ID)) {
          suppressAdvanceUntil = Date.now() + 5e3, resetAndClearPage();
          return
        }
        let footerButton = eventPath.find(node => node instanceof HTMLButtonElement && (node.id === nextButtonId || node.id === prevButtonId));
        if (!footerButton?.isConnected) return;
        if (footerButton.id === prevButtonId) {
          resetAndClearPage();
          return
        }
        if (footerButton.innerText?.trim() === "Submit" || Date.now() <= suppressAdvanceUntil) return;
        let currentStepIndex = getAdpWorkforceNowStepIndex();
        if (null !== currentStepIndex)
          for (let delayMs of (pendingAdvance && checkStepAdvance(),
            clearPendingAdvance(),
            pendingAdvance = { index: currentStepIndex, expiresAt: Date.now() + pendingAdvanceTtlMs },
            [800, 1600, 3e3])) {
            let timeoutId = setTimeout(() => {
              retryTimeoutIds.delete(timeoutId), checkStepAdvance()
            }, delayMs);
            retryTimeoutIds.add(timeoutId)
          }
      }
      function handlePopState() {
        hasClickedAutoFill && resetAndClearPage()
      }
      return [
        () => {
          document.addEventListener("click", handleClick, true),
            window.addEventListener("popstate", handlePopState),
            pollIntervalId = setInterval(checkStepAdvance, 1e3)
        },
        () => {
          clearInterval(pollIntervalId),
            resetState(),
            document.removeEventListener("click", handleClick, true),
            window.removeEventListener("popstate", handlePopState)
        }
      ]
    },
    adpMyJobs: function (handle, hasClickedAutoFill) {
      let pollIntervalId, handleClick;
      let didInitialSync = false,
        lastStateKey = "",
        lastState = null,
        pendingAdvance = null,
        pendingStartedAt = 0,
        lastFiredAt = 0,
        lastWaitReason = "",
        siteKey = "adpMyJobs",
        fireCooldownMs = 2500,
        pendingTimeoutMs = 1e4,
        maxFormWaitMs = 6e4,
        pendingCapturedAt = 0,
        normalizeText = text => (text || "").replace(/\s+/g, " ").trim(),
        summarizeState = state => ({
          workflowComponent: state?.workflowComponent || "",
          formFieldCount: state?.formFieldCount || 0,
          isTerminal: !!state?.isTerminal,
          restoredPending: !!state?.isRestoredPending
        }),
        logWaiting = (reason, currentState) => {
          reason !== lastWaitReason
            && (lastWaitReason = reason,
              console.info("[ADP MyJobs][Pagination] waiting for next page", {
                reason: reason,
                pendingAgeMs: Date.now() - pendingStartedAt,
                previous: summarizeState(pendingAdvance),
                current: summarizeState(currentState)
              }))
        },
        isVisible = element => {
          if (!(element instanceof HTMLElement) || element.closest("#tailorit-helper-id")) return false;
          let computedStyle = window.getComputedStyle(element),
            rect = element.getBoundingClientRect();
          return rect.width > 0
            && rect.height > 0
            && "none" !== computedStyle.display
            && "hidden" !== computedStyle.visibility
            && "true" !== element.getAttribute("aria-hidden")
        },
        getStepTitle = () => {
          let currentStepElement = Array.from(document.querySelectorAll('button, [role="button"], li, a, [aria-current="step"]'))
              .find(candidate => {
                if (!isVisible(candidate)) return false;
                let candidateText = normalizeText(candidate.textContent).toLowerCase();
                return candidateText.includes("step status current")
                  || "step" === candidate.getAttribute("aria-current")
                  || candidate.classList.contains("current")
                  || candidate.classList.contains("active")
              }),
            stepTitle = normalizeText(currentStepElement?.textContent)
              .replace(/^step status current\s*/i, "")
              .replace(
                /^current\s*/i,
                ""
              );
          if (stepTitle) return stepTitle;
          let pageContainer = document.querySelector(".page-content-container[aria-label]"),
            containerLabel = normalizeText(pageContainer?.getAttribute("aria-label"));
          if (containerLabel) return containerLabel;
          let headingText = Array
            .from(document.querySelectorAll('h1, h2, h3, [role="heading"]'))
            .filter(isVisible)
            .map(heading => normalizeText(heading.textContent))
            .find(Boolean);
          return headingText || document.title || "adp_myjobs_step"
        },
        getPageState = () => {
          let stepTitle = getStepTitle(),
            workflowComponent = new URL(window.location.href).searchParams.get("workflowComponent") || "",
            fieldNames = Array
              .from(document.querySelectorAll("adp-form-group[data-name], input:not([type='hidden']), textarea, select, sdf-select-simple, sdf-radio-group, sdf-checkbox"))
              .filter(isVisible)
              .map(field => normalizeText(field.getAttribute("data-name")
                || field.getAttribute("name")
                || field.getAttribute("id")
                || field.getAttribute("aria-label")
                || field.textContent))
              .filter(Boolean)
              .slice(
                0,
                60
              ),
            formKey = fieldNames.join("|"),
            fingerprintHash = fieldNames.reduce(
              (hash, fieldName) => {
                let nextHash = hash;
                for (let character of fieldName)
                  nextHash = Math.imul(nextHash ^ character.charCodeAt(0), 16777619);
                return nextHash
              },
              2166136261
            ),
            advanceButtons = Array.from(document.querySelectorAll(ADP_MYJOBS_ADVANCE_BUTTON_SELECTOR))
              .filter(button => isVisible(button) && isAdpMyJobsAdvanceButton(button)),
            isTerminal = advanceButtons.some(button => {
              let buttonText = normalizeText(button.textContent || button.getAttribute("value") || button.getAttribute("aria-label"))
                .toLowerCase();
              return "submit" === buttonText || "apply" === buttonText || buttonText.includes("submit")
            });
          return {
            key: [
              window.location.pathname,
              window.location.search,
              window.location.hash,
              workflowComponent,
              document.title,
              stepTitle,
              formKey
            ].join("\x1e"),
            formKey: formKey,
            formFieldCount: fieldNames.length,
            formFingerprint: (fingerprintHash >>> 0).toString(16),
            workflowComponent: workflowComponent,
            title: stepTitle.toLowerCase(),
            isTerminal: isTerminal
          }
        },
        findContinueButton = event => {
          for (let node of event.composedPath()) {
            if (!(node instanceof HTMLElement)) continue;
            let continueButton = node.closest?.(ADP_MYJOBS_ADVANCE_BUTTON_SELECTOR);
            if (continueButton?.isConnected && isVisible(continueButton) && isAdpMyJobsContinueButton(continueButton)) return continueButton
          }
          return null
        },
        checkPageTransition = () => {
          let currentState = getPageState();
          if (!currentState) return;
          if (!didInitialSync) {
            didInitialSync = true,
              lastStateKey = currentState.key,
              lastState = currentState;
            let restoredPending = readAdpMyJobsPendingContinue();
            restoredPending
              && (pendingAdvance = {
                key: "",
                formFingerprint: restoredPending.formFingerprint,
                isRestoredPending: true,
                title: "",
                isTerminal: false
              },
                pendingStartedAt = restoredPending.startedAt,
                pendingCapturedAt = restoredPending.startedAt,
                console.info("[ADP MyJobs][Pagination] pending Continue restored after observer remount", {
                  pendingAgeMs: Date.now() - pendingStartedAt,
                  previous: summarizeState(pendingAdvance),
                  current: summarizeState(currentState)
                })),
              console.info(
                "[ADP MyJobs][Pagination] initial state captured",
                { current: summarizeState(currentState) }
              );
            return
          }
          if (pendingAdvance && !currentState.formFieldCount && Date.now() - pendingCapturedAt <= maxFormWaitMs) {
            pendingStartedAt = Date.now(),
              saveAdpMyJobsPendingContinue(pendingAdvance, pendingStartedAt),
              logWaiting("next-page-form-not-ready", currentState);
            return
          }
          let isPendingFresh = pendingAdvance && Date.now() - pendingStartedAt <= pendingTimeoutMs;
          if (!isPendingFresh) {
            pendingAdvance
              && console.warn("[ADP MyJobs][Pagination] pending advance expired", {
                pendingAgeMs: Date.now() - pendingStartedAt,
                previous: summarizeState(pendingAdvance),
                current: summarizeState(currentState)
              }),
              pendingAdvance = null,
              clearAdpMyJobsPendingContinue(),
              currentState.key !== lastStateKey
                && (console.info("[ADP MyJobs][Pagination] state changed without captured Continue", {
                  previous: summarizeState(lastState),
                  current: summarizeState(currentState)
                }),
                  lastStateKey = currentState.key,
                  lastState = currentState);
            return
          }
          if (pendingAdvance.isRestoredPending
            && !isAdpMyJobsRestoredPendingAdvanceReady({
              previousFormFingerprint: pendingAdvance.formFingerprint || "",
              currentFormFingerprint: currentState.formFingerprint || "",
              currentFormFieldCount: currentState.formFieldCount || 0
            })) {
            logWaiting(
              currentState.formFieldCount ? "restored-page-form-unchanged" : "next-page-form-not-ready",
              currentState
            );
            return
          }
          if (!pendingAdvance.isRestoredPending && currentState.key === pendingAdvance.key) {
            logWaiting("page-key-unchanged", currentState);
            return
          }
          if (pendingAdvance.formKey && !currentState.formKey && !pendingAdvance.isRestoredPending) {
            logWaiting("next-page-form-not-ready", currentState);
            return
          }
          if (!pendingAdvance.isRestoredPending
            && pendingAdvance.formKey
            && currentState.formKey
            && currentState.formKey === pendingAdvance.formKey) {
            logWaiting("previous-page-form-still-rendered", currentState);
            return
          }
          let previousState = pendingAdvance;
          pendingAdvance = null,
            clearAdpMyJobsPendingContinue(),
            lastWaitReason = "",
            lastStateKey = currentState.key,
            lastState = currentState;
          let now = Date.now();
          if (now - lastFiredAt < fireCooldownMs) return;
          lastFiredAt = now;
          let willStartAutofill = hasClickedAutoFill && !isAdpMyJobsTerminalStep(currentState);
          console.info("[ADP MyJobs][Pagination] page transition accepted", {
            previous: summarizeState(previousState),
            current: summarizeState(currentState),
            willStartAutofill: willStartAutofill
          }),
            pageIndexBySite[siteKey] = runAdpMyJobsPaginationCheck({
              currentIndex: pageIndexBySite[siteKey],
              getState: () => currentState,
              handle: handle,
              hasClickedAutoFill: hasClickedAutoFill,
              previousFormKey: previousState.formKey,
              previousKey: previousState.key
            })
        };
      return [
        function () {
          handleClick = event => {
            if (!hasClickedAutoFill) return;
            let continueButton = findContinueButton(event);
            continueButton
              && (pendingAdvance = lastState || getPageState())
              && (pendingCapturedAt = pendingStartedAt = Date.now(),
                saveAdpMyJobsPendingContinue(pendingAdvance, pendingStartedAt),
                lastWaitReason = "",
                console.info("[ADP MyJobs][Pagination] Continue captured", {
                  source: event.isTrusted ? "native" : "programmatic",
                  previous: summarizeState(pendingAdvance)
                }),
                setTimeout(checkPageTransition, 800),
                setTimeout(checkPageTransition, 1600),
                setTimeout(checkPageTransition, 3e3))
          },
            document.addEventListener("click", handleClick, true),
            console.info(
              "[ADP MyJobs][Pagination] observer registered",
              { hasClickedAutoFill: hasClickedAutoFill }
            ),
            checkPageTransition(),
            pollIntervalId = setInterval(checkPageTransition, 800),
            registerPaginationAdvanceCheck(siteKey, checkPageTransition)
        },
        () => {
          registerPaginationAdvanceCheck(siteKey, undefined),
            pollIntervalId && clearInterval(pollIntervalId),
            handleClick && document.removeEventListener("click", handleClick, true)
        }
      ]
    },
    paycomonline: function (handle, hasClickedAutoFill) {
      let pollIntervalId, handleClick;
      let didInitialSync = false,
        lastStateKey = "",
        lastState = null,
        pendingAdvance = null,
        pendingStartedAt = 0,
        lastFiredAt = 0,
        siteKey = "paycomonline",
        fireCooldownMs = 2500,
        pendingTimeoutMs = 1e4,
        normalizeText = text => (text || "").replace(/\s+/g, " ").trim(),
        isVisible = element => {
          if (!(element instanceof HTMLElement)
            || element.closest("#tailorit-helper-id")
            || element.hidden
            || "true" === element.getAttribute("aria-hidden"))
            return false;
          let computedStyle = window.getComputedStyle(element),
            rect = element.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && "none" !== computedStyle.display && "hidden" !== computedStyle.visibility
        },
        getFormRoot = () => document.querySelector("[data-testid='application-form']")
          || document.querySelector("form")
          || document.querySelector("main")
          || document.body,
        getPageState = () => {
          let formRoot = getFormRoot();
          if (!formRoot) return null;
          let headings = Array
              .from(formRoot.querySelectorAll('h1, h2, h3, legend, [role="heading"]'))
              .filter(isVisible)
              .map(heading => normalizeText(heading.textContent))
              .filter(Boolean),
            fieldNames = Array
              .from(formRoot.querySelectorAll("input:not([type='hidden']):not([type='button']):not([type='submit']):not([type='reset']), textarea, select, [role='radio'], [role='checkbox'], [aria-required='true'], label, legend"))
              .filter(isVisible)
              .map(field => normalizeText(field.getAttribute("data-testid")
                || field.getAttribute("name")
                || field.getAttribute("id")
                || field.getAttribute("aria-label")
                || field.getAttribute("value")
                || field.textContent))
              .filter(Boolean)
              .slice(
                0,
                80
              ),
            formText = normalizeText(formRoot.innerText || formRoot.textContent).slice(0, 600),
            formKey = [headings.join("|"), fieldNames.join("|"), formText].filter(Boolean).join("|"),
            advanceButtons = Array.from(formRoot.querySelectorAll(PAYCOMONLINE_ADVANCE_BUTTON_SELECTOR))
              .filter(button => isVisible(button) && isPaycomOnlineAdvanceButton(button)),
            isTerminal = advanceButtons.some(button => !isPaycomOnlineContinueButton(button)),
            title = headings[0] || normalizeText(document.title) || "paycomonline_next_page";
          return {
            key: [window.location.pathname, window.location.search, window.location.hash, document.title, formKey].join("\x1e"),
            formKey: formKey,
            title: title.toLowerCase(),
            isTerminal: isTerminal
          }
        },
        findContinueButton = event => {
          for (let node of event.composedPath()) {
            if (!(node instanceof HTMLElement)) continue;
            let continueButton = node.closest?.(PAYCOMONLINE_ADVANCE_BUTTON_SELECTOR);
            if (continueButton?.isConnected && isVisible(continueButton) && isPaycomOnlineContinueButton(continueButton)) return continueButton
          }
          return null
        },
        checkPageTransition = () => {
          let currentState = getPageState();
          if (!currentState) return;
          if (!didInitialSync) {
            didInitialSync = true,
              lastStateKey = currentState.key,
              lastState = currentState;
            return
          }
          let isPendingFresh = pendingAdvance && Date.now() - pendingStartedAt <= pendingTimeoutMs;
          if (!isPendingFresh) {
            pendingAdvance = null,
              currentState.key !== lastStateKey && (lastStateKey = currentState.key, lastState = currentState);
            return
          }
          if (currentState.key === pendingAdvance.key
            || pendingAdvance.formKey && !currentState.formKey
            || pendingAdvance.formKey && currentState.formKey && currentState.formKey === pendingAdvance.formKey)
            return;
          let previousState = pendingAdvance;
          pendingAdvance = null,
            lastStateKey = currentState.key,
            lastState = currentState;
          let now = Date.now();
          now - lastFiredAt < fireCooldownMs
            || (lastFiredAt = now,
              pageIndexBySite[siteKey] = runPaycomOnlinePaginationCheck({
                currentIndex: pageIndexBySite[siteKey],
                getState: () => currentState,
                handle: handle,
                hasClickedAutoFill: hasClickedAutoFill,
                previousFormKey: previousState.formKey,
                previousKey: previousState.key
              }))
        };
      return [
        function () {
          handleClick = event => {
            if (!hasClickedAutoFill) return;
            let continueButton = findContinueButton(event);
            continueButton
              && (pendingAdvance = lastState || getPageState(),
                pendingStartedAt = Date.now(),
                setTimeout(checkPageTransition, 800),
                setTimeout(checkPageTransition, 1600),
                setTimeout(checkPageTransition, 3e3))
          },
            document.addEventListener("click", handleClick, true),
            checkPageTransition(),
            pollIntervalId = setInterval(checkPageTransition, 800),
            registerPaginationAdvanceCheck(siteKey, checkPageTransition)
        },
        () => {
          registerPaginationAdvanceCheck(siteKey, undefined),
            pollIntervalId && clearInterval(pollIntervalId),
            handleClick && document.removeEventListener("click", handleClick, true)
        }
      ]
    },
    adpRecruiting: function (handle, hasClickedAutoFill) {
      let pollIntervalId, handleClick;
      let siteKey = "adpRecruiting",
        cursor = { didInitialSync: false, key: "" };
      function isSubmitClickTarget(target) {
        if (!(target instanceof Element)) return false;
        let button = target.closest("button, input[type='submit'], input[type='button'], [role='button']");
        if (!button) return false;
        let buttonText = (button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || "")
          .replace(
            /\s+/g,
            " "
          )
          .trim()
          .toLowerCase();
        return buttonText.includes("submit application") || "submit" === buttonText
      }
      return [
        function () {
          handleClick = event => {
            isSubmitClickTarget(event.target) && (cursor = { ...cursor, skipNextChange: true })
          },
            document.addEventListener("click", handleClick, true),
            pollIntervalId = setInterval(
              () => {
                let checkResult = runAdpRecruitingPaginationCheck({
                  cursor: cursor,
                  key: getAdpRecruitingStepKey(),
                  location: window.location.pathname + window.location.search,
                  handle: handle,
                  hasClickedAutoFill: hasClickedAutoFill,
                  pageNumber: pageIndexBySite[siteKey] + 1
                });
                cursor = checkResult.cursor,
                  checkResult.fired && (pageIndexBySite[siteKey] += 1)
              },
              1e3
            )
        },
        () => {
          pollIntervalId && clearInterval(pollIntervalId),
            handleClick && document.removeEventListener("click", handleClick, true)
        }
      ]
    },
    brassring: function (handle, hasClickedAutoFill) {
      let pollIntervalId;
      let siteKey = "brassring",
        didInitialSync = false,
        lastStateKey = "",
        lastFiredAt = 0,
        fireCooldownMs = 2500,
        normalizeText = text => (text || "").replace(/\s+/g, " ").trim(),
        isVisible = element => {
          if (!(element instanceof HTMLElement)) return false;
          let computedStyle = window.getComputedStyle(element);
          return "none" !== computedStyle.display
            && "hidden" !== computedStyle.visibility
            && "true" !== element.getAttribute("aria-hidden")
        },
        getApplyRoot = () => document.querySelector("#applyFlow") || document.querySelector("#applyForm") || document.body,
        getStepTitle = root => {
          let heading = Array.from(root.querySelectorAll("h1, [role='heading']"))
            .find(candidate => {
              if (!isVisible(candidate)) return false;
              let headingText = normalizeText(candidate.textContent);
              return !!headingText && !/electronic combat solutions/i.test(headingText)
            });
          return normalizeText(heading?.textContent || document.title.split("(")[0])
        },
        getCompletionPercent = root => {
          let rootText = normalizeText(root.textContent),
            percentMatch = rootText.match(/Percent of application completed\s*(\d+)%/i);
          if (percentMatch) return Number(percentMatch[1]);
          let progressValue = Array
            .from(root.querySelectorAll("[aria-valuenow], progress"))
            .map(progressElement => {
              let rawValue = progressElement.getAttribute("aria-valuenow") || String(progressElement.value || "");
              return rawValue ? Number(rawValue) : NaN
            })
            .find(value => Number.isFinite(value) && value >= 0);
          return Number.isFinite(progressValue) && progressValue || 0
        },
        getPageState = () => {
          let applyRoot = getApplyRoot();
          if (!applyRoot) return null;
          let title = getStepTitle(applyRoot).toLowerCase(),
            percent = getCompletionPercent(applyRoot),
            stateKey = `${percent}:${title}`,
            submitButton = Array.from(applyRoot.querySelectorAll("button, input[type='button'], input[type='submit'], a"))
              .find(button => {
                if (!isVisible(button)) return false;
                let buttonText = normalizeText(button.textContent || button.value).toLowerCase();
                return "submit" === buttonText || buttonText.includes("submit application")
              });
          return {
            key: stateKey,
            percent: percent,
            title: title,
            isTerminal: !!submitButton || title.includes("review") || title.includes("submit") || title.includes("summary")
          }
        };
      return [
        function () {
          pollIntervalId = setInterval(
            () => {
              let state = getPageState();
              if (!state || !state.key) return;
              if (!didInitialSync) {
                didInitialSync = true,
                  lastStateKey = state.key,
                  pageIndexBySite[siteKey] = state.percent || 1;
                return
              }
              if (state.key === lastStateKey) return;
              if (state.percent <= 0) {
                lastStateKey = state.key;
                return
              }
              let percent = state.percent,
                hasProgressed = percent > pageIndexBySite[siteKey];
              if (!hasProgressed) {
                lastStateKey = state.key;
                return
              }
              let now = Date.now();
              hasClickedAutoFill
                && now - lastFiredAt >= fireCooldownMs
                && (lastFiredAt = now,
                  handle({
                    clearOnly: state.isTerminal,
                    delay: state.isTerminal ? undefined : 1200,
                    page_number: percent,
                    page_title: state.title || "brassring_next_page"
                  })),
                lastStateKey = state.key,
                pageIndexBySite[siteKey] = percent
            },
            800
          )
        },
        () => {
          pollIntervalId && clearInterval(pollIntervalId)
        }
      ]
    },
    oraclecloud: function (handle, hasClickedAutoFill) {
      let pollIntervalId, handleClick;
      let siteKey = "oraclecloud",
        checkPagination = () => {
          let stepState = getOracleCloudStepState(),
            pendingContinue = readOracleCloudPendingAutofill(),
            isPendingExpired = pendingContinue && Date.now() - pendingContinue.startedAt > ORACLECLOUD_PENDING_AUTOFILL_TTL_MS,
            isSameOrigin = !!pendingContinue && isSameOriginUrl(pendingContinue.href),
            isPendingActive = !!(pendingContinue && !isPendingExpired && isSameOrigin),
            didFireAdvance = false;
          if (pageIndexBySite[siteKey] = runOracleCloudPaginationCheck({
            currentIndex: pageIndexBySite[siteKey],
            getState: () => stepState,
            handle: pageChange => {
              isPendingActive && pendingContinue && stepState.index > pendingContinue.index && (didFireAdvance = true),
                handle(pageChange)
            },
            hasClickedAutoFill: hasClickedAutoFill || isPendingActive,
            pendingIndex: isPendingActive ? pendingContinue?.index : undefined
          }),
            didFireAdvance) {
            saveOracleCloudPendingAutofill(stepState);
            return
          }
          pendingContinue
            && (isPendingExpired
              || !isSameOrigin
              || !stepState.isApplySection
              || stepState.isTerminal
              || stepState.index < pendingContinue.index)
            && clearOracleCloudPendingAutofill()
        };
      return [
        function () {
          handleClick = event => {
            let target = event.target,
              pendingContinue = readOracleCloudPendingAutofill(),
              isPendingFresh = pendingContinue && Date.now() - pendingContinue.startedAt <= ORACLECLOUD_PENDING_AUTOFILL_TTL_MS;
            if (!hasClickedAutoFill && !isPendingFresh || !(target instanceof HTMLElement)) return;
            let button = target.closest(ORACLECLOUD_BUTTON_SELECTOR);
            if (!isOracleCloudNavButton(button)) return;
            let stepState = getOracleCloudStepState();
            saveOracleCloudPendingAutofill(stepState)
          },
            document.addEventListener("click", handleClick, true),
            checkPagination(),
            pollIntervalId = setInterval(() => {
              checkPagination()
            }, 800),
            registerPaginationAdvanceCheck(siteKey, checkPagination)
        },
        () => {
          registerPaginationAdvanceCheck(siteKey, undefined),
            handleClick && document.removeEventListener("click", handleClick, true),
            pollIntervalId && clearInterval(pollIntervalId)
        }
      ]
    },
    adobe: function (handle, hasClickedAutoFill) {
      let mutationObserver, retryTimeoutId;
      let siteKey = "adobe";
      function startObserving() {
        let progressBarList = document.querySelector(".progressbarlist"),
          currentStep = document.querySelector('li[role="button"].slick-current');
        if (progressBarList && currentStep) {
          let steps = Array.from(document.querySelectorAll('.progressbarlist li[role="button"]'));
          if (steps.length > 0 && 0 === pageIndexBySite[siteKey]) {
            let initialIndex = steps.indexOf(currentStep);
            initialIndex >= 0 && (pageIndexBySite[siteKey] = initialIndex)
          }
          (mutationObserver = new MutationObserver(() => {
            let currentStep = document.querySelector('li[role="button"].slick-current');
            if (!currentStep) return;
            let steps = Array.from(document.querySelectorAll('.progressbarlist li[role="button"]')),
              currentIndex = steps.indexOf(currentStep),
              stepCount = steps.length,
              stepTitle = currentStep.getAttribute("atm-value")?.toLowerCase()
                || currentStep.querySelector(".title")?.textContent?.trim().toLowerCase()
                || "";
            if (currentIndex >= 0
              && currentIndex > pageIndexBySite[siteKey]
              && currentIndex < stepCount
              && hasClickedAutoFill
              && "review" !== stepTitle
              && !stepTitle.includes("review")) {
              handle({ delay: 1500, page_number: currentIndex + 1, page_title: stepTitle }),
                pageIndexBySite[siteKey] = currentIndex;
              return
            }
            currentIndex >= 0 && pageIndexBySite[siteKey] < currentIndex && (pageIndexBySite[siteKey] = currentIndex)
          })).observe(
            progressBarList,
            { attributes: true, attributeFilter: ["class"], childList: false, subtree: true }
          )
        } else retryTimeoutId = setTimeout(startObserving, 100)
      }
      return [
        startObserving,
        () => {
          clearTimeout(retryTimeoutId),
            mutationObserver && mutationObserver.disconnect()
        }
      ]
    },
    walmart: function (handle, hasClickedAutoFill) {
      let mutationObserver,
        scheduler,
        pollIntervalId,
        retryTimeoutId;
      let cursor = { key: "", pageNumber: pageIndexBySite.walmart || 1, didInitialSync: false },
        siteKey = "walmart",
        checkPagination = () => {
          cursor = runWalmartPaginationCheck({
            cursor: cursor,
            handle: handle,
            hasClickedAutoFill: hasClickedAutoFill,
            onStepChange: stepState => {
              window.dispatchEvent(new CustomEvent(WALMART_STEP_CHANGE_EVENT, { detail: { state: stepState } }))
            }
          }),
            pageIndexBySite[siteKey] = cursor.pageNumber
        };
      function startObserving() {
        if (!document.body) {
          retryTimeoutId = setTimeout(startObserving, 100);
          return
        }
        checkPagination(),
          registerPaginationAdvanceCheck(siteKey, checkPagination),
          scheduler = (0, _observerScheduler.createSingleFlightScheduler)({
            run: checkPagination,
            schedule: task => setTimeout(task, 100),
            cancel: timeoutId => clearTimeout(timeoutId)
          }),
          (mutationObserver = new MutationObserver(scheduler.schedule)).observe(document.body, {
            attributes: true,
            attributeFilter: ["aria-current", "aria-expanded", "aria-hidden", "class", "data-testid", "disabled", "hidden"],
            childList: true,
            subtree: true
          }),
          pollIntervalId = setInterval(checkPagination, 600)
      }
      return [
        startObserving,
        () => {
          registerPaginationAdvanceCheck(siteKey, undefined),
            retryTimeoutId && clearTimeout(retryTimeoutId),
            pollIntervalId && clearInterval(pollIntervalId),
            mutationObserver && mutationObserver.disconnect(),
            scheduler?.cancel()
        }
      ]
    },
    amazon: function (handle, hasClickedAutoFill) {
      let pollIntervalId;
      let siteKey = "amazon";
      return [
        function () {
          pollIntervalId = setInterval(
            () => {
              let progressMenu = document.querySelector("#my-progress-menu");
              if (!progressMenu) return;
              let formItems = Array.from(progressMenu.querySelectorAll("li.form-list-item")),
                activeItem = formItems.find(item => item.classList.contains("active") || item.classList.contains("next-form"));
              if (!activeItem) return;
              let currentIndex = formItems.indexOf(activeItem),
                itemCount = formItems.length,
                navLink = activeItem.querySelector(".form-link.nav-link"),
                stepTitle = (navLink?.textContent?.trim() || "").toLowerCase();
              if (0 === pageIndexBySite[siteKey] && currentIndex >= 0) {
                pageIndexBySite[siteKey] = currentIndex;
                return
              }
              currentIndex > pageIndexBySite[siteKey]
                && currentIndex < itemCount
                && hasClickedAutoFill
                && !stepTitle.includes("review")
                && !stepTitle.includes("submit")
                ? (handle({ delay: 1500, page_number: currentIndex + 1, page_title: stepTitle }),
                  pageIndexBySite[siteKey] = currentIndex)
                : currentIndex > pageIndexBySite[siteKey] && (pageIndexBySite[siteKey] = currentIndex)
            },
            1e3
          )
        },
        () => pollIntervalId ? clearInterval(pollIntervalId) : undefined
      ]
    },
    apple: function (handle, hasClickedAutoFill) {
      let pollIntervalId;
      let didInitialSync = false, siteKey = "apple";
      return [
        function () {
          pollIntervalId = setInterval(
            () => {
              let progressList = document.querySelector("ol.apply-progress-steps");
              if (!progressList) return;
              let steps = Array.from(progressList.querySelectorAll("li.apply-progress-step"));
              if (0 === steps.length) return;
              let currentStep = steps.find(step => "step" === step.getAttribute("aria-current"));
              if (!currentStep) return;
              let currentIndex = steps.indexOf(currentStep),
                stepCount = steps.length,
                labelSpan = currentStep.querySelector(".apply-progress-label span"),
                stepTitle = labelSpan?.textContent?.trim().toLowerCase() || "";
              if (!didInitialSync && currentIndex >= 0) {
                didInitialSync = true, pageIndexBySite[siteKey] = currentIndex;
                return
              }
              if (currentIndex > pageIndexBySite[siteKey]
                && currentIndex < stepCount - 1
                && hasClickedAutoFill
                && !stepTitle.includes("review")) {
                handle({ delay: 1500, page_number: currentIndex + 1, page_title: stepTitle }),
                  pageIndexBySite[siteKey] = currentIndex;
                return
              }
              pageIndexBySite[siteKey] < currentIndex && (pageIndexBySite[siteKey] = currentIndex)
            },
            1e3
          )
        },
        () => {
          clearInterval(pollIntervalId)
        }
      ]
    },
    google: function (handle, hasClickedAutoFill) {
      let pollIntervalId;
      let lastFormsPage = 0,
        didInitialFormsSync = false,
        didInitialStepperSync = false,
        lastDispatchedIndex = -1,
        siteKey = "google",
        isGoogleForms = () => "docs.google.com" === window.location.hostname && window.location.pathname.startsWith("/forms/"),
        normalizeText = text => (text || "").replace(/\s+/g, " ").trim(),
        getStepperState = () => {
          let selectedTab = Array.from(document.querySelectorAll('div[role="tablist"][aria-label="Application stepper"] button[role="tab"][aria-selected="true"]'))
              .find(tab => {
                let rect = tab.getBoundingClientRect();
                return rect.width > 0 && rect.height > 0
              })
            ?? null;
          if (!selectedTab) return { idx: -1, label: "" };
          let tabList = selectedTab.closest('div[role="tablist"][aria-label="Application stepper"]'),
            tabs = tabList ? Array.from(tabList.querySelectorAll('button[role="tab"]')) : [],
            ariaLabel = selectedTab.getAttribute("aria-label")?.trim() || "",
            stepMatch = ariaLabel.match(/^Step\s*(\d+)\b/i),
            stepIndex = stepMatch ? Number(stepMatch[1]) - 1 : tabs.indexOf(selectedTab),
            stepLabel = normalizeText(selectedTab.querySelector("span.JjWAne")?.textContent || selectedTab.textContent || ariaLabel);
          return { idx: stepIndex, label: stepLabel.toLowerCase() }
        },
        firePageChange = (pageNumber, pageTitle) => {
          pageTitle.includes("review")
            ? handle({ clearOnly: true, page_number: pageNumber, page_title: pageTitle })
            : handle({ delay: 1200, page_number: pageNumber, page_title: pageTitle })
        };
      return [
        function () {
          if (isGoogleForms()) {
            pollIntervalId = setInterval(
              () => {
                let progressElement = document.querySelector(".HZh16d"),
                  progressText = (progressElement?.textContent ?? "").trim(),
                  pageMatch = progressText.match(/\b(\d+)\s*(?:of|\/)\s*(\d+)/i),
                  currentPage = pageMatch
                    ? parseInt(pageMatch[1], 10)
                    : progressText.match(/(\d+)/)?.[1] ? parseInt(progressText.match(/(\d+)/)[1], 10) : 0,
                  totalPages = pageMatch ? parseInt(pageMatch[2], 10) : 0;
                if (!didInitialFormsSync) {
                  lastFormsPage = currentPage, didInitialFormsSync = true;
                  return
                }
                let isLastPage = totalPages > 0 && currentPage >= totalPages;
                currentPage > lastFormsPage && hasClickedAutoFill && currentPage > 0 && !isLastPage
                  ? (handle({
                    delay: 1500,
                    page_number: currentPage,
                    page_title: `forms_page_${currentPage}`
                  }),
                    lastFormsPage = currentPage)
                  : currentPage >= 0 && (lastFormsPage = currentPage)
              },
              800
            );
            return
          }
          let checkStepper = () => {
            let{ idx: stepIndex, label: stepLabel } = getStepperState();
            if (!(stepIndex < 0)) {
              if (didInitialStepperSync) {
                if (stepIndex > pageIndexBySite[siteKey] && hasClickedAutoFill) {
                  let pageTitle = stepLabel || `step_${stepIndex}`;
                  firePageChange(stepIndex, pageTitle),
                    pageIndexBySite[siteKey] = stepIndex
                } else stepIndex >= 0 && (pageIndexBySite[siteKey] = stepIndex)
              } else pageIndexBySite[siteKey] = stepIndex,
                didInitialStepperSync = true;
              stepIndex !== lastDispatchedIndex
                && (lastDispatchedIndex = stepIndex,
                  window.dispatchEvent(new CustomEvent(GOOGLE_STEP_CHANGE_EVENT)))
            }
          };
          checkStepper(), pollIntervalId = setInterval(checkStepper, 500)
        },
        () => {
          pollIntervalId && clearInterval(pollIntervalId)
        }
      ]
    },
    cisco: function (handle, hasClickedAutoFill) {
      let pollIntervalId;
      let siteKey = "cisco",
        lastDispatchedStep = -1,
        getStepFromUrl = () => {
          let url = new URL(window.location.href),
            stepNumber = Number(url.searchParams.get("step") || "0"),
            stepName = (url.searchParams.get("stepname") || "").trim();
          return {
            index: Number.isFinite(stepNumber) ? stepNumber : 0,
            title: stepName || `step-${stepNumber || 0}`
          }
        };
      return [
        function () {
          pollIntervalId = setInterval(
            () => {
              let{ index: stepIndex, title: stepTitle } = getStepFromUrl();
              if (!(stepIndex <= 0)) {
                if (0 === pageIndexBySite[siteKey]) {
                  pageIndexBySite[siteKey] = stepIndex,
                    lastDispatchedStep = stepIndex;
                  return
                }
                if (stepIndex > pageIndexBySite[siteKey] && stepIndex <= 10 && hasClickedAutoFill) {
                  handle({ delay: 1200, page_number: stepIndex, page_title: stepTitle }),
                    pageIndexBySite[siteKey] = stepIndex;
                  return
                }
                if (stepIndex < pageIndexBySite[siteKey]
                  ? pageIndexBySite[siteKey] = stepIndex
                  : stepIndex > pageIndexBySite[siteKey] && (pageIndexBySite[siteKey] = stepIndex),
                  stepIndex !== lastDispatchedStep) {
                  let isNavigatingBack = lastDispatchedStep >= 0 && stepIndex < lastDispatchedStep;
                  lastDispatchedStep = stepIndex,
                    window.dispatchEvent(new CustomEvent(CISCO_STEP_CHANGE_EVENT)),
                    isNavigatingBack && setTimeout(() => {
                      window.dispatchEvent(new CustomEvent(CISCO_STEP_CHANGE_EVENT))
                    }, 400)
                }
              }
            },
            500
          )
        },
        () => {
          clearInterval(pollIntervalId)
        }
      ]
    },
    isolved: function (handle, hasClickedAutoFill) {
      return (0, _pagination2.observeIsolvedPagination)(handle, hasClickedAutoFill)
    },
    successfactors: function (handle, hasClickedAutoFill) {
      let pollIntervalId;
      let siteKey = "successfactors",
        pageStateStorageKey = "successfactors_last_page_state",
        clickListenerTarget = document,
        handleNextClick = event => {
          if (!hasClickedAutoFill || !(event.target instanceof Element)) return;
          let nextButton = event.target.closest('button[title="Next"][name="Next"][type="button"]');
          !nextButton
            || nextButton.matches(":disabled")
            || "true" === nextButton.getAttribute("aria-disabled")
            || markSuccessFactorsContinueAutofillPending()
        },
        parseLegacyPageState = legacyKey => "page_one" === legacyKey
          ? { key: "profile", pageNumber: 1, didInitialSync: true }
          : "page_two" === legacyKey
            ? { key: "questions", pageNumber: 2, didInitialSync: true }
            : {
              key: legacyKey,
              pageNumber: pageIndexBySite[siteKey] || 1,
              didInitialSync: true
            },
        loadPageState = () => {
          try {
            let storedValue = sessionStorage.getItem(pageStateStorageKey);
            if (!storedValue) return { key: "", pageNumber: pageIndexBySite[siteKey] || 1, didInitialSync: false };
            try {
              let parsedState = JSON.parse(storedValue);
              if (parsedState && "string" == typeof parsedState.key && "number" == typeof parsedState.pageNumber)
                return {
                  key: parsedState.key,
                  pageNumber: parsedState.pageNumber,
                  didInitialSync: !!parsedState.didInitialSync
                }
            } catch {}
            return parseLegacyPageState(storedValue)
          } catch {
            return { key: "", pageNumber: pageIndexBySite[siteKey] || 1, didInitialSync: false }
          }
        },
        savePageState = cursor => {
          try {
            sessionStorage.setItem(pageStateStorageKey, JSON.stringify(cursor))
          } catch (error) {
            console.error("[SuccessFactors] Failed to save page state:", error)
          }
        };
      return [
        function () {
          let checkPagination = () => {
            let cursor = loadPageState(),
              hasPendingContinueAutofill = hasSuccessFactorsPendingContinueAutofill(cursor.key),
              nextCursor = runSuccessFactorsPaginationCheck({
                cursor: cursor,
                getState: () => getSuccessFactorsStepState(),
                handle: handle,
                hasPendingContinueAutofill: hasPendingContinueAutofill
              });
            if (nextCursor.key !== cursor.key
              || nextCursor.pageNumber !== cursor.pageNumber
              || nextCursor.didInitialSync !== cursor.didInitialSync) {
              let didStepChange = cursor.didInitialSync && !!cursor.key && nextCursor.key !== cursor.key;
              pageIndexBySite[siteKey] = nextCursor.pageNumber,
                savePageState(nextCursor),
                hasPendingContinueAutofill && didStepChange && clearSuccessFactorsPendingContinueAutofill()
            }
          };
          clickListenerTarget.addEventListener("click", handleNextClick, true),
            checkPagination(),
            pollIntervalId = setInterval(checkPagination, 1e3)
        },
        () => {
          pollIntervalId && clearInterval(pollIntervalId),
            clickListenerTarget.removeEventListener("click", handleNextClick, true)
        }
      ]
    }
  }
