var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "removeResume", () => removeResume);
var _choiceMatch = require("~contents/methods/choice-match"),
  _input = require("~contents/crawler/utils/input"),
  _answer = require("~contents/methods/answer"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout);
let RESUME_INPUT_SELECTOR = 'form#job-applicant-form input[type="file"]#job_applicant_resume[name="job_applicant[resume]"][data-file-upload-target="input"]',
  COVER_LETTER_INPUT_SELECTOR = 'form#job-applicant-form input[type="file"]#job_applicant_cover_letter[name="job_applicant[cover_letter]"][data-file-upload-target="input"]';
function normalizeText(text) {
  return text.toLowerCase().replace(/\s+/g, " ").trim()
}
function toAnswerList(answer) {
  if (Array.isArray(answer)) return answer.map(item => String(item ?? "").trim()).filter(Boolean);
  if (null == answer) return [];
  let text = String(answer).trim();
  return text ? [text] : []
}
function getSingleAnswer(answer) {
  let answers = toAnswerList(answer),
    uniqueAnswers = new Set(answers.map(normalizeText));
  return 1 === uniqueAnswers.size ? answers[0] : undefined
}
function simulateClick(element) {
  element.focus(),
    element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    element.click()
}
function getChoiceLabel(input) {
  if (input.id) {
    let labelElement = document.querySelector(`label[for="${CSS.escape(input.id)}"]`);
    if (labelElement instanceof HTMLElement) return normalizeText(labelElement.textContent || "")
  }
  let parentLabel = input.closest("label");
  return parentLabel instanceof HTMLElement ? normalizeText(parentLabel.textContent || "") : normalizeText(input.value || "")
}
function getVisibleOptionElements() {
  return Array.from(document.querySelectorAll('[role="option"], [role="menuitemradio"], [role="menuitemcheckbox"], li, button, div'))
    .filter(element => {
      let text = normalizeText(element.textContent || "");
      if (!text || element.querySelector("input, select, textarea")) return false;
      let rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0
    })
}
function findOptionElement(optionText) {
  let normalizedOptionText = normalizeText(optionText);
  return getVisibleOptionElements()
      .find(element => {
        let text = normalizeText(element.textContent || "");
        return (0, _choiceMatch.isExactChoiceMatch)(text, normalizedOptionText)
      })
    || null
}
function getUploadLabel(fileInput) {
  let labelText = fileInput.getAttribute("aria-label") || fileInput.closest("label")?.textContent || "Resume/CV";
  return normalizeText(labelText).includes("cover") ? "Cover Letter" : "Resume/CV"
}
function getFileUploadContainer(fileInput) {
  return fileInput.closest('[data-controller="file-upload"]') || fileInput.closest("label")
}
function isFileUploadConfirmed(fileInput) {
  if (!fileInput.files || 0 === fileInput.files.length) return false;
  let container = getFileUploadContainer(fileInput);
  if (!container || !fileInput.isConnected) return false;
  let fileLabelContainer = container.querySelector('[data-file-upload-target="fileLabelContainer"]'),
    fileLabel = container.querySelector('[data-file-upload-target="fileLabel"]');
  if (!fileLabelContainer || !fileLabel || 1 !== fileInput.files.length) return false;
  for (let ancestor = fileLabelContainer; ancestor; ancestor = ancestor.parentElement) {
    let style = getComputedStyle(ancestor);
    if (ancestor.hidden
      || ancestor.classList.contains("hidden")
      || "true" === ancestor.getAttribute("aria-hidden")
      || "none" === style.display
      || "hidden" === style.visibility)
      return false
  }
  return fileLabelContainer.isConnected && fileLabel.textContent?.trim() === fileInput.files[0].name
}
async function preFillForm() {
  Array.from(document.querySelectorAll("details")).forEach(details => {
    details.open = true
  }),
    await (0, _delay.delay)(100)
}
function isEditable(element) {
  return !!element?.isConnected
    && !("readOnly" in element && element.readOnly)
    && !element.matches(":disabled")
    && "true" !== element.getAttribute("aria-disabled")
}
async function fillInputTextField(input, value) {
  if (!isEditable(input)) return false;
  let text = "string" == typeof value ? value : value && [value.start, value.end].filter(Boolean).join(" - ");
  if (!text) return false;
  let clonedInput = input.cloneNode();
  return clonedInput.value = text,
    !!(clonedInput.value === text && clonedInput.checkValidity())
      && (input.scrollIntoView({ behavior: "smooth", block: "center" }),
        await (0, _delay.delay)(100),
        await (0, _input.fillDefaultInputField)(input, text),
        isEditable(input) && input.value === text && input.checkValidity())
}
async function fillSelectField(rule, answers) {
  let answer = getSingleAnswer(answers);
  if (!answer) return false;
  let input = rule.$input;
  if (!isEditable(input)) return false;
  if (input instanceof HTMLSelectElement) {
    let matchedOption = (0, _choiceMatch.findExactChoice)(
      Array.from(input.options),
      answer,
      option => option.textContent || option.value || ""
    );
    return !(!matchedOption || matchedOption.disabled || matchedOption.parentElement?.matches("optgroup:disabled"))
      && (input.value = matchedOption.value,
        input.dispatchEvent(new Event("input", { bubbles: true })),
        input.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(150),
        isEditable(input) && matchedOption.isConnected && matchedOption.selected && input.checkValidity())
  }
  input.scrollIntoView({ behavior: "smooth", block: "center" }),
    simulateClick(input),
    await (0, _delay.delay)(200);
  let optionElement = findOptionElement(answer);
  return optionElement
    ? (simulateClick(optionElement),
      await (0, _delay.delay)(150),
      isEditable(input)
        && (normalizeText(input.textContent || "") === normalizeText(answer)
          || optionElement.isConnected
            && ("true" === optionElement.getAttribute("aria-selected") || "true" === optionElement.getAttribute("aria-checked"))))
    : (document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
      false)
}
async function fillCheckboxField(rule, answers) {
  let checkboxesToCheck;
  let checkboxes = rule.$checkboxs || [],
    answerList = toAnswerList(answers);
  if (!checkboxes.length || !answerList.length) return false;
  if (1 === answerList.length && rule.options.length <= 1) {
    let normalizedAnswer = normalizeText(answerList[0]),
      truthyValues = ["true", "yes", "y", "1", "checked"],
      falsyValues = ["false", "no", "n", "0", "unchecked"];
    if (![...truthyValues, ...falsyValues].includes(normalizedAnswer)) return false;
    checkboxesToCheck = new Set(truthyValues.includes(normalizedAnswer) ? [checkboxes[0]] : [])
  } else {
    let matchedCheckboxes = answerList.map(answer => (0, _choiceMatch.findExactChoice)(checkboxes, answer, getChoiceLabel));
    if (matchedCheckboxes.some(matchedCheckbox => !matchedCheckbox)) return false;
    checkboxesToCheck = new Set(matchedCheckboxes)
  }
  if (checkboxes.some(checkbox => !isEditable(checkbox))) return false;
  for (let checkbox of checkboxes)
    checkbox.checked !== checkboxesToCheck.has(checkbox) && (simulateClick(checkbox), await (0, _delay.delay)(100));
  return checkboxes.every(checkbox => isEditable(checkbox) && checkbox.checked === checkboxesToCheck.has(checkbox) && checkbox.checkValidity())
}
async function fillRadioGroupFiled(rule, answers) {
  let answer = normalizeText(getSingleAnswer(answers) || "");
  if (!answer) return false;
  let radioParent = rule.$radioParent;
  if (!radioParent) return false;
  let radios = Array.from(radioParent.querySelectorAll('input[type="radio"]')),
    matchedRadio = (0, _choiceMatch.findExactChoice)(radios, answer, getChoiceLabel, radio => radio.value);
  return !!(matchedRadio && isEditable(matchedRadio))
    && (matchedRadio.checked || (simulateClick(matchedRadio), await (0, _delay.delay)(100)),
      isEditable(matchedRadio) && matchedRadio.checked && matchedRadio.checkValidity())
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let fileInput = document.querySelector(RESUME_INPUT_SELECTOR);
  if (!fileInput) return false;
  let label = getUploadLabel(fileInput),
    dataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeInfo);
  if (!fileInput.files) return false;
  updateFieldRequiredStatus({
    label: label,
    required: "Resume/CV" === label,
    ..."Cover Letter" === label ? { type: "file" } : {}
  }),
    fileInput.files = dataTransfer.files,
    fileInput.dispatchEvent(new Event("input", { bubbles: true, cancelable: false })),
    fileInput.dispatchEvent(new Event("change", { bubbles: true, cancelable: false }));
  let confirmedInput = await (0, _getTargetOrTimeoutDefault.default)(
    () => isFileUploadConfirmed(fileInput) ? fileInput : null,
    () => false,
    30
  );
  return !!confirmedInput && (updateFilledProgress(label), true)
}
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  let fileInput = document.querySelector(COVER_LETTER_INPUT_SELECTOR);
  if (!fileInput) return false;
  let dataTransfer = await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter);
  if (!fileInput.files) return false;
  updateFieldRequiredStatus({ label: "Cover Letter", required: fileInput.required, type: "file" }),
    fileInput.files = dataTransfer.files,
    fileInput.dispatchEvent(new Event("input", { bubbles: true, cancelable: false })),
    fileInput.dispatchEvent(new Event("change", { bubbles: true, cancelable: false }));
  let confirmedInput = await (0, _getTargetOrTimeoutDefault.default)(
    () => isFileUploadConfirmed(fileInput) ? fileInput : null,
    () => false,
    30
  );
  return !!confirmedInput && (updateFilledProgress("Cover Letter"), true)
}
async function removeResume() {
  let resumeInput = document.querySelector(RESUME_INPUT_SELECTOR),
    container = resumeInput && getFileUploadContainer(resumeInput);
  if (!container) return;
  let removeButton = Array.from(container.querySelectorAll("button, [role='button']"))
    .find(button => {
      let text = normalizeText(button.textContent || "");
      return text.includes("remove resume")
        || text.includes("delete resume")
        || text.includes("remove file")
        || "remove" === text
        || "delete" === text
    });
  removeButton && (simulateClick(removeButton), await (0, _delay.delay)(200))
}
