import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { FillError } from "../../fill/shared/filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
import { isAvailableControl, choiceLabel, selectableOptions, resumeReceipt } from "./rules";
const normalizeText = value => String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase();
function findUniqueMatch(candidates, answer, getLabel) {
  const matches = candidates.filter(candidate => normalizeText(getLabel(candidate)) === normalizeText(answer));
  if (matches.length !== 1) throw new FillError("Paycor answer does not identify one available option");
  return matches[0];
}
function normalizeDate(rawDate) {
  const trimmedDate = rawDate.trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmedDate);
  const usMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmedDate);
  if (!isoMatch && !usMatch) throw new FillError("Paycor date format is unsupported");
  const [year, month, day] = isoMatch ? [Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3])] : [Number(usMatch[3]), Number(usMatch[1]), Number(usMatch[2])];
  const isLeapYear = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
  const daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInMonth[month - 1]) throw new FillError("Paycor date is not a valid calendar date");
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
function formatMobilePhone(rawPhone) {
  const trimmedPhone = rawPhone.trim();
  const nationalPhone = trimmedPhone.replace(/^(?:\+1|\(\s*\+1\s*\))[\s.\-]*/, "");
  if (!/^[\d().\-\s]+$/.test(nationalPhone)) throw new FillError("Paycor mobile phone format is unsupported");
  const digits = nationalPhone.replace(/\D/g, "");
  if (digits.length !== 10) throw new FillError("Paycor mobile phone requires 10 national digits");
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}
export async function fillField(rule, answers) {
  if (rule.manual) throw new FillError("Paycor requires the applicant to complete this field manually");
  if (!isAvailableControl(rule.$input)) throw new FillError("Paycor field is no longer available");
  if (!answers?.length || answers.some(answer => answer == null || String(answer).trim() === "")) throw new FillError("Paycor answer is empty");
  const input = rule.$input;
  if (rule.$checkboxs) {
    const choices = rule.$checkboxs.filter(isAvailableControl);
    const selectedChoices = answers.map(answer => findUniqueMatch(choices, answer, choiceLabel));
    if (rule.type === FIELD_TYPE.RADIOGROUP && selectedChoices.length !== 1) throw new FillError("Paycor radio requires one answer");
    for (const choice of choices) {
      const shouldCheck = selectedChoices.includes(choice);
      if (choice.checked !== shouldCheck && (shouldCheck || choice.type === "checkbox")) choice.click();
    }
    if (choices.some(choice => choice.checked !== selectedChoices.includes(choice))) throw new FillError("Paycor choice did not persist");
    return;
  }
  if (input.tagName === "SELECT") {
    const select = input;
    if (!select.multiple && answers.length !== 1) throw new FillError("Paycor select requires one answer");
    const selectedOptions = answers.map(answer => findUniqueMatch(selectableOptions(select), answer, option => option.textContent || ""));
    for (const option of Array.from(select.options)) option.selected = selectedOptions.includes(option);
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    if (Array.from(select.options).some(option => option.selected !== selectedOptions.includes(option))) throw new FillError("Paycor selection did not persist");
    return;
  }
  if (answers.length !== 1) throw new FillError("Paycor text requires one answer");
  const textValue = rule.mobilePhone ? formatMobilePhone(String(answers[0])) : input.type === "date" ? normalizeDate(String(answers[0])) : String(answers[0]);
  const probeInput = input.cloneNode(false);
  probeInput.value = textValue;
  const violatesLength = control => control.maxLength >= 0 && textValue.length > control.maxLength || control.minLength >= 0 && textValue.length > 0 && textValue.length < control.minLength;
  if (probeInput.value !== textValue || violatesLength(probeInput) || !probeInput.checkValidity()) throw new FillError("Paycor text does not meet field constraints");
  input.focus();
  input.value = textValue;
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  input.blur();
  const isPersisted = input.type === "tel" ? input.value.replace(/\D/g, "") === textValue.replace(/\D/g, "") && /\d/.test(input.value) : input.value === textValue;
  if (!isPersisted || !isAvailableControl(input) || !input.checkValidity() || violatesLength(input)) throw new FillError("Paycor text did not persist");
}
export async function uploadResume(resumeUrl) {
  const fileInput = document.querySelector<HTMLInputElement>('form#uploadResume #uploadResumeInput[type="file"]');
  if (!fileInput || fileInput.disabled) throw new FillError("Paycor resume input unavailable");
  const resumeBlob = await fetchPdfAsBlob(resumeUrl);
  const resumeFile = resumeBlob.files[0];
  if (!resumeFile) throw new FillError("Paycor resume download returned no file");
  const previousReceipt = resumeReceipt();
  fileInput.files = resumeBlob.files;
  fileInput.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  for (let attempt = 0; attempt < 150; attempt++) {
    await delay(100);
    const receipt = resumeReceipt();
    if (receipt.name === resumeFile.name && receipt.hash && (receipt.hash !== previousReceipt.hash || receipt.name !== previousReceipt.name)) return;
  }
  throw new FillError("Paycor resume upload has no fresh server receipt");
}
