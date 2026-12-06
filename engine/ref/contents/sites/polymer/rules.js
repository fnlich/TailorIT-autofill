var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getRules", () => getRules),
  parcelHelpers.export(exports, "getSubmitButton", () => getSubmitButton),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _delay = require("~utils/delay"),
  _operations = require("~contents/sites/polymer/operations");
let TEXT_INPUT_SELECTOR = 'input:not([type]), input[type="text"], input[type="email"], input[type="tel"], input[type="url"]';
async function getRules(isRetry = false) {
  let rules = [],
    processedInputs = new Set,
    form = document.querySelector('div[id="apply"]');
  if (!form)
    return (console.warn("[Polymer getRules] Form not found"), isRetry)
      ? rules
      : (await (0, _delay.delay)(1500), await getRules(true));
  let formInputs = form.querySelectorAll('div[class*="FormInput"]');
  formInputs.forEach(formInput => {
    let labelElement = formInput.querySelector("label"),
      input = formInput.querySelector(TEXT_INPUT_SELECTOR),
      requiredLabel = formInput.querySelector('[class*="RequiredLabel"]');
    if (labelElement && input && !input.matches(":disabled") && !processedInputs.has(input)) {
      processedInputs.add(input);
      let label = labelElement.textContent?.trim() || "",
        isRequired = requiredLabel?.textContent?.includes("required") || false;
      rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        $input: input,
        $label: labelElement.parentElement,
        required: isRequired
      })
    }
  });
  let selectDropdowns = form.querySelectorAll('[data-testid="form-select-dropdown"]');
  for (let dropdown of Array.from(selectDropdowns)) {
    let labelElement = dropdown.querySelector("label"),
      selectControl = dropdown.querySelector('[class*="form-select-ui__control"]'),
      requiredLabel = dropdown.querySelector('[class*="RequiredLabel"]');
    if (labelElement
      && selectControl
      && !selectControl.matches(":disabled")
      && "true" !== selectControl.getAttribute("aria-disabled")
      && !processedInputs.has(selectControl)) {
      processedInputs.add(selectControl);
      let label = labelElement.textContent?.trim() || "",
        isRequired = requiredLabel?.textContent?.includes("required") || false,
        options = [];
      try {
        await (0, _operations.simulateUserClick)(selectControl, true),
          await (0, _delay.delay)(500);
        let menu = document.querySelector(".form-select-ui__menu");
        if (menu) {
          let optionElements = menu.querySelectorAll(".form-select-ui__option");
          options = Array.from(optionElements).map(option => option.textContent?.trim() || "").filter(Boolean),
            await (0, _operations.simulateUserClick)(document.body),
            await (0, _delay.delay)(100)
        }
      } catch (error) {
        console.warn(`[Polymer getRules] Failed to get options for "${label}":`, error)
      }
      rules.push({
        type: _enums.FIELD_TYPE.SELECT,
        label: label,
        $input: selectControl,
        $label: labelElement.parentElement,
        required: isRequired,
        options: options
      })
    }
  }
  let textareaFields = form.querySelectorAll('[class*="FormTextarea"]');
  return (textareaFields.forEach(textareaField => {
    let labelElement = textareaField.querySelector("label"),
      textarea = textareaField.querySelector("textarea"),
      requiredLabel = textareaField.querySelector('[class*="RequiredLabel"]');
    if (labelElement && textarea && !textarea.matches(":disabled") && !processedInputs.has(textarea)) {
      processedInputs.add(textarea);
      let label = labelElement.textContent?.trim() || "",
        isRequired = requiredLabel?.textContent?.includes("required") || false;
      rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        $input: textarea,
        $label: labelElement.parentElement,
        required: isRequired
      })
    }
  }),
    form.querySelectorAll('[class*="FormUploader"]'),
    0 !== rules.length || isRetry)
    ? rules
    : (await (0, _delay.delay)(1500), await getRules(true))
}
function getSubmitButton() {
  let submitButton = document.querySelector('[class*="ApplicationForm_Button"]');
  return submitButton
}
function getFormSnapshot() {
  let snapshot = {},
    form = document.querySelector('div[id="apply"]') || document.querySelector("form");
  if (!form) return console.warn("[Polymer getFormSnapshot] Form not found"),
    snapshot;
  let textInputs = form.querySelectorAll(TEXT_INPUT_SELECTOR);
  textInputs.forEach(element => {
    let input = element, label = getFieldLabel(input);
    label && input.value && (snapshot[label] = input.value)
  });
  let textareas = form.querySelectorAll("textarea");
  textareas.forEach(element => {
    let textarea = element, label = getFieldLabel(textarea);
    label && textarea.value && (snapshot[label] = textarea.value)
  });
  let selectDropdowns = form.querySelectorAll('[data-testid="form-select-dropdown"]');
  selectDropdowns.forEach(dropdown => {
    let label = dropdown.querySelector("label")?.textContent?.trim().replace(/\(required\)/i, "").trim(),
      hiddenInput = dropdown.querySelector('input[type="hidden"]');
    if (label && hiddenInput && hiddenInput.value) {
      let singleValue = dropdown.querySelector(".form-select-ui__single-value"),
        displayValue = singleValue?.textContent?.trim() || hiddenInput.value;
      snapshot[label] = displayValue
    }
  });
  let fileInputs = form.querySelectorAll('input[type="file"]');
  return fileInputs.forEach(element => {
    let fileInput = element, label = getFieldLabel(fileInput);
    if (label) {
      let hasFile = fileInput.files && fileInput.files.length > 0;
      snapshot[label] = hasFile ? fileInput.files[0].name : ""
    }
  }),
    snapshot
}
function getFieldLabel(field) {
  if (field.id) {
    let forLabel = document.querySelector(`label[for="${CSS.escape(field.id)}"]`);
    if (forLabel) return forLabel.textContent?.trim().replace(/\(required\)/i, "").trim() || ""
  }
  let container = field.closest('[class*="FormInput"], [class*="FormTextarea"], [class*="FormUploader"]');
  if (container) {
    let containerLabel = container.querySelector("label");
    if (containerLabel) return containerLabel.textContent?.trim().replace(/\(required\)/i, "").trim() || ""
  }
  return field.placeholder || field.name || ""
}
