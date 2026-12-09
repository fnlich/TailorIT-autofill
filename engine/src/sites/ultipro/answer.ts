import { STATE_MAP } from "../../constants/general";
import { normalizeFieldLabel } from "../../utils/field-label";
import { resolvePhoneCountryCodeAnswer, toNationalPhoneValue } from "../../core/phone-country-code/index";
import { CANADIAN_PROVINCE_CODES, MONTH_NAME_TO_NUMBER, SHORT_MONTH_NAMES } from "../../constants/sites/shared";
function toValidDateParts(year, month, day) {
  const date = new Date(0);
  date.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
  return Number(year) >= 1 && date.getUTCFullYear() === Number(year) && date.getUTCMonth() + 1 === Number(month) && date.getUTCDate() === Number(day) ? {
    year,
    month,
    day
  } : null;
}
function parseDateParts(rawValue) {
  const text = String(rawValue ?? "").trim();
  if (!text) return null;
  const isoDateMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDateMatch) {
    const [, isoYear, isoMonth, isoDay] = isoDateMatch;
    return toValidDateParts(isoYear, isoMonth, isoDay);
  }
  const yearMonthMatch = text.match(/^(\d{4})-(0?[1-9]|1[0-2])$/);
  if (yearMonthMatch && Number(yearMonthMatch[1]) >= 1) {
    const [, partialYear, partialMonth] = yearMonthMatch;
    return {
      year: partialYear,
      month: partialMonth.padStart(2, "0")
    };
  }
  const slashDateMatch = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashDateMatch) {
    const [, slashMonth, slashDay, slashYear] = slashDateMatch;
    return toValidDateParts(slashYear, slashMonth.padStart(2, "0"), slashDay.padStart(2, "0"));
  }
  const monthNameYearMatch = text.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (monthNameYearMatch) {
    const [, monthName, namedYear] = monthNameYearMatch;
    const monthNumber = MONTH_NAME_TO_NUMBER[monthName.toLowerCase()];
    if (monthNumber && Number(namedYear) >= 1) return {
      year: namedYear,
      month: monthNumber
    };
  }
  const yearOnlyMatch = text.match(/^(\d{4})$/);
  return yearOnlyMatch && Number(yearOnlyMatch[1]) >= 1 ? {
    year: yearOnlyMatch[1]
  } : null;
}
export function getValueForEduExpField(fieldLabel, entry, fieldContext) {
  const normalizedLabel = fieldLabel?.trim() || fieldLabel;
  if (normalizedLabel === "Month") {
    const monthInput = fieldContext?.$input;
    const monthAriaLabel = monthInput?.getAttribute("aria-label")?.toLowerCase().trim() || "";
    const isFromMonth = monthAriaLabel.includes("from");
    const isToMonth = monthAriaLabel.includes("to");
    if (isToMonth && isCurrentEntry(entry)) return "";
    if (isFromMonth && entry.Start) {
      const startDateParts = parseDateParts(entry.Start);
      if (startDateParts?.month) {
        const startMonthIndex = parseInt(startDateParts.month, 10);
        return SHORT_MONTH_NAMES[startMonthIndex] || "";
      }
    } else if (isToMonth && entry.End) {
      const endDateParts = parseDateParts(entry.End);
      if (endDateParts?.month) {
        const endMonthIndex = parseInt(endDateParts.month, 10);
        return SHORT_MONTH_NAMES[endMonthIndex] || "";
      }
    }
    return "";
  }
  if (normalizedLabel === "Year (YYYY)") {
    const yearInput = fieldContext?.$input;
    const yearAriaLabel = yearInput?.getAttribute("aria-label")?.toLowerCase().trim() || "";
    const isFromYear = yearAriaLabel.includes("from");
    const isToYear = yearAriaLabel.includes("to");
    return isToYear && isCurrentEntry(entry) ? "" : isFromYear && entry.Start ? parseDateParts(entry.Start)?.year || "" : isToYear && entry.End && parseDateParts(entry.End)?.year || "";
  }
  if (normalizedLabel === "From") {
    let fromValue = entry.Start || entry.From || entry.From || "";
    if (Array.isArray(fromValue)) fromValue = fromValue[0] ?? "";
    return fromValue;
  }
  if (normalizedLabel === "To") {
    if (isCurrentEntry(entry)) return "";
    let toValue = entry.End || entry.To || entry.To || "";
    if (Array.isArray(toValue)) toValue = toValue[0] ?? "";
    return toValue;
  }
  if (normalizedLabel === "Major") {
    let majorValue = entry.Major ?? entry.Major ?? entry.Study ?? "";
    if (Array.isArray(majorValue)) majorValue = majorValue[0] ?? "";
    return majorValue;
  }
  if (normalizedLabel === "Minor") {
    let minorValue = entry.Minor ?? entry.Minor ?? "";
    if (Array.isArray(minorValue)) minorValue = minorValue[0] ?? "";
    return minorValue;
  }
  if (normalizedLabel === "Level of Education / Degree") {
    let degreeValue = entry[normalizedLabel];
    const fallbackDegree = entry.Degree;
    if (Array.isArray(degreeValue) && degreeValue.length > 0) degreeValue = degreeValue[0];else if (!(typeof degreeValue === "string" && degreeValue.trim())) degreeValue = fallbackDegree ?? "";
    return degreeValue;
  }
  let fieldValue = entry[fieldLabel] ?? "";
  if (Array.isArray(fieldValue)) fieldValue = fieldValue[0] ?? "";
  return fieldValue;
}
function isCurrentEntry(entry) {
  return entry?.isCurrent === true || typeof entry?.To === "string" && /^present$/i.test(entry.To.trim());
}
export function formatAnswer(answer, country = "") {
  if (!answer) return answer;
  const formattedAnswer = {
    ...answer
  };
  if (answer.workExperience) formattedAnswer.workExperience = truncateWorkExperienceLocations(answer.workExperience);
  if (formattedAnswer.regular && "Skills" in formattedAnswer.regular) {
    formattedAnswer.regular = {
      ...formattedAnswer.regular
    };
    delete formattedAnswer.regular.Skills;
  }
  formattedAnswer.regular = injectCountryAnswer(formattedAnswer.regular, country);
  formattedAnswer.regular = normalizeStateAnswers(formattedAnswer.regular);
  formattedAnswer.regular = normalizePhoneAnswers(formattedAnswer.regular);
  return formattedAnswer;
}
function truncateWorkExperienceLocations(workExperience) {
  return Array.isArray(workExperience) ? workExperience.map(experience => ({
    ...experience,
    Location: experience.Location ? experience.Location.substring(0, 20) : ""
  })) : [];
}
function injectCountryAnswer(regular, country) {
  const normalizedCountry = normalizeUltiproCountry(country);
  if (!regular) return normalizedCountry ? (console.info("[Ultipro][Country] injected fresh Autofill Information country", {
    normalizedCountry
  }), {
    Country: normalizedCountry
  }) : regular;
  const countryKeys = Object.keys(regular).filter(key => normalizeFieldLabel(key, {
    loose: true
  }) === "country");
  if (countryKeys.length === 0) return normalizedCountry ? (console.info("[Ultipro][Country] injected fresh Autofill Information country", {
    normalizedCountry
  }), {
    ...regular,
    Country: normalizedCountry
  }) : regular;
  const updatedRegular = {
    ...regular
  };
  for (const countryKey of countryKeys) if (normalizedCountry) updatedRegular[countryKey] = normalizedCountry;
  return updatedRegular;
}
export function normalizeUltiproCountry(country) {
  if (typeof country !== "string") return "";
  const trimmedCountry = country.trim();
  const lowerCountry = trimmedCountry.toLowerCase();
  return lowerCountry ? ["canada", "ca"].includes(lowerCountry) ? "Canada" : ["united kingdom", "uk", "gb", "gbr", "great britain"].includes(lowerCountry) ? "United Kingdom" : ["united states", "united states of america", "usa", "us"].includes(lowerCountry) ? "United States" : trimmedCountry : "";
}
function normalizeStateAnswers(regular) {
  if (!regular) return regular;
  const countryValues = Object.entries(regular).filter(([key]) => normalizeFieldLabel(key, {
    loose: true
  }) === "country").map(([, countryValue]) => normalizeUltiproCountry(countryValue)).filter(Boolean);
  const uniqueCountries = new Set(countryValues);
  const resolvedCountry = uniqueCountries.size === 1 ? countryValues[0] : "";
  const hasCountryAnswer = countryValues.length > 0;
  const normalizedRegular = {
    ...regular
  };
  for (const fieldKey of Object.keys(normalizedRegular)) {
    const normalizedKey = normalizeFieldLabel(fieldKey, {
      loose: true
    }).replace(/\s/g, "");
    if (["state", "province", "stateprovince", "provincestate", "stateprovinceterritory"].includes(normalizedKey)) {
      const stateValue = normalizedRegular[fieldKey];
      const stateCode = typeof stateValue === "string" ? stateValue.trim().toUpperCase() : "";
      const shouldExpandState = !hasCountryAnswer || resolvedCountry === "Canada" && CANADIAN_PROVINCE_CODES.has(stateCode) || resolvedCountry === "United Kingdom" && ["ENG", "NIR", "SCT", "WLS"].includes(stateCode) || resolvedCountry === "United States" && !CANADIAN_PROVINCE_CODES.has(stateCode) && stateCode.length === 2;
      if (shouldExpandState && stateCode && STATE_MAP[stateCode]) normalizedRegular[fieldKey] = STATE_MAP[stateCode];
    }
  }
  return normalizedRegular;
}
function normalizePhoneAnswers(regular) {
  if (!regular) return regular;
  const normalizedRegular = {
    ...regular
  };
  const phoneCountryCode = resolvePhoneCountryCodeAnswer({
    regular: normalizedRegular
  });
  for (const fieldKey of Object.keys(normalizedRegular)) {
    const cleanedLabel = fieldKey.trim().replace(/(?:\s*\((?:required|optional)\)|\s*[*:])+\s*$/i, "").trim();
    if (/^(?:(?:primary|secondary|alternate|home|work|mobile|cell|business|contact|emergency|preferred)\s+)*(?:phone|telephone|mobile|cell)(?:\s+(?:phone|telephone))?(?:\s+(?:number|no\.?))?(?:\s*#?\d+)?\s*\*?$/i.test(cleanedLabel)) {
      const phoneValue = normalizedRegular[fieldKey];
      if (typeof phoneValue === "string" && phoneValue.trim()) {
        const phoneDigits = phoneValue.replace(/\D/g, "");
        if (phoneDigits.length >= 7) normalizedRegular[fieldKey] = toNationalPhoneValue(phoneValue.trim(), phoneCountryCode);
      }
    }
  }
  return normalizedRegular;
}
