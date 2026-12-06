var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "classifyKulaEducationField", () => classifyKulaEducationField),
  parcelHelpers.export(exports, "getKulaEducationOriginal", () => getKulaEducationOriginal),
  parcelHelpers.export(exports, "resolveKulaEducationField", () => resolveKulaEducationField);
var _clientSearchExecution = require("../client-search-execution"),
  _cancellation = require("~contents/methods/cancellation"),
  _autofillClientSearch = require("~api/autofill-client-search");
function classifyKulaEducationField(rule) {
  let input = rule.$input;
  if (input?.tagName !== "INPUT" || !input.closest?.('[data-test-id="education"]')) return null;
  let inputName = input.getAttribute("name") || input.id;
  return /^profile\.education\[\d+\]\.degree$/.test(inputName)
    ? "degree"
    : /^profile\.education\[\d+\]\.discipline$/.test(inputName) ? "major" : null
}
function getKulaEducationOriginal(answerRecord, fieldType) {
  let answerKeys = "degree" === fieldType
    ? ["rawDegree", "Raw Degree", "Degree"]
    : ["rawMajor", "Raw Major", "Discipline", "Study", "Major", "rawDegree", "Raw Degree"];
  for (let key of answerKeys) {
    let values = Array.isArray(answerRecord[key]) ? answerRecord[key] : [answerRecord[key]];
    for (let value of values) if ("string" == typeof value && value.trim()) return value.trim()
  }
  return ""
}
let normalizeSearchText = text => text.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
async function resolveKulaEducationField(input, answerRecord, fieldType, deps) {
  let rounds = 0,
    hasSearched = false,
    isInputChanged = false,
    fail = reason => (hasSearched && !isInputChanged && deps.clearSearch(input),
      { success: false, failureReason: reason, rounds: rounds }),
    originalAnswer = getKulaEducationOriginal(answerRecord, fieldType);
  if (!originalAnswer) return fail("missing-original-answer");
  let request = {
      source: "kula",
      field_type: fieldType,
      question: (0, _autofillClientSearch.getAutofillClientSearchQuestion)(fieldType),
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
