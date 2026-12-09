import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { MONTH_NAMES } from "../../constants/sites/shared";
import { MONTH_PATTERN } from "../../constants/sites/tesla";
function isValidDateParts({
  year,
  month,
  day
}) {
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}
function getTodayDateParts() {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate()
  };
}
export function parseTeslaDateValue(value) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  if (/^(immediately|today|as soon as possible|asap)$/i.test(text)) return getTodayDateParts();
  const isoMatch = text.match(/^(\d{4})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?$/);
  if (isoMatch) {
    const isoDate = {
      year: Number(isoMatch[1]),
      month: Number(isoMatch[2]),
      day: Number(isoMatch[3] || "1")
    };
    return isValidDateParts(isoDate) ? isoDate : null;
  }
  const longDateMatch = text.match(RegExp(`^(${MONTH_PATTERN})\\s+(\\d{1,2}),?\\s+(\\d{4})$`, "i"));
  if (longDateMatch) {
    const monthIndex = MONTH_NAMES.findIndex(monthName => monthName.toLowerCase() === longDateMatch[1].toLowerCase());
    const longDate = {
      year: Number(longDateMatch[3]),
      month: monthIndex + 1,
      day: Number(longDateMatch[2])
    };
    return isValidDateParts(longDate) ? longDate : null;
  }
  const numericMatch = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (numericMatch) {
    const numericDate = {
      year: Number(numericMatch[3]),
      month: Number(numericMatch[1]),
      day: Number(numericMatch[2])
    };
    return isValidDateParts(numericDate) ? numericDate : null;
  }
  return null;
}
export function formatTeslaDateDisplayValue(dateParts) {
  return `${MONTH_NAMES[dateParts.month - 1]} ${dateParts.day}, ${dateParts.year}`;
}
function formatIsoDateValue(dateParts) {
  return `${dateParts.year}-${String(dateParts.month).padStart(2, "0")}-${String(dateParts.day).padStart(2, "0")}`;
}
function setNativeInputValue(input, value) {
  const nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  if (nativeValueSetter) nativeValueSetter.call(input, value);else input.value = value;
}
function dispatchCommitEvents(input) {
  const eventInit = {
    bubbles: true,
    cancelable: true,
    composed: true
  };
  input.dispatchEvent(new Event("input", eventInit));
  input.dispatchEvent(new Event("change", eventInit));
  input.dispatchEvent(new Event("blur", eventInit));
}
async function typeDateValue(input, value) {
  if (isEditable(input)) {
    input.focus();
    await delay(50);
    if (isEditable(input)) {
      input.select?.();
      setNativeInputValue(input, value);
      dispatchCommitEvents(input);
      input.blur();
      await delay(150);
    }
  }
}
function normalizeText(text) {
  return String(text || "").replace(/\s+/g, " ").trim().toLowerCase();
}
function isEditable(input) {
  return input.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
}
function isDateValueCommitted(input, dateParts) {
  const currentValue = normalizeText(input.value);
  return isEditable(input) && input.checkValidity() && (currentValue === normalizeText(formatTeslaDateDisplayValue(dateParts)) || currentValue === normalizeText(formatIsoDateValue(dateParts)));
}
function findOpenDatePicker(input) {
  const tooltipSibling = input.nextElementSibling?.nextElementSibling;
  const formItem = input.closest(".tds-form-item");
  const candidates = [tooltipSibling, formItem?.querySelector(".tds-tooltip--open"), formItem?.querySelector("[class*='tds-tooltip']"), document.querySelector(".tds-tooltip--open"), document.querySelector("[class*='tds-date']")].filter(Boolean);
  return candidates.find(candidate => {
    const className = candidate.className || "";
    return className.includes("tds-tooltip--open") || candidate.querySelector("button.tds-day");
  }) || null;
}
async function openDatePicker(input) {
  input.click();
  input.nextElementSibling?.querySelector("button")?.click();
  await delay(200);
  return await getTargetOrTimeout(() => findOpenDatePicker(input), () => false, 20);
}
function getMonthDifference(fromDate, toDate) {
  return (toDate.year - fromDate.year) * 12 + (toDate.month - fromDate.month);
}
function findNavigationButton(datePicker, direction) {
  const directionPattern = direction === "next" ? /(next|forward|right|following)/i : /(prev|previous|back|left)/i;
  const navButtons = Array.from(datePicker.querySelectorAll("button")).filter(button => !button.className.includes("tds-day"));
  return navButtons.find(button => {
    const buttonText = [button.getAttribute("aria-label"), button.getAttribute("title"), button.className, button.textContent].filter(Boolean).join(" ");
    return directionPattern.test(buttonText);
  }) || (direction === "next" ? navButtons[navButtons.length - 1] : navButtons[0]) || null;
}
async function navigateToMonth(datePicker, currentDate, targetDate) {
  const monthDelta = getMonthDifference(currentDate, targetDate);
  if (monthDelta === 0) return true;
  const direction = monthDelta > 0 ? "next" : "previous";
  const stepCount = Math.min(Math.abs(monthDelta), 36);
  for (let i = 0; i < stepCount; i++) {
    const navButton = findNavigationButton(datePicker, direction);
    if (!navButton) return false;
    navButton.click();
    await delay(120);
  }
  return true;
}
function findDayButton(datePicker, targetDate) {
  const targetLabel = normalizeText(formatTeslaDateDisplayValue(targetDate));
  const dayText = String(targetDate.day);
  const dayButtons = Array.from(datePicker.querySelectorAll("button.tds-day, button"));
  return dayButtons.find(button => {
    if (button.disabled) return false;
    const buttonLabel = normalizeText(button.getAttribute("aria-label") || button.getAttribute("title") || "");
    return buttonLabel === targetLabel;
  }) || dayButtons.find(button => !(button.disabled || button.className.includes("tds-day--outside-month") || button.className.includes("tds-day--disabled")) && button.textContent?.trim() === dayText) || null;
}
async function selectDateInPicker(input, targetDate) {
  const datePicker = await openDatePicker(input);
  if (!datePicker) return false;
  const currentDate = parseTeslaDateValue(input.value) || getTodayDateParts();
  const isNavigated = await navigateToMonth(datePicker, currentDate, targetDate);
  if (!isNavigated || !isEditable(input)) return false;
  const dayButton = findDayButton(datePicker, targetDate);
  return !!dayButton && (dayButton.click(), await delay(200), input.blur(), await delay(100), isDateValueCommitted(input, targetDate));
}
export async function fillTeslaDateField(rule, value) {
  const input = rule.$input;
  const targetDate = parseTeslaDateValue(value);
  if (!input || !targetDate || !isEditable(input)) return false;
  if (input.type === "date") {
    const probeInput = input.cloneNode(false);
    probeInput.value = formatIsoDateValue(targetDate);
    return !!(probeInput.value === formatIsoDateValue(targetDate) && probeInput.checkValidity()) && (await typeDateValue(input, formatIsoDateValue(targetDate)), isDateValueCommitted(input, targetDate));
  }
  const displayValue = formatTeslaDateDisplayValue(targetDate);
  await typeDateValue(input, displayValue);
  return !!isDateValueCommitted(input, targetDate) || !!isEditable(input) && (!!(await selectDateInPicker(input, targetDate)) || !!isEditable(input) && (await typeDateValue(input, formatIsoDateValue(targetDate)), isDateValueCommitted(input, targetDate)));
}
