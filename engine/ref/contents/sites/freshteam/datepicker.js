var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "fillFreshteamReadonlyDatepicker",
    () => fillFreshteamReadonlyDatepicker
  );
let MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
    "November", "December"
  ],
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
function parseDateParts(dateText) {
  let year, month, day;
  if ("string" != typeof dateText) return null;
  let trimmedText = dateText.trim(),
    longDateMatch = trimmedText.match(/^([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})$/),
    isoDateMatch = trimmedText.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/),
    slashDateMatch = trimmedText.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (longDateMatch) month = MONTH_NAMES.findIndex(monthName => monthName.toLowerCase() === longDateMatch[1].toLowerCase()),
    year = Number(longDateMatch[3]),
    day = Number(longDateMatch[2]);
  else if (isoDateMatch) year = Number(isoDateMatch[1]),
    month = Number(isoDateMatch[2]) - 1,
    day = Number(isoDateMatch[3] || 1);
  else {
    if (!slashDateMatch) return null;
    month = Number(slashDateMatch[1]) - 1,
      day = Number(slashDateMatch[2]),
      year = Number(slashDateMatch[3])
  }
  let date = new Date(year, month, day);
  return month >= 0 && year >= 1e3 && date.getFullYear() === year && date.getMonth() === month && date.getDate() === day
    ? { year: year, month: month, day: day }
    : null
}
async function fillFreshteamReadonlyDatepicker(input, dateValue) {
  let targetDate = parseDateParts(dateValue),
    isInputUsable = () => input.isConnected
      && input.readOnly
      && "datepicker" === input.getAttribute("data-provide")
      && !input.matches(":disabled")
      && "true" !== input.getAttribute("aria-disabled")
      && input.getClientRects().length > 0;
  if (!targetDate || !isInputUsable()) return false;
  input.focus(), input.click(), await sleep(50);
  let isVisible = element => element.isConnected
      && element.getClientRects().length > 0
      && "none" !== getComputedStyle(element).display
      && "hidden" !== getComputedStyle(element).visibility,
    visibleDropdowns = Array.from(document.querySelectorAll(".datepicker-dropdown")).filter(isVisible);
  if (1 !== visibleDropdowns.length || !isInputUsable()) return false;
  let dropdown = visibleDropdowns[0],
    clickPickerElement = async(pickerElement, allowDropdownClose = false) => !(!pickerElement || !isInputUsable() || !isVisible(pickerElement) || pickerElement.classList.contains("disabled"))
      && "true" !== pickerElement.getAttribute("aria-disabled")
      && (pickerElement.click(),
        await sleep(20),
        isInputUsable() && (allowDropdownClose || dropdown.isConnected)),
    queryPickerView = (viewName, selector) => dropdown.querySelector(`.datepicker-${viewName} ${selector}`),
    daysView = dropdown.querySelector(".datepicker-days"),
    monthsView = dropdown.querySelector(".datepicker-months"),
    yearsView = dropdown.querySelector(".datepicker-years");
  if (daysView && isVisible(daysView) && !await clickPickerElement(queryPickerView("days", ".datepicker-switch"))
    || monthsView && isVisible(monthsView) && !await clickPickerElement(queryPickerView("months", ".datepicker-switch"))
    || !yearsView
    || !isVisible(yearsView))
    return false;
  let isYearSelected = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    let yearCells = Array.from(dropdown.querySelectorAll(".datepicker-years .year")),
      matchingYearCells = yearCells.filter(yearCell => yearCell.textContent?.trim() === String(targetDate.year));
    if (1 === matchingYearCells.length) {
      isYearSelected = await clickPickerElement(matchingYearCells[0]);
      break
    }
    let yearRangeMatch = queryPickerView("years", ".datepicker-switch")?.textContent?.trim().match(/^(\d{4})-(\d{4})$/);
    if (!yearRangeMatch
      || targetDate.year >= Number(yearRangeMatch[1]) && targetDate.year <= Number(yearRangeMatch[2])
      || !await clickPickerElement(queryPickerView("years", targetDate.year < Number(yearRangeMatch[1]) ? ".prev" : ".next")))
      return false
  }
  if (!isYearSelected) return false;
  let monthCells = Array.from(dropdown.querySelectorAll(".datepicker-months .month"));
  if (12 !== monthCells.length || !await clickPickerElement(monthCells[targetDate.month])) return false;
  let matchingDayCells = Array.from(dropdown.querySelectorAll(".datepicker-days .day:not(.old):not(.new)"))
    .filter(dayCell => dayCell.textContent?.trim() === String(targetDate.day));
  if (1 !== matchingDayCells.length || !await clickPickerElement(matchingDayCells[0], true)) return false;
  input.blur(), await sleep(100);
  let filledDate = parseDateParts(input.value);
  return isInputUsable()
    && input.validity.valid
    && "true" !== input.getAttribute("aria-invalid")
    && !!filledDate
    && filledDate.year === targetDate.year
    && filledDate.month === targetDate.month
    && filledDate.day === targetDate.day
}
