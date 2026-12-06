var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isCompleteWorkdayDateSnapshot",
    () => isCompleteWorkdayDateSnapshot
  ),
  parcelHelpers.export(
    exports,
    "getWorkdayDatePartsForField",
    () => getWorkdayDatePartsForField
  ),
  parcelHelpers.export(
    exports,
    "hasWorkdayDateRequiredError",
    () => hasWorkdayDateRequiredError
  );
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _customParseFormat = require("dayjs/plugin/customParseFormat"),
  _customParseFormatDefault = parcelHelpers.interopDefault(_customParseFormat),
  _rulesContract = require("./rules-contract");
function queryByAutomationId(container, automationId) {
  return container.querySelector(`[data-automation-id="${automationId}"]`)
}
function padNumber(value, length = 2) {
  return String(value).padStart(length, "0")
}
function isValidDateParts(parts) {
  let year = Number(parts.year),
    month = Number(parts.month || "1"),
    day = Number(parts.day || "1");
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  let isLeapYear = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0),
    daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= daysInMonth[month - 1]
}
function isCompleteWorkdayDateSnapshot(snapshot) {
  let trimmedSnapshot = snapshot.trim();
  if (!/^[\d/]+$/.test(trimmedSnapshot)) return;
  let segments = trimmedSnapshot.split("/");
  if (segments.length > 3) return false;
  let yearPart = segments[segments.length - 1];
  if (!/^\d{4}$/.test(yearPart)) return false;
  let monthPart = segments.length > 1 ? segments[0] : "",
    dayPart = 3 === segments.length ? segments[1] : "";
  return !!((!(segments.length > 1) || /^\d{1,2}$/.test(monthPart)) && (3 !== segments.length || /^\d{1,2}$/.test(dayPart)))
    && isValidDateParts({ year: yearPart, month: monthPart, day: dayPart })
}
function parseDateParts(value) {
  let text = String(value || "").trim(),
    emptyParts = { month: "", day: "", year: "" };
  if (!text) return emptyParts;
  let yearOnlyMatch = text.match(/^(\d{4})$/);
  if (yearOnlyMatch) return { ...emptyParts, year: yearOnlyMatch[1] };
  let isoMatch = text.match(/^(\d{4})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?$/);
  if (isoMatch) {
    let isoParts = {
      year: isoMatch[1],
      month: padNumber(isoMatch[2]),
      day: isoMatch[3] ? padNumber(isoMatch[3]) : ""
    };
    return isValidDateParts(isoParts) ? isoParts : emptyParts
  }
  let usMatch = text.match(/^(\d{1,2})[-/.](?:(\d{1,2})[-/.])?(\d{4})$/);
  if (usMatch) {
    let usParts = {
      month: padNumber(usMatch[1]),
      day: usMatch[2] ? padNumber(usMatch[2]) : "",
      year: usMatch[3]
    };
    return isValidDateParts(usParts) ? usParts : emptyParts
  }
  let parsedDate = (0, _dayjsDefault.default)(
    text,
    [
      "MMM YYYY", "MMMM YYYY", "MMM D YYYY", "MMM D, YYYY", "MMMM D YYYY", "MMMM D, YYYY", "YYYY-MM-DD",
      "YYYY-MM", "MM/DD/YYYY", "M/D/YYYY", "MM/YYYY", "M/YYYY"
    ],
    true
  );
  return parsedDate.isValid()
    ? {
      month: parsedDate.format("MM"),
      day: parsedDate.format("DD"),
      year: parsedDate.format("YYYY")
    }
    : emptyParts
}
function getWorkdayDatePartsForField(fieldContainer, value) {
  let dateParts = parseDateParts(value),
    hasMonthInput = !!queryByAutomationId(fieldContainer, "dateSectionMonth-input"),
    hasDayInput = !!queryByAutomationId(fieldContainer, "dateSectionDay-input"),
    hasYearInput = !!queryByAutomationId(fieldContainer, "dateSectionYear-input"),
    year = dateParts.year;
  return year && isValidDateParts(dateParts)
    ? hasMonthInput && hasDayInput && hasYearInput
      ? { month: dateParts.month, day: dateParts.day || "01", year: year }
      : hasMonthInput && hasYearInput ? { month: dateParts.month, year: year } : { year: year }
    : { year: "" }
}
function hasWorkdayDateRequiredError(input) {
  let formField = input.closest?.('[data-automation-id^="formField-"]') || input.parentElement,
    alertText = formField?.querySelector?.('[data-automation-id="inputAlert"]')?.textContent?.replace(
        /\s+/g,
        " "
      )
      .trim() || "";
  return (0, _rulesContract.pageText).dateRequiredErrorPattern().test(alertText)
}
(0, _dayjsDefault.default).extend(_customParseFormatDefault.default)
