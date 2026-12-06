var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "parseTeslaDateValue", () => parseTeslaDateValue),
  parcelHelpers.export(
    exports,
    "formatTeslaDateDisplayValue",
    () => formatTeslaDateDisplayValue
  ),
  parcelHelpers.export(exports, "fillTeslaDateField", () => fillTeslaDateField);
var _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout);
let MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
  "November", "December"
];
function isValidDateParts({ year: year, month: month, day: day }) {
  let date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}
function getTodayDateParts() {
  let now = new Date;
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() }
}
function parseTeslaDateValue(value) {
  let text = String(value ?? "").trim();
  if (!text) return null;
  if (/^(immediately|today|as soon as possible|asap)$/i.test(text)) return getTodayDateParts();
  let isoMatch = text.match(/^(\d{4})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?$/);
  if (isoMatch) {
    let isoDate = {
      year: Number(isoMatch[1]),
      month: Number(isoMatch[2]),
      day: Number(isoMatch[3] || "1")
    };
    return isValidDateParts(isoDate) ? isoDate : null
  }
  let monthPattern = MONTH_NAMES.join("|"),
    longDateMatch = text.match(RegExp(`^(${monthPattern})\\s+(\\d{1,2}),?\\s+(\\d{4})$`, "i"));
  if (longDateMatch) {
    let monthIndex = MONTH_NAMES.findIndex(monthName => monthName.toLowerCase() === longDateMatch[1].toLowerCase()),
      longDate = {
        year: Number(longDateMatch[3]),
        month: monthIndex + 1,
        day: Number(longDateMatch[2])
      };
    return isValidDateParts(longDate) ? longDate : null
  }
  let numericMatch = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (numericMatch) {
    let numericDate = {
      year: Number(numericMatch[3]),
      month: Number(numericMatch[1]),
      day: Number(numericMatch[2])
    };
    return isValidDateParts(numericDate) ? numericDate : null
  }
  return null
}
function formatTeslaDateDisplayValue(dateParts) {
  return`${MONTH_NAMES[dateParts.month - 1]} ${dateParts.day}, ${dateParts.year}`
}
function formatIsoDateValue(dateParts) {
  return`${dateParts.year}-${String(dateParts.month).padStart(2, "0")}-${String(dateParts.day).padStart(2, "0")}`
}
function setNativeInputValue(input, value) {
  let nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  nativeValueSetter ? nativeValueSetter.call(input, value) : input.value = value
}
function dispatchCommitEvents(input) {
  let eventInit = { bubbles: true, cancelable: true, composed: true };
  input.dispatchEvent(new Event("input", eventInit)),
    input.dispatchEvent(new Event("change", eventInit)),
    input.dispatchEvent(new Event("blur", eventInit))
}
async function typeDateValue(input, value) {
  isEditable(input)
    && (input.focus(),
      await (0, _delay.delay)(50),
      isEditable(input)
        && (input.select?.(),
          setNativeInputValue(input, value),
          dispatchCommitEvents(input),
          input.blur(),
          await (0, _delay.delay)(150)))
}
function normalizeText(text) {
  return String(text || "").replace(/\s+/g, " ").trim().toLowerCase()
}
function isEditable(input) {
  return input.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled")
}
function isDateValueCommitted(input, dateParts) {
  let currentValue = normalizeText(input.value);
  return isEditable(input)
    && input.checkValidity()
    && (currentValue === normalizeText(formatTeslaDateDisplayValue(dateParts))
      || currentValue === normalizeText(formatIsoDateValue(dateParts)))
}
function findOpenDatePicker(input) {
  let tooltipSibling = input.nextElementSibling?.nextElementSibling,
    formItem = input.closest(".tds-form-item"),
    candidates = [
      tooltipSibling,
      formItem?.querySelector(".tds-tooltip--open"),
      formItem?.querySelector("[class*='tds-tooltip']"),
      document.querySelector(".tds-tooltip--open"),
      document.querySelector("[class*='tds-date']")
    ].filter(Boolean);
  return candidates.find(candidate => {
      let className = candidate.className || "";
      return className.includes("tds-tooltip--open") || candidate.querySelector("button.tds-day")
    })
    || null
}
async function openDatePicker(input) {
  return input.click(),
    input.nextElementSibling?.querySelector("button")?.click(),
    await (0, _delay.delay)(200),
    await (0, _getTargetOrTimeoutDefault.default)(() => findOpenDatePicker(input), () => false, 20)
}
function getMonthDifference(fromDate, toDate) {
  return (toDate.year - fromDate.year) * 12 + (toDate.month - fromDate.month)
}
function findNavigationButton(datePicker, direction) {
  let directionPattern = "next" === direction ? /(next|forward|right|following)/i : /(prev|previous|back|left)/i,
    navButtons = Array.from(datePicker.querySelectorAll("button"))
      .filter(button => !button.className.includes("tds-day"));
  return navButtons.find(button => {
      let buttonText = [button.getAttribute("aria-label"), button.getAttribute("title"), button.className, button.textContent].filter(Boolean)
        .join(" ");
      return directionPattern.test(buttonText)
    })
    || ("next" === direction ? navButtons[navButtons.length - 1] : navButtons[0])
    || null
}
async function navigateToMonth(datePicker, currentDate, targetDate) {
  let monthDelta = getMonthDifference(currentDate, targetDate);
  if (0 === monthDelta) return true;
  let direction = monthDelta > 0 ? "next" : "previous",
    stepCount = Math.min(Math.abs(monthDelta), 36);
  for (let i = 0; i < stepCount; i++) {
    let navButton = findNavigationButton(datePicker, direction);
    if (!navButton) return false;
    navButton.click(), await (0, _delay.delay)(120)
  }
  return true
}
function findDayButton(datePicker, targetDate) {
  let targetLabel = normalizeText(formatTeslaDateDisplayValue(targetDate)),
    dayText = String(targetDate.day),
    dayButtons = Array.from(datePicker.querySelectorAll("button.tds-day, button"));
  return dayButtons.find(button => {
      if (button.disabled) return false;
      let buttonLabel = normalizeText(button.getAttribute("aria-label") || button.getAttribute("title") || "");
      return buttonLabel === targetLabel
    })
    || dayButtons.find(button => !(button.disabled
        || button.className.includes("tds-day--outside-month")
        || button.className.includes("tds-day--disabled"))
      && button.textContent?.trim() === dayText)
    || null
}
async function selectDateInPicker(input, targetDate) {
  let datePicker = await openDatePicker(input);
  if (!datePicker) return false;
  let currentDate = parseTeslaDateValue(input.value) || getTodayDateParts(),
    isNavigated = await navigateToMonth(datePicker, currentDate, targetDate);
  if (!isNavigated || !isEditable(input)) return false;
  let dayButton = findDayButton(datePicker, targetDate);
  return !!dayButton
    && (dayButton.click(),
      await (0, _delay.delay)(200),
      input.blur(),
      await (0, _delay.delay)(100),
      isDateValueCommitted(input, targetDate))
}
async function fillTeslaDateField(rule, value) {
  let input = rule.$input, targetDate = parseTeslaDateValue(value);
  if (!input || !targetDate || !isEditable(input)) return false;
  if ("date" === input.type) {
    let probeInput = input.cloneNode(false);
    return probeInput.value = formatIsoDateValue(targetDate),
      !!(probeInput.value === formatIsoDateValue(targetDate) && probeInput.checkValidity())
        && (await typeDateValue(input, formatIsoDateValue(targetDate)),
          isDateValueCommitted(input, targetDate))
  }
  let displayValue = formatTeslaDateDisplayValue(targetDate);
  return await typeDateValue(input, displayValue),
    !!isDateValueCommitted(input, targetDate)
      || !!isEditable(input)
        && (!!await selectDateInPicker(input, targetDate)
          || !!isEditable(input)
            && (await typeDateValue(input, formatIsoDateValue(targetDate)),
              isDateValueCommitted(input, targetDate)))
}
