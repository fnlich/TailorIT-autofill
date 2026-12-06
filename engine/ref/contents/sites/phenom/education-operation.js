var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "PHENOM_EDUCATION_STAGE_TIMEOUTS",
    () => PHENOM_EDUCATION_STAGE_TIMEOUTS
  ),
  parcelHelpers.export(
    exports,
    "getFirstNonblankPhenomSchoolValue",
    () => getFirstNonblankPhenomSchoolValue
  ),
  parcelHelpers.export(exports, "isPhenomSchoolRule", () => isPhenomSchoolRule),
  parcelHelpers.export(exports, "getPhenomSchoolRecordKey", () => getPhenomSchoolRecordKey),
  parcelHelpers.export(
    exports,
    "getPhenomSchoolOriginalAnswer",
    () => getPhenomSchoolOriginalAnswer
  ),
  parcelHelpers.export(
    exports,
    "applyPhenomSchoolResolution",
    () => applyPhenomSchoolResolution
  ),
  parcelHelpers.export(
    exports,
    "takeResolvedPhenomSchoolValue",
    () => takeResolvedPhenomSchoolValue
  ),
  parcelHelpers.export(
    exports,
    "resolvePhenomEducationClientSearchRecordForRule",
    () => resolvePhenomEducationClientSearchRecordForRule
  ),
  parcelHelpers.export(
    exports,
    "resolvePhenomEducationRecordForRule",
    () => resolvePhenomEducationRecordForRule
  );
var _messaging = require("@plasmohq/messaging"),
  _cancellation = require("~contents/methods/cancellation"),
  _enums = require("~core/enums"),
  _autofillClientSearch = require("~api/autofill-client-search");
let PHENOM_EDUCATION_STAGE_TIMEOUTS = Object.freeze({ prepare: 5e3, probe: 12e3, wait: 5e3, clear: 2e3, resolve: 6e4 }),
  resolvedSchoolValues = new WeakMap,
  attemptVersions = new WeakMap,
  attemptControllers = new WeakMap;
