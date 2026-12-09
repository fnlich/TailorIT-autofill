import { observeZohoPagination } from "../sites/zohorecruit/pagination";
import { isOracleAlreadyAppliedPage } from "../sites/oraclecloud/application-state";
import { observeIsolvedPagination } from "../sites/isolved/pagination";
import { isOracleJobDetailPath, isOracleEmailGatePath, isOracleApplyPath } from "../sites/oraclecloud/url";
import { getElementIndex } from "./dom";
import { createSingleFlightScheduler } from "./observer-scheduler";
import { getFirstOrderedNode } from "./xpath";
import { paginationObserver } from "../sites/myworkday/rules-contract";
import { WALMART_FORM_CONTROL_SELECTOR, WALMART_STEP_CONTAINER_SELECTOR, WALMART_DIALOG_SELECTOR, JACOBS_NAV_BUTTON_SELECTOR, PAGINATION_AUTOFILL_START_DELAY_MS, RIPPLEHIRE_ADVANCE_BUTTON_SELECTOR, TALEO_CWS_V2_NEXT_BUTTON_SELECTOR, TALEO_CLASSIC_SAVE_AND_CONTINUE_SELECTOR, SUCCESSFACTORS_PENDING_CONTINUE_AUTOFILL_KEY, SUCCESSFACTORS_PENDING_CONTINUE_TTL_MS, ADP_MYJOBS_PENDING_CONTINUE_KEY, ADP_MYJOBS_PENDING_CONTINUE_TTL_MS, RIPPLEHIRE_PENDING_CONTINUE_KEY, RIPPLEHIRE_PENDING_CONTINUE_TTL_MS, ADP_WORKFORCENOW_RECAPTCHA_CONTINUE_BUTTON_ID, ADP_WORKFORCENOW_RECAPTCHA_CONTINUE_BUTTON_SELECTOR, JACOBS_SAVE_BUTTON_SELECTOR, JOBVITE_ADVANCE_BUTTON_SELECTOR, DAYFORCE_ADVANCE_BUTTON_SELECTOR, DAYFORCE_SUBMIT_BUTTON_SELECTOR, SMARTRECRUITERS_ADVANCE_BUTTON_SELECTOR, SMARTRECRUITERS_PREPARE_ADVANCE_SOURCE, ADP_MYJOBS_ADVANCE_BUTTON_SELECTOR, PAYCOMONLINE_ADVANCE_BUTTON_SELECTOR, JOBDIVA_ADVANCE_BUTTON_SELECTOR, ORACLE_CLOUD_APPLY_SECTION_INDEX_BASE, JACOBS_STEP_LIST_SELECTOR, JACOBS_STEP_ITEM_SELECTOR, JACOBS_STEP_TITLE_SELECTOR, JACOBS_PENDING_AUTOFILL_KEY, JACOBS_PENDING_AUTOFILL_TTL_MS, WALMART_TERMINAL_STEP_PATTERN, WALMART_KEY_SEPARATOR, WALMART_ENTRY_EDITOR_DIALOG_PATTERN, DAYFORCE_APPLICATION_ROOT_SELECTOR, DAYFORCE_STEPPER_SELECTOR, DAYFORCE_STEP_ITEM_SELECTOR, DAYFORCE_ACTIVE_STEP_SELECTOR, DAYFORCE_STEP_TITLE_SELECTOR, DAYFORCE_SECTION_STEPS, ORACLECLOUD_PENDING_AUTOFILL_KEY, ORACLECLOUD_PENDING_AUTOFILL_TTL_MS, ORACLECLOUD_BUTTON_SELECTOR, GOOGLE_STEP_CHANGE_EVENT, CISCO_STEP_CHANGE_EVENT, MYWORKDAY_STEP_CHANGE_EVENT, JACOBS_STEP_CHANGE_EVENT, WALMART_STEP_CHANGE_EVENT, ORACLE_CLOUD_CONTINUE_EVENT, CLAIM_ATTRIBUTE, FILLABLE_SELECTOR, ICIMS_SITE_NAME, PAYLOCITY_SITE_NAME, HRMDIRECT_SITE_NAME, TESLA_SITE_NAME, JOBVITE_SITE_NAME, DEBOUNCE_MS, SMARTRECRUITERS_SITE_NAME, TRANSITION_DEBOUNCE_MS, PENDING_ADVANCE_TIMEOUT_MS, PHENOM_SITE_NAME, ADP_MY_JOBS_SITE_KEY, FIRE_COOLDOWN_MS, PENDING_TIMEOUT_MS, MAX_FORM_WAIT_MS, PAYCOMONLINE_SITE_KEY, ADP_RECRUITING_SITE_KEY, BRASSRING_SITE_KEY, ORACLECLOUD_SITE_KEY, AMAZON_SITE_KEY, APPLE_SITE_KEY, GOOGLE_SITE_KEY, CISCO_SITE_KEY, SUCCESSFACTORS_SITE_KEY, PAGE_STATE_STORAGE_KEY } from "../constants/core";
let hrmdirectObserverState;
const paginationAdvanceChecks = {};
export { PAGINATION_AUTOFILL_START_DELAY_MS };
export { RIPPLEHIRE_ADVANCE_BUTTON_SELECTOR };
export { TALEO_CWS_V2_NEXT_BUTTON_SELECTOR };
export { TALEO_CLASSIC_SAVE_AND_CONTINUE_SELECTOR };
export function resolvePaginationAutofillStartDelay(extraDelayMs) {
  return PAGINATION_AUTOFILL_START_DELAY_MS + (extraDelayMs ?? 0);
}
export function getHrmdirectStepState(root = document) {
  const progressHolder = root.querySelector(".form-progress-holder");
  if (progressHolder) {
    const stepItems = Array.from(progressHolder.querySelectorAll("li"));
    const activeStep = stepItems.find(item => item.classList.contains("active"));
    if (!activeStep) return null;
    const pageClassName = (activeStep.getAttribute("class") || "").split(/\s+/).find(className => /^page-\d+$/.test(className));
    const stepIndex = pageClassName ? Number(pageClassName.slice(5)) + 1 : stepItems.indexOf(activeStep) + 1;
    return stepIndex > 0 && stepIndex <= stepItems.length ? {
      index: stepIndex,
      total: stepItems.length,
      ...(activeStep.classList.contains("breadcrumbs-prescreen") ? {
        isPrescreen: true
      } : {})
    } : null;
  }
  return root.querySelector("form#personal-info-form") ? {
    index: 0,
    total: 0
  } : null;
}
export function runHrmdirectPaginationCheck({
  cursor,
  state,
  handle,
  hasClickedAutoFill
}) {
  if (!state) return cursor;
  const nextCursor = {
    didInitialSync: true,
    index: state.index,
    ...(state.isPrescreen ? {
      isPrescreen: true
    } : {})
  };
  if (!cursor.didInitialSync) return nextCursor;
  const isLeavingPrescreen = cursor.isPrescreen === true && state.index === 0 && state.total === 0;
  if ((state.index > cursor.index && state.index <= state.total || isLeavingPrescreen) && hasClickedAutoFill) handle({
    delay: 1000,
    page_number: state.index
  });
  return nextCursor;
}
function normalizeTaleoText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase();
}
function parseTaleoStepNumber(stepId) {
  const stepMatch = (stepId || "").match(/step-(\d+)/i);
  const stepNumber = Number(stepMatch?.[1]);
  return Number.isInteger(stepNumber) && stepNumber > 0 ? stepNumber : null;
}
function isTaleoTerminalStep({
  index,
  total,
  title
}) {
  return index >= total || /\b(review|submit|complete|confirmation|finish)\b/i.test(title);
}
export function getTaleoStepState(root = document) {
  const activeStep = root.querySelector('.oracletaleocwsv2-step.oracletaleocwsv2-active[id^="step-"]');
  const stepId = activeStep?.getAttribute("id") || activeStep?.id || "";
  const stepIndex = parseTaleoStepNumber(stepId);
  const totalSteps = Number(root.querySelector(".oracletaleocwsv2-total-steps")?.textContent?.trim());
  if (!activeStep || stepIndex === null || !Number.isInteger(totalSteps) || totalSteps < 1) return null;
  const stepTitle = normalizeTaleoText(activeStep.querySelector(".oracletaleocwsv2-step-title .title")?.textContent || activeStep.querySelector<HTMLInputElement>('input[name="embeddedPageStepTitle"]')?.value || activeStep.textContent);
  return {
    id: stepId,
    index: stepIndex,
    total: totalSteps,
    title: stepTitle,
    isTerminal: isTaleoTerminalStep({
      index: stepIndex,
      total: totalSteps,
      title: stepTitle
    })
  };
}
export function runTaleoPaginationCheck({
  cursor,
  state,
  handle,
  hasClickedAutoFill
}) {
  if (!state) return cursor;
  const nextCursor = {
    id: state.id,
    index: state.index,
    didInitialSync: true
  };
  if (cursor.didInitialSync && state.id !== cursor.id && !(state.index <= cursor.index) && hasClickedAutoFill) handle(state.isTerminal ? {
    clearOnly: true,
    page_number: state.index,
    page_title: state.title
  } : {
    page_number: state.index,
    page_title: state.title
  });
  return nextCursor;
}
export function getRipplehireStepState(root: ParentNode = document) {
  const advanceButton = root.querySelector(RIPPLEHIRE_ADVANCE_BUTTON_SELECTOR);
  const buttonText = (advanceButton?.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
  return buttonText === "continue" ? "duplicate_check" : buttonText === "submit application" ? "application_form" : null;
}
export function runRipplehirePaginationCheck({
  hasSeenContinue,
  hasPendingContinue = false,
  state,
  handle,
  hasClickedAutoFill
}) {
  return state === "duplicate_check" || (state === "application_form" && (hasSeenContinue || hasPendingContinue) ? (hasClickedAutoFill && handle({
    clearOnly: false,
    page_number: 2,
    page_title: "application_form"
  }), false) : hasSeenContinue);
}
export function shouldRegisterPaginationObserver({
  siteName,
  automaticallyTurnPage,
  hasObserver
}) {
  return hasObserver && (automaticallyTurnPage !== "Manually" || siteName === "ripplehire");
}
export { SUCCESSFACTORS_PENDING_CONTINUE_AUTOFILL_KEY };
export function registerPaginationAdvanceCheck(siteName, advanceCheck) {
  paginationAdvanceChecks[siteName] = advanceCheck;
}
export function getPaginationAdvanceCheck(siteName) {
  return paginationAdvanceChecks[siteName];
}
function getSessionStorage() {
  try {
    if (typeof sessionStorage === "undefined") return null;
    return sessionStorage;
  } catch {
    return null;
  }
}
function saveAdpMyJobsPendingContinue(stepState, startedAt = Date.now()) {
  if (!stepState.formFingerprint) return;
  const storage = getSessionStorage();
  if (storage) try {
    storage.setItem(ADP_MYJOBS_PENDING_CONTINUE_KEY, JSON.stringify({
      formFingerprint: stepState.formFingerprint,
      startedAt
    }));
  } catch {}
}
function readAdpMyJobsPendingContinue(now = Date.now()) {
  const storage = getSessionStorage();
  if (!storage) return null;
  try {
    const pendingContinue = JSON.parse(storage.getItem(ADP_MYJOBS_PENDING_CONTINUE_KEY) || "null");
    if (!pendingContinue?.formFingerprint || !Number.isFinite(pendingContinue.startedAt) || now - pendingContinue.startedAt > ADP_MYJOBS_PENDING_CONTINUE_TTL_MS) {
      storage.removeItem(ADP_MYJOBS_PENDING_CONTINUE_KEY);
      return null;
    }
    return pendingContinue;
  } catch {
    return null;
  }
}
function clearAdpMyJobsPendingContinue() {
  const storage = getSessionStorage();
  if (storage) try {
    storage.removeItem(ADP_MYJOBS_PENDING_CONTINUE_KEY);
  } catch {}
}
function getPendingContinueScope(siteName) {
  try {
    const currentUrl = new URL(window.location.href);
    const jobId = siteName === "ripplehire" ? /^#(?:detail|apply)\/job\/(\d+)(?:[/?&]|$)/.exec(currentUrl.hash)?.[1] || currentUrl.searchParams.get("jobId") || currentUrl.searchParams.get("job_id") : currentUrl.searchParams.get("career_job_req_id") || document.querySelector<HTMLInputElement>('input[name="career_job_req_id"], input#career_job_req_id')?.value;
    return jobId ? `${siteName}|${currentUrl.origin}${currentUrl.pathname}|${currentUrl.searchParams.get("company") || ""}|${jobId}` : "";
  } catch {
    return "";
  }
}
function savePendingContinue(storageKey, siteName, startedAt, fromStepKey?) {
  const storage = getSessionStorage();
  const scope = getPendingContinueScope(siteName);
  if (storage && scope) try {
    storage.setItem(storageKey, JSON.stringify({
      scope,
      startedAt,
      ...(fromStepKey ? {
        fromStepKey
      } : {})
    }));
  } catch {}
}
function hasPendingContinue(storageKey, siteName, ttlMs, now) {
  const storage = getSessionStorage();
  if (!storage) return false;
  try {
    const pendingContinue = JSON.parse(storage.getItem(storageKey) || "null");
    const currentScope = getPendingContinueScope(siteName);
    if (!currentScope || pendingContinue?.scope !== currentScope || !Number.isFinite(pendingContinue.startedAt) || now < pendingContinue.startedAt || now - pendingContinue.startedAt > ttlMs) {
      storage.removeItem(storageKey);
      return false;
    }
    return true;
  } catch {
    try {
      storage.removeItem(storageKey);
    } catch {}
    return false;
  }
}
function markRipplehireContinuePending(startedAt = Date.now()) {
  savePendingContinue(RIPPLEHIRE_PENDING_CONTINUE_KEY, "ripplehire", startedAt);
}
function hasRipplehirePendingContinue(now = Date.now()) {
  return hasPendingContinue(RIPPLEHIRE_PENDING_CONTINUE_KEY, "ripplehire", RIPPLEHIRE_PENDING_CONTINUE_TTL_MS, now);
}
function clearRipplehirePendingContinue() {
  const storage = getSessionStorage();
  if (storage) try {
    storage.removeItem(RIPPLEHIRE_PENDING_CONTINUE_KEY);
  } catch {}
}
export function markSuccessFactorsContinueAutofillPending(startedAt = Date.now()) {
  const stepState = getSuccessFactorsStepState();
  if (stepState) savePendingContinue(SUCCESSFACTORS_PENDING_CONTINUE_AUTOFILL_KEY, "successfactors", startedAt, stepState.key);
}
function hasSuccessFactorsPendingContinueAutofill(currentStepKey, now = Date.now()) {
  if (!hasPendingContinue(SUCCESSFACTORS_PENDING_CONTINUE_AUTOFILL_KEY, "successfactors", SUCCESSFACTORS_PENDING_CONTINUE_TTL_MS, now)) return false;
  try {
    const pendingContinue = JSON.parse(getSessionStorage()?.getItem(SUCCESSFACTORS_PENDING_CONTINUE_AUTOFILL_KEY) || "null");
    if (currentStepKey && pendingContinue?.fromStepKey === currentStepKey) {
      const pageLoadedAt = globalThis.performance?.timeOrigin || 0;
      if (getSuccessFactorsStepState()?.key === currentStepKey && pendingContinue.startedAt < pageLoadedAt) {
        clearSuccessFactorsPendingContinueAutofill();
        return false;
      }
      return true;
    }
  } catch {}
  clearSuccessFactorsPendingContinueAutofill();
  return false;
}
function clearSuccessFactorsPendingContinueAutofill() {
  const storage = getSessionStorage();
  if (storage) try {
    storage.removeItem(SUCCESSFACTORS_PENDING_CONTINUE_AUTOFILL_KEY);
  } catch {}
}
export { ADP_WORKFORCENOW_RECAPTCHA_CONTINUE_BUTTON_ID };
export { ADP_WORKFORCENOW_RECAPTCHA_CONTINUE_BUTTON_SELECTOR };
export function claimIcimsContinuationStep(stepElement, step) {
  const existingClaim = stepElement.getAttribute(CLAIM_ATTRIBUTE);
  const stepClaim = JSON.stringify([step.index, step.title]);
  return existingClaim === "pending" ? (stepElement.setAttribute(CLAIM_ATTRIBUTE, stepClaim), true) : existingClaim === stepClaim;
}
export { JACOBS_SAVE_BUTTON_SELECTOR };
export { JACOBS_NAV_BUTTON_SELECTOR };
export { JOBVITE_ADVANCE_BUTTON_SELECTOR };
export { DAYFORCE_ADVANCE_BUTTON_SELECTOR };
export { DAYFORCE_SUBMIT_BUTTON_SELECTOR };
export { SMARTRECRUITERS_ADVANCE_BUTTON_SELECTOR };
export { SMARTRECRUITERS_PREPARE_ADVANCE_SOURCE };
export { ADP_MYJOBS_ADVANCE_BUTTON_SELECTOR };
export { PAYCOMONLINE_ADVANCE_BUTTON_SELECTOR };
export { JOBDIVA_ADVANCE_BUTTON_SELECTOR };
export function isJobviteConsentAcceptButton(button) {
  if (!(button instanceof HTMLElement)) return false;
  const buttonText = (button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").toLowerCase();
  if (buttonText !== "i accept") return false;
  const consentContainer = button.closest('div[ng-if="showAcceptReject"]');
  const hasPolicyInput = !!consentContainer?.querySelector('input[name="policyIds"]');
  return !!consentContainer && hasPolicyInput;
}
export function isDayforceContinueButton(button) {
  if (!(button instanceof HTMLElement)) return false;
  const buttonText = (button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").toLowerCase();
  return buttonText === "next" || buttonText.includes("continue");
}
export function isAdpMyJobsAdvanceButton(button) {
  if (!(button instanceof HTMLElement)) return false;
  const buttonText = (button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").toLowerCase();
  return buttonText === "continue" || buttonText === "next" || buttonText === "submit" || buttonText === "apply" || buttonText.includes("continue") || buttonText.includes("submit application");
}
export function isAdpMyJobsContinueButton(button) {
  if (!isAdpMyJobsAdvanceButton(button)) return false;
  const buttonText = (button?.textContent || button?.getAttribute("value") || button?.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").toLowerCase();
  return buttonText === "continue" || buttonText === "next" || buttonText.includes("continue");
}
export function isPaycomOnlineAdvanceButton(button) {
  if (!(button instanceof HTMLElement)) return false;
  const buttonText = (button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").toLowerCase();
  return !(!buttonText || buttonText === "cancel" || buttonText === "back" || buttonText === "previous" || buttonText.includes("save for later") || buttonText.includes("finish later")) && (buttonText === "next" || buttonText === "continue" || buttonText === "submit" || buttonText === "apply" || buttonText.includes("next") || buttonText.includes("continue") || buttonText.includes("submit application") || buttonText.includes("sign and submit"));
}
export function isPaycomOnlineContinueButton(button) {
  if (!isPaycomOnlineAdvanceButton(button)) return false;
  const buttonText = (button?.textContent || button?.getAttribute("value") || button?.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").toLowerCase();
  return buttonText === "next" || buttonText === "continue" || buttonText.includes("continue");
}
export function isSmartRecruitersAdvanceButton(button) {
  if (!(button instanceof HTMLElement)) return false;
  const buttonText = (button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").toLowerCase();
  return buttonText === "next" || buttonText === "continue" || buttonText === "submit" || buttonText === "apply" || buttonText.includes("continue") || buttonText.includes("submit");
}
export function isJobdivaAdvanceButton(button) {
  if (!(button instanceof HTMLElement)) return false;
  const buttonText = (button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").toLowerCase();
  return !!buttonText && buttonText !== "back" && buttonText !== "cancel" && (buttonText === "next" || buttonText === "continue" || buttonText === "submit" || buttonText === "apply" || buttonText === "save" || buttonText.includes("next") || buttonText.includes("continue") || buttonText.includes("submit"));
}
export function isSmartRecruitersTerminalStep(stepState) {
  if (!stepState || stepState.isScreening) return false;
  const stepTitle = stepState.title.trim().toLowerCase();
  return stepState.isTerminal || stepTitle.includes("review") || stepTitle.includes("submit") || stepTitle.includes("confirmation") || stepTitle.includes("thank you");
}
export function runSmartRecruitersPaginationCheck({
  currentIndex,
  getState,
  handle,
  hasClickedAutoFill
}) {
  const stepState = getState();
  if (!stepState) return currentIndex;
  const nextIndex = currentIndex + 1;
  if (hasClickedAutoFill && !isSmartRecruitersTerminalStep(stepState)) handle({
    delay: 1500,
    page_number: nextIndex,
    page_title: stepState.title || "smartrecruiters_next_page"
  });
  return nextIndex;
}
function normalizeSuccessFactorsText(text) {
  return (text || "").trim().replace(/\s+/g, " ").toLowerCase();
}
function getSuccessFactorsElementText(element) {
  return normalizeSuccessFactorsText(element?.textContent);
}
function getSuccessFactorsInputValue(root, selector) {
  const input = root.querySelector(selector);
  return normalizeSuccessFactorsText(input?.value ?? input?.getAttribute("value"));
}
function getSuccessFactorsSectionSignature(root) {
  const seenTitles = new Set();
  const sectionTitles = [];
  const sectionTitleElements = Array.from(root.querySelectorAll(".templateSectionTitle"));
  for (const sectionTitleElement of sectionTitleElements) {
    const sectionTitle = getSuccessFactorsElementText(sectionTitleElement);
    if (!(!sectionTitle || seenTitles.has(sectionTitle)) && (seenTitles.add(sectionTitle), sectionTitles.push(sectionTitle), sectionTitles.length >= 8)) break;
  }
  return sectionTitles.join("|");
}
export function getSuccessFactorsStepState({
  document: sourceDocument,
  href = typeof window === "undefined" ? "" : window.location.href
}: Record<string, any> = {}) {
  const root = sourceDocument ?? (typeof document === "undefined" ? null : document);
  if (!root) return null;
  if (root.querySelector(".profileUpperLayout")) return {
    key: "profile",
    title: "candidate_profile"
  };
  const pageTitle = getSuccessFactorsElementText(root.querySelector("#candidateProfileTitle") ?? root.querySelector("h1"));
  const sectionSignature = getSuccessFactorsSectionSignature(root);
  if (root.querySelector("#questions")) return {
    key: ["questions", pageTitle || href, sectionSignature].filter(Boolean).join(":"),
    title: sectionSignature ? `questions ${sectionSignature}` : "questions_eeo"
  };
  const careerNamespace = getSuccessFactorsInputValue(root, 'input[name="career_ns"], input#career_ns');
  const jobReqId = getSuccessFactorsInputValue(root, 'input[name="career_job_req_id"], input#career_job_req_id');
  const careerForm = root.querySelector("form#careerform");
  const hasApplicationFormSection = sectionSignature.split("|").includes("application form");
  if (careerForm && (careerNamespace === "job_application" || hasApplicationFormSection)) {
    const applicationTitle = [pageTitle, "application form"].filter(Boolean).join(" ");
    return {
      key: ["job_application", jobReqId || "unknown", pageTitle || href, sectionSignature || "application form"].join(":"),
      title: applicationTitle || "application form"
    };
  }
  return null;
}
export function runSuccessFactorsPaginationCheck({
  cursor,
  getState,
  handle,
  hasPendingContinueAutofill
}) {
  const stepState = getState();
  if (!stepState) return cursor;
  if (!cursor.didInitialSync || !cursor.key) return {
    key: stepState.key,
    pageNumber: cursor.pageNumber || 1,
    didInitialSync: true
  };
  if (stepState.key === cursor.key) return cursor;
  const nextPageNumber = cursor.pageNumber + 1;
  if (hasPendingContinueAutofill && stepState.key !== "profile") handle({
    delay: 2000,
    page_number: nextPageNumber,
    page_title: stepState.title || "successfactors_next_page"
  });
  return {
    key: stepState.key,
    pageNumber: nextPageNumber,
    didInitialSync: true
  };
}
const isMyWorkdayExperienceStepTitle = title => paginationObserver.experienceStepTitleKeywords().some(keyword => title.includes(keyword));
const isMyWorkdayMyInformationStepTitle = title => paginationObserver.myInformationStepTitleKeywords().some(keyword => title.includes(keyword));
function collapseWhitespace(text) {
  return (text || "").replace(/\s+/g, " ").trim();
}
function normalizeLowerText(text) {
  return collapseWhitespace(text).toLowerCase();
}
export function getAdpWorkforceNowStepIndex(root = document) {
  const headerItems = Array.from(root.querySelectorAll(".mdf-segmented-wizard-header-item"));
  const currentItems = headerItems.filter(headerItem => headerItem.getAttribute("aria-current") === "true" || headerItem.classList.contains("mdf-segmented-wizard-header-current-item"));
  return currentItems.length === 1 ? headerItems.indexOf(currentItems[0]) : null;
}
function isElementVisible(element) {
  if (!element) return false;
  const htmlElement = element;
  if (htmlElement.hidden || element.getAttribute("aria-hidden") === "true") return false;
  if (typeof window !== "undefined" && window.getComputedStyle) {
    const computedStyle = window.getComputedStyle(element);
    if (computedStyle.display === "none" || computedStyle.visibility === "hidden") return false;
  }
  if (typeof htmlElement.getBoundingClientRect === "function") {
    const rect = htmlElement.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return false;
  }
  return true;
}
function isVisibleNonProgressControl(control) {
  return !(!isElementVisible(control) || control.closest(paginationObserver.progressBarCss()));
}
function getRootBodyText(root) {
  return normalizeLowerText(root.body?.innerText || root.body?.textContent || root.innerText || root.textContent);
}
function matchesMyWorkdayStepBody(bodyText, step) {
  return !step || !bodyText || (isMyWorkdayExperienceStepTitle(step.title) ? paginationObserver.experienceStepBodyPattern().test(bodyText) : !isMyWorkdayMyInformationStepTitle(step.title) || paginationObserver.myInformationStepBodyPattern().test(bodyText));
}
function resolveMyWorkdayReadyRoot(root, step) {
  const readyRootAutomationIds = paginationObserver.applyFlowReadyRootAutomationIds();
  const candidateRoots = Array.from(root.querySelectorAll(paginationObserver.applyFlowReadyRootCss()) || []).filter(candidate => {
    const automationId = candidate.getAttribute?.("data-automation-id");
    return typeof candidate.querySelectorAll === "function" && readyRootAutomationIds.includes(automationId ?? "");
  });
  if (candidateRoots.length === 0) return root;
  const visibleRoots = candidateRoots.filter(isElementVisible);
  const roots = visibleRoots.length > 0 ? visibleRoots : candidateRoots;
  const stepTitle = normalizeLowerText(step?.title);
  if (stepTitle) {
    const matchingRoot = roots.find(candidateRoot => getRootBodyText(candidateRoot).includes(stepTitle));
    if (matchingRoot) return matchingRoot;
  }
  return roots[roots.length - 1] || root;
}
function logMyWorkdayAutofillDebug(label, details) {
  try {
    console.debug(`[MyWorkday][autofill-debug] ${label} ${JSON.stringify(details)}`);
  } catch {}
}
export function isMyWorkdayAutofillPageReady(root = document, stepState) {
  const applyFlowRoot = resolveMyWorkdayReadyRoot(root, stepState);
  const hasFillableControl = Array.from(applyFlowRoot.querySelectorAll(paginationObserver.pageReadyFillableControlCss())).some(isVisibleNonProgressControl);
  const isExperienceStep = !!stepState && isMyWorkdayExperienceStepTitle(stepState.title);
  const hasExperienceControl = isExperienceStep && Array.from(applyFlowRoot.querySelectorAll(paginationObserver.pageReadyExperienceControlCss())).some(isVisibleNonProgressControl);
  return (!!hasFillableControl || !!hasExperienceControl) && matchesMyWorkdayStepBody(getRootBodyText(applyFlowRoot), stepState);
}
function isEntryEditorDialog(dialog) {
  return !!(dialog && isElementVisible(dialog)) && WALMART_ENTRY_EDITOR_DIALOG_PATTERN.test(collapseWhitespace(dialog.textContent));
}
function hasEntryEditorDialog(root) {
  return Array.from(root.querySelectorAll(WALMART_DIALOG_SELECTOR)).some(isEntryEditorDialog);
}
function isInsideEntryEditorDialog(element) {
  const dialog = element.closest?.(WALMART_DIALOG_SELECTOR);
  return isEntryEditorDialog(dialog);
}
function isSearchOrNavigationControl(control) {
  if (control.closest('[role="search"], [role="navigation"], header, footer, nav')) return true;
  const inputControl = control;
  return [inputControl.type, control.getAttribute("aria-label"), control.getAttribute("placeholder"), control.getAttribute("name"), control.id].map(normalizeLowerText).some(attributeText => attributeText.includes("search") || attributeText.includes("keyword") || attributeText.includes("team"));
}
function getExplicitLabelText(control, root) {
  if (!control.id) return "";
  const escapedId = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(control.id) : control.id.replace(/["\\]/g, "\\$&");
  const label = root.querySelector(`label[for="${escapedId}"]`);
  return collapseWhitespace(label?.textContent);
}
function getNearbyLabelText(control) {
  const wrappingLabel = control.closest("label");
  if (wrappingLabel?.textContent) return collapseWhitespace(wrappingLabel.textContent);
  const fieldContainer = control.closest('[data-testid*="field" i], [data-testid*="question" i], [class*="field" i], [class*="question" i], .form-group, fieldset, div');
  const containerLabel = fieldContainer?.querySelector("label, legend, [data-testid*='label' i], [class*='label' i]");
  return collapseWhitespace(containerLabel?.textContent);
}
function getControlLabel(control, root) {
  return getExplicitLabelText(control, root) || getNearbyLabelText(control) || collapseWhitespace(control.getAttribute("aria-label")) || collapseWhitespace(control.getAttribute("placeholder")) || collapseWhitespace(control.getAttribute("name")) || collapseWhitespace(control.id);
}
export function getMyWorkdayStepState(root = document) {
  const activeStep = root.querySelector(paginationObserver.progressActiveStepCss());
  if (!activeStep) return null;
  const [stepIndex, stepCount] = getElementIndex(activeStep);
  if (stepIndex < 0 || stepCount <= 0) return null;
  const stepLabel = root.querySelector(paginationObserver.progressActiveStepLabelCss()) || activeStep.querySelector("label:last-of-type");
  const stepTitle = (stepLabel?.textContent || activeStep.textContent || "").trim().toLowerCase();
  return {
    index: stepIndex,
    total: stepCount,
    title: stepTitle
  };
}
export function getMyWorkdayFillStepKey(root = typeof document === "undefined" ? undefined : document) {
  if (!root?.querySelector) return;
  const stepState = getMyWorkdayStepState(root);
  if (!stepState) return;
  const normalizedTitle = stepState.title.replace(/^current step\s+\d+\s+of\s+\d+\s*/i, "").replace(/\s+/g, " ").trim();
  return `${stepState.index}:${normalizedTitle}`;
}
export function captureMyWorkdayFillStep(root?) {
  const stepKey = getMyWorkdayFillStepKey(root);
  if (!stepKey) return;
  let hasStepChanged = false;
  return {
    key: stepKey,
    isCurrent() {
      const currentStepKey = getMyWorkdayFillStepKey(root);
      if (currentStepKey && currentStepKey !== stepKey) hasStepChanged = true;
      return !hasStepChanged;
    }
  };
}
export function getJacobsStepState(root = document) {
  const normalizeText = text => (text || "").replace(/\s+/g, " ").trim().toLowerCase();
  const stepList = root.querySelector(JACOBS_STEP_LIST_SELECTOR);
  if (!stepList) return null;
  const stepItems = Array.from(stepList.querySelectorAll(JACOBS_STEP_ITEM_SELECTOR));
  if (stepItems.length === 0) return null;
  const getStepTitle = stepItem => {
    const titleElement = stepItem.querySelector(JACOBS_STEP_TITLE_SELECTOR);
    return normalizeText(titleElement?.textContent || stepItem.textContent);
  };
  const currentSteps = stepItems.filter(item => item.classList.contains("list__item--current") || !!item.querySelector('progress[aria-current="step"]'));
  const activeStep = currentSteps.find(currentItem => getStepTitle(currentItem).includes("submit")) || currentSteps[currentSteps.length - 1];
  if (!activeStep) return null;
  const activeIndex = stepItems.indexOf(activeStep);
  return activeIndex < 0 ? null : {
    index: activeIndex,
    total: stepItems.length,
    title: getStepTitle(activeStep)
  };
}
function isSubmitStepTitle(stepTitle) {
  return stepTitle.trim().toLowerCase().includes("submit");
}
function normalizeStepText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase();
}
function parseStepParam(paramValue) {
  if (!paramValue) return null;
  const stepNumber = Number(paramValue);
  return !Number.isInteger(stepNumber) || stepNumber < 0 ? null : stepNumber;
}
export function getDayforceUrlStepState(href = typeof window !== "undefined" ? window.location.href : undefined) {
  let url;
  if (!href) return null;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  const pathname = url.pathname.toLowerCase();
  if (url.hostname !== "jobs.dayforcehcm.com" || !/^\/(?:[^/]+\/)+jobs\/[^/]+\/apply(?:\/|$)/.test(pathname)) return null;
  const stepNumber = parseStepParam(url.searchParams.get("step"));
  const questionNumber = parseStepParam(url.searchParams.get("q"));
  if (stepNumber === null) return {
    index: 0,
    total: Number.MAX_SAFE_INTEGER,
    title: "manual application"
  };
  const stepIndex = 100 * stepNumber + (questionNumber ?? 0);
  const stepTitle = questionNumber === null ? `step ${stepNumber}` : `step ${stepNumber} question ${questionNumber}`;
  return {
    index: stepIndex,
    total: Number.MAX_SAFE_INTEGER,
    title: stepTitle
  };
}
function isRenderedVisible(element) {
  if (!(element instanceof HTMLElement)) return false;
  let currentNode = element;
  while (currentNode) {
    if (currentNode.hidden || currentNode.getAttribute("aria-hidden") === "true") return false;
    const computedStyle = window.getComputedStyle?.(currentNode);
    if (computedStyle?.display === "none" || computedStyle?.visibility === "hidden") return false;
    if (currentNode === document.body) break;
    currentNode = currentNode.parentElement;
  }
  return true;
}
function getDayforceStepTitle(stepItem) {
  const titleElement = stepItem.querySelector(DAYFORCE_STEP_TITLE_SELECTOR) || stepItem;
  return normalizeStepText(titleElement.getAttribute("title") || titleElement.textContent);
}
function getDayforceStepperState(root) {
  const stepper = root.querySelector(DAYFORCE_STEPPER_SELECTOR);
  if (!stepper || !isRenderedVisible(stepper)) return null;
  const stepItems = Array.from(stepper.querySelectorAll(DAYFORCE_STEP_ITEM_SELECTOR)).filter(isRenderedVisible);
  if (stepItems.length === 0) return null;
  const activeStep = stepItems.find(item => item.matches(DAYFORCE_ACTIVE_STEP_SELECTOR)) || stepItems.find(stepItem => !!stepItem.querySelector(DAYFORCE_ACTIVE_STEP_SELECTOR));
  if (!activeStep) return null;
  const activeIndex = stepItems.indexOf(activeStep);
  return activeIndex < 0 ? null : {
    index: activeIndex,
    total: stepItems.length,
    title: getDayforceStepTitle(activeStep)
  };
}
function getDayforceSectionStepState(root) {
  for (const [index, section] of DAYFORCE_SECTION_STEPS.entries()) {
    const sectionElement = root.querySelector(section.selector);
    if (isRenderedVisible(sectionElement)) return {
      index,
      total: DAYFORCE_SECTION_STEPS.length,
      title: section.title
    };
  }
  return null;
}
function getDayforceSubmitStepState(root) {
  const submitButton = root.querySelector(DAYFORCE_SUBMIT_BUTTON_SELECTOR);
  return isRenderedVisible(submitButton) ? {
    index: Number.MAX_SAFE_INTEGER - 1,
    total: Number.MAX_SAFE_INTEGER,
    title: "submit"
  } : null;
}
export function getDayforceStepState(root = document) {
  const urlStepState = getDayforceUrlStepState();
  const submitStepState = getDayforceSubmitStepState(root);
  return submitStepState || urlStepState || (root.querySelector(DAYFORCE_APPLICATION_ROOT_SELECTOR) ? getDayforceStepperState(root) || getDayforceSectionStepState(root) : null);
}
function isDayforceTerminalStep(stepState) {
  const stepTitle = normalizeStepText(stepState.title);
  return stepTitle.includes("review") || stepTitle.includes("submit") || stepTitle.includes("apply") || stepState.index >= stepState.total - 1;
}
function readJacobsPendingAutofill() {
  if (typeof sessionStorage === "undefined") return null;
  try {
    return JSON.parse(sessionStorage.getItem(JACOBS_PENDING_AUTOFILL_KEY) || "null");
  } catch {
    return null;
  }
}
function saveJacobsPendingAutofill(stepState) {
  if (typeof window !== "undefined" && typeof sessionStorage !== "undefined") try {
    sessionStorage.setItem(JACOBS_PENDING_AUTOFILL_KEY, JSON.stringify({
      href: window.location.href,
      index: stepState.index,
      startedAt: Date.now()
    }));
  } catch {}
}
function isSameOriginUrl(href) {
  if (typeof window === "undefined") return false;
  try {
    return new URL(href).origin === window.location.origin;
  } catch {
    return false;
  }
}
function readOracleCloudPendingAutofill() {
  if (typeof sessionStorage === "undefined") return null;
  try {
    return JSON.parse(sessionStorage.getItem(ORACLECLOUD_PENDING_AUTOFILL_KEY) || "null");
  } catch {
    return null;
  }
}
function saveOracleCloudPendingAutofill(stepState) {
  if (typeof window !== "undefined" && typeof sessionStorage !== "undefined" && stepState.isApplySection && !stepState.isTerminal) try {
    sessionStorage.setItem(ORACLECLOUD_PENDING_AUTOFILL_KEY, JSON.stringify({
      href: window.location.href,
      index: stepState.index,
      startedAt: Date.now()
    }));
  } catch {}
}
export function saveOracleCloudPendingAutofillForCurrentStep() {
  const stepState = getOracleCloudStepState();
  saveOracleCloudPendingAutofill(stepState);
  return stepState;
}
function clearOracleCloudPendingAutofill() {
  if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(ORACLECLOUD_PENDING_AUTOFILL_KEY);
}
function isOracleCloudNavButton(button) {
  if (!(button instanceof HTMLElement) || button.closest("#tailorit-helper-id")) return false;
  const buttonText = (button.textContent?.trim() || button.getAttribute("value")?.trim() || button.getAttribute("aria-label")?.trim() || "").trim().toLowerCase();
  const automationId = button.getAttribute("data-automation-id");
  return buttonText === "next" || buttonText === "submit" || buttonText === "apply" || buttonText.includes("next") || buttonText.includes("submit") || automationId === "pageFooterNextButton" || automationId === "bottom-navigation-next-button";
}
function isMyWorkdayNavButton(button) {
  if (!(button instanceof HTMLElement) || button.closest("#tailorit-helper-id, #tailorit-helper-plugin, plasmo-csui")) return false;
  const buttonText = normalizeLowerText(button.textContent || button.getAttribute("value") || button.getAttribute("aria-label"));
  const automationId = button.getAttribute("data-automation-id");
  return paginationObserver.navButtonAutomationIds().includes(automationId ?? "") || paginationObserver.navButtonTexts().includes(buttonText) || paginationObserver.navButtonTextKeywords().some(keyword => buttonText.includes(keyword));
}
export function runMyWorkdayPaginationCheck({
  currentIndex,
  getState = getMyWorkdayStepState,
  handle,
  hasClickedAutoFill,
  isPageReady = () => true,
  onStepChange
}: Record<string, any>) {
  const stepState = getState();
  if (!stepState) return currentIndex;
  const isForward = stepState.index > currentIndex;
  const hasStepChanged = stepState.index !== currentIndex;
  const isReviewStep = paginationObserver.reviewStepTitleKeywords().some(keyword => stepState.title.includes(keyword));
  const isExperienceStep = stepState.index === 1 || isMyWorkdayExperienceStepTitle(stepState.title);
  if (hasStepChanged) onStepChange?.(stepState);
  if (!isForward && hasStepChanged && hasClickedAutoFill) handle({
    clearOnly: true,
    page_number: stepState.index,
    page_title: stepState.title
  });
  if (isForward && isReviewStep && hasClickedAutoFill) handle({
    clearOnly: true,
    page_number: stepState.index,
    page_title: stepState.title
  });
  if (isForward && stepState.index < stepState.total && hasClickedAutoFill && !isReviewStep) {
    if (!isPageReady(stepState)) {
      logMyWorkdayAutofillDebug("pagination:page-not-ready", {
        currentIndex,
        nextIndex: stepState.index,
        title: stepState.title,
        total: stepState.total
      });
      return currentIndex;
    }
    handle({
      delay: isExperienceStep ? paginationObserver.experienceAutofillDelayMs() : paginationObserver.defaultAutofillDelayMs(),
      page_number: stepState.index,
      page_title: stepState.title
    });
  }
  return stepState.index;
}
function isIcimsTerminalStep(stepState) {
  const stepTitle = stepState.title.trim().toLowerCase();
  return stepTitle.includes("submit") || stepTitle.includes("review") || stepTitle.includes("complete") || stepTitle.includes("confirmation") || stepTitle.includes("finish");
}
function parseTitleProgress(title) {
  const progressMatch = title.match(/\((\d+)\s*\/\s*(\d+)\)/);
  if (!progressMatch) return null;
  const progressIndex = Number(progressMatch[1]);
  const progressTotal = Number(progressMatch[2]);
  return !Number.isInteger(progressIndex) || !Number.isInteger(progressTotal) || progressIndex < 1 || progressTotal < 1 || progressIndex > progressTotal ? null : {
    index: progressIndex,
    total: progressTotal
  };
}
function hasIcimsStepAdvanced({
  currentIndex,
  currentTitle,
  state
}) {
  if (state.index > currentIndex) return true;
  if (state.index !== currentIndex || !currentTitle) return false;
  const currentProgress = parseTitleProgress(currentTitle);
  const nextProgress = parseTitleProgress(state.title);
  return !!(currentProgress && nextProgress && currentProgress.total === nextProgress.total && nextProgress.index > currentProgress.index);
}
export function runIcimsPaginationCheck({
  currentIndex,
  currentTitle,
  getState,
  handle,
  hasClickedAutoFill
}) {
  const stepState = getState();
  if (!stepState) return currentIndex;
  const hasAdvanced = hasIcimsStepAdvanced({
    currentIndex,
    currentTitle,
    state: stepState
  });
  if (hasAdvanced && hasClickedAutoFill) if (isIcimsTerminalStep(stepState)) handle({
    clearOnly: true,
    page_number: stepState.index,
    page_title: stepState.title
  });else if (!stepState.continuationClaimed) handle({
    delay: 1200,
    page_number: stepState.index,
    page_title: stepState.title
  });
  return stepState.index;
}
export function runJacobsPaginationCheck({
  currentIndex,
  getState = getJacobsStepState,
  handle,
  hasClickedAutoFill,
  onStepChange
}) {
  const stepState = getState();
  if (!stepState) return currentIndex;
  const isForward = stepState.index > currentIndex;
  const hasStepChanged = stepState.index !== currentIndex;
  const isSubmitStep = isSubmitStepTitle(stepState.title);
  if (hasStepChanged) onStepChange?.(stepState);
  if (isForward && hasClickedAutoFill && !isSubmitStep) handle({
    delay: 200,
    page_number: stepState.index,
    page_title: stepState.title
  });
  return stepState.index;
}
function collectVisibleTexts(root, selector) {
  return Array.from(root.querySelectorAll(selector)).filter(isElementVisible).filter(candidate => !isInsideEntryEditorDialog(candidate)).map(visibleElement => collapseWhitespace(visibleElement.textContent)).filter(Boolean);
}
function getWalmartStepTitle(root) {
  const visibleContainers = Array.from(root.querySelectorAll(WALMART_STEP_CONTAINER_SELECTOR)).filter(isElementVisible);
  const container = visibleContainers[0] ?? root;
  return (collectVisibleTexts(container, "h1, h2, h3")[0] || collectVisibleTexts(root, "h1, h2, h3")[0] || "").toLowerCase();
}
function getWalmartProgressSignature(root) {
  return collectVisibleTexts(root, '[role="progressbar"], [aria-current="step"], [class*="progress" i], [data-testid*="progress" i], [class*="stepper" i], [data-testid*="stepper" i]').map(progressText => progressText.toLowerCase()).filter((progressLabel, index, progressLabels) => progressLabels.indexOf(progressLabel) === index).slice(0, 3).join("|");
}
function getWalmartControlsSignature(root) {
  return Array.from(root.querySelectorAll(WALMART_FORM_CONTROL_SELECTOR)).filter(control => {
    const isDisabled = control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement || control instanceof HTMLSelectElement || control instanceof HTMLButtonElement ? control.disabled : control.getAttribute("aria-disabled") === "true";
    return isElementVisible(control) && !isDisabled && !isInsideEntryEditorDialog(control) && !isSearchOrNavigationControl(control);
  }).map(field => {
    const inputField = field;
    const controlType = field instanceof HTMLInputElement ? inputField.type || "text" : field.getAttribute("role") || field.getAttribute("aria-haspopup") || field.tagName.toLowerCase();
    const controlLabel = getControlLabel(field, root).toLowerCase();
    return `${controlType}:${controlLabel}`;
  }).filter(signaturePart => !!signaturePart.split(":")[1]).filter((part, index, parts) => parts.indexOf(part) === index).join("|");
}
function buildWalmartNavigationKey({
  controlsSignature,
  locationKey,
  progressSignature,
  title
}) {
  return title || progressSignature ? [locationKey, title, progressSignature].join(WALMART_KEY_SEPARATOR) : [locationKey, controlsSignature].join(WALMART_KEY_SEPARATOR);
}
function getWalmartNavigationKey(state) {
  if (state.navigationKey) return state.navigationKey;
  const [locationKey, title, progressSignature, controlsSignature] = state.key.split(WALMART_KEY_SEPARATOR);
  return typeof controlsSignature === "string" ? buildWalmartNavigationKey({
    controlsSignature,
    locationKey,
    progressSignature,
    title
  }) : state.key;
}
export function resolveWalmartAutofillScheduleKey(lastScheduledKey, state) {
  if (!state || state.isTransient) return null;
  const navigationKey = getWalmartNavigationKey(state);
  return navigationKey && navigationKey !== lastScheduledKey ? navigationKey : null;
}
export function getWalmartStepState(root = document) {
  const title = getWalmartStepTitle(root);
  const progressSignature = getWalmartProgressSignature(root);
  const isTransient = hasEntryEditorDialog(root);
  const controlsSignature = title || progressSignature ? "" : getWalmartControlsSignature(root);
  if (!title && !progressSignature && !controlsSignature) return null;
  const locationKey = typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}${window.location.hash}` : "";
  const terminalText = `${title} ${progressSignature}`;
  const navigationKey = buildWalmartNavigationKey({
    controlsSignature,
    locationKey,
    progressSignature,
    title
  });
  return {
    key: [locationKey, title, progressSignature, controlsSignature].join(WALMART_KEY_SEPARATOR),
    navigationKey,
    title: title || progressSignature || "walmart_application_step",
    isTerminal: WALMART_TERMINAL_STEP_PATTERN.test(terminalText),
    isTransient
  };
}
export function runWalmartPaginationCheck({
  cursor,
  getState = getWalmartStepState,
  handle,
  hasClickedAutoFill,
  onStepChange,
  now = Date.now(),
  cooldownMs = 2500
}) {
  const stepState = getState();
  if (!stepState) return cursor;
  if (!cursor.didInitialSync || cursor.key === "") {
    const initialNavigationKey = getWalmartNavigationKey(stepState);
    return {
      key: stepState.key,
      navigationKey: initialNavigationKey,
      pageNumber: Math.max(cursor.pageNumber, 1),
      didInitialSync: true
    };
  }
  if (stepState.isTransient || stepState.key === cursor.key) return cursor;
  const navigationKey = getWalmartNavigationKey(stepState);
  const previousNavigationKey = cursor.navigationKey ?? getWalmartNavigationKey({
    ...stepState,
    key: cursor.key
  });
  if (navigationKey === previousNavigationKey) return {
    ...cursor,
    key: stepState.key,
    navigationKey
  };
  onStepChange?.(stepState);
  const nextCursor = {
    key: stepState.key,
    navigationKey,
    pageNumber: cursor.pageNumber + 1,
    didInitialSync: true,
    lastHandledAt: cursor.lastHandledAt
  };
  if (hasClickedAutoFill) {
    if (cursor.lastHandledAt && now - cursor.lastHandledAt < cooldownMs) return nextCursor;
    handle(stepState.isTerminal ? {
      clearOnly: true,
      page_number: nextCursor.pageNumber,
      page_title: stepState.title
    } : {
      delay: 1500,
      page_number: nextCursor.pageNumber,
      page_title: stepState.title
    });
    nextCursor.lastHandledAt = now;
  }
  return nextCursor;
}
export function runDayforcePaginationCheck({
  currentIndex,
  getState = getDayforceStepState,
  handle,
  hasClickedAutoFill
}) {
  const stepState = getState();
  if (!stepState) return currentIndex;
  const isForward = stepState.index > currentIndex;
  if (isForward && hasClickedAutoFill && !isDayforceTerminalStep(stepState)) handle({
    delay: 800,
    page_number: stepState.index,
    page_title: stepState.title
  });
  return stepState.index;
}
export function isPhenomTerminalStep(stepName) {
  const normalizedName = (stepName || "").toLowerCase();
  return normalizedName.includes("review") || normalizedName.includes("submit") || normalizedName.includes("summary");
}
const phenomStepCache = new WeakMap();
export function runPhenomPaginationCheck({
  currentIndex,
  state,
  handle,
  hasClickedAutoFill
}) {
  if (!state || state.step <= 0) return currentIndex;
  if (state.step < currentIndex) return state.step;
  const isForward = state.step > currentIndex;
  const isTerminal = isPhenomTerminalStep(state.stepName);
  return isTerminal ? isForward ? (handle({
    clearOnly: true,
    page_number: state.step,
    page_title: state.stepName || `step_${state.step}`
  }), state.step) : currentIndex : isForward ? (hasClickedAutoFill && handle({
    delay: 1500,
    page_number: state.step,
    page_title: state.stepName || `step_${state.step}`
  }), state.step) : currentIndex;
}
export function getJobdivaStepState(root = document) {
  const titleElement = root.querySelector(".jd-reg-title");
  if (!titleElement) return null;
  const titleText = (titleElement.textContent || "").replace(/\s+/g, " ").trim();
  const stepMatch = titleText.match(/Step\s+(\d+)\s+of\s+(\d+)/i);
  if (!stepMatch) return null;
  const stepIndex = Number(stepMatch[1]);
  const stepTotal = Number(stepMatch[2]);
  if (!Number.isFinite(stepIndex) || !Number.isFinite(stepTotal) || stepTotal <= 0) return null;
  const stepTitle = titleText.replace(/Step\s+\d+\s+of\s+\d+/i, "").replace(/\s+/g, " ").trim().toLowerCase();
  return {
    index: stepIndex,
    total: stepTotal,
    title: stepTitle
  };
}
function isJobdivaElementVisible(element) {
  const supportsCheckVisibility = typeof element.checkVisibility === "function";
  if (supportsCheckVisibility) return element.checkVisibility() ?? false;
  const computedStyle = window.getComputedStyle(element);
  return computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && element.getClientRects().length > 0;
}
function getJobdivaActiveModal(root) {
  const openModals = Array.from(root.querySelectorAll(".modal.show .modal-content")).filter(isJobdivaElementVisible);
  if (openModals.length > 0) return openModals[openModals.length - 1];
  const applicationModals = Array.from(root.querySelectorAll(".modal-content .job-app-main")).map(applicationMain => applicationMain.closest(".modal-content") || applicationMain).filter(isJobdivaElementVisible);
  return applicationModals[applicationModals.length - 1] || null;
}
function hasJobdivaFillableFields(modal) {
  return Array.from(modal.querySelectorAll(FILLABLE_SELECTOR)).some(isJobdivaElementVisible);
}
export function getJobdivaModalStepSnapshot(root = document) {
  const modal = getJobdivaActiveModal(root);
  if (!modal) return null;
  const modalText = (modal.textContent || "").replace(/\s+/g, " ").trim();
  if (!modalText) return null;
  const modalTitle = (modal.querySelector(".modal-title, h1, h2, h3, strong")?.textContent || modalText.slice(0, 80)).replace(/\s+/g, " ").trim().toLowerCase() || "jobdiva_modal_step";
  const fieldSignature = Array.from(modal.querySelectorAll("input:not([type='hidden']), textarea, select")).filter(element => element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement).filter(isJobdivaElementVisible).map(field => field.name || field.id || field.getAttribute("type") || field.getAttribute("aria-label") || field.tagName).filter(Boolean).join("|");
  return {
    key: `modal:${modalTitle}:${fieldSignature}`,
    title: modalTitle,
    hasFillableFields: hasJobdivaFillableFields(modal)
  };
}
function getOracleCloudSectionTitle(root = document) {
  const currentStepLink = Array.from(root.querySelectorAll('a[aria-current="step"], a[aria-current="page"], [aria-current="step"], [aria-current="page"], .oj-selected')).find(candidate => {
    const text = candidate.textContent?.trim();
    const ariaLabel = candidate.getAttribute("aria-label")?.trim();
    return !!(text || ariaLabel);
  });
  const stepLabel = currentStepLink?.getAttribute("aria-label") || currentStepLink?.textContent || "";
  const stepTitle = stepLabel.replace(/^\s*\d+\s*/, "").replace(/\s+/g, " ").trim().toLowerCase();
  if (stepTitle) return stepTitle;
  const documentTitle = typeof document !== "undefined" ? document.title : "";
  const pageTitle = root.querySelector("title")?.textContent || documentTitle;
  const titlePrefix = pageTitle.split(" - ")[0]?.trim().toLowerCase();
  return titlePrefix || "";
}
export function getOracleCloudStepState(options: Record<string, any> = {}) {
  const root = options.root ?? document;
  const fallbackHref = typeof window !== "undefined" ? window.location.href : "https://example.com/";
  const href = options.href ?? fallbackHref;
  const url = new URL(href, fallbackHref);
  const pathname = url.pathname;
  if (isOracleAlreadyAppliedPage(root, href)) {
    const appliedSectionNumber = Number(pathname.match(/\/section\/(\d+)/)?.[1]) || 0;
    return {
      index: ORACLE_CLOUD_APPLY_SECTION_INDEX_BASE + appliedSectionNumber,
      title: "oraclecloud-already-applied",
      isApplySection: false,
      isTerminal: true
    };
  }
  const confirmIdentityHeading = Array.from(root.querySelectorAll("h1, h2, h3")).find(heading => heading.textContent?.trim().toLowerCase() === "confirm your identity");
  const verifyButton = Array.from(root.querySelectorAll("button")).find(button => button.textContent?.trim().toLowerCase() === "verify");
  const sendNewCodeLink = Array.from(root.querySelectorAll("a, button, div, span")).find(element => element.textContent?.trim().toLowerCase() === "send new code");
  const codeInputs = Array.from(root.querySelectorAll("input")).filter(input => {
    const inputElement = input;
    const maxLength = Number(inputElement.maxLength || 0);
    return inputElement.type === "text" && maxLength === 1 && !inputElement.disabled;
  });
  if (isOracleJobDetailPath(pathname)) return {
    index: 0,
    title: "oraclecloud-job-detail",
    isApplySection: false,
    isTerminal: false
  };
  if (/(?:^|\/)(?:job\/[^/]+|jobs\/preview\/[^/]+)\/easy-apply\/?$/.test(pathname) && root.querySelector("quick-profile-import")) return {
    index: 0,
    title: "oraclecloud-resume-import",
    isApplySection: false,
    isTerminal: false
  };
  if (isOracleEmailGatePath(pathname)) return {
    index: 1,
    title: "oraclecloud-email",
    isApplySection: false,
    isTerminal: false
  };
  if (confirmIdentityHeading && verifyButton && sendNewCodeLink && codeInputs.length >= 4) return {
    index: 2,
    title: "oraclecloud-verification",
    isApplySection: false,
    isTerminal: false
  };
  const sectionMatch = pathname.match(/\/(?:job\/[^/]+|jobs\/preview\/[^/]+)\/(?:apply|easy-apply)\/section\/(\d+)(?:\/|$)/);
  if (sectionMatch) {
    const sectionNumber = Number(sectionMatch[1]);
    const blockMatch = pathname.includes("/easy-apply/") ? pathname.match(/\/block\/(\d+)(?:\/|$)/) : null;
    const blockNumber = blockMatch ? Number(blockMatch[1]) : null;
    const visibleBlock = blockNumber === null ? null : Array.from(root.querySelectorAll("quick-apply-flow-block")).find(flowBlock => {
      const blockElement = flowBlock.querySelector(".apply-flow-block[data-block-number]") || flowBlock;
      return typeof blockElement.checkVisibility === "function" && blockElement.checkVisibility({
        checkOpacity: true,
        checkVisibilityCSS: true
      });
    });
    const blockTitle = visibleBlock?.querySelector("h2.apply-flow-block__title")?.textContent?.trim().toLowerCase();
    const stepTitle = blockTitle || getOracleCloudSectionTitle(root) || `oraclecloud-section-${sectionNumber}`;
    return {
      index: blockNumber === null ? ORACLE_CLOUD_APPLY_SECTION_INDEX_BASE + sectionNumber : 1000 + 100000 * sectionNumber + blockNumber,
      pageNumber: sectionNumber,
      title: stepTitle,
      isApplySection: true,
      isTerminal: blockNumber === null && (stepTitle.includes("review") || stepTitle.includes("submit"))
    };
  }
  if (isOracleApplyPath(pathname) && (root.querySelector("apply-flow-block") || root.querySelector("quick-apply-flow-block, .quick-apply-flow__content"))) {
    const formTitle = getOracleCloudSectionTitle(root) || "oraclecloud-apply-form";
    return {
      index: ORACLE_CLOUD_APPLY_SECTION_INDEX_BASE,
      pageNumber: 1,
      title: formTitle,
      isApplySection: true,
      isTerminal: formTitle.includes("review") || formTitle.includes("submit")
    };
  }
  return {
    index: pageIndexBySite.oraclecloud || 0,
    title: "oraclecloud-unknown",
    isApplySection: false,
    isTerminal: false
  };
}
export function runOracleCloudPaginationCheck({
  currentIndex,
  getState = getOracleCloudStepState,
  handle,
  hasClickedAutoFill,
  pendingIndex
}) {
  const stepState = getState();
  const isForward = stepState.index > currentIndex;
  const isPastPending = typeof pendingIndex === "number" && stepState.index > pendingIndex;
  return stepState.index < currentIndex && !stepState.isApplySection || currentIndex === 0 && stepState.isApplySection && !isPastPending ? stepState.index : ((isForward || isPastPending) && stepState.isApplySection && hasClickedAutoFill && !stepState.isTerminal && handle({
    delay: 1200,
    page_number: stepState.pageNumber,
    page_title: stepState.title
  }), isForward || stepState.index < currentIndex ? stepState.index : currentIndex);
}
export function isAdpMyJobsTerminalStep(stepState) {
  if (!stepState) return false;
  const stepTitle = stepState.title.trim().toLowerCase();
  return stepState.isTerminal || stepTitle.includes("review") || stepTitle.includes("submit") || stepTitle.includes("confirmation") || stepTitle.includes("thank you");
}
export function isAdpMyJobsRestoredPendingAdvanceReady({
  previousFormFingerprint,
  currentFormFingerprint,
  currentFormFieldCount
}) {
  return currentFormFieldCount > 0 && !!currentFormFingerprint && currentFormFingerprint !== previousFormFingerprint;
}
export function runAdpMyJobsPaginationCheck({
  currentIndex,
  getState,
  handle,
  hasClickedAutoFill,
  previousFormKey,
  previousKey
}) {
  const stepState = getState();
  if (!stepState || previousKey && stepState.key === previousKey || previousFormKey && !stepState.formKey || previousFormKey && stepState.formKey && stepState.formKey === previousFormKey) return currentIndex;
  const nextIndex = currentIndex + 1;
  if (hasClickedAutoFill && !isAdpMyJobsTerminalStep(stepState)) handle({
    delay: 1500,
    page_number: nextIndex,
    page_title: stepState.title || "adp_myjobs_next_page"
  });
  return nextIndex;
}
export function isPaycomOnlineTerminalStep(stepState) {
  if (!stepState) return false;
  const stepTitle = stepState.title.trim().toLowerCase();
  return stepState.isTerminal || stepTitle.includes("review") || stepTitle.includes("submit") || stepTitle.includes("confirmation") || stepTitle.includes("thank you");
}
export function runPaycomOnlinePaginationCheck({
  currentIndex,
  getState,
  handle,
  hasClickedAutoFill,
  previousFormKey,
  previousKey
}) {
  const stepState = getState();
  if (!stepState || previousKey && stepState.key === previousKey || previousFormKey && !stepState.formKey || previousFormKey && stepState.formKey && stepState.formKey === previousFormKey) return currentIndex;
  const nextIndex = currentIndex + 1;
  if (hasClickedAutoFill && !isPaycomOnlineTerminalStep(stepState)) handle({
    delay: 1500,
    page_number: nextIndex,
    page_title: stepState.title || "paycomonline_next_page"
  });
  return nextIndex;
}
export function getAdpRecruitingStepKey(root = document) {
  const getText = selector => root.querySelector(selector)?.textContent?.replace(/\s+/g, " ").trim() ?? "";
  const keyParts = [getText(".srccarSteps .step.active"), getText(".breadcrumbs .active, .bread-crumbs .active, .wizard .active, .dijitTabChecked"), getText(".appPanel .header"), getText("h1")];
  return keyParts.some(Boolean) ? keyParts.join("\x1e") : "";
}
export function runAdpRecruitingPaginationCheck({
  cursor,
  key,
  location: locationKey = "",
  handle,
  hasClickedAutoFill,
  pageNumber
}) {
  if (!key) return {
    cursor,
    fired: false
  };
  const combinedKey = `${locationKey}\x1e${key}`;
  if (!cursor.didInitialSync) return {
    cursor: {
      didInitialSync: true,
      key: combinedKey
    },
    fired: false
  };
  if (combinedKey === cursor.key) return {
    cursor,
    fired: false
  };
  const nextCursor = {
    didInitialSync: true,
    key: combinedKey
  };
  return !hasClickedAutoFill || cursor.skipNextChange ? {
    cursor: nextCursor,
    fired: false
  } : (handle({
    delay: 1500,
    page_number: pageNumber,
    page_title: "adp_recruiting_step_key"
  }), {
    cursor: nextCursor,
    fired: true
  });
}
const pageIndexBySite = {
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
};
export { GOOGLE_STEP_CHANGE_EVENT };
export { CISCO_STEP_CHANGE_EVENT };
export { MYWORKDAY_STEP_CHANGE_EVENT };
export { JACOBS_STEP_CHANGE_EVENT };
export { WALMART_STEP_CHANGE_EVENT };
export { ORACLE_CLOUD_CONTINUE_EVENT };
export const OBSERVER_LIST = {
  zohorecruit: observeZohoPagination,
  taleo: function (handle, hasClickedAutoFill) {
    let mutationObserver;
    let waitTimeout;
    let pollInterval;
    let handleNextClick;
    let cursor = {
      id: "",
      index: 0,
      didInitialSync: false
    };
    const siteName = "taleo";
    const logPagination = (reason, state?) => {
      console.debug(`[Taleo][pagination] ${reason}`, {
        id: state?.id ?? "",
        index: state?.index ?? 0,
        total: state?.total ?? 0,
        title: state?.title ?? ""
      });
    };
    const checkPagination = (source = "mutation") => {
      const currentState = getTaleoStepState();
      const previousCursor = cursor;
      cursor = runTaleoPaginationCheck({
        cursor,
        state: currentState,
        handle,
        hasClickedAutoFill
      });
      if (!currentState) {
        if (source !== "mutation" && source !== "poll") logPagination("step-unreadable");
        return;
      }
      if (!previousCursor.didInitialSync) {
        logPagination("initial-sync", currentState);
        return;
      }
      if (currentState.id === previousCursor.id) {
        if (source.startsWith("next-button")) logPagination("step-unchanged", currentState);
        return;
      }
      if (currentState.index <= previousCursor.index) {
        logPagination("non-forward-step", currentState);
        return;
      }
      logPagination(currentState.isTerminal ? "terminal-step" : "forward-step", currentState);
    };
    function start() {
      const taleoForm = document.querySelector("form#TBE_theForm");
      if (!taleoForm) {
        waitTimeout = setTimeout(start, 100);
        return;
      }
      registerPaginationAdvanceCheck(siteName, checkPagination);
      (mutationObserver = new MutationObserver(() => checkPagination())).observe(taleoForm, {
        attributes: true,
        attributeFilter: ["aria-hidden", "class", "hidden", "style"],
        childList: true,
        subtree: true
      });
      checkPagination("initial");
      pollInterval = setInterval(() => checkPagination("poll"), 600);
      handleNextClick = event => {
        if (hasClickedAutoFill && event.target instanceof Element && event.target.closest(TALEO_CWS_V2_NEXT_BUTTON_SELECTOR)) {
          setTimeout(() => checkPagination("next-button-800"), 800);
          setTimeout(() => checkPagination("next-button-1600"), 1600);
        }
      };
      document.addEventListener("click", handleNextClick, true);
    }
    return [start, () => {
      registerPaginationAdvanceCheck(siteName, undefined);
      clearTimeout(waitTimeout);
      if (pollInterval) clearInterval(pollInterval);
      mutationObserver?.disconnect();
      if (handleNextClick) document.removeEventListener("click", handleNextClick, true);
    }];
  },
  ripplehire: function (handle, hasClickedAutoFill) {
    let mutationObserver;
    let hasSeenContinue = false;
    let pendingScope = getPendingContinueScope("ripplehire");
    const checkPagination = () => {
      const currentScope = getPendingContinueScope("ripplehire");
      if (currentScope !== pendingScope) {
        hasSeenContinue = false;
        pendingScope = currentScope;
      }
      const stepState = getRipplehireStepState();
      const hasPendingContinue = hasRipplehirePendingContinue();
      const shouldClearPending = stepState === "application_form" && (hasSeenContinue || hasPendingContinue);
      hasSeenContinue = runRipplehirePaginationCheck({
        hasSeenContinue,
        hasPendingContinue,
        state: stepState,
        handle,
        hasClickedAutoFill
      });
      if (shouldClearPending) clearRipplehirePendingContinue();
    };
    const handleAdvanceClick = event => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const advanceButton = target.closest(RIPPLEHIRE_ADVANCE_BUTTON_SELECTOR) || (target.matches("form#savecandidate") ? target.querySelector(RIPPLEHIRE_ADVANCE_BUTTON_SELECTOR) : null);
      if (advanceButton && getRipplehireStepState(advanceButton.parentElement || document) === "duplicate_check") markRipplehireContinuePending();
    };
    return [function () {
      checkPagination();
      if (document.body) {
        document.addEventListener("click", handleAdvanceClick, true);
        document.addEventListener("submit", handleAdvanceClick, true);
        (mutationObserver = new MutationObserver(checkPagination)).observe(document.body, {
          childList: true,
          subtree: true,
          characterData: true
        });
      }
    }, () => {
      mutationObserver?.disconnect();
      document.removeEventListener("click", handleAdvanceClick, true);
      document.removeEventListener("submit", handleAdvanceClick, true);
    }];
  },
  icims: function (handle, hasClickedAutoFill) {
    let pollInterval;
    let didInitialSync = false;
    let lastStepTitle = "";
    const collectDocuments = () => {
      const documents = [document];
      if (window.self !== window.top) return documents;
      for (const iframe of Array.from(document.querySelectorAll("iframe"))) try {
        const frameDocument = iframe.contentDocument ?? iframe.contentWindow?.document;
        if (frameDocument) documents.push(frameDocument);
      } catch {}
      return documents;
    };
    const getStepState = () => {
      for (const candidateDocument of collectDocuments()) {
        const stepItems = Array.from(candidateDocument.querySelectorAll('li[id^="Step_"]'));
        if (stepItems.length === 0) continue;
        const currentStepIndex = stepItems.findIndex(stepItem => {
          const itemTitle = stepItem.getAttribute("title") ?? "";
          const contentTitle = stepItem.querySelector(".iCIMS_Steps_Content")?.getAttribute("title") ?? "";
          return stepItem.classList.contains("iCIMS_Steps_Current") || /current step/i.test(itemTitle) || /current step/i.test(contentTitle);
        });
        if (currentStepIndex === -1) continue;
        const stepTitle = (candidateDocument.querySelector(".iCIMS_PageStepText")?.textContent || stepItems[currentStepIndex].querySelector(".iCIMS_Steps_Content")?.getAttribute("title") || stepItems[currentStepIndex].getAttribute("title") || "").replace(/\s+/g, " ").trim().toLowerCase();
        const stepState: Record<string, any> = {
          index: currentStepIndex,
          total: stepItems.length,
          title: stepTitle
        };
        stepState.continuationClaimed = claimIcimsContinuationStep(candidateDocument.documentElement, stepState);
        return stepState;
      }
      return null;
    };
    const checkPagination = () => {
      const state: Record<string, any> = getStepState();
      if (!state) return;
      if (!didInitialSync) {
        didInitialSync = true;
        pageIndexBySite[ICIMS_SITE_NAME] = state.index;
        lastStepTitle = state.title;
        console.debug("[iCIMS pagination] initial-sync", {
          index: state.index,
          title: state.title,
          total: state.total
        });
        return;
      }
      const previousIndex = pageIndexBySite[ICIMS_SITE_NAME];
      const previousTitle = lastStepTitle;
      pageIndexBySite[ICIMS_SITE_NAME] = runIcimsPaginationCheck({
        currentIndex: previousIndex,
        currentTitle: previousTitle,
        getState: () => state,
        handle,
        hasClickedAutoFill
      });
      lastStepTitle = state.title;
      if (state.index !== previousIndex || state.title !== previousTitle) console.debug("[iCIMS pagination] state-change", {
        previousIndex,
        previousTitle,
        nextIndex: state.index,
        nextTitle: state.title,
        continuationClaimed: state.continuationClaimed,
        hasClickedAutoFill
      });
    };
    return [function () {
      registerPaginationAdvanceCheck(ICIMS_SITE_NAME, checkPagination);
      checkPagination();
      pollInterval = setInterval(checkPagination, 800);
    }, () => {
      registerPaginationAdvanceCheck(ICIMS_SITE_NAME, undefined);
      if (pollInterval) clearInterval(pollInterval);
    }];
  },
  paylocity: function (handle, hasClickedAutoFill) {
    let pollInterval;
    let didInitialSync = false;
    function getStepState() {
      const stepParagraph = Array.from(document.querySelectorAll("p")).find(paragraph => /Step\s+\d+\s+of\s+\d+/i.test(paragraph.textContent || ""));
      const stepText = stepParagraph?.textContent || "";
      const stepMatch = stepText.match(/Step\s+(\d+)\s+of\s+(\d+)/i);
      if (!stepMatch) return null;
      const stepIndex = Number(stepMatch[1]);
      const stepTotal = Number(stepMatch[2]);
      return Number.isFinite(stepIndex) && Number.isFinite(stepTotal) ? {
        index: stepIndex,
        total: stepTotal,
        title: stepText.trim().toLowerCase()
      } : null;
    }
    return [function () {
      pollInterval = setInterval(() => {
        const state = getStepState();
        if (state) {
          if (!didInitialSync) {
            didInitialSync = true;
            pageIndexBySite[PAYLOCITY_SITE_NAME] = state.index;
            return;
          }
          if (state.index > pageIndexBySite[PAYLOCITY_SITE_NAME] && state.index < state.total && hasClickedAutoFill) handle({
            delay: 1500,
            page_number: state.index,
            page_title: state.title
          });
          pageIndexBySite[PAYLOCITY_SITE_NAME] = state.index;
        }
      }, 800);
    }, () => pollInterval && clearInterval(pollInterval)];
  },
  hrmdirect: function (handle, hasClickedAutoFill) {
    let pollInterval;
    const currentPathname = document.location?.pathname || "";
    if (hrmdirectObserverState?.root !== document || hrmdirectObserverState.pathname !== currentPathname) hrmdirectObserverState = {
      root: document,
      pathname: currentPathname,
      cursor: {
        didInitialSync: false,
        index: 0
      }
    };
    const session = hrmdirectObserverState;
    const checkPagination = () => {
      const state = getHrmdirectStepState();
      const previousCursor = session.cursor;
      session.cursor = runHrmdirectPaginationCheck({
        cursor: previousCursor,
        state,
        hasClickedAutoFill,
        handle: autofillOptions => {
          console.debug("[HRMDirect][pagination] scheduling page autofill", {
            fromPage: previousCursor.index,
            toPage: state?.index,
            totalPages: state?.total
          });
          handle(autofillOptions);
        }
      });
      pageIndexBySite[HRMDIRECT_SITE_NAME] = session.cursor.index;
      if (!previousCursor.didInitialSync && state) console.debug("[HRMDirect][pagination] initial page synchronized", {
        page: state.index,
        totalPages: state.total,
        hasClickedAutoFill
      });
    };
    return [function () {
      checkPagination();
      pollInterval = setInterval(checkPagination, 1000);
    }, () => clearInterval(pollInterval)];
  },
  jobdiva: function (handle, hasClickedAutoFill) {
    let mutationObserver;
    let waitTimeout;
    let pollInterval;
    let activeModalKey;
    let didInitialSync = false;
    const siteName = "jobdiva";
    const modalIndexByKey = new Map();
    let maxSeenIndex = pageIndexBySite[siteName];
    let advanceDeadline = 0;
    const openAdvanceWindow = () => {
      advanceDeadline = Date.now() + 6000;
    };
    const getStepState = () => {
      const numberedState = getJobdivaStepState();
      if (numberedState) {
        maxSeenIndex = Math.max(maxSeenIndex, numberedState.index);
        activeModalKey = undefined;
        return {
          ...numberedState,
          key: `numbered:${numberedState.index}:${numberedState.title}`
        };
      }
      const modalSnapshot = getJobdivaModalStepSnapshot();
      if (!modalSnapshot) return null;
      const knownIndex = modalIndexByKey.get(modalSnapshot.key);
      if (knownIndex) {
        activeModalKey = modalSnapshot.key;
        return {
          index: knownIndex,
          total: Number.MAX_SAFE_INTEGER,
          title: modalSnapshot.title,
          key: modalSnapshot.key,
          hasFillableFields: modalSnapshot.hasFillableFields
        };
      }
      const isWithinAdvanceWindow = Date.now() <= advanceDeadline;
      const isInitialModal = !didInitialSync || !activeModalKey;
      if (!isWithinAdvanceWindow || isInitialModal) {
        const modalIndex = Math.max(pageIndexBySite[siteName], maxSeenIndex, 1);
        modalIndexByKey.set(modalSnapshot.key, modalIndex);
        activeModalKey = modalSnapshot.key;
        maxSeenIndex = Math.max(maxSeenIndex, modalIndex);
        return {
          index: modalIndex,
          total: Number.MAX_SAFE_INTEGER,
          title: modalSnapshot.title,
          key: modalSnapshot.key,
          hasFillableFields: modalSnapshot.hasFillableFields
        };
      }
      maxSeenIndex = Math.max(maxSeenIndex + 1, pageIndexBySite[siteName] + 1);
      modalIndexByKey.set(modalSnapshot.key, maxSeenIndex);
      activeModalKey = modalSnapshot.key;
      return {
        index: maxSeenIndex,
        total: Number.MAX_SAFE_INTEGER,
        title: modalSnapshot.title,
        key: modalSnapshot.key,
        hasFillableFields: modalSnapshot.hasFillableFields
      };
    };
    const checkPagination = (source?) => {
      if (source?.includes("next-button")) openAdvanceWindow();
      const state = getStepState();
      if (!state) return;
      const isForward = state.index > pageIndexBySite[siteName];
      if (!didInitialSync) {
        didInitialSync = true;
        pageIndexBySite[siteName] = state.index;
        return;
      }
      if (isForward && hasClickedAutoFill) handle({
        clearOnly: state.hasFillableFields === false,
        delay: 1200,
        page_number: state.index,
        page_title: state.title || `step_${state.index}`
      });
      if (isForward) advanceDeadline = 0;
      pageIndexBySite[siteName] = state.index;
    };
    const handleAdvanceClick = event => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const button = target.closest("button, [role='button']");
      if (isJobdivaAdvanceButton(button)) openAdvanceWindow();
    };
    function start() {
      registerPaginationAdvanceCheck(siteName, checkPagination);
      document.addEventListener("click", handleAdvanceClick, true);
      const observeRoot = document.querySelector(".jd-reg-title") || document.querySelector(".modal-content .job-app-main") || document.body;
      if (observeRoot) {
        (mutationObserver = new MutationObserver(() => checkPagination())).observe(observeRoot, {
          childList: true,
          subtree: true,
          characterData: true
        });
        checkPagination();
        pollInterval = setInterval(checkPagination, 600);
      } else waitTimeout = setTimeout(start, 100);
    }
    return [start, () => {
      clearTimeout(waitTimeout);
      if (pollInterval) clearInterval(pollInterval);
      if (mutationObserver) mutationObserver.disconnect();
      document.removeEventListener("click", handleAdvanceClick, true);
      registerPaginationAdvanceCheck(siteName, undefined);
    }];
  },
  tesla: function (handle, hasClickedAutoFill) {
    let pollInterval;
    return [function () {
      pollInterval = setInterval(() => {
        const stepEyebrow = getFirstOrderedNode('//span[contains(@class, "ApplicationStepEyebrow")]');
        if (!stepEyebrow) return;
        const [stepNumber, totalSteps] = stepEyebrow.textContent.replace(/[^\d]/g, " ").trim().split(/\s+/).map(Number);
        if (pageIndexBySite[TESLA_SITE_NAME] === 0 && stepNumber >= 1) {
          pageIndexBySite[TESLA_SITE_NAME] = stepNumber;
          return;
        }
        if (stepNumber > pageIndexBySite[TESLA_SITE_NAME] && stepNumber <= totalSteps && hasClickedAutoFill) {
          handle({
            delay: 1000,
            page_number: stepNumber
          });
          pageIndexBySite[TESLA_SITE_NAME] = stepNumber;
        }
      }, 1000);
    }, () => clearInterval(pollInterval)];
  },
  myworkday: function (handle, hasClickedAutoFill) {
    let mutationObserver;
    let waitTimeout;
    let pollInterval;
    let checkPagination;
    const advanceCheckTimers = [];
    const siteName = "myworkday";
    const scheduleAdvanceChecks = () => {
      advanceCheckTimers.forEach(clearTimeout);
      advanceCheckTimers.length = 0;
      paginationObserver.nativeAdvanceCheckDelaysMs().forEach(delayMs => {
        advanceCheckTimers.push(setTimeout(() => {
          checkPagination?.();
        }, delayMs));
      });
    };
    const handleNavClick = event => {
      if (!hasClickedAutoFill) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const navButton = target.closest(paginationObserver.navClickTargetCss());
      if (isMyWorkdayNavButton(navButton)) scheduleAdvanceChecks();
    };
    function start() {
      const progressBar = document.querySelector(paginationObserver.progressBarCss());
      if (progressBar) {
        checkPagination = () => {
          const previousIndex = pageIndexBySite[siteName];
          const state = getMyWorkdayStepState();
          pageIndexBySite[siteName] = runMyWorkdayPaginationCheck({
            currentIndex: previousIndex,
            getState: () => state,
            handle,
            hasClickedAutoFill,
            isPageReady: stepState => isMyWorkdayAutofillPageReady(document, stepState),
            onStepChange: changedState => {
              window.dispatchEvent(new CustomEvent(MYWORKDAY_STEP_CHANGE_EVENT, {
                detail: {
                  previousIndex,
                  state: changedState
                }
              }));
            }
          });
        };
        document.addEventListener("click", handleNavClick, true);
        registerPaginationAdvanceCheck(siteName, () => checkPagination?.());
        (mutationObserver = new MutationObserver(checkPagination)).observe(progressBar, {
          attributes: true,
          attributeFilter: ["aria-current", "aria-selected", "class", "data-automation-id"],
          childList: true,
          subtree: true
        });
        checkPagination();
        pollInterval = setInterval(checkPagination, paginationObserver.progressPollIntervalMs());
      } else waitTimeout = setTimeout(start, paginationObserver.progressBarWaitRetryIntervalMs());
    }
    return [start, () => {
      document.removeEventListener("click", handleNavClick, true);
      registerPaginationAdvanceCheck(siteName, undefined);
      advanceCheckTimers.forEach(clearTimeout);
      advanceCheckTimers.length = 0;
      clearTimeout(waitTimeout);
      if (pollInterval) clearInterval(pollInterval);
      if (mutationObserver) mutationObserver.disconnect();
    }];
  },
  jobvite: function (handle, hasClickedAutoFill) {
    let handleAdvanceClick;
    let lastAdvanceAt = 0;
    return [function () {
      handleAdvanceClick = event => {
        const target = event.target;
        if (!(target instanceof HTMLElement)) return;
        const advanceButton = target.closest<HTMLButtonElement>(JOBVITE_ADVANCE_BUTTON_SELECTOR);
        const buttonStyle = advanceButton ? window.getComputedStyle(advanceButton) : null;
        if (!advanceButton || !hasClickedAutoFill || advanceButton.type === "submit" && !isJobviteConsentAcceptButton(advanceButton) || advanceButton.classList.contains("ng-hide") || buttonStyle?.display === "none" || buttonStyle?.visibility === "hidden") return;
        const now = Date.now();
        if (!(now - lastAdvanceAt < DEBOUNCE_MS)) {
          lastAdvanceAt = now;
          pageIndexBySite[JOBVITE_SITE_NAME] += 1;
          handle({
            delay: 1200,
            page_number: pageIndexBySite[JOBVITE_SITE_NAME],
            page_title: "jobvite_next_page"
          });
        }
      };
      document.addEventListener("click", handleAdvanceClick, true);
    }, () => {
      if (handleAdvanceClick) document.removeEventListener("click", handleAdvanceClick, true);
    }];
  },
  dayforce: function (handle, hasClickedAutoFill) {
    let mutationObserver;
    let waitTimeout;
    let pollInterval;
    let handleAdvanceClick;
    const siteName = "dayforce";
    let didInitialSync = false;
    const checkPagination = () => {
      const state = getDayforceStepState();
      if (state) {
        if (!didInitialSync) {
          didInitialSync = true;
          pageIndexBySite[siteName] = state.index;
          return;
        }
        pageIndexBySite[siteName] = runDayforcePaginationCheck({
          currentIndex: pageIndexBySite[siteName],
          getState: () => state,
          handle,
          hasClickedAutoFill
        });
      }
    };
    function start() {
      const observeRoot = document.querySelector(DAYFORCE_STEPPER_SELECTOR) || document.querySelector('[test-id="basic-layout"]') || document.body;
      if (!observeRoot) {
        waitTimeout = setTimeout(start, 100);
        return;
      }
      registerPaginationAdvanceCheck(siteName, checkPagination);
      (mutationObserver = new MutationObserver(checkPagination)).observe(observeRoot, {
        attributes: true,
        attributeFilter: ["aria-current", "aria-hidden", "class", "data-status", "hidden", "style", "test-id"],
        childList: true,
        subtree: true
      });
      checkPagination();
      pollInterval = setInterval(checkPagination, 600);
      handleAdvanceClick = event => {
        const target = event.target;
        if (!(target instanceof HTMLElement)) return;
        const advanceButton = target.closest(DAYFORCE_ADVANCE_BUTTON_SELECTOR);
        if (advanceButton && hasClickedAutoFill && isDayforceContinueButton(advanceButton)) {
          setTimeout(checkPagination, 800);
          setTimeout(checkPagination, 1600);
        }
      };
      document.addEventListener("click", handleAdvanceClick, true);
    }
    return [start, () => {
      registerPaginationAdvanceCheck(siteName, undefined);
      clearTimeout(waitTimeout);
      if (pollInterval) clearInterval(pollInterval);
      if (mutationObserver) mutationObserver.disconnect();
      if (handleAdvanceClick) document.removeEventListener("click", handleAdvanceClick, true);
    }];
  },
  smartrecruiters: function (handle, hasClickedAutoFill) {
    let pollInterval;
    let handleAdvanceClick;
    let didInitialSync = false;
    let lastPageKey = "";
    let pendingAdvanceKey = "";
    let pendingAdvanceAt = 0;
    let lastTransitionAt = 0;
    const normalizeText = text => (text || "").replace(/\s+/g, " ").trim();
    const isVisible = element => {
      if (!(element instanceof HTMLElement)) return false;
      const computedStyle = window.getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && element.getAttribute("aria-hidden") !== "true";
    };
    const getPageSnapshot = () => {
      const applyRoot = document.querySelector("sr-apply") || document.querySelector("main") || document.body;
      if (!applyRoot) return null;
      const headings = Array.from(applyRoot.querySelectorAll('h1, h2, h3, legend, [role="heading"]')).filter(isVisible).map(heading => normalizeText(heading.textContent)).filter(Boolean);
      const fieldKeys = Array.from(applyRoot.querySelectorAll('input:not([type="hidden"]), textarea, select, spl-text-field, spl-select, spl-autocomplete, spl-date-field, spl-phone-field, spl-dropzone')).filter(isVisible).map(field => normalizeText(field.getAttribute("name") || field.getAttribute("data-sr-id") || field.getAttribute("id") || field.getAttribute("aria-label") || field.textContent)).filter(Boolean).slice(0, 40);
      const advanceButtons = Array.from(applyRoot.querySelectorAll(SMARTRECRUITERS_ADVANCE_BUTTON_SELECTOR)).filter(button => isVisible(button) && isSmartRecruitersAdvanceButton(button));
      const isScreening = window.location.pathname.endsWith("/screening") || !!applyRoot.querySelector("sr-screening-questions-form");
      const isTerminal = !isScreening && advanceButtons.some(button => {
        const buttonLabel = normalizeText(button.textContent || button.getAttribute("value") || button.getAttribute("aria-label")).toLowerCase();
        return buttonLabel === "submit" || buttonLabel === "apply" || buttonLabel.includes("submit");
      });
      const pageTitle = headings[0] || document.title || "smartrecruiters_next_page";
      const pageKey = [window.location.pathname, window.location.search, window.location.hash, document.title, headings.join("|"), fieldKeys.join("|")].join("\x1e");
      return {
        key: pageKey,
        title: pageTitle.toLowerCase(),
        isTerminal,
        isScreening
      };
    };
    const handleTransition = (source, pageState) => {
      const willStartAutofill = hasClickedAutoFill && !isSmartRecruitersTerminalStep(pageState);
      console.info("[SmartRecruiters][Pagination] transition-detected", {
        source: source || "poll",
        pageKind: pageState.isScreening ? "screening" : pageState.isTerminal ? "terminal" : "form",
        hasClickedAutoFill,
        willStartAutofill
      });
      return runSmartRecruitersPaginationCheck({
        currentIndex: pageIndexBySite[SMARTRECRUITERS_SITE_NAME],
        getState: () => pageState,
        handle,
        hasClickedAutoFill
      });
    };
    const findAdvanceButton = event => {
      const eventPath = event.composedPath();
      const splButton = eventPath.find(node => node instanceof HTMLElement && node.tagName.toLowerCase() === "spl-button" && isSmartRecruitersAdvanceButton(node));
      if (splButton) return splButton;
      const primaryButton = eventPath.find(node => node instanceof HTMLElement && node.classList.contains("c-spl-button--primary"));
      return primaryButton && isSmartRecruitersAdvanceButton(primaryButton) ? primaryButton : null;
    };
    const checkPagination = (source?) => {
      const pageState = getPageSnapshot();
      if (!pageState) return;
      if (!didInitialSync) {
        didInitialSync = true;
        lastPageKey = pageState.key;
        pageIndexBySite[SMARTRECRUITERS_SITE_NAME] = 0;
        return;
      }
      if (source === SMARTRECRUITERS_PREPARE_ADVANCE_SOURCE) {
        pendingAdvanceKey = lastPageKey || pageState.key;
        pendingAdvanceAt = Date.now();
        return;
      }
      const isAdvancePending = pendingAdvanceKey && Date.now() - pendingAdvanceAt <= PENDING_ADVANCE_TIMEOUT_MS;
      if (!isAdvancePending) {
        pendingAdvanceKey = "";
        if (pageState.key !== lastPageKey) {
          const previousKey = lastPageKey;
          lastPageKey = pageState.key;
          if (source?.startsWith("next-button-") && previousKey) {
            const transitionAt = Date.now();
            if (transitionAt - lastTransitionAt < TRANSITION_DEBOUNCE_MS) return;
            lastTransitionAt = transitionAt;
            pageIndexBySite[SMARTRECRUITERS_SITE_NAME] = handleTransition(source, pageState);
          }
        }
        return;
      }
      if (pageState.key === pendingAdvanceKey) return;
      pendingAdvanceKey = "";
      lastPageKey = pageState.key;
      const now = Date.now();
      if (!(now - lastTransitionAt < TRANSITION_DEBOUNCE_MS)) {
        lastTransitionAt = now;
        pageIndexBySite[SMARTRECRUITERS_SITE_NAME] = handleTransition(source, pageState);
      }
    };
    return [function () {
      handleAdvanceClick = event => {
        if (!hasClickedAutoFill) return;
        const advanceButton = findAdvanceButton(event);
        if (advanceButton?.isConnected) {
          pendingAdvanceKey = lastPageKey || getPageSnapshot()?.key || "";
          pendingAdvanceAt = Date.now();
          setTimeout(checkPagination, 800);
          setTimeout(checkPagination, 1600);
        }
      };
      document.addEventListener("click", handleAdvanceClick, true);
      checkPagination();
      pollInterval = setInterval(checkPagination, 800);
      registerPaginationAdvanceCheck(SMARTRECRUITERS_SITE_NAME, checkPagination);
    }, () => {
      registerPaginationAdvanceCheck(SMARTRECRUITERS_SITE_NAME, undefined);
      if (pollInterval) clearInterval(pollInterval);
      if (handleAdvanceClick) document.removeEventListener("click", handleAdvanceClick, true);
    }];
  },
  jacobs: function (handle, hasClickedAutoFill) {
    let mutationObserver;
    let waitTimeout;
    let pollInterval;
    let handleNavClick;
    const siteName = "jacobs";
    function start() {
      const stepList = document.querySelector(JACOBS_STEP_LIST_SELECTOR);
      if (stepList) {
        const checkPagination = () => {
          const previousIndex = pageIndexBySite[siteName];
          const state = getJacobsStepState();
          const pendingAutofill = readJacobsPendingAutofill();
          const isPendingExpired = pendingAutofill && Date.now() - pendingAutofill.startedAt > JACOBS_PENDING_AUTOFILL_TTL_MS;
          const isSameOrigin = (() => {
            if (!pendingAutofill) return false;
            try {
              return new URL(pendingAutofill.href).origin === window.location.origin;
            } catch {
              return false;
            }
          })();
          if (pendingAutofill && state && !isPendingExpired && isSameOrigin && state.index > pendingAutofill.index && !isSubmitStepTitle(state.title)) {
            saveJacobsPendingAutofill(state);
            pageIndexBySite[siteName] = state.index;
            handle({
              delay: 1200,
              page_number: state.index,
              page_title: state.title
            });
            return;
          }
          if (pendingAutofill && (isPendingExpired || !isSameOrigin || state && (state.index < pendingAutofill.index || isSubmitStepTitle(state.title)))) sessionStorage.removeItem(JACOBS_PENDING_AUTOFILL_KEY);
          pageIndexBySite[siteName] = runJacobsPaginationCheck({
            currentIndex: previousIndex,
            getState: () => state,
            handle,
            hasClickedAutoFill,
            onStepChange: nextState => {
              window.dispatchEvent(new CustomEvent(JACOBS_STEP_CHANGE_EVENT, {
                detail: {
                  previousIndex,
                  state: nextState
                }
              }));
            }
          });
        };
        handleNavClick = event => {
          const target = event.target;
          const pendingAutofill = readJacobsPendingAutofill();
          const hasFreshPending = pendingAutofill && Date.now() - pendingAutofill.startedAt <= JACOBS_PENDING_AUTOFILL_TTL_MS;
          if (!hasClickedAutoFill && !hasFreshPending || !(target instanceof HTMLElement) || !target.closest(JACOBS_NAV_BUTTON_SELECTOR)) return;
          const state = getJacobsStepState();
          if (state && !isSubmitStepTitle(state.title)) saveJacobsPendingAutofill(state);
        };
        registerPaginationAdvanceCheck(siteName, checkPagination);
        document.addEventListener("click", handleNavClick, true);
        (mutationObserver = new MutationObserver(checkPagination)).observe(stepList, {
          attributes: true,
          attributeFilter: ["aria-current", "class"],
          childList: true,
          characterData: true,
          subtree: true
        });
        checkPagination();
        pollInterval = setInterval(checkPagination, 600);
      } else waitTimeout = setTimeout(start, 100);
    }
    return [start, () => {
      registerPaginationAdvanceCheck(siteName, undefined);
      clearTimeout(waitTimeout);
      if (handleNavClick) document.removeEventListener("click", handleNavClick, true);
      if (pollInterval) clearInterval(pollInterval);
      if (mutationObserver) mutationObserver.disconnect();
    }];
  },
  phenom: function (handle, hasClickedAutoFill) {
    let pollInterval;
    let didInitialSync = false;
    const getJobKey = () => {
      const url = new URL(window.location.href);
      return `${url.origin}${url.pathname}?jobSeqNo=${url.searchParams.get("jobSeqNo") || ""}`;
    };
    let jobKey = getJobKey();
    const cachedCursor = phenomStepCache.get(document);
    if (cachedCursor?.key === jobKey) {
      didInitialSync = true;
      pageIndexBySite[PHENOM_SITE_NAME] = cachedCursor.index;
    }
    const getUrlStepState = () => {
      const url = new URL(window.location.href);
      const step = Number(url.searchParams.get("step") || "0");
      const stepName = (url.searchParams.get("stepname") || "").toLowerCase();
      return {
        step: Number.isFinite(step) ? step : 0,
        stepName
      };
    };
    const getProgressStepState = () => {
      const progressTrack = document.querySelector(".slick-list, .slick-track");
      if (!progressTrack) return null;
      const stepItems = Array.from(progressTrack.querySelectorAll('li[role="button"]'));
      if (stepItems.length === 0) return null;
      const currentItem = stepItems.find(item => item.getAttribute("aria-current") === "step" || item.classList.contains("progress-current") || item.classList.contains("slick-current") || item.classList.contains("active")) ?? null;
      if (!currentItem) return null;
      const currentIndex = stepItems.indexOf(currentItem);
      if (currentIndex < 0) return null;
      const stepName = currentItem.querySelector(".title")?.textContent?.trim().toLowerCase() || currentItem.getAttribute("atm-value")?.trim().toLowerCase() || currentItem.getAttribute("atm-id")?.trim().toLowerCase() || "";
      return {
        step: currentIndex + 1,
        stepName,
        totalLength: stepItems.length
      };
    };
    return [function () {
      const checkPagination = () => {
        const applicationForm = document.querySelector("form.rjsf");
        if (!applicationForm) return;
        const currentJobKey = getJobKey();
        if (currentJobKey !== jobKey) {
          jobKey = currentJobKey;
          didInitialSync = false;
        }
        const urlState = getUrlStepState();
        const progressState = getProgressStepState();
        const step = (progressState?.step && progressState.step > 0 ? progressState.step : 0) || urlState.step;
        const stepName = progressState?.stepName || urlState.stepName;
        if (!didInitialSync) {
          if (step <= 0) return;
          didInitialSync = true;
          pageIndexBySite[PHENOM_SITE_NAME] = step;
          phenomStepCache.set(document, {
            key: jobKey,
            index: step
          });
          return;
        }
        const previousIndex = pageIndexBySite[PHENOM_SITE_NAME];
        const isTerminal = isPhenomTerminalStep(stepName);
        pageIndexBySite[PHENOM_SITE_NAME] = runPhenomPaginationCheck({
          currentIndex: previousIndex,
          state: {
            step,
            stepName
          },
          handle,
          hasClickedAutoFill
        });
        phenomStepCache.set(document, {
          key: jobKey,
          index: pageIndexBySite[PHENOM_SITE_NAME]
        });
        if (!isTerminal && step > previousIndex && hasClickedAutoFill) {
          setTimeout(() => {
            document.dispatchEvent(new CustomEvent("CheckAgentCoverLetter"));
          }, 300);
          setTimeout(() => {
            document.dispatchEvent(new CustomEvent("CheckAgentCoverLetter"));
          }, 1200);
          return;
        }
      };
      checkPagination();
      pollInterval = setInterval(checkPagination, 800);
    }, () => {
      clearInterval(pollInterval);
    }];
  },
  adpWorkforceNow: function (handle, hasClickedAutoFill) {
    let pollIntervalId;
    let pendingAdvance;
    let activeTransition;
    const nextButtonId = "ja_sv_cw_next_footer_btn";
    const prevButtonId = "ja_sv_cw_prev_footer_btn";
    const pendingAdvanceTtlMs = 10000;
    const retryTimeoutIds = new Set();
    let suppressAdvanceUntil = 0;
    function clearPendingAdvance() {
      pendingAdvance = undefined;
      retryTimeoutIds.forEach(clearTimeout);
      retryTimeoutIds.clear();
    }
    function abortActiveTransition() {
      activeTransition?.controller.abort();
      activeTransition = undefined;
    }
    function resetState() {
      clearPendingAdvance();
      abortActiveTransition();
    }
    function resetAndClearPage() {
      resetState();
      handle({
        clearOnly: true
      });
    }
    function checkStepAdvance() {
      const stepIndex = getAdpWorkforceNowStepIndex();
      const currentHref = window.location.href;
      if (activeTransition && (currentHref !== activeTransition.href || stepIndex !== null && stepIndex !== activeTransition.index) && (abortActiveTransition(), !pendingAdvance)) {
        handle({
          clearOnly: true
        });
        return;
      }
      if (!pendingAdvance) return;
      if (Date.now() >= pendingAdvance.expiresAt) {
        clearPendingAdvance();
        return;
      }
      if (stepIndex === null || stepIndex === pendingAdvance.index) return;
      if (stepIndex < pendingAdvance.index) {
        resetAndClearPage();
        return;
      }
      clearPendingAdvance();
      const abortController = new AbortController();
      activeTransition = {
        index: stepIndex,
        href: currentHref,
        controller: abortController
      };
      handle({
        delay: 1500,
        page_number: stepIndex + 1,
        page_title: "adp_wfn_next_click",
        transition: {
          signal: abortController.signal,
          isCurrent: () => window.location.href === currentHref && getAdpWorkforceNowStepIndex() === stepIndex
        }
      });
    }
    function handleClick(event) {
      if (!hasClickedAutoFill) return;
      const eventPath = event.composedPath();
      if (eventPath.some(node => node instanceof HTMLElement && node.id === ADP_WORKFORCENOW_RECAPTCHA_CONTINUE_BUTTON_ID)) {
        suppressAdvanceUntil = Date.now() + 5000;
        resetAndClearPage();
        return;
      }
      const footerButton = eventPath.find(node => node instanceof HTMLButtonElement && (node.id === nextButtonId || node.id === prevButtonId));
      if (!footerButton?.isConnected) return;
      if (footerButton.id === prevButtonId) {
        resetAndClearPage();
        return;
      }
      if (footerButton.innerText?.trim() === "Submit" || Date.now() <= suppressAdvanceUntil) return;
      const currentStepIndex = getAdpWorkforceNowStepIndex();
      if (currentStepIndex !== null) for (const delayMs of (pendingAdvance && checkStepAdvance(), clearPendingAdvance(), pendingAdvance = {
        index: currentStepIndex,
        expiresAt: Date.now() + pendingAdvanceTtlMs
      }, [800, 1600, 3000])) {
        const timeoutId = setTimeout(() => {
          retryTimeoutIds.delete(timeoutId);
          checkStepAdvance();
        }, delayMs);
        retryTimeoutIds.add(timeoutId);
      }
    }
    function handlePopState() {
      if (hasClickedAutoFill) resetAndClearPage();
    }
    return [() => {
      document.addEventListener("click", handleClick, true);
      window.addEventListener("popstate", handlePopState);
      pollIntervalId = setInterval(checkStepAdvance, 1000);
    }, () => {
      clearInterval(pollIntervalId);
      resetState();
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("popstate", handlePopState);
    }];
  },
  adpMyJobs: function (handle, hasClickedAutoFill) {
    let pollIntervalId;
    let handleClick;
    let didInitialSync = false;
    let lastStateKey = "";
    let lastState = null;
    let pendingAdvance = null;
    let pendingStartedAt = 0;
    let lastFiredAt = 0;
    let lastWaitReason = "";
    let pendingCapturedAt = 0;
    const normalizeText = text => (text || "").replace(/\s+/g, " ").trim();
    const summarizeState = state => ({
      workflowComponent: state?.workflowComponent || "",
      formFieldCount: state?.formFieldCount || 0,
      isTerminal: !!state?.isTerminal,
      restoredPending: !!state?.isRestoredPending
    });
    const logWaiting = (reason, currentState) => {
      if (reason !== lastWaitReason) {
        lastWaitReason = reason;
        console.info("[ADP MyJobs][Pagination] waiting for next page", {
          reason,
          pendingAgeMs: Date.now() - pendingStartedAt,
          previous: summarizeState(pendingAdvance),
          current: summarizeState(currentState)
        });
      }
    };
    const isVisible = element => {
      if (!(element instanceof HTMLElement) || element.closest("#tailorit-helper-id")) return false;
      const computedStyle = window.getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && element.getAttribute("aria-hidden") !== "true";
    };
    const getStepTitle = () => {
      const currentStepElement = Array.from(document.querySelectorAll('button, [role="button"], li, a, [aria-current="step"]')).find(candidate => {
        if (!isVisible(candidate)) return false;
        const candidateText = normalizeText(candidate.textContent).toLowerCase();
        return candidateText.includes("step status current") || candidate.getAttribute("aria-current") === "step" || candidate.classList.contains("current") || candidate.classList.contains("active");
      });
      const stepTitle = normalizeText(currentStepElement?.textContent).replace(/^step status current\s*/i, "").replace(/^current\s*/i, "");
      if (stepTitle) return stepTitle;
      const pageContainer = document.querySelector(".page-content-container[aria-label]");
      const containerLabel = normalizeText(pageContainer?.getAttribute("aria-label"));
      if (containerLabel) return containerLabel;
      const headingText = Array.from(document.querySelectorAll('h1, h2, h3, [role="heading"]')).filter(isVisible).map(heading => normalizeText(heading.textContent)).find(Boolean);
      return headingText || document.title || "adp_myjobs_step";
    };
    const getPageState = () => {
      const stepTitle = getStepTitle();
      const workflowComponent = new URL(window.location.href).searchParams.get("workflowComponent") || "";
      const fieldNames = Array.from(document.querySelectorAll("adp-form-group[data-name], input:not([type='hidden']), textarea, select, sdf-select-simple, sdf-radio-group, sdf-checkbox")).filter(isVisible).map(field => normalizeText(field.getAttribute("data-name") || field.getAttribute("name") || field.getAttribute("id") || field.getAttribute("aria-label") || field.textContent)).filter(Boolean).slice(0, 60);
      const formKey = fieldNames.join("|");
      const fingerprintHash = fieldNames.reduce((hash, fieldName) => {
        let nextHash = hash;
        for (const character of fieldName) nextHash = Math.imul(nextHash ^ character.charCodeAt(0), 16777619);
        return nextHash;
      }, 2166136261);
      const advanceButtons = Array.from(document.querySelectorAll(ADP_MYJOBS_ADVANCE_BUTTON_SELECTOR)).filter(button => isVisible(button) && isAdpMyJobsAdvanceButton(button));
      const isTerminal = advanceButtons.some(button => {
        const buttonText = normalizeText(button.textContent || button.getAttribute("value") || button.getAttribute("aria-label")).toLowerCase();
        return buttonText === "submit" || buttonText === "apply" || buttonText.includes("submit");
      });
      return {
        key: [window.location.pathname, window.location.search, window.location.hash, workflowComponent, document.title, stepTitle, formKey].join("\x1e"),
        formKey,
        formFieldCount: fieldNames.length,
        formFingerprint: (fingerprintHash >>> 0).toString(16),
        workflowComponent,
        title: stepTitle.toLowerCase(),
        isTerminal
      };
    };
    const findContinueButton = event => {
      for (const node of event.composedPath()) {
        if (!(node instanceof HTMLElement)) continue;
        const continueButton = node.closest?.(ADP_MYJOBS_ADVANCE_BUTTON_SELECTOR);
        if (continueButton?.isConnected && isVisible(continueButton) && isAdpMyJobsContinueButton(continueButton)) return continueButton;
      }
      return null;
    };
    const checkPageTransition = () => {
      const currentState = getPageState();
      if (!currentState) return;
      if (!didInitialSync) {
        didInitialSync = true;
        lastStateKey = currentState.key;
        lastState = currentState;
        const restoredPending = readAdpMyJobsPendingContinue();
        if (restoredPending) {
          pendingAdvance = {
            key: "",
            formFingerprint: restoredPending.formFingerprint,
            isRestoredPending: true,
            title: "",
            isTerminal: false
          };
          pendingStartedAt = restoredPending.startedAt;
          pendingCapturedAt = restoredPending.startedAt;
          console.info("[ADP MyJobs][Pagination] pending Continue restored after observer remount", {
            pendingAgeMs: Date.now() - pendingStartedAt,
            previous: summarizeState(pendingAdvance),
            current: summarizeState(currentState)
          });
        }
        console.info("[ADP MyJobs][Pagination] initial state captured", {
          current: summarizeState(currentState)
        });
        return;
      }
      if (pendingAdvance && !currentState.formFieldCount && Date.now() - pendingCapturedAt <= MAX_FORM_WAIT_MS) {
        pendingStartedAt = Date.now();
        saveAdpMyJobsPendingContinue(pendingAdvance, pendingStartedAt);
        logWaiting("next-page-form-not-ready", currentState);
        return;
      }
      const isPendingFresh = pendingAdvance && Date.now() - pendingStartedAt <= PENDING_TIMEOUT_MS;
      if (!isPendingFresh) {
        if (pendingAdvance) console.warn("[ADP MyJobs][Pagination] pending advance expired", {
          pendingAgeMs: Date.now() - pendingStartedAt,
          previous: summarizeState(pendingAdvance),
          current: summarizeState(currentState)
        });
        pendingAdvance = null;
        clearAdpMyJobsPendingContinue();
        if (currentState.key !== lastStateKey) {
          console.info("[ADP MyJobs][Pagination] state changed without captured Continue", {
            previous: summarizeState(lastState),
            current: summarizeState(currentState)
          });
          lastStateKey = currentState.key;
          lastState = currentState;
        }
        return;
      }
      if (pendingAdvance.isRestoredPending && !isAdpMyJobsRestoredPendingAdvanceReady({
        previousFormFingerprint: pendingAdvance.formFingerprint || "",
        currentFormFingerprint: currentState.formFingerprint || "",
        currentFormFieldCount: currentState.formFieldCount || 0
      })) {
        logWaiting(currentState.formFieldCount ? "restored-page-form-unchanged" : "next-page-form-not-ready", currentState);
        return;
      }
      if (!pendingAdvance.isRestoredPending && currentState.key === pendingAdvance.key) {
        logWaiting("page-key-unchanged", currentState);
        return;
      }
      if (pendingAdvance.formKey && !currentState.formKey && !pendingAdvance.isRestoredPending) {
        logWaiting("next-page-form-not-ready", currentState);
        return;
      }
      if (!pendingAdvance.isRestoredPending && pendingAdvance.formKey && currentState.formKey && currentState.formKey === pendingAdvance.formKey) {
        logWaiting("previous-page-form-still-rendered", currentState);
        return;
      }
      const previousState = pendingAdvance;
      pendingAdvance = null;
      clearAdpMyJobsPendingContinue();
      lastWaitReason = "";
      lastStateKey = currentState.key;
      lastState = currentState;
      const now = Date.now();
      if (now - lastFiredAt < FIRE_COOLDOWN_MS) return;
      lastFiredAt = now;
      const willStartAutofill = hasClickedAutoFill && !isAdpMyJobsTerminalStep(currentState);
      console.info("[ADP MyJobs][Pagination] page transition accepted", {
        previous: summarizeState(previousState),
        current: summarizeState(currentState),
        willStartAutofill
      });
      pageIndexBySite[ADP_MY_JOBS_SITE_KEY] = runAdpMyJobsPaginationCheck({
        currentIndex: pageIndexBySite[ADP_MY_JOBS_SITE_KEY],
        getState: () => currentState,
        handle,
        hasClickedAutoFill,
        previousFormKey: previousState.formKey,
        previousKey: previousState.key
      });
    };
    return [function () {
      handleClick = event => {
        if (!hasClickedAutoFill) return;
        const continueButton = findContinueButton(event);
        if (continueButton && (pendingAdvance = lastState || getPageState())) {
          pendingCapturedAt = pendingStartedAt = Date.now();
          saveAdpMyJobsPendingContinue(pendingAdvance, pendingStartedAt);
          lastWaitReason = "";
          console.info("[ADP MyJobs][Pagination] Continue captured", {
            source: event.isTrusted ? "native" : "programmatic",
            previous: summarizeState(pendingAdvance)
          });
          setTimeout(checkPageTransition, 800);
          setTimeout(checkPageTransition, 1600);
          setTimeout(checkPageTransition, 3000);
        }
      };
      document.addEventListener("click", handleClick, true);
      console.info("[ADP MyJobs][Pagination] observer registered", {
        hasClickedAutoFill
      });
      checkPageTransition();
      pollIntervalId = setInterval(checkPageTransition, 800);
      registerPaginationAdvanceCheck(ADP_MY_JOBS_SITE_KEY, checkPageTransition);
    }, () => {
      registerPaginationAdvanceCheck(ADP_MY_JOBS_SITE_KEY, undefined);
      if (pollIntervalId) clearInterval(pollIntervalId);
      if (handleClick) document.removeEventListener("click", handleClick, true);
    }];
  },
  paycomonline: function (handle, hasClickedAutoFill) {
    let pollIntervalId;
    let handleClick;
    let didInitialSync = false;
    let lastStateKey = "";
    let lastState = null;
    let pendingAdvance = null;
    let pendingStartedAt = 0;
    let lastFiredAt = 0;
    const normalizeText = text => (text || "").replace(/\s+/g, " ").trim();
    const isVisible = element => {
      if (!(element instanceof HTMLElement) || element.closest("#tailorit-helper-id") || element.hidden || element.getAttribute("aria-hidden") === "true") return false;
      const computedStyle = window.getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && computedStyle.display !== "none" && computedStyle.visibility !== "hidden";
    };
    const getFormRoot = () => document.querySelector("[data-testid='application-form']") || document.querySelector("form") || document.querySelector("main") || document.body;
    const getPageState = () => {
      const formRoot = getFormRoot() as HTMLElement;
      if (!formRoot) return null;
      const headings = Array.from(formRoot.querySelectorAll('h1, h2, h3, legend, [role="heading"]')).filter(isVisible).map(heading => normalizeText(heading.textContent)).filter(Boolean);
      const fieldNames = Array.from(formRoot.querySelectorAll("input:not([type='hidden']):not([type='button']):not([type='submit']):not([type='reset']), textarea, select, [role='radio'], [role='checkbox'], [aria-required='true'], label, legend")).filter(isVisible).map(field => normalizeText(field.getAttribute("data-testid") || field.getAttribute("name") || field.getAttribute("id") || field.getAttribute("aria-label") || field.getAttribute("value") || field.textContent)).filter(Boolean).slice(0, 80);
      const formText = normalizeText(formRoot.innerText || formRoot.textContent).slice(0, 600);
      const formKey = [headings.join("|"), fieldNames.join("|"), formText].filter(Boolean).join("|");
      const advanceButtons = Array.from(formRoot.querySelectorAll(PAYCOMONLINE_ADVANCE_BUTTON_SELECTOR)).filter(button => isVisible(button) && isPaycomOnlineAdvanceButton(button));
      const isTerminal = advanceButtons.some(button => !isPaycomOnlineContinueButton(button));
      const title = headings[0] || normalizeText(document.title) || "paycomonline_next_page";
      return {
        key: [window.location.pathname, window.location.search, window.location.hash, document.title, formKey].join("\x1e"),
        formKey,
        title: title.toLowerCase(),
        isTerminal
      };
    };
    const findContinueButton = event => {
      for (const node of event.composedPath()) {
        if (!(node instanceof HTMLElement)) continue;
        const continueButton = node.closest?.(PAYCOMONLINE_ADVANCE_BUTTON_SELECTOR);
        if (continueButton?.isConnected && isVisible(continueButton) && isPaycomOnlineContinueButton(continueButton)) return continueButton;
      }
      return null;
    };
    const checkPageTransition = () => {
      const currentState = getPageState();
      if (!currentState) return;
      if (!didInitialSync) {
        didInitialSync = true;
        lastStateKey = currentState.key;
        lastState = currentState;
        return;
      }
      const isPendingFresh = pendingAdvance && Date.now() - pendingStartedAt <= PENDING_TIMEOUT_MS;
      if (!isPendingFresh) {
        pendingAdvance = null;
        if (currentState.key !== lastStateKey) {
          lastStateKey = currentState.key;
          lastState = currentState;
        }
        return;
      }
      if (currentState.key === pendingAdvance.key || pendingAdvance.formKey && !currentState.formKey || pendingAdvance.formKey && currentState.formKey && currentState.formKey === pendingAdvance.formKey) return;
      const previousState = pendingAdvance;
      pendingAdvance = null;
      lastStateKey = currentState.key;
      lastState = currentState;
      const now = Date.now();
      if (!(now - lastFiredAt < FIRE_COOLDOWN_MS)) {
        lastFiredAt = now;
        pageIndexBySite[PAYCOMONLINE_SITE_KEY] = runPaycomOnlinePaginationCheck({
          currentIndex: pageIndexBySite[PAYCOMONLINE_SITE_KEY],
          getState: () => currentState,
          handle,
          hasClickedAutoFill,
          previousFormKey: previousState.formKey,
          previousKey: previousState.key
        });
      }
    };
    return [function () {
      handleClick = event => {
        if (!hasClickedAutoFill) return;
        const continueButton = findContinueButton(event);
        if (continueButton) {
          pendingAdvance = lastState || getPageState();
          pendingStartedAt = Date.now();
          setTimeout(checkPageTransition, 800);
          setTimeout(checkPageTransition, 1600);
          setTimeout(checkPageTransition, 3000);
        }
      };
      document.addEventListener("click", handleClick, true);
      checkPageTransition();
      pollIntervalId = setInterval(checkPageTransition, 800);
      registerPaginationAdvanceCheck(PAYCOMONLINE_SITE_KEY, checkPageTransition);
    }, () => {
      registerPaginationAdvanceCheck(PAYCOMONLINE_SITE_KEY, undefined);
      if (pollIntervalId) clearInterval(pollIntervalId);
      if (handleClick) document.removeEventListener("click", handleClick, true);
    }];
  },
  adpRecruiting: function (handle, hasClickedAutoFill) {
    let pollIntervalId;
    let handleClick;
    let cursor = {
      didInitialSync: false,
      key: ""
    };
    function isSubmitClickTarget(target) {
      if (!(target instanceof Element)) return false;
      const button = target.closest("button, input[type='submit'], input[type='button'], [role='button']");
      if (!button) return false;
      const buttonText = (button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().toLowerCase();
      return buttonText.includes("submit application") || buttonText === "submit";
    }
    return [function () {
      handleClick = event => {
        if (isSubmitClickTarget(event.target)) cursor = ({
          ...cursor,
          skipNextChange: true
        } as any);
      };
      document.addEventListener("click", handleClick, true);
      pollIntervalId = setInterval(() => {
        const checkResult = runAdpRecruitingPaginationCheck({
          cursor,
          key: getAdpRecruitingStepKey(),
          location: window.location.pathname + window.location.search,
          handle,
          hasClickedAutoFill,
          pageNumber: pageIndexBySite[ADP_RECRUITING_SITE_KEY] + 1
        });
        cursor = checkResult.cursor;
        if (checkResult.fired) pageIndexBySite[ADP_RECRUITING_SITE_KEY] += 1;
      }, 1000);
    }, () => {
      if (pollIntervalId) clearInterval(pollIntervalId);
      if (handleClick) document.removeEventListener("click", handleClick, true);
    }];
  },
  brassring: function (handle, hasClickedAutoFill) {
    let pollIntervalId;
    let didInitialSync = false;
    let lastStateKey = "";
    let lastFiredAt = 0;
    const normalizeText = text => (text || "").replace(/\s+/g, " ").trim();
    const isVisible = element => {
      if (!(element instanceof HTMLElement)) return false;
      const computedStyle = window.getComputedStyle(element);
      return computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && element.getAttribute("aria-hidden") !== "true";
    };
    const getApplyRoot = () => document.querySelector("#applyFlow") || document.querySelector("#applyForm") || document.body;
    const getStepTitle = root => {
      const heading = Array.from(root.querySelectorAll("h1, [role='heading']")).find(candidate => {
        if (!isVisible(candidate)) return false;
        const headingText = normalizeText(candidate.textContent);
        return !!headingText && !/electronic combat solutions/i.test(headingText);
      });
      return normalizeText(heading?.textContent || document.title.split("(")[0]);
    };
    const getCompletionPercent = root => {
      const rootText = normalizeText(root.textContent);
      const percentMatch = rootText.match(/Percent of application completed\s*(\d+)%/i);
      if (percentMatch) return Number(percentMatch[1]);
      const progressValue = Array.from(root.querySelectorAll("[aria-valuenow], progress")).map(progressElement => {
        const rawValue = progressElement.getAttribute("aria-valuenow") || String(progressElement.value || "");
        return rawValue ? Number(rawValue) : NaN;
      }).find(value => Number.isFinite(value) && value >= 0);
      return Number.isFinite(progressValue) && progressValue || 0;
    };
    const getPageState = () => {
      const applyRoot = getApplyRoot();
      if (!applyRoot) return null;
      const title = getStepTitle(applyRoot).toLowerCase();
      const percent = getCompletionPercent(applyRoot);
      const stateKey = `${percent}:${title}`;
      const submitButton = Array.from(applyRoot.querySelectorAll<HTMLButtonElement>("button, input[type='button'], input[type='submit'], a")).find(button => {
        if (!isVisible(button)) return false;
        const buttonText = normalizeText(button.textContent || button.value).toLowerCase();
        return buttonText === "submit" || buttonText.includes("submit application");
      });
      return {
        key: stateKey,
        percent,
        title,
        isTerminal: !!submitButton || title.includes("review") || title.includes("submit") || title.includes("summary")
      };
    };
    return [function () {
      pollIntervalId = setInterval(() => {
        const state = getPageState();
        if (!state || !state.key) return;
        if (!didInitialSync) {
          didInitialSync = true;
          lastStateKey = state.key;
          pageIndexBySite[BRASSRING_SITE_KEY] = state.percent || 1;
          return;
        }
        if (state.key === lastStateKey) return;
        if (state.percent <= 0) {
          lastStateKey = state.key;
          return;
        }
        const percent = state.percent;
        const hasProgressed = percent > pageIndexBySite[BRASSRING_SITE_KEY];
        if (!hasProgressed) {
          lastStateKey = state.key;
          return;
        }
        const now = Date.now();
        if (hasClickedAutoFill && now - lastFiredAt >= FIRE_COOLDOWN_MS) {
          lastFiredAt = now;
          handle({
            clearOnly: state.isTerminal,
            delay: state.isTerminal ? undefined : 1200,
            page_number: percent,
            page_title: state.title || "brassring_next_page"
          });
        }
        lastStateKey = state.key;
        pageIndexBySite[BRASSRING_SITE_KEY] = percent;
      }, 800);
    }, () => {
      if (pollIntervalId) clearInterval(pollIntervalId);
    }];
  },
  oraclecloud: function (handle, hasClickedAutoFill) {
    let pollIntervalId;
    let handleClick;
    const checkPagination = () => {
      const stepState = getOracleCloudStepState();
      const pendingContinue = readOracleCloudPendingAutofill();
      const isPendingExpired = pendingContinue && Date.now() - pendingContinue.startedAt > ORACLECLOUD_PENDING_AUTOFILL_TTL_MS;
      const isSameOrigin = !!pendingContinue && isSameOriginUrl(pendingContinue.href);
      const isPendingActive = !!(pendingContinue && !isPendingExpired && isSameOrigin);
      let didFireAdvance = false;
      pageIndexBySite[ORACLECLOUD_SITE_KEY] = runOracleCloudPaginationCheck({
        currentIndex: pageIndexBySite[ORACLECLOUD_SITE_KEY],
        getState: () => stepState,
        handle: pageChange => {
          if (isPendingActive && pendingContinue && stepState.index > pendingContinue.index) didFireAdvance = true;
          handle(pageChange);
        },
        hasClickedAutoFill: hasClickedAutoFill || isPendingActive,
        pendingIndex: isPendingActive ? pendingContinue?.index : undefined
      });
      if (didFireAdvance) {
        saveOracleCloudPendingAutofill(stepState);
        return;
      }
      if (pendingContinue && (isPendingExpired || !isSameOrigin || !stepState.isApplySection || stepState.isTerminal || stepState.index < pendingContinue.index)) clearOracleCloudPendingAutofill();
    };
    return [function () {
      handleClick = event => {
        const target = event.target;
        const pendingContinue = readOracleCloudPendingAutofill();
        const isPendingFresh = pendingContinue && Date.now() - pendingContinue.startedAt <= ORACLECLOUD_PENDING_AUTOFILL_TTL_MS;
        if (!hasClickedAutoFill && !isPendingFresh || !(target instanceof HTMLElement)) return;
        const button = target.closest(ORACLECLOUD_BUTTON_SELECTOR);
        if (!isOracleCloudNavButton(button)) return;
        const stepState = getOracleCloudStepState();
        saveOracleCloudPendingAutofill(stepState);
      };
      document.addEventListener("click", handleClick, true);
      checkPagination();
      pollIntervalId = setInterval(() => {
        checkPagination();
      }, 800);
      registerPaginationAdvanceCheck(ORACLECLOUD_SITE_KEY, checkPagination);
    }, () => {
      registerPaginationAdvanceCheck(ORACLECLOUD_SITE_KEY, undefined);
      if (handleClick) document.removeEventListener("click", handleClick, true);
      if (pollIntervalId) clearInterval(pollIntervalId);
    }];
  },
  adobe: function (handle, hasClickedAutoFill) {
    let mutationObserver;
    let retryTimeoutId;
    const siteKey = "adobe";
    function startObserving() {
      const progressBarList = document.querySelector(".progressbarlist");
      const currentStep = document.querySelector('li[role="button"].slick-current');
      if (progressBarList && currentStep) {
        const steps = Array.from(document.querySelectorAll('.progressbarlist li[role="button"]'));
        if (steps.length > 0 && pageIndexBySite[siteKey] === 0) {
          const initialIndex = steps.indexOf(currentStep);
          if (initialIndex >= 0) pageIndexBySite[siteKey] = initialIndex;
        }
        (mutationObserver = new MutationObserver(() => {
          const currentStep = document.querySelector('li[role="button"].slick-current');
          if (!currentStep) return;
          const steps = Array.from(document.querySelectorAll('.progressbarlist li[role="button"]'));
          const currentIndex = steps.indexOf(currentStep);
          const stepCount = steps.length;
          const stepTitle = currentStep.getAttribute("atm-value")?.toLowerCase() || currentStep.querySelector(".title")?.textContent?.trim().toLowerCase() || "";
          if (currentIndex >= 0 && currentIndex > pageIndexBySite[siteKey] && currentIndex < stepCount && hasClickedAutoFill && stepTitle !== "review" && !stepTitle.includes("review")) {
            handle({
              delay: 1500,
              page_number: currentIndex + 1,
              page_title: stepTitle
            });
            pageIndexBySite[siteKey] = currentIndex;
            return;
          }
          if (currentIndex >= 0 && pageIndexBySite[siteKey] < currentIndex) pageIndexBySite[siteKey] = currentIndex;
        })).observe(progressBarList, {
          attributes: true,
          attributeFilter: ["class"],
          childList: false,
          subtree: true
        });
      } else retryTimeoutId = setTimeout(startObserving, 100);
    }
    return [startObserving, () => {
      clearTimeout(retryTimeoutId);
      if (mutationObserver) mutationObserver.disconnect();
    }];
  },
  walmart: function (handle, hasClickedAutoFill) {
    let mutationObserver;
    let scheduler;
    let pollIntervalId;
    let retryTimeoutId;
    let cursor = {
      key: "",
      pageNumber: pageIndexBySite.walmart || 1,
      didInitialSync: false
    };
    const siteKey = "walmart";
    const checkPagination = () => {
      cursor = runWalmartPaginationCheck({
        cursor,
        handle,
        hasClickedAutoFill,
        onStepChange: stepState => {
          window.dispatchEvent(new CustomEvent(WALMART_STEP_CHANGE_EVENT, {
            detail: {
              state: stepState
            }
          }));
        }
      });
      pageIndexBySite[siteKey] = cursor.pageNumber;
    };
    function startObserving() {
      if (!document.body) {
        retryTimeoutId = setTimeout(startObserving, 100);
        return;
      }
      checkPagination();
      registerPaginationAdvanceCheck(siteKey, checkPagination);
      scheduler = createSingleFlightScheduler({
        run: checkPagination,
        schedule: task => setTimeout(task, 100),
        cancel: timeoutId => clearTimeout(timeoutId)
      });
      (mutationObserver = new MutationObserver(scheduler.schedule)).observe(document.body, {
        attributes: true,
        attributeFilter: ["aria-current", "aria-expanded", "aria-hidden", "class", "data-testid", "disabled", "hidden"],
        childList: true,
        subtree: true
      });
      pollIntervalId = setInterval(checkPagination, 600);
    }
    return [startObserving, () => {
      registerPaginationAdvanceCheck(siteKey, undefined);
      if (retryTimeoutId) clearTimeout(retryTimeoutId);
      if (pollIntervalId) clearInterval(pollIntervalId);
      if (mutationObserver) mutationObserver.disconnect();
      scheduler?.cancel();
    }];
  },
  amazon: function (handle, hasClickedAutoFill) {
    let pollIntervalId;
    return [function () {
      pollIntervalId = setInterval(() => {
        const progressMenu = document.querySelector("#my-progress-menu");
        if (!progressMenu) return;
        const formItems = Array.from(progressMenu.querySelectorAll("li.form-list-item"));
        const activeItem = formItems.find(item => item.classList.contains("active") || item.classList.contains("next-form"));
        if (!activeItem) return;
        const currentIndex = formItems.indexOf(activeItem);
        const itemCount = formItems.length;
        const navLink = activeItem.querySelector(".form-link.nav-link");
        const stepTitle = (navLink?.textContent?.trim() || "").toLowerCase();
        if (pageIndexBySite[AMAZON_SITE_KEY] === 0 && currentIndex >= 0) {
          pageIndexBySite[AMAZON_SITE_KEY] = currentIndex;
          return;
        }
        if (currentIndex > pageIndexBySite[AMAZON_SITE_KEY] && currentIndex < itemCount && hasClickedAutoFill && !stepTitle.includes("review") && !stepTitle.includes("submit")) {
          handle({
            delay: 1500,
            page_number: currentIndex + 1,
            page_title: stepTitle
          });
          pageIndexBySite[AMAZON_SITE_KEY] = currentIndex;
        } else if (currentIndex > pageIndexBySite[AMAZON_SITE_KEY]) pageIndexBySite[AMAZON_SITE_KEY] = currentIndex;
      }, 1000);
    }, () => pollIntervalId ? clearInterval(pollIntervalId) : undefined];
  },
  apple: function (handle, hasClickedAutoFill) {
    let pollIntervalId;
    let didInitialSync = false;
    return [function () {
      pollIntervalId = setInterval(() => {
        const progressList = document.querySelector("ol.apply-progress-steps");
        if (!progressList) return;
        const steps = Array.from(progressList.querySelectorAll("li.apply-progress-step"));
        if (steps.length === 0) return;
        const currentStep = steps.find(step => step.getAttribute("aria-current") === "step");
        if (!currentStep) return;
        const currentIndex = steps.indexOf(currentStep);
        const stepCount = steps.length;
        const labelSpan = currentStep.querySelector(".apply-progress-label span");
        const stepTitle = labelSpan?.textContent?.trim().toLowerCase() || "";
        if (!didInitialSync && currentIndex >= 0) {
          didInitialSync = true;
          pageIndexBySite[APPLE_SITE_KEY] = currentIndex;
          return;
        }
        if (currentIndex > pageIndexBySite[APPLE_SITE_KEY] && currentIndex < stepCount - 1 && hasClickedAutoFill && !stepTitle.includes("review")) {
          handle({
            delay: 1500,
            page_number: currentIndex + 1,
            page_title: stepTitle
          });
          pageIndexBySite[APPLE_SITE_KEY] = currentIndex;
          return;
        }
        if (pageIndexBySite[APPLE_SITE_KEY] < currentIndex) pageIndexBySite[APPLE_SITE_KEY] = currentIndex;
      }, 1000);
    }, () => {
      clearInterval(pollIntervalId);
    }];
  },
  google: function (handle, hasClickedAutoFill) {
    let pollIntervalId;
    let lastFormsPage = 0;
    let didInitialFormsSync = false;
    let didInitialStepperSync = false;
    let lastDispatchedIndex = -1;
    const isGoogleForms = () => window.location.hostname === "docs.google.com" && window.location.pathname.startsWith("/forms/");
    const normalizeText = text => (text || "").replace(/\s+/g, " ").trim();
    const getStepperState = () => {
      const selectedTab = Array.from(document.querySelectorAll('div[role="tablist"][aria-label="Application stepper"] button[role="tab"][aria-selected="true"]')).find(tab => {
        const rect = tab.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      }) ?? null;
      if (!selectedTab) return {
        idx: -1,
        label: ""
      };
      const tabList = selectedTab.closest('div[role="tablist"][aria-label="Application stepper"]');
      const tabs = tabList ? Array.from(tabList.querySelectorAll('button[role="tab"]')) : [];
      const ariaLabel = selectedTab.getAttribute("aria-label")?.trim() || "";
      const stepMatch = ariaLabel.match(/^Step\s*(\d+)\b/i);
      const stepIndex = stepMatch ? Number(stepMatch[1]) - 1 : tabs.indexOf(selectedTab);
      const stepLabel = normalizeText(selectedTab.querySelector("span.JjWAne")?.textContent || selectedTab.textContent || ariaLabel);
      return {
        idx: stepIndex,
        label: stepLabel.toLowerCase()
      };
    };
    const firePageChange = (pageNumber, pageTitle) => {
      if (pageTitle.includes("review")) handle({
        clearOnly: true,
        page_number: pageNumber,
        page_title: pageTitle
      });else handle({
        delay: 1200,
        page_number: pageNumber,
        page_title: pageTitle
      });
    };
    return [function () {
      if (isGoogleForms()) {
        pollIntervalId = setInterval(() => {
          const progressElement = document.querySelector(".HZh16d");
          const progressText = (progressElement?.textContent ?? "").trim();
          const pageMatch = progressText.match(/\b(\d+)\s*(?:of|\/)\s*(\d+)/i);
          const currentPage = pageMatch ? parseInt(pageMatch[1], 10) : progressText.match(/(\d+)/)?.[1] ? parseInt(progressText.match(/(\d+)/)[1], 10) : 0;
          const totalPages = pageMatch ? parseInt(pageMatch[2], 10) : 0;
          if (!didInitialFormsSync) {
            lastFormsPage = currentPage;
            didInitialFormsSync = true;
            return;
          }
          const isLastPage = totalPages > 0 && currentPage >= totalPages;
          if (currentPage > lastFormsPage && hasClickedAutoFill && currentPage > 0 && !isLastPage) {
            handle({
              delay: 1500,
              page_number: currentPage,
              page_title: `forms_page_${currentPage}`
            });
            lastFormsPage = currentPage;
          } else if (currentPage >= 0) lastFormsPage = currentPage;
        }, 800);
        return;
      }
      const checkStepper = () => {
        const {
          idx: stepIndex,
          label: stepLabel
        } = getStepperState();
        if (!(stepIndex < 0)) {
          if (didInitialStepperSync) {
            if (stepIndex > pageIndexBySite[GOOGLE_SITE_KEY] && hasClickedAutoFill) {
              const pageTitle = stepLabel || `step_${stepIndex}`;
              firePageChange(stepIndex, pageTitle);
              pageIndexBySite[GOOGLE_SITE_KEY] = stepIndex;
            } else if (stepIndex >= 0) pageIndexBySite[GOOGLE_SITE_KEY] = stepIndex;
          } else {
            pageIndexBySite[GOOGLE_SITE_KEY] = stepIndex;
            didInitialStepperSync = true;
          }
          if (stepIndex !== lastDispatchedIndex) {
            lastDispatchedIndex = stepIndex;
            window.dispatchEvent(new CustomEvent(GOOGLE_STEP_CHANGE_EVENT));
          }
        }
      };
      checkStepper();
      pollIntervalId = setInterval(checkStepper, 500);
    }, () => {
      if (pollIntervalId) clearInterval(pollIntervalId);
    }];
  },
  cisco: function (handle, hasClickedAutoFill) {
    let pollIntervalId;
    let lastDispatchedStep = -1;
    const getStepFromUrl = () => {
      const url = new URL(window.location.href);
      const stepNumber = Number(url.searchParams.get("step") || "0");
      const stepName = (url.searchParams.get("stepname") || "").trim();
      return {
        index: Number.isFinite(stepNumber) ? stepNumber : 0,
        title: stepName || `step-${stepNumber || 0}`
      };
    };
    return [function () {
      pollIntervalId = setInterval(() => {
        const {
          index: stepIndex,
          title: stepTitle
        } = getStepFromUrl();
        if (!(stepIndex <= 0)) {
          if (pageIndexBySite[CISCO_SITE_KEY] === 0) {
            pageIndexBySite[CISCO_SITE_KEY] = stepIndex;
            lastDispatchedStep = stepIndex;
            return;
          }
          if (stepIndex > pageIndexBySite[CISCO_SITE_KEY] && stepIndex <= 10 && hasClickedAutoFill) {
            handle({
              delay: 1200,
              page_number: stepIndex,
              page_title: stepTitle
            });
            pageIndexBySite[CISCO_SITE_KEY] = stepIndex;
            return;
          }
          if (stepIndex < pageIndexBySite[CISCO_SITE_KEY]) pageIndexBySite[CISCO_SITE_KEY] = stepIndex;else if (stepIndex > pageIndexBySite[CISCO_SITE_KEY]) pageIndexBySite[CISCO_SITE_KEY] = stepIndex;
          if (stepIndex !== lastDispatchedStep) {
            const isNavigatingBack = lastDispatchedStep >= 0 && stepIndex < lastDispatchedStep;
            lastDispatchedStep = stepIndex;
            window.dispatchEvent(new CustomEvent(CISCO_STEP_CHANGE_EVENT));
            if (isNavigatingBack) setTimeout(() => {
              window.dispatchEvent(new CustomEvent(CISCO_STEP_CHANGE_EVENT));
            }, 400);
          }
        }
      }, 500);
    }, () => {
      clearInterval(pollIntervalId);
    }];
  },
  isolved: function (handle, hasClickedAutoFill) {
    return observeIsolvedPagination(handle, hasClickedAutoFill);
  },
  successfactors: function (handle, hasClickedAutoFill) {
    let pollIntervalId;
    const clickListenerTarget = document;
    const handleNextClick = event => {
      if (!hasClickedAutoFill || !(event.target instanceof Element)) return;
      const nextButton = event.target.closest('button[title="Next"][name="Next"][type="button"]');
      if (!(!nextButton || nextButton.matches(":disabled") || nextButton.getAttribute("aria-disabled") === "true")) markSuccessFactorsContinueAutofillPending();
    };
    const parseLegacyPageState = legacyKey => legacyKey === "page_one" ? {
      key: "profile",
      pageNumber: 1,
      didInitialSync: true
    } : legacyKey === "page_two" ? {
      key: "questions",
      pageNumber: 2,
      didInitialSync: true
    } : {
      key: legacyKey,
      pageNumber: pageIndexBySite[SUCCESSFACTORS_SITE_KEY] || 1,
      didInitialSync: true
    };
    const loadPageState = () => {
      try {
        const storedValue = sessionStorage.getItem(PAGE_STATE_STORAGE_KEY);
        if (!storedValue) return {
          key: "",
          pageNumber: pageIndexBySite[SUCCESSFACTORS_SITE_KEY] || 1,
          didInitialSync: false
        };
        try {
          const parsedState = JSON.parse(storedValue);
          if (parsedState && typeof parsedState.key === "string" && typeof parsedState.pageNumber === "number") return {
            key: parsedState.key,
            pageNumber: parsedState.pageNumber,
            didInitialSync: !!parsedState.didInitialSync
          };
        } catch {}
        return parseLegacyPageState(storedValue);
      } catch {
        return {
          key: "",
          pageNumber: pageIndexBySite[SUCCESSFACTORS_SITE_KEY] || 1,
          didInitialSync: false
        };
      }
    };
    const savePageState = cursor => {
      try {
        sessionStorage.setItem(PAGE_STATE_STORAGE_KEY, JSON.stringify(cursor));
      } catch (error) {
        console.error("[SuccessFactors] Failed to save page state:", error);
      }
    };
    return [function () {
      const checkPagination = () => {
        const cursor = loadPageState();
        const hasPendingContinueAutofill = hasSuccessFactorsPendingContinueAutofill(cursor.key);
        const nextCursor = runSuccessFactorsPaginationCheck({
          cursor,
          getState: () => getSuccessFactorsStepState(),
          handle,
          hasPendingContinueAutofill
        });
        if (nextCursor.key !== cursor.key || nextCursor.pageNumber !== cursor.pageNumber || nextCursor.didInitialSync !== cursor.didInitialSync) {
          const didStepChange = cursor.didInitialSync && !!cursor.key && nextCursor.key !== cursor.key;
          pageIndexBySite[SUCCESSFACTORS_SITE_KEY] = nextCursor.pageNumber;
          savePageState(nextCursor);
          if (hasPendingContinueAutofill && didStepChange) clearSuccessFactorsPendingContinueAutofill();
        }
      };
      clickListenerTarget.addEventListener("click", handleNextClick, true);
      checkPagination();
      pollIntervalId = setInterval(checkPagination, 1000);
    }, () => {
      if (pollIntervalId) clearInterval(pollIntervalId);
      clickListenerTarget.removeEventListener("click", handleNextClick, true);
    }];
  }
};
