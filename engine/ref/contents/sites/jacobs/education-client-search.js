var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getJacobsEducationClientSearchFieldType",
    () => getJacobsEducationClientSearchFieldType
  ),
  parcelHelpers.export(
    exports,
    "getJacobsEducationClientSearchOriginalAnswer",
    () => getJacobsEducationClientSearchOriginalAnswer
  ),
  parcelHelpers.export(
    exports,
    "resolveJacobsEducationClientSearch",
    () => resolveJacobsEducationClientSearch
  );
var _autofillClientSearch = require("~api/autofill-client-search");
let MAX_SEARCH_ROUNDS = 5, MAX_CANDIDATES = 25;
function getJacobsEducationClientSearchFieldType(select) {
  if (!select
    || "select" !== String(select.tagName || "").toLowerCase()
    || !select.classList.contains("AutoCompleteField")
    || !select.classList.contains("select2-hidden-accessible"))
    return null;
  let schemaFieldId = select.closest(".fieldSpec")?.getAttribute("data-schema-field-id");
  return "2021" === schemaFieldId ? "school" : "2106" === schemaFieldId ? "major" : null
}
function pickFirstString(answer, keys) {
  for (let key of keys) {
    let values = Array.isArray(answer[key]) ? answer[key] : [answer[key]];
    for (let value of values) {
      if ("string" != typeof value) continue;
      let trimmedValue = value.trim();
      if (trimmedValue) return trimmedValue
    }
  }
  return ""
}
function getJacobsEducationClientSearchOriginalAnswer(answer, fieldType) {
  return pickFirstString(
    answer,
    "school" === fieldType ? ["rawSchool", "College/university name"] : ["rawMajor", "rawDegree"]
  )
}
function normalizeSearchInput(text) {
  return text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase()
}
function normalizeCandidates(candidates) {
  let seenKeys = new Set, normalizedCandidates = [];
  for (let candidate of candidates) {
    let candidateKey = String(candidate.candidate_key ?? "").trim(),
      value = String(candidate.value ?? "").trim(),
      text = String(candidate.text ?? "").replace(/\s+/g, " ").trim();
    if (!(!candidateKey || !value || !text || seenKeys.has(candidateKey))
      && (seenKeys.add(candidateKey),
        normalizedCandidates.push({ candidate_key: candidateKey, value: value, text: text }),
        normalizedCandidates.length === MAX_CANDIDATES))
      break
  }
  return normalizedCandidates
}
function findSelectedOption(rounds, selectedValues) {
  if (1 !== selectedValues.length) return null;
  let selectedText = String(selectedValues[0] ?? "").trim();
  if (!selectedText) return null;
  let matchingOptions = rounds.flatMap(round => round.options.filter(option => option.text === selectedText));
  return 1 !== matchingOptions.length ? null : matchingOptions[0]
}
async function resolveJacobsEducationClientSearch(selectElement, answer, fieldType, searchClient) {
  let originalAnswer = getJacobsEducationClientSearchOriginalAnswer(answer, fieldType),
    rounds = [];
  if (!originalAnswer) return { success: false, rounds: rounds, failureReason: "missing-original-answer" };
  let resolveSessionId = "",
    request = {
      source: "jacobs",
      field_type: fieldType,
      question: (0, _autofillClientSearch.getAutofillClientSearchQuestion)(fieldType),
      original_answer: originalAnswer
    };
  for (let attempt = 0; attempt <= MAX_SEARCH_ROUNDS; attempt += 1) {
    let step;
    try {
      step = await searchClient.requestStep(request)
    } catch {
      return { success: false, rounds: rounds, failureReason: "transport-error" }
    }
    if ("REQUEST_SEARCH" === step.action) {
      let captureResult;
      if (rounds.length >= MAX_SEARCH_ROUNDS) return { success: false, rounds: rounds, failureReason: "round-limit" };
      let sessionId = step.resolve_session_id.trim(),
        searchInput = step.search_input.trim(),
        normalizedSearchInput = normalizeSearchInput(searchInput);
      if (!sessionId
        || !step.round_id.trim()
        || !normalizedSearchInput
        || resolveSessionId && resolveSessionId !== sessionId
        || rounds.some(previousRound => previousRound.round_id === step.round_id
          || normalizeSearchInput(previousRound.search_input) === normalizedSearchInput))
        return { success: false, rounds: rounds, failureReason: "invalid-search-round" };
      try {
        captureResult = await searchClient.captureCandidates(selectElement, searchInput)
      } catch {
        return { success: false, rounds: rounds, failureReason: "candidate-capture-error" }
      }
      if ("failed" === captureResult.status)
        return { success: false, rounds: rounds, failureReason: "candidate-capture-error" };
      resolveSessionId = sessionId;
      let options = normalizeCandidates(captureResult.candidates),
        newRound = { round_id: step.round_id, search_input: searchInput, options: options };
      rounds.push(newRound),
        request = {
          resolve_session_id: resolveSessionId,
          round_id: newRound.round_id,
          execution_status: "COMPLETED",
          options: newRound.options.map(option => ({ ...option }))
        };
      continue
    }
    if ("SELECT_OPTIONS" === step.action) {
      let selectedOption = findSelectedOption(rounds, step.selected_values);
      if (!selectedOption) return { success: false, rounds: rounds, failureReason: "invalid-selection" };
      try {
        let isCommitted = await searchClient.commitCandidate(selectElement, selectedOption, selectedOption.text);
        return isCommitted
          ? { success: true, rounds: rounds, selected: selectedOption }
          : { success: false, rounds: rounds, failureReason: "exact-commit-failed" }
      } catch {
        return { success: false, rounds: rounds, failureReason: "candidate-commit-error" }
      }
    }
    return {
      success: false,
      rounds: rounds,
      failureReason: "RETURN_EMPTY" === step.action ? "return-empty" : "retryable-failure"
    }
  }
  return { success: false, rounds: rounds, failureReason: "round-limit" }
}
