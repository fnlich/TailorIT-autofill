import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodesSafe, getFirstOrderedNodeSafe } from "../../core/xpath";
import { getPinpointCustomMultiselect, getPinpointCustomMultiselectSnapshot } from "./custom-multiselect";
import { isPinpointHistoryControl, getPinpointHistoryRules } from "./history";
import { getPinpointPhoneContainer, getPinpointPhoneCountryOptionElements, parsePinpointPhoneCountryOption, formatPinpointPhoneCountryOption, PINPOINT_PHONE_COUNTRY_CODE_LABEL, PINPOINT_PHONE_WITH_COUNTRY_CODE_DESCRIPTION, readPinpointPhoneCountryCode } from "./phone-country-code";
export async function extractRules() {
  const rules = [];
  const containers = getFieldContainers();
  for (const container of containers) {
    if (isPinpointHistoryControl(container)) continue;
    const rule = getRule(container);
    if (rule) rules.push(...getPinpointPhoneRules(rule));
  }
  return [...rules, ...getPinpointHistoryRules()];
}
export function getPinpointPhoneRules(rule) {
  if (rule.type !== FIELD_TYPE.TEXT) return [rule];
  const input = rule.$input;
  const isPhoneField = rule.label.toLowerCase().includes("phone") || input?.type === "tel" || input?.name?.toLowerCase().includes("[phone]");
  if (!input || !isPhoneField) return [rule];
  const phoneContainer = getPinpointPhoneContainer(input);
  const selectedFlag = phoneContainer?.querySelector(".selected-flag");
  if (!phoneContainer || !selectedFlag) return [rule];
  const countryOptions = getPinpointPhoneCountryOptionElements(input).map(parsePinpointPhoneCountryOption).filter(option => !!option.countryCode && !!option.countryName && !!option.dialCode);
  if (countryOptions.length === 0) return [rule];
  const optionLabels = countryOptions.map(formatPinpointPhoneCountryOption).filter(Boolean).filter((label, index, labels) => labels.indexOf(label) === index);
  return [{
    type: FIELD_TYPE.SELECT,
    label: PINPOINT_PHONE_COUNTRY_CODE_LABEL,
    required: rule.required,
    options: optionLabels,
    $input: input,
    $label: rule.$label
  }, {
    ...rule,
    description: PINPOINT_PHONE_WITH_COUNTRY_CODE_DESCRIPTION
  }];
}
function getFieldContainers() {
  const fieldsets = getOrderedNodesSafe('.//fieldset[contains(@class, "external-form__fieldset")]', document.body);
  const roots = fieldsets.length > 0 ? fieldsets : [document.body];
  const containers = [];
  for (const root of roots) {
    const mdColumns = getOrderedNodesSafe('.//div[contains(@class, "col-md-1-1")]', root);
    containers.push(...mdColumns);
    const columns = getOrderedNodesSafe('.//div[contains(@class, "col-1-1")]', root);
    for (const column of columns) {
      const nestedColumn = getFirstOrderedNodeSafe('.//div[contains(@class, "col-md-1-1")] | .//div[contains(@class, "col-1-1")]', column);
      if (!nestedColumn) containers.push(column);
    }
  }
  return containers;
}
export function getRule(container) {
  let labelElement: any = getFirstOrderedNodeSafe(".//label[contains(@class, 'external-form__label')]", container);
  if (!labelElement) {
    const labelSpan = getFirstOrderedNodeSafe(".//span[contains(@class, 'external-form__label')]", container) as HTMLElement;
    if (!(!labelSpan || (labelElement = labelSpan.closest("label")))) labelElement = labelSpan;
  }
  let labelText = "";
  if (labelElement) {
    const titleSpan = getFirstOrderedNodeSafe(".//span[contains(@class, 'external-form__label--title')]", labelElement);
    if (titleSpan) labelText = titleSpan.textContent?.trim() || "";else {
      const labelDiv = getFirstOrderedNodeSafe(".//div", labelElement);
      labelText = labelDiv ? labelDiv.textContent?.trim() || "" : labelElement.textContent?.trim() || "";
    }
  }
  let required = false;
  if (labelElement) {
    if (labelElement.classList && labelElement.classList.contains("external-form__label--required")) required = true;else {
      const requiredSpan = getFirstOrderedNodeSafe(".//span[contains(@class, 'external-form__label--required')]", labelElement);
      if (requiredSpan) required = true;
    }
  }
  if (labelText.trim() === "") return null;
  const radios = getOrderedNodesSafe(".//input[@type='radio']", container);
  if (radios.length > 0) {
    const options = radios.map(radio => {
      const radioLabel = getFirstOrderedNodeSafe(`.//label[@for="${radio.id}"]`, container);
      return radioLabel && radioLabel.textContent?.trim() || radio.value;
    });
    return {
      type: FIELD_TYPE.RADIOGROUP,
      label: labelText,
      required,
      $input: radios[0],
      $label: labelElement,
      $radioParent: container,
      options
    };
  }
  const select = getFirstOrderedNodeSafe(".//select", container);
  if (select) {
    const optionElements = getOrderedNodesSafe("./option", select);
    const options = optionElements.filter(option => option.value && option.value !== "blank").map(option => option.textContent?.trim() || "");
    return {
      type: FIELD_TYPE.SELECT,
      label: labelText,
      required,
      $input: select,
      $label: labelElement,
      options
    };
  }
  const textarea = getFirstOrderedNodeSafe(".//textarea", container);
  if (textarea) return {
    type: FIELD_TYPE.TEXT,
    label: labelText,
    required,
    $input: textarea,
    $label: labelElement
  };
  const input = getFirstOrderedNodeSafe(".//input[@type='text'] | .//input[@type='email'] | .//input[@type='tel'] | .//input[@type='number']", container) as HTMLInputElement;
  if (input) {
    const customMultiselect = getPinpointCustomMultiselect(input);
    return customMultiselect || input.closest?.('[id^="Shared::Form::Questions::Multiselect-react-component-"]') ? {
      type: FIELD_TYPE.MULTI_SELECT,
      label: labelText,
      required,
      options: customMultiselect?.options.map(option => option.label) || [],
      $input: input,
      $label: labelElement
    } : {
      type: FIELD_TYPE.TEXT,
      label: labelText,
      required,
      $input: input,
      $label: labelElement
    };
  }
  return null;
}
export function getFormSnapshot() {
  const snapshot = {};
  for (const container of getFieldContainers()) {
    if (isPinpointHistoryControl(container)) continue;
    const rule = getRule(container);
    if (rule) for (const expandedRule of getPinpointPhoneRules(rule)) {
      const value = getRuleValue(expandedRule);
      if (value != null) snapshot[expandedRule.label] = value;
    }
  }
  return snapshot;
}
function getRuleValue(rule) {
  if (rule.label === PINPOINT_PHONE_COUNTRY_CODE_LABEL) {
    const input = rule.$input;
    return input ? readPinpointPhoneCountryCode(input) : "";
  }
  switch (rule.type) {
    case FIELD_TYPE.MULTI_SELECT:
      return getPinpointCustomMultiselectSnapshot(rule.$input);
    case FIELD_TYPE.TEXT:
      return rule.$input?.value;
    case FIELD_TYPE.SELECT:
      return getSelectValue(rule);
    case FIELD_TYPE.RADIOGROUP:
      return getRadioGroupValue(rule);
    default:
      return null;
  }
}
function getSelectValue(rule) {
  const select = rule.$input;
  if (!select) return "";
  const selectedOption = select.selectedOptions?.[0];
  return selectedOption?.textContent?.trim() || selectedOption?.value || "";
}
function getRadioGroupValue(rule) {
  const radioParent = rule.$radioParent;
  if (!radioParent) return "";
  const checkedRadio = radioParent.querySelector('input[type="radio"]:checked');
  if (!checkedRadio) return "";
  const radioLabel = checkedRadio.id ? radioParent.querySelector(`label[for="${checkedRadio.id}"]`) : checkedRadio.closest("label");
  return radioLabel?.textContent?.trim() || checkedRadio.value || "";
}
