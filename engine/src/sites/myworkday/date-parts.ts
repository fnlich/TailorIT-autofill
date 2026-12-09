import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { pageText } from "./rules-contract";
function queryByAutomationId(container, automationId) {
  return container.querySelector(`[data-automation-id="${automationId}"]`);
}
function padNumber(value, length = 2) {
  return String(value).padStart(length, "0");
}
function isValidDateParts(parts) {
  const year = Number(parts.year);
  const month = Number(parts.month || "1");
  const day = Number(parts.day || "1");
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const isLeapYear = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
  const daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= daysInMonth[month - 1];
}
export function isCompleteWorkdayDateSnapshot(snapshot) {
  const trimmedSnapshot = snapshot.trim();
  if (!/^[\d/]+$/.test(trimmedSnapshot)) return;
  const segments = trimmedSnapshot.split("/");
  if (segments.length > 3) return false;
  const yearPart = segments[segments.length - 1];
  if (!/^\d{4}$/.test(yearPart)) return false;
  const monthPart = segments.length > 1 ? segments[0] : "";
  const dayPart = segments.length === 3 ? segments[1] : "";
  return !!((!(segments.length > 1) || /^\d{1,2}$/.test(monthPart)) && (segments.length !== 3 || /^\d{1,2}$/.test(dayPart))) && isValidDateParts({
    year: yearPart,
    month: monthPart,
    day: dayPart
  });
}
function parseDateParts(value) {
  const text = String(value || "").trim();
  const emptyParts = {
    month: "",
    day: "",
    year: ""
  };
  if (!text) return emptyParts;
  const yearOnlyMatch = text.match(/^(\d{4})$/);
  if (yearOnlyMatch) return {
    ...emptyParts,
    year: yearOnlyMatch[1]
  };
  const isoMatch = text.match(/^(\d{4})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?$/);
  if (isoMatch) {
    const isoParts = {
      year: isoMatch[1],
      month: padNumber(isoMatch[2]),
      day: isoMatch[3] ? padNumber(isoMatch[3]) : ""
    };
    return isValidDateParts(isoParts) ? isoParts : emptyParts;
  }
  const usMatch = text.match(/^(\d{1,2})[-/.](?:(\d{1,2})[-/.])?(\d{4})$/);
  if (usMatch) {
    const usParts = {
      month: padNumber(usMatch[1]),
      day: usMatch[2] ? padNumber(usMatch[2]) : "",
      year: usMatch[3]
    };
    return isValidDateParts(usParts) ? usParts : emptyParts;
  }
  const parsedDate = dayjs(text, ["MMM YYYY", "MMMM YYYY", "MMM D YYYY", "MMM D, YYYY", "MMMM D YYYY", "MMMM D, YYYY", "YYYY-MM-DD", "YYYY-MM", "MM/DD/YYYY", "M/D/YYYY", "MM/YYYY", "M/YYYY"], true);
  return parsedDate.isValid() ? {
    month: parsedDate.format("MM"),
    day: parsedDate.format("DD"),
    year: parsedDate.format("YYYY")
  } : emptyParts;
}
export function getWorkdayDatePartsForField(fieldContainer, value) {
  const dateParts = parseDateParts(value);
  const hasMonthInput = !!queryByAutomationId(fieldContainer, "dateSectionMonth-input");
  const hasDayInput = !!queryByAutomationId(fieldContainer, "dateSectionDay-input");
  const hasYearInput = !!queryByAutomationId(fieldContainer, "dateSectionYear-input");
  const year = dateParts.year;
  return year && isValidDateParts(dateParts) ? hasMonthInput && hasDayInput && hasYearInput ? {
    month: dateParts.month,
    day: dateParts.day || "01",
    year
  } : hasMonthInput && hasYearInput ? {
    month: dateParts.month,
    year
  } : {
    year
  } : {
    year: ""
  };
}
export function hasWorkdayDateRequiredError(input) {
  const formField = input.closest?.('[data-automation-id^="formField-"]') || input.parentElement;
  const alertText = formField?.querySelector?.('[data-automation-id="inputAlert"]')?.textContent?.replace(/\s+/g, " ").trim() || "";
  return pageText.dateRequiredErrorPattern().test(alertText);
}
dayjs.extend(customParseFormat);
