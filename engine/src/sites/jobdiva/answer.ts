import { FIELD_TYPE } from "../../constants/core-enums";
import { LOCAL_PHONE_DESCRIPTION, stripPhoneCountryCodePrefix, decomposePhone } from "../../core/phone-country-code/index";
import { parsePhonePrefix } from "../../utils/phone";
import { PHONE_COUNTRY_CODE_LABEL } from "../../constants/core";
import { JOBDIVA_PHONE_TYPE_LABEL, COUNTRY_ALIASES, MONTH_ALIASES, STATE_LABELS, HAS_STATE_ANSWER_STATE_LABELS } from "../../constants/sites/jobdiva";
import { MONTH_NAMES } from "../../constants/sites/shared";
export { PHONE_COUNTRY_CODE_LABEL as JOBDIVA_PHONE_COUNTRY_CODE_LABEL };
export { JOBDIVA_PHONE_TYPE_LABEL };
export const JOBDIVA_PHONE_WITH_COUNTRY_CODE_DESCRIPTION = LOCAL_PHONE_DESCRIPTION;
function normalizeCountryKey(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/gi, " ").trim().toLowerCase();
}
export function resolveJobdivaCountryOption(country, options) {
  const countryKey = normalizeCountryKey(country);
  if (!countryKey) return null;
  const optionsByKey = options.reduce((optionMap, option) => {
    const optionKey = normalizeCountryKey(option);
    if (!optionKey) return optionMap;
    const keyOptions = optionMap.get(optionKey) || [];
    keyOptions.push(option);
    optionMap.set(optionKey, keyOptions);
    return optionMap;
  }, new Map());
  const candidateKeys = [countryKey, ...(COUNTRY_ALIASES[countryKey] || []).map(normalizeCountryKey)];
  const matches = Array.from(new Set(candidateKeys.flatMap(key => optionsByKey.get(key) || [])));
  return matches.length === 1 ? matches[0] : null;
}
export function prepareJobdivaAnswerRequestRules(rules) {
  return rules.flatMap(rule => {
    if (rule.type !== FIELD_TYPE.SECTION || rule.label.trim().toLowerCase() !== "phone") return [rule];
    const children = rule.children || [];
    const typeRule = children.find(child => child.label.trim().toLowerCase() === "type");
    const countryRule = children.find(child => child.label.trim().toLowerCase() === "country");
    const textRule = children.find(child => child.label.trim().toLowerCase() === "text");
    return countryRule && textRule ? [...(typeRule ? [{
      ...typeRule,
      label: JOBDIVA_PHONE_TYPE_LABEL
    }] : []), {
      ...countryRule,
      label: PHONE_COUNTRY_CODE_LABEL
    }, {
      ...textRule,
      label: rule.label,
      description: JOBDIVA_PHONE_WITH_COUNTRY_CODE_DESCRIPTION
    }] : [rule];
  });
}
function firstText(value) {
  return Array.isArray(value) ? value.map(firstText).find(Boolean) || "" : typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : "";
}
function stripPhoneCountryCode(phone, country?) {
  const strippedPhone = stripPhoneCountryCodePrefix(phone, country);
  return strippedPhone.replace(/\D/g, "") || strippedPhone || phone;
}
function extractNationalNumber(phone, countryCode) {
  const phoneText = firstText(phone);
  if (!phoneText) return "";
  const parsedPhone = parsePhonePrefix(phoneText);
  const countryDigits = firstText(countryCode).replace(/\D/g, "");
  const hasPlusPrefix = /^\(?\+/.test(phoneText);
  return parsedPhone.dialCode && (hasPlusPrefix || parsedPhone.dialCode === countryDigits) ? parsedPhone.nationalNumber : phoneText.replace(/\D/g, "") || phoneText;
}
function isNorthAmericanPhone(phone, country?) {
  return decomposePhone(phone, country).dialCode === "1";
}
function parseMonthYear(value) {
  const text = firstText(value).trim().toLowerCase();
  if (!text) return null;
  const numericMatch = /^(\d{4})(?:[-/](\d{1,2})(?:[-/](\d{1,2}))?)?$/.exec(text);
  if (numericMatch) {
    const year = Number(numericMatch[1]);
    const month = Number(numericMatch[2] || 1);
    const day = Number(numericMatch[3] || 1);
    const date = new Date(0);
    return (date.setUTCFullYear(year, month - 1, day), year < 1 || date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) ? null : {
      year: numericMatch[1],
      month: numericMatch[2] ? MONTH_NAMES[month - 1] : ""
    };
  }
  const textMatch = /^([a-z]+)\.?(?:\s+(\d{1,2})(?:st|nd|rd|th)?[,]?)?(?:\s+(\d{4}))?$/.exec(text);
  if (!textMatch || !MONTH_ALIASES[textMatch[1]] || textMatch[3] && Number(textMatch[3]) < 1 || textMatch[2] && !textMatch[3]) return null;
  if (textMatch[2]) {
    const monthNumber = MONTH_NAMES.indexOf(MONTH_ALIASES[textMatch[1]]) + 1;
    const date = new Date(0);
    date.setUTCFullYear(Number(textMatch[3]), monthNumber - 1, Number(textMatch[2]));
    if (date.getUTCMonth() + 1 !== monthNumber || date.getUTCDate() !== Number(textMatch[2])) return null;
  }
  return {
    month: MONTH_ALIASES[textMatch[1]],
    year: textMatch[3] || ""
  };
}
function getMonthName(value) {
  return parseMonthYear(value)?.month || "";
}
function getYear(value) {
  return parseMonthYear(value)?.year || "";
}
function isTruthyFlag(value) {
  if (value === true || value === 1) return true;
  const text = firstText(value).toLowerCase();
  return text === "true" || text === "yes" || text === "1";
}
function normalizeDateFields(item) {
  const fromMonthValue = item["From Month"] || item.From || item.from || item.Start || item.start;
  const fromYearValue = item["From Year"] || item.Start || item.start || item.From || item.from;
  const fromMonth = getMonthName(fromMonthValue);
  if (fromMonth) {
    item.From = item.From || fromMonth;
    item["From Month"] = item["From Month"] || fromMonth;
  }
  const fromYear = getYear(fromYearValue);
  if (fromYear) item["From Year"] = item["From Year"] || fromYear;
  const isCurrent = isTruthyFlag(item.isCurrent ?? item.is_current);
  const toMonthValue = isCurrent ? item.End || item.end || item["To Month"] || item.To || item.to : item["To Month"] || item.To || item.to || item.End || item.end;
  const toYearValue = isCurrent ? item.End || item.end || item["To Year"] || item.To || item.to : item["To Year"] || item.End || item.end || item.To || item.to;
  const toMonth = getMonthName(toMonthValue);
  if (toMonth) {
    item.To = isCurrent ? toMonth : item.To || toMonth;
    item["To Month"] = isCurrent ? toMonth : item["To Month"] || toMonth;
  }
  const toYear = getYear(toYearValue);
  if (toYear) item["To Year"] = isCurrent ? toYear : item["To Year"] || toYear;
}
function normalizeCountryName(country) {
  const normalized = String(country ?? "").trim().toLowerCase();
  return normalized ? normalized === "canada" || normalized === "ca" ? "Canada" : normalized === "us" || normalized === "usa" || normalized === "united states" || normalized === "united states of america" ? "United States" : "" : "";
}
function hasStateAnswer(regular) {
  return Object.keys(regular).some(key => !!HAS_STATE_ANSWER_STATE_LABELS.has(key) && firstText(regular[key]) !== "");
}
function fillStateAnswer(answer) {
  if (hasStateAnswer(answer.regular)) return;
  const state = firstText(answer.state);
  if (state) for (const label of STATE_LABELS) answer.regular[label] = state;
}
export function normalizeJobdivaPhoneValue(value, country?) {
  if (value == null) return null;
  if (Array.isArray(value)) {
    const firstValue = value.find(item => item != null && String(item).trim() !== "");
    return firstValue === undefined ? null : normalizeJobdivaPhoneValue(firstValue, country);
  }
  if (typeof value === "string") {
    const text = value.trim();
    if (!text) return null;
    if (text.startsWith("{") && text.endsWith("}") || text.startsWith("[") && text.endsWith("]")) try {
      return normalizeJobdivaPhoneValue(JSON.parse(text), country);
    } catch {}
    return {
      type: "",
      country: isNorthAmericanPhone(text) ? normalizeCountryName(country) : "",
      text: stripPhoneCountryCode(text)
    };
  }
  if (typeof value === "number") return normalizeJobdivaPhoneValue(String(value), country);
  if (typeof value !== "object") return null;
  const phoneObject = value;
  const phoneText = firstText(phoneObject.text) || firstText(phoneObject.phone) || firstText(phoneObject.value) || firstText(phoneObject.number);
  const phoneType = firstText(phoneObject.type);
  const phoneCountry = firstText(phoneObject.country);
  const normalizedPhoneCountry = normalizeCountryName(phoneCountry);
  const fallbackCountry = normalizeCountryName(country);
  const isNorthAmerican = isNorthAmericanPhone(phoneText, phoneCountry || normalizedPhoneCountry);
  return phoneText || phoneType || phoneCountry ? {
    type: phoneType,
    country: isNorthAmerican ? normalizedPhoneCountry || phoneCountry || fallbackCountry : normalizedPhoneCountry || phoneCountry,
    text: stripPhoneCountryCode(phoneText, phoneCountry || normalizedPhoneCountry)
  } : null;
}
export function formatAnswer(answer) {
  if (!answer) return answer;
  answer.education = Array.isArray(answer.education) ? answer.education : [];
  answer.workExperience = Array.isArray(answer.workExperience) ? answer.workExperience : [];
  answer.regular = answer.regular || {};
  const country = normalizeCountryName(answer.country) || firstText(answer.country);
  if (country) answer.regular.Country = country;
  fillStateAnswer(answer);
  const hasSplitPhoneFields = answer.regular["Phone - type"] != null || answer.regular["Phone - country"] != null || answer.regular["Phone - text"] != null;
  const hasPhoneLabelFields = answer.regular[JOBDIVA_PHONE_TYPE_LABEL] != null || answer.regular[PHONE_COUNTRY_CODE_LABEL] != null;
  const phone = hasPhoneLabelFields ? {
    type: firstText(answer.regular[JOBDIVA_PHONE_TYPE_LABEL]),
    country: firstText(answer.regular[PHONE_COUNTRY_CODE_LABEL]),
    text: extractNationalNumber(answer.regular.Phone, answer.regular[PHONE_COUNTRY_CODE_LABEL])
  } : normalizeJobdivaPhoneValue(hasSplitPhoneFields ? {
    type: answer.regular["Phone - type"],
    country: answer.regular["Phone - country"],
    text: answer.regular["Phone - text"] || answer.regular.Phone
  } : answer.regular.Phone, answer.country);
  if (phone) answer.regular.Phone = phone;
  if (hasSplitPhoneFields || hasPhoneLabelFields) {
    delete answer.regular["Phone - type"];
    delete answer.regular["Phone - country"];
    delete answer.regular["Phone - text"];
    delete answer.regular[JOBDIVA_PHONE_TYPE_LABEL];
    delete answer.regular[PHONE_COUNTRY_CODE_LABEL];
  }
  answer.education.forEach(education => {
    if (education && typeof education === "object") normalizeDateFields(education);
  });
  answer.workExperience.forEach(experience => {
    if (experience && typeof experience === "object") normalizeDateFields(experience);
  });
  return answer;
}
