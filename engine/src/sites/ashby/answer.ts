import { applyCoverLetterTextToAnswer } from "../../fill/methods/cover-letter";
import { answerRules, educationSection } from "./rules-contract";
function pickFirstValue(source, keys) {
  for (const key of keys) {
    const value = source?.[key];
    if (value != null) {
      if (Array.isArray(value)) {
        const firstNonEmpty = value.find(item => String(item ?? "").trim() !== "");
        if (firstNonEmpty != null) return firstNonEmpty;
        continue;
      }
      if (String(value).trim() !== "") return value;
    }
  }
  return "";
}
function toMonthNumber(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  if (/^\d{1,2}$/.test(text)) {
    const monthNumber = Number(text);
    if (monthNumber >= 1 && monthNumber <= 12) return String(monthNumber);
  }
  return answerRules.monthNameToNumber()[text.toLowerCase()] ?? "";
}
function isPresentValue(value) {
  if (value === true || value === 1) return true;
  const text = String(value ?? "").trim().toLowerCase();
  return !!text && (answerRules.presentLikeValues().includes(text) || text.includes(answerRules.presentKeyword()));
}
function isTrueToken(value) {
  if (value === true || value === 1) return true;
  const text = String(value ?? "").trim().toLowerCase();
  return answerRules.booleanTrueTokens().includes(text);
}
export function parseAshbyMonthYear(value) {
  const text = String(value ?? "").trim();
  const emptyResult = {
    month: "",
    year: "",
    present: false
  };
  if (!text) return emptyResult;
  if (isPresentValue(text)) return {
    month: "",
    year: "",
    present: true
  };
  let match = text.match(/^(\d{4})[\/\-.](\d{1,2})(?:[\/\-.]\d{1,2})?$/);
  return match ? {
    year: match[1],
    month: toMonthNumber(match[2]),
    present: false
  } : (match = text.match(/^(\d{1,2})[\/\-.](\d{4})$/)) || (match = text.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t)?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b[\s,\/\-.]*(\d{4})/i)) ? {
    month: toMonthNumber(match[1]),
    year: match[2],
    present: false
  } : (match = text.match(/(\d{4})[\s,\/\-.]*\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t)?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i)) ? {
    year: match[1],
    month: toMonthNumber(match[2]),
    present: false
  } : (match = text.match(/\b(\d{4})\b/)) ? {
    month: "",
    year: match[1],
    present: false
  } : emptyResult;
}
export function normalizeAshbyDateInputValue(value) {
  const text = String(value ?? "").trim();
  if (!hasMonthName(text)) return text;
  const dayFirstMatch = text.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+),?\s+(\d{4})$/i);
  const monthFirstMatch = text.match(/^([a-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i);
  if (dayFirstMatch || monthFirstMatch) {
    const day = dayFirstMatch?.[1] ?? monthFirstMatch[2];
    const month = toMonthNumber(dayFirstMatch?.[2] ?? monthFirstMatch[1]);
    const year = dayFirstMatch?.[3] ?? monthFirstMatch[3];
    if (!month) return text;
    const date = new Date(0);
    return (date.setUTCFullYear(Number(year), Number(month) - 1, Number(day)), date.getUTCFullYear() !== Number(year) || date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day)) ? text : `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }
  if (!/^(?:[a-z]+[\s,\/.-]+\d{4}|\d{4}[\s,\/.-]+[a-z]+)$/i.test(text)) return text;
  const monthYear = parseAshbyMonthYear(text);
  return monthYear.month && monthYear.year && !monthYear.present ? answerRules.dateInputValue(monthYear.year, monthYear.month.padStart(2, "0")) : text;
}
function hasMonthName(text) {
  return /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t)?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i.test(text);
}
function getMonthYear(entry, monthKeys, yearKeys) {
  return {
    month: String(pickFirstValue(entry, monthKeys) ?? "").trim(),
    year: String(pickFirstValue(entry, yearKeys) ?? "").trim()
  };
}
function normalizeEducationEntry(education) {
  const entry = {
    ...education
  };
  const school = String(pickFirstValue(entry, answerRules.schoolKeys()) ?? "").trim();
  const degree = String(pickFirstValue(entry, answerRules.degreeKeys()) ?? "").trim();
  const fieldOfStudyKeys = answerRules.fieldOfStudyKeys();
  const fieldOfStudy = String(pickFirstValue(entry, fieldOfStudyKeys) ?? "").trim();
  const startMonthKeys = answerRules.startMonthKeys();
  const startYearKeys = answerRules.startYearKeys();
  const endMonthKeys = answerRules.endMonthKeys();
  const endYearKeys = answerRules.endYearKeys();
  const startDate = getMonthYear(entry, startMonthKeys, startYearKeys);
  const endDate = getMonthYear(entry, endMonthKeys, endYearKeys);
  const currentValue = pickFirstValue(entry, answerRules.currentKeys()) ?? "";
  const isCurrent = isTrueToken(currentValue) || isPresentValue(currentValue);
  if (school) entry[educationSection.schoolLabel()] = school;
  if (degree) entry[educationSection.degreeLabel()] = degree;
  if (fieldOfStudy) for (const fieldOfStudyLabel of educationSection.fieldOfStudyLabels()) entry[fieldOfStudyLabel] = fieldOfStudy;
  entry[startMonthKeys[0]] = startDate.month;
  entry[startYearKeys[0]] = startDate.year;
  if (isCurrent) {
    entry[endMonthKeys[0]] = "";
    entry[endYearKeys[0]] = "";
  } else {
    entry[endMonthKeys[0]] = endDate.month;
    entry[endYearKeys[0]] = endDate.year;
  }
  return entry;
}
export function formatAnswer(answer, coverLetterText?) {
  const formattedAnswer = applyCoverLetterTextToAnswer(answer, coverLetterText);
  if (Array.isArray(formattedAnswer.education)) formattedAnswer.education = formattedAnswer.education.filter(entry => entry && typeof entry === "object").map(educationEntry => normalizeEducationEntry(educationEntry));
  return formattedAnswer;
}
