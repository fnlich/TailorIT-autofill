function normalizeIdentity(value) {
  return String(value ?? "").normalize("NFKC").replace(/[\u2018\u2019\u02bc]/g, "'").replace(/[\u2010-\u2015]/g, "-").replace(/\s+/g, " ").trim().toLowerCase();
}
function mapLovItem(fieldType, lovItem) {
  if (!lovItem || typeof lovItem !== "object" || Array.isArray(lovItem)) return null;
  const item = lovItem;
  const value = String(fieldType === "school" ? item.ContentItemId ?? "" : item.LookupCode ?? "").trim();
  const displayIdentity = normalizeIdentity(fieldType === "school" ? item.Name : item.Meaning);
  return value && displayIdentity ? {
    displayIdentity,
    value
  } : null;
}
function pushToGroup(groups, key, entry) {
  const group = groups.get(key);
  if (group) {
    group.push(entry);
    return;
  }
  groups.set(key, [entry]);
}
export function mapOracleEducationLovCandidates({
  fieldType,
  lovItems,
  visibleCandidates
}) {
  const lovByIdentity = new Map();
  for (const lovItem of lovItems) {
    const mappedItem = mapLovItem(fieldType, lovItem);
    if (mappedItem) pushToGroup(lovByIdentity, mappedItem.displayIdentity, mappedItem);
  }
  const visibleByIdentity = new Map();
  for (const visibleCandidate of visibleCandidates) {
    const textIdentity = normalizeIdentity(visibleCandidate.text);
    if (textIdentity) pushToGroup(visibleByIdentity, textIdentity, visibleCandidate);
  }
  const candidates = [];
  const usedValues = new Set();
  const matchedVisible = new Set();
  for (const candidate of visibleCandidates) {
    const identity = normalizeIdentity(candidate.text);
    const lovMatches = lovByIdentity.get(identity) ?? [];
    const visibleMatches = visibleByIdentity.get(identity) ?? [];
    if (lovMatches.length !== 1 || visibleMatches.length !== 1) continue;
    const lovMatch = lovMatches[0];
    if (!usedValues.has(lovMatch.value)) {
      usedValues.add(lovMatch.value);
      matchedVisible.add(candidate);
      candidates.push({
        candidate_key: `${fieldType}:${lovMatch.value}`,
        value: lovMatch.value,
        text: candidate.text
      });
    }
  }
  return {
    candidates,
    diagnostics: {
      lovItemCount: lovItems.length,
      mappedCandidateCount: candidates.length,
      unmatchedLovItemCount: Math.max(0, lovItems.length - usedValues.size),
      unmatchedVisibleCandidateCount: Math.max(0, visibleCandidates.length - matchedVisible.size)
    }
  };
}
