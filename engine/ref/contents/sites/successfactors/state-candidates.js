var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "SUCCESSFACTORS_US_STATE_CANDIDATES",
    () => SUCCESSFACTORS_US_STATE_CANDIDATES
  ),
  parcelHelpers.export(
    exports,
    "applySuccessFactorsUSStateCandidates",
    () => applySuccessFactorsUSStateCandidates
  ),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsUSStateEquivalent",
    () => isSuccessFactorsUSStateEquivalent
  ),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsUSStateSearchCandidates",
    () => getSuccessFactorsUSStateSearchCandidates
  );
var _usStateCandidates = require("../us-state-candidates");
let SUCCESSFACTORS_US_STATE_CANDIDATES = [
  { code: "AL", label: "Alabama" },
  { code: "AK", label: "Alaska" },
  { code: "AZ", label: "Arizona" },
  { code: "AR", label: "Arkansas" },
  { code: "CA", label: "California" },
  { code: "CO", label: "Colorado" },
  { code: "CT", label: "Connecticut" },
  { code: "DE", label: "Delaware" },
  { code: "DC", label: "District of Columbia" },
  { code: "FL", label: "Florida" },
  { code: "GA", label: "Georgia" },
  { code: "HI", label: "Hawaii" },
  { code: "ID", label: "Idaho" },
  { code: "IL", label: "Illinois" },
  { code: "IN", label: "Indiana" },
  { code: "IA", label: "Iowa" },
  { code: "KS", label: "Kansas" },
  { code: "KY", label: "Kentucky" },
  { code: "LA", label: "Louisiana" },
  { code: "ME", label: "Maine" },
  { code: "MD", label: "Maryland" },
  { code: "MA", label: "Massachusetts" },
  { code: "MI", label: "Michigan" },
  { code: "MN", label: "Minnesota" },
  { code: "MS", label: "Mississippi" },
  { code: "MO", label: "Missouri" },
  { code: "MT", label: "Montana" },
  { code: "NE", label: "Nebraska" },
  { code: "NV", label: "Nevada" },
  { code: "NH", label: "New Hampshire" },
  { code: "NJ", label: "New Jersey" },
  { code: "NM", label: "New Mexico" },
  { code: "NY", label: "New York" },
  { code: "NC", label: "North Carolina" },
  { code: "ND", label: "North Dakota" },
  { code: "OH", label: "Ohio" },
  { code: "OK", label: "Oklahoma" },
  { code: "OR", label: "Oregon" },
  { code: "PA", label: "Pennsylvania" },
  { code: "RI", label: "Rhode Island" },
  { code: "SC", label: "South Carolina" },
  { code: "SD", label: "South Dakota" },
  { code: "TN", label: "Tennessee" },
  { code: "TX", label: "Texas" },
  { code: "UT", label: "Utah" },
  { code: "VT", label: "Vermont" },
  { code: "VA", label: "Virginia" },
  { code: "WA", label: "Washington" },
  { code: "WV", label: "West Virginia" },
  { code: "WI", label: "Wisconsin" },
  { code: "WY", label: "Wyoming" }
];
function applySuccessFactorsUSStateCandidates(root) {
  return (0, _usStateCandidates.applyUSStateCandidates)(
    root,
    SUCCESSFACTORS_US_STATE_CANDIDATES,
    element => "INPUT" === element.tagName && !!(element.getAttribute("aria-owns") || element.getAttribute("aria-controls"))
  )
}
function normalizeStateText(value) {
  return "string" == typeof value ? value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, "") : ""
}
function findUSStateCandidate(value) {
  let normalizedValue = normalizeStateText(value);
  if (!normalizedValue) return;
  let exactMatch = SUCCESSFACTORS_US_STATE_CANDIDATES.find(candidate => normalizeStateText(candidate.code) === normalizedValue || normalizeStateText(candidate.label) === normalizedValue);
  if (exactMatch) return exactMatch;
  let labelWithCodeMatch = "string" == typeof value ? value.normalize("NFKC").trim().match(/^(.+?)\s+\(([a-z]{2})\)$/i) : null;
  if (labelWithCodeMatch) return SUCCESSFACTORS_US_STATE_CANDIDATES.find(candidate => normalizeStateText(candidate.label) === normalizeStateText(labelWithCodeMatch[1])
    && normalizeStateText(candidate.code) === normalizeStateText(labelWithCodeMatch[2]))
}
function isSuccessFactorsUSStateEquivalent(currentValue, targetValue) {
  let targetState = findUSStateCandidate(targetValue);
  return !!targetState && findUSStateCandidate(currentValue)?.code === targetState.code
}
function getSuccessFactorsUSStateSearchCandidates(value) {
  let state = findUSStateCandidate(value);
  return state
    ? [String(value).trim(), state.label, state.code].filter((searchTerm, index, searchTerms) => searchTerms.findIndex(otherTerm => otherTerm.toLowerCase() === searchTerm.toLowerCase()) === index)
    : []
}
