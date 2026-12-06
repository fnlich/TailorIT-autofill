var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getPinpointPhoneRules", () => getPinpointPhoneRules),
  parcelHelpers.export(exports, "getRule", () => getRule),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _customMultiselect = require("./custom-multiselect"),
  _history = require("./history"),
  _phoneCountryCode = require("./phone-country-code");
async function extractRules() {
  let rules = [], containers = getFieldContainers();
  for (let container of containers) {
    if ((0, _history.isPinpointHistoryControl)(container)) continue;
    let rule = getRule(container);
    rule && rules.push(...getPinpointPhoneRules(rule))
  }
  return [...rules, ...(0, _history.getPinpointHistoryRules)()]
}
function getPinpointPhoneRules(rule) {
  if (rule.type !== _enums.FIELD_TYPE.TEXT) return [rule];
  let input = rule.$input,
    isPhoneField = rule.label.toLowerCase().includes("phone")
      || input?.type === "tel"
      || input?.name?.toLowerCase().includes("[phone]");
  if (!input || !isPhoneField) return [rule];
  let phoneContainer = (0, _phoneCountryCode.getPinpointPhoneContainer)(input),
    selectedFlag = phoneContainer?.querySelector(".selected-flag");
  if (!phoneContainer || !selectedFlag) return [rule];
  let countryOptions = (0, _phoneCountryCode.getPinpointPhoneCountryOptionElements)(input)
    .map(_phoneCountryCode.parsePinpointPhoneCountryOption)
    .filter(option => !!option.countryCode && !!option.countryName && !!option.dialCode);
  if (0 === countryOptions.length) return [rule];
  let optionLabels = countryOptions
    .map(_phoneCountryCode.formatPinpointPhoneCountryOption)
    .filter(Boolean)
    .filter((label, index, labels) => labels.indexOf(label) === index);
  return [
    {
      type: _enums.FIELD_TYPE.SELECT,
      label: _phoneCountryCode.PINPOINT_PHONE_COUNTRY_CODE_LABEL,
      required: rule.required,
      options: optionLabels,
      $input: input,
      $label: rule.$label
    },
    {
      ...rule,
      description: _phoneCountryCode.PINPOINT_PHONE_WITH_COUNTRY_CODE_DESCRIPTION
    }
  ]
}
function getFieldContainers() {
  let fieldsets = (0, _xpath.getOrderedNodesSafe)(
      './/fieldset[contains(@class, "external-form__fieldset")]',
      document.body
    ),
    roots = fieldsets.length > 0 ? fieldsets : [document.body],
    containers = [];
  for (let root of roots) {
    let mdColumns = (0, _xpath.getOrderedNodesSafe)('.//div[contains(@class, "col-md-1-1")]', root);
    containers.push(...mdColumns);
    let columns = (0, _xpath.getOrderedNodesSafe)('.//div[contains(@class, "col-1-1")]', root);
    for (let column of columns) {
      let nestedColumn = (0, _xpath.getFirstOrderedNodeSafe)(
        './/div[contains(@class, "col-md-1-1")] | .//div[contains(@class, "col-1-1")]',
        column
      );
      nestedColumn || containers.push(column)
    }
  }
  return containers
}
function getRule(container) {
  let labelElement = (0, _xpath.getFirstOrderedNodeSafe)(
    ".//label[contains(@class, 'external-form__label')]",
    container
  );
  if (!labelElement) {
    let labelSpan = (0, _xpath.getFirstOrderedNodeSafe)(
      ".//span[contains(@class, 'external-form__label')]",
      container
    );
    !labelSpan || (labelElement = labelSpan.closest("label")) || (labelElement = labelSpan)
  }
  let labelText = "";
  if (labelElement) {
    let titleSpan = (0, _xpath.getFirstOrderedNodeSafe)(
      ".//span[contains(@class, 'external-form__label--title')]",
      labelElement
    );
    if (titleSpan) labelText = titleSpan.textContent?.trim() || "";
    else {
      let labelDiv = (0, _xpath.getFirstOrderedNodeSafe)(".//div", labelElement);
      labelText = labelDiv ? labelDiv.textContent?.trim() || "" : labelElement.textContent?.trim() || ""
    }
  }
  let required = false;
  if (labelElement) {
    if (labelElement.classList && labelElement.classList.contains("external-form__label--required")) required = true;
    else {
      let requiredSpan = (0, _xpath.getFirstOrderedNodeSafe)(
        ".//span[contains(@class, 'external-form__label--required')]",
        labelElement
      );
      requiredSpan && (required = true)
    }
  }
  if ("" === labelText.trim()) return null;
  let radios = (0, _xpath.getOrderedNodesSafe)(".//input[@type='radio']", container);
  if (radios.length > 0) {
    let options = radios.map(radio => {
      let radioLabel = (0, _xpath.getFirstOrderedNodeSafe)(`.//label[@for="${radio.id}"]`, container);
      return radioLabel && radioLabel.textContent?.trim() || radio.value
    });
    return {
      type: _enums.FIELD_TYPE.RADIOGROUP,
      label: labelText,
      required: required,
      $input: radios[0],
      $label: labelElement,
      $radioParent: container,
      options: options
    }
  }
  let select = (0, _xpath.getFirstOrderedNodeSafe)(".//select", container);
  if (select) {
    let optionElements = (0, _xpath.getOrderedNodesSafe)("./option", select),
      options = optionElements.filter(option => option.value && "blank" !== option.value)
        .map(option => option.textContent?.trim() || "");
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: labelText,
      required: required,
      $input: select,
      $label: labelElement,
      options: options
    }
  }
  let textarea = (0, _xpath.getFirstOrderedNodeSafe)(".//textarea", container);
  if (textarea) return {
    type: _enums.FIELD_TYPE.TEXT,
    label: labelText,
    required: required,
    $input: textarea,
    $label: labelElement
  };
  let input = (0, _xpath.getFirstOrderedNodeSafe)(
    ".//input[@type='text'] | .//input[@type='email'] | .//input[@type='tel'] | .//input[@type='number']",
    container
  );
  if (input) {
    let customMultiselect = (0, _customMultiselect.getPinpointCustomMultiselect)(input);
    return customMultiselect || input.closest?.('[id^="Shared::Form::Questions::Multiselect-react-component-"]')
      ? {
        type: _enums.FIELD_TYPE.MULTI_SELECT,
        label: labelText,
        required: required,
        options: customMultiselect?.options.map(option => option.label) || [],
        $input: input,
        $label: labelElement
      }
      : {
        type: _enums.FIELD_TYPE.TEXT,
        label: labelText,
        required: required,
        $input: input,
        $label: labelElement
      }
  }
  return null
}
function getFormSnapshot() {
  let snapshot = {};
  for (let container of getFieldContainers()) {
    if ((0, _history.isPinpointHistoryControl)(container)) continue;
    let rule = getRule(container);
    if (rule) for (let expandedRule of getPinpointPhoneRules(rule)) {
      let value = getRuleValue(expandedRule);
      null != value && (snapshot[expandedRule.label] = value)
    }
  }
  return snapshot
}
function getRuleValue(rule) {
  if (rule.label === _phoneCountryCode.PINPOINT_PHONE_COUNTRY_CODE_LABEL) {
    let input = rule.$input;
    return input ? (0, _phoneCountryCode.readPinpointPhoneCountryCode)(input) : ""
  }
  switch (rule.type) {
    case _enums.FIELD_TYPE.MULTI_SELECT:
      return (0, _customMultiselect.getPinpointCustomMultiselectSnapshot)(rule.$input);
    case _enums.FIELD_TYPE.TEXT:
      return rule.$input?.value;
    case _enums.FIELD_TYPE.SELECT:
      return getSelectValue(rule);
    case _enums.FIELD_TYPE.RADIOGROUP:
      return getRadioGroupValue(rule);
    default:
      return null
  }
}
function getSelectValue(rule) {
  let select = rule.$input;
  if (!select) return "";
  let selectedOption = select.selectedOptions?.[0];
  return selectedOption?.textContent?.trim() || selectedOption?.value || ""
}
function getRadioGroupValue(rule) {
  let radioParent = rule.$radioParent;
  if (!radioParent) return "";
  let checkedRadio = radioParent.querySelector('input[type="radio"]:checked');
  if (!checkedRadio) return "";
  let radioLabel = checkedRadio.id ? radioParent.querySelector(`label[for="${checkedRadio.id}"]`) : checkedRadio.closest("label");
  return radioLabel?.textContent?.trim() || checkedRadio.value || ""
}
