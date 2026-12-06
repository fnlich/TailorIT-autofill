var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getRipplehireLocationClientSearchSurface",
    () => getRipplehireLocationClientSearchSurface
  ),
  parcelHelpers.export(
    exports,
    "isRipplehireLocationClientSearchRule",
    () => isRipplehireLocationClientSearchRule
  ),
  parcelHelpers.export(
    exports,
    "getRipplehireLocationOriginalAnswer",
    () => getRipplehireLocationOriginalAnswer
  ),
  parcelHelpers.export(
    exports,
    "resolveRipplehireLocationClientSearch",
    () => resolveRipplehireLocationClientSearch
  );
var _autofillClientSearch = require("~api/autofill-client-search"),
  _cancellation = require("~contents/methods/cancellation"),
  _profileLocationOriginalAnswer = require("~contents/sites/profile-location-original-answer"),
  _enums = require("~core/enums");
let MAX_ROUNDS = 5,
  MAX_CANDIDATES = 25,
  MAX_ID_LENGTH = 128,
  MAX_SEARCH_INPUT_LENGTH = 256,
  MAX_VALUE_LENGTH = 256,
  MAX_TEXT_LENGTH = 512,
  CLEAR_TIMEOUT_MS = 250;
function emitDiagnostic(adapter, diagnostic) {
  try {
    adapter.onDiagnostic?.({ ...diagnostic })
  } catch {}
}
function getCandidateCount(candidates) {
  try {
    return Array.isArray(candidates) ? Math.min(MAX_CANDIDATES, Math.max(0, candidates.length)) : 0
  } catch {
    return 0
  }
}
function isInterruptionError(error) {
  return error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError
}
function isElementVisible(element) {
  if (element.hidden) return false;
  let checkVisibility = element.checkVisibility;
  if ("function" == typeof checkVisibility) try {
    return checkVisibility.call(element)
  } catch {
    return false
  }
  return null !== element.offsetParent || "function" == typeof element.getClientRects && element.getClientRects().length > 0
}
function getRipplehireLocationClientSearchSurface(input) {
  return input.matches("#indiaLocation[name=indiaLocation]")
    ? "bootstrap-typeahead"
    : input.matches("#currentLocation[name=currentLocation].pac-target-input") ? "google-places" : null
}
function isRipplehireLocationClientSearchRule(rule) {
  try {
    if (rule.type !== _enums.FIELD_TYPE.TEXT || "City" !== rule.label && "Current Location" !== rule.label) return false;
    let input = rule.$input;
    return true === input.isConnected
      && false === input.disabled
      && !input.matches(":disabled")
      && null !== getRipplehireLocationClientSearchSurface(input)
      && isElementVisible(input)
  } catch {
    return false
  }
}
function getRipplehireLocationOriginalAnswer(answer, regularAnswer) {
  let profileAnswer = (0,
    _profileLocationOriginalAnswer.getProfileLocationOriginalAnswer)(answer);
  if (profileAnswer.value) return profileAnswer;
  if ("string" == typeof regularAnswer) {
    let trimmedAnswer = regularAnswer.trim();
    if (trimmedAnswer) return { value: trimmedAnswer, source: "regular-answer" }
  }
  return { value: "", source: "missing" }
}
function normalizeSearchInput(text) {
  return text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase()
}
function readOwnDataProperty(target, key, requireEnumerable = true) {
  if ("object" != typeof target || null === target) return { ok: false };
  try {
    let descriptor = Object.getOwnPropertyDescriptor(target, key);
    if (!descriptor
      || requireEnumerable && true !== descriptor.enumerable
      || !Object.prototype.hasOwnProperty.call(descriptor, "value"))
      return { ok: false };
    return { ok: true, value: descriptor.value }
  } catch {
    return { ok: false }
  }
}
function readBoundedString(source, key, maxLength) {
  let property = readOwnDataProperty(source, key);
  return property.ok && "string" == typeof property.value && property.value.trim() && !(property.value.length > maxLength)
    ? property.value
    : null
}
function readCandidateString(source, key, maxLength) {
  return readBoundedString(source, key, maxLength)
}
function parseCandidate(candidate) {
  if ("object" != typeof candidate || null === candidate) return null;
  let candidateKey = readCandidateString(candidate, "candidate_key", MAX_ID_LENGTH),
    candidateValue = readCandidateString(candidate, "value", MAX_VALUE_LENGTH),
    candidateText = readCandidateString(candidate, "text", MAX_TEXT_LENGTH);
  return candidateKey && candidateValue && candidateText
    ? { candidate_key: candidateKey, value: candidateValue, text: candidateText }
    : null
}
function readArrayItems(list, maxLength) {
  try {
    if (!Array.isArray(list)) return { ok: false, reason: "invalid" }
  } catch {
    return { ok: false, reason: "invalid" }
  }
  let lengthProperty = readOwnDataProperty(list, "length", false);
  if (!lengthProperty.ok
    || "number" != typeof lengthProperty.value
    || !Number.isSafeInteger(lengthProperty.value)
    || lengthProperty.value < 0)
    return { ok: false, reason: "invalid" };
  if (lengthProperty.value > maxLength) return { ok: false, reason: "too-long" };
  let items = [];
  for (let i = 0; i < lengthProperty.value; i += 1) {
    let itemProperty = readOwnDataProperty(list, String(i));
    if (!itemProperty.ok) return { ok: false, reason: "invalid" };
    items.push(itemProperty.value)
  }
  return { ok: true, candidates: items }
}
function readAction(response) {
  let actionProperty = readOwnDataProperty(response, "action");
  return actionProperty.ok && "string" == typeof actionProperty.value ? actionProperty.value : null
}
function readSelectedValue(response) {
  let selectedValuesProperty = readOwnDataProperty(response, "selected_values");
  if (!selectedValuesProperty.ok) return null;
  let selectedValues = readArrayItems(selectedValuesProperty.value, 1);
  if (!selectedValues.ok || 1 !== selectedValues.candidates.length) return null;
  let selectedValue = selectedValues.candidates[0];
  return "string" == typeof selectedValue && selectedValue.trim() ? selectedValue : null
}
function parseCaptureResult(captureResult) {
  let keys;
  if ("object" != typeof captureResult || null === captureResult) return { ok: false };
  try {
    keys = Reflect.ownKeys(captureResult)
  } catch {
    return { ok: false }
  }
  if (2 !== keys.length || !keys.includes("status") || !keys.includes("candidates")) return { ok: false };
  let statusProperty = readOwnDataProperty(captureResult, "status"),
    candidatesProperty = readOwnDataProperty(captureResult, "candidates");
  return statusProperty.ok
    && candidatesProperty.ok
    && ("ready" === statusProperty.value || "no-results" === statusProperty.value || "failed" === statusProperty.value)
    ? {
      ok: true,
      status: statusProperty.value,
      candidates: candidatesProperty.value
    }
    : { ok: false }
}
function cloneStepRequest(request) {
  return "options" in request
    ? { ...request, options: request.options.map(option => ({ ...option })) }
    : {
      source: request.source,
      field_type: request.field_type,
      question: request.question,
      original_answer: request.original_answer
    }
}
async function clearTemporaryValueSafely(input, originalValue, clearTemporaryValue) {
  await new Promise(resolve => {
    let abortController = new AbortController,
      isDone = false,
      finish = () => {
        isDone || (isDone = true, clearTimeout(timeoutId), resolve())
      },
      timeoutId = setTimeout(() => {
        abortController.abort(), finish()
      }, CLEAR_TIMEOUT_MS);
    Promise
      .resolve()
      .then(() => clearTemporaryValue(input, originalValue, abortController.signal))
      .catch(() => undefined)
      .finally(finish)
  })
}
function readInputValue(input) {
  try {
    let value = input.value;
    return "string" == typeof value ? value : ""
  } catch {
    return ""
  }
}
async function resolveRipplehireLocationClientSearch(input, originalAnswer, adapter) {
  let rounds = [],
    originalInputValue = readInputValue(input),
    trimmedAnswer = "string" == typeof originalAnswer ? originalAnswer.trim() : "",
    hasCleared = false,
    hasTemporaryValue = false,
    cleanupTemporaryValue = async() => {
      hasTemporaryValue
        && !hasCleared
        && (hasCleared = true,
          await clearTemporaryValueSafely(input, originalInputValue, adapter.clearTemporaryValue))
    },
    fail = async failureReason => (emitDiagnostic(
      adapter,
      { stage: "failed", roundCount: rounds.length, failureReason: failureReason }
    ),
      await cleanupTemporaryValue(),
      { success: false, rounds: rounds, failureReason: failureReason });
  if (!trimmedAnswer) return fail("missing-original-answer");
  let resolveSessionId = "",
    stepRequest = {
      source: "ripplehire",
      field_type: "location",
      question: (0, _autofillClientSearch.getAutofillClientSearchQuestion)("location"),
      original_answer: trimmedAnswer
    },
    seenRoundIds = new Set,
    seenSearchInputs = new Set,
    lastRound = null,
    totalCandidateCount = 0;
  for (;;) {
    let response;
    try {
      (0, _cancellation.checkpoint)()
    } catch (error) {
      throw isInterruptionError(error) && await cleanupTemporaryValue(),
        error
    }
    try {
      (0, _cancellation.checkpoint)(),
        emitDiagnostic(adapter, {
          stage: "request",
          requestKind: 0 === rounds.length ? "start" : "continuation",
          roundCount: rounds.length
        }),
        response = await adapter.requestStep(cloneStepRequest(stepRequest)),
        (0, _cancellation.checkpoint)()
    } catch (error) {
      if (isInterruptionError(error)) throw await cleanupTemporaryValue(), error;
      return fail("request-error")
    }
    let action = readAction(response);
    if (!action) return fail("invalid-response");
    if (emitDiagnostic(adapter, { stage: "response", action: action, roundCount: rounds.length }),
      "REQUEST_SEARCH" === action) {
      let captureResult;
      if (rounds.length >= MAX_ROUNDS) return fail("round-limit");
      let sessionId = readBoundedString(response, "resolve_session_id", MAX_ID_LENGTH),
        roundId = readBoundedString(response, "round_id", MAX_ID_LENGTH),
        searchInput = readBoundedString(response, "search_input", MAX_SEARCH_INPUT_LENGTH);
      if (!sessionId || !roundId || !searchInput) return fail("invalid-response");
      let normalizedSearchInput = normalizeSearchInput(searchInput);
      if (!normalizedSearchInput) return fail("invalid-search-request");
      if (resolveSessionId && resolveSessionId !== sessionId) return fail("changed-resolve-session-id");
      if (seenRoundIds.has(roundId) || seenSearchInputs.has(normalizedSearchInput)) return fail("repeated-search");
      resolveSessionId = sessionId;
      try {
        (0, _cancellation.checkpoint)(),
          hasTemporaryValue = true,
          captureResult = await adapter.captureCandidates(input, searchInput),
          (0, _cancellation.checkpoint)()
      } catch (error) {
        if (isInterruptionError(error)) throw await cleanupTemporaryValue(), error;
        return fail("capture-error")
      }
      let parsedCapture = parseCaptureResult(captureResult);
      if (!parsedCapture.ok) return fail("invalid-capture-result");
      if (emitDiagnostic(adapter, {
        stage: "capture",
        status: parsedCapture.status,
        roundCount: rounds.length,
        candidateCount: getCandidateCount(parsedCapture.candidates)
      }),
        "failed" === parsedCapture.status)
        return fail("capture-failed");
      let remainingCandidates = MAX_CANDIDATES - totalCandidateCount,
        candidateList = readArrayItems(parsedCapture.candidates, remainingCandidates);
      if (false === candidateList.ok) return fail("too-long" === candidateList.reason ? "candidate-limit" : "invalid-candidates");
      if ("no-results" === parsedCapture.status && 0 !== candidateList.candidates.length) return fail("invalid-capture-result");
      let roundOptions = [],
        seenCandidateKeys = new Set,
        valueByText = new Map;
      for (let rawCandidate of candidateList.candidates) {
        let candidate = parseCandidate(rawCandidate);
        if (!candidate) return fail("invalid-candidate");
        if (seenCandidateKeys.has(candidate.candidate_key)) return fail("duplicate-candidate");
        let existingValue = valueByText.get(candidate.text);
        if (undefined !== existingValue && existingValue !== candidate.value) return fail("duplicate-candidate");
        seenCandidateKeys.add(candidate.candidate_key),
          valueByText.set(candidate.text, candidate.value),
          roundOptions.push(candidate)
      }
      lastRound = { round_id: roundId, search_input: searchInput, options: roundOptions },
        rounds.push(lastRound),
        seenRoundIds.add(roundId),
        seenSearchInputs.add(normalizedSearchInput),
        totalCandidateCount += roundOptions.length,
        stepRequest = {
          resolve_session_id: resolveSessionId,
          round_id: roundId,
          execution_status: "COMPLETED",
          options: roundOptions.map(option => ({ ...option }))
        },
        emitDiagnostic(adapter, {
          stage: "continuation",
          requestKind: "continuation",
          roundCount: rounds.length,
          candidateCount: roundOptions.length
        });
      continue
    }
    if ("SELECT_OPTIONS" === action) {
      let selectedText = readSelectedValue(response);
      if (!lastRound || null === selectedText) return fail("invalid-selection");
      let matchingOptions = lastRound.options.filter(option => option.text === selectedText);
      if (emitDiagnostic(adapter, {
        stage: "selection",
        roundCount: rounds.length,
        matchCount: matchingOptions.length
      }),
        0 === matchingOptions.length || 1 !== new Set(matchingOptions.map(option => option.value)).size)
        return fail("invalid-selection");
      let selectedOption = { ...matchingOptions[0] };
      try {
        (0, _cancellation.checkpoint)();
        let isCommitted = await adapter.commitCandidate(input, selectedOption, lastRound.search_input);
        if ((0, _cancellation.checkpoint)(),
          emitDiagnostic(adapter, { stage: "commit", roundCount: rounds.length, committed: isCommitted }),
          !isCommitted)
          return fail("commit-failed")
      } catch (error) {
        if (isInterruptionError(error)) throw await cleanupTemporaryValue(), error;
        return fail("commit-error")
      }
      return (0, _cancellation.checkpoint)(),
        { success: true, rounds: rounds, selected: selectedOption }
    }
    if ("RETURN_EMPTY" === action) return fail("empty");
    if ("RETRYABLE_FAILURE" === action) return fail("retryable-failure");
    return fail("invalid-response")
  }
}
