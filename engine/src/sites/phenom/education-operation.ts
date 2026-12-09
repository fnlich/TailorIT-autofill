import { sendToBackground } from "../../platform/messaging";
import { checkpoint, getCurrentCancelSignal, getCurrentSkipSignal, CancelledError, SkippedError } from "../../fill/methods/cancellation";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getAutofillClientSearchQuestion } from "../../api/autofill-client-search";
import { PHENOM_EDUCATION_STAGE_TIMEOUTS } from "../../constants/sites/phenom";
export { PHENOM_EDUCATION_STAGE_TIMEOUTS };
const resolvedSchoolValues = new WeakMap();
const attemptVersions = new WeakMap();
const attemptControllers = new WeakMap();
class PhenomEducationAttemptSupersededError extends Error {
  constructor() {
    super("Phenom Education attempt superseded");
    this.name = "PhenomEducationAttemptSupersededError";
  }
}
class PhenomEducationStageTimeoutError extends Error {
  declare stage: any;
  constructor(stage) {
    super(`Phenom Education ${stage} stage timed out`);
    this.stage = stage;
    this.name = "PhenomEducationStageTimeoutError";
  }
}
function beginAttempt(rule) {
  attemptControllers.get(rule)?.abort();
  const version = (attemptVersions.get(rule) ?? 0) + 1;
  const controller = new AbortController();
  attemptVersions.set(rule, version);
  attemptControllers.set(rule, controller);
  resolvedSchoolValues.delete(rule);
  return {
    version,
    controller
  };
}
function releaseAttemptController(rule, controller) {
  if (attemptControllers.get(rule) === controller) attemptControllers.delete(rule);
}
function isCurrentAttempt(rule, version) {
  return attemptVersions.get(rule) === version;
}
function getStageTimeout(stage, stageTimeouts) {
  const configuredTimeout = stageTimeouts?.[stage];
  return typeof configuredTimeout === "number" && Number.isFinite(configuredTimeout) && configuredTimeout > 0 ? configuredTimeout : PHENOM_EDUCATION_STAGE_TIMEOUTS[stage];
}
function runStageWithTimeout(stage, timeoutMs, task, attemptSignal, shouldObserveCancellation = true) {
  if (shouldObserveCancellation) checkpoint();
  const stageController = new AbortController();
  const cancelSignal = shouldObserveCancellation ? getCurrentCancelSignal() : null;
  const skipSignal = shouldObserveCancellation ? getCurrentSkipSignal() : null;
  return new Promise((resolve, reject) => {
    let timeoutId;
    let isSettled = false;
    const cleanup = () => {
      if (timeoutId !== undefined) clearTimeout(timeoutId);
      cancelSignal?.removeEventListener("abort", onCancel);
      skipSignal?.removeEventListener("abort", onSkip);
      attemptSignal.removeEventListener("abort", onSuperseded);
    };
    const settle = finalize => {
      if (!isSettled) {
        isSettled = true;
        cleanup();
        finalize();
      }
    };
    const onCancel = () => {
      stageController.abort();
      settle(() => reject(new CancelledError()));
    };
    const onSkip = () => {
      stageController.abort();
      settle(() => reject(new SkippedError()));
    };
    const onSuperseded = () => {
      stageController.abort();
      settle(() => reject(new PhenomEducationAttemptSupersededError()));
    };
    timeoutId = setTimeout(() => {
      stageController.abort();
      settle(() => reject(new PhenomEducationStageTimeoutError(stage)));
    }, timeoutMs);
    cancelSignal?.addEventListener("abort", onCancel, {
      once: true
    });
    skipSignal?.addEventListener("abort", onSkip, {
      once: true
    });
    attemptSignal.addEventListener("abort", onSuperseded, {
      once: true
    });
    if (attemptSignal.aborted) onSuperseded();
    Promise.resolve().then(() => {
      if (stageController.signal.aborted) throw new PhenomEducationAttemptSupersededError();
      return task(stageController.signal);
    }).then(result => settle(() => resolve(result)), error => settle(() => reject(error)));
  });
}
function isValidSchoolResolution(resolution) {
  if (!resolution || typeof resolution !== "object") return false;
  const candidate = resolution;
  const action = candidate.result?.action;
  return !!candidate.operation && typeof candidate.operation === "object" && (action === "SELECT_OPTIONS" || action === "RETURN_EMPTY" || action === "RETRYABLE_FAILURE") && Array.isArray(candidate.result?.selected_values);
}
function normalizeLabel(text) {
  return typeof text === "string" ? text.trim().replace(/\s+/g, " ").toLowerCase() : "";
}
function isSchoolLabel(label) {
  const normalizedLabel = normalizeLabel(label);
  return normalizedLabel === "school" || normalizedLabel === "school name" || normalizedLabel === "schoolname" || normalizedLabel === "school or university";
}
export function getFirstNonblankPhenomSchoolValue(values) {
  const valueList = Array.isArray(values) ? values : [values];
  for (const value of valueList) {
    if (typeof value !== "string") continue;
    const trimmedValue = value.trim();
    if (trimmedValue) return trimmedValue;
  }
  return "";
}
function getOperationFieldType(operation) {
  return operation && typeof operation === "object" ? normalizeLabel(operation.field_type) : "";
}
function logSchoolFallback(recordIndex, stage, reason) {
  const logPayload = {
    recordIndex,
    stage,
    action: "fallback",
    reason
  };
  console.warn(`[Phenom][Education] school resolution fallback record=${recordIndex} stage=${stage} reason=${reason}`, logPayload);
}
function logClientSearch(event, details) {
  console.info(`[Phenom][Education][ClientSearch] ${event} ${JSON.stringify(details)}`);
}
export function isPhenomSchoolRule(rule) {
  return rule?.type === FIELD_TYPE.SEARCH && isSchoolLabel(rule?.label);
}
export function getPhenomSchoolRecordKey(rule, record) {
  if (!isPhenomSchoolRule(rule) || !record || typeof record !== "object") return null;
  const recordKeys = Object.keys(record);
  const normalizedLabel = normalizeLabel(rule.label);
  return recordKeys.find(key => normalizeLabel(key) === normalizedLabel) ?? recordKeys.find(key => isSchoolLabel(key)) ?? null;
}
export function getPhenomSchoolOriginalAnswer(rule, record) {
  const recordKey = getPhenomSchoolRecordKey(rule, record);
  return recordKey ? getFirstNonblankPhenomSchoolValue(record.rawSchool) || getFirstNonblankPhenomSchoolValue(record[`${recordKey} original answer`]) || getFirstNonblankPhenomSchoolValue(record[recordKey]) : "";
}
export function applyPhenomSchoolResolution(rule, record, resolution) {
  resolvedSchoolValues.delete(rule);
  const recordKey = getPhenomSchoolRecordKey(rule, record);
  if (!recordKey || resolution?.result?.action !== "SELECT_OPTIONS" || !Array.isArray(resolution.result.selected_values)) return record;
  const selectedValue = resolution.result.selected_values.find(value => typeof value === "string" && value.trim());
  if (!selectedValue) return record;
  const operations = Array.isArray(record.operation) ? [...record.operation] : [];
  const schoolOperationIndex = operations.findIndex(operation => getOperationFieldType(operation) === "school");
  if (schoolOperationIndex >= 0) operations.splice(schoolOperationIndex, 1, resolution.operation);else operations.push(resolution.operation);
  const updatedRecord = {
    ...record,
    [recordKey]: selectedValue,
    operation: operations
  };
  resolvedSchoolValues.set(rule, selectedValue);
  return updatedRecord;
}
export function takeResolvedPhenomSchoolValue(rule) {
  const resolvedValue = resolvedSchoolValues.get(rule) ?? "";
  resolvedSchoolValues.delete(rule);
  return resolvedValue;
}
function normalizeSearchInput(text) {
  return text.normalize("NFKC").trim().toLowerCase().replace(/\s+/gu, " ");
}
function findSelectedCandidate(rounds, selectedValues) {
  if (selectedValues.length !== 1) return null;
  const selectedText = selectedValues[0];
  if (typeof selectedText !== "string" || !selectedText.trim()) return null;
  const matchingOptions = rounds.flatMap(round => round.options).filter(option => option.text === selectedText);
  return matchingOptions.length === 0 || new Set(matchingOptions.map(option => option.value)).size !== 1 ? null : matchingOptions[0];
}
function isNonBlankString(value) {
  return typeof value === "string" && value.trim().length > 0;
}
export async function resolvePhenomEducationClientSearchRecordForRule(rule, record, recordIndex, options) {
  if (options.enabled === false) {
    resolvedSchoolValues.delete(rule);
    return record;
  }
  const recordKey = getPhenomSchoolRecordKey(rule, record);
  const originalAnswer = getPhenomSchoolOriginalAnswer(rule, record);
  if (!isPhenomSchoolRule(rule) || !recordKey || !originalAnswer) {
    resolvedSchoolValues.delete(rule);
    return record;
  }
  const attempt = beginAttempt(rule);
  const input = rule.$input;
  const completedRounds = [];
  let resolveSessionId = null;
  let lastRound = null;
  try {
    if (!input) return record;
    for (let roundIndex = 0; roundIndex < 5; roundIndex += 1) {
      checkpoint();
      if (!isCurrentAttempt(rule, attempt.version)) return record;
      const requestBody = lastRound ? {
        resolve_session_id: resolveSessionId,
        round_id: lastRound.round_id,
        execution_status: "COMPLETED",
        options: lastRound.options
      } : {
        source: "phenom",
        field_type: "school",
        question: getAutofillClientSearchQuestion("school"),
        original_answer: originalAnswer
      };
      logClientSearch("request", {
        recordIndex,
        roundIndex,
        requestKind: lastRound ? "options" : "initial",
        optionCount: lastRound?.options.length ?? 0
      });
      const requestStartedAt = Date.now();
      const step = await runStageWithTimeout("resolve", getStageTimeout("resolve", options.stageTimeouts), () => options.requestStep(requestBody), attempt.controller.signal);
      logClientSearch("response", {
        recordIndex,
        roundIndex,
        action: step.action,
        elapsedMs: Date.now() - requestStartedAt,
        hasResolveSessionId: step.action === "REQUEST_SEARCH" && isNonBlankString(step.resolve_session_id),
        hasRoundId: step.action === "REQUEST_SEARCH" && typeof step.round_id === "string" && step.round_id.trim().length > 0,
        searchInputLength: step.action === "REQUEST_SEARCH" ? step.search_input.length : 0,
        selectedCount: step.action === "SELECT_OPTIONS" ? step.selected_values.length : 0
      });
      checkpoint();
      if (!isCurrentAttempt(rule, attempt.version)) return record;
      if (step.action === "REQUEST_SEARCH") {
        if (!isNonBlankString(step.resolve_session_id)) {
          logSchoolFallback(recordIndex, "client-search", "missing_resolve_session_id");
          return record;
        }
        if (resolveSessionId !== null && step.resolve_session_id !== resolveSessionId) {
          logSchoolFallback(recordIndex, "client-search", "changed_resolve_session_id");
          return record;
        }
        resolveSessionId = step.resolve_session_id;
        const normalizedSearchInput = normalizeSearchInput(step.search_input);
        if (!normalizedSearchInput || !step.round_id.trim() || completedRounds.some(round => normalizeSearchInput(round.search_input) === normalizedSearchInput || round.round_id === step.round_id)) {
          logSchoolFallback(recordIndex, "client-search", "repeated_search");
          return record;
        }
        const captureStartedAt = Date.now();
        const captureResult = await runStageWithTimeout("probe", getStageTimeout("probe", options.stageTimeouts), () => options.captureCandidates(input, step.search_input), attempt.controller.signal);
        logClientSearch("candidate-capture-finish", {
          recordIndex,
          roundIndex,
          status: captureResult.status,
          candidateCount: captureResult.candidates.length,
          elapsedMs: Date.now() - captureStartedAt
        });
        checkpoint();
        if (!isCurrentAttempt(rule, attempt.version)) return record;
        if (captureResult.status === "failed") {
          logSchoolFallback(recordIndex, "client-search", "search_failed");
          return record;
        }
        const candidateOptions = captureResult.candidates.slice(0, 25);
        lastRound = {
          round_id: step.round_id,
          search_input: step.search_input,
          options: candidateOptions
        };
        completedRounds.push(lastRound);
        continue;
      }
      if (step.action === "SELECT_OPTIONS") {
        const selectedCandidate = findSelectedCandidate(completedRounds, step.selected_values);
        if (!selectedCandidate) {
          logSchoolFallback(recordIndex, "client-search", "invalid_selection");
          return record;
        }
        const matchedRound = completedRounds.find(round => round.options.some(option => option.text === selectedCandidate.text && option.value === selectedCandidate.value));
        const isCommitted = await runStageWithTimeout("resolve", getStageTimeout("resolve", options.stageTimeouts), () => options.commitCandidate(input, selectedCandidate, matchedRound?.search_input, selectedCandidate.value), attempt.controller.signal);
        checkpoint();
        if (!isCurrentAttempt(rule, attempt.version)) return record;
        if (!isCommitted) {
          logSchoolFallback(recordIndex, "client-search", "exact_commit_failed");
          return record;
        }
        resolvedSchoolValues.set(rule, selectedCandidate.text);
        return {
          ...record,
          [recordKey]: selectedCandidate.text
        };
      }
      if (step.action === "RETURN_EMPTY" || step.action === "RETRYABLE_FAILURE") {
        logSchoolFallback(recordIndex, "client-search", step.action === "RETURN_EMPTY" ? "empty" : "retryable_failure");
        return record;
      }
    }
    logSchoolFallback(recordIndex, "client-search", "round_limit");
    return record;
  } catch (error) {
    if (error instanceof CancelledError || error instanceof SkippedError) throw error;
    if (!isCurrentAttempt(rule, attempt.version)) return record;
    console.warn("[Phenom][Education][ClientSearch] stage-error " + JSON.stringify({
      recordIndex,
      errorName: error instanceof Error ? error.name : typeof error,
      errorMessage: error instanceof Error ? error.message : "unknown",
      timeoutStage: error instanceof PhenomEducationStageTimeoutError ? error.stage : null,
      completedRoundCount: completedRounds.length
    }));
    logSchoolFallback(recordIndex, "client-search", "stage_failed");
    return record;
  } finally {
    releaseAttemptController(rule, attempt.controller);
  }
}
export async function resolvePhenomEducationRecordForRule(rule, record, recordIndex, options) {
  if (options.enabled === false) {
    resolvedSchoolValues.delete(rule);
    return record;
  }
  const attempt = beginAttempt(rule);
  try {
    return await resolveEducationRecordWithAttempt(rule, record, recordIndex, options, attempt);
  } finally {
    releaseAttemptController(rule, attempt.controller);
  }
}
async function resolveEducationRecordWithAttempt(rule, record, recordIndex, options, attempt) {
  const attemptVersion = attempt.version;
  if (!isPhenomSchoolRule(rule)) return record;
  const originalAnswer = getPhenomSchoolOriginalAnswer(rule, record);
  if (!originalAnswer) return record;
  const input = rule.$input;
  const sendMessage = options.sendToBackground ?? sendToBackground;
  let currentStage = "prepare";
  let failedStage = "";
  try {
    let probeError;
    let clearError;
    const prepareResponse = await runStageWithTimeout("prepare", getStageTimeout("prepare", options.stageTimeouts), () => sendMessage({
      name: "preparePhenomSchoolCapture",
      body: {
        expectedValue: originalAnswer
      }
    }), attempt.controller.signal);
    checkpoint();
    if (!isCurrentAttempt(rule, attemptVersion)) return record;
    const captureId = typeof prepareResponse?.captureId === "string" ? prepareResponse.captureId : "";
    if (!captureId.trim()) {
      logSchoolFallback(recordIndex, currentStage, "invalid_capture_id");
      return record;
    }
    let isCaptureReady = false;
    let isAttemptCurrent = true;
    try {
      currentStage = "probe";
      await runStageWithTimeout("probe", getStageTimeout("probe", options.stageTimeouts), signal => options.typeProbe(input, originalAnswer, signal), attempt.controller.signal);
      checkpoint();
      if (!isCurrentAttempt(rule, attemptVersion)) isAttemptCurrent = false;
      currentStage = "wait";
      if (isAttemptCurrent) {
        const waitResponse = await runStageWithTimeout("wait", getStageTimeout("wait", options.stageTimeouts), () => sendMessage({
          name: "waitForPhenomSchoolCapture",
          body: {
            captureId
          }
        }), attempt.controller.signal);
        checkpoint();
        isCaptureReady = (isAttemptCurrent = isCurrentAttempt(rule, attemptVersion)) && waitResponse?.ready === true;
      }
    } catch (error) {
      failedStage = currentStage;
      probeError = error;
    } finally {
      if (isAttemptCurrent = isCurrentAttempt(rule, attemptVersion)) try {
        currentStage = "clear";
        await runStageWithTimeout("clear", getStageTimeout("clear", options.stageTimeouts), signal => {
          if (isCurrentAttempt(rule, attemptVersion)) return options.clearProbe(input, signal);
        }, attempt.controller.signal, false);
      } catch (error) {
        clearError = error;
      }
      isAttemptCurrent = isCurrentAttempt(rule, attemptVersion);
    }
    if (probeError instanceof CancelledError || probeError instanceof SkippedError) throw probeError;
    if (clearError instanceof CancelledError || clearError instanceof SkippedError) throw clearError;
    checkpoint();
    if (!isAttemptCurrent) return record;
    if (probeError) throw probeError;
    if (clearError) {
      logSchoolFallback(recordIndex, "clear", clearError instanceof PhenomEducationStageTimeoutError ? "stage_timeout" : "clear_failed");
      return record;
    }
    if (!isCaptureReady) {
      logSchoolFallback(recordIndex, "wait", "capture_not_ready");
      return record;
    }
    currentStage = "resolve";
    const resolution = await runStageWithTimeout("resolve", getStageTimeout("resolve", options.stageTimeouts), () => sendMessage({
      name: "resolveCapturedPhenomSchool",
      body: {
        captureId
      }
    }), attempt.controller.signal);
    checkpoint();
    if (!isCurrentAttempt(rule, attemptVersion) || resolution === null) return record;
    if (!isValidSchoolResolution(resolution)) {
      logSchoolFallback(recordIndex, "resolve", "malformed_resolution");
      return record;
    }
    if (!isCurrentAttempt(rule, attemptVersion)) return record;
    return applyPhenomSchoolResolution(rule, record, resolution);
  } catch (error) {
    if (error instanceof CancelledError || error instanceof SkippedError) throw error;
    if (!isCurrentAttempt(rule, attemptVersion)) return record;
    logSchoolFallback(recordIndex, failedStage || currentStage, error instanceof PhenomEducationStageTimeoutError ? "stage_timeout" : "stage_failed");
    return record;
  }
}
