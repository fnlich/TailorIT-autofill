import { buildCountryNameVariantIndex, lookupCountryNameVariant } from "./country-name-variants";
import { getCountryByIso2, COUNTRY_RECORDS, isSharedDialCode, getPrimaryCountryByDialCode } from "./data";
import { normalizePhoneCountryText, getDialCodeDigits, extractPhoneCountryName } from "./parse";
import { SITE_COUNTRY_NAME_ENTRIES, getIso2ForSiteCountryName } from "./site-names";
function resolveCountryIso2(country) {
  const normalizedCountry = normalizePhoneCountryText(country);
  return normalizedCountry ? /^[a-z]{2}$/.test(normalizedCountry) && getCountryByIso2(normalizedCountry) ? normalizedCountry : resolveIso2FromCountryName(country) : "";
}
const iso2ByCountryName = new Map(COUNTRY_RECORDS.map(record => [normalizePhoneCountryText(record.name), record.iso2]));
const countryNameVariantIndex = buildCountryNameVariantIndex([...COUNTRY_RECORDS, ...SITE_COUNTRY_NAME_ENTRIES]);
export function resolveIso2FromCountryName(countryName) {
  if (!countryName) return "";
  const normalizedName = normalizePhoneCountryText(countryName);
  return normalizedName && (iso2ByCountryName.get(normalizedName) || getIso2ForSiteCountryName(normalizedName) || lookupCountryNameVariant(countryNameVariantIndex, countryName)) || "";
}
function getOptionIso2(option) {
  const normalizedIso2 = normalizePhoneCountryText(option.iso2 || "");
  return normalizedIso2 || resolveIso2FromCountryName(option.countryName);
}
export function formatPhoneCountryOptionLabel(option) {
  return [option.countryName, option.dialCode ? `+${option.dialCode}` : ""].filter(Boolean).join(" ").trim();
}
export function parsePhoneCountryOptionLabel(rawLabel, element?) {
  const label = String(rawLabel ?? "").replace(/\s+/g, " ").trim();
  return {
    label,
    countryName: label.replace(/\(?\s*\+\s*\d{1,4}\s*\)?/g, " ").replace(/\s+/g, " ").trim(),
    dialCode: getDialCodeDigits(label),
    element
  };
}
export function dedupePhoneCountryOptions(options) {
  const seenKeys = new Set();
  return (options || []).filter(option => {
    if (!option?.countryName || !option?.dialCode) return false;
    const dedupeKey = [(option.iso2 || "").toLowerCase(), normalizePhoneCountryText(option.countryName), option.dialCode].join("|");
    return !seenKeys.has(dedupeKey) && (seenKeys.add(dedupeKey), true);
  });
}
export function findPhoneCountryOption(answer, options, {
  bareDialPolicy = "unique",
  addressCountry = "",
  allowPrimaryDialFallback = false
} = {}) {
  const candidateOptions = (options || []).filter(option => option && (option.label || option.countryName));
  if (!candidateOptions.length) return null;
  const answerText = String(answer ?? "");
  const answerDialCode = getDialCodeDigits(answerText);
  const answerCountryName = normalizePhoneCountryText(extractPhoneCountryName(answerText));
  const countryText = answerCountryName || (answerDialCode ? "" : normalizePhoneCountryText(answerText));
  if (!countryText && !answerDialCode) return null;
  const normalizedAnswer = normalizePhoneCountryText(answerText);
  const exactLabelMatches = candidateOptions.filter(option => {
    const normalizedLabel = normalizePhoneCountryText(option.label || "");
    return !!normalizedLabel && normalizedLabel === normalizedAnswer || normalizePhoneCountryText(formatPhoneCountryOptionLabel(option)) === normalizedAnswer;
  });
  if (exactLabelMatches.length) {
    const distinctMatchKeys = new Set(exactLabelMatches.map(option => `${normalizePhoneCountryText(option.countryName)}|${option.dialCode}`));
    return distinctMatchKeys.size === 1 ? exactLabelMatches[0] : null;
  }
  const uniqueOptions = dedupePhoneCountryOptions(candidateOptions);
  if (!uniqueOptions.length) return null;
  if (countryText) {
    const targetIso2 = resolveIso2FromCountryName(countryText);
    const countryMatches = uniqueOptions.filter(option => {
      if (normalizePhoneCountryText(option.countryName) === countryText) return true;
      const optionIso2 = getOptionIso2(option);
      return !!optionIso2 && (optionIso2 === targetIso2 || optionIso2 === countryText);
    });
    if (countryMatches.length) {
      const dialFilteredMatches = answerDialCode ? countryMatches.filter(option => option.dialCode === answerDialCode) : countryMatches;
      return dialFilteredMatches.length === 1 ? dialFilteredMatches[0] : null;
    }
    return null;
  }
  if (!answerDialCode || bareDialPolicy === "never" || bareDialPolicy === "reject-shared" && isSharedDialCode(answerDialCode)) return null;
  const dialCodeMatches = uniqueOptions.filter(option => option.dialCode === answerDialCode);
  if (dialCodeMatches.length === 1) return dialCodeMatches[0];
  if (!dialCodeMatches.length) return null;
  const addressIso2 = resolveCountryIso2(addressCountry);
  if (addressIso2) {
    const addressMatches = dialCodeMatches.filter(option => getOptionIso2(option) === addressIso2);
    if (addressMatches.length === 1) return addressMatches[0];
  }
  if (allowPrimaryDialFallback) {
    const primaryIso2 = getPrimaryCountryByDialCode(answerDialCode)?.iso2 || "";
    const primaryMatches = primaryIso2 ? dialCodeMatches.filter(option => getOptionIso2(option) === primaryIso2) : [];
    if (primaryMatches.length === 1) return primaryMatches[0];
  }
  return null;
}
export function findPhoneCountryOptionElement(answer, optionElements, {
  getLabel,
  debugLabel,
  ...matchOptions
}: Record<string, any> = {}) {
  const readOptionLabel = getLabel ?? (optionElement => optionElement?.textContent);
  const parsedOptions = (optionElements || []).map(optionElement => parsePhoneCountryOptionLabel(readOptionLabel(optionElement), optionElement));
  const matchedOption = findPhoneCountryOption(answer, parsedOptions, matchOptions);
  return matchedOption?.element !== undefined ? matchedOption.element : (debugLabel && console.warn("[phone-country-code] no option matched", {
    field: debugLabel,
    answer,
    optionCount: parsedOptions.length,
    sampleOptions: parsedOptions.slice(0, 5).map(option => option.label)
  }), null);
}
