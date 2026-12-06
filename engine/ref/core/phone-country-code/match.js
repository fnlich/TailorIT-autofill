var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "resolveIso2FromCountryName", () => resolveIso2FromCountryName),
  parcelHelpers.export(
    exports,
    "formatPhoneCountryOptionLabel",
    () => formatPhoneCountryOptionLabel
  ),
  parcelHelpers.export(
    exports,
    "parsePhoneCountryOptionLabel",
    () => parsePhoneCountryOptionLabel
  ),
  parcelHelpers.export(exports, "dedupePhoneCountryOptions", () => dedupePhoneCountryOptions),
  parcelHelpers.export(exports, "findPhoneCountryOption", () => findPhoneCountryOption),
  parcelHelpers.export(
    exports,
    "findPhoneCountryOptionElement",
    () => findPhoneCountryOptionElement
  );
var _countryNameVariants = require("./country-name-variants"),
  _data = require("./data"),
  _parse = require("./parse"),
  _siteNames = require("./site-names");
function resolveCountryIso2(country) {
  let normalizedCountry = (0, _parse.normalizePhoneCountryText)(country);
  return normalizedCountry
    ? /^[a-z]{2}$/.test(normalizedCountry) && (0, _data.getCountryByIso2)(normalizedCountry)
      ? normalizedCountry
      : resolveIso2FromCountryName(country)
    : ""
}
let iso2ByCountryName = new Map((0, _data.COUNTRY_RECORDS).map(record => [(0, _parse.normalizePhoneCountryText)(record.name), record.iso2])),
  countryNameVariantIndex = (0, _countryNameVariants.buildCountryNameVariantIndex)([..._data.COUNTRY_RECORDS, ..._siteNames.SITE_COUNTRY_NAME_ENTRIES]);
function resolveIso2FromCountryName(countryName) {
  if (!countryName) return "";
  let normalizedName = (0, _parse.normalizePhoneCountryText)(countryName);
  return normalizedName
      && (iso2ByCountryName.get(normalizedName)
        || (0, _siteNames.getIso2ForSiteCountryName)(normalizedName)
        || (0, _countryNameVariants.lookupCountryNameVariant)(countryNameVariantIndex, countryName))
    || ""
}
function getOptionIso2(option) {
  let normalizedIso2 = (0, _parse.normalizePhoneCountryText)(option.iso2 || "");
  return normalizedIso2 || resolveIso2FromCountryName(option.countryName)
}
function formatPhoneCountryOptionLabel(option) {
  return [option.countryName, option.dialCode ? `+${option.dialCode}` : ""].filter(Boolean).join(" ").trim()
}
function parsePhoneCountryOptionLabel(rawLabel, element) {
  let label = String(rawLabel ?? "").replace(/\s+/g, " ").trim();
  return {
    label: label,
    countryName: label.replace(/\(?\s*\+\s*\d{1,4}\s*\)?/g, " ").replace(/\s+/g, " ").trim(),
    dialCode: (0, _parse.getDialCodeDigits)(label),
    element: element
  }
}
function dedupePhoneCountryOptions(options) {
  let seenKeys = new Set;
  return (options || []).filter(option => {
    if (!option?.countryName || !option?.dialCode) return false;
    let dedupeKey = [
      (option.iso2 || "").toLowerCase(),
      (0, _parse.normalizePhoneCountryText)(option.countryName),
      option.dialCode
    ].join("|");
    return !seenKeys.has(dedupeKey) && (seenKeys.add(dedupeKey), true)
  })
}
function findPhoneCountryOption(answer, options, {
  bareDialPolicy: bareDialPolicy = "unique",
  addressCountry: addressCountry = "",
  allowPrimaryDialFallback: allowPrimaryDialFallback = false
} = {}) {
  let candidateOptions = (options || []).filter(option => option && (option.label || option.countryName));
  if (!candidateOptions.length) return null;
  let answerText = String(answer ?? ""),
    answerDialCode = (0, _parse.getDialCodeDigits)(answerText),
    answerCountryName = (0, _parse.normalizePhoneCountryText)((0, _parse.extractPhoneCountryName)(answerText)),
    countryText = answerCountryName || (answerDialCode ? "" : (0, _parse.normalizePhoneCountryText)(answerText));
  if (!countryText && !answerDialCode) return null;
  let normalizedAnswer = (0, _parse.normalizePhoneCountryText)(answerText),
    exactLabelMatches = candidateOptions.filter(option => {
      let normalizedLabel = (0, _parse.normalizePhoneCountryText)(option.label || "");
      return !!normalizedLabel && normalizedLabel === normalizedAnswer
        || (0, _parse.normalizePhoneCountryText)(formatPhoneCountryOptionLabel(option)) === normalizedAnswer
    });
  if (exactLabelMatches.length) {
    let distinctMatchKeys = new Set(exactLabelMatches.map(option => `${(0, _parse.normalizePhoneCountryText)(option.countryName)}|${option.dialCode}`));
    return 1 === distinctMatchKeys.size ? exactLabelMatches[0] : null
  }
  let uniqueOptions = dedupePhoneCountryOptions(candidateOptions);
  if (!uniqueOptions.length) return null;
  if (countryText) {
    let targetIso2 = resolveIso2FromCountryName(countryText),
      countryMatches = uniqueOptions.filter(option => {
        if ((0, _parse.normalizePhoneCountryText)(option.countryName) === countryText) return true;
        let optionIso2 = getOptionIso2(option);
        return !!optionIso2 && (optionIso2 === targetIso2 || optionIso2 === countryText)
      });
    if (countryMatches.length) {
      let dialFilteredMatches = answerDialCode ? countryMatches.filter(option => option.dialCode === answerDialCode) : countryMatches;
      return 1 === dialFilteredMatches.length ? dialFilteredMatches[0] : null
    }
    return null
  }
  if (!answerDialCode
    || "never" === bareDialPolicy
    || "reject-shared" === bareDialPolicy && (0, _data.isSharedDialCode)(answerDialCode)) return null;
  let dialCodeMatches = uniqueOptions.filter(option => option.dialCode === answerDialCode);
  if (1 === dialCodeMatches.length) return dialCodeMatches[0];
  if (!dialCodeMatches.length) return null;
  let addressIso2 = resolveCountryIso2(addressCountry);
  if (addressIso2) {
    let addressMatches = dialCodeMatches.filter(option => getOptionIso2(option) === addressIso2);
    if (1 === addressMatches.length) return addressMatches[0]
  }
  if (allowPrimaryDialFallback) {
    let primaryIso2 = _data.getPrimaryCountryByDialCode(answerDialCode)?.iso2 || "",
      primaryMatches = primaryIso2 ? dialCodeMatches.filter(option => getOptionIso2(option) === primaryIso2) : [];
    if (1 === primaryMatches.length) return primaryMatches[0]
  }
  return null
}
function findPhoneCountryOptionElement(answer, optionElements, { getLabel: getLabel, debugLabel: debugLabel, ...matchOptions } = {}) {
  let readOptionLabel = getLabel ?? (optionElement => optionElement?.textContent),
    parsedOptions = (optionElements || []).map(optionElement => parsePhoneCountryOptionLabel(readOptionLabel(optionElement), optionElement)),
    matchedOption = findPhoneCountryOption(answer, parsedOptions, matchOptions);
  return matchedOption?.element !== undefined
    ? matchedOption.element
    : (debugLabel
      && console.warn("[phone-country-code] no option matched", {
        field: debugLabel,
        answer: answer,
        optionCount: parsedOptions.length,
        sampleOptions: parsedOptions.slice(0, 5).map(option => option.label)
      }),
      null)
}
