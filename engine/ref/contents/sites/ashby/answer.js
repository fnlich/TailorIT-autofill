var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "parseAshbyMonthYear", () => parseAshbyMonthYear),
  parcelHelpers.export(
    exports,
    "normalizeAshbyDateInputValue",
    () => normalizeAshbyDateInputValue
  ),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _coverLetter = require("~contents/methods/cover-letter"),
  _rulesContract = require("~contents/sites/ashby/rules-contract");
function pickFirstValue(source, keys) {
  for (let key of keys) {
    let value = source?.[key];
    if (null != value) {
      if (Array.isArray(value)) {
        let firstNonEmpty = value.find(item => "" !== String(item ?? "").trim());
        if (null != firstNonEmpty) return firstNonEmpty;
        continue
      }
      if ("" !== String(value).trim()) return value
    }
  }
  return ""
}
function toMonthNumber(value) {
  let text = String(value ?? "").trim();
  if (!text) return "";
  if (/^\d{1,2}$/.test(text)) {
    let monthNumber = Number(text);
    if (monthNumber >= 1 && monthNumber <= 12) return String(monthNumber)
  }
  return (0, _rulesContract.answerRules).monthNameToNumber()[text.toLowerCase()] ?? ""
}
function isPresentValue(value) {
  if (true === value || 1 === value) return true;
  let text = String(value ?? "").trim().toLowerCase();
  return !!text
    && ((0, _rulesContract.answerRules).presentLikeValues().includes(text)
      || text.includes((0, _rulesContract.answerRules).presentKeyword()))
}
function isTrueToken(value) {
  if (true === value || 1 === value) return true;
  let text = String(value ?? "").trim().toLowerCase();
  return (0, _rulesContract.answerRules).booleanTrueTokens().includes(text)
}
function parseAshbyMonthYear(value) {
  let text = String(value ?? "").trim(),
    emptyResult = { month: "", year: "", present: false };
  if (!text) return emptyResult;
  if (isPresentValue(text)) return { month: "", year: "", present: true };
  let match = text.match(/^(\d{4})[\/\-.](\d{1,2})(?:[\/\-.]\d{1,2})?$/);
  return match
    ? { year: match[1], month: toMonthNumber(match[2]), present: false }
    : (match = text.match(/^(\d{1,2})[\/\-.](\d{4})$/))
      || (match = text.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t)?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b[\s,\/\-.]*(\d{4})/i))
      ? { month: toMonthNumber(match[1]), year: match[2], present: false }
      : (match = text.match(/(\d{4})[\s,\/\-.]*\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t)?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i))
        ? { year: match[1], month: toMonthNumber(match[2]), present: false }
        : (match = text.match(/\b(\d{4})\b/)) ? { month: "", year: match[1], present: false } : emptyResult
}
function normalizeAshbyDateInputValue(value) {
  let text = String(value ?? "").trim();
  if (!hasMonthName(text)) return text;
  let dayFirstMatch = text.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+),?\s+(\d{4})$/i),
    monthFirstMatch = text.match(/^([a-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i);
  if (dayFirstMatch || monthFirstMatch) {
    let day = dayFirstMatch?.[1] ?? monthFirstMatch[2],
      month = toMonthNumber(dayFirstMatch?.[2] ?? monthFirstMatch[1]),
      year = dayFirstMatch?.[3] ?? monthFirstMatch[3];
    if (!month) return text;
    let date = new Date(0);
    return (date.setUTCFullYear(Number(year), Number(month) - 1, Number(day)),
      date.getUTCFullYear() !== Number(year) || date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day))
      ? text
      : `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`
  }
  if (!/^(?:[a-z]+[\s,\/.-]+\d{4}|\d{4}[\s,\/.-]+[a-z]+)$/i.test(text)) return text;
  let monthYear = parseAshbyMonthYear(text);
  return monthYear.month && monthYear.year && !monthYear.present
    ? (0, _rulesContract.answerRules).dateInputValue(
      monthYear.year,
      monthYear.month.padStart(2, "0")
    )
    : text
}
function hasMonthName(text) {
  return /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t)?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i.test(text)
}
function getMonthYear(entry, monthKeys, yearKeys) {
  return {
    month: String(pickFirstValue(entry, monthKeys) ?? "").trim(),
    year: String(pickFirstValue(entry, yearKeys) ?? "").trim()
  }
}
function normalizeEducationEntry(education) {
  let entry = { ...education },
    school = String(pickFirstValue(entry, (0, _rulesContract.answerRules).schoolKeys()) ?? "").trim(),
    degree = String(pickFirstValue(entry, (0, _rulesContract.answerRules).degreeKeys()) ?? "").trim(),
    fieldOfStudyKeys = (0, _rulesContract.answerRules).fieldOfStudyKeys(),
    fieldOfStudy = String(pickFirstValue(entry, fieldOfStudyKeys) ?? "").trim(),
    startMonthKeys = (0, _rulesContract.answerRules).startMonthKeys(),
    startYearKeys = (0, _rulesContract.answerRules).startYearKeys(),
    endMonthKeys = (0, _rulesContract.answerRules).endMonthKeys(),
    endYearKeys = (0, _rulesContract.answerRules).endYearKeys(),
    startDate = getMonthYear(entry, startMonthKeys, startYearKeys),
    endDate = getMonthYear(entry, endMonthKeys, endYearKeys),
    currentValue = pickFirstValue(entry, (0, _rulesContract.answerRules).currentKeys()) ?? "",
    isCurrent = isTrueToken(currentValue) || isPresentValue(currentValue);
  if (school && (entry[(0, _rulesContract.educationSection).schoolLabel()] = school),
    degree && (entry[(0, _rulesContract.educationSection).degreeLabel()] = degree),
    fieldOfStudy)
    for (let fieldOfStudyLabel of (0, _rulesContract.educationSection).fieldOfStudyLabels())
      entry[fieldOfStudyLabel] = fieldOfStudy;
  return entry[startMonthKeys[0]] = startDate.month,
    entry[startYearKeys[0]] = startDate.year,
    isCurrent
      ? (entry[endMonthKeys[0]] = "", entry[endYearKeys[0]] = "")
      : (entry[endMonthKeys[0]] = endDate.month,
        entry[endYearKeys[0]] = endDate.year),
    entry
}
function formatAnswer(answer, coverLetterText) {
  let formattedAnswer = (0, _coverLetter.applyCoverLetterTextToAnswer)(answer, coverLetterText);
  return Array.isArray(formattedAnswer.education)
    && (formattedAnswer.education = formattedAnswer.education.filter(entry => entry && "object" == typeof entry)
      .map(educationEntry => normalizeEducationEntry(educationEntry))),
    formattedAnswer
}
