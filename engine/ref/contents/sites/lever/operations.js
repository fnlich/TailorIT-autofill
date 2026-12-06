// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "removeResume", () => removeResume),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "setReactValue", () => setReactValue),
  parcelHelpers.export(exports, "handleLocationInput", () => handleLocationInput),
  parcelHelpers.export(exports, "fillReactInput", () => fillReactInput);
var _input = require("~contents/crawler/utils/input"),
  _answer = require("~contents/methods/answer"),
  _choiceMatch = require("~contents/methods/choice-match"),
  _dom = require("~contents/methods/dom"),
  _filler = require("~contents/shared/filler"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _rulesContract = require("./rules-contract");
async function preFillForm() {
  let applicationTab = document.getElementById((0, _rulesContract.ops).applicationFormTabId());
  applicationTab
    && (applicationTab.click(),
      await (0, _delay.delay)((0, _rulesContract.timing).prefillTabClickDelayMs()))
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let resumeInput = document.querySelector((0, _rulesContract.resume).uploadInputCss());
  resumeInput
    && await (0, _dom.uploadFiles)(
      resumeInput,
      await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      updateFieldRequiredStatus,
      updateFilledProgress,
      (0, _rulesContract.resume).fieldLabel()
    )
}
async function removeResume() {
  let resumeInput = document.querySelector((0, _rulesContract.resume).uploadInputAltCss()),
    uploadContainer = resumeInput?.closest(_rulesContract.resume.uploadContainerCss()),
    hasFile = uploadContainer?.classList.contains(_rulesContract.resume.hasFileClass());
  resumeInput && hasFile && (resumeInput.value = "",
    resumeInput.dispatchEvent(new Event("change", { bubbles: true })))
}
async function fillInputTextField(input, value) {
  let isEditable = () => input?.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
  return !!(isEditable() && "string" == typeof value && value.trim())
    && (await (0, _input.fillDefaultInputField)(input, value),
      await (0, _delay.delay)(100),
      !!(isEditable() && input.value === value && input.checkValidity()))
}
async function fillSelectField(rule, values) {
  if (!values || 1 !== values.length) return false;
  let targetValue = values[0],
    label = rule.label,
    selectElement = rule.$input;
  if (!selectElement) {
    let selectXpath = (0, _rulesContract.ops).selectByLabelXp((0, _xpath.escapeXPath)(label));
    selectElement = (0, _xpath.getFirstOrderedNodeSafe)(selectXpath)
  }
  if (!selectElement) throw new _filler.FillError(`(Select) Could not find field for label: "${label}"`);
  if (selectElement.disabled || selectElement.matches(":disabled") || false === selectElement.isConnected) return false;
  let options = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.extraction).optionXp(), selectElement),
    matchedOption = (0, _choiceMatch.findExactChoice)(
      options,
      targetValue,
      option => option.textContent,
      option => option.value
    );
  return !(!matchedOption || matchedOption.disabled || matchedOption.closest("optgroup")?.disabled)
    && (selectElement.selectedIndex = Array.from(selectElement.options).indexOf(matchedOption),
      selectElement.dispatchEvent(new Event("change", { bubbles: true })),
      selectElement.dispatchEvent(new Event("input", { bubbles: true })),
      await (0, _delay.delay)((0, _rulesContract.timing).selectCommitDelayMs()),
      false !== selectElement.isConnected
        && !selectElement.matches(":disabled")
        && selectElement.selectedOptions[0] === matchedOption)
}
async function clickRadioOption(radioInput) {
  if (radioInput.checked) return true;
  let parentLabel = radioInput.closest("label");
  return parentLabel ? parentLabel.click() : radioInput.click(),
    radioInput.checked || radioInput.click(),
    radioInput.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
    radioInput.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
    await (0, _delay.delay)((0, _rulesContract.timing).radioCommitDelayMs()),
    radioInput.checked
}
async function fillRadioGroupFiled(rule, values) {
  if (!Array.isArray(values) || 1 !== values.length) return false;
  let label = rule.label, radioParent = rule.$radioParent;
  if (!radioParent)
    throw new _filler.FillError(`(Radio) Could not find $radioParent container for label: "${label}"`);
  let hasChecked = false;
  for (let value of values) {
    let valueText = String(value ?? "").trim();
    if (!valueText) continue;
    let radioInputs = Array.from(radioParent.querySelectorAll((0, _rulesContract.extraction).radioInputCss()))
        .filter(radio => !radio.disabled),
      matchedRadio = (0, _choiceMatch.findExactChoice)(
        radioInputs,
        valueText,
        radio => {
          let radioLabel = radio.labels?.[0] || (radio.id ? radioParent.querySelector(`label[for="${CSS.escape(radio.id)}"]`) : null);
          return radioLabel?.textContent || radio.closest("label")?.textContent || radio.nextElementSibling?.textContent || ""
        },
        radio => radio.value
      );
    matchedRadio
      ? hasChecked = await clickRadioOption(matchedRadio) || hasChecked
      : console.warn(`(Radio) No option "${valueText}" found for label: "${label}"`)
  }
  return hasChecked
}
async function fillCheckboxField(rule, values) {
  let checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length || !values?.length) return false;
  let selectedCheckboxes = new Set;
  for (let value of values) {
    let matchedCheckbox = (0, _choiceMatch.findExactChoice)(
      checkboxes,
      value,
      checkbox => checkbox.closest("label")?.querySelector(_rulesContract.ops.checkboxAltTextCss())?.textContent
        || rule.options?.[checkboxes.indexOf(checkbox)]
        || "",
      checkbox => checkbox.value
    );
    if (!matchedCheckbox || matchedCheckbox.disabled || false === matchedCheckbox.isConnected) return false;
    selectedCheckboxes.add(matchedCheckbox)
  }
  if (checkboxes.some(checkbox => false === checkbox.isConnected || checkbox.disabled && checkbox.checked !== selectedCheckboxes.has(checkbox))) return false;
  for (let checkbox of checkboxes)
    checkbox.checked !== selectedCheckboxes.has(checkbox)
      && (checkbox.click(),
        await (0, _delay.delay)((0, _rulesContract.timing).checkboxClickDelayMs()));
  return checkboxes.every(checkbox => false !== checkbox.isConnected && checkbox.checked === selectedCheckboxes.has(checkbox))
}
function setReactValue(input, value) {
  if (!input) return;
  let valueSetter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set;
  valueSetter ? valueSetter.call(input, value) : input.value = value
}
async function handleLocationInput(rule, locationValue) {
  let locationData, locationName;
  if (!rule.$input) {
    console.error("handleLocationInput: $input element is missing from the rule" /*zh*/);
    return
  }
  if ("object" == typeof locationValue && null !== locationValue && locationValue.name) locationName = locationValue.name, locationData = locationValue;
  else if ("string" == typeof locationValue && "" !== locationValue.trim()) locationName = locationValue, locationData = { name: locationValue };
  else {
    console.error(
      `handleLocationInput: invalid value passed in. Received:` /*zh*/,
      locationValue
    );
    return
  }
  let locationInput = rule.$input,
    inputContainer = locationInput.parentElement;
  if (!inputContainer) return;
  let hiddenInput = inputContainer.querySelector((0, _rulesContract.locationField).hiddenInputCss());
  if (!hiddenInput) return;
  let serializedLocation = JSON.stringify(locationData);
  await fillReactInput(locationInput, locationName),
    await fillReactInput(hiddenInput, serializedLocation)
}
async function fillReactInput(input, value) {
  if (!input) return;
  let valueSetter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set;
  valueSetter ? valueSetter.call(input, value) : input.value = value,
    input.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
    input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
    input.blur()
}
