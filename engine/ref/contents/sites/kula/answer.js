var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _constants = require("~constants"),
  _country = require("~constants/country");
function formatAddress(address) {
  if (!address || "string" != typeof address) return;
  let parts = address.split(",").map(part => part.trim()).filter(Boolean),
    nonNumericParts = parts.filter(part => !/\d/.test(part));
  if (0 === nonNumericParts.length) {
    let cleanedAddress = address.replace(/\d+/g, "").replace(/[, ]+/g, " ").trim();
    return cleanedAddress || address.trim()
  }
  let stateIndex = -1;
  for (let i = 0; i < nonNumericParts.length; i++) {
    let candidate = nonNumericParts[i].toUpperCase().trim();
    if (_constants.STATE_MAP[candidate]) {
      stateIndex = i;
      break
    }
  }
  if (-1 === stateIndex) return nonNumericParts.join(", ") || address.trim();
  let stateCode = nonNumericParts[stateIndex].toUpperCase().trim(),
    stateName = _constants.STATE_MAP[stateCode] || nonNumericParts[stateIndex],
    city = nonNumericParts[stateIndex - 1] || "",
    nextPart = nonNumericParts[stateIndex + 1],
    canadianProvinces = new Set(["AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "ON", "PE", "QC", "SK", "YT"]),
    ukCountries = new Set(["ENG", "NIR", "SCT", "WLS"]),
    country = nextPart && !_constants.STATE_MAP[nextPart.toUpperCase().trim()] ? nextPart : undefined;
  country
    || (country = canadianProvinces.has(stateCode) ? "Canada" : ukCountries.has(stateCode) ? "United Kingdom" : "United States");
  let formattedAddress = [city, stateName, country].filter(Boolean).join(", ");
  return formattedAddress || address.trim()
}
function formatLocation(location) {
  if (!location || "string" != typeof location) return location;
  let parts = location.split(",").map(part => part.trim()).filter(Boolean);
  if (0 === parts.length) return location;
  let lastPart = parts[parts.length - 1].toLowerCase().replace(/\./g, ""),
    canadianProvinces = new Set(["AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "ON", "PE", "QC", "SK", "YT"]),
    ukCountries = new Set(["ENG", "NIR", "SCT", "WLS"]),
    secondLastPart = parts[parts.length - 2]?.toUpperCase() || "",
    isCanadianProvince = canadianProvinces.has(secondLastPart)
      || Object.entries(_constants.STATE_MAP)
        .some(([code, stateName]) => canadianProvinces.has(code) && stateName.toUpperCase() === secondLastPart),
    countryCode = /^(us|usa|united states|united states of america)$/.test(lastPart)
      ? "us"
      : /^(can|canada)$/.test(lastPart) || "ca" === lastPart && isCanadianProvince
        ? "ca"
        : /^(uk|gb|gbr|united kingdom|great britain)$/.test(lastPart) ? "uk" : "",
    isKnownCountry = (0, _country.COUNTRY_OPTIONS).some(countryOption => countryOption.label.toLowerCase() === lastPart),
    hasCountry = isKnownCountry || !!countryCode,
    formattedParts = parts.map((part, index) => {
      if (hasCountry && index === parts.length - 1) return "ca" === countryCode && /^(ca|can)$/.test(lastPart) ? "Canada" : part;
      let upperPart = part.toUpperCase();
      return !_constants.STATE_MAP[upperPart]
        || hasCountry && !countryCode
        || "ca" === countryCode && !canadianProvinces.has(upperPart)
        || "uk" === countryCode && !ukCountries.has(upperPart)
        || "us" === countryCode && (canadianProvinces.has(upperPart) || ukCountries.has(upperPart))
        ? part
        : _constants.STATE_MAP[upperPart]
    });
  return formattedParts.join(", ")
}
function isMonthYearDate(value) {
  return "string" == typeof value && /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\s+\d{4}$/i.test(value.trim())
}
function hasValue(record, key) {
  if (!(key in record)) return false;
  let value = record[key];
  return null != value && !("string" == typeof value && "" === value.trim())
}
function formatMonthYear(value) {
  if ("string" != typeof value || "" === value.trim()) return;
  if (isMonthYearDate(value)) return value.trim();
  let isoMatch = value.trim().match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
  if (isoMatch) {
    let year = Number(isoMatch[1]),
      month = Number(isoMatch[2]),
      day = Number(isoMatch[3] ?? 1),
      date = new Date(0);
    if (date.setUTCFullYear(year, month - 1, day),
      date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day)
      return
  }
  let parsedDate = (0, _dayjsDefault.default)(value.trim());
  return parsedDate.isValid() ? parsedDate.format("MMM YYYY") : undefined
}
function copyFieldAliases(record, aliasPairs) {
  let result = { ...record };
  for (let[sourceKey, targetKey]of aliasPairs) {
    if (hasValue(result, targetKey) || !hasValue(result, sourceKey)) continue;
    let value = /date/i.test(targetKey) ? formatMonthYear(result[sourceKey]) : result[sourceKey];
    undefined !== value && (result[targetKey] = value)
  }
  return result
}
function fillCurrentEndDate(experience) {
  if (experience?.isCurrent !== true) return experience;
  let endDate = experience["End Date"];
  return isMonthYearDate(endDate) ? experience : {
    ...experience,
    "End Date": (0, _dayjsDefault.default)().format("MMM YYYY")
  }
}
function formatAnswer(answer) {
  if (answer?.regular) {
    let addressKeys = ["Address", "address", "Home Address"];
    for (let key of addressKeys)
      if (key in answer.regular) {
        let formattedAddress = formatAddress(answer.regular[key]);
        formattedAddress && (answer.regular[key] = formattedAddress)
      }
    let locationKeys = ["Location", "location", "Preferred Location", "City"];
    for (let key of locationKeys)
      if (key in answer.regular) {
        let formattedLocation = formatLocation(answer.regular[key]);
        formattedLocation && (answer.regular[key] = formattedLocation)
      }
  }
  return answer?.education
    && Array.isArray(answer.education)
    && (answer.education = answer.education.map(education => {
      if (!education || "object" != typeof education) return education;
      let mappedEducation = copyFieldAliases(
        education,
        [["School", "Institution"], ["Study", "Discipline"], ["Start", "Start Date"], ["End", "End Date"]]
      );
      return copyFieldAliases(mappedEducation, [
        ["Raw Degree", "rawDegree"],
        ["Degree", "rawDegree"],
        ["Raw Major", "rawMajor"],
        ["Discipline", "rawMajor"],
        ["Major", "rawMajor"]
      ])
    })),
    answer?.workExperience
      && Array.isArray(answer.workExperience)
      && (answer.workExperience = answer.workExperience.map(experience => {
        if (!experience || "object" != typeof experience) return experience;
        let mappedExperience = copyFieldAliases(
            experience,
            [["Start", "Start Date"], ["End", "End Date"], ["jobDescriptions", "Summary"]]
          ),
          normalizedExperience = fillCurrentEndDate(copyFieldAliases(mappedExperience, [["Company", "rawCompany"]]));
        return "Location" in normalizedExperience
          ? {
            ...normalizedExperience,
            Location: formatLocation(normalizedExperience.Location)
          }
          : normalizedExperience
      })),
    answer
}
