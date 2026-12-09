import { getAutofillClientSearchQuestion } from "../../api/autofill-client-search";
import { CancelledError, SkippedError, checkpoint } from "../../fill/methods/cancellation";
import { getProfileLocationOriginalAnswer } from "../profile-location-original-answer";
import { FIELD_TYPE } from "../../constants/core-enums";
import { MAX_TEXT_LENGTH, MAX_SEARCH_INPUT_LENGTH, MAX_VALUE_LENGTH, MAX_ID_LENGTH } from "../../constants/api";
import { CLEAR_TIMEOUT_MS } from "../../constants/sites/ripplehire";
import { MAX_CANDIDATES, MAX_ROUNDS } from "../../constants/sites/shared";
function emitDiagnostic(adapter, diagnostic) {
  try {
    adapter.onDiagnostic?.({
      ...diagnostic
    });
  } catch {}
}
function getCandidateCount(candidates) {
  try {
    return Array.isArray(candidates) ? Math.min(MAX_CANDIDATES, Math.max(0, candidates.length)) : 0;
  } catch {
    return 0;
  }
}
function isInterruptionError(error) {
  return error instanceof CancelledError || error instanceof SkippedError;
}
function isElementVisible(element) {
  if (element.hidden) return false;
  const checkVisibility = element.checkVisibility;
  if (typeof checkVisibility === "function") try {
    return checkVisibility.call(element);
  } catch {
    return false;
  }
  return element.offsetParent !== null || typeof element.getClientRects === "function" && element.getClientRects().length > 0;
}
export function getRipplehireLocationClientSearchSurface(input) {
  return input.matches("#indiaLocation[name=indiaLocation]") ? "bootstrap-typeahead" : input.matches("#currentLocation[name=currentLocation].pac-target-input") ? "google-places" : null;
}
export function isRipplehireLocationClientSearchRule(rule) {
  try {
    if (rule.type !== FIELD_TYPE.TEXT || rule.label !== "City" && rule.label !== "Current Location") return false;
    const input = rule.$input;
    return input.isConnected === true && input.disabled === false && !input.matches(":disabled") && getRipplehireLocationClientSearchSurface(input) !== null && isElementVisible(input);
  } catch {
    return false;
  }
}
export function getRipplehireLocationOriginalAnswer(answer, regularAnswer) {
  const profileAnswer = getProfileLocationOriginalAnswer(answer);
  if (profileAnswer.value) return profileAnswer;
  if (typeof regularAnswer === "string") {
    const trimmedAnswer = regularAnswer.trim();
    if (trimmedAnswer) return {
      value: trimmedAnswer,
      source: "regular-answer"
    };
  }
  return {
    value: "",
    source: "missing"
  };
}
function normalizeSearchInput(text) {
  return text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
}
function readOwnDataProperty(target, key, requireEnumerable = true) {
  if (typeof target !== "object" || target === null) return {
    ok: false
  };
  try {
    const descriptor = Object.getOwnPropertyDescriptor(target, key);
    if (!descriptor || requireEnumerable && descriptor.enumerable !== true || !Object.prototype.hasOwnProperty.call(descriptor, "value")) return {
      ok: false
    };
    return {
      ok: true,
      value: descriptor.value
    };
  } catch {
    return {
      ok: false
    };
  }
}
function readBoundedString(source, key, maxLength) {
  const property = readOwnDataProperty(source, key);
  return property.ok && typeof property.value === "string" && property.value.trim() && !(property.value.length > maxLength) ? property.value : null;
}
function readCandidateString(source, key, maxLength) {
  return readBoundedString(source, key, maxLength);
}
function parseCandidate(candidate) {
  if (typeof candidate !== "object" || candidate === null) return null;
  const candidateKey = readCandidateString(candidate, "candidate_key", MAX_ID_LENGTH);
  const candidateValue = readCandidateString(candidate, "value", MAX_VALUE_LENGTH);
  const candidateText = readCandidateString(candidate, "text", MAX_TEXT_LENGTH);
  return candidateKey && candidateValue && candidateText ? {
    candidate_key: candidateKey,
    value: candidateValue,
    text: candidateText
  } : null;
}
function readArrayItems(list, maxLength) {
  try {
    if (!Array.isArray(list)) return {
      ok: false,
      reason: "invalid"
    };
  } catch {
    return {
      ok: false,
      reason: "invalid"
    };
  }
  const lengthProperty = readOwnDataProperty(list, "length", false);
  if (!lengthProperty.ok || typeof lengthProperty.value !== "number" || !Number.isSafeInteger(lengthProperty.value) || lengthProperty.value < 0) return {
    ok: false,
    reason: "invalid"
  };
  if (lengthProperty.value > maxLength) return {
    ok: false,
    reason: "too-long"
  };
  const items = [];
  for (let i = 0; i < lengthProperty.value; i += 1) {
    const itemProperty = readOwnDataProperty(list, String(i));
    if (!itemProperty.ok) return {
      ok: false,
      reason: "invalid"
    };
    items.push(itemProperty.value);
  }
  return {
    ok: true,
    candidates: items
  };
}
function readAction(response) {
  const actionProperty = readOwnDataProperty(response, "action");
  return actionProperty.ok && typeof actionProperty.value === "string" ? actionProperty.value : null;
}
function readSelectedValue(response) {
  const selectedValuesProperty = readOwnDataProperty(response, "selected_values");
  if (!selectedValuesProperty.ok) return null;
  const selectedValues = readArrayItems(selectedValuesProperty.value, 1);
  if (!selectedValues.ok || selectedValues.candidates.length !== 1) return null;
  const selectedValue = selectedValues.candidates[0];
  return typeof selectedValue === "string" && selectedValue.trim() ? selectedValue : null;
}
function parseCaptureResult(captureResult) {
  let keys;
  if (typeof captureResult !== "object" || captureResult === null) return {
    ok: false
  };
  try {
    keys = Reflect.ownKeys(captureResult);
  } catch {
    return {
      ok: false
    };
  }
  if (keys.length !== 2 || !keys.includes("status") || !keys.includes("candidates")) return {
    ok: false
  };
  const statusProperty = readOwnDataProperty(captureResult, "status");
  const candidatesProperty = readOwnDataProperty(captureResult, "candidates");
  return statusProperty.ok && candidatesProperty.ok && (statusProperty.value === "ready" || statusProperty.value === "no-results" || statusProperty.value === "failed") ? {
    ok: true,
    status: statusProperty.value,
    candidates: candidatesProperty.value
  } : {
    ok: false
  };
}
function cloneStepRequest(request) {
  return "options" in request ? {
    ...request,
    options: request.options.map(option => ({
      ...option
    }))
  } : {
    source: request.source,
    field_type: request.field_type,
    question: request.question,
    original_answer: request.original_answer
  };
}
async function clearTemporaryValueSafely(input, originalValue, clearTemporaryValue) {
  await new Promise(resolve => {
    const abortController = new AbortController();
    let isDone = false;
    const finish = () => {
      if (!isDone) {
        isDone = true;
        clearTimeout(timeoutId);
        resolve();
      }
    };
    const timeoutId = setTimeout(() => {
      abortController.abort();
      finish();
    }, CLEAR_TIMEOUT_MS);
    Promise.resolve().then(() => clearTemporaryValue(input, originalValue, abortController.signal)).catch(() => undefined).finally(finish);
  });
}
function readInputValue(input) {
  try {
    const value = input.value;
    return typeof value === "string" ? value : "";
  } catch {
    return "";
  }
}
export async function resolveRipplehireLocationClientSearch(input, originalAnswer, adapter) {
  const rounds = [];
  const originalInputValue = readInputValue(input);
  const trimmedAnswer = typeof originalAnswer === "string" ? originalAnswer.trim() : "";
  let hasCleared = false;
  let hasTemporaryValue = false;
  const cleanupTemporaryValue = async () => {
    if (hasTemporaryValue && !hasCleared) {
      hasCleared = true;
      await clearTemporaryValueSafely(input, originalInputValue, adapter.clearTemporaryValue);
    }
  };
  const fail = async failureReason => {
    emitDiagnostic(adapter, {
      stage: "failed",
      roundCount: rounds.length,
      failureReason
    });
    await cleanupTemporaryValue();
    return {
      success: false,
      rounds,
      failureReason
    };
  };
  if (!trimmedAnswer) return fail("missing-original-answer");
  let resolveSessionId = "";
  let stepRequest = {
    source: "ripplehire",
    field_type: "location",
    question: getAutofillClientSearchQuestion("location"),
    original_answer: trimmedAnswer
  };
  const seenRoundIds = new Set();
  const seenSearchInputs = new Set();
  let lastRound = null;
  let totalCandidateCount = 0;
  for (;;) {
    let response;
    try {
      checkpoint();
    } catch (error) {
      if (isInterruptionError(error)) await cleanupTemporaryValue();
      throw error;
    }
    try {
      checkpoint();
      emitDiagnostic(adapter, {
        stage: "request",
        requestKind: rounds.length === 0 ? "start" : "continuation",
        roundCount: rounds.length
      });
      response = await adapter.requestStep(cloneStepRequest(stepRequest));
      checkpoint();
    } catch (error) {
      if (isInterruptionError(error)) {
        await cleanupTemporaryValue();
        throw error;
      }
      return fail("request-error");
    }
    const action = readAction(response);
    if (!action) return fail("invalid-response");
    emitDiagnostic(adapter, {
      stage: "response",
      action,
      roundCount: rounds.length
    });
    if (action === "REQUEST_SEARCH") {
      let captureResult;
      if (rounds.length >= MAX_ROUNDS) return fail("round-limit");
      const sessionId = readBoundedString(response, "resolve_session_id", MAX_ID_LENGTH);
      const roundId = readBoundedString(response, "round_id", MAX_ID_LENGTH);
      const searchInput = readBoundedString(response, "search_input", MAX_SEARCH_INPUT_LENGTH);
      if (!sessionId || !roundId || !searchInput) return fail("invalid-response");
      const normalizedSearchInput = normalizeSearchInput(searchInput);
      if (!normalizedSearchInput) return fail("invalid-search-request");
      if (resolveSessionId && resolveSessionId !== sessionId) return fail("changed-resolve-session-id");
      if (seenRoundIds.has(roundId) || seenSearchInputs.has(normalizedSearchInput)) return fail("repeated-search");
      resolveSessionId = sessionId;
      try {
        checkpoint();
        hasTemporaryValue = true;
        captureResult = await adapter.captureCandidates(input, searchInput);
        checkpoint();
      } catch (error) {
        if (isInterruptionError(error)) {
          await cleanupTemporaryValue();
          throw error;
        }
        return fail("capture-error");
      }
      const parsedCapture = parseCaptureResult(captureResult);
      if (!parsedCapture.ok) return fail("invalid-capture-result");
      emitDiagnostic(adapter, {
        stage: "capture",
        status: parsedCapture.status,
        roundCount: rounds.length,
        candidateCount: getCandidateCount(parsedCapture.candidates)
      });
      if (parsedCapture.status === "failed") return fail("capture-failed");
      const remainingCandidates = MAX_CANDIDATES - totalCandidateCount;
      const candidateList = readArrayItems(parsedCapture.candidates, remainingCandidates);
      if (candidateList.ok === false) return fail(candidateList.reason === "too-long" ? "candidate-limit" : "invalid-candidates");
      if (parsedCapture.status === "no-results" && candidateList.candidates.length !== 0) return fail("invalid-capture-result");
      const roundOptions = [];
      const seenCandidateKeys = new Set();
      const valueByText = new Map();
      for (const rawCandidate of candidateList.candidates) {
        const candidate = parseCandidate(rawCandidate);
        if (!candidate) return fail("invalid-candidate");
        if (seenCandidateKeys.has(candidate.candidate_key)) return fail("duplicate-candidate");
        const existingValue = valueByText.get(candidate.text);
        if (existingValue !== undefined && existingValue !== candidate.value) return fail("duplicate-candidate");
        seenCandidateKeys.add(candidate.candidate_key);
        valueByText.set(candidate.text, candidate.value);
        roundOptions.push(candidate);
      }
      lastRound = {
        round_id: roundId,
        search_input: searchInput,
        options: roundOptions
      };
      rounds.push(lastRound);
      seenRoundIds.add(roundId);
      seenSearchInputs.add(normalizedSearchInput);
      totalCandidateCount += roundOptions.length;
      stepRequest = ({
        resolve_session_id: resolveSessionId,
        round_id: roundId,
        execution_status: "COMPLETED",
        options: roundOptions.map(option => ({
          ...option
        }))
      } as any);
      emitDiagnostic(adapter, {
        stage: "continuation",
        requestKind: "continuation",
        roundCount: rounds.length,
        candidateCount: roundOptions.length
      });
      continue;
    }
    if (action === "SELECT_OPTIONS") {
      const selectedText = readSelectedValue(response);
      if (!lastRound || selectedText === null) return fail("invalid-selection");
      const matchingOptions = lastRound.options.filter(option => option.text === selectedText);
      emitDiagnostic(adapter, {
        stage: "selection",
        roundCount: rounds.length,
        matchCount: matchingOptions.length
      });
      if (matchingOptions.length === 0 || new Set(matchingOptions.map(option => option.value)).size !== 1) return fail("invalid-selection");
      const selectedOption = {
        ...matchingOptions[0]
      };
      try {
        checkpoint();
        const isCommitted = await adapter.commitCandidate(input, selectedOption, lastRound.search_input);
        checkpoint();
        emitDiagnostic(adapter, {
          stage: "commit",
          roundCount: rounds.length,
          committed: isCommitted
        });
        if (!isCommitted) return fail("commit-failed");
      } catch (error) {
        if (isInterruptionError(error)) {
          await cleanupTemporaryValue();
          throw error;
        }
        return fail("commit-error");
      }
      checkpoint();
      return {
        success: true,
        rounds,
        selected: selectedOption
      };
    }
    if (action === "RETURN_EMPTY") return fail("empty");
    if (action === "RETRYABLE_FAILURE") return fail("retryable-failure");
    return fail("invalid-response");
  }
}
