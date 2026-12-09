import { normalizePhoneCountryText } from "./parse";
import { FORMAL_STATE_PREFIX_REGEX, FILLER_WORDS, AMBIGUOUS_MARKER } from "../../constants/core";
function stripDiacritics(text) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}
function stripParentheticals(text) {
  return text.replace(/\([^)]*\)/g, " ");
}
function uninvertCommaName(name) {
  const parts = name.split(",");
  if (parts.length !== 2) return name;
  const [baseName, qualifier] = parts.map(part => part.trim());
  return baseName && qualifier ? `${qualifier} ${baseName}` : name;
}
function stripFormalStatePrefix(name) {
  return name.replace(FORMAL_STATE_PREFIX_REGEX, "");
}
function saintAbbreviationVariants(name) {
  const withSaint = name.replace(/\bst\.?\b/gi, "Saint");
  const withSt = name.replace(/\bsaint\b/gi, "St.");
  return [withSaint, withSt];
}
function removeFillerWords(name) {
  return name.split(" ").filter(word => !FILLER_WORDS.has(word)).join(" ");
}
const VARIANT_TRANSFORMS = [name => [stripDiacritics(name)], name => [stripParentheticals(name)], name => [uninvertCommaName(name)], name => [stripFormalStatePrefix(name)], saintAbbreviationVariants];
export function countryNameVariants(countryName) {
  const trimmedName = String(countryName ?? "").trim();
  if (!trimmedName) return [];
  let variants = new Set([trimmedName]);
  for (const transform of VARIANT_TRANSFORMS) {
    const expandedVariants = new Set(variants);
    for (const variant of variants) for (const transformedVariant of transform(variant)) if (transformedVariant.trim()) expandedVariants.add(transformedVariant.trim());
    variants = expandedVariants;
  }
  const normalizedVariants = new Set();
  for (const variant of variants) {
    const normalizedVariant = normalizePhoneCountryText(variant);
    if (!normalizedVariant) continue;
    normalizedVariants.add(normalizedVariant);
    const withoutFillers = removeFillerWords(normalizedVariant);
    if (withoutFillers) normalizedVariants.add(withoutFillers);
  }
  return [...normalizedVariants];
}
export function buildCountryNameVariantIndex(countries) {
  const variantIndex = new Map();
  for (const {
    name,
    iso2
  } of countries) if (name && iso2) for (const variant of countryNameVariants(name)) {
    const existingIso2 = variantIndex.get(variant);
    if (existingIso2 === undefined) variantIndex.set(variant, iso2);else if (existingIso2 !== iso2) variantIndex.set(variant, AMBIGUOUS_MARKER);
  }
  return variantIndex;
}
export function lookupCountryNameVariant(variantIndex, countryName) {
  const matchedIso2Codes = new Set();
  for (const variant of countryNameVariants(countryName)) {
    const iso2 = variantIndex.get(variant);
    if (iso2) {
      if (iso2 === AMBIGUOUS_MARKER) return "";
      matchedIso2Codes.add(iso2);
    }
  }
  return matchedIso2Codes.size === 1 ? [...matchedIso2Codes][0] : "";
}
