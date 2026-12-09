import dayjs from "dayjs";
import { applyCoverLetterTextToAnswer } from "../../fill/methods/cover-letter";
export function formatCoverLetterAnswer(answer, coverLetterText) {
  return applyCoverLetterTextToAnswer(answer, coverLetterText, ["Cover Letter"]);
}
function isCountryLabel(label) {
  return normalizeLabel(label) === "country";
}
function normalizeLabel(label) {
  return String(label ?? "").replace(/\u00a0/g, " ").trim().replace(/\s*\*+\s*$/, "").trim().replace(/\s+/g, " ").toLowerCase();
}
function isDateFieldName(name) {
  const spacedName = String(name ?? "").replace(/([a-z])([A-Z])/g, "$1 $2");
  return /(?:^|[^a-z])dates?(?:$|[^a-z])/.test(normalizeLabel(spacedName));
}
function formatDateValue(value) {
  if (value == null) return value;
  if (Array.isArray(value)) return value.map(formatDateValue);
  if (typeof value !== "string" && !(value instanceof Date) || typeof value === "string" && value.trim() === "") return value;
  const parsedDate = dayjs(value);
  return parsedDate.isValid() ? parsedDate.format("YYYY-MM-DD") : value;
}
function formatDateAnswers(answer) {
  if (Array.isArray(answer)) return answer.map(formatDateAnswers);
  if (!answer || typeof answer !== "object" || answer instanceof Date) return answer;
  const record = answer;
  const isDateEntry = isDateFieldName(record.name);
  return Object.fromEntries(Object.entries(record).map(([key, value]) => isDateEntry && key === "value" || isDateFieldName(key) ? [key, formatDateValue(value)] : [key, formatDateAnswers(value)]));
}
export function formatCountryAnswer(answer) {
  const country = String(answer.country ?? "").trim();
  if (!country) return answer;
  let hasCountryField = false;
  const regular = Object.fromEntries(Object.entries(answer.regular ?? {}).map(([key, value]) => isCountryLabel(key) ? (hasCountryField = true, [key, country]) : [key, value]));
  const fillDataList = answer.fillDataList?.map(fillData => isCountryLabel(fillData?.name) ? (hasCountryField = true, {
    ...fillData,
    value: country
  }) : fillData);
  return hasCountryField ? {
    ...answer,
    regular,
    ...(fillDataList ? {
      fillDataList
    } : {})
  } : answer;
}
export function formatAnswer(answer, coverLetterText?) {
  return formatCoverLetterAnswer(formatDateAnswers(formatCountryAnswer(answer)), coverLetterText);
}
export function formatDate(date) {
  return dayjs(date).format("YYYY-MM-DD");
}
