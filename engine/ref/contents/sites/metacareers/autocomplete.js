var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizeAutocompleteText", () => normalizeAutocompleteText),
  parcelHelpers.export(exports, "findExactMetaPopoverOption", () => findExactMetaPopoverOption),
  parcelHelpers.export(
    exports,
    "buildMetaAutocompleteCandidates",
    () => buildMetaAutocompleteCandidates
  ),
  parcelHelpers.export(exports, "findBestPopoverOption", () => findBestPopoverOption);
var _choiceMatch = require("~contents/methods/choice-match");
let normalizeAutocompleteText = text => text.replace(/\s+/g, " ").trim().toLowerCase(),
  normalizeCommaText = text => normalizeAutocompleteText(text.replace(/\s*,\s*/g, ", ")),
  findExactMetaPopoverOption = (options, value) => {
    let normalizedValue = normalizeCommaText(value);
    return normalizedValue ? options.find(option => normalizeCommaText(option.textContent || "") === normalizedValue) ?? null : null
  },
  cleanCandidateText = text => text.replace(/\s+/g, " ").replace(/\s*,\s*/g, ", ").trim(),
  buildMetaAutocompleteCandidates = (label, value) => {
    let candidates = [],
      addCandidate = candidate => {
        let cleanedCandidate = cleanCandidateText(candidate);
        cleanedCandidate && !candidates.includes(cleanedCandidate) && candidates.push(cleanedCandidate)
      };
    if (addCandidate(value),
      label?.toLowerCase().includes("location")) {
      let cityPart = cleanCandidateText(value).split(",")[0]?.trim();
      cityPart && addCandidate(cityPart)
    }
    return candidates
  },
  findBestPopoverOption = (options, candidates, allowPrefixMatch = false) => {
    let normalizedCandidates = candidates.map(normalizeAutocompleteText).filter(Boolean);
    for (let candidate of normalizedCandidates) {
      let exactMatches = options.filter(option => (0, _choiceMatch.isExactChoiceMatch)(option.textContent, candidate));
      if (exactMatches.length > 1) return null;
      if (1 === exactMatches.length) return exactMatches[0]
    }
    if (!allowPrefixMatch) return null;
    for (let prefixCandidate of normalizedCandidates) {
      let candidateParts = prefixCandidate.split(",").map(part => part.trim());
      if (candidateParts.some(part => !part)) continue;
      let prefixMatches = options.filter(option => {
        let optionParts = String(option.textContent || "").split(",").map(optionPart => optionPart.trim());
        return optionParts.length > candidateParts.length
          && candidateParts.every((candidatePart, index) => (0, _choiceMatch.isExactChoiceMatch)(optionParts[index], candidatePart))
      });
      if (prefixMatches.length > 1) break;
      if (1 === prefixMatches.length) return prefixMatches[0]
    }
    return null
  }
