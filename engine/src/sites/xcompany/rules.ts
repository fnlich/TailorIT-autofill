import { FIELD_TYPE } from "../../constants/core-enums";
import { FORM_ROOT_SELECTOR, QUESTION_SELECTOR, QUESTION_LABEL_SELECTOR } from "../../constants/sites/xcompany";
function isElementVisible(element) {
  if (!element || "hidden" in element && element.hidden || element.getAttribute?.("aria-hidden") === "true") return false;
  const inlineStyle = (element.getAttribute?.("style") ?? "").replace(/\s+/g, "").toLowerCase();
  if (inlineStyle.includes("display:none") || inlineStyle.includes("visibility:hidden")) return false;
  if (typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
    const computedStyle = window.getComputedStyle(element);
    if (computedStyle.display === "none" || computedStyle.visibility === "hidden" || "offsetParent" in element && element.offsetParent === null && computedStyle.position !== "fixed") return false;
  } else if ("offsetParent" in element && element.offsetParent === null) return false;
  return true;
}
function isQuestionVisible(question) {
  return isElementVisible(question);
}
function cleanLabelText(text) {
  return (text ?? "").replace(/[*\uff0a:]/g, "").replace(/\s+/g, " ").trim(); // \uff0a = full-width *
}
function isQuestionRequired(question, label, input) {
  return !!(input?.required || /[*\uff0a]/.test(question.textContent ?? "")) || /[*\uff0a]/.test(label); // \uff0a = full-width *
}
function getQuestionLabel(question) {
  const questionLabelEl = question.querySelector(QUESTION_LABEL_SELECTOR);
  if (questionLabelEl) return cleanLabelText(questionLabelEl.textContent);
  const labelEl = question.querySelector("label");
  if (labelEl) return cleanLabelText(labelEl.textContent);
  const inputEl = question.querySelector("input, textarea, select");
  return inputEl ? cleanLabelText(inputEl.getAttribute("placeholder") || inputEl.getAttribute("aria-label") || inputEl.getAttribute("name") || inputEl.id) : "";
}
function getExplicitQuestionLabel(question) {
  const questionLabelEl = question.querySelector(QUESTION_LABEL_SELECTOR);
  return cleanLabelText(questionLabelEl?.textContent);
}
function isConsentQuestion(question, radios) {
  const optionLabels = radios.map(getRadioOptionLabel).map(optionLabel => optionLabel.toLowerCase());
  const questionText = cleanLabelText(question.textContent).toLowerCase();
  const explicitLabel = getExplicitQuestionLabel(question);
  return !explicitLabel && optionLabels.includes("i accept") && (questionText.includes("application consent") || questionText.includes("by clicking the “i accept” button") || questionText.includes('by clicking the "i accept" button'));
}
function getRadioOptionLabel(radio) {
  const labelTextEl = radio.closest("label")?.querySelector("span, div:last-child, p");
  if (labelTextEl?.textContent?.trim()) return cleanLabelText(labelTextEl.textContent);
  const siblingText = radio.nextElementSibling?.textContent?.trim();
  return siblingText ? cleanLabelText(siblingText) : cleanLabelText(radio.value);
}
function getCheckboxOptionLabel(checkbox) {
  const labelEl = checkbox.closest("label");
  return cleanLabelText(labelEl?.textContent || checkbox.getAttribute("value") || checkbox.name);
}
function getFileInputLabel(fileInput) {
  const inputName = cleanLabelText(fileInput.name).toLowerCase();
  const inputId = cleanLabelText(fileInput.id).toLowerCase();
  const placeholder = cleanLabelText(fileInput.getAttribute("placeholder")).toLowerCase();
  const questionText = cleanLabelText(fileInput.closest(QUESTION_SELECTOR)?.textContent).toLowerCase();
  if (inputName.includes("cover") || inputId.includes("cover") || placeholder.includes("cover") || questionText.includes("cover letter")) return "Cover Letter";
  if (inputName.includes("resume") || inputId.includes("resume") || placeholder.includes("resume") || questionText.includes("resume/cv") || questionText.includes("resume")) return "Resume/CV";
  const labelEl = fileInput.closest(QUESTION_SELECTOR)?.querySelector(`label[for="${fileInput.id}"]`);
  return cleanLabelText(labelEl?.textContent);
}
function buildTextRule(question) {
  const textInput = question.querySelector('input:not([type="hidden"]):not([type="file"]):not([type="radio"]):not([type="checkbox"])');
  const textarea = question.querySelector("textarea");
  const input = textInput ?? textarea;
  if (!input) return null;
  const label = getQuestionLabel(question);
  return label ? {
    label,
    required: isQuestionRequired(question, label, input),
    type: FIELD_TYPE.TEXT,
    $label: question,
    $input: input
  } : null;
}
function buildSelectRule(question) {
  const select = question.querySelector("select");
  if (!select) return null;
  const label = getQuestionLabel(question);
  if (!label) return null;
  const options = Array.from(select.options).map(option => cleanLabelText(option.textContent || option.value)).filter(Boolean);
  return {
    label,
    required: isQuestionRequired(question, label, select),
    type: FIELD_TYPE.SELECT,
    $label: question,
    $input: select,
    options
  };
}
function buildRadioGroupRule(question) {
  const radios = Array.from(question.querySelectorAll('input[type="radio"]'));
  if (!radios.length) return null;
  const label = isConsentQuestion(question, radios) ? "I Accept" : getQuestionLabel(question);
  return label ? {
    label,
    required: isQuestionRequired(question, label, radios[0]),
    type: FIELD_TYPE.RADIOGROUP,
    $label: question,
    $input: radios[0],
    $radioParent: question,
    options: radios.map(getRadioOptionLabel).filter(Boolean)
  } : null;
}
function buildCheckboxRule(question) {
  const checkboxes = Array.from(question.querySelectorAll('input[type="checkbox"]'));
  if (!checkboxes.length) return null;
  const label = getQuestionLabel(question);
  return label ? {
    label,
    required: isQuestionRequired(question, label, checkboxes[0]),
    type: FIELD_TYPE.CHECKBOX,
    $label: question,
    $input: checkboxes[0],
    $checkboxs: checkboxes,
    options: checkboxes.map(getCheckboxOptionLabel).filter(Boolean)
  } : null;
}
function buildQuestionRule(question) {
  return question.querySelector('input[type="file"]') ? null : buildRadioGroupRule(question) || buildCheckboxRule(question) || buildSelectRule(question) || buildTextRule(question);
}
function getSnapshotLabel(question) {
  const fileInput = question.querySelector('input[type="file"]');
  if (fileInput) return getFileInputLabel(fileInput);
  const radios = Array.from(question.querySelectorAll('input[type="radio"]'));
  return radios.length > 0 && isConsentQuestion(question, radios) ? "I Accept" : getQuestionLabel(question);
}
function getSnapshotValue(question) {
  const fileInput = question.querySelector('input[type="file"]');
  if (fileInput) return fileInput.files?.[0]?.name || "";
  const radios = Array.from(question.querySelectorAll('input[type="radio"]'));
  if (radios.length > 0) {
    const checkedRadio = radios.find(radio => radio.checked);
    return checkedRadio ? getRadioOptionLabel(checkedRadio) : "";
  }
  const checkboxes = Array.from(question.querySelectorAll('input[type="checkbox"]'));
  if (checkboxes.length > 0) return checkboxes.filter(checkbox => checkbox.checked).map(checkbox => getCheckboxOptionLabel(checkbox));
  const select = question.querySelector("select");
  if (select) return cleanLabelText(select.selectedOptions?.[0]?.textContent || select.value || "");
  const textInput = question.querySelector('input:not([type="hidden"]):not([type="file"]):not([type="radio"]):not([type="checkbox"])');
  if (textInput) return textInput.value || "";
  const textarea = question.querySelector("textarea");
  return textarea && textarea.value || "";
}
export function getXCompanyFormRoot() {
  return document.querySelector(FORM_ROOT_SELECTOR) ?? document.querySelector("x-island form") ?? document.querySelector("form") ?? document.body;
}
export async function extractRules() {
  const formRoot = getXCompanyFormRoot();
  const questions = Array.from(formRoot.querySelectorAll(QUESTION_SELECTOR)).filter(isQuestionVisible);
  const rules = [];
  for (const question of questions) {
    const rule = buildQuestionRule(question);
    if (rule) rules.push(rule);
  }
  return rules;
}
export async function getFormSnapshot(_rules) {
  const formRoot = getXCompanyFormRoot();
  const questions = Array.from(formRoot.querySelectorAll(QUESTION_SELECTOR)).filter(isQuestionVisible);
  return questions.reduce((snapshot, question) => {
    const label = getSnapshotLabel(question);
    if (label) snapshot[label] = getSnapshotValue(question);
    return snapshot;
  }, {});
}
