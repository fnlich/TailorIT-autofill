import { normalizeCountryInput } from "../../utils/address/address-lookup";
import { resolveRegionCode, normalizeRegionInput } from "../../utils/address/location-normalizer";
import { STREET_SUFFIX_ABBREVIATIONS, DIRECTION_ABBREVIATIONS } from "../../constants/sites/adp-workforcenow";
function toText(value) {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) return value.map(toText).find(Boolean) ?? "";
  if (value && typeof value === "object") {
    const record = value;
    return toText(record.value ?? record.label ?? record.name);
  }
  return "";
}
function normalizeKey(value) {
  return toText(value).replace(/[^a-z0-9]/gi, "").toLowerCase();
}
// 2026-12-11 (TailorIT, engine/README.md "Changes since v4.0"; the owner, on ADP's Address Line 1: "Maybe write whole
// address on Address Line1, and select"): what ADP's address lookup is asked first, the street, the city and the state
// as the profile holds them ("4417 Quillfeather Lane, Austin, TX"; typed so, the owner's own address drew Google's one
// suggestion of it, where its street alone drew five). The reference handed its backend the street, city, "state postal
// code" and country, and its AI chose what to type; the worker types this text as it is, then the street alone
// (src/background/engine/search.ts searchTerms), and reads the suggestions against it. A state in ADP's own form ("TX -
// Texas", the State / Territory option the worker answered) is its code; one whose code and name disagree is left out,
// as normalizeRegion leaves it.
export function getAdpAddressSearchText(target) {
  const stateText = toText(target.state);
  const prefixMatch = stripDiacritics(stateText).match(/^([a-z]{2,3})\s*\p{Pd}\s*(\S.*)$/iu);
  const regionCode = prefixMatch ? resolveRegionCode(prefixMatch[1]) : "";
  const state = !regionCode ? stateText : regionCode === resolveRegionCode(prefixMatch[2]) ? regionCode : "";
  return [toText(target.addressLine), toText(target.city), state].filter(Boolean).join(", ");
}
function findAnswerByLabels(answers, labels) {
  if (!answers || typeof answers !== "object") return "";
  const record = answers;
  const normalizedLabels = new Set(labels.map(normalizeKey));
  for (const [key, value] of Object.entries(record)) {
    if (!normalizedLabels.has(normalizeKey(key))) continue;
    const text = toText(value);
    if (text) return text;
  }
  return "";
}
function findProfileLocationValue(answer, keys) {
  if (!answer || typeof answer !== "object") return "";
  const record = answer;
  for (const profileData of [record.profileData, record.profile_data]) {
    if (!profileData || typeof profileData !== "object") continue;
    const profile = profileData;
    const location = profile.location ?? profile.Location ?? profile;
    for (const source of new Set([location, profile])) for (const key of keys) {
      const text = toText(source[key]);
      if (text) return text;
    }
  }
  return "";
}
function resolveAddressField(answer, labels, profileKeys) {
  const regularAnswers = answer && typeof answer === "object" ? answer.regular : undefined;
  return findAnswerByLabels(regularAnswers, labels) || findProfileLocationValue(answer, profileKeys);
}
export function getAdpAddressTarget(answer) {
  const addressLine = resolveAddressField(answer, ["Address Line 1", "Address Line1", "Address", "Street Address"], ["addressLine", "addressLine1", "address1", "streetAddress"]);
  return addressLine.length < 3 ? null : {
    addressLine,
    city: resolveAddressField(answer, ["City", "Town", "City/Town", "Town/City"], ["city", "town"]),
    state: resolveAddressField(answer, ["State", "Province", "Territory", "State / Territory", "Province / Territory", "State/Province"], ["state", "province", "territory", "region"]),
    postalCode: resolveAddressField(answer, ["Postal Code", "Postcode", "Zip", "Zip Code", "ZIP Code"], ["postCode", "postalCode", "postal_code", "postcode", "zip", "zipCode"]),
    country: resolveAddressField(answer, ["Country"], ["country"])
  };
}
function stripDiacritics(text) {
  return text.normalize("NFKD").replace(/\p{M}/gu, "");
}
function normalizeText(text) {
  return stripDiacritics(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
function normalizeCountry(country) {
  const countryText = toText(country).replace(/\./g, "");
  return normalizeCountryInput(countryText) || normalizeText(countryText);
}
function normalizeRegion(region) {
  const regionText = stripDiacritics(region).trim();
  const prefixMatch = regionText.match(/^([a-z]{2,3})\s*\p{Pd}\s*(\S.*)$/iu);
  if (prefixMatch) {
    const [, codePrefix, regionName] = prefixMatch;
    const regionCode = resolveRegionCode(codePrefix);
    if (regionCode) return regionCode === resolveRegionCode(regionName) ? normalizeText(normalizeRegionInput(regionCode)) : "";
  }
  return normalizeText(normalizeRegionInput(regionText));
}
const STREET_SUFFIXES = new Set(STREET_SUFFIX_ABBREVIATIONS.values());
const DIRECTIONS = new Set(DIRECTION_ABBREVIATIONS.values());
function parseStreetAddress(address) {
  const loweredAddress = address.toLowerCase().replace(/\p{Pd}/gu, "-");
  const unitMatch = loweredAddress.match(/(?:\s+|,\s*|(?=#))(?:(?:apt|apartment|suite|ste|unit|flat)\.?\s*#?\s*|#\s*)([a-z]*\d[a-z\d-]*|[a-z])\.?$/);
  const addressWithoutUnit = unitMatch ? loweredAddress.slice(0, unitMatch.index) : loweredAddress;
  const rawNumber = addressWithoutUnit.match(/^\d+(?:-\d+|\s+\d+\/\d+|-?[a-z])?(?=\s|,|$)/)?.[0];
  const houseNumber = rawNumber?.replace(/-(?=[a-z]$)/, "").replace(/\s+/g, " ");
  const streetTokens = normalizeText(addressWithoutUnit.slice(rawNumber?.length ?? 0).replace(/[.'\u2019]/g, "")).split(" ");
  const lastToken = streetTokens[streetTokens.length - 1];
  const trailingDirection = DIRECTION_ABBREVIATIONS.get(lastToken) ?? lastToken;
  const hasTrailingDirection = DIRECTIONS.has(trailingDirection);
  const suffixIndex = streetTokens.length - (hasTrailingDirection ? 2 : 1);
  const suffix = STREET_SUFFIX_ABBREVIATIONS.get(streetTokens[suffixIndex]) ?? streetTokens[suffixIndex];
  const hasSuffix = suffixIndex > 0 && STREET_SUFFIXES.has(suffix);
  if (hasSuffix) {
    streetTokens[suffixIndex] = suffix;
    if (suffixIndex > 1) streetTokens[0] = DIRECTION_ABBREVIATIONS.get(streetTokens[0]) ?? streetTokens[0];
    if (hasTrailingDirection) streetTokens[streetTokens.length - 1] = trailingDirection;
  }
  return {
    number: houseNumber,
    unit: unitMatch?.[1],
    street: streetTokens.join(" "),
    streetWithoutSuffix: hasSuffix ? streetTokens.filter((_token, index) => index !== suffixIndex).join(" ") : undefined
  };
}
function isStreetAddressMismatch(targetAddress, candidateAddress) {
  const parsedTarget = parseStreetAddress(targetAddress);
  const parsedCandidate = parseStreetAddress(candidateAddress);
  const matchesWithoutSuffix = !parsedTarget.streetWithoutSuffix && parsedTarget.street === parsedCandidate.streetWithoutSuffix;
  return !!(!parsedTarget.street || parsedTarget.number && parsedTarget.number !== parsedCandidate.number || parsedTarget.unit && parsedTarget.unit !== parsedCandidate.unit || parsedTarget.street !== parsedCandidate.street && !matchesWithoutSuffix);
}
// 2026-12-16 (TailorIT, engine/README.md "Changes since v4.0"): whether `candidateAddress` is the street address
// `targetAddress` is, read as ADP's suggestions are (isStreetAddressMismatch: the house's number, the street with its
// suffix and directions in either form), and naming the same unit or none: Paylocity's address suggestions
// (paylocity/address-client-search.ts matchesPaylocityAddressCandidate), where one naming a unit the person's address
// lacks would write that unit in their Address Line 2.
export function isSameStreetAddress(targetAddress, candidateAddress) {
  if (isStreetAddressMismatch(targetAddress, candidateAddress)) return false;
  return (parseStreetAddress(targetAddress).unit ?? "") === (parseStreetAddress(candidateAddress).unit ?? "");
}
function isPostalCodeMismatch(postalCode, otherPostalCode, country) {
  const normalizedPostalCode = postalCode.replace(/[\s-]/g, "").toUpperCase();
  const normalizedOtherPostalCode = otherPostalCode.replace(/[\s-]/g, "").toUpperCase();
  if (!normalizedPostalCode || !normalizedOtherPostalCode || normalizedPostalCode === normalizedOtherPostalCode) return false;
  const isZipPlusFourMatch = (!country || country === "United States") && /^\d{5}$/.test(normalizedPostalCode) && /^\d{9}$/.test(normalizedOtherPostalCode) && normalizedOtherPostalCode.startsWith(normalizedPostalCode);
  return !isZipPlusFourMatch;
}
function normalizeLabel(label) {
  return label.replace(/\*+/g, "").replace(/\s+/g, " ").trim().toLocaleLowerCase();
}
export function getAdpAddressTargetValue(label, target) {
  return normalizeLabel(label) === "address line 1" ? target.addressLine : isCityLabel(label) ? target.city : isAdpAddressRegionLabel(label) ? target.state : isPostalCodeLabel(label) ? target.postalCode : "";
}
export function matchesAdpNativeAddressOption(primaryText, secondaryText, target) {
  if (!primaryText || !secondaryText || !target.addressLine || isStreetAddressMismatch(target.addressLine, primaryText)) return false;
  const targetRegion = normalizeRegion(target.state);
  if (target.state && !targetRegion) return false;
  const secondaryParts = secondaryText.split(",").map(part => part.trim());
  const lastPart = secondaryParts.at(-1) || "";
  const optionCountry = secondaryParts.length === 2 && targetRegion && normalizeRegion(lastPart) === targetRegion ? "" : normalizeCountryInput(lastPart.replace(/\./g, ""));
  if (optionCountry) secondaryParts.pop();
  const targetCountry = normalizeCountry(target.country);
  if (optionCountry && targetCountry && optionCountry !== targetCountry) return false;
  const localityText = secondaryParts.join(", ");
  const optionPostalCode = localityText.match(/(?:^|[\s,])(\d{5}(?:-\d{4})?|[A-Z]\d[A-Z] ?\d[A-Z]\d|(?:GIR ?0AA|[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}))$/i)?.[1];
  if (optionPostalCode && !matchesPostalCode(target.postalCode, optionPostalCode, targetCountry)) return false;
  const [optionCity, ...regionParts] = (optionPostalCode ? localityText.slice(0, -optionPostalCode.length).replace(/[\s,]+$/, "") : localityText).split(/,\s*/);
  const optionRegion = regionParts.join(" ");
  if (target.city && optionCity && normalizeText(optionCity) !== normalizeText(target.city) || targetRegion && optionRegion && normalizeRegion(optionRegion) !== targetRegion) return false;
  const hasCityMatch = !!(target.city && optionCity);
  const hasRegionMatch = !!(target.state && optionRegion);
  const hasPostalCodeMatch = !!(target.postalCode && optionPostalCode);
  return !!(optionCountry && targetCountry && hasCityMatch && (hasRegionMatch || hasPostalCodeMatch));
}
export function matchesAdpAddressTargetValue(label, value, target) {
  const targetValue = getAdpAddressTargetValue(label, target);
  if (!value || !targetValue) return false;
  if (normalizeLabel(label) === "address line 1") return !isStreetAddressMismatch(targetValue, value);
  if (isAdpAddressRegionLabel(label)) {
    const targetRegion = normalizeRegion(targetValue);
    return !!(targetRegion && normalizeRegion(value) === targetRegion);
  }
  return isPostalCodeLabel(label) ? matchesPostalCode(targetValue, value, normalizeCountry(target.country)) : normalizeText(value) === normalizeText(targetValue);
}
function matchesPostalCode(targetPostalCode, postalCode, country) {
  const targetPostalCodeText = toText(targetPostalCode);
  return !isPostalCodeMismatch(targetPostalCodeText, postalCode, country) || !isPostalCodeMismatch(postalCode, targetPostalCodeText, country);
}
export function isAdpAddressCountryCompatible(country, otherCountry) {
  return !country || !otherCountry || normalizeCountry(country) === normalizeCountry(otherCountry);
}
function isCityLabel(label) {
  return /^(city|town|city\s*\/\s*town|town\s*\/\s*city)$/.test(normalizeLabel(label));
}
export function isAdpAddressRegionLabel(label) {
  return /^(state|province|territory|state\s*\/\s*(territory|province)|province\s*\/\s*territory)$/.test(normalizeLabel(label));
}
function isPostalCodeLabel(label) {
  return /^(postal code|postcode|zip|zip code)$/.test(normalizeLabel(label));
}
export function isAdpAddressDependentLabel(label) {
  return normalizeLabel(label) === "county" || isCityLabel(label) || isAdpAddressRegionLabel(label) || isPostalCodeLabel(label);
}
