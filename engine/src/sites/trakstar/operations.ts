import { FillError } from "../../fill/shared/filler";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { delay } from "../../utils/delay";
const normalizeText = text => text?.replace(/\s+/g, " ").trim() || "";
const normalizeKey = text => normalizeText(text).toLowerCase();
const escapeAttributeValue = value => value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
export async function fillInputTextField(input, value) {
  const isEditable = () => input?.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
  return !!(isEditable() && typeof value === "string" && value.trim()) && (input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(50), !!isEditable() && (await fillDefaultInputField(input, value), await delay(100), !!(isEditable() && input.value === value && input.checkValidity())));
}
export async function fillSelectField(rule, answers) {
  const select = rule.$input;
  const normalizedAnswers = [...new Set((answers || []).map(normalizeKey).filter(Boolean))];
  if (normalizedAnswers.length !== 1) return false;
  const answer = normalizedAnswers[0];
  const isSelectEnabled = () => select?.isConnected && !select.disabled && !select.matches(":disabled");
  if (!isSelectEnabled() || !answer) return false;
  const targetText = normalizeKey(answer);
  const matchingOptions = Array.from(select.options).filter(option => normalizeKey(option.textContent) === targetText || normalizeKey(option.value) === targetText);
  if (matchingOptions.length !== 1) return false;
  const targetOption = matchingOptions[0];
  const isOptionEnabled = () => targetOption.isConnected && !targetOption.disabled && !targetOption.closest("optgroup")?.disabled;
  return !!isOptionEnabled() && (select.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(50), !!(isSelectEnabled() && isOptionEnabled()) && (select.focus(), select.value = targetOption.value, select.dispatchEvent(new Event("input", {
    bubbles: true
  })), select.dispatchEvent(new Event("change", {
    bubbles: true
  })), select.blur(), await delay(100), !!(isSelectEnabled() && isOptionEnabled() && select.selectedOptions[0] === targetOption && select.checkValidity())));
}
export async function fillCheckboxField(rule, answers) {
  const normalizedAnswers = (answers || []).map(normalizeKey).filter(Boolean);
  const checkboxes = Array.from(rule.$checkboxs || []);
  if (!normalizedAnswers.length || !checkboxes.length) return false;
  const checkboxesToCheck = new Set();
  for (const answer of normalizedAnswers) {
    const matchingCheckboxes = checkboxes.filter(checkbox => normalizeKey(checkbox.labels?.[0]?.textContent || checkbox.closest("label")?.textContent || checkbox.value) === answer);
    if (matchingCheckboxes.length !== 1) return false;
    checkboxesToCheck.add(matchingCheckboxes[0]);
  }
  const isCheckboxEnabled = checkbox => checkbox.isConnected && !checkbox.disabled && !checkbox.matches(":disabled");
  if (checkboxes.some(checkbox => !isCheckboxEnabled(checkbox))) return false;
  for (const checkbox of checkboxes) if (checkbox.checked !== checkboxesToCheck.has(checkbox)) {
    checkbox.click();
    await delay(50);
  }
  await delay(100);
  return checkboxes.every(checkbox => isCheckboxEnabled(checkbox) && checkbox.checked === checkboxesToCheck.has(checkbox) && checkbox.checkValidity());
}
export async function fillRadioField(rule, answers) {
  const normalizedAnswers = [...new Set((answers || []).map(normalizeKey).filter(Boolean))];
  if (normalizedAnswers.length !== 1) return false;
  const answer = normalizedAnswers[0];
  const radios = rule.$input;
  if (!answer || !radios?.length) return false;
  const matchingRadios = radios.filter(radio => {
    const radioLabel = radio.labels?.[0]?.textContent || radio.closest("label")?.textContent;
    return normalizeKey(radioLabel) === answer || normalizeKey(radio.value) === answer;
  });
  if (matchingRadios.length !== 1) return false;
  const targetRadio = matchingRadios[0];
  const isRadioEnabled = () => targetRadio.isConnected && !targetRadio.disabled && !targetRadio.matches(":disabled");
  return !!isRadioEnabled() && (targetRadio.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(50), !!isRadioEnabled() && (targetRadio.checked || (targetRadio.click(), targetRadio.dispatchEvent(new Event("input", {
    bubbles: true
  })), targetRadio.dispatchEvent(new Event("change", {
    bubbles: true
  }))), await delay(100), !!(isRadioEnabled() && targetRadio.checked && targetRadio.checkValidity() && radios.every(radio => radio === targetRadio || !radio.checked))));
}
const getApplicationForm = () => document.querySelector("form#job_application_form") || document;
const findFileInput = (fieldNames, labelPattern) => {
  const formRoot = getApplicationForm();
  const fileInputs = Array.from(formRoot.querySelectorAll<HTMLInputElement>('input[type="file"]'));
  for (const fileInput of fileInputs) {
    const inputId = fileInput.id.toLowerCase();
    const inputName = fileInput.name.toLowerCase();
    if (fieldNames.some(fieldName => fieldName === inputName || `id_${fieldName}` === inputId)) return fileInput;
  }
  return labelPattern && fileInputs.find(candidateInput => {
    const label = document.querySelector(`label[for="${escapeAttributeValue(candidateInput.id)}"]`);
    return labelPattern.test(label?.textContent || "");
  }) || null;
};
export const getResumeInput = () => findFileInput(["resume"], /\bresume\b/i);
export function hasAttachedTrakstarResume(resumeInput: HTMLInputElement = getResumeInput()) {
  const form = resumeInput?.form;
  if (!resumeInput?.isConnected || resumeInput.disabled || resumeInput.matches(":disabled") || resumeInput.getAttribute("aria-invalid") === "true" || !resumeInput.checkValidity() || !form || form.id !== "job_application_form" || form.method !== "post" || form.enctype !== "multipart/form-data" || !resumeInput.name || resumeInput.closest('[aria-busy="true"]') || resumeInput.parentElement?.querySelector('[aria-busy="true"], [role="progressbar"], [role="alert"], .errorlist')) return false;
  const files = Array.from(resumeInput.files || []);
  if (!files.length || files.some(file => !file.name || !file.size)) return false;
  const submittedFiles = new FormData(form).getAll(resumeInput.name);
  return submittedFiles.length === files.length && submittedFiles.every((submittedFile, index) => submittedFile instanceof File && submittedFile.name === files[index].name && submittedFile.size === files[index].size && submittedFile.type === files[index].type && submittedFile.lastModified === files[index].lastModified);
}
export const getCoverLetterInput = () => findFileInput(["cover_letter"], /cover\s+letter/i);
export function getCoverLetterStatus() {
  const coverLetterInput = getCoverLetterInput() as HTMLInputElement;
  return coverLetterInput ? coverLetterInput.required ? "required" : "optional" : "";
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const resumeInput = getResumeInput() as HTMLInputElement;
  if (!resumeInput) throw new FillError("(Resume) Could not find upload input");
  await uploadFiles(resumeInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV", resumeInput.required);
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  const coverLetterInput = getCoverLetterInput() as HTMLInputElement;
  if (coverLetterInput) await uploadFiles(coverLetterInput, await fetchCoverLetterPdfAsBlob(coverLetter), updateFieldRequiredStatus, updateFilledProgress, "Cover Letter", coverLetterInput.required);
}
