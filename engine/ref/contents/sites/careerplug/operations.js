var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(
    exports,
    "getCareerPlugCoverLetterStatus",
    () => getCareerPlugCoverLetterStatus
  );
var _choiceMatch = require("~contents/methods/choice-match"),
  _input = require("~contents/crawler/utils/input"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _delay = require("~utils/delay");
let COVER_LETTER_PATTERN = /\bcover\s*letter\b|cover_letter|coverletter/i,
  COVER_LETTER_FETCH_TIMEOUT_MS = 15e3;
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim()
}
function getSingleAnswer(answer) {
  return String(Array.isArray(answer) ? answer[0] ?? "" : answer ?? "").trim()
}
function getOptionText(option) {
  return normalizeText(option.textContent || option.label)
}
function getAttachmentIndex(inputName) {
  return inputName?.match(/\[has_attachments_attributes\]\[(\d+)\]\[/)?.[1] || ""
}
function getAttachmentName(attachmentIndex) {
  if (!attachmentIndex) return "";
  let nameInputs = Array.from(document.querySelectorAll('input[type="hidden"][name*="[has_attachments_attributes]"][name*="[name]"]'));
  return nameInputs.find(nameInput => getAttachmentIndex(nameInput.name) === attachmentIndex)?.value || ""
}
function isCoverLetterFileInput(fileInput) {
  let attachmentIndex = getAttachmentIndex(fileInput.name),
    context = [
        fileInput.id,
        fileInput.name,
        getAttachmentName(attachmentIndex),
        fileInput.closest("fieldset")?.id,
        fileInput.closest(".form-group")?.textContent,
        fileInput.closest("fieldset")?.textContent
      ].filter(Boolean)
      .join(" ");
  return COVER_LETTER_PATTERN.test(context)
}
function isSmsConsentCheckbox(checkbox) {
  return /applicant_agrees_sms/i.test([checkbox.name, checkbox.id].join(" "))
}
function findCoverLetterFileInput() {
  let fileInputs = Array.from(document.querySelectorAll('fieldset#cover_letter input[type="file"], input[type="file"][name*="[attachment]"], input[type="file"][accept*=".pdf"]'));
  return fileInputs.find(isCoverLetterFileInput) || null
}
function findCoverLetterTextarea() {
  return document.querySelector('textarea#app_applicant_attributes_cover_letter, textarea[name*="[cover_letter]"], textarea[name*="cover_letter"], fieldset#cover_letter textarea')
    || Array.from(document.querySelectorAll("textarea"))
      .find(textarea => COVER_LETTER_PATTERN.test([
          textarea.id,
          textarea.name,
          textarea.placeholder,
          textarea.closest("fieldset")?.id,
          textarea.closest(".form-group")?.textContent
        ].filter(Boolean)
        .join(" ")))
    || null
}
function isFieldRequired(field) {
  if (!field) return false;
  let context = normalizeText([
      field.getAttribute("aria-label"),
      field.closest(".required")?.textContent,
      field.closest(".form-group")?.textContent
    ].filter(Boolean)
    .join(" "));
  return field.hasAttribute("required") || /\brequired\b|\*/i.test(context)
}
async function withTimeout(promise, timeoutMs) {
  let timeoutId;
  let timeoutPromise = new Promise((_resolve, reject) => {
    timeoutId = setTimeout(() => reject(Error(`Timed out after ${timeoutMs}ms`)), timeoutMs)
  });
  try {
    return await Promise.race([promise, timeoutPromise])
  } finally {
    timeoutId && clearTimeout(timeoutId)
  }
}
function isExactMatch(optionText, answer) {
  return (0, _choiceMatch.isExactChoiceMatch)(optionText, answer)
}
function findSelectOption(select, answer) {
  let options = Array.from(select.options).filter(option => option.value),
    matchedOption = (0, _choiceMatch.findExactChoice)(options, answer, getOptionText, option => option.value);
  return matchedOption
    ? {
      option: matchedOption,
      source: isExactMatch(getOptionText(matchedOption), answer) ? "text-exact" : "value-exact"
    }
    : null
}
async function fillInputTextField(input, answer, isPhoneFormat = false) {
  let text = normalizeText(answer);
  if (isPhoneFormat) {
    let phoneDigits = text.replace(/[().\s-]/g, "").match(/^(?:\+?1)?(\d{10})$/)?.[1];
    if (!phoneDigits) return false;
    text = `${phoneDigits.slice(0, 3)}-${phoneDigits.slice(3, 6)}-${phoneDigits.slice(6)}`
  }
  let isEditable = () => input?.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
  if (!text || !isEditable()) return false;
  if (input instanceof HTMLTextAreaElement && COVER_LETTER_PATTERN.test([input.id, input.name].join(" "))) {
    let pasteLink = document.querySelector('a[href="#cover_letter_input"], fieldset#cover_letter a.paste-link');
    pasteLink && "true" !== pasteLink.getAttribute("aria-expanded") && (pasteLink.click(), await (0, _delay.delay)(150))
  }
  return input.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(80),
    await (0, _input.fillDefaultInputField)(input, text),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    input.dispatchEvent(new Event("blur", { bubbles: true })),
    await (0, _delay.delay)(100),
    !!(isEditable() && input.value === text && input.checkValidity())
}
async function fillSelectField(rule, answer) {
  let select = rule.$input, answerText = getSingleAnswer(answer);
  if (!select || !answerText) {
    console.warn("[CareerPlug] Select fill skipped", {
      hasAnswer: !!answerText,
      hasSelect: !!select,
      reason: "missing-select-or-answer"
    });
    return
  }
  let match = findSelectOption(select, answerText);
  if (!match) {
    console.warn("[CareerPlug] Select fill skipped", {
      answerLength: answerText.length,
      optionCount: select.options.length,
      reason: "option-not-found"
    });
    return
  }
  select.value = match.option.value,
    select.dispatchEvent(new Event("input", { bubbles: true })),
    select.dispatchEvent(new Event("change", { bubbles: true })),
    await (0, _delay.delay)(100),
    console.debug("[CareerPlug] Filled select rule", {
      committed: select.value === match.option.value,
      matchSource: match.source,
      matchedOptionIndex: Array.from(select.options).indexOf(match.option),
      optionCount: select.options.length
    })
}
async function fillCheckboxField(rule, answer) {
  let targetCheckboxes;
  let checkboxes = Array.from(rule.$checkboxs || []);
  !checkboxes.length && rule.$input && checkboxes.push(rule.$input);
  let answers = normalizeAnswers(answer);
  if (!checkboxes.length) return false;
  let isEditable = checkbox => checkbox.isConnected && !checkbox.disabled && !checkbox.matches(":disabled");
  if (checkboxes.some(checkbox => !isEditable(checkbox))) return false;
  for (let smsCheckbox of checkboxes.filter(isSmsConsentCheckbox))
    smsCheckbox.checked
      && (smsCheckbox.click(),
        smsCheckbox.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(100));
  let choiceCheckboxes = checkboxes.filter(checkbox => !isSmsConsentCheckbox(checkbox));
  if (!choiceCheckboxes.length) return checkboxes.every(checkbox => isEditable(checkbox) && !checkbox.checked);
  if (!answers.length) return false;
  if (1 === choiceCheckboxes.length
    && 1 === answers.length
    && ["yes", "true", "1", "agree", "agreed", "consent", "no", "false", "0", "disagree"].includes(answers[0].toLowerCase()))
    targetCheckboxes = new Set(isAffirmativeAnswer(answers[0]) ? choiceCheckboxes : []);
  else {
    let matchedCheckboxes = answers.map(answerText => (0, _choiceMatch.findExactChoice)(
      choiceCheckboxes,
      answerText,
      checkbox => getCheckboxLabel(checkbox, rule.options[checkboxes.indexOf(checkbox)] || checkbox.value),
      checkbox => checkbox.value
    ));
    if (matchedCheckboxes.some(matched => !matched)) return false;
    targetCheckboxes = new Set(matchedCheckboxes)
  }
  for (let checkbox of checkboxes)
    checkbox.checked !== targetCheckboxes.has(checkbox)
      && (checkbox.click(),
        checkbox.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(100));
  return checkboxes.every(checkbox => isEditable(checkbox) && checkbox.checked === targetCheckboxes.has(checkbox) && checkbox.checkValidity())
}
function normalizeAnswers(answer) {
  let answers = [answer];
  return Array.isArray(answer) && (answers = answer),
    answers.map(item => String(item ?? "").trim()).filter(Boolean)
}
function getCheckboxLabel(checkbox, fallbackLabel) {
  let labelFor = null;
  checkbox.id && (labelFor = document.querySelector(`label[for="${CSS.escape(checkbox.id)}"]`));
  let wrappingLabel = checkbox.closest("label");
  return normalizeText(labelFor?.textContent || wrappingLabel?.textContent || fallbackLabel || checkbox.value)
}
function isAffirmativeAnswer(answer) {
  return ["yes", "true", "1", "agree", "agreed", "consent"].includes(answer.toLowerCase())
}
async function fillRadioGroupField(rule, answer) {
  let answerText = getSingleAnswer(answer);
  if (!answerText || !rule.$radioParent) return false;
  let radios = Array.from(rule.$radioParent.querySelectorAll('input[type="radio"]')),
    matchedRadio = (0, _choiceMatch.findExactChoice)(
      radios,
      answerText,
      radio => {
        let radioIndex = radios.indexOf(radio),
          labelFor = radio.id ? document.querySelector(`label[for="${CSS.escape(radio.id)}"]`) : null,
          labelText = labelFor?.textContent || radio.closest("label")?.textContent || rule.options[radioIndex] || radio.value;
        return labelText
      },
      radio => radio.value
    ),
    isEditable = () => matchedRadio?.isConnected && !matchedRadio.disabled && !matchedRadio.matches(":disabled");
  return !!(matchedRadio && isEditable())
    && (matchedRadio.checked
      ? matchedRadio.checkValidity()
      : (matchedRadio.click(),
        matchedRadio.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(100),
        !!(isEditable() && matchedRadio.checked && matchedRadio.checkValidity())))
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let resumeInput = document.querySelector('input[type="file"][name*="[attachment]"][id*="has_attachments"], input[type="file"][accept*=".pdf"]');
  resumeInput
    && await (0, _dom.uploadFiles)(
      resumeInput,
      await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Resume/CV",
      false
    )
}
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  let coverLetterInput = findCoverLetterFileInput();
  if (!coverLetterInput) return false;
  try {
    return await (0, _dom.uploadFiles)(
      coverLetterInput,
      await withTimeout(
        (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter),
        COVER_LETTER_FETCH_TIMEOUT_MS
      ),
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Cover Letter",
      isFieldRequired(coverLetterInput)
    ),
      true
  } catch (error) {
    return console.warn("[CareerPlug] Cover letter upload skipped:", error),
      false
  }
}
function getCareerPlugCoverLetterStatus() {
  let coverLetterField = findCoverLetterFileInput() || findCoverLetterTextarea();
  return coverLetterField ? isFieldRequired(coverLetterField) ? "required" : "optional" : ""
}
