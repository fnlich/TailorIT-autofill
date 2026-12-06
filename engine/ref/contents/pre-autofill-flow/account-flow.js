var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_REFRESH_DELAY_MS",
    () => PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_REFRESH_DELAY_MS
  ),
  parcelHelpers.export(
    exports,
    "logPreAutofillAccountTransition",
    () => logPreAutofillAccountTransition
  ),
  parcelHelpers.export(
    exports,
    "cancelPreAutofillAccountFlow",
    () => cancelPreAutofillAccountFlow
  ),
  parcelHelpers.export(
    exports,
    "resolvePreAutofillAccountTransition",
    () => resolvePreAutofillAccountTransition
  ),
  parcelHelpers.export(
    exports,
    "resolvePreAutofillAccountPendingSubmit",
    () => resolvePreAutofillAccountPendingSubmit
  ),
  parcelHelpers.export(
    exports,
    "consumePreAutofillAccountTransition",
    () => consumePreAutofillAccountTransition
  ),
  parcelHelpers.export(
    exports,
    "consumePreAutofillAccountPendingSubmit",
    () => consumePreAutofillAccountPendingSubmit
  ),
  parcelHelpers.export(
    exports,
    "createPreAutofillAccountFlowAdapter",
    () => createPreAutofillAccountFlowAdapter
  );
var _autofillResult = require("~store/autofillResult"),
  _core = require("./core"),
  _accountFlowState = require("./account-flow-state");
parcelHelpers.exportAll(_accountFlowState, exports);
let PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_REFRESH_DELAY_MS = 500,
  activeAbortController = null,
  submitErrorRefreshPromise = null,
  lastLoggedTransitionDetails = new Map;
