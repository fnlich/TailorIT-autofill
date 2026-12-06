var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getXCompanyFormRoot", () => getXCompanyFormRoot),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums");
let FORM_ROOT_SELECTOR = "#main x-island form",
  QUESTION_SELECTOR = '[class*="_question_"]',
  QUESTION_LABEL_SELECTOR = '[class*="_questionLabel_"], [class*="_questionLabelMedium_"]';
function isElementVisible(element) {
  if (!element || "hidden" in element && element.hidden || element.getAttribute?.("aria-hidden") === "true") return false;
  let inlineStyle = (element.getAttribute?.("style") ?? "").replace(/\s+/g, "").toLowerCase();
  if (inlineStyle.includes("display:none") || inlineStyle.includes("visibility:hidden")) return false;
  if ("undefined" != typeof window && "function" == typeof window.getComputedStyle) {
    let computedStyle = window.getComputedStyle(element);
    if ("none" === computedStyle.display
      || "hidden" === computedStyle.visibility
      || "offsetParent" in element && null === element.offsetParent && "fixed" !== computedStyle.position)
      return false
  } else if ("offsetParent" in element && null === element.offsetParent) return false;
  return true
}
function isQuestionVisible(question) {
  return isElementVisible(question)
}
function cleanLabelText(text) {
  return (text ?? "").replace(/[*\uff0a:]/g, "").replace(/\s+/g, " ").trim()  // \uff0a = full-width *
}
function isQuestionRequired(question, label, input) {
  return !!(input?.required || /[*\uff0a]/.test(question.textContent ?? "")) || /[*\uff0a]/.test(label)  // \uff0a = full-width *
}
function getQuestionLabel(question) {
  let questionLabelEl = question.querySelector(QUESTION_LABEL_SELECTOR);
  if (questionLabelEl) return cleanLabelText(questionLabelEl.textContent);
  let labelEl = question.querySelector("label");
  if (labelEl) return cleanLabelText(labelEl.textContent);
  let inputEl = question.querySelector("input, textarea, select");
  return inputEl
    ? cleanLabelText(inputEl.getAttribute("placeholder")
      || inputEl.getAttribute("aria-label")
      || inputEl.getAttribute("name")
      || inputEl.id)
    : ""
}
function getExplicitQuestionLabel(question) {
  let questionLabelEl = question.querySelector(QUESTION_LABEL_SELECTOR);
  return cleanLabelText(questionLabelEl?.textContent)
}
function isConsentQuestion(question, radios) {
  let optionLabels = radios.map(getRadioOptionLabel).map(optionLabel => optionLabel.toLowerCase()),
    questionText = cleanLabelText(question.textContent).toLowerCase(),
    explicitLabel = getExplicitQuestionLabel(question);
  return !explicitLabel
    && optionLabels.includes("i accept")
    && (questionText.includes("application consent")
      || questionText.includes("by clicking the “i accept” button")
      || questionText.includes('by clicking the "i accept" button'))
}
function getRadioOptionLabel(radio) {
  let labelTextEl = radio.closest("label")?.querySelector("span, div:last-child, p");
  if (labelTextEl?.textContent?.trim()) return cleanLabelText(labelTextEl.textContent);
  let siblingText = radio.nextElementSibling?.textContent?.trim();
  return siblingText ? cleanLabelText(siblingText) : cleanLabelText(radio.value)
}
function getCheckboxOptionLabel(checkbox) {
  let labelEl = checkbox.closest("label");
  return cleanLabelText(labelEl?.textContent || checkbox.getAttribute("value") || checkbox.name)
}
function getFileInputLabel(fileInput) {
  let inputName = cleanLabelText(fileInput.name).toLowerCase(),
    inputId = cleanLabelText(fileInput.id).toLowerCase(),
    placeholder = cleanLabelText(fileInput.getAttribute("placeholder")).toLowerCase(),
    questionText = cleanLabelText(fileInput.closest(QUESTION_SELECTOR)?.textContent).toLowerCase();
  if (inputName.includes("cover")
    || inputId.includes("cover")
    || placeholder.includes("cover")
    || questionText.includes("cover letter"))
    return "Cover Letter";
  if (inputName.includes("resume")
    || inputId.includes("resume")
    || placeholder.includes("resume")
    || questionText.includes("resume/cv")
    || questionText.includes("resume"))
    return "Resume/CV";
  let labelEl = fileInput.closest(QUESTION_SELECTOR)?.querySelector(`label[for="${fileInput.id}"]`);
  return cleanLabelText(labelEl?.textContent)
}
function buildTextRule(question) {
  let textInput = question.querySelector('input:not([type="hidden"]):not([type="file"]):not([type="radio"]):not([type="checkbox"])'),
    textarea = question.querySelector("textarea"),
    input = textInput ?? textarea;
  if (!input) return null;
  let label = getQuestionLabel(question);
  return label
    ? {
      label: label,
      required: isQuestionRequired(question, label, input),
      type: _enums.FIELD_TYPE.TEXT,
      $label: question,
      $input: input
    }
    : null
}
function buildSelectRule(question) {
  let select = question.querySelector("select");
  if (!select) return null;
  let label = getQuestionLabel(question);
  if (!label) return null;
  let options = Array
    .from(select.options)
    .map(option => cleanLabelText(option.textContent || option.value))
    .filter(Boolean);
  return {
    label: label,
    required: isQuestionRequired(question, label, select),
    type: _enums.FIELD_TYPE.SELECT,
    $label: question,
    $input: select,
    options: options
  }
}
function buildRadioGroupRule(question) {
  let radios = Array.from(question.querySelectorAll('input[type="radio"]'));
  if (!radios.length) return null;
  let label = isConsentQuestion(question, radios) ? "I Accept" : getQuestionLabel(question);
  return label
    ? {
      label: label,
      required: isQuestionRequired(question, label, radios[0]),
      type: _enums.FIELD_TYPE.RADIOGROUP,
      $label: question,
      $input: radios[0],
      $radioParent: question,
      options: radios.map(getRadioOptionLabel).filter(Boolean)
    }
    : null
}
function buildCheckboxRule(question) {
  let checkboxes = Array.from(question.querySelectorAll('input[type="checkbox"]'));
  if (!checkboxes.length) return null;
  let label = getQuestionLabel(question);
  return label
    ? {
      label: label,
      required: isQuestionRequired(question, label, checkboxes[0]),
      type: _enums.FIELD_TYPE.CHECKBOX,
      $label: question,
      $input: checkboxes[0],
      $checkboxs: checkboxes,
      options: checkboxes.map(getCheckboxOptionLabel).filter(Boolean)
    }
    : null
}
function buildQuestionRule(question) {
  return question.querySelector('input[type="file"]')
    ? null
    : buildRadioGroupRule(question) || buildCheckboxRule(question) || buildSelectRule(question) || buildTextRule(question)
}
function getSnapshotLabel(question) {
  let fileInput = question.querySelector('input[type="file"]');
  if (fileInput) return getFileInputLabel(fileInput);
  let radios = Array.from(question.querySelectorAll('input[type="radio"]'));
  return radios.length > 0 && isConsentQuestion(question, radios) ? "I Accept" : getQuestionLabel(question)
}
function getSnapshotValue(question) {
  let fileInput = question.querySelector('input[type="file"]');
  if (fileInput) return fileInput.files?.[0]?.name || "";
  let radios = Array.from(question.querySelectorAll('input[type="radio"]'));
  if (radios.length > 0) {
    let checkedRadio = radios.find(radio => radio.checked);
    return checkedRadio ? getRadioOptionLabel(checkedRadio) : ""
  }
  let checkboxes = Array.from(question.querySelectorAll('input[type="checkbox"]'));
  if (checkboxes.length > 0) return checkboxes.filter(checkbox => checkbox.checked).map(checkbox => getCheckboxOptionLabel(checkbox));
  let select = question.querySelector("select");
  if (select) return cleanLabelText(select.selectedOptions?.[0]?.textContent || select.value || "");
  let textInput = question.querySelector('input:not([type="hidden"]):not([type="file"]):not([type="radio"]):not([type="checkbox"])');
  if (textInput) return textInput.value || "";
  let textarea = question.querySelector("textarea");
  return textarea && textarea.value || ""
}
function getXCompanyFormRoot() {
  return document.querySelector(FORM_ROOT_SELECTOR)
    ?? document.querySelector("x-island form")
    ?? document.querySelector("form")
    ?? document.body
}
async function extractRules() {
  let formRoot = getXCompanyFormRoot(),
    questions = Array.from(formRoot.querySelectorAll(QUESTION_SELECTOR)).filter(isQuestionVisible),
    rules = [];
  for (let question of questions) {
    let rule = buildQuestionRule(question);
    rule && rules.push(rule)
  }
  return rules
}
async function getFormSnapshot(_rules) {
  let formRoot = getXCompanyFormRoot(),
    questions = Array.from(formRoot.querySelectorAll(QUESTION_SELECTOR)).filter(isQuestionVisible);
  return questions.reduce(
    (snapshot, question) => {
      let label = getSnapshotLabel(question);
      return label && (snapshot[label] = getSnapshotValue(question)), snapshot
    },
    {}
  )
}
