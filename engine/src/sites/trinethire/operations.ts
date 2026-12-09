import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles, triggerEvents } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { delay } from "../../utils/delay";
import { findExactChoice, isExactChoiceMatch } from "../../fill/methods/choice-match";
function isInputEditable(input) {
  return input.isConnected && !input.disabled && !input.matches(":disabled") && !input.readOnly;
}
export async function fillInputTextField(input, value) {
  return !!(input && isInputEditable(input) && typeof value === "string" && value.trim()) && (input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100), !!isInputEditable(input) && (await fillDefaultInputField(input, value), await delay(100), isInputEditable(input) && input.value === value && input.checkValidity()));
}
export async function fillSalaryAmountField(rule, amount) {
  if (typeof amount !== "number" && typeof amount !== "string") return false;
  const amountText = String(amount).trim();
  const amountNumber = Number(amountText);
  const input = rule.$input;
  if (!input || !isInputEditable(input)) return false;
  const isPerHour = input.closest(".form-group")?.querySelector('input[type="checkbox"][name="applicant[is_per_hour]"]')?.checked === true;
  const isValidFormat = isPerHour ? /^\d+(?:\.\d{1,2})?$/.test(amountText) : /^\d+(?:\.0+)?$/.test(amountText);
  if (!isValidFormat || !Number.isFinite(amountNumber) || amountNumber > 999999999) return false;
  const normalizedAmount = String(amountNumber);
  if (input.maxLength >= 0 && normalizedAmount.length > input.maxLength) return false;
  await fillDefaultInputField(input, normalizedAmount);
  await delay(100);
  const filledValue = input.value.replace(/^\$\s*/, "").replace(/,/g, "").trim();
  return isInputEditable(input) && input.checkValidity() && /^\d+(?:\.\d+)?$/.test(filledValue) && Number(filledValue) === amountNumber;
}
export async function fillSelectField(rule, values) {
  if (!values || values.length !== 1) return false;
  const select = rule.$input;
  const isSelectUsable = () => select?.isConnected && !select.disabled && !select.matches(":disabled") && !select.multiple;
  if (!isSelectUsable()) return false;
  const matchedOption = findExactChoice(Array.from(select.options), values[0], option => option.textContent, option => option.value);
  if (!matchedOption || matchedOption.disabled || matchedOption.closest("optgroup")?.disabled || (select.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(200), !isSelectUsable())) return false;
  const chosenContainer = document.getElementById(select.id + "_chosen");
  const chosenToggle = chosenContainer?.querySelector<HTMLElement>(".chosen-single");
  const chosenSearchInput = chosenContainer?.querySelector<HTMLInputElement>(".chosen-search input");
  if (!chosenContainer || !chosenToggle || !chosenSearchInput) return false;
  if (!chosenContainer.classList.contains("chosen-with-drop")) chosenToggle.click();
  await delay(100);
  chosenSearchInput.focus();
  chosenSearchInput.value = matchedOption.textContent?.trim() || matchedOption.value;
  chosenSearchInput.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  chosenSearchInput.dispatchEvent(new KeyboardEvent("keyup", {
    bubbles: true
  }));
  await delay(150);
  const chosenResult = findExactChoice(Array.from(chosenContainer.querySelectorAll(".chosen-results li.active-result")), matchedOption.textContent, resultItem => resultItem.textContent);
  return chosenResult ? (chosenResult.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true
  })), chosenResult.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true
  })), chosenResult.click(), await delay(100), isSelectUsable() && !matchedOption.disabled && !matchedOption.closest("optgroup")?.disabled && select.checkValidity() && select.selectedOptions[0] === matchedOption) : (chosenContainer.classList.contains("chosen-with-drop") && chosenToggle.click(), false);
}
export async function fillCheckboxField(rule, values) {
  const input = rule.$input;
  if (input?.name === "applicant[is_per_hour]") {
    if (!Array.isArray(values) || values.length !== 1) return false;
    const answer = String(values?.[0] ?? "").trim().toLowerCase();
    if (!["yes", "true", "per hour", "no", "false"].includes(answer) || !isInputEditable(input)) return false;
    const shouldCheck = ["yes", "true", "per hour"].includes(answer);
    if (input.checked !== shouldCheck) input.click();
    await delay(100);
    return isInputEditable(input) && input.checkValidity() && input.checked === shouldCheck;
  }
  const checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length || !Array.isArray(values) || !values.length) return false;
  const isUsableCheckbox = checkbox => checkbox.type === "checkbox" && isInputEditable(checkbox);
  if (!checkboxes.every(isUsableCheckbox)) return false;
  const getCheckboxLabel = checkbox => {
    const labelClone = checkbox.closest("label")?.cloneNode(true);
    labelClone?.querySelectorAll("input").forEach(nestedInput => nestedInput.remove());
    return labelClone?.textContent?.trim() || "";
  };
  const checkboxesToCheck = new Set();
  for (const value of values) {
    if (typeof value !== "string" || !value.trim()) return false;
    const matchingCheckboxes = checkboxes.filter(checkbox => isExactChoiceMatch(getCheckboxLabel(checkbox), value));
    if (matchingCheckboxes.length !== 1 || checkboxesToCheck.has(matchingCheckboxes[0])) return false;
    checkboxesToCheck.add(matchingCheckboxes[0]);
  }
  for (const checkbox of (checkboxes[0].scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), checkboxes)) {
    if (!isUsableCheckbox(checkbox)) return false;
    if (checkbox.checked !== checkboxesToCheck.has(checkbox)) checkbox.click();
  }
  await delay(100);
  return checkboxes.every(checkbox => isUsableCheckbox(checkbox) && checkbox.checked === checkboxesToCheck.has(checkbox) && checkbox.checkValidity());
}
export async function fillRadioGroupField(rule, values) {
  const answer = values?.[0];
  const radioParent = rule.$radioParent;
  if (typeof answer !== "string" || !answer.trim() || !radioParent?.isConnected || (radioParent.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100), !radioParent.isConnected)) return false;
  const radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  const matchingRadios = radios.filter(radio => isExactChoiceMatch(getRadioLabelText(radio), answer));
  if (matchingRadios.length !== 1) return false;
  const targetRadio = matchingRadios[0];
  const isRadioUsable = () => radioParent.isConnected && targetRadio.isConnected && !targetRadio.disabled && !targetRadio.matches(":disabled");
  return !!isRadioUsable() && (targetRadio.checked || targetRadio.click(), await delay(100), isRadioUsable() && targetRadio.checked);
}
function getRadioLabelText(radio) {
  const dataLabel = radio.getAttribute("data-label")?.trim();
  if (dataLabel) return dataLabel;
  const label = radio.closest("label");
  const radioText = label?.querySelector("span.radio-text");
  if (radioText) return radioText.textContent?.trim() || "";
  if (label) {
    const labelClone = label.cloneNode(true);
    const radioInput = labelClone.querySelector('input[type="radio"]');
    if (radioInput) radioInput.remove();
    return labelClone.textContent?.trim() || "";
  }
  return radio.value || "";
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const resumeInput = getResumeFileInput();
  if (resumeInput) await uploadFiles(resumeInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
}
function getResumeFileInput() {
  return document.querySelector('input[type="file"]#applicant_resumes_resume[name="applicant_resumes[resume]"]') ?? null;
}
function isResumeUploaded() {
  return !!(document.querySelector("#resume_field") && document.querySelector("#resume_file_name") && document.querySelector("#resume_file_size"));
}
function normalizeLabelText(text) {
  return String(text ?? "").replace(/\s+/g, " ").replace(/\s*-\s*or:\s*$/i, "").trim().toLowerCase();
}
function getFormGroups() {
  return Array.from(document.querySelectorAll(".form-group"));
}
function findDeleteButton(section, fallbackSelector?) {
  return section.querySelector(".size button") ?? section.querySelector('button[class*="remove"]') ?? section.querySelector(".remove") ?? (fallbackSelector ? section.querySelector(fallbackSelector) : null);
}
function getCoverLetterTarget() {
  const section = getFormGroups().find(formGroup => {
    const label = formGroup.querySelector("label");
    const labelText = normalizeLabelText(label?.textContent);
    const fileInput = formGroup.querySelector('input[type="file"]');
    return !!fileInput && labelText.includes("attach your cover letter");
  });
  return section ? {
    section,
    input: section.querySelector('input[type="file"]'),
    required: true,
    uploadedName: section.querySelector(".name"),
    uploadedMeta: section.querySelector(".size"),
    deleteButton: findDeleteButton(section),
    loader: section.querySelector("#loader"),
    requiresDeleteButtonForSuccess: true
  } : null;
}
function getAttachmentIndex(fileInput) {
  return fileInput?.id.match(/attach_other_files_attach_another_file_(\d+)/i)?.[1] ?? null;
}
function getAttachAnotherFileTarget() {
  const section = getFormGroups().find(formGroup => {
    const label = formGroup.querySelector("label");
    const labelText = normalizeLabelText(label?.textContent);
    const fileInput = formGroup.querySelector('input[type="file"].attach-another-files-attach-another-file');
    return !!fileInput && /^attach another file\s*\*?$/.test(labelText);
  });
  if (!section) return null;
  const fileInput = section.querySelector('input[type="file"].attach-another-files-attach-another-file');
  const labelText = normalizeLabelText(section.querySelector("label")?.textContent);
  const attachmentIndex = getAttachmentIndex(fileInput);
  return {
    section,
    input: fileInput,
    required: /\*$/.test(labelText),
    uploadedName: section.querySelector(".name") ?? (attachmentIndex ? section.querySelector(`#attach_another_file_file_name_${attachmentIndex}`) : null),
    uploadedMeta: section.querySelector(".size") ?? (attachmentIndex ? section.querySelector(`#attach_another_file_file_size_${attachmentIndex}`) : null),
    deleteButton: findDeleteButton(section, attachmentIndex ? `#remove_attach_another_file_${attachmentIndex}` : null),
    loader: section.querySelector("#loader"),
    requiresDeleteButtonForSuccess: true
  };
}
function getEmptyUploadTarget() {
  return {
    section: null,
    input: null,
    required: false,
    uploadedName: null,
    uploadedMeta: null,
    deleteButton: null,
    loader: null,
    requiresDeleteButtonForSuccess: false
  };
}
function resolveCoverLetterTarget() {
  return getCoverLetterTarget() ?? getAttachAnotherFileTarget() ?? getEmptyUploadTarget();
}
function isElementVisible(element) {
  if (!element) return false;
  const computedStyle = window.getComputedStyle(element);
  return computedStyle.display !== "none" && computedStyle.visibility !== "hidden";
}
function hasCoverLetterField() {
  const {
    input,
    uploadedName,
    uploadedMeta
  } = resolveCoverLetterTarget();
  return !!(isResumeUploaded() && input && uploadedName && uploadedMeta);
}
function isCoverLetterUploaded(expectedFileName) {
  const target = resolveCoverLetterTarget();
  const uploadedName = target.uploadedName?.textContent?.trim() || "";
  const hasExpectedName = expectedFileName ? uploadedName.includes(expectedFileName) : uploadedName.length > 0;
  return !!(hasCoverLetterField() && !isElementVisible(target.loader) && hasExpectedName && (!target.requiresDeleteButtonForSuccess || target.deleteButton));
}
export function getTrinethireCoverLetterStatus() {
  return hasCoverLetterField() ? resolveCoverLetterTarget().required ? "required" : "optional" : "";
}
async function removeExistingCoverLetter() {
  const target = resolveCoverLetterTarget();
  const uploadedName = target.uploadedName?.textContent?.trim() || "";
  return !uploadedName || !!target.deleteButton && (target.deleteButton.click(), await waitForCondition(() => {
    const currentTarget = resolveCoverLetterTarget();
    const currentName = currentTarget.uploadedName?.textContent?.trim() || "";
    return !currentName && !currentTarget.deleteButton && !isElementVisible(currentTarget.loader);
  }, {
    timeout: 8000,
    interval: 100,
    observeTarget: document.body
  }));
}
export async function uploadCoverLetter(coverLetterInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const coverLetterStatus = getTrinethireCoverLetterStatus();
  if (!coverLetterStatus) return false;
  const isRemoved = await removeExistingCoverLetter();
  if (!isRemoved) {
    console.warn("[trinethire] failed to remove existing cover letter");
    return false;
  }
  const target = resolveCoverLetterTarget();
  if (!target.input) return false;
  target.input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  const dataTransfer = await fetchCoverLetterPdfAsBlob(coverLetterInfo);
  if (!target.input.files) return false;
  target.input.files = dataTransfer.files;
  triggerEvents(target.input, ["change"]);
  const fileName = `${coverLetterInfo.coverLetterName}.pdf`;
  const isUploaded = await waitForCondition(() => isCoverLetterUploaded(fileName), {
    timeout: 10000,
    interval: 100,
    observeTarget: document.body
  });
  return !!isUploaded && (updateFieldRequiredStatus({
    label: "Cover Letter",
    required: coverLetterStatus === "required",
    type: "file"
  }), updateFilledProgress("Cover Letter"), isUploaded);
}