class PhenomEducationAttemptSupersededError extends Error {
  constructor() {
    super("Phenom Education attempt superseded"),
      this.name = "PhenomEducationAttemptSupersededError"
  }
}
class PhenomEducationStageTimeoutError extends Error {
  constructor(stage) {
    super(`Phenom Education ${stage} stage timed out`),
      this.stage = stage,
      this.name = "PhenomEducationStageTimeoutError"
  }
}
function beginAttempt(rule) {
  attemptControllers.get(rule)?.abort();
  let version = (attemptVersions.get(rule) ?? 0) + 1,
    controller = new AbortController;
  return attemptVersions.set(rule, version),
    attemptControllers.set(rule, controller),
    resolvedSchoolValues.delete(rule),
    { version: version, controller: controller }
}
function releaseAttemptController(rule, controller) {
  attemptControllers.get(rule) === controller && attemptControllers.delete(rule)
}
function isCurrentAttempt(rule, version) {
  return attemptVersions.get(rule) === version
}
function getStageTimeout(stage, stageTimeouts) {
  let configuredTimeout = stageTimeouts?.[stage];
  return "number" == typeof configuredTimeout && Number.isFinite(configuredTimeout) && configuredTimeout > 0
    ? configuredTimeout
    : PHENOM_EDUCATION_STAGE_TIMEOUTS[stage]
}
function runStageWithTimeout(stage, timeoutMs, task, attemptSignal, shouldObserveCancellation = true) {
  shouldObserveCancellation && (0, _cancellation.checkpoint)();
  let stageController = new AbortController,
    cancelSignal = shouldObserveCancellation ? (0, _cancellation.getCurrentCancelSignal)() : null,
    skipSignal = shouldObserveCancellation ? (0, _cancellation.getCurrentSkipSignal)() : null;
  return new Promise((resolve, reject) => {
    let timeoutId,
      isSettled = false,
      cleanup = () => {
        undefined !== timeoutId && clearTimeout(timeoutId),
          cancelSignal?.removeEventListener("abort", onCancel),
          skipSignal?.removeEventListener("abort", onSkip),
          attemptSignal.removeEventListener("abort", onSuperseded)
      },
      settle = finalize => {
        isSettled || (isSettled = true, cleanup(), finalize())
      },
      onCancel = () => {
        stageController.abort(),
          settle(() => reject(new _cancellation.CancelledError))
      },
      onSkip = () => {
        stageController.abort(),
          settle(() => reject(new _cancellation.SkippedError))
      },
      onSuperseded = () => {
        stageController.abort(),
          settle(() => reject(new PhenomEducationAttemptSupersededError))
      };
    timeoutId = setTimeout(
      () => {
        stageController.abort(),
          settle(() => reject(new PhenomEducationStageTimeoutError(stage)))
      },
      timeoutMs
    ),
      cancelSignal?.addEventListener("abort", onCancel, { once: true }),
      skipSignal?.addEventListener("abort", onSkip, { once: true }),
      attemptSignal.addEventListener("abort", onSuperseded, { once: true }),
      attemptSignal.aborted && onSuperseded(),
      Promise
        .resolve()
        .then(() => {
          if (stageController.signal.aborted) throw new PhenomEducationAttemptSupersededError;
          return task(stageController.signal)
        })
        .then(
          result => settle(() => resolve(result)),
          error => settle(() => reject(error))
        )
  })
}
function isValidSchoolResolution(resolution) {
  if (!resolution || "object" != typeof resolution) return false;
  let candidate = resolution, action = candidate.result?.action;
  return !!candidate.operation
    && "object" == typeof candidate.operation
    && ("SELECT_OPTIONS" === action || "RETURN_EMPTY" === action || "RETRYABLE_FAILURE" === action)
    && Array.isArray(candidate.result?.selected_values)
}
function normalizeLabel(text) {
  return "string" == typeof text ? text.trim().replace(/\s+/g, " ").toLowerCase() : ""
}
function isSchoolLabel(label) {
  let normalizedLabel = normalizeLabel(label);
  return "school" === normalizedLabel
    || "school name" === normalizedLabel
    || "schoolname" === normalizedLabel
    || "school or university" === normalizedLabel
}
function getFirstNonblankPhenomSchoolValue(values) {
  let valueList = Array.isArray(values) ? values : [values];
  for (let value of valueList) {
    if ("string" != typeof value) continue;
    let trimmedValue = value.trim();
    if (trimmedValue) return trimmedValue
  }
  return ""
}
function getOperationFieldType(operation) {
  return operation && "object" == typeof operation ? normalizeLabel(operation.field_type) : ""
}
function logSchoolFallback(recordIndex, stage, reason) {
  let logPayload = { recordIndex: recordIndex, stage: stage, action: "fallback", reason: reason };
  console.warn(
    `[Phenom][Education] school resolution fallback record=${recordIndex} stage=${stage} reason=${reason}`,
    logPayload
  )
}
function logClientSearch(event, details) {
  console.info(`[Phenom][Education][ClientSearch] ${event} ${JSON.stringify(details)}`)
}
function isPhenomSchoolRule(rule) {
  return rule?.type === _enums.FIELD_TYPE.SEARCH && isSchoolLabel(rule?.label)
}
function getPhenomSchoolRecordKey(rule, record) {
  if (!isPhenomSchoolRule(rule) || !record || "object" != typeof record) return null;
  let recordKeys = Object.keys(record),
    normalizedLabel = normalizeLabel(rule.label);
  return recordKeys.find(key => normalizeLabel(key) === normalizedLabel) ?? recordKeys.find(key => isSchoolLabel(key)) ?? null
}
function getPhenomSchoolOriginalAnswer(rule, record) {
  let recordKey = getPhenomSchoolRecordKey(rule, record);
  return recordKey
    ? getFirstNonblankPhenomSchoolValue(record.rawSchool)
      || getFirstNonblankPhenomSchoolValue(record[`${recordKey} original answer`])
      || getFirstNonblankPhenomSchoolValue(record[recordKey])
    : ""
}
function applyPhenomSchoolResolution(rule, record, resolution) {
  resolvedSchoolValues.delete(rule);
  let recordKey = getPhenomSchoolRecordKey(rule, record);
  if (!recordKey || resolution?.result?.action !== "SELECT_OPTIONS" || !Array.isArray(resolution.result.selected_values))
    return record;
  let selectedValue = resolution.result.selected_values.find(value => "string" == typeof value && value.trim());
  if (!selectedValue) return record;
  let operations = Array.isArray(record.operation) ? [...record.operation] : [],
    schoolOperationIndex = operations.findIndex(operation => "school" === getOperationFieldType(operation));
  schoolOperationIndex >= 0
    ? operations.splice(schoolOperationIndex, 1, resolution.operation)
    : operations.push(resolution.operation);
  let updatedRecord = { ...record, [recordKey]: selectedValue, operation: operations };
  return resolvedSchoolValues.set(rule, selectedValue), updatedRecord
}
function takeResolvedPhenomSchoolValue(rule) {
  let resolvedValue = resolvedSchoolValues.get(rule) ?? "";
  return resolvedSchoolValues.delete(rule), resolvedValue
}
function normalizeSearchInput(text) {
  return text.normalize("NFKC").trim().toLowerCase().replace(/\s+/gu, " ")
}
function findSelectedCandidate(rounds, selectedValues) {
  if (1 !== selectedValues.length) return null;
  let selectedText = selectedValues[0];
  if ("string" != typeof selectedText || !selectedText.trim()) return null;
  let matchingOptions = rounds.flatMap(round => round.options).filter(option => option.text === selectedText);
  return 0 === matchingOptions.length || 1 !== new Set(matchingOptions.map(option => option.value)).size
    ? null
    : matchingOptions[0]
}
function isNonBlankString(value) {
  return "string" == typeof value && value.trim().length > 0
}
async function resolvePhenomEducationClientSearchRecordForRule(rule, record, recordIndex, options) {
  if (false === options.enabled) return resolvedSchoolValues.delete(rule), record;
  let recordKey = getPhenomSchoolRecordKey(rule, record),
    originalAnswer = getPhenomSchoolOriginalAnswer(rule, record);
  if (!isPhenomSchoolRule(rule) || !recordKey || !originalAnswer) return resolvedSchoolValues.delete(rule), record;
  let attempt = beginAttempt(rule),
    input = rule.$input,
    completedRounds = [],
    resolveSessionId = null,
    lastRound = null;
  try {
    if (!input) return record;
    for (let roundIndex = 0; roundIndex < 5; roundIndex += 1) {
      if ((0, _cancellation.checkpoint)(),
        !isCurrentAttempt(rule, attempt.version)) return record;
      let requestBody = lastRound
        ? {
          resolve_session_id: resolveSessionId,
          round_id: lastRound.round_id,
          execution_status: "COMPLETED",
          options: lastRound.options
        }
        : {
          source: "phenom",
          field_type: "school",
          question: (0, _autofillClientSearch.getAutofillClientSearchQuestion)("school"),
          original_answer: originalAnswer
        };
      logClientSearch("request", {
        recordIndex: recordIndex,
        roundIndex: roundIndex,
        requestKind: lastRound ? "options" : "initial",
        optionCount: lastRound?.options.length ?? 0
      });
      let requestStartedAt = Date.now(),
        step = await runStageWithTimeout(
          "resolve",
          getStageTimeout("resolve", options.stageTimeouts),
          () => options.requestStep(requestBody),
          attempt.controller.signal
        );
      if (logClientSearch("response", {
        recordIndex: recordIndex,
        roundIndex: roundIndex,
        action: step.action,
        elapsedMs: Date.now() - requestStartedAt,
        hasResolveSessionId: "REQUEST_SEARCH" === step.action && isNonBlankString(step.resolve_session_id),
        hasRoundId: "REQUEST_SEARCH" === step.action && "string" == typeof step.round_id && step.round_id.trim().length > 0,
        searchInputLength: "REQUEST_SEARCH" === step.action ? step.search_input.length : 0,
        selectedCount: "SELECT_OPTIONS" === step.action ? step.selected_values.length : 0
      }),
        (0, _cancellation.checkpoint)(),
        !isCurrentAttempt(rule, attempt.version))
        return record;
      if ("REQUEST_SEARCH" === step.action) {
        if (!isNonBlankString(step.resolve_session_id)) return logSchoolFallback(recordIndex, "client-search", "missing_resolve_session_id"),
          record;
        if (null !== resolveSessionId && step.resolve_session_id !== resolveSessionId)
          return logSchoolFallback(recordIndex, "client-search", "changed_resolve_session_id"),
            record;
        resolveSessionId = step.resolve_session_id;
        let normalizedSearchInput = normalizeSearchInput(step.search_input);
        if (!normalizedSearchInput
          || !step.round_id.trim()
          || completedRounds.some(round => normalizeSearchInput(round.search_input) === normalizedSearchInput || round.round_id === step.round_id))
          return logSchoolFallback(recordIndex, "client-search", "repeated_search"),
            record;
        let captureStartedAt = Date.now(),
          captureResult = await runStageWithTimeout(
            "probe",
            getStageTimeout("probe", options.stageTimeouts),
            () => options.captureCandidates(input, step.search_input),
            attempt.controller.signal
          );
        if (logClientSearch("candidate-capture-finish", {
          recordIndex: recordIndex,
          roundIndex: roundIndex,
          status: captureResult.status,
          candidateCount: captureResult.candidates.length,
          elapsedMs: Date.now() - captureStartedAt
        }),
          (0, _cancellation.checkpoint)(),
          !isCurrentAttempt(rule, attempt.version))
          return record;
        if ("failed" === captureResult.status) return logSchoolFallback(recordIndex, "client-search", "search_failed"),
          record;
        let candidateOptions = captureResult.candidates.slice(0, 25);
        lastRound = {
          round_id: step.round_id,
          search_input: step.search_input,
          options: candidateOptions
        },
          completedRounds.push(lastRound);
        continue
      }
      if ("SELECT_OPTIONS" === step.action) {
        let selectedCandidate = findSelectedCandidate(completedRounds, step.selected_values);
        if (!selectedCandidate) return logSchoolFallback(recordIndex, "client-search", "invalid_selection"),
          record;
        let matchedRound = completedRounds.find(round => round.options.some(option => option.text === selectedCandidate.text && option.value === selectedCandidate.value)),
          isCommitted = await runStageWithTimeout(
            "resolve",
            getStageTimeout("resolve", options.stageTimeouts),
            () => options.commitCandidate(
              input,
              selectedCandidate,
              matchedRound?.search_input,
              selectedCandidate.value
            ),
            attempt.controller.signal
          );
        if ((0, _cancellation.checkpoint)(),
          !isCurrentAttempt(rule, attempt.version)) return record;
        if (!isCommitted) return logSchoolFallback(recordIndex, "client-search", "exact_commit_failed"),
          record;
        return resolvedSchoolValues.set(rule, selectedCandidate.text),
          { ...record, [recordKey]: selectedCandidate.text }
      }
      if ("RETURN_EMPTY" === step.action || "RETRYABLE_FAILURE" === step.action)
        return logSchoolFallback(
          recordIndex,
          "client-search",
          "RETURN_EMPTY" === step.action ? "empty" : "retryable_failure"
        ),
          record
    }
    return logSchoolFallback(recordIndex, "client-search", "round_limit"),
      record
  } catch (error) {
    if (error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError) throw error;
    if (!isCurrentAttempt(rule, attempt.version)) return record;
    return console.warn("[Phenom][Education][ClientSearch] stage-error "
      + JSON.stringify({
        recordIndex: recordIndex,
        errorName: error instanceof Error ? error.name : typeof error,
        errorMessage: error instanceof Error ? error.message : "unknown",
        timeoutStage: error instanceof PhenomEducationStageTimeoutError ? error.stage : null,
        completedRoundCount: completedRounds.length
      })),
      logSchoolFallback(recordIndex, "client-search", "stage_failed"),
      record
  } finally {
    releaseAttemptController(rule, attempt.controller)
  }
}
async function resolvePhenomEducationRecordForRule(rule, record, recordIndex, options) {
  if (false === options.enabled) return resolvedSchoolValues.delete(rule), record;
  let attempt = beginAttempt(rule);
  try {
    return await resolveEducationRecordWithAttempt(rule, record, recordIndex, options, attempt)
  } finally {
    releaseAttemptController(rule, attempt.controller)
  }
}
async function resolveEducationRecordWithAttempt(rule, record, recordIndex, options, attempt) {
  let attemptVersion = attempt.version;
  if (!isPhenomSchoolRule(rule)) return record;
  let originalAnswer = getPhenomSchoolOriginalAnswer(rule, record);
  if (!originalAnswer) return record;
  let input = rule.$input,
    sendMessage = options.sendToBackground ?? _messaging.sendToBackground,
    currentStage = "prepare",
    failedStage = "";
  try {
    let probeError, clearError;
    let prepareResponse = await runStageWithTimeout(
      "prepare",
      getStageTimeout("prepare", options.stageTimeouts),
      () => sendMessage({ name: "preparePhenomSchoolCapture", body: { expectedValue: originalAnswer } }),
      attempt.controller.signal
    );
    if ((0, _cancellation.checkpoint)(),
      !isCurrentAttempt(rule, attemptVersion)) return record;
    let captureId = "string" == typeof prepareResponse?.captureId ? prepareResponse.captureId : "";
    if (!captureId.trim()) return logSchoolFallback(recordIndex, currentStage, "invalid_capture_id"),
      record;
    let isCaptureReady = false, isAttemptCurrent = true;
    try {
      if (currentStage = "probe",
        await runStageWithTimeout(
          "probe",
          getStageTimeout("probe", options.stageTimeouts),
          signal => options.typeProbe(input, originalAnswer, signal),
          attempt.controller.signal
        ),
        (0, _cancellation.checkpoint)(),
        isCurrentAttempt(rule, attemptVersion) || (isAttemptCurrent = false),
        currentStage = "wait",
        isAttemptCurrent) {
        let waitResponse = await runStageWithTimeout(
          "wait",
          getStageTimeout("wait", options.stageTimeouts),
          () => sendMessage({ name: "waitForPhenomSchoolCapture", body: { captureId: captureId } }),
          attempt.controller.signal
        );
        (0, _cancellation.checkpoint)(),
          isCaptureReady = (isAttemptCurrent = isCurrentAttempt(rule, attemptVersion)) && waitResponse?.ready === true
      }
    } catch (error) {
      failedStage = currentStage, probeError = error
    } finally {
      if (isAttemptCurrent = isCurrentAttempt(rule, attemptVersion))
        try {
          currentStage = "clear",
            await runStageWithTimeout(
              "clear",
              getStageTimeout("clear", options.stageTimeouts),
              signal => {
                if (isCurrentAttempt(rule, attemptVersion)) return options.clearProbe(input, signal)
              },
              attempt.controller.signal,
              false
            )
        } catch (error) {
          clearError = error
        }
      isAttemptCurrent = isCurrentAttempt(rule, attemptVersion)
    }
    if (probeError instanceof _cancellation.CancelledError || probeError instanceof _cancellation.SkippedError) throw probeError;
    if (clearError instanceof _cancellation.CancelledError || clearError instanceof _cancellation.SkippedError) throw clearError;
    if ((0, _cancellation.checkpoint)(), !isAttemptCurrent) return record;
    if (probeError) throw probeError;
    if (clearError) return logSchoolFallback(
      recordIndex,
      "clear",
      clearError instanceof PhenomEducationStageTimeoutError ? "stage_timeout" : "clear_failed"
    ),
      record;
    if (!isCaptureReady) return logSchoolFallback(recordIndex, "wait", "capture_not_ready"),
      record;
    currentStage = "resolve";
    let resolution = await runStageWithTimeout(
      "resolve",
      getStageTimeout("resolve", options.stageTimeouts),
      () => sendMessage({ name: "resolveCapturedPhenomSchool", body: { captureId: captureId } }),
      attempt.controller.signal
    );
    if ((0, _cancellation.checkpoint)(),
      !isCurrentAttempt(rule, attemptVersion) || null === resolution) return record;
    if (!isValidSchoolResolution(resolution)) return logSchoolFallback(recordIndex, "resolve", "malformed_resolution"),
      record;
    if (!isCurrentAttempt(rule, attemptVersion)) return record;
    return applyPhenomSchoolResolution(rule, record, resolution)
  } catch (error) {
    if (error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError) throw error;
    if (!isCurrentAttempt(rule, attemptVersion)) return record;
    return logSchoolFallback(
      recordIndex,
      failedStage || currentStage,
      error instanceof PhenomEducationStageTimeoutError ? "stage_timeout" : "stage_failed"
    ),
      record
  }
}
