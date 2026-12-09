import { useAutofillResultStore } from "../../store/autofill-result";
import { accountFlowTiming } from "../../sites/myworkday/rules-contract";
import { PRE_AUTOFILL_ACCOUNT_SETUP_MISSING_STEPS_KEY, PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_KEY, WORKDAY_FORGOT_PASSWORD_SUBMIT_MESSAGE_KEY, WORKDAY_FORGOT_PASSWORD_SUBMIT_MESSAGE_EVENT, PRE_AUTOFILL_ACCOUNT_SETUP_PROMPT_DELAY_MS, PRE_AUTOFILL_ACCOUNT_SETUP_PROGRESS_TITLE, PRE_AUTOFILL_ACCOUNT_STANDARD_READY_CHECK_INTERVAL_MS, PRE_AUTOFILL_ACCOUNT_FLOW_FILLING_MODE, PRE_AUTOFILL_ACCOUNT_FLOW_SESSION_KEY, PRE_AUTOFILL_ACCOUNT_TRANSITION_SESSION_KEY, PRE_AUTOFILL_ACCOUNT_FLOW_PROGRESS_TYPE, PRE_AUTOFILL_ACCOUNT_CREDENTIALS_CHANGED_EVENT, PRE_AUTOFILL_ACCOUNT_TRANSITION_CHANGED_EVENT, PRE_AUTOFILL_ACCOUNT_PASSWORD_WAIT_TIMEOUT_MS, PRE_AUTOFILL_ACCOUNT_TRANSITION_TTL_MS, PRE_AUTOFILL_ACCOUNT_SUBMIT_REFRESH_DEBOUNCE_MS, PRE_AUTOFILL_ACCOUNT_STEP_LABELS, PRE_AUTOFILL_ACCOUNT_REGISTRATION_ENTRY_STEPS, PRE_AUTOFILL_ACCOUNT_REGISTRATION_FORM_STEPS, PRE_AUTOFILL_ACCOUNT_REGISTRATION_STEPS, PRE_AUTOFILL_ACCOUNT_SIGN_IN_FORM_STEPS, PRE_AUTOFILL_ACCOUNT_SIGN_IN_STEPS, PRE_AUTOFILL_ACCOUNT_RESET_PASSWORD_STEPS, PRE_AUTOFILL_ACCOUNT_FLOW_CONFIG, PRE_AUTOFILL_ACCOUNT_FLOW_STATES } from "../../constants/fill/pre-autofill-flow";
export { PRE_AUTOFILL_ACCOUNT_SETUP_MISSING_STEPS_KEY };
export { PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_KEY };
export { WORKDAY_FORGOT_PASSWORD_SUBMIT_MESSAGE_KEY };
export { WORKDAY_FORGOT_PASSWORD_SUBMIT_MESSAGE_EVENT };
export { PRE_AUTOFILL_ACCOUNT_SETUP_PROMPT_DELAY_MS };
export { PRE_AUTOFILL_ACCOUNT_SETUP_PROGRESS_TITLE };
export function getPreAutofillAccountSetupMissingSteps(userAutoFillResponse) {
  const missingSteps = userAutoFillResponse?.[PRE_AUTOFILL_ACCOUNT_SETUP_MISSING_STEPS_KEY];
  return Array.isArray(missingSteps) ? missingSteps.filter(step => typeof step === "string") : [];
}
function isAccountSetupDebugEnabled() {
  try {
    return window.localStorage?.getItem("TAILORIT_DEBUG_ACCOUNT_SETUP") === "1" || window.sessionStorage?.getItem("TAILORIT_DEBUG_ACCOUNT_SETUP") === "1";
  } catch {
    return false;
  }
}
export function debugPreAutofillAccountSetup(scope, eventName, details) {
  if (!isAccountSetupDebugEnabled()) return;
  const logPrefix = scope === "ui" ? "[workday-account-setup-ui]" : "[workday-account-setup]";
  console.debug(logPrefix, eventName, {
    ...details,
    timestamp: Date.now()
  });
}
function getSessionStorage() {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}
function isPreAutofillFlowSession(value, pageKinds) {
  if (!value || typeof value !== "object") return false;
  const session = value;
  return pageKinds.includes(session.pageKind) && Array.isArray(session.completedSteps) && session.completedSteps.every(step => typeof step === "string") && (typeof session.currentStep === "string" || session.currentStep === null) && (session.status === "running" || session.status === "completed") && typeof session.updatedAt === "number";
}
export function createPreAutofillFlowSessionStore({
  storageKey,
  pageKinds
}) {
  function getSession() {
    const storage = getSessionStorage();
    if (!storage) return null;
    try {
      const rawSession = storage.getItem(storageKey);
      if (!rawSession) return null;
      const parsedSession = JSON.parse(rawSession);
      return isPreAutofillFlowSession(parsedSession, pageKinds) ? parsedSession : null;
    } catch {
      return null;
    }
  }
  function hasRunningSession() {
    return getSession()?.status === "running";
  }
  return {
    get: getSession,
    save: function (session) {
      const storage = getSessionStorage();
      if (storage) storage.setItem(storageKey, JSON.stringify({
        ...session,
        updatedAt: Date.now()
      }));
    },
    clear: function () {
      const storage = getSessionStorage();
      if (storage) storage.removeItem(storageKey);
    },
    hasRunning: hasRunningSession
  };
}
export function appendCompletedPreAutofillStep(completedSteps, step) {
  return completedSteps.includes(step) ? completedSteps : [...completedSteps, step];
}
function normalizeProgressStep(step) {
  return typeof step === "string" ? {
    label: step
  } : step;
}
export function buildPreAutofillStepProgress({
  steps,
  completedSteps = [],
  missingSteps = [],
  currentStep = null,
  userAutoFillResponse = {},
  type = "PRE_AUTOFILL_FLOW_STEP"
}) {
  const normalizedSteps = steps.map(normalizeProgressStep);
  const stepLabels = normalizedSteps.map(step => step.label);
  const stepLabelSet = new Set(stepLabels);
  const filledFields = completedSteps.filter(completedStep => stepLabelSet.has(completedStep));
  const missingFields = missingSteps.filter(missingStep => stepLabelSet.has(missingStep));
  return {
    filledFields,
    missingFields,
    fieldRequiredStatus: normalizedSteps.map(step => ({
      label: step.label,
      required: true,
      options: [],
      type,
      metadata: step.metadata
    })),
    userAutoFillResponse,
    currentField: currentStep && stepLabelSet.has(currentStep) ? currentStep : null
  };
}
export function createPreAutofillStepProgressController({
  fillingMode,
  getSteps,
  progressType,
  getTitle,
  sessionStore
}) {
  function buildProgress({
    pageKind,
    steps,
    completedSteps = [],
    missingSteps = [],
    currentStep = null,
    userAutoFillResponse = {}
  }) {
    return buildPreAutofillStepProgress({
      steps: steps ?? getSteps(pageKind),
      completedSteps,
      missingSteps,
      currentStep,
      userAutoFillResponse,
      type: progressType
    });
  }
  function setProgress({
    pageKind,
    steps,
    completedSteps,
    missingSteps = [],
    currentStep,
    userAutoFillResponse = {},
    status = "running",
    persistSession = true
  }) {
    const autofillResultStore = useAutofillResultStore.getState();
    autofillResultStore.setFillingMode(fillingMode);
    autofillResultStore.setProgressTitle(getTitle(pageKind, status));
    autofillResultStore.setAutoFillResult(buildProgress({
      pageKind,
      steps,
      completedSteps,
      missingSteps,
      currentStep,
      userAutoFillResponse
    }));
    if (persistSession) sessionStore.save({
      pageKind,
      completedSteps,
      currentStep,
      status
    });
  }
  return {
    getSteps,
    getTitle,
    build: buildProgress,
    set: setProgress
  };
}
function getOneShotSessionStorage() {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}
function isOneShotSessionRecord({
  value,
  validatePayload
}) {
  if (!value || typeof value !== "object") return false;
  const record = value;
  return typeof record.createdAt === "number" && validatePayload(record.payload);
}
export function createOneShotSessionStore({
  storageKey,
  ttlMs,
  validatePayload
}) {
  function clearSession() {
    const storage = getOneShotSessionStorage();
    if (storage) storage.removeItem(storageKey);
  }
  function peekSession() {
    const storage = getOneShotSessionStorage();
    if (!storage) return null;
    try {
      const rawRecord = storage.getItem(storageKey);
      if (!rawRecord) return null;
      const record = JSON.parse(rawRecord);
      if (!isOneShotSessionRecord({
        value: record,
        validatePayload
      })) {
        clearSession();
        return null;
      }
      const ageMs = Date.now() - record.createdAt;
      const resolvedTtlMs = typeof ttlMs === "function" ? ttlMs(record.payload) : ttlMs;
      if (ageMs > resolvedTtlMs) {
        console.debug("[pre-autofill-session]", "expired", {
          storageKey,
          ageMs,
          ttlMs: resolvedTtlMs,
          createdAt: record.createdAt
        });
        clearSession();
        return null;
      }
      return record;
    } catch {
      clearSession();
      return null;
    }
  }
  function consumeSession() {
    const record = peekSession();
    if (record) clearSession();
    return record;
  }
  return {
    save: function (payload) {
      const storage = getOneShotSessionStorage();
      if (storage) storage.setItem(storageKey, JSON.stringify({
        payload,
        createdAt: Date.now()
      }));
    },
    peek: peekSession,
    consume: consumeSession,
    clear: clearSession
  };
}
export { PRE_AUTOFILL_ACCOUNT_STANDARD_READY_CHECK_INTERVAL_MS };
export { PRE_AUTOFILL_ACCOUNT_FLOW_FILLING_MODE };
export { PRE_AUTOFILL_ACCOUNT_FLOW_SESSION_KEY };
export { PRE_AUTOFILL_ACCOUNT_TRANSITION_SESSION_KEY };
export const PRE_AUTOFILL_ACCOUNT_PENDING_SUBMIT_SESSION_KEY = PRE_AUTOFILL_ACCOUNT_TRANSITION_SESSION_KEY;
export { PRE_AUTOFILL_ACCOUNT_FLOW_PROGRESS_TYPE };
export { PRE_AUTOFILL_ACCOUNT_CREDENTIALS_CHANGED_EVENT };
export { PRE_AUTOFILL_ACCOUNT_TRANSITION_CHANGED_EVENT };
export { PRE_AUTOFILL_ACCOUNT_PASSWORD_WAIT_TIMEOUT_MS };
export { PRE_AUTOFILL_ACCOUNT_TRANSITION_TTL_MS };
export function getPreAutofillAccountTransitionTtlMs(payload) {
  return payload.flowId === "workday_account_flow" ? accountFlowTiming.accountTransitionTtlMs() : PRE_AUTOFILL_ACCOUNT_TRANSITION_TTL_MS;
}
export function getPreAutofillAccountTransitionRemainingMs(transitionRecord) {
  return Math.max(0, getPreAutofillAccountTransitionTtlMs(transitionRecord.payload) - (Date.now() - transitionRecord.createdAt));
}
export const PRE_AUTOFILL_ACCOUNT_PENDING_SUBMIT_TTL_MS = PRE_AUTOFILL_ACCOUNT_TRANSITION_TTL_MS;
export { PRE_AUTOFILL_ACCOUNT_SUBMIT_REFRESH_DEBOUNCE_MS };
export { PRE_AUTOFILL_ACCOUNT_STEP_LABELS };
export { PRE_AUTOFILL_ACCOUNT_REGISTRATION_ENTRY_STEPS };
export { PRE_AUTOFILL_ACCOUNT_REGISTRATION_FORM_STEPS };
export { PRE_AUTOFILL_ACCOUNT_REGISTRATION_STEPS };
export { PRE_AUTOFILL_ACCOUNT_SIGN_IN_FORM_STEPS };
export { PRE_AUTOFILL_ACCOUNT_SIGN_IN_STEPS };
export { PRE_AUTOFILL_ACCOUNT_RESET_PASSWORD_STEPS };
export { PRE_AUTOFILL_ACCOUNT_FLOW_STATES };
export const preAutofillAccountFlowSession = createPreAutofillFlowSessionStore({
  storageKey: PRE_AUTOFILL_ACCOUNT_FLOW_SESSION_KEY,
  pageKinds: PRE_AUTOFILL_ACCOUNT_FLOW_STATES
});
function isPreAutofillAccountTransitionPayload(value) {
  if (!value || typeof value !== "object") return false;
  const payload = value;
  return typeof payload.flowId === "string" && PRE_AUTOFILL_ACCOUNT_FLOW_STATES.includes(payload.intent) && typeof payload.sourceUrl === "string" && (payload.targetUrl === undefined || typeof payload.targetUrl === "string") && typeof payload.sourcePageKind === "string" && (typeof payload.transitionStep === "string" || typeof payload.submitStep === "string") && (payload.transitionStep === undefined || typeof payload.transitionStep === "string") && (payload.submitStep === undefined || typeof payload.submitStep === "string") && (payload.completedSteps === undefined || Array.isArray(payload.completedSteps) && payload.completedSteps.every(step => typeof step === "string")) && (payload.currentStep === undefined || typeof payload.currentStep === "string" || payload.currentStep === null);
}
export const preAutofillAccountTransitionSession = createOneShotSessionStore({
  storageKey: PRE_AUTOFILL_ACCOUNT_TRANSITION_SESSION_KEY,
  ttlMs: getPreAutofillAccountTransitionTtlMs,
  validatePayload: isPreAutofillAccountTransitionPayload
});
export const preAutofillAccountPendingSubmitSession = preAutofillAccountTransitionSession;
export const preAutofillAccountProgress = createPreAutofillStepProgressController({
  fillingMode: PRE_AUTOFILL_ACCOUNT_FLOW_FILLING_MODE,
  progressType: PRE_AUTOFILL_ACCOUNT_FLOW_PROGRESS_TYPE,
  getSteps: getPreAutofillAccountSteps,
  getTitle: getPreAutofillAccountProgressTitle,
  sessionStore: preAutofillAccountFlowSession
});
export function buildPreAutofillAccountProgress(progressOptions) {
  return preAutofillAccountProgress.build(progressOptions);
}
export function getPreAutofillAccountFlowCtaText(state) {
  return PRE_AUTOFILL_ACCOUNT_FLOW_CONFIG[state].ctaText;
}
function getPreAutofillAccountSteps(state) {
  return PRE_AUTOFILL_ACCOUNT_FLOW_CONFIG[state].steps;
}
export function getPreAutofillAccountProgressTitle(state, status = "running") {
  switch (status) {
    case "running":
      return PRE_AUTOFILL_ACCOUNT_FLOW_CONFIG[state].progressTitle;
    case "completed":
      return "Completed";
  }
}
