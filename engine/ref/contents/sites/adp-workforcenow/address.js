var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getAdpAddressTarget", () => getAdpAddressTarget),
  parcelHelpers.export(exports, "getAdpAddressTargetValue", () => getAdpAddressTargetValue),
  parcelHelpers.export(
    exports,
    "matchesAdpNativeAddressOption",
    () => matchesAdpNativeAddressOption
  ),
  parcelHelpers.export(
    exports,
    "matchesAdpAddressTargetValue",
    () => matchesAdpAddressTargetValue
  ),
  parcelHelpers.export(
    exports,
    "isAdpAddressCountryCompatible",
    () => isAdpAddressCountryCompatible
  ),
  parcelHelpers.export(exports, "isAdpAddressRegionLabel", () => isAdpAddressRegionLabel),
  parcelHelpers.export(exports, "isAdpAddressDependentLabel", () => isAdpAddressDependentLabel);
var _addressLookup = require("~components/AutofillInfoModal/Editor/utils/address-lookup"),
  _locationNormalizer = require("~components/AutofillInfoModal/Editor/utils/location-normalizer");
function toText(value) {
  if ("string" == typeof value) return value.trim();
  if (Array.isArray(value)) return value.map(toText).find(Boolean) ?? "";
  if (value && "object" == typeof value) {
    let record = value;
    return toText(record.value ?? record.label ?? record.name)
  }
  return ""
}
function normalizeKey(value) {
  return toText(value).replace(/[^a-z0-9]/gi, "").toLowerCase()
}
function findAnswerByLabels(answers, labels) {
  if (!answers || "object" != typeof answers) return "";
  let record = answers,
    normalizedLabels = new Set(labels.map(normalizeKey));
  for (let[key, value]of Object.entries(record)) {
    if (!normalizedLabels.has(normalizeKey(key))) continue;
    let text = toText(value);
    if (text) return text
  }
  return ""
}
function findProfileLocationValue(answer, keys) {
  if (!answer || "object" != typeof answer) return "";
  let record = answer;
  for (let profileData of [record.profileData, record.profile_data]) {
    if (!profileData || "object" != typeof profileData) continue;
    let profile = profileData,
      location = profile.location ?? profile.Location ?? profile;
    for (let source of new Set([location, profile]))
      for (let key of keys) {
        let text = toText(source[key]);
        if (text) return text
      }
  }
  return ""
}
function resolveAddressField(answer, labels, profileKeys) {
  let regularAnswers = answer && "object" == typeof answer ? answer.regular : undefined;
  return findAnswerByLabels(regularAnswers, labels) || findProfileLocationValue(answer, profileKeys)
}
function getAdpAddressTarget(answer) {
  let addressLine = resolveAddressField(
    answer,
    ["Address Line 1", "Address Line1", "Address", "Street Address"],
    ["addressLine", "addressLine1", "address1", "streetAddress"]
  );
  return addressLine.length < 3
    ? null
    : {
      addressLine: addressLine,
      city: resolveAddressField(answer, ["City", "Town", "City/Town", "Town/City"], ["city", "town"]),
      state: resolveAddressField(
        answer,
        ["State", "Province", "Territory", "State / Territory", "Province / Territory", "State/Province"],
        ["state", "province", "territory", "region"]
      ),
      postalCode: resolveAddressField(
        answer,
        ["Postal Code", "Postcode", "Zip", "Zip Code", "ZIP Code"],
        ["postCode", "postalCode", "postal_code", "postcode", "zip", "zipCode"]
      ),
      country: resolveAddressField(answer, ["Country"], ["country"])
    }
}
function stripDiacritics(text) {
  return text.normalize("NFKD").replace(/\p{M}/gu, "")
}
function normalizeText(text) {
  return stripDiacritics(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()
}
function normalizeCountry(country) {
  let countryText = toText(country).replace(/\./g, "");
  return (0, _addressLookup.normalizeCountryInput)(countryText) || normalizeText(countryText)
}
function normalizeRegion(region) {
  let regionText = stripDiacritics(region).trim(),
    prefixMatch = regionText.match(/^([a-z]{2,3})\s*\p{Pd}\s*(\S.*)$/iu);
  if (prefixMatch) {
    let[, codePrefix, regionName] = prefixMatch,
      regionCode = (0, _locationNormalizer.resolveRegionCode)(codePrefix);
    if (regionCode) return regionCode === (0, _locationNormalizer.resolveRegionCode)(regionName)
      ? normalizeText((0, _locationNormalizer.normalizeRegionInput)(regionCode))
      : ""
  }
  return normalizeText((0, _locationNormalizer.normalizeRegionInput)(regionText))
}
let STREET_SUFFIX_ABBREVIATIONS = new Map([
    ["street", "st"],
    ["avenue", "ave"],
    ["boulevard", "blvd"],
    ["road", "rd"],
    ["drive", "dr"],
    ["lane", "ln"],
    ["court", "ct"],
    ["circle", "cir"],
    ["place", "pl"],
    ["terrace", "ter"],
    ["parkway", "pkwy"],
    ["highway", "hwy"],
    ["trail", "trl"],
    ["crescent", "cres"],
    ["parade", "pde"],
    ["way", "way"],
    ["close", "close"]
  ]),
  STREET_SUFFIXES = new Set(STREET_SUFFIX_ABBREVIATIONS.values()),
  DIRECTION_ABBREVIATIONS = new Map([
    ["north", "n"],
    ["south", "s"],
    ["east", "e"],
    ["west", "w"],
    ["northeast", "ne"],
    ["northwest", "nw"],
    ["southeast", "se"],
    ["southwest", "sw"]
  ]),
  DIRECTIONS = new Set(DIRECTION_ABBREVIATIONS.values());
function parseStreetAddress(address) {
  let loweredAddress = address.toLowerCase().replace(/\p{Pd}/gu, "-"),
    unitMatch = loweredAddress.match(/(?:\s+|,\s*|(?=#))(?:(?:apt|apartment|suite|ste|unit|flat)\.?\s*#?\s*|#\s*)([a-z]*\d[a-z\d-]*|[a-z])\.?$/),
    addressWithoutUnit = unitMatch ? loweredAddress.slice(0, unitMatch.index) : loweredAddress,
    rawNumber = addressWithoutUnit.match(/^\d+(?:-\d+|\s+\d+\/\d+|-?[a-z])?(?=\s|,|$)/)?.[0],
    houseNumber = rawNumber?.replace(/-(?=[a-z]$)/, "").replace(/\s+/g, " "),
    streetTokens = normalizeText(addressWithoutUnit.slice(rawNumber?.length ?? 0).replace(/[.'\u2019]/g, "")).split(" "),
    lastToken = streetTokens[streetTokens.length - 1],
    trailingDirection = DIRECTION_ABBREVIATIONS.get(lastToken) ?? lastToken,
    hasTrailingDirection = DIRECTIONS.has(trailingDirection),
    suffixIndex = streetTokens.length - (hasTrailingDirection ? 2 : 1),
    suffix = STREET_SUFFIX_ABBREVIATIONS.get(streetTokens[suffixIndex]) ?? streetTokens[suffixIndex],
    hasSuffix = suffixIndex > 0 && STREET_SUFFIXES.has(suffix);
  return hasSuffix
    && (streetTokens[suffixIndex] = suffix,
      suffixIndex > 1 && (streetTokens[0] = DIRECTION_ABBREVIATIONS.get(streetTokens[0]) ?? streetTokens[0]),
      hasTrailingDirection && (streetTokens[streetTokens.length - 1] = trailingDirection)),
    {
      number: houseNumber,
      unit: unitMatch?.[1],
      street: streetTokens.join(" "),
      streetWithoutSuffix: hasSuffix ? streetTokens.filter((_token, index) => index !== suffixIndex).join(" ") : undefined
    }
}
function isStreetAddressMismatch(targetAddress, candidateAddress) {
  let parsedTarget = parseStreetAddress(targetAddress),
    parsedCandidate = parseStreetAddress(candidateAddress),
    matchesWithoutSuffix = !parsedTarget.streetWithoutSuffix && parsedTarget.street === parsedCandidate.streetWithoutSuffix;
  return !!(!parsedTarget.street
    || parsedTarget.number && parsedTarget.number !== parsedCandidate.number
    || parsedTarget.unit && parsedTarget.unit !== parsedCandidate.unit
    || parsedTarget.street !== parsedCandidate.street && !matchesWithoutSuffix)
}
function isPostalCodeMismatch(postalCode, otherPostalCode, country) {
  let normalizedPostalCode = postalCode.replace(/[\s-]/g, "").toUpperCase(),
    normalizedOtherPostalCode = otherPostalCode.replace(/[\s-]/g, "").toUpperCase();
  if (!normalizedPostalCode || !normalizedOtherPostalCode || normalizedPostalCode === normalizedOtherPostalCode) return false;
  let isZipPlusFourMatch = (!country || "United States" === country)
    && /^\d{5}$/.test(normalizedPostalCode)
    && /^\d{9}$/.test(normalizedOtherPostalCode)
    && normalizedOtherPostalCode.startsWith(normalizedPostalCode);
  return !isZipPlusFourMatch
}
function normalizeLabel(label) {
  return label.replace(/\*+/g, "").replace(/\s+/g, " ").trim().toLocaleLowerCase()
}
function getAdpAddressTargetValue(label, target) {
  return "address line 1" === normalizeLabel(label)
    ? target.addressLine
    : isCityLabel(label)
      ? target.city
      : isAdpAddressRegionLabel(label) ? target.state : isPostalCodeLabel(label) ? target.postalCode : ""
}
function matchesAdpNativeAddressOption(primaryText, secondaryText, target) {
  if (!primaryText || !secondaryText || !target.addressLine || isStreetAddressMismatch(target.addressLine, primaryText)) return false;
  let targetRegion = normalizeRegion(target.state);
  if (target.state && !targetRegion) return false;
  let secondaryParts = secondaryText.split(",").map(part => part.trim()),
    lastPart = secondaryParts.at(-1) || "",
    optionCountry = 2 === secondaryParts.length && targetRegion && normalizeRegion(lastPart) === targetRegion
      ? ""
      : (0, _addressLookup.normalizeCountryInput)(lastPart.replace(/\./g, ""));
  optionCountry && secondaryParts.pop();
  let targetCountry = normalizeCountry(target.country);
  if (optionCountry && targetCountry && optionCountry !== targetCountry) return false;
  let localityText = secondaryParts.join(", "),
    optionPostalCode = localityText.match(/(?:^|[\s,])(\d{5}(?:-\d{4})?|[A-Z]\d[A-Z] ?\d[A-Z]\d|(?:GIR ?0AA|[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}))$/i)?.[1];
  if (optionPostalCode && !matchesPostalCode(target.postalCode, optionPostalCode, targetCountry)) return false;
  let[optionCity, ...regionParts] = (optionPostalCode ? localityText.slice(0, -optionPostalCode.length).replace(/[\s,]+$/, "") : localityText).split(/,\s*/),
    optionRegion = regionParts.join(" ");
  if (target.city && optionCity && normalizeText(optionCity) !== normalizeText(target.city)
    || targetRegion && optionRegion && normalizeRegion(optionRegion) !== targetRegion) return false;
  let hasCityMatch = !!(target.city && optionCity),
    hasRegionMatch = !!(target.state && optionRegion),
    hasPostalCodeMatch = !!(target.postalCode && optionPostalCode);
  return !!(optionCountry && targetCountry && hasCityMatch && (hasRegionMatch || hasPostalCodeMatch))
}
function matchesAdpAddressTargetValue(label, value, target) {
  let targetValue = getAdpAddressTargetValue(label, target);
  if (!value || !targetValue) return false;
  if ("address line 1" === normalizeLabel(label)) return !isStreetAddressMismatch(targetValue, value);
  if (isAdpAddressRegionLabel(label)) {
    let targetRegion = normalizeRegion(targetValue);
    return !!(targetRegion && normalizeRegion(value) === targetRegion)
  }
  return isPostalCodeLabel(label)
    ? matchesPostalCode(targetValue, value, normalizeCountry(target.country))
    : normalizeText(value) === normalizeText(targetValue)
}
function matchesPostalCode(targetPostalCode, postalCode, country) {
  let targetPostalCodeText = toText(targetPostalCode);
  return !isPostalCodeMismatch(targetPostalCodeText, postalCode, country)
    || !isPostalCodeMismatch(postalCode, targetPostalCodeText, country)
}
function isAdpAddressCountryCompatible(country, otherCountry) {
  return !country || !otherCountry || normalizeCountry(country) === normalizeCountry(otherCountry)
}
function isCityLabel(label) {
  return /^(city|town|city\s*\/\s*town|town\s*\/\s*city)$/.test(normalizeLabel(label))
}
function isAdpAddressRegionLabel(label) {
  return /^(state|province|territory|state\s*\/\s*(territory|province)|province\s*\/\s*territory)$/.test(normalizeLabel(label))
}
function isPostalCodeLabel(label) {
  return /^(postal code|postcode|zip|zip code)$/.test(normalizeLabel(label))
}
function isAdpAddressDependentLabel(label) {
  return "county" === normalizeLabel(label) || isCityLabel(label) || isAdpAddressRegionLabel(label) || isPostalCodeLabel(label)
}
