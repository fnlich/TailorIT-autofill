var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getValueForEduExpField", () => getValueForEduExpField),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer),
  parcelHelpers.export(exports, "normalizeUltiproCountry", () => normalizeUltiproCountry);
var _constants = require("~constants"),
  _fieldLabel = require("~utils/fieldLabel"),
  _phoneCountryCode = require("~core/phone-country-code");
let MONTH_NAME_TO_NUMBER = {
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12"
};
function toValidDateParts(year, month, day) {
  let date = new Date(0);
  return date.setUTCFullYear(Number(year), Number(month) - 1, Number(day)),
    Number(year) >= 1
      && date.getUTCFullYear() === Number(year)
      && date.getUTCMonth() + 1 === Number(month)
      && date.getUTCDate() === Number(day)
      ? { year: year, month: month, day: day }
      : null
}
function parseDateParts(rawValue) {
  let text = String(rawValue ?? "").trim();
  if (!text) return null;
  let isoDateMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDateMatch) {
    let[, isoYear, isoMonth, isoDay] = isoDateMatch;
    return toValidDateParts(isoYear, isoMonth, isoDay)
  }
  let yearMonthMatch = text.match(/^(\d{4})-(0?[1-9]|1[0-2])$/);
  if (yearMonthMatch && Number(yearMonthMatch[1]) >= 1) {
    let[, partialYear, partialMonth] = yearMonthMatch;
    return { year: partialYear, month: partialMonth.padStart(2, "0") }
  }
  let slashDateMatch = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashDateMatch) {
    let[, slashMonth, slashDay, slashYear] = slashDateMatch;
    return toValidDateParts(slashYear, slashMonth.padStart(2, "0"), slashDay.padStart(2, "0"))
  }
  let monthNameYearMatch = text.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (monthNameYearMatch) {
    let[, monthName, namedYear] = monthNameYearMatch,
      monthNumber = MONTH_NAME_TO_NUMBER[monthName.toLowerCase()];
    if (monthNumber && Number(namedYear) >= 1) return { year: namedYear, month: monthNumber }
  }
  let yearOnlyMatch = text.match(/^(\d{4})$/);
  return yearOnlyMatch && Number(yearOnlyMatch[1]) >= 1 ? { year: yearOnlyMatch[1] } : null
}
function getValueForEduExpField(fieldLabel, entry, fieldContext) {
  let normalizedLabel = fieldLabel?.trim() || fieldLabel;
  if ("Month" === normalizedLabel) {
    let monthInput = fieldContext?.$input,
      monthAriaLabel = monthInput?.getAttribute("aria-label")?.toLowerCase().trim() || "",
      isFromMonth = monthAriaLabel.includes("from"),
      isToMonth = monthAriaLabel.includes("to");
    if (isToMonth && isCurrentEntry(entry)) return "";
    let monthAbbreviations = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    if (isFromMonth && entry.Start) {
      let startDateParts = parseDateParts(entry.Start);
      if (startDateParts?.month) {
        let startMonthIndex = parseInt(startDateParts.month, 10);
        return monthAbbreviations[startMonthIndex] || ""
      }
    } else if (isToMonth && entry.End) {
      let endDateParts = parseDateParts(entry.End);
      if (endDateParts?.month) {
        let endMonthIndex = parseInt(endDateParts.month, 10);
        return monthAbbreviations[endMonthIndex] || ""
      }
    }
    return ""
  }
  if ("Year (YYYY)" === normalizedLabel) {
    let yearInput = fieldContext?.$input,
      yearAriaLabel = yearInput?.getAttribute("aria-label")?.toLowerCase().trim() || "",
      isFromYear = yearAriaLabel.includes("from"),
      isToYear = yearAriaLabel.includes("to");
    return isToYear && isCurrentEntry(entry)
      ? ""
      : isFromYear && entry.Start
        ? parseDateParts(entry.Start)?.year || ""
        : isToYear && entry.End && parseDateParts(entry.End)?.year || ""
  }
  if ("From" === normalizedLabel) {
    let fromValue = entry.Start || entry.From || entry.From || "";
    return Array.isArray(fromValue) && (fromValue = fromValue[0] ?? ""),
      fromValue
  }
  if ("To" === normalizedLabel) {
    if (isCurrentEntry(entry)) return "";
    let toValue = entry.End || entry.To || entry.To || "";
    return Array.isArray(toValue) && (toValue = toValue[0] ?? ""), toValue
  }
  if ("Major" === normalizedLabel) {
    let majorValue = entry.Major ?? entry.Major ?? entry.Study ?? "";
    return Array.isArray(majorValue) && (majorValue = majorValue[0] ?? ""),
      majorValue
  }
  if ("Minor" === normalizedLabel) {
    let minorValue = entry.Minor ?? entry.Minor ?? "";
    return Array.isArray(minorValue) && (minorValue = minorValue[0] ?? ""),
      minorValue
  }
  if ("Level of Education / Degree" === normalizedLabel) {
    let degreeValue = entry[normalizedLabel],
      fallbackDegree = entry.Degree;
    return Array.isArray(degreeValue) && degreeValue.length > 0
      ? degreeValue = degreeValue[0]
      : "string" == typeof degreeValue && degreeValue.trim() || (degreeValue = fallbackDegree ?? ""),
      degreeValue
  }
  let fieldValue = entry[fieldLabel] ?? "";
  return Array.isArray(fieldValue) && (fieldValue = fieldValue[0] ?? ""),
    fieldValue
}
function isCurrentEntry(entry) {
  return entry?.isCurrent === true || "string" == typeof entry?.To && /^present$/i.test(entry.To.trim())
}
function formatAnswer(answer, country = "") {
  if (!answer) return answer;
  let formattedAnswer = { ...answer };
  return answer.workExperience && (formattedAnswer.workExperience = truncateWorkExperienceLocations(answer.workExperience)),
    formattedAnswer.regular
      && "Skills" in formattedAnswer.regular
      && (formattedAnswer.regular = { ...formattedAnswer.regular },
        delete formattedAnswer.regular.Skills),
    formattedAnswer.regular = injectCountryAnswer(formattedAnswer.regular, country),
    formattedAnswer.regular = normalizeStateAnswers(formattedAnswer.regular),
    formattedAnswer.regular = normalizePhoneAnswers(formattedAnswer.regular),
    formattedAnswer
}
function truncateWorkExperienceLocations(workExperience) {
  return Array.isArray(workExperience)
    ? workExperience.map(experience => ({
      ...experience,
      Location: experience.Location ? experience.Location.substring(0, 20) : ""
    }))
    : []
}
function injectCountryAnswer(regular, country) {
  let normalizedCountry = normalizeUltiproCountry(country);
  if (!regular)
    return normalizedCountry
      ? (console.info(
        "[Ultipro][Country] injected fresh Autofill Information country",
        { normalizedCountry: normalizedCountry }
      ),
        { Country: normalizedCountry })
      : regular;
  let countryKeys = Object.keys(regular).filter(key => "country" === (0, _fieldLabel.normalizeFieldLabel)(key, { loose: true }));
  if (0 === countryKeys.length)
    return normalizedCountry
      ? (console.info(
        "[Ultipro][Country] injected fresh Autofill Information country",
        { normalizedCountry: normalizedCountry }
      ),
        { ...regular, Country: normalizedCountry })
      : regular;
  let updatedRegular = { ...regular };
  for (let countryKey of countryKeys)
    normalizedCountry && (updatedRegular[countryKey] = normalizedCountry);
  return updatedRegular
}
function normalizeUltiproCountry(country) {
  if ("string" != typeof country) return "";
  let trimmedCountry = country.trim(),
    lowerCountry = trimmedCountry.toLowerCase();
  return lowerCountry
    ? ["canada", "ca"].includes(lowerCountry)
      ? "Canada"
      : ["united kingdom", "uk", "gb", "gbr", "great britain"].includes(lowerCountry)
        ? "United Kingdom"
        : ["united states", "united states of america", "usa", "us"].includes(lowerCountry) ? "United States" : trimmedCountry
    : ""
}
function normalizeStateAnswers(regular) {
  if (!regular) return regular;
  let canadianProvinceCodes = new Set(["AB", "BC", "MB", "NB", "NL", "NS", "ON", "PE", "QC", "SK", "NT", "NU", "YT"]),
    countryValues = Object
      .entries(regular)
      .filter(([key]) => "country" === (0, _fieldLabel.normalizeFieldLabel)(key, { loose: true }))
      .map(([, countryValue]) => normalizeUltiproCountry(countryValue))
      .filter(Boolean),
    uniqueCountries = new Set(countryValues),
    resolvedCountry = 1 === uniqueCountries.size ? countryValues[0] : "",
    hasCountryAnswer = countryValues.length > 0,
    normalizedRegular = { ...regular };
  for (let fieldKey of Object.keys(normalizedRegular)) {
    let normalizedKey = (0, _fieldLabel.normalizeFieldLabel)(fieldKey, { loose: true }).replace(/\s/g, "");
    if (["state", "province", "stateprovince", "provincestate", "stateprovinceterritory"].includes(normalizedKey)) {
      let stateValue = normalizedRegular[fieldKey],
        stateCode = "string" == typeof stateValue ? stateValue.trim().toUpperCase() : "",
        shouldExpandState = !hasCountryAnswer
          || "Canada" === resolvedCountry && canadianProvinceCodes.has(stateCode)
          || "United Kingdom" === resolvedCountry && ["ENG", "NIR", "SCT", "WLS"].includes(stateCode)
          || "United States" === resolvedCountry && !canadianProvinceCodes.has(stateCode) && 2 === stateCode.length;
      shouldExpandState
        && stateCode
        && _constants.STATE_MAP[stateCode]
        && (normalizedRegular[fieldKey] = _constants.STATE_MAP[stateCode])
    }
  }
  return normalizedRegular
}
function normalizePhoneAnswers(regular) {
  if (!regular) return regular;
  let normalizedRegular = { ...regular },
    phoneCountryCode = (0, _phoneCountryCode.resolvePhoneCountryCodeAnswer)({ regular: normalizedRegular });
  for (let fieldKey of Object.keys(normalizedRegular)) {
    let cleanedLabel = fieldKey.trim().replace(/(?:\s*\((?:required|optional)\)|\s*[*:])+\s*$/i, "").trim();
    if (/^(?:(?:primary|secondary|alternate|home|work|mobile|cell|business|contact|emergency|preferred)\s+)*(?:phone|telephone|mobile|cell)(?:\s+(?:phone|telephone))?(?:\s+(?:number|no\.?))?(?:\s*#?\d+)?\s*\*?$/i.test(cleanedLabel)) {
      let phoneValue = normalizedRegular[fieldKey];
      if ("string" == typeof phoneValue && phoneValue.trim()) {
        let phoneDigits = phoneValue.replace(/\D/g, "");
        phoneDigits.length >= 7
          && (normalizedRegular[fieldKey] = (0, _phoneCountryCode.toNationalPhoneValue)(phoneValue.trim(), phoneCountryCode))
      }
    }
  }
  return normalizedRegular
}
