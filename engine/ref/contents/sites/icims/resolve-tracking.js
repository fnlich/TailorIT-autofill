var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "buildIcimsClientSearchTrackingData",
    () => buildIcimsClientSearchTrackingData
  );
let MAX_ROUNDS = 5,
  MAX_ACTIONS = MAX_ROUNDS + 1,
  MAX_SEARCH_INPUT_LENGTH = 256,
  MAX_CANDIDATE_COUNT = 25,
  MAX_SELECTED_VALUE_LENGTH = 256,
  MAX_SELECTED_TEXT_LENGTH = 512,
  MAX_FAILURE_REASON_LENGTH = 512,
  ALLOWED_ACTIONS = new Set(["REQUEST_SEARCH", "SELECT_OPTIONS", "SELECT_OPTION", "RETURN_EMPTY", "RETRYABLE_FAILURE"]);
function sanitizeText(value, maxLength) {
  return "string" != typeof value ? "" : value.normalize("NFKC").trim().slice(0, maxLength)
}
function sanitizeCandidateCount(count) {
  return "number" == typeof count && Number.isFinite(count) ? Math.min(MAX_CANDIDATE_COUNT, Math.max(0, Math.floor(count))) : 0
}
function sanitizeRounds(rounds) {
  return Array.isArray(rounds)
    ? rounds
      .slice(0, MAX_ROUNDS)
      .map(round => {
        let searchInput = sanitizeText(round?.searchInput, MAX_SEARCH_INPUT_LENGTH);
        return searchInput ? {
          searchInput: searchInput,
          candidateCount: sanitizeCandidateCount(round?.candidateCount)
        } : null
      })
      .filter(entry => null !== entry)
    : []
}
function sanitizeActions(actions) {
  return Array.isArray(actions)
    ? actions.filter(action => "string" == typeof action && ALLOWED_ACTIONS.has(action)).slice(
      0,
      MAX_ACTIONS
    )
    : []
}
function sanitizeSelected(result, actions) {
  if (!result.success || !actions.includes("SELECT_OPTIONS") && !actions.includes("SELECT_OPTION")) return null;
  let value = sanitizeText(result.selected?.value, MAX_SELECTED_VALUE_LENGTH),
    text = sanitizeText(result.selected?.text, MAX_SELECTED_TEXT_LENGTH);
  return value && text ? { value: value, text: text } : null
}
function buildFieldTrace(result) {
  let actions = sanitizeActions(result.actions),
    selected = sanitizeSelected(result, actions),
    failureReason = result.success ? "" : sanitizeText(result.failureReason, MAX_FAILURE_REASON_LENGTH);
  return {
    fieldType: result.fieldType,
    executionMode: "CLIENT_SEARCH",
    originalAnswerPresent: true,
    attempted: true,
    success: true === result.success,
    rounds: sanitizeRounds(result.rounds),
    actions: actions,
    ...selected ? { selected: selected } : {},
    ...failureReason ? { failureReason: failureReason } : {}
  }
}
function buildIcimsClientSearchTrackingData(results) {
  if (!Array.isArray(results) || 0 === results.length) return {};
  let recordsByIndex = new Map;
  for (let result of results) {
    if (!result
      || !Number.isInteger(result.rowIndex)
      || result.rowIndex < 0
      || "school" !== result.fieldType && "major" !== result.fieldType)
      continue;
    let record = recordsByIndex.get(result.rowIndex) ?? { recordIndex: result.rowIndex };
    record[result.fieldType] = buildFieldTrace(result),
      recordsByIndex.set(result.rowIndex, record)
  }
  let records = Array.from(recordsByIndex.values()).sort((first, second) => first.recordIndex - second.recordIndex);
  return 0 === records.length ? {} : { resolveTrace: { education: records } }
}
