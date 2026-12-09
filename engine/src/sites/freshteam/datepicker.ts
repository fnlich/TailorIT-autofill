import { MONTH_NAMES } from "../../constants/sites/shared";
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
function parseDateParts(dateText) {
  let year;
  let month;
  let day;
  if (typeof dateText !== "string") return null;
  const trimmedText = dateText.trim();
  const longDateMatch = trimmedText.match(/^([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})$/);
  const isoDateMatch = trimmedText.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/);
  const slashDateMatch = trimmedText.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (longDateMatch) {
    month = MONTH_NAMES.findIndex(monthName => monthName.toLowerCase() === longDateMatch[1].toLowerCase());
    year = Number(longDateMatch[3]);
    day = Number(longDateMatch[2]);
  } else if (isoDateMatch) {
    year = Number(isoDateMatch[1]);
    month = Number(isoDateMatch[2]) - 1;
    day = Number(isoDateMatch[3] || 1);
  } else {
    if (!slashDateMatch) return null;
    month = Number(slashDateMatch[1]) - 1;
    day = Number(slashDateMatch[2]);
    year = Number(slashDateMatch[3]);
  }
  const date = new Date(year, month, day);
  return month >= 0 && year >= 1000 && date.getFullYear() === year && date.getMonth() === month && date.getDate() === day ? {
    year,
    month,
    day
  } : null;
}
export async function fillFreshteamReadonlyDatepicker(input, dateValue) {
  const targetDate = parseDateParts(dateValue);
  const isInputUsable = () => input.isConnected && input.readOnly && input.getAttribute("data-provide") === "datepicker" && !input.matches(":disabled") && input.getAttribute("aria-disabled") !== "true" && input.getClientRects().length > 0;
  if (!targetDate || !isInputUsable()) return false;
  input.focus();
  input.click();
  await sleep(50);
  const isVisible = element => element.isConnected && element.getClientRects().length > 0 && getComputedStyle(element).display !== "none" && getComputedStyle(element).visibility !== "hidden";
  const visibleDropdowns = Array.from(document.querySelectorAll(".datepicker-dropdown")).filter(isVisible);
  if (visibleDropdowns.length !== 1 || !isInputUsable()) return false;
  const dropdown = visibleDropdowns[0];
  const clickPickerElement = async (pickerElement, allowDropdownClose = false) => !(!pickerElement || !isInputUsable() || !isVisible(pickerElement) || pickerElement.classList.contains("disabled")) && pickerElement.getAttribute("aria-disabled") !== "true" && (pickerElement.click(), await sleep(20), isInputUsable() && (allowDropdownClose || dropdown.isConnected));
  const queryPickerView = (viewName, selector) => dropdown.querySelector(`.datepicker-${viewName} ${selector}`);
  const daysView = dropdown.querySelector(".datepicker-days");
  const monthsView = dropdown.querySelector(".datepicker-months");
  const yearsView = dropdown.querySelector(".datepicker-years");
  if (daysView && isVisible(daysView) && !(await clickPickerElement(queryPickerView("days", ".datepicker-switch"))) || monthsView && isVisible(monthsView) && !(await clickPickerElement(queryPickerView("months", ".datepicker-switch"))) || !yearsView || !isVisible(yearsView)) return false;
  let isYearSelected = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    const yearCells = Array.from(dropdown.querySelectorAll(".datepicker-years .year"));
    const matchingYearCells = yearCells.filter(yearCell => yearCell.textContent?.trim() === String(targetDate.year));
    if (matchingYearCells.length === 1) {
      isYearSelected = await clickPickerElement(matchingYearCells[0]);
      break;
    }
    const yearRangeMatch = queryPickerView("years", ".datepicker-switch")?.textContent?.trim().match(/^(\d{4})-(\d{4})$/);
    if (!yearRangeMatch || targetDate.year >= Number(yearRangeMatch[1]) && targetDate.year <= Number(yearRangeMatch[2]) || !(await clickPickerElement(queryPickerView("years", targetDate.year < Number(yearRangeMatch[1]) ? ".prev" : ".next")))) return false;
  }
  if (!isYearSelected) return false;
  const monthCells = Array.from(dropdown.querySelectorAll(".datepicker-months .month"));
  if (monthCells.length !== 12 || !(await clickPickerElement(monthCells[targetDate.month]))) return false;
  const matchingDayCells = Array.from(dropdown.querySelectorAll(".datepicker-days .day:not(.old):not(.new)")).filter(dayCell => dayCell.textContent?.trim() === String(targetDate.day));
  if (matchingDayCells.length !== 1 || !(await clickPickerElement(matchingDayCells[0], true))) return false;
  input.blur();
  await sleep(100);
  const filledDate = parseDateParts(input.value);
  return isInputUsable() && input.validity.valid && input.getAttribute("aria-invalid") !== "true" && !!filledDate && filledDate.year === targetDate.year && filledDate.month === targetDate.month && filledDate.day === targetDate.day;
}
