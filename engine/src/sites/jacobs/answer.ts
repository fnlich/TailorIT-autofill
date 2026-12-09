import { normalizeJacobsMonthValue } from "./date";
import { START_DATE_KEY, END_DATE_KEY } from "../../constants/sites/jacobs";
export function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}
export function normalizeTextLower(value) {
  return normalizeText(value).toLowerCase();
}
export function toMultiValueArray(value) {
  const splitValues = text => text.split(",").map(part => part.trim()).filter(part => part.length > 0);
  return Array.isArray(value) ? value.flatMap(item => splitValues(String(item ?? ""))) : splitValues(String(value ?? ""));
}
function normalizeCountry(country) {
  const firstCountry = Array.isArray(country) ? country.find(Boolean) : country;
  const countryText = String(firstCountry ?? "").trim();
  return countryText ? /^(us|usa|u\.s\.|u\.s\.a\.|united states of america)$/i.test(countryText) ? "United States" : /^(ca|can)$/i.test(countryText) ? "Canada" : /^(uk|gb|gbr|great britain|united kingdom)$/i.test(countryText) ? "United Kingdom of Great Britain and Northern Ireland" : countryText : "";
}
function isCountryLabel(label) {
  return /^country(?:\s*\/.*)?$/i.test(label.trim());
}
function pickFirstValue(record, keys) {
  for (const key of keys) {
    const value = record[key];
    if (Array.isArray(value)) {
      const firstValue = value.find(item => String(item ?? "").trim());
      if (firstValue != null) return firstValue;
    } else if (String(value ?? "").trim()) return value;
  }
}
function pickDatesValue(entry, keys) {
  const dates = entry.dates;
  if (dates && typeof dates === "object") return pickFirstValue(dates, keys);
}
function normalizeEntryDates(entry) {
  const startMonth = normalizeJacobsMonthValue(pickFirstValue(entry, [START_DATE_KEY, "Start Date", "Start", "startDate", "start"]) ?? pickDatesValue(entry, ["startDate", "start"]));
  const endMonth = normalizeJacobsMonthValue(pickFirstValue(entry, [END_DATE_KEY, "End Date", "End", "endDate", "end", "Completion Date", "Graduation Date"]) ?? pickDatesValue(entry, ["endDate", "completionDate", "end"]));
  if (startMonth) {
    entry[START_DATE_KEY] = startMonth;
    entry["Start Date"] = startMonth;
  }
  if (endMonth) {
    entry[END_DATE_KEY] = endMonth;
    entry["End Date"] = endMonth;
  }
}
export function formatAnswer(answer) {
  const country = normalizeCountry(answer.country);
  if (country) {
    answer.regular = answer.regular || {};
    let hasCountryKey = false;
    for (const key of Object.keys(answer.regular)) if (isCountryLabel(key)) {
      answer.regular[key] = country;
      hasCountryKey = true;
    }
    if (!hasCountryKey) answer.regular.Country = country;
  }
  for (const education of answer.education || []) normalizeEntryDates(education);
  for (const experience of answer.workExperience || []) normalizeEntryDates(experience);
  return answer;
}
