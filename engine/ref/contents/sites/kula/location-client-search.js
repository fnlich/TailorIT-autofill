var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "classifyKulaLocationField", () => classifyKulaLocationField),
  parcelHelpers.export(exports, "getKulaLocationOriginal", () => getKulaLocationOriginal),
  parcelHelpers.export(exports, "resolveKulaLocationField", () => resolveKulaLocationField);
var _clientSearchExecution = require("../client-search-execution"),
  _cancellation = require("~contents/methods/cancellation");
function classifyKulaLocationField(rule) {
  let input = rule.$input;
  if (input?.tagName !== "INPUT") return null;
  let inputName = input.getAttribute("name") || input.id;
  return "info.address" === inputName ? "address" : null
}
function getKulaLocationOriginal(answerRecord) {
  for (let key of ["rawAddress", "Raw Address", "Address", "address", "Home Address"]) {
    let values = Array.isArray(answerRecord[key]) ? answerRecord[key] : [answerRecord[key]];
    for (let value of values) if ("string" == typeof value && value.trim()) return value.trim()
  }
  return ""
}
function getLocationQuestion(_fieldType) {
  return "What city do you live in?"
}
let normalizeSearchText = text => text.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
async function resolveKulaLocationField(input, answerRecord, fieldType, deps) {
  let rounds = 0,
    hasSearched = false,
    isInputChanged = false,
    fail = reason => (hasSearched && !isInputChanged && deps.clearSearch(input),
      { success: false, failureReason: reason, rounds: rounds }),
    originalAnswer = getKulaLocationOriginal(answerRecord);
  if (!originalAnswer) return fail("missing-original-answer");
  let request = {
      source: "kula",
      field_type: "location",
      question: getLocationQuestion(fieldType),
      original_answer: originalAnswer
    },
    resolveSessionId = "",
    currentSearchInput = "",
    seenQueries = new Set,
    seenRoundIds = new Set,
    options = [];
  try {
    for (let i = 0; i <= 5; i++) {
      (0, _cancellation.checkpoint)();
      let execution = await (0, _clientSearchExecution.requestClientSearchWithExecution)(request, {
        requestStep: deps.requestStep,
        readCurrentCandidates: deps.readCurrentCandidates
          ? async() => {
            let readResult = await deps.readCurrentCandidates(input, currentSearchInput);
            return "permanent-error" === readResult.status && input.value !== currentSearchInput && (isInputChanged = true),
              readResult
          }
          : undefined
      });
      request = execution.request,
        "options" in request && (options = request.options);
      let response = execution.response;
      if ((0, _cancellation.checkpoint)(),
        "REQUEST_SEARCH" === response.action) {
        if (5 === rounds) return fail("round-limit");
        if (!response.resolve_session_id?.trim() || resolveSessionId && resolveSessionId !== response.resolve_session_id) return fail("invalid-session");
        let normalizedQuery = normalizeSearchText(response.search_input);
        if (!normalizedQuery
          || !response.round_id?.trim()
          || seenQueries.has(normalizedQuery)
          || seenRoundIds.has(response.round_id)) return fail("repeated-search");
        resolveSessionId = response.resolve_session_id,
          seenQueries.add(normalizedQuery),
          seenRoundIds.add(response.round_id),
          hasSearched = true,
          currentSearchInput = response.search_input;
        let captureResult = await deps.captureCandidates(input, currentSearchInput);
        if ((0, _cancellation.checkpoint)(),
          rounds++,
          "failed" === captureResult.status) return fail("search-failed");
        options = captureResult.candidates.slice(0, 25),
          request = (0, _clientSearchExecution.executionRequest)(
            resolveSessionId,
            response.round_id,
            { ...captureResult, candidates: options }
          )
      } else {
        if ("SELECT_OPTIONS" !== response.action)
          return fail("RETURN_EMPTY" === response.action ? "empty" : "retryable-failure");
        if (!rounds || 1 !== response.selected_values.length) return fail("invalid-selection");
        let matchedOptions = options.filter(option => option.text === response.selected_values[0]);
        if (1 !== matchedOptions.length) return fail("invalid-selection");
        let selectedOption = matchedOptions[0];
        if (!await deps.commitCandidate(input, selectedOption)) return fail("commit-failed");
        return { success: true, selected: selectedOption, rounds: rounds }
      }
    }
    return fail("round-limit")
  } catch (error) {
    if (error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError)
      throw hasSearched && !isInputChanged && deps.clearSearch(input), error;
    return fail("client-search-failed")
  }
}
