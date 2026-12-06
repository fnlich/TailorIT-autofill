var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "countryNameVariants", () => countryNameVariants),
  parcelHelpers.export(
    exports,
    "buildCountryNameVariantIndex",
    () => buildCountryNameVariantIndex
  ),
  parcelHelpers.export(exports, "lookupCountryNameVariant", () => lookupCountryNameVariant);
var _parse = require("./parse");
function stripDiacritics(text) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
}
function stripParentheticals(text) {
  return text.replace(/\([^)]*\)/g, " ")
}
function uninvertCommaName(name) {
  let parts = name.split(",");
  if (2 !== parts.length) return name;
  let[baseName, qualifier] = parts.map(part => part.trim());
  return baseName && qualifier ? `${qualifier} ${baseName}` : name
}
let FORMAL_STATE_PREFIX_REGEX = /^(?:the\s+)?(?:federated\s+|islamic\s+|democratic\s+|people'?s\s+|united\s+|socialist\s+|bolivarian\s+|plurinational\s+|co-?operative\s+|independent\s+|federal\s+)*(?:democratic\s+)?(?:republics?|states?|kingdom|commonwealth|union)\s+of\s+(?:the\s+)?/i;
function stripFormalStatePrefix(name) {
  return name.replace(FORMAL_STATE_PREFIX_REGEX, "")
}
function saintAbbreviationVariants(name) {
  let withSaint = name.replace(/\bst\.?\b/gi, "Saint"),
    withSt = name.replace(/\bsaint\b/gi, "St.");
  return [withSaint, withSt]
}
let FILLER_WORDS = new Set(["and", "the"]);
function removeFillerWords(name) {
  return name.split(" ").filter(word => !FILLER_WORDS.has(word)).join(" ")
}
let VARIANT_TRANSFORMS = [
  name => [stripDiacritics(name)],
  name => [stripParentheticals(name)],
  name => [uninvertCommaName(name)],
  name => [stripFormalStatePrefix(name)],
  saintAbbreviationVariants
];
function countryNameVariants(countryName) {
  let trimmedName = String(countryName ?? "").trim();
  if (!trimmedName) return [];
  let variants = new Set([trimmedName]);
  for (let transform of VARIANT_TRANSFORMS) {
    let expandedVariants = new Set(variants);
    for (let variant of variants)
      for (let transformedVariant of transform(variant))
        transformedVariant.trim() && expandedVariants.add(transformedVariant.trim());
    variants = expandedVariants
  }
  let normalizedVariants = new Set;
  for (let variant of variants) {
    let normalizedVariant = (0, _parse.normalizePhoneCountryText)(variant);
    if (!normalizedVariant) continue;
    normalizedVariants.add(normalizedVariant);
    let withoutFillers = removeFillerWords(normalizedVariant);
    withoutFillers && normalizedVariants.add(withoutFillers)
  }
  return [...normalizedVariants]
}
let AMBIGUOUS_MARKER = "\x00ambiguous";
function buildCountryNameVariantIndex(countries) {
  let variantIndex = new Map;
  for (let{ name: name, iso2: iso2 }of countries)
    if (name && iso2) for (let variant of countryNameVariants(name)) {
      let existingIso2 = variantIndex.get(variant);
      undefined === existingIso2
        ? variantIndex.set(variant, iso2)
        : existingIso2 !== iso2 && variantIndex.set(variant, AMBIGUOUS_MARKER)
    }
  return variantIndex
}
function lookupCountryNameVariant(variantIndex, countryName) {
  let matchedIso2Codes = new Set;
  for (let variant of countryNameVariants(countryName)) {
    let iso2 = variantIndex.get(variant);
    if (iso2) {
      if (iso2 === AMBIGUOUS_MARKER) return "";
      matchedIso2Codes.add(iso2)
    }
  }
  return 1 === matchedIso2Codes.size ? [...matchedIso2Codes][0] : ""
}
