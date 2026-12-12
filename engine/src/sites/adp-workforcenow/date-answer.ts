export function isAdpDateInput(element) {
  return element instanceof HTMLInputElement && element.type === "text" && element.classList.contains("vdl-date-time-picker__input") && element.placeholder.trim() === "MM/DD/YYYY";
}
// 2026-12-11 (TailorIT, engine/README.md "Changes since v4.0"): the worker answers a date year first, "2027-01-15"
// (src/background/engine/answerer.ts yearFirst, the form the reference's other fillers read), where the reference's
// backend answered ADP's date boxes as they take one, "01/15/2027" (normalizeAdpDateAnswer reads nothing else), so
// ADP's start-date questions were left empty. Such a date is written MM/DD/YYYY in ADP's date picker (its
// input.vdl-date-time-picker__input: the "MM/DD/YYYY" boxes, and fixtures/adp/jr6-questions2-blank's, whose
// placeholder reads "MM/DM/YYYY"); any other answer, or box, is unchanged.
export function adpDatePickerAnswer(element, answer) {
  if (!(element instanceof HTMLInputElement) || !element.classList.contains("vdl-date-time-picker__input") || typeof answer !== "string") return answer;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(answer.trim());
  return match ? `${match[2]}/${match[3]}/${match[1]}` : answer;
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
