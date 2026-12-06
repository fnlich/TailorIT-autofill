var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatDate", () => formatDate),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _customParseFormat = require("dayjs/plugin/customParseFormat"),
  _customParseFormatDefault = parcelHelpers.interopDefault(_customParseFormat),
  _constants = require("~constants");
function formatDate(value) {
  let parsedDate;
  if (!value) return "";
  if ("string" == typeof value) {
    let trimmed = value.trim(),
      fullDateMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(.*)$/),
      yearMonthMatch = trimmed.match(/^(\d{4})-(\d{1,2})$/);
    if (fullDateMatch) {
      let[, year, month, day, timeSuffix] = fullDateMatch,
        normalizedDate = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`,
        strictDate = (0, _dayjsDefault.default)(normalizedDate, "YYYY-MM-DD", true);
      if (!strictDate.isValid() || timeSuffix && !/^[Tt ]\d/.test(timeSuffix)) return "";
      parsedDate = timeSuffix ? (0, _dayjsDefault.default)(trimmed) : strictDate
    } else
      parsedDate = /^\d{2}\/\d{2}\/\d{4}$/.test(trimmed)
        ? (0, _dayjsDefault.default)(trimmed, "MM/DD/YYYY", true)
        : yearMonthMatch
          ? (0, _dayjsDefault.default)(
            `${yearMonthMatch[1]}-${yearMonthMatch[2].padStart(2, "0")}`,
            "YYYY-MM",
            true
          )
          : (0, _dayjsDefault.default)(trimmed)
  } else parsedDate = (0, _dayjsDefault.default)(value);
  return parsedDate.isValid() ? parsedDate.format("MM/DD/YYYY") : ""
}
function parseKnownDate(value) {
  if ("string" != typeof value) return null;
  let formats = ["YYYY-MM-DD", "YYYY-MM", "MM/DD/YYYY", "MMMM D, YYYY", "MMM YYYY"],
    parsedDate = (0, _dayjsDefault.default)(value, formats, true);
  return parsedDate.isValid() ? parsedDate : null
}
function isEmptyValue(value) {
  return null == value || ("string" == typeof value ? "" === value.trim() : Array.isArray(value) && value.every(isEmptyValue))
}
function formatAnswer(answer) {
  if (answer.regular
    && isEmptyValue(answer.regular.State)
    && _constants.STATE_MAP[answer.state]
    && (answer.regular.State = _constants.STATE_MAP[answer.state] ?? answer.regular.State),
    answer.workExperience && answer.workExperience.length > 0) {
    for (let experience of answer.workExperience)
      if (experience?.isCurrent !== undefined) {
        let isCurrent = true === experience.isCurrent
          || "true" === experience.isCurrent
          || "True" === experience.isCurrent
          || 1 === experience.isCurrent
          || "1" === experience.isCurrent;
        if (isCurrent) {
          experience["End Date"] = "current";
          continue
        }
      }
  }
  for (let education of answer.education || []) {
    let yearsCompleted = education?.["College (years completed)"],
      hasNumericYears = "number" == typeof yearsCompleted
        ? Number.isFinite(yearsCompleted)
        : "string" == typeof yearsCompleted && /^\d+(?:\.\d+)?$/.test(yearsCompleted.trim()),
      startDate = parseKnownDate(education?.Start),
      endDate = parseKnownDate(education?.End);
    hasNumericYears
      && startDate
      && endDate
      && endDate.valueOf() >= startDate.valueOf()
      && (education["College (years completed)"] = endDate.year() - startDate.year())
  }
  return answer
}
(0, _dayjsDefault.default).extend(_customParseFormatDefault.default)
