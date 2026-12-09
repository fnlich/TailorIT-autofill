import { isExactChoiceMatch } from "../../fill/methods/choice-match";
export const normalizeAutocompleteText = text => text.replace(/\s+/g, " ").trim().toLowerCase();
const normalizeCommaText = text => normalizeAutocompleteText(text.replace(/\s*,\s*/g, ", "));
export const findExactMetaPopoverOption = (options, value) => {
  const normalizedValue = normalizeCommaText(value);
  return normalizedValue ? options.find(option => normalizeCommaText(option.textContent || "") === normalizedValue) ?? null : null;
};
const cleanCandidateText = text => text.replace(/\s+/g, " ").replace(/\s*,\s*/g, ", ").trim();
export const buildMetaAutocompleteCandidates = (label, value) => {
  const candidates = [];
  const addCandidate = candidate => {
    const cleanedCandidate = cleanCandidateText(candidate);
    if (cleanedCandidate && !candidates.includes(cleanedCandidate)) candidates.push(cleanedCandidate);
  };
  addCandidate(value);
  if (label?.toLowerCase().includes("location")) {
    const cityPart = cleanCandidateText(value).split(",")[0]?.trim();
    if (cityPart) addCandidate(cityPart);
  }
  return candidates;
};
export const findBestPopoverOption = (options, candidates, allowPrefixMatch = false) => {
  const normalizedCandidates = candidates.map(normalizeAutocompleteText).filter(Boolean);
  for (const candidate of normalizedCandidates) {
    const exactMatches = options.filter(option => isExactChoiceMatch(option.textContent, candidate));
    if (exactMatches.length > 1) return null;
    if (exactMatches.length === 1) return exactMatches[0];
  }
  if (!allowPrefixMatch) return null;
  for (const prefixCandidate of normalizedCandidates) {
    const candidateParts = prefixCandidate.split(",").map(part => part.trim());
    if (candidateParts.some(part => !part)) continue;
    const prefixMatches = options.filter(option => {
      const optionParts = String(option.textContent || "").split(",").map(optionPart => optionPart.trim());
      return optionParts.length > candidateParts.length && candidateParts.every((candidatePart, index) => isExactChoiceMatch(optionParts[index], candidatePart));
    });
    if (prefixMatches.length > 1) break;
    if (prefixMatches.length === 1) return prefixMatches[0];
  }
  return null;
};
