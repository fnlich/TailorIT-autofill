var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function isAdpDateInput(element) {
  return element instanceof HTMLInputElement
    && "text" === element.type
    && element.classList.contains("vdl-date-time-picker__input")
    && "MM/DD/YYYY" === element.placeholder.trim()
}
function normalizeAdpDateAnswer(answer) {
  if ("string" != typeof answer) return null;
  let match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(answer.trim());
  if (!match) return null;
  let[, monthText, dayText, yearText] = match,
    month = Number(monthText),
    day = Number(dayText),
    year = Number(yearText);
  if (year < 1 || month < 1 || month > 12 || day < 1) return null;
  let isLeapYear = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0),
    daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day > daysInMonth[month - 1] ? null : `${monthText.padStart(2, "0")}/${dayText.padStart(2, "0")}/${yearText}`
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isAdpDateInput", () => isAdpDateInput),
  parcelHelpers.export(exports, "normalizeAdpDateAnswer", () => normalizeAdpDateAnswer)
