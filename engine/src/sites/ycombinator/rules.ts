import { FIELD_TYPE } from "../../constants/core-enums";
import { PHONE_COUNTRY_CODE_DESCRIPTION, LOCAL_PHONE_DESCRIPTION } from "../../core/phone-country-code/index";
import { getOrderedNodesSafe, getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
export async function extractRules() {
  const rules = [];
  const containers = getOrderedNodesSafe('.//div[(starts-with(@class, "mb-") or starts-with(@class, "my-")) and not(contains(@class, " "))]', document.body);
  for (const container of containers) {
    const rule = await getRule(container);
    if (rule) if (Array.isArray(rule)) rules.push(...rule);else rules.push(rule);
  }
  return rules;
}
function cleanLabel(text) {
  return text.replace(/\*/g, "").replace(/\s+/g, " ").trim();
}
function normalizeOptionText(text) {
  return text.replace(/\((\+\s*\d{1,4})\)/g, "$1").replace(/\s+/g, " ").trim();
}
function getPhoneCountryOptionLabel(optionEl) {
  const textParts = [optionEl.textContent || "", optionEl.getAttribute("aria-label") || "", optionEl.getAttribute("title") || "", optionEl.getAttribute("data-label") || "", optionEl.getAttribute("data-country") || "", optionEl.getAttribute("value") || "", optionEl.getAttribute("data-value") || ""].map(normalizeOptionText).filter(Boolean);
  const combinedText = normalizeOptionText(textParts.join(" "));
  const dialCodeMatch = combinedText.match(/\+\s*\d{1,4}(?!\d)/);
  if (!dialCodeMatch) return "";
  const countryName = textParts.map(part => normalizeOptionText(part.replace(/\+\s*\d{1,4}(?!\d)/g, "").replace(/\b\d{1,4}\b/g, ""))).find(part => /[A-Za-z]/.test(part)) || "";
  const dialCode = dialCodeMatch[0].replace(/\s+/g, "");
  return normalizeOptionText(countryName && !countryName.includes(dialCode) ? `${countryName} ${dialCode}` : combinedText.replace(/\+\s*(\d{1,4})(?!\d)/g, "+$1"));
}
export function extractYCombinatorPhoneCountryCodeOptions(optionElements) {
  const options = [];
  for (const optionEl of optionElements) {
    const label = getPhoneCountryOptionLabel(optionEl);
    if (label && !options.includes(label)) options.push(label);
  }
  return options;
}
function queryPhoneCountryOptionElements(root) {
  return Array.from(root.querySelectorAll('option,[role="option"],li,button,[data-country],[data-country-code],[data-value]'));
}
async function loadPhoneCountryCodeOptions(phoneContainer, countryCodeInput) {
  const options = extractYCombinatorPhoneCountryCodeOptions(queryPhoneCountryOptionElements(phoneContainer));
  return options.length ? options : (countryCodeInput?.focus(), countryCodeInput?.click(), countryCodeInput?.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  })), countryCodeInput?.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  })), await delay(300), extractYCombinatorPhoneCountryCodeOptions(queryPhoneCountryOptionElements(document)));
}
export function buildYCombinatorPhoneRules(inputs, labelEl, label, required, countryCodeOptions = []) {
  if (inputs.length < 2) return null;
  const countryCodeInput = inputs[0];
  const phoneInput = inputs[1];
  const phoneLabel = cleanLabel(label || phoneInput.getAttribute("placeholder") || phoneInput.getAttribute("aria-label") || "") || "Phone";
  return [countryCodeOptions.length ? {
    type: FIELD_TYPE.SELECT,
    label: "Phone Country Code",
    required,
    options: countryCodeOptions,
    $input: countryCodeInput,
    $label: labelEl || countryCodeInput
  } : {
    type: FIELD_TYPE.TEXT,
    label: "Phone Country Code",
    required,
    description: PHONE_COUNTRY_CODE_DESCRIPTION,
    $input: countryCodeInput,
    $label: labelEl || countryCodeInput
  }, {
    type: FIELD_TYPE.TEXT,
    label: phoneLabel,
    required,
    description: LOCAL_PHONE_DESCRIPTION,
    $input: phoneInput,
    $label: labelEl || phoneInput
  }];
}
export async function getRule(container) {
  let label = "";
  let labelEl = null;
  labelEl = getFirstOrderedNodeSafe(".//p[contains(@class, 'text-sm')]", container);
  const phoneContainer = getFirstOrderedNodeSafe(".//div[contains(@class, 'phone-field-container')]", container);
  if (labelEl) label = labelEl?.textContent?.trim() || "";else {
    if (phoneContainer) {
      const phoneInputs = getOrderedNodesSafe(".//input", phoneContainer);
      labelEl = phoneInputs.length > 1 ? phoneInputs[1] : null;
    } else labelEl = getFirstOrderedNodeSafe(".//input[not(@type='file') and not(@type='hidden')] | .//textarea", container);
    label = labelEl?.getAttribute("placeholder")?.trim() || "";
  }
  const required = !!label.includes("*");
  label = cleanLabel(label);
  if (phoneContainer) {
    const phoneFieldInputs = getOrderedNodesSafe(".//input", phoneContainer);
    const phoneRules = buildYCombinatorPhoneRules(phoneFieldInputs, labelEl, label, required, await loadPhoneCountryCodeOptions(phoneContainer, phoneFieldInputs[0] || null));
    if (phoneRules) return phoneRules;
  }
  if (label.trim() === "") return null;
  const radios = getOrderedNodesSafe(".//input[@type='radio']", container);
  if (radios.length > 0) {
    const radioOptions = radios.map(radio => {
      const radioLabel = getFirstOrderedNodeSafe(`.//label[@for="${radio.id}"]`, container);
      return radioLabel && radioLabel.textContent?.trim() || radio.value;
    });
    return {
      type: FIELD_TYPE.RADIOGROUP,
      label,
      required,
      $input: radios[0],
      $label: labelEl,
      $radioParent: container,
      options: radioOptions
    };
  }
  const select = getFirstOrderedNodeSafe(".//select", container);
  if (select) {
    const optionNodes = getOrderedNodesSafe("./option", select);
    const selectOptions = optionNodes.filter(option => option.value && option.value !== "blank").map(option => option.textContent?.trim() || "");
    return {
      type: FIELD_TYPE.SELECT,
      label,
      required,
      $input: select,
      $label: labelEl,
      options: selectOptions
    };
  }
  const textarea = getFirstOrderedNodeSafe(".//textarea", container);
  if (textarea) return {
    type: FIELD_TYPE.TEXT,
    label,
    required,
    $input: textarea,
    $label: labelEl
  };
  let input = null;
  return (input = getFirstOrderedNodeSafe(".//input[not(@type='radio') and not(@type='file') and not(@type='hidden')]", container)) ? {
    type: FIELD_TYPE.TEXT,
    label,
    required,
    $input: input,
    $label: labelEl
  } : null;
}
function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}
function getChoiceLabel(root, input, fallbackLabel = "") {
  const wrappingLabelText = input.closest?.("label")?.textContent;
  if (wrappingLabelText) return normalizeText(wrappingLabelText);
  if (input.id && typeof root?.querySelector === "function") {
    const forLabel = root.querySelector(`label[for="${input.id}"]`);
    if (forLabel?.textContent) return normalizeText(forLabel.textContent);
  }
  return normalizeText(fallbackLabel || input.value);
}
function getPhoneCountryCodeValue(rule) {
  const input = rule.$input;
  const phoneContainer = input?.closest?.(".phone-field-container");
  const singleValueEl = phoneContainer?.querySelector(".react-select__single-value, [class*='single-value'], [class*='singleValue']");
  return normalizeText(singleValueEl?.textContent || input?.value);
}
function readRuleValue(rule) {
  if (cleanLabel(rule.label).toLowerCase() === "phone country code") return getPhoneCountryCodeValue(rule);
  if (rule.type === FIELD_TYPE.SELECT) {
    const selectInput = rule.$input;
    if (selectInput?.tagName?.toLowerCase() === "select") {
      const select = selectInput;
      return normalizeText(select.selectedOptions?.[0]?.textContent || select.value);
    }
    return normalizeText(selectInput?.value);
  }
  if (rule.type === FIELD_TYPE.RADIOGROUP) {
    const checkedRadio = rule.$radioParent?.querySelector('input[type="radio"]:checked');
    return checkedRadio ? getChoiceLabel(rule.$radioParent, checkedRadio) : "";
  }
  if (rule.type === FIELD_TYPE.CHECKBOX) return (rule.$checkboxs || []).map((checkbox, index) => checkbox.checked ? getChoiceLabel(checkbox.closest?.("fieldset, div, section, form") || null, checkbox, rule.options?.[index] || "") : "").filter(Boolean).join(", ");
  const input = rule.$input;
  return normalizeText(input?.value);
}
export function getYCombinatorFormSnapshotFromRules(rules) {
  return Object.fromEntries(rules.map(rule => {
    try {
      return [rule.label, readRuleValue(rule)];
    } catch (error) {
      console.warn(`[YCombinator] Failed to read snapshot field: ${rule.label}`, error);
      return [rule.label, ""];
    }
  }));
}
export const buildYCombinatorPhoneRulesForTests = buildYCombinatorPhoneRules;
export const extractYCombinatorPhoneCountryCodeOptionsForTests = extractYCombinatorPhoneCountryCodeOptions;
export const getYCombinatorFormSnapshotFromRulesForTests = getYCombinatorFormSnapshotFromRules;
