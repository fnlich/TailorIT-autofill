import { MAX_SEARCH_INPUT_LENGTH } from "../../constants/api";
import { MAX_ACTIONS, MAX_CANDIDATE_COUNT, MAX_SELECTED_VALUE_LENGTH, MAX_SELECTED_TEXT_LENGTH, MAX_FAILURE_REASON_LENGTH, ALLOWED_ACTIONS } from "../../constants/sites/icims";
import { MAX_ROUNDS } from "../../constants/sites/shared";
function sanitizeText(value, maxLength) {
  return typeof value !== "string" ? "" : value.normalize("NFKC").trim().slice(0, maxLength);
}
function sanitizeCandidateCount(count) {
  return typeof count === "number" && Number.isFinite(count) ? Math.min(MAX_CANDIDATE_COUNT, Math.max(0, Math.floor(count))) : 0;
}
function sanitizeRounds(rounds) {
  return Array.isArray(rounds) ? rounds.slice(0, MAX_ROUNDS).map(round => {
    const searchInput = sanitizeText(round?.searchInput, MAX_SEARCH_INPUT_LENGTH);
    return searchInput ? {
      searchInput,
      candidateCount: sanitizeCandidateCount(round?.candidateCount)
    } : null;
  }).filter(entry => entry !== null) : [];
}
function sanitizeActions(actions) {
  return Array.isArray(actions) ? actions.filter(action => typeof action === "string" && ALLOWED_ACTIONS.has(action)).slice(0, MAX_ACTIONS) : [];
}
function sanitizeSelected(result, actions) {
  if (!result.success || !actions.includes("SELECT_OPTIONS") && !actions.includes("SELECT_OPTION")) return null;
  const value = sanitizeText(result.selected?.value, MAX_SELECTED_VALUE_LENGTH);
  const text = sanitizeText(result.selected?.text, MAX_SELECTED_TEXT_LENGTH);
  return value && text ? {
    value,
    text
  } : null;
}
function buildFieldTrace(result) {
  const actions = sanitizeActions(result.actions);
  const selected = sanitizeSelected(result, actions);
  const failureReason = result.success ? "" : sanitizeText(result.failureReason, MAX_FAILURE_REASON_LENGTH);
  return {
    fieldType: result.fieldType,
    executionMode: "CLIENT_SEARCH",
    originalAnswerPresent: true,
    attempted: true,
    success: result.success === true,
    rounds: sanitizeRounds(result.rounds),
    actions,
    ...(selected ? {
      selected
    } : {}),
    ...(failureReason ? {
      failureReason
    } : {})
  };
}
export function buildIcimsClientSearchTrackingData(results) {
  if (!Array.isArray(results) || results.length === 0) return {};
  const recordsByIndex = new Map();
  for (const result of results) {
    if (!result || !Number.isInteger(result.rowIndex) || result.rowIndex < 0 || result.fieldType !== "school" && result.fieldType !== "major") continue;
    const record = recordsByIndex.get(result.rowIndex) ?? {
      recordIndex: result.rowIndex
    };
    record[result.fieldType] = buildFieldTrace(result);
    recordsByIndex.set(result.rowIndex, record);
  }
  const records = Array.from(recordsByIndex.values()).sort((first, second) => first.recordIndex - second.recordIndex);
  return records.length === 0 ? {} : {
    resolveTrace: {
      education: records
    }
  };
}
