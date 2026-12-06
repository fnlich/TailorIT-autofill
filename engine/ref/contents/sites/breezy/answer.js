var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatCoverLetterAnswer", () => formatCoverLetterAnswer),
  parcelHelpers.export(exports, "formatCountryAnswer", () => formatCountryAnswer),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer),
  parcelHelpers.export(exports, "formatDate", () => formatDate);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _coverLetter = require("~contents/methods/cover-letter");
function formatCoverLetterAnswer(answer, coverLetterText) {
  return (0, _coverLetter.applyCoverLetterTextToAnswer)(answer, coverLetterText, ["Cover Letter"])
}
function isCountryLabel(label) {
  return "country" === normalizeLabel(label)
}
function normalizeLabel(label) {
  return String(label ?? "")
    .replace(/\u00a0/g, " ")
    .trim()
    .replace(/\s*\*+\s*$/, "")
    .trim()
    .replace(
      /\s+/g,
      " "
    )
    .toLowerCase()
}
function isDateFieldName(name) {
  let spacedName = String(name ?? "").replace(/([a-z])([A-Z])/g, "$1 $2");
  return /(?:^|[^a-z])dates?(?:$|[^a-z])/.test(normalizeLabel(spacedName))
}
function formatDateValue(value) {
  if (null == value) return value;
  if (Array.isArray(value)) return value.map(formatDateValue);
  if ("string" != typeof value && !(value instanceof Date) || "string" == typeof value && "" === value.trim()) return value;
  let parsedDate = (0, _dayjsDefault.default)(value);
  return parsedDate.isValid() ? parsedDate.format("YYYY-MM-DD") : value
}
function formatDateAnswers(answer) {
  if (Array.isArray(answer)) return answer.map(formatDateAnswers);
  if (!answer || "object" != typeof answer || answer instanceof Date) return answer;
  let record = answer, isDateEntry = isDateFieldName(record.name);
  return Object.fromEntries(Object.entries(record)
    .map(([key, value]) => isDateEntry && "value" === key || isDateFieldName(key) ? [key, formatDateValue(value)] : [key, formatDateAnswers(value)]))
}
function formatCountryAnswer(answer) {
  let country = String(answer.country ?? "").trim();
  if (!country) return answer;
  let hasCountryField = false,
    regular = Object.fromEntries(Object.entries(answer.regular ?? {})
      .map(([key, value]) => isCountryLabel(key) ? (hasCountryField = true, [key, country]) : [key, value])),
    fillDataList = answer.fillDataList?.map(fillData => isCountryLabel(fillData?.name) ? (hasCountryField = true, { ...fillData, value: country }) : fillData);
  return hasCountryField ? {
    ...answer,
    regular: regular,
    ...fillDataList ? { fillDataList: fillDataList } : {}
  } : answer
}
function formatAnswer(answer, coverLetterText) {
  return formatCoverLetterAnswer(formatDateAnswers(formatCountryAnswer(answer)), coverLetterText)
}
function formatDate(date) {
  return (0, _dayjsDefault.default)(date).format("YYYY-MM-DD")
}
