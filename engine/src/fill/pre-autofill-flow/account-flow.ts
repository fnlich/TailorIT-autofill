import { useAutofillResultStore } from "../../store/autofill-result";
import { waitForPreAutofillFlowDebugStep, definePreAutofillPageRules, resolvePreAutofillPageRule } from "./core";
import { preAutofillAccountFlowSession, preAutofillAccountTransitionSession, PRE_AUTOFILL_ACCOUNT_REGISTRATION_ENTRY_STEPS, debugPreAutofillAccountSetup, PRE_AUTOFILL_ACCOUNT_CREDENTIALS_CHANGED_EVENT, PRE_AUTOFILL_ACCOUNT_PASSWORD_WAIT_TIMEOUT_MS, PRE_AUTOFILL_ACCOUNT_SETUP_PROMPT_DELAY_MS, PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_KEY, PRE_AUTOFILL_ACCOUNT_SUBMIT_REFRESH_DEBOUNCE_MS, PRE_AUTOFILL_ACCOUNT_TRANSITION_CHANGED_EVENT, appendCompletedPreAutofillStep, PRE_AUTOFILL_ACCOUNT_SETUP_MISSING_STEPS_KEY, preAutofillAccountProgress, PRE_AUTOFILL_ACCOUNT_SETUP_PROGRESS_TITLE, getPreAutofillAccountFlowCtaText, PRE_AUTOFILL_ACCOUNT_STANDARD_READY_CHECK_INTERVAL_MS } from "./account-flow-state";
import { PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_REFRESH_DELAY_MS } from "../../constants/fill/pre-autofill-flow";
export * from "./account-flow-state";
export { PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_REFRESH_DELAY_MS };
let activeAbortController = null;
let submitErrorRefreshPromise = null;
const lastLoggedTransitionDetails = new Map();
export function logPreAutofillAccountTransition(eventName, details, shouldDedupe = false) {
  if (shouldDedupe) {
    const serializedDetails = JSON.stringify(details);
    if (lastLoggedTransitionDetails.get(eventName) === serializedDetails) return;
    lastLoggedTransitionDetails.set(eventName, serializedDetails);
  }
  console.info("[pre-autofill-account-transition]", eventName, details);
}
export function cancelPreAutofillAccountFlow() {
  logPreAutofillAccountTransition("cancel", {});
  activeAbortController?.abort();
  activeAbortController = null;
  preAutofillAccountFlowSession.clear();
  preAutofillAccountTransitionSession.clear();
  useAutofillResultStore.getState().stopCurrentFilling();
}
function isAborted(signal) {
  return signal.aborted;
}
function buildProgressSteps(steps) {
  return steps.filter(step => step.progress !== false).map(step => ({
    label: step.label,
    metadata: buildStepMetadata(step)
  }));
}
function buildStepMetadata(step) {
  const signupMetadata: Record<string, any> = {};
  if (step.progressGroup) signupMetadata.progressGroup = step.progressGroup;
  if (step.waitForCredential) signupMetadata.setupCredential = step.waitForCredential;
  return Object.keys(signupMetadata).length > 0 ? {
    signup: signupMetadata
  } : undefined;
}
function getStepLabels(steps) {
  return steps.map(step => step.label);
}
function getNextProgressStepLabel({
  steps,
  currentIndex
}) {
  return steps.slice(currentIndex + 1).find(step => step.progress !== false)?.label ?? null;
}
function canResumeAccountFlowSession(session, state) {
  return !!session && session.status === "running" && !!session.completedSteps.length && (session.pageKind === state || state === "sign_in" && session.pageKind === "registration" && session.completedSteps.some(completedStep => PRE_AUTOFILL_ACCOUNT_REGISTRATION_ENTRY_STEPS.includes(completedStep)));
}
function shouldResumeAccountFlowSession(session, state) {
  return canResumeAccountFlowSession(session, state);
}
function getCarriedOverCompletedSteps({
  session,
  state,
  ruleProgressSteps
}) {
  return canResumeAccountFlowSession(session, state) && session ? session.pageKind === state ? session.completedSteps.filter(completedStep => !ruleProgressSteps.includes(completedStep)) : PRE_AUTOFILL_ACCOUNT_REGISTRATION_ENTRY_STEPS.filter(entryStep => session.completedSteps.includes(entryStep)) : [];
}
function stopPreAutofillAccountFlow() {
  activeAbortController?.abort();
  activeAbortController = null;
  preAutofillAccountFlowSession.clear();
  preAutofillAccountTransitionSession.clear();
  useAutofillResultStore.getState().stopCurrentFilling();
}
function stopAccountFlowUnlessAborted(signal) {
  if (!isAborted(signal)) stopPreAutofillAccountFlow();
}
function getCredentialEventTarget(targetDocument) {
  return typeof targetDocument.addEventListener !== "function" || typeof targetDocument.removeEventListener !== "function" ? null : targetDocument;
}
async function waitForCredential({
  credential,
  document: targetDocument,
  credentials,
  rereadCredential,
  progress,
  stepLabel,
  signal
}) {
  if (credentials[credential]) return credentials;
  const eventTarget = getCredentialEventTarget(targetDocument);
  debugPreAutofillAccountSetup("runner", "wait-start", {
    credential,
    stepLabel,
    hasEmail: !!credentials.email,
    hasPassword: !!credentials.password
  });
  return new Promise(resolve => {
    let isSettled = false;
    let isReading = false;
    let hasShownPrompt = false;
    let waitTimeoutId = null;
    let promptTimeoutId = null;
    const cleanup = () => {
      if (waitTimeoutId) clearTimeout(waitTimeoutId);
      if (promptTimeoutId) clearTimeout(promptTimeoutId);
      eventTarget?.removeEventListener(PRE_AUTOFILL_ACCOUNT_CREDENTIALS_CHANGED_EVENT, handleCredentialsChanged);
      signal.removeEventListener("abort", handleAbort);
    };
    const settle = resolvedCredentials => {
      if (!isSettled) {
        isSettled = true;
        cleanup();
        resolve(resolvedCredentials);
      }
    };
    const handleAbort = () => settle(null);
    const showPrompt = () => {
      if (!(isSettled || hasShownPrompt)) {
        hasShownPrompt = true;
        debugPreAutofillAccountSetup("runner", "prompt-show", {
          credential,
          stepLabel
        });
        progress.markCredentialMissing(stepLabel);
        waitForPreAutofillFlowDebugStep(`Missing value for ${stepLabel}`, signal);
      }
    };
    async function handleCredentialsChanged() {
      if (!isReading && !isSettled) {
        isReading = true;
        try {
          const nextCredentials = await rereadCredential(credentials, credential);
          debugPreAutofillAccountSetup("runner", "credential-read", {
            credential,
            stepLabel,
            hasEmail: !!nextCredentials.email,
            hasPassword: !!nextCredentials.password,
            found: !!nextCredentials[credential]
          });
          if (nextCredentials[credential]) settle(nextCredentials);
        } catch {} finally {
          isReading = false;
        }
      }
    }
    eventTarget?.addEventListener(PRE_AUTOFILL_ACCOUNT_CREDENTIALS_CHANGED_EVENT, handleCredentialsChanged);
    signal.addEventListener("abort", handleAbort, {
      once: true
    });
    waitTimeoutId = setTimeout(() => {
      settle(null);
    }, PRE_AUTOFILL_ACCOUNT_PASSWORD_WAIT_TIMEOUT_MS);
    promptTimeoutId = setTimeout(showPrompt, PRE_AUTOFILL_ACCOUNT_SETUP_PROMPT_DELAY_MS);
    handleCredentialsChanged();
  });
}
async function runProgressStep({
  context,
  progress,
  step,
  nextStep,
  action
}) {
  if (isAborted(context.signal)) return false;
  const actionResult = await action(context);
  return !isAborted(context.signal) && (actionResult === false ? (progress.markMissing(step), await waitForPreAutofillFlowDebugStep(`Missing ${step}`, context.signal), false) : (progress.complete(step, nextStep), await waitForPreAutofillFlowDebugStep(nextStep ?? `${step} completed`, context.signal), !isAborted(context.signal)));
}
function savePreAutofillAccountTransition({
  context,
  intent,
  transitionStep,
  completedSteps,
  currentStep,
  targetUrl
}: Record<string, any>) {
  const pending = {
    flowId: context.match.flowId,
    intent: intent ?? context.state,
    sourceUrl: context.url,
    ...(targetUrl ? {
      targetUrl
    } : {}),
    sourcePageKind: context.match.pageKind,
    transitionStep,
    completedSteps,
    currentStep
  };
  const existingRecord = preAutofillAccountTransitionSession.peek();
  const existingPending = existingRecord?.payload;
  const submitError = useAutofillResultStore.getState().autoFillResult?.userAutoFillResponse?.[PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_KEY];
  if (existingPending && isSameTransitionPayload(existingPending, pending) && !submitError) {
    const ageMs = Date.now() - (existingRecord?.createdAt ?? 0);
    if (ageMs > PRE_AUTOFILL_ACCOUNT_SUBMIT_REFRESH_DEBOUNCE_MS) {
      preAutofillAccountTransitionSession.save(pending);
      logPreAutofillAccountTransition("refresh", {
        sourcePageKind: pending.sourcePageKind,
        ageMs
      });
      dispatchTransitionChangedEvent();
    } else logPreAutofillAccountTransition("debounced", {
      ageMs
    });
    return {
      pending: existingPending,
      didSubmit: false
    };
  }
  preAutofillAccountTransitionSession.save(pending);
  logPreAutofillAccountTransition("save", {
    flowId: pending.flowId,
    sourcePageKind: pending.sourcePageKind,
    intent: pending.intent,
    persisted: !!preAutofillAccountTransitionSession.peek()
  });
  if (clearSubmitError()) scheduleSubmitErrorRefreshDelay();
  dispatchTransitionChangedEvent();
  return {
    pending,
    didSubmit: true
  };
}
function isSameTransitionPayload(existingPending, nextPending) {
  return existingPending.flowId === nextPending.flowId && existingPending.intent === nextPending.intent && existingPending.sourceUrl === nextPending.sourceUrl && existingPending.targetUrl === nextPending.targetUrl && existingPending.sourcePageKind === nextPending.sourcePageKind && existingPending.transitionStep === nextPending.transitionStep && existingPending.currentStep === nextPending.currentStep && areStepListsEqual(existingPending.completedSteps, nextPending.completedSteps);
}
function areStepListsEqual(leftSteps, rightSteps) {
  const normalizedLeftSteps = leftSteps ?? [];
  const normalizedRightSteps = rightSteps ?? [];
  return normalizedLeftSteps.length === normalizedRightSteps.length && normalizedLeftSteps.every((step, index) => step === normalizedRightSteps[index]);
}
function dispatchTransitionChangedEvent() {
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") window.dispatchEvent(new Event(PRE_AUTOFILL_ACCOUNT_TRANSITION_CHANGED_EVENT));
}
function buildEmptyTransitionPayload({
  context,
  state
}) {
  return {
    flowId: context.match.flowId,
    intent: state,
    sourceUrl: context.url,
    sourcePageKind: context.match.pageKind,
    transitionStep: "",
    completedSteps: []
  };
}
function saveStepTransition({
  context,
  progress,
  step,
  transition
}) {
  const completedSteps = transition.includeStep ? appendCompletedPreAutofillStep(progress.getCompletedSteps(), step.label) : progress.getCompletedSteps();
  const targetUrl = transition.getTargetUrl?.(context) ?? undefined;
  savePreAutofillAccountTransition({
    context,
    intent: transition.intent,
    transitionStep: step.label,
    completedSteps,
    currentStep: transition.currentStep ?? null,
    targetUrl
  });
}
function clearSubmitError() {
  const autofillResultStore = useAutofillResultStore.getState();
  const autoFillResult = autofillResultStore.autoFillResult;
  if (!autoFillResult?.userAutoFillResponse?.[PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_KEY]) return false;
  const {
    [PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_KEY]: _submitError,
    ...restUserAutoFillResponse
  } = autoFillResult.userAutoFillResponse;
  autofillResultStore.setAutoFillResult({
    ...autoFillResult,
    userAutoFillResponse: restUserAutoFillResponse
  });
  return true;
}
function scheduleSubmitErrorRefreshDelay() {
  submitErrorRefreshPromise = new Promise(resolve => {
    setTimeout(resolve, PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_REFRESH_DELAY_MS);
  });
}
async function waitForSubmitErrorRefreshDelay() {
  const pendingRefreshPromise = submitErrorRefreshPromise;
  if (pendingRefreshPromise) {
    await pendingRefreshPromise;
    if (submitErrorRefreshPromise === pendingRefreshPromise) submitErrorRefreshPromise = null;
  }
}
function createAccountProgressTracker({
  state,
  steps,
  completedSteps: initialCompletedSteps,
  missingSteps: initialMissingSteps = [],
  progressTitle
}: Record<string, any>) {
  let completedSteps = initialCompletedSteps;
  let missingSteps = initialMissingSteps;
  let setupMissingSteps = [];
  function buildUserAutoFillResponse() {
    return {
      [PRE_AUTOFILL_ACCOUNT_SETUP_MISSING_STEPS_KEY]: setupMissingSteps
    };
  }
  function updateProgress(currentStep, titleOverride?) {
    preAutofillAccountProgress.set({
      pageKind: state,
      steps,
      completedSteps,
      missingSteps,
      currentStep,
      userAutoFillResponse: buildUserAutoFillResponse(),
      persistSession: false
    });
    if (titleOverride !== undefined) useAutofillResultStore.getState().setProgressTitle(titleOverride);else if (progressTitle !== undefined) useAutofillResultStore.getState().setProgressTitle(progressTitle);
  }
  return {
    complete: function (step, nextStep) {
      completedSteps = appendCompletedPreAutofillStep(completedSteps, step);
      missingSteps = missingSteps.filter(missingStep => missingStep !== step);
      setupMissingSteps = setupMissingSteps.filter(setupMissingStep => setupMissingStep !== step);
      updateProgress(nextStep);
    },
    markCredentialMissing: function (step) {
      missingSteps = [step];
      setupMissingSteps = [step];
      updateProgress(step, PRE_AUTOFILL_ACCOUNT_SETUP_PROGRESS_TITLE);
    },
    markMissing: function (step) {
      missingSteps = [step];
      setupMissingSteps = [];
      updateProgress(step);
    },
    setCurrent: function (step) {
      updateProgress(step);
    },
    getCompletedSteps: () => completedSteps
  };
}
function getAccountFlowRule({
  rules,
  match
}) {
  return rules[match.pageKind] ?? null;
}
function buildPreAutofillPageRules(rules) {
  const pageRules = Object.fromEntries(Object.entries(rules).map(([pageKind, {
    state,
    entry: _entry,
    ctaText,
    progressTitle: _progressTitle,
    completeEntryProgress: _completeEntryProgress,
    ...pageRule
  }]) => [pageKind, {
    ...pageRule,
    ctaText: ctaText ?? getPreAutofillAccountFlowCtaText(state)
  }]));
  return definePreAutofillPageRules(pageRules);
}
async function filterRunnableSteps({
  context,
  steps
}) {
  const runnableSteps = [];
  for (const step of steps) if (!step.shouldRun || (await step.shouldRun(context))) runnableSteps.push(step);
  return runnableSteps;
}
async function ensureStepCredential({
  context,
  credentialReaders,
  progress,
  step
}) {
  const credential = step.waitForCredential;
  if (!credential || context.credentials[credential]) return true;
  try {
    const rereadCredentials = await credentialReaders.rereadCredential(context.credentials, credential);
    context.credentials = rereadCredentials;
    if (rereadCredentials[credential]) return true;
  } catch {}
  const waitedCredentials = await waitForCredential({
    credential,
    document: context.document,
    credentials: context.credentials,
    rereadCredential: credentialReaders.rereadCredential,
    progress,
    stepLabel: step.label,
    signal: context.signal
  });
  return !!waitedCredentials && (context.credentials = waitedCredentials, true);
}
async function runAccountFlowSteps({
  context,
  credentialReaders,
  progress,
  steps
}) {
  for (const [stepIndex, step] of steps.entries()) {
    if (isAborted(context.signal)) return false;
    const nextStepLabel = getNextProgressStepLabel({
      steps,
      currentIndex: stepIndex
    });
    if (step.transition?.timing === "before") saveStepTransition({
      context,
      progress,
      step,
      transition: step.transition
    });
    const hasCredential = await ensureStepCredential({
      context,
      credentialReaders,
      progress,
      step
    });
    if (!hasCredential || isAborted(context.signal)) return false;
    const runStep = async () => {
      const completedSteps = context.match.pageKind === "jd" ? progress.getCompletedSteps() : [];
      return step.run({
        ...context,
        onSubmit: () => step.submitSession === false ? {
          pending: {
            ...buildEmptyTransitionPayload({
              context,
              state: context.state
            }),
            transitionStep: step.label,
            completedSteps,
            currentStep: null
          },
          didSubmit: true
        } : savePreAutofillAccountTransition({
          context,
          transitionStep: step.label,
          completedSteps,
          currentStep: null
        })
      });
    };
    if (step.progress === false) {
      const stepResult = await runStep();
      if (stepResult === false) return false;
    } else {
      const didComplete = await runProgressStep({
        context,
        progress,
        step: step.label,
        nextStep: nextStepLabel,
        action: runStep
      });
      if (!didComplete) return false;
    }
    if (step.transition?.timing === "after") saveStepTransition({
      context,
      progress,
      step,
      transition: step.transition
    });
  }
  return true;
}
async function runAccountEntryFlow({
  context,
  rule,
  credentialReaders
}) {
  const signal = context.signal ?? new AbortController().signal;
  const state = rule.state;
  const credentials = {
    email: "",
    password: ""
  };
  const stepContext = {
    ...context,
    document: context.document,
    state,
    signal,
    credentials,
    onSubmit: () => ({
      pending: buildEmptyTransitionPayload({
        context,
        state
      }),
      didSubmit: false
    })
  };
  const runnableSteps = await filterRunnableSteps({
    context: stepContext,
    steps: rule.steps
  });
  const progressSteps = buildProgressSteps(runnableSteps);
  const progress = createAccountProgressTracker({
    state,
    steps: progressSteps,
    completedSteps: [],
    progressTitle: rule.progressTitle
  });
  const firstStepLabel = progressSteps[0]?.label ?? null;
  progress.setCurrent(firstStepLabel);
  await waitForPreAutofillFlowDebugStep(firstStepLabel ?? "Start account entry", signal);
  if (isAborted(signal)) return;
  const didComplete = await runAccountFlowSteps({
    context: stepContext,
    credentialReaders,
    progress,
    steps: runnableSteps
  });
  if (!didComplete) {
    stopAccountFlowUnlessAborted(signal);
    preAutofillAccountTransitionSession.clear();
    return;
  }
  if (rule.completeEntryProgress && !isAborted(signal)) {
    const userAutoFillResponse = useAutofillResultStore.getState().autoFillResult?.userAutoFillResponse;
    preAutofillAccountProgress.set({
      pageKind: state,
      steps: progressSteps,
      completedSteps: progress.getCompletedSteps(),
      currentStep: null,
      status: "completed",
      userAutoFillResponse,
      persistSession: false
    });
    useAutofillResultStore.getState().stopCurrentFilling();
    activeAbortController = null;
  }
}
async function runAccountFormFlow({
  context,
  rule,
  credentialReaders
}) {
  const signal = context.signal ?? new AbortController().signal;
  const state = rule.state;
  const credentials = await credentialReaders.getInitialCredentials();
  if (isAborted(signal)) return;
  const session = preAutofillAccountFlowSession.get();
  const shouldResume = shouldResumeAccountFlowSession(session, state);
  if (shouldResume) preAutofillAccountFlowSession.clear();
  const baseContext = {
    document: context.document,
    state,
    signal
  };
  const stepContext = {
    ...context,
    ...baseContext,
    entrySession: shouldResume ? session : null,
    credentials,
    onSubmit: () => ({
      pending: buildEmptyTransitionPayload({
        context,
        state
      }),
      didSubmit: false
    })
  };
  const runnableSteps = await filterRunnableSteps({
    context: stepContext,
    steps: rule.steps
  });
  if (isAborted(signal)) return;
  const progressSteps = buildProgressSteps(runnableSteps);
  const carriedOverSteps = getCarriedOverCompletedSteps({
    session,
    state,
    ruleProgressSteps: getStepLabels(progressSteps)
  });
  const allProgressSteps = [...carriedOverSteps, ...progressSteps];
  const progress = createAccountProgressTracker({
    state,
    steps: allProgressSteps,
    completedSteps: carriedOverSteps
  });
  const firstStepLabel = progressSteps[0]?.label ?? null;
  progress.setCurrent(firstStepLabel);
  await waitForPreAutofillFlowDebugStep(firstStepLabel ?? "Start account form", signal);
  if (isAborted(signal)) return;
  const didComplete = await runAccountFlowSteps({
    context: stepContext,
    credentialReaders,
    progress,
    steps: runnableSteps
  });
  if (!didComplete) {
    stopAccountFlowUnlessAborted(signal);
    return;
  }
  if (isAborted(signal)) return;
  const userAutoFillResponse = useAutofillResultStore.getState().autoFillResult?.userAutoFillResponse;
  preAutofillAccountProgress.set({
    pageKind: state,
    steps: allProgressSteps,
    completedSteps: progress.getCompletedSteps(),
    currentStep: null,
    status: "completed",
    userAutoFillResponse,
    persistSession: false
  });
  useAutofillResultStore.getState().stopCurrentFilling();
  activeAbortController = null;
}
export function resolvePreAutofillAccountTransition({
  pending,
  currentUrl,
  currentMatch
}) {
  return currentUrl === pending.sourceUrl && currentMatch?.flowId === pending.flowId && currentMatch.pageKind === pending.sourcePageKind ? "still_on_source_page" : currentMatch ? currentMatch.flowId === pending.flowId || pending.intent === "reset_password" && currentMatch.flowId === "workday_account_flow" && currentMatch.pageKind === "sign_in" ? "continue_account_flow" : "ignore" : "start_standard_autofill";
}
export const resolvePreAutofillAccountPendingSubmit = resolvePreAutofillAccountTransition;
function restoreAccountFlowSession(pending) {
  if (pending.completedSteps?.length) preAutofillAccountFlowSession.save({
    pageKind: pending.intent,
    completedSteps: pending.completedSteps,
    currentStep: pending.currentStep ?? null,
    status: "running"
  });
}
function delay(delayMs) {
  return !delayMs || delayMs <= 0 ? Promise.resolve() : new Promise(resolve => {
    setTimeout(resolve, delayMs);
  });
}
function waitForStandardAutofillReady({
  pending,
  canStartStandardAutofill
}) {
  if (!canStartStandardAutofill || canStartStandardAutofill(pending)) {
    logPreAutofillAccountTransition("standard-ready", {
      waitedMs: 0
    });
    return Promise.resolve();
  }
  const startTime = Date.now();
  logPreAutofillAccountTransition("waiting-standard-ready", {});
  return new Promise(resolve => {
    let intervalId = null;
    let shouldClearInterval = false;
    const checkReady = () => {
      if (canStartStandardAutofill(pending)) {
        logPreAutofillAccountTransition("standard-ready", {
          waitedMs: Date.now() - startTime
        });
        if (intervalId !== null) clearInterval(intervalId);else shouldClearInterval = true;
        resolve();
      }
    };
    intervalId = setInterval(checkReady, PRE_AUTOFILL_ACCOUNT_STANDARD_READY_CHECK_INTERVAL_MS);
    if (shouldClearInterval) clearInterval(intervalId);
  });
}
function showAccountSubmitError({
  pending,
  submitError
}) {
  const autofillResultStore = useAutofillResultStore.getState();
  const storedSubmitError = autofillResultStore.autoFillResult?.userAutoFillResponse?.[PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_KEY];
  const existingSubmitError = storedSubmitError && typeof storedSubmitError === "object" ? storedSubmitError : null;
  if (existingSubmitError?.message === submitError.message && existingSubmitError.rawMessage === submitError.rawMessage) return;
  const submitStep = pending.submitStep ?? pending.transitionStep ?? null;
  const currentStepLabels = autofillResultStore.autoFillResult?.fieldRequiredStatus?.map(fieldStatus => fieldStatus.label).filter(label => typeof label === "string" && !!label);
  const baseSteps = currentStepLabels?.length ? currentStepLabels : preAutofillAccountProgress.getSteps(pending.intent);
  const steps = submitStep && !baseSteps.includes(submitStep) ? [...baseSteps, submitStep] : baseSteps;
  const completedSteps = submitStep ? appendCompletedPreAutofillStep(autofillResultStore.autoFillResult?.filledFields ?? pending.completedSteps ?? [], submitStep) : autofillResultStore.autoFillResult?.filledFields ?? pending.completedSteps ?? [];
  preAutofillAccountProgress.set({
    pageKind: pending.intent,
    steps,
    completedSteps,
    currentStep: null,
    status: "completed",
    persistSession: false,
    userAutoFillResponse: {
      [PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_KEY]: submitError
    }
  });
  autofillResultStore.setIsFilling(false);
}
function prepareStandardAutofillState() {
  const autofillResultStore = useAutofillResultStore.getState();
  autofillResultStore.setFillingMode("standard_autofill");
  autofillResultStore.setProgressTitle(null);
  autofillResultStore.setAutoFillResult(null);
  autofillResultStore.setHasClickedAutoFill(true);
  autofillResultStore.setIsFilling(true);
}
export async function consumePreAutofillAccountTransition({
  currentUrl,
  currentMatch,
  startCurrentPreAutofillFlow,
  startStandardAutofill,
  canStartStandardAutofill,
  hasStandardAutofillSignal,
  isTransitionInScope,
  standardAutofillStartDelayMs,
  onTransitionComplete,
  detectSourcePageSubmitError
}) {
  const pendingRecord = preAutofillAccountTransitionSession.peek();
  if (!pendingRecord) return false;
  const resolution = resolvePreAutofillAccountTransition({
    pending: pendingRecord.payload,
    currentUrl,
    currentMatch
  });
  if (resolution === "still_on_source_page") {
    logPreAutofillAccountTransition("waiting-source-page", {
      createdAt: pendingRecord.createdAt,
      pageKind: currentMatch?.pageKind ?? null
    }, true);
    await waitForSubmitErrorRefreshDelay();
    const submitError = await detectSourcePageSubmitError?.(pendingRecord.payload);
    if (submitError) {
      logPreAutofillAccountTransition("source-submit-error", {
        createdAt: pendingRecord.createdAt
      }, true);
      showAccountSubmitError({
        pending: pendingRecord.payload,
        submitError
      });
    }
    return false;
  }
  if (isTransitionInScope?.(pendingRecord.payload) === false) {
    logPreAutofillAccountTransition("out-of-scope", {
      createdAt: pendingRecord.createdAt
    });
    preAutofillAccountTransitionSession.consume();
    preAutofillAccountFlowSession.clear();
    useAutofillResultStore.getState().stopCurrentFilling();
    return true;
  }
  if (resolution === "start_standard_autofill" && (hasStandardAutofillSignal?.(pendingRecord.payload) ?? canStartStandardAutofill?.(pendingRecord.payload)) === false) {
    logPreAutofillAccountTransition("waiting-form-signal", {
      createdAt: pendingRecord.createdAt,
      pageKind: currentMatch?.pageKind ?? null
    }, true);
    return false;
  }
  const consumedRecord = preAutofillAccountTransitionSession.consume();
  if (!consumedRecord) {
    logPreAutofillAccountTransition("consume-missing", {});
    return false;
  }
  logPreAutofillAccountTransition("consume", {
    resolution,
    createdAt: consumedRecord.createdAt,
    ageMs: Date.now() - consumedRecord.createdAt,
    pageKind: currentMatch?.pageKind ?? null
  });
  preAutofillAccountFlowSession.clear();
  const consumedResolution = resolvePreAutofillAccountTransition({
    pending: consumedRecord.payload,
    currentUrl,
    currentMatch
  });
  if (consumedResolution === "continue_account_flow" && currentMatch) {
    restoreAccountFlowSession(consumedRecord.payload);
    await startCurrentPreAutofillFlow(currentMatch);
  } else if (consumedResolution === "start_standard_autofill") {
    prepareStandardAutofillState();
    await waitForStandardAutofillReady({
      pending: consumedRecord.payload,
      canStartStandardAutofill
    });
    await delay(standardAutofillStartDelayMs);
    logPreAutofillAccountTransition("standard-start", {});
    try {
      await startStandardAutofill();
      logPreAutofillAccountTransition("standard-returned", {});
    } catch (error) {
      logPreAutofillAccountTransition("standard-failed", {});
      throw error;
    }
    await onTransitionComplete?.({
      currentUrl,
      pending: consumedRecord.payload
    });
  } else if (consumedResolution === "still_on_source_page") useAutofillResultStore.getState().stopCurrentFilling();
  return true;
}
export const consumePreAutofillAccountPendingSubmit = consumePreAutofillAccountTransition;
export function createPreAutofillAccountFlowAdapter({
  flowId,
  rules,
  ...credentialSource
}) {
  const pageRules = buildPreAutofillPageRules(rules);
  const credentialReaders = createCredentialReaders(credentialSource);
  return {
    flowId,
    detect: context => resolvePreAutofillPageRule({
      flowId,
      pageRules,
      context
    }),
    async start(context) {
      activeAbortController?.abort();
      activeAbortController = new AbortController();
      const rule = getAccountFlowRule({
        rules,
        match: context.match
      });
      if (rule) {
        useAutofillResultStore.getState().setIsFilling(true);
        if (rule.entry) {
          await runAccountEntryFlow({
            context: {
              ...context,
              signal: activeAbortController.signal
            },
            rule,
            credentialReaders
          });
          return;
        }
        await runAccountFormFlow({
          context: {
            ...context,
            signal: activeAbortController.signal
          },
          rule,
          credentialReaders
        });
      }
    },
    shouldResume(context) {
      const rule = getAccountFlowRule({
        rules,
        match: context.match
      });
      return !!(rule && !rule.entry && shouldResumeAccountFlowSession(preAutofillAccountFlowSession.get(), rule.state));
    }
  };
}
function createCredentialReaders(credentialSource) {
  return "getCredentials" in credentialSource ? {
    getInitialCredentials: credentialSource.getCredentials,
    rereadCredential: () => credentialSource.getCredentials()
  } : {
    async getInitialCredentials() {
      const email = await credentialSource.getEmail();
      const password = await credentialSource.getPassword();
      return {
        email,
        password
      };
    },
    async rereadCredential(credentials, credential) {
      if (credential === "email") {
        const email = await credentialSource.getEmail();
        const password = await credentialSource.getPassword().catch(() => credentials.password);
        return {
          ...credentials,
          email,
          password
        };
      }
      const password = await credentialSource.getPassword();
      return {
        ...credentials,
        password
      };
    }
  };
}
