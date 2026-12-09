export function isAdpDateInput(element) {
  return element instanceof HTMLInputElement && element.type === "text" && element.classList.contains("vdl-date-time-picker__input") && element.placeholder.trim() === "MM/DD/YYYY";
}
export function normalizeAdpDateAnswer(answer) {
  if (typeof answer !== "string") return null;
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(answer.trim());
  if (!match) return null;
  const [, monthText, dayText, yearText] = match;
  const month = Number(monthText);
  const day = Number(dayText);
  const year = Number(yearText);
  if (year < 1 || month < 1 || month > 12 || day < 1) return null;
  const isLeapYear = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
  const daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day > daysInMonth[month - 1] ? null : `${monthText.padStart(2, "0")}/${dayText.padStart(2, "0")}/${yearText}`;
}
