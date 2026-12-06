var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeIdentity(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(
      /[\u2010-\u2015]/g,
      "-"
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
    .toLowerCase()
}
function mapLovItem(fieldType, lovItem) {
  if (!lovItem || "object" != typeof lovItem || Array.isArray(lovItem)) return null;
  let item = lovItem,
    value = String("school" === fieldType ? item.ContentItemId ?? "" : item.LookupCode ?? "").trim(),
    displayIdentity = normalizeIdentity("school" === fieldType ? item.Name : item.Meaning);
  return value && displayIdentity ? { displayIdentity: displayIdentity, value: value } : null
}
function pushToGroup(groups, key, entry) {
  let group = groups.get(key);
  if (group) {
    group.push(entry);
    return
  }
  groups.set(key, [entry])
}
function mapOracleEducationLovCandidates({ fieldType: fieldType, lovItems: lovItems, visibleCandidates: visibleCandidates }) {
  let lovByIdentity = new Map;
  for (let lovItem of lovItems) {
    let mappedItem = mapLovItem(fieldType, lovItem);
    mappedItem && pushToGroup(lovByIdentity, mappedItem.displayIdentity, mappedItem)
  }
  let visibleByIdentity = new Map;
  for (let visibleCandidate of visibleCandidates) {
    let textIdentity = normalizeIdentity(visibleCandidate.text);
    textIdentity && pushToGroup(visibleByIdentity, textIdentity, visibleCandidate)
  }
  let candidates = [], usedValues = new Set, matchedVisible = new Set;
  for (let candidate of visibleCandidates) {
    let identity = normalizeIdentity(candidate.text),
      lovMatches = lovByIdentity.get(identity) ?? [],
      visibleMatches = visibleByIdentity.get(identity) ?? [];
    if (1 !== lovMatches.length || 1 !== visibleMatches.length) continue;
    let lovMatch = lovMatches[0];
    usedValues.has(lovMatch.value)
      || (usedValues.add(lovMatch.value),
        matchedVisible.add(candidate),
        candidates.push({
          candidate_key: `${fieldType}:${lovMatch.value}`,
          value: lovMatch.value,
          text: candidate.text
        }))
  }
  return {
    candidates: candidates,
    diagnostics: {
      lovItemCount: lovItems.length,
      mappedCandidateCount: candidates.length,
      unmatchedLovItemCount: Math.max(0, lovItems.length - usedValues.size),
      unmatchedVisibleCandidateCount: Math.max(0, visibleCandidates.length - matchedVisible.size)
    }
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "mapOracleEducationLovCandidates",
    () => mapOracleEducationLovCandidates
  )
