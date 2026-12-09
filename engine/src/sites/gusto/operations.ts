import { isExactChoiceMatch, findExactChoice } from "../../fill/methods/choice-match";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { RESUME_INPUT_SELECTOR, COVER_LETTER_INPUT_SELECTOR, TRUTHY_VALUES, FALSY_VALUES } from "../../constants/sites/gusto";
function normalizeText(text) {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}
function toAnswerList(answer) {
  if (Array.isArray(answer)) return answer.map(item => String(item ?? "").trim()).filter(Boolean);
  if (answer == null) return [];
  const text = String(answer).trim();
  return text ? [text] : [];
}
function getSingleAnswer(answer) {
  const answers = toAnswerList(answer);
  const uniqueAnswers = new Set(answers.map(normalizeText));
  return uniqueAnswers.size === 1 ? answers[0] : undefined;
}
function simulateClick(element) {
  element.focus();
  element.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  element.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  element.click();
}
function getChoiceLabel(input) {
  if (input.id) {
    const labelElement = document.querySelector(`label[for="${CSS.escape(input.id)}"]`);
    if (labelElement instanceof HTMLElement) return normalizeText(labelElement.textContent || "");
  }
  const parentLabel = input.closest("label");
  return parentLabel instanceof HTMLElement ? normalizeText(parentLabel.textContent || "") : normalizeText(input.value || "");
}
function getVisibleOptionElements() {
  return Array.from(document.querySelectorAll('[role="option"], [role="menuitemradio"], [role="menuitemcheckbox"], li, button, div')).filter(element => {
    const text = normalizeText(element.textContent || "");
    if (!text || element.querySelector("input, select, textarea")) return false;
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}
function findOptionElement(optionText) {
  const normalizedOptionText = normalizeText(optionText);
  return getVisibleOptionElements().find(element => {
    const text = normalizeText(element.textContent || "");
    return isExactChoiceMatch(text, normalizedOptionText);
  }) || null;
}
function getUploadLabel(fileInput) {
  const labelText = fileInput.getAttribute("aria-label") || fileInput.closest("label")?.textContent || "Resume/CV";
  return normalizeText(labelText).includes("cover") ? "Cover Letter" : "Resume/CV";
}
function getFileUploadContainer(fileInput) {
  return fileInput.closest('[data-controller="file-upload"]') || fileInput.closest("label");
}
function isFileUploadConfirmed(fileInput) {
  if (!fileInput.files || fileInput.files.length === 0) return false;
  const container = getFileUploadContainer(fileInput);
  if (!container || !fileInput.isConnected) return false;
  const fileLabelContainer = container.querySelector('[data-file-upload-target="fileLabelContainer"]');
  const fileLabel = container.querySelector('[data-file-upload-target="fileLabel"]');
  if (!fileLabelContainer || !fileLabel || fileInput.files.length !== 1) return false;
  for (let ancestor = fileLabelContainer; ancestor; ancestor = ancestor.parentElement) {
    const style = getComputedStyle(ancestor);
    if (ancestor.hidden || ancestor.classList.contains("hidden") || ancestor.getAttribute("aria-hidden") === "true" || style.display === "none" || style.visibility === "hidden") return false;
  }
  return fileLabelContainer.isConnected && fileLabel.textContent?.trim() === fileInput.files[0].name;
}
export async function preFillForm() {
  Array.from(document.querySelectorAll("details")).forEach(details => {
    details.open = true;
  });
  await delay(100);
}
function isEditable(element) {
  return !!element?.isConnected && !("readOnly" in element && element.readOnly) && !element.matches(":disabled") && element.getAttribute("aria-disabled") !== "true";
}
export async function fillInputTextField(input, value) {
  if (!isEditable(input)) return false;
  const text = typeof value === "string" ? value : value && [value.start, value.end].filter(Boolean).join(" - ");
  if (!text) return false;
  const clonedInput = input.cloneNode();
  clonedInput.value = text;
  return !!(clonedInput.value === text && clonedInput.checkValidity()) && (input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100), await fillDefaultInputField(input, text), isEditable(input) && input.value === text && input.checkValidity());
}
export async function fillSelectField(rule, answers) {
  const answer = getSingleAnswer(answers);
  if (!answer) return false;
  const input = rule.$input;
  if (!isEditable(input)) return false;
  if (input instanceof HTMLSelectElement) {
    const matchedOption = findExactChoice(Array.from(input.options), answer, option => option.textContent || option.value || "");
    return !(!matchedOption || matchedOption.disabled || matchedOption.parentElement?.matches("optgroup:disabled")) && (input.value = matchedOption.value, input.dispatchEvent(new Event("input", {
      bubbles: true
    })), input.dispatchEvent(new Event("change", {
      bubbles: true
    })), await delay(150), isEditable(input) && matchedOption.isConnected && matchedOption.selected && input.checkValidity());
  }
  input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  simulateClick(input);
  await delay(200);
  const optionElement = findOptionElement(answer);
  return optionElement ? (simulateClick(optionElement), await delay(150), isEditable(input) && (normalizeText(input.textContent || "") === normalizeText(answer) || optionElement.isConnected && (optionElement.getAttribute("aria-selected") === "true" || optionElement.getAttribute("aria-checked") === "true"))) : (document.body.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true
  })), false);
}
export async function fillCheckboxField(rule, answers) {
  let checkboxesToCheck;
  const checkboxes = rule.$checkboxs || [];
  const answerList = toAnswerList(answers);
  if (!checkboxes.length || !answerList.length) return false;
  if (answerList.length === 1 && rule.options.length <= 1) {
    const normalizedAnswer = normalizeText(answerList[0]);
    if (![...TRUTHY_VALUES, ...FALSY_VALUES].includes(normalizedAnswer)) return false;
    checkboxesToCheck = new Set(TRUTHY_VALUES.includes(normalizedAnswer) ? [checkboxes[0]] : []);
  } else {
    const matchedCheckboxes = answerList.map(answer => findExactChoice(checkboxes, answer, getChoiceLabel));
    if (matchedCheckboxes.some(matchedCheckbox => !matchedCheckbox)) return false;
    checkboxesToCheck = new Set(matchedCheckboxes);
  }
  if (checkboxes.some(checkbox => !isEditable(checkbox))) return false;
  for (const checkbox of checkboxes) if (checkbox.checked !== checkboxesToCheck.has(checkbox)) {
    simulateClick(checkbox);
    await delay(100);
  }
  return checkboxes.every(checkbox => isEditable(checkbox) && checkbox.checked === checkboxesToCheck.has(checkbox) && checkbox.checkValidity());
}
export async function fillRadioGroupFiled(rule, answers) {
  const answer = normalizeText(getSingleAnswer(answers) || "");
  if (!answer) return false;
  const radioParent = rule.$radioParent;
  if (!radioParent) return false;
  const radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  const matchedRadio = findExactChoice(radios, answer, getChoiceLabel, radio => radio.value);
  return !!(matchedRadio && isEditable(matchedRadio)) && (matchedRadio.checked || (simulateClick(matchedRadio), await delay(100)), isEditable(matchedRadio) && matchedRadio.checked && matchedRadio.checkValidity());
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const fileInput = document.querySelector<HTMLInputElement>(RESUME_INPUT_SELECTOR);
  if (!fileInput) return false;
  const label = getUploadLabel(fileInput);
  const dataTransfer = await fetchPdfAsBlob(resumeInfo);
  if (!fileInput.files) return false;
  updateFieldRequiredStatus({
    label,
    required: label === "Resume/CV",
    ...(label === "Cover Letter" ? {
      type: "file"
    } : {})
  });
  fileInput.files = dataTransfer.files;
  fileInput.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: false
  }));
  fileInput.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: false
  }));
  const confirmedInput = await getTargetOrTimeout(() => isFileUploadConfirmed(fileInput) ? fileInput : null, () => false, 30);
  return !!confirmedInput && (updateFilledProgress(label), true);
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  const fileInput = document.querySelector<HTMLInputElement>(COVER_LETTER_INPUT_SELECTOR);
  if (!fileInput) return false;
  const dataTransfer = await fetchCoverLetterPdfAsBlob(coverLetter);
  if (!fileInput.files) return false;
  updateFieldRequiredStatus({
    label: "Cover Letter",
    required: fileInput.required,
    type: "file"
  });
  fileInput.files = dataTransfer.files;
  fileInput.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: false
  }));
  fileInput.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: false
  }));
  const confirmedInput = await getTargetOrTimeout(() => isFileUploadConfirmed(fileInput) ? fileInput : null, () => false, 30);
  return !!confirmedInput && (updateFilledProgress("Cover Letter"), true);
}
export async function removeResume() {
  const resumeInput = document.querySelector(RESUME_INPUT_SELECTOR);
  const container = resumeInput && getFileUploadContainer(resumeInput);
  if (!container) return;
  const removeButton = Array.from(container.querySelectorAll("button, [role='button']")).find(button => {
    const text = normalizeText(button.textContent || "");
    return text.includes("remove resume") || text.includes("delete resume") || text.includes("remove file") || text === "remove" || text === "delete";
  });
  if (removeButton) {
    simulateClick(removeButton);
    await delay(200);
  }
}