function logPreAutofillAccountTransition(eventName, details, shouldDedupe = false) {
  if (shouldDedupe) {
    let serializedDetails = JSON.stringify(details);
    if (lastLoggedTransitionDetails.get(eventName) === serializedDetails) return;
    lastLoggedTransitionDetails.set(eventName, serializedDetails)
  }
  console.info("[pre-autofill-account-transition]", eventName, details)
}
function cancelPreAutofillAccountFlow() {
  logPreAutofillAccountTransition("cancel", {}),
    activeAbortController?.abort(),
    activeAbortController = null,
    (0, _accountFlowState.preAutofillAccountFlowSession).clear(),
    (0, _accountFlowState.preAutofillAccountTransitionSession).clear(),
    (0, _autofillResult.useAutofillResultStore).getState().stopCurrentFilling()
}
function isAborted(signal) {
  return signal.aborted
}
function buildProgressSteps(steps) {
  return steps.filter(step => false !== step.progress)
    .map(step => ({ label: step.label, metadata: buildStepMetadata(step) }))
}
function buildStepMetadata(step) {
  let signupMetadata = {};
  return step.progressGroup && (signupMetadata.progressGroup = step.progressGroup),
    step.waitForCredential && (signupMetadata.setupCredential = step.waitForCredential),
    Object.keys(signupMetadata).length > 0 ? { signup: signupMetadata } : undefined
}
function getStepLabels(steps) {
  return steps.map(step => step.label)
}
function getNextProgressStepLabel({ steps: steps, currentIndex: currentIndex }) {
  return steps.slice(currentIndex + 1).find(step => false !== step.progress)?.label ?? null
}
function canResumeAccountFlowSession(session, state) {
  return !!session
    && "running" === session.status
    && !!session.completedSteps.length
    && (session.pageKind === state
      || "sign_in" === state
        && "registration" === session.pageKind
        && session.completedSteps.some(completedStep => (0,
          _accountFlowState.PRE_AUTOFILL_ACCOUNT_REGISTRATION_ENTRY_STEPS).includes(completedStep)))
}
function shouldResumeAccountFlowSession(session, state) {
  return canResumeAccountFlowSession(session, state)
}
function getCarriedOverCompletedSteps({ session: session, state: state, ruleProgressSteps: ruleProgressSteps }) {
  return canResumeAccountFlowSession(session, state) && session
    ? session.pageKind === state
      ? session.completedSteps.filter(completedStep => !ruleProgressSteps.includes(completedStep))
      : (0,
        _accountFlowState.PRE_AUTOFILL_ACCOUNT_REGISTRATION_ENTRY_STEPS).filter(entryStep => session.completedSteps.includes(entryStep))
    : []
}
function stopPreAutofillAccountFlow() {
  activeAbortController?.abort(),
    activeAbortController = null,
    (0, _accountFlowState.preAutofillAccountFlowSession).clear(),
    (0, _accountFlowState.preAutofillAccountTransitionSession).clear(),
    (0, _autofillResult.useAutofillResultStore).getState().stopCurrentFilling()
}
function stopAccountFlowUnlessAborted(signal) {
  isAborted(signal) || stopPreAutofillAccountFlow()
}
function getCredentialEventTarget(targetDocument) {
  return "function" != typeof targetDocument.addEventListener || "function" != typeof targetDocument.removeEventListener
    ? null
    : targetDocument
}
async function waitForCredential({
  credential: credential,
  document: targetDocument,
  credentials: credentials,
  rereadCredential: rereadCredential,
  progress: progress,
  stepLabel: stepLabel,
  signal: signal
}) {
  if (credentials[credential]) return credentials;
  let eventTarget = getCredentialEventTarget(targetDocument);
  return (0, _accountFlowState.debugPreAutofillAccountSetup)("runner", "wait-start", {
    credential: credential,
    stepLabel: stepLabel,
    hasEmail: !!credentials.email,
    hasPassword: !!credentials.password
  }),
    new Promise(resolve => {
      let isSettled = false,
        isReading = false,
        hasShownPrompt = false,
        waitTimeoutId = null,
        promptTimeoutId = null,
        cleanup = () => {
          waitTimeoutId && clearTimeout(waitTimeoutId),
            promptTimeoutId && clearTimeout(promptTimeoutId),
            eventTarget?.removeEventListener(
              _accountFlowState.PRE_AUTOFILL_ACCOUNT_CREDENTIALS_CHANGED_EVENT,
              handleCredentialsChanged
            ),
            signal.removeEventListener("abort", handleAbort)
        },
        settle = resolvedCredentials => {
          isSettled || (isSettled = true, cleanup(), resolve(resolvedCredentials))
        },
        handleAbort = () => settle(null),
        showPrompt = () => {
          isSettled
            || hasShownPrompt
            || (hasShownPrompt = true,
              (0, _accountFlowState.debugPreAutofillAccountSetup)(
                "runner",
                "prompt-show",
                { credential: credential, stepLabel: stepLabel }
              ),
              progress.markCredentialMissing(stepLabel),
              (0, _core.waitForPreAutofillFlowDebugStep)(`Missing value for ${stepLabel}`, signal))
        };
      async function handleCredentialsChanged() {
        if (!isReading && !isSettled) {
          isReading = true;
          try {
            let nextCredentials = await rereadCredential(credentials, credential);
            (0, _accountFlowState.debugPreAutofillAccountSetup)("runner", "credential-read", {
              credential: credential,
              stepLabel: stepLabel,
              hasEmail: !!nextCredentials.email,
              hasPassword: !!nextCredentials.password,
              found: !!nextCredentials[credential]
            }),
              nextCredentials[credential] && settle(nextCredentials)
          } catch {} finally {
            isReading = false
          }
        }
      }
      eventTarget?.addEventListener(
        _accountFlowState.PRE_AUTOFILL_ACCOUNT_CREDENTIALS_CHANGED_EVENT,
        handleCredentialsChanged
      ),
        signal.addEventListener("abort", handleAbort, { once: true }),
        waitTimeoutId = setTimeout(
          () => {
            settle(null)
          },
          _accountFlowState.PRE_AUTOFILL_ACCOUNT_PASSWORD_WAIT_TIMEOUT_MS
        ),
        promptTimeoutId = setTimeout(showPrompt, _accountFlowState.PRE_AUTOFILL_ACCOUNT_SETUP_PROMPT_DELAY_MS),
        handleCredentialsChanged()
    })
}
async function runProgressStep({ context: context, progress: progress, step: step, nextStep: nextStep, action: action }) {
  if (isAborted(context.signal)) return false;
  let actionResult = await action(context);
  return !isAborted(context.signal)
    && (false === actionResult
      ? (progress.markMissing(step),
        await (0, _core.waitForPreAutofillFlowDebugStep)(`Missing ${step}`, context.signal),
        false)
      : (progress.complete(step, nextStep),
        await (0, _core.waitForPreAutofillFlowDebugStep)(nextStep ?? `${step} completed`, context.signal),
        !isAborted(context.signal)))
}
function savePreAutofillAccountTransition({
  context: context,
  intent: intent,
  transitionStep: transitionStep,
  completedSteps: completedSteps,
  currentStep: currentStep,
  targetUrl: targetUrl
}) {
  let pending = {
      flowId: context.match.flowId,
      intent: intent ?? context.state,
      sourceUrl: context.url,
      ...targetUrl ? { targetUrl: targetUrl } : {},
      sourcePageKind: context.match.pageKind,
      transitionStep: transitionStep,
      completedSteps: completedSteps,
      currentStep: currentStep
    },
    existingRecord = (0, _accountFlowState.preAutofillAccountTransitionSession).peek(),
    existingPending = existingRecord?.payload,
    submitError = _autofillResult.useAutofillResultStore.getState().autoFillResult?.userAutoFillResponse?.[_accountFlowState.PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_KEY];
  if (existingPending && isSameTransitionPayload(existingPending, pending) && !submitError) {
    let ageMs = Date.now() - (existingRecord?.createdAt ?? 0);
    return ageMs > _accountFlowState.PRE_AUTOFILL_ACCOUNT_SUBMIT_REFRESH_DEBOUNCE_MS
      ? ((0, _accountFlowState.preAutofillAccountTransitionSession).save(pending),
        logPreAutofillAccountTransition(
          "refresh",
          { sourcePageKind: pending.sourcePageKind, ageMs: ageMs }
        ),
        dispatchTransitionChangedEvent())
      : logPreAutofillAccountTransition("debounced", { ageMs: ageMs }),
      { pending: existingPending, didSubmit: false }
  }
  return (0, _accountFlowState.preAutofillAccountTransitionSession).save(pending),
    logPreAutofillAccountTransition("save", {
      flowId: pending.flowId,
      sourcePageKind: pending.sourcePageKind,
      intent: pending.intent,
      persisted: !!(0, _accountFlowState.preAutofillAccountTransitionSession).peek()
    }),
    clearSubmitError() && scheduleSubmitErrorRefreshDelay(),
    dispatchTransitionChangedEvent(),
    { pending: pending, didSubmit: true }
}
function isSameTransitionPayload(existingPending, nextPending) {
  return existingPending.flowId === nextPending.flowId
    && existingPending.intent === nextPending.intent
    && existingPending.sourceUrl === nextPending.sourceUrl
    && existingPending.targetUrl === nextPending.targetUrl
    && existingPending.sourcePageKind === nextPending.sourcePageKind
    && existingPending.transitionStep === nextPending.transitionStep
    && existingPending.currentStep === nextPending.currentStep
    && areStepListsEqual(existingPending.completedSteps, nextPending.completedSteps)
}
function areStepListsEqual(leftSteps, rightSteps) {
  let normalizedLeftSteps = leftSteps ?? [],
    normalizedRightSteps = rightSteps ?? [];
  return normalizedLeftSteps.length === normalizedRightSteps.length
    && normalizedLeftSteps.every((step, index) => step === normalizedRightSteps[index])
}
function dispatchTransitionChangedEvent() {
  "undefined" != typeof window
    && "function" == typeof window.dispatchEvent
    && window.dispatchEvent(new Event(_accountFlowState.PRE_AUTOFILL_ACCOUNT_TRANSITION_CHANGED_EVENT))
}
function buildEmptyTransitionPayload({ context: context, state: state }) {
  return {
    flowId: context.match.flowId,
    intent: state,
    sourceUrl: context.url,
    sourcePageKind: context.match.pageKind,
    transitionStep: "",
    completedSteps: []
  }
}
function saveStepTransition({ context: context, progress: progress, step: step, transition: transition }) {
  let completedSteps = transition.includeStep
      ? (0, _accountFlowState.appendCompletedPreAutofillStep)(
        progress.getCompletedSteps(),
        step.label
      )
      : progress.getCompletedSteps(),
    targetUrl = transition.getTargetUrl?.(context) ?? undefined;
  savePreAutofillAccountTransition({
    context: context,
    intent: transition.intent,
    transitionStep: step.label,
    completedSteps: completedSteps,
    currentStep: transition.currentStep ?? null,
    targetUrl: targetUrl
  })
}
function clearSubmitError() {
  let autofillResultStore = (0, _autofillResult.useAutofillResultStore).getState(),
    autoFillResult = autofillResultStore.autoFillResult;
  if (!autoFillResult?.userAutoFillResponse?.[_accountFlowState.PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_KEY]) return false;
  let{
    [_accountFlowState.PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_KEY]: _submitError,
    ...restUserAutoFillResponse
  } = autoFillResult.userAutoFillResponse;
  return autofillResultStore.setAutoFillResult({ ...autoFillResult, userAutoFillResponse: restUserAutoFillResponse }),
    true
}
function scheduleSubmitErrorRefreshDelay() {
  submitErrorRefreshPromise = new Promise(resolve => {
    setTimeout(resolve, PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_REFRESH_DELAY_MS)
  })
}
async function waitForSubmitErrorRefreshDelay() {
  let pendingRefreshPromise = submitErrorRefreshPromise;
  pendingRefreshPromise
    && (await pendingRefreshPromise,
      submitErrorRefreshPromise === pendingRefreshPromise && (submitErrorRefreshPromise = null))
}
function createAccountProgressTracker({
  state: state,
  steps: steps,
  completedSteps: initialCompletedSteps,
  missingSteps: initialMissingSteps = [],
  progressTitle: progressTitle
}) {
  let completedSteps = initialCompletedSteps,
    missingSteps = initialMissingSteps,
    setupMissingSteps = [];
  function buildUserAutoFillResponse() {
    return {
      [_accountFlowState.PRE_AUTOFILL_ACCOUNT_SETUP_MISSING_STEPS_KEY]: setupMissingSteps
    }
  }
  function updateProgress(currentStep, titleOverride) {
    (0, _accountFlowState.preAutofillAccountProgress).set({
      pageKind: state,
      steps: steps,
      completedSteps: completedSteps,
      missingSteps: missingSteps,
      currentStep: currentStep,
      userAutoFillResponse: buildUserAutoFillResponse(),
      persistSession: false
    }),
      undefined !== titleOverride
        ? (0, _autofillResult.useAutofillResultStore).getState().setProgressTitle(titleOverride)
        : undefined !== progressTitle
          && (0, _autofillResult.useAutofillResultStore).getState().setProgressTitle(progressTitle)
  }
  return {
    complete: function (step, nextStep) {
      completedSteps = (0, _accountFlowState.appendCompletedPreAutofillStep)(completedSteps, step),
        missingSteps = missingSteps.filter(missingStep => missingStep !== step),
        setupMissingSteps = setupMissingSteps.filter(setupMissingStep => setupMissingStep !== step),
        updateProgress(nextStep)
    },
    markCredentialMissing: function (step) {
      missingSteps = [step],
        setupMissingSteps = [step],
        updateProgress(step, _accountFlowState.PRE_AUTOFILL_ACCOUNT_SETUP_PROGRESS_TITLE)
    },
    markMissing: function (step) {
      missingSteps = [step],
        setupMissingSteps = [],
        updateProgress(step)
    },
    setCurrent: function (step) {
      updateProgress(step)
    },
    getCompletedSteps: () => completedSteps
  }
}
function getAccountFlowRule({ rules: rules, match: match }) {
  return rules[match.pageKind] ?? null
}
function buildPreAutofillPageRules(rules) {
  let pageRules = Object.fromEntries(Object.entries(rules)
    .map(([
      pageKind,
      {
        state: state,
        entry: _entry,
        ctaText: ctaText,
        progressTitle: _progressTitle,
        completeEntryProgress: _completeEntryProgress,
        ...pageRule
      }
    ]) => [
      pageKind,
      {
        ...pageRule,
        ctaText: ctaText ?? (0, _accountFlowState.getPreAutofillAccountFlowCtaText)(state)
      }
    ]));
  return (0, _core.definePreAutofillPageRules)(pageRules)
}
async function filterRunnableSteps({ context: context, steps: steps }) {
  let runnableSteps = [];
  for (let step of steps)
    (!step.shouldRun || await step.shouldRun(context)) && runnableSteps.push(step);
  return runnableSteps
}
async function ensureStepCredential({ context: context, credentialReaders: credentialReaders, progress: progress, step: step }) {
  let credential = step.waitForCredential;
  if (!credential || context.credentials[credential]) return true;
  try {
    let rereadCredentials = await credentialReaders.rereadCredential(context.credentials, credential);
    if (context.credentials = rereadCredentials,
      rereadCredentials[credential]) return true
  } catch {}
  let waitedCredentials = await waitForCredential({
    credential: credential,
    document: context.document,
    credentials: context.credentials,
    rereadCredential: credentialReaders.rereadCredential,
    progress: progress,
    stepLabel: step.label,
    signal: context.signal
  });
  return !!waitedCredentials && (context.credentials = waitedCredentials, true)
}
async function runAccountFlowSteps({ context: context, credentialReaders: credentialReaders, progress: progress, steps: steps }) {
  for (let[stepIndex, step]of steps.entries()) {
    if (isAborted(context.signal)) return false;
    let nextStepLabel = getNextProgressStepLabel({ steps: steps, currentIndex: stepIndex });
    step.transition?.timing === "before"
      && saveStepTransition({ context: context, progress: progress, step: step, transition: step.transition });
    let hasCredential = await ensureStepCredential({
      context: context,
      credentialReaders: credentialReaders,
      progress: progress,
      step: step
    });
    if (!hasCredential || isAborted(context.signal)) return false;
    let runStep = async() => {
      let completedSteps = "jd" === context.match.pageKind ? progress.getCompletedSteps() : [];
      return step.run({
        ...context,
        onSubmit: () => false === step.submitSession
          ? {
            pending: {
              ...buildEmptyTransitionPayload({ context: context, state: context.state }),
              transitionStep: step.label,
              completedSteps: completedSteps,
              currentStep: null
            },
            didSubmit: true
          }
          : savePreAutofillAccountTransition({
            context: context,
            transitionStep: step.label,
            completedSteps: completedSteps,
            currentStep: null
          })
      })
    };
    if (false === step.progress) {
      let stepResult = await runStep();
      if (false === stepResult) return false
    } else {
      let didComplete = await runProgressStep({
        context: context,
        progress: progress,
        step: step.label,
        nextStep: nextStepLabel,
        action: runStep
      });
      if (!didComplete) return false
    }
    step.transition?.timing === "after"
      && saveStepTransition({ context: context, progress: progress, step: step, transition: step.transition })
  }
  return true
}
async function runAccountEntryFlow({ context: context, rule: rule, credentialReaders: credentialReaders }) {
  let signal = context.signal ?? new AbortController().signal,
    state = rule.state,
    credentials = { email: "", password: "" },
    stepContext = {
      ...context,
      document: context.document,
      state: state,
      signal: signal,
      credentials: credentials,
      onSubmit: () => ({
        pending: buildEmptyTransitionPayload({ context: context, state: state }),
        didSubmit: false
      })
    },
    runnableSteps = await filterRunnableSteps({ context: stepContext, steps: rule.steps }),
    progressSteps = buildProgressSteps(runnableSteps),
    progress = createAccountProgressTracker({
      state: state,
      steps: progressSteps,
      completedSteps: [],
      progressTitle: rule.progressTitle
    }),
    firstStepLabel = progressSteps[0]?.label ?? null;
  if (progress.setCurrent(firstStepLabel),
    await (0, _core.waitForPreAutofillFlowDebugStep)(firstStepLabel ?? "Start account entry", signal),
    isAborted(signal))
    return;
  let didComplete = await runAccountFlowSteps({
    context: stepContext,
    credentialReaders: credentialReaders,
    progress: progress,
    steps: runnableSteps
  });
  if (!didComplete) {
    stopAccountFlowUnlessAborted(signal),
      (0, _accountFlowState.preAutofillAccountTransitionSession).clear();
    return
  }
  if (rule.completeEntryProgress && !isAborted(signal)) {
    let userAutoFillResponse = _autofillResult.useAutofillResultStore.getState().autoFillResult?.userAutoFillResponse;
    (0, _accountFlowState.preAutofillAccountProgress).set({
      pageKind: state,
      steps: progressSteps,
      completedSteps: progress.getCompletedSteps(),
      currentStep: null,
      status: "completed",
      userAutoFillResponse: userAutoFillResponse,
      persistSession: false
    }),
      (0, _autofillResult.useAutofillResultStore).getState().stopCurrentFilling(),
      activeAbortController = null
  }
}
async function runAccountFormFlow({ context: context, rule: rule, credentialReaders: credentialReaders }) {
  let signal = context.signal ?? new AbortController().signal,
    state = rule.state,
    credentials = await credentialReaders.getInitialCredentials();
  if (isAborted(signal)) return;
  let session = (0, _accountFlowState.preAutofillAccountFlowSession).get(),
    shouldResume = shouldResumeAccountFlowSession(session, state);
  shouldResume && (0, _accountFlowState.preAutofillAccountFlowSession).clear();
  let baseContext = { document: context.document, state: state, signal: signal },
    stepContext = {
      ...context,
      ...baseContext,
      entrySession: shouldResume ? session : null,
      credentials: credentials,
      onSubmit: () => ({
        pending: buildEmptyTransitionPayload({ context: context, state: state }),
        didSubmit: false
      })
    },
    runnableSteps = await filterRunnableSteps({ context: stepContext, steps: rule.steps });
  if (isAborted(signal)) return;
  let progressSteps = buildProgressSteps(runnableSteps),
    carriedOverSteps = getCarriedOverCompletedSteps({
      session: session,
      state: state,
      ruleProgressSteps: getStepLabels(progressSteps)
    }),
    allProgressSteps = [...carriedOverSteps, ...progressSteps],
    progress = createAccountProgressTracker({ state: state, steps: allProgressSteps, completedSteps: carriedOverSteps }),
    firstStepLabel = progressSteps[0]?.label ?? null;
  if (progress.setCurrent(firstStepLabel),
    await (0, _core.waitForPreAutofillFlowDebugStep)(firstStepLabel ?? "Start account form", signal),
    isAborted(signal))
    return;
  let didComplete = await runAccountFlowSteps({
    context: stepContext,
    credentialReaders: credentialReaders,
    progress: progress,
    steps: runnableSteps
  });
  if (!didComplete) {
    stopAccountFlowUnlessAborted(signal);
    return
  }
  if (isAborted(signal)) return;
  let userAutoFillResponse = _autofillResult.useAutofillResultStore.getState().autoFillResult?.userAutoFillResponse;
  (0, _accountFlowState.preAutofillAccountProgress).set({
    pageKind: state,
    steps: allProgressSteps,
    completedSteps: progress.getCompletedSteps(),
    currentStep: null,
    status: "completed",
    userAutoFillResponse: userAutoFillResponse,
    persistSession: false
  }),
    (0, _autofillResult.useAutofillResultStore).getState().stopCurrentFilling(),
    activeAbortController = null
}
function resolvePreAutofillAccountTransition({ pending: pending, currentUrl: currentUrl, currentMatch: currentMatch }) {
  return currentUrl === pending.sourceUrl
    && currentMatch?.flowId === pending.flowId
    && currentMatch.pageKind === pending.sourcePageKind
    ? "still_on_source_page"
    : currentMatch
      ? currentMatch.flowId === pending.flowId
        || "reset_password" === pending.intent
          && "workday_account_flow" === currentMatch.flowId
          && "sign_in" === currentMatch.pageKind
        ? "continue_account_flow"
        : "ignore"
      : "start_standard_autofill"
}
let resolvePreAutofillAccountPendingSubmit = resolvePreAutofillAccountTransition;
function restoreAccountFlowSession(pending) {
  pending.completedSteps?.length
    && (0, _accountFlowState.preAutofillAccountFlowSession).save({
      pageKind: pending.intent,
      completedSteps: pending.completedSteps,
      currentStep: pending.currentStep ?? null,
      status: "running"
    })
}
function delay(delayMs) {
  return !delayMs || delayMs <= 0 ? Promise.resolve() : new Promise(resolve => {
    setTimeout(resolve, delayMs)
  })
}
function waitForStandardAutofillReady({ pending: pending, canStartStandardAutofill: canStartStandardAutofill }) {
  if (!canStartStandardAutofill || canStartStandardAutofill(pending)) return logPreAutofillAccountTransition("standard-ready", { waitedMs: 0 }),
    Promise.resolve();
  let startTime = Date.now();
  return logPreAutofillAccountTransition("waiting-standard-ready", {}),
    new Promise(resolve => {
      let intervalId = null,
        shouldClearInterval = false,
        checkReady = () => {
          canStartStandardAutofill(pending)
            && (logPreAutofillAccountTransition("standard-ready", { waitedMs: Date.now() - startTime }),
              null !== intervalId ? clearInterval(intervalId) : shouldClearInterval = true,
              resolve())
        };
      intervalId = setInterval(
        checkReady,
        _accountFlowState.PRE_AUTOFILL_ACCOUNT_STANDARD_READY_CHECK_INTERVAL_MS
      ),
        shouldClearInterval && clearInterval(intervalId)
    })
}
function showAccountSubmitError({ pending: pending, submitError: submitError }) {
  let autofillResultStore = (0, _autofillResult.useAutofillResultStore).getState(),
    storedSubmitError = autofillResultStore.autoFillResult?.userAutoFillResponse?.[_accountFlowState.PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_KEY],
    existingSubmitError = storedSubmitError && "object" == typeof storedSubmitError ? storedSubmitError : null;
  if (existingSubmitError?.message === submitError.message && existingSubmitError.rawMessage === submitError.rawMessage) return;
  let submitStep = pending.submitStep ?? pending.transitionStep ?? null,
    currentStepLabels = autofillResultStore.autoFillResult?.fieldRequiredStatus?.map(fieldStatus => fieldStatus.label)
      .filter(label => "string" == typeof label && !!label),
    baseSteps = currentStepLabels?.length
      ? currentStepLabels
      : (0, _accountFlowState.preAutofillAccountProgress).getSteps(pending.intent),
    steps = submitStep && !baseSteps.includes(submitStep) ? [...baseSteps, submitStep] : baseSteps,
    completedSteps = submitStep
      ? (0, _accountFlowState.appendCompletedPreAutofillStep)(
        autofillResultStore.autoFillResult?.filledFields ?? pending.completedSteps ?? [],
        submitStep
      )
      : autofillResultStore.autoFillResult?.filledFields ?? pending.completedSteps ?? [];
  (0, _accountFlowState.preAutofillAccountProgress).set({
    pageKind: pending.intent,
    steps: steps,
    completedSteps: completedSteps,
    currentStep: null,
    status: "completed",
    persistSession: false,
    userAutoFillResponse: { [_accountFlowState.PRE_AUTOFILL_ACCOUNT_SUBMIT_ERROR_KEY]: submitError }
  }),
    autofillResultStore.setIsFilling(false)
}
function prepareStandardAutofillState() {
  let autofillResultStore = (0, _autofillResult.useAutofillResultStore).getState();
  autofillResultStore.setFillingMode("standard_autofill"),
    autofillResultStore.setProgressTitle(null),
    autofillResultStore.setAutoFillResult(null),
    autofillResultStore.setHasClickedAutoFill(true),
    autofillResultStore.setIsFilling(true)
}
async function consumePreAutofillAccountTransition({
  currentUrl: currentUrl,
  currentMatch: currentMatch,
  startCurrentPreAutofillFlow: startCurrentPreAutofillFlow,
  startStandardAutofill: startStandardAutofill,
  canStartStandardAutofill: canStartStandardAutofill,
  hasStandardAutofillSignal: hasStandardAutofillSignal,
  isTransitionInScope: isTransitionInScope,
  standardAutofillStartDelayMs: standardAutofillStartDelayMs,
  onTransitionComplete: onTransitionComplete,
  detectSourcePageSubmitError: detectSourcePageSubmitError
}) {
  let pendingRecord = (0, _accountFlowState.preAutofillAccountTransitionSession).peek();
  if (!pendingRecord) return false;
  let resolution = resolvePreAutofillAccountTransition({
    pending: pendingRecord.payload,
    currentUrl: currentUrl,
    currentMatch: currentMatch
  });
  if ("still_on_source_page" === resolution) {
    logPreAutofillAccountTransition(
      "waiting-source-page",
      {
        createdAt: pendingRecord.createdAt,
        pageKind: currentMatch?.pageKind ?? null
      },
      true
    ),
      await waitForSubmitErrorRefreshDelay();
    let submitError = await detectSourcePageSubmitError?.(pendingRecord.payload);
    return submitError
      && (logPreAutofillAccountTransition(
        "source-submit-error",
        { createdAt: pendingRecord.createdAt },
        true
      ),
        showAccountSubmitError({ pending: pendingRecord.payload, submitError: submitError })),
      false
  }
  if (isTransitionInScope?.(pendingRecord.payload) === false)
    return logPreAutofillAccountTransition("out-of-scope", { createdAt: pendingRecord.createdAt }),
      (0, _accountFlowState.preAutofillAccountTransitionSession).consume(),
      (0, _accountFlowState.preAutofillAccountFlowSession).clear(),
      (0, _autofillResult.useAutofillResultStore).getState().stopCurrentFilling(),
      true;
  if ("start_standard_autofill" === resolution
    && (hasStandardAutofillSignal?.(pendingRecord.payload) ?? canStartStandardAutofill?.(pendingRecord.payload)) === false)
    return logPreAutofillAccountTransition(
      "waiting-form-signal",
      {
        createdAt: pendingRecord.createdAt,
        pageKind: currentMatch?.pageKind ?? null
      },
      true
    ),
      false;
  let consumedRecord = (0, _accountFlowState.preAutofillAccountTransitionSession).consume();
  if (!consumedRecord) return logPreAutofillAccountTransition("consume-missing", {}), false;
  logPreAutofillAccountTransition("consume", {
    resolution: resolution,
    createdAt: consumedRecord.createdAt,
    ageMs: Date.now() - consumedRecord.createdAt,
    pageKind: currentMatch?.pageKind ?? null
  }),
    (0, _accountFlowState.preAutofillAccountFlowSession).clear();
  let consumedResolution = resolvePreAutofillAccountTransition({
    pending: consumedRecord.payload,
    currentUrl: currentUrl,
    currentMatch: currentMatch
  });
  if ("continue_account_flow" === consumedResolution && currentMatch) restoreAccountFlowSession(consumedRecord.payload),
    await startCurrentPreAutofillFlow(currentMatch);
  else if ("start_standard_autofill" === consumedResolution) {
    prepareStandardAutofillState(),
      await waitForStandardAutofillReady({
        pending: consumedRecord.payload,
        canStartStandardAutofill: canStartStandardAutofill
      }),
      await delay(standardAutofillStartDelayMs),
      logPreAutofillAccountTransition("standard-start", {});
    try {
      await startStandardAutofill(),
        logPreAutofillAccountTransition("standard-returned", {})
    } catch (error) {
      throw logPreAutofillAccountTransition("standard-failed", {}), error
    }
    await onTransitionComplete?.({ currentUrl: currentUrl, pending: consumedRecord.payload })
  } else
    "still_on_source_page" === consumedResolution
      && (0, _autofillResult.useAutofillResultStore).getState().stopCurrentFilling();
  return true
}
let consumePreAutofillAccountPendingSubmit = consumePreAutofillAccountTransition;
function createPreAutofillAccountFlowAdapter({ flowId: flowId, rules: rules, ...credentialSource }) {
  let pageRules = buildPreAutofillPageRules(rules),
    credentialReaders = createCredentialReaders(credentialSource);
  return {
    flowId: flowId,
    detect: context => (0, _core.resolvePreAutofillPageRule)({ flowId: flowId, pageRules: pageRules, context: context }),
    async start(context) {
      activeAbortController?.abort(),
        activeAbortController = new AbortController;
      let rule = getAccountFlowRule({ rules: rules, match: context.match });
      if (rule) {
        if ((0, _autofillResult.useAutofillResultStore).getState().setIsFilling(true),
          rule.entry) {
          await runAccountEntryFlow({
            context: { ...context, signal: activeAbortController.signal },
            rule: rule,
            credentialReaders: credentialReaders
          });
          return
        }
        await runAccountFormFlow({
          context: { ...context, signal: activeAbortController.signal },
          rule: rule,
          credentialReaders: credentialReaders
        })
      }
    },
    shouldResume(context) {
      let rule = getAccountFlowRule({ rules: rules, match: context.match });
      return !!(rule
        && !rule.entry
        && shouldResumeAccountFlowSession(
          (0, _accountFlowState.preAutofillAccountFlowSession).get(),
          rule.state
        ))
    }
  }
}
function createCredentialReaders(credentialSource) {
  return "getCredentials" in credentialSource
    ? {
      getInitialCredentials: credentialSource.getCredentials,
      rereadCredential: () => credentialSource.getCredentials()
    }
    : {
      async getInitialCredentials() {
        let email = await credentialSource.getEmail(),
          password = await credentialSource.getPassword();
        return { email: email, password: password }
      },
      async rereadCredential(credentials, credential) {
        if ("email" === credential) {
          let email = await credentialSource.getEmail(),
            password = await credentialSource.getPassword().catch(() => credentials.password);
          return { ...credentials, email: email, password: password }
        }
        let password = await credentialSource.getPassword();
        return { ...credentials, password: password }
      }
    }
}
