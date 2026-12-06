var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume);
var _choiceMatch = require("~contents/methods/choice-match"),
  _input = require("~contents/crawler/utils/input"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _delay = require("~utils/delay"),
  _date = require("./date");
let DISABILITY_SIGNATURE_DATE_INPUT_ID = "resumator-eeoc_disability_date-value";
function closeDatepicker(input) {
  let pageWindow = window,
    jQuery = pageWindow.jQuery || pageWindow.$;
  "function" == typeof jQuery && jQuery.fn?.datepicker
    ? (jQuery(input).datepicker("hide"),
      console.info(
        "[JazzHR][disability-signature] closed datepicker",
        { fieldId: input.id, method: "jquery-ui" }
      ))
    : console.info(
      "[JazzHR][disability-signature] datepicker close fallback",
      { fieldId: input.id, method: "blur" }
    ),
    input.blur()
}
async function fillInputTextField(input, value) {
  if (!input
    || !input.isConnected
    || input.matches(":disabled")
    || input.readOnly
    || "true" === input.getAttribute("aria-disabled")
    || "string" != typeof value
    || "" === value.trim())
    return false;
  if (input instanceof HTMLInputElement
    && input.id !== DISABILITY_SIGNATURE_DATE_INPUT_ID
    && input.classList?.contains("resumator-datepicker"))
    return fillDatepickerField(input, value);
  let validationProbe = input.cloneNode(false);
  return validationProbe.value = value,
    (!(input.maxLength >= 0) || !(value.length > input.maxLength))
      && !!validationProbe.validity.valid
      && (input.scrollIntoView({ behavior: "smooth", block: "center" }),
        await (0, _delay.delay)(100),
        await (0, _input.fillDefaultInputField)(input, value),
        input instanceof HTMLInputElement && input.id === DISABILITY_SIGNATURE_DATE_INPUT_ID && closeDatepicker(input),
        await (0, _delay.delay)(100),
        input.isConnected
          && !input.matches(":disabled")
          && !input.readOnly
          && "true" !== input.getAttribute("aria-disabled")
          && "true" !== input.getAttribute("aria-invalid")
          && input.validity.valid)
}
async function fillDatepickerField(input, value) {
  let normalizedDate = (0, _date.normalizeJazzhrDatepickerValue)(value);
  if (!normalizedDate) return false;
  let validationProbe = input.cloneNode(false);
  if (validationProbe.value = normalizedDate,
    input.maxLength >= 0 && normalizedDate.length > input.maxLength || !validationProbe.validity.valid) return false;
  let isEditable = () => input.isConnected && !input.matches(":disabled") && !input.readOnly && "true" !== input.getAttribute("aria-disabled"),
    nativeValueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  return !!(nativeValueSetter && isEditable())
    && (input.scrollIntoView({ behavior: "smooth", block: "center" }),
      nativeValueSetter.call(input, normalizedDate),
      input.dispatchEvent(new Event("input", { bubbles: true })),
      !!isEditable()
        && (input.dispatchEvent(new Event("change", { bubbles: true })),
          !!isEditable()
            && (input.blur(),
              await (0, _delay.delay)(100),
              isEditable() && input.value === normalizedDate && input.validity.valid && "true" !== input.getAttribute("aria-invalid"))))
}
function isInteractive(element) {
  return element.isConnected && !element.matches(":disabled")
}
function getChoiceLabel(input) {
  let ariaLabel = input.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  let labelElement = input.closest("label");
  if (labelElement) {
    let labelClone = labelElement.cloneNode(true);
    return labelClone.querySelector("input")?.remove(),
      labelClone.textContent?.trim() || input.value
  }
  return input.value
}
async function fillSelectField(rule, values) {
  let select = rule.$input, targetValue = values?.[0];
  if (!select || !isInteractive(select) || !targetValue?.trim()) return false;
  let matchingOptions = Array.from(select.options)
    .filter(option => (0, _choiceMatch.isExactChoiceMatch)(option.textContent || "", targetValue)
      || (0, _choiceMatch.isExactChoiceMatch)(option.value, targetValue));
  if (1 !== matchingOptions.length) return false;
  let matchedOption = matchingOptions[0],
    isOptionSelectable = () => matchedOption.isConnected
      && !matchedOption.disabled
      && !matchedOption.closest("optgroup")?.disabled
      && 1 === Array.from(select.options).filter(option => option.value === matchedOption.value).length;
  return !!isOptionSelectable()
    && (select.scrollIntoView({ behavior: "smooth", block: "center" }),
      select.value = matchedOption.value,
      select.dispatchEvent(new Event("change", { bubbles: true })),
      select.dispatchEvent(new Event("input", { bubbles: true })),
      await (0, _delay.delay)(100),
      isInteractive(select)
        && isOptionSelectable()
        && matchedOption.selected
        && select.value === matchedOption.value
        && select.checkValidity())
}
async function fillCheckboxField(rule, values) {
  let checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length || !values?.length || checkboxes.some(checkbox => !isInteractive(checkbox))) return false;
  let checkboxesToCheck = new Set;
  for (let value of values) {
    if ("string" != typeof value || !value.trim()) return false;
    let matchingCheckboxes = checkboxes.filter(checkbox => (0, _choiceMatch.isExactChoiceMatch)(getChoiceLabel(checkbox), value));
    if (1 !== matchingCheckboxes.length) return false;
    checkboxesToCheck.add(matchingCheckboxes[0])
  }
  for (let checkbox of (checkboxes[0].scrollIntoView({ behavior: "smooth", block: "center" }),
    checkboxes)) {
    if (!isInteractive(checkbox)) return false;
    checkbox.checked !== checkboxesToCheck.has(checkbox) && checkbox.click()
  }
  return await (0, _delay.delay)(100),
    checkboxes.every(checkbox => isInteractive(checkbox) && checkbox.checked === checkboxesToCheck.has(checkbox))
}
async function fillRadioGroupField(rule, values) {
  let radioParent = rule.$radioParent, targetValue = values?.[0];
  if (!radioParent?.isConnected || !targetValue?.trim()) return false;
  let radios = Array.from(radioParent.querySelectorAll('input[type="radio"]')),
    matchingRadios = radios.filter(radio => (0, _choiceMatch.isExactChoiceMatch)(getChoiceLabel(radio), targetValue));
  if (1 !== matchingRadios.length) return false;
  let matchedRadio = matchingRadios[0];
  return !!isInteractive(matchedRadio)
    && (radioParent.scrollIntoView({ behavior: "smooth", block: "center" }),
      matchedRadio.checked || matchedRadio.click(),
      await (0, _delay.delay)(100),
      radioParent.isConnected && radioParent.contains(matchedRadio) && isInteractive(matchedRadio) && matchedRadio.checked)
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let fileInput = document.getElementById("resumator-resume-value"),
    uploadWrapper = document.getElementById("resumator-resume-upload-wrapper");
  if (!fileInput || uploadWrapper && uploadWrapper.classList.contains("none")) {
    let chooseUploadButton = document.getElementById("resumator-choose-upload");
    chooseUploadButton
      && (chooseUploadButton.click(),
        await (0, _delay.delay)(300),
        fileInput = document.getElementById("resumator-resume-value"))
  }
  fileInput || (fileInput = document.querySelector('input[type="file"]')),
    fileInput
      && await (0, _dom.uploadFiles)(
        fileInput,
        await (0, _answer.fetchPdfAsBlob)(resumeInfo),
        updateFieldRequiredStatus,
        updateFilledProgress,
        "Resume/CV"
      )
}
