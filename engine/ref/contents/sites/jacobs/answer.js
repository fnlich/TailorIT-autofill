var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizeText", () => normalizeText),
  parcelHelpers.export(exports, "normalizeTextLower", () => normalizeTextLower),
  parcelHelpers.export(exports, "toMultiValueArray", () => toMultiValueArray),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _date = require("./date");
let DATE_MONTH_YEAR_SUFFIX = "date (Month/Year)",
  START_DATE_KEY = `Start ${DATE_MONTH_YEAR_SUFFIX}`,
  END_DATE_KEY = `End ${DATE_MONTH_YEAR_SUFFIX}`;
function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim()
}
function normalizeTextLower(value) {
  return normalizeText(value).toLowerCase()
}
function toMultiValueArray(value) {
  let splitValues = text => text.split(",").map(part => part.trim()).filter(part => part.length > 0);
  return Array.isArray(value) ? value.flatMap(item => splitValues(String(item ?? ""))) : splitValues(String(value ?? ""))
}
function normalizeCountry(country) {
  let firstCountry = Array.isArray(country) ? country.find(Boolean) : country,
    countryText = String(firstCountry ?? "").trim();
  return countryText
    ? /^(us|usa|u\.s\.|u\.s\.a\.|united states of america)$/i.test(countryText)
      ? "United States"
      : /^(ca|can)$/i.test(countryText)
        ? "Canada"
        : /^(uk|gb|gbr|great britain|united kingdom)$/i.test(countryText)
          ? "United Kingdom of Great Britain and Northern Ireland"
          : countryText
    : ""
}
function isCountryLabel(label) {
  return /^country(?:\s*\/.*)?$/i.test(label.trim())
}
function pickFirstValue(record, keys) {
  for (let key of keys) {
    let value = record[key];
    if (Array.isArray(value)) {
      let firstValue = value.find(item => String(item ?? "").trim());
      if (null != firstValue) return firstValue
    } else if (String(value ?? "").trim()) return value
  }
}
function pickDatesValue(entry, keys) {
  let dates = entry.dates;
  if (dates && "object" == typeof dates) return pickFirstValue(dates, keys)
}
function normalizeEntryDates(entry) {
  let startMonth = (0, _date.normalizeJacobsMonthValue)(pickFirstValue(entry, [START_DATE_KEY, "Start Date", "Start", "startDate", "start"])
      ?? pickDatesValue(entry, ["startDate", "start"])),
    endMonth = (0, _date.normalizeJacobsMonthValue)(pickFirstValue(
        entry,
        [END_DATE_KEY, "End Date", "End", "endDate", "end", "Completion Date", "Graduation Date"]
      )
      ?? pickDatesValue(entry, ["endDate", "completionDate", "end"]));
  startMonth && (entry[START_DATE_KEY] = startMonth,
    entry["Start Date"] = startMonth),
    endMonth && (entry[END_DATE_KEY] = endMonth, entry["End Date"] = endMonth)
}
function formatAnswer(answer) {
  let country = normalizeCountry(answer.country);
  if (country) {
    answer.regular = answer.regular || {};
    let hasCountryKey = false;
    for (let key of Object.keys(answer.regular))
      isCountryLabel(key) && (answer.regular[key] = country, hasCountryKey = true);
    hasCountryKey || (answer.regular.Country = country)
  }
  for (let education of answer.education || []) normalizeEntryDates(education);
  for (let experience of answer.workExperience || []) normalizeEntryDates(experience);
  return answer
}
