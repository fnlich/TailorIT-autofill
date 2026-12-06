var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function normalizeChoiceText(value) {
  return "string" != typeof value && "number" != typeof value
    ? ""
    : String(value)
      .normalize("NFKC")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(
        /[\u201c\u201d]/g,
        '"'
      )
      .replace(
        /\s+/g,
        " "
      )
      .trim()
      .toLowerCase()
}
function isExactChoiceMatch(candidate, target) {
  let normalizedTarget = normalizeChoiceText(target);
  return !!normalizedTarget && normalizeChoiceText(candidate) === normalizedTarget
}
function findExactChoice(choices, target, getText, getFallbackText) {
  if (!normalizeChoiceText(target)) return;
  let matches = choices.filter(choice => isExactChoiceMatch(getText(choice), target));
  if (matches.length) return 1 === matches.length ? matches[0] : undefined;
  if (!getFallbackText) return;
  let fallbackMatches = choices.filter(choice => isExactChoiceMatch(getFallbackText(choice), target));
  return 1 === fallbackMatches.length ? fallbackMatches[0] : undefined
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizeChoiceText", () => normalizeChoiceText),
  parcelHelpers.export(exports, "isExactChoiceMatch", () => isExactChoiceMatch),
  parcelHelpers.export(exports, "findExactChoice", () => findExactChoice)
