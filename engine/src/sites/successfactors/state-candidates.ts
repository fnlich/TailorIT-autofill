import { applyUSStateCandidates } from "../us-state-candidates";
import { US_STATE_CANDIDATES } from "../../constants/sites/shared";
export { US_STATE_CANDIDATES as SUCCESSFACTORS_US_STATE_CANDIDATES };
export function applySuccessFactorsUSStateCandidates(root) {
  return applyUSStateCandidates(root, US_STATE_CANDIDATES, element => element.tagName === "INPUT" && !!(element.getAttribute("aria-owns") || element.getAttribute("aria-controls")));
}
function normalizeStateText(value) {
  return typeof value === "string" ? value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, "") : "";
}
function findUSStateCandidate(value) {
  const normalizedValue = normalizeStateText(value);
  if (!normalizedValue) return;
  const exactMatch = US_STATE_CANDIDATES.find(candidate => normalizeStateText(candidate.code) === normalizedValue || normalizeStateText(candidate.label) === normalizedValue);
  if (exactMatch) return exactMatch;
  const labelWithCodeMatch = typeof value === "string" ? value.normalize("NFKC").trim().match(/^(.+?)\s+\(([a-z]{2})\)$/i) : null;
  if (labelWithCodeMatch) return US_STATE_CANDIDATES.find(candidate => normalizeStateText(candidate.label) === normalizeStateText(labelWithCodeMatch[1]) && normalizeStateText(candidate.code) === normalizeStateText(labelWithCodeMatch[2]));
}
export function isSuccessFactorsUSStateEquivalent(currentValue, targetValue) {
  const targetState = findUSStateCandidate(targetValue);
  return !!targetState && findUSStateCandidate(currentValue)?.code === targetState.code;
}
export function getSuccessFactorsUSStateSearchCandidates(value) {
  const state = findUSStateCandidate(value);
  return state ? [String(value).trim(), state.label, state.code].filter((searchTerm, index, searchTerms) => searchTerms.findIndex(otherTerm => otherTerm.toLowerCase() === searchTerm.toLowerCase()) === index) : [];
}
