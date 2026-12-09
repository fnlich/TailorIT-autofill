import { FIELD_TYPE } from "../../constants/core-enums";
import { PHONE_NUMBER_DESCRIPTION } from "../../constants/sites/shared";
export async function extractRules() {
  const rules = [];
  const form = document.querySelector("form[action*='/form_submissions']");
  if (!form) return rules;
  const labels = form.querySelectorAll("label.form-template-field-label");
  for (const labelNode of labels) {
    const labelElement = labelNode;
    if (labelElement.closest(".check-box-inline")) continue;
    const labelText = getLabelText(labelElement);
    if (!labelText) continue;
    const isRequired = isLabelRequired(labelElement);
    const formGroup = labelElement.closest(".form-group");
    if (formGroup && (formGroup.classList.contains("check-box-set") || formGroup.getAttribute("data-kind") === "check_box_set")) {
      const checkboxRule = buildCheckboxRule(formGroup, labelElement, labelText, isRequired);
      if (checkboxRule) rules.push(checkboxRule);
      continue;
    }
    const forId = labelElement.getAttribute("for")?.trim();
    let input = null;
    if (forId) input = document.getElementById(forId);
    if (!input && formGroup) input = findInputInGroup(formGroup);
    if (!input) continue;
    const tagName = input.tagName;
    if (tagName !== "INPUT" || input.type !== "file") {
      if (tagName === "SELECT") rules.push(buildSelectRule(labelElement, labelText, isRequired, input));else if (tagName === "INPUT" || tagName === "TEXTAREA") {
        const textRule = {
          label: labelText,
          $label: labelElement,
          required: isRequired,
          type: FIELD_TYPE.TEXT,
          $input: input
        };
        const phoneRules = splitPhoneRule(textRule);
        rules.push(...(phoneRules ?? [textRule]));
      }
    }
  }
  return dedupeRules(rules);
}
function getCountryOptionLabel(countryItem) {
  const countryName = countryItem.querySelector(".iti__country-name")?.textContent?.replace(/\s*\(\+\d+\)\s*$/, "").trim() || "";
  const dialCodeText = countryItem.querySelector(".iti__dial-code")?.textContent?.trim() || countryItem.getAttribute("data-dial-code") || "";
  const dialCode = dialCodeText ? `+${dialCodeText.replace(/\D/g, "")}` : "";
  return countryName && dialCode ? `${countryName} ${dialCode}` : countryItem.textContent?.replace(/\s+/g, " ").trim() || "";
}
function splitPhoneRule(rule) {
  const input = rule.$input;
  if (input.type !== "tel") return null;
  const itiContainer = input.closest(".iti");
  const selectedCountryButton = itiContainer?.querySelector("button.iti__selected-country");
  const countryOptions = Array.from(itiContainer?.querySelectorAll("li.iti__country") || []).map(getCountryOptionLabel).filter(Boolean);
  return selectedCountryButton && countryOptions.length !== 0 ? [{
    label: "Phone Country Code",
    $label: rule.$label,
    required: rule.required,
    type: FIELD_TYPE.SELECT,
    $input: selectedCountryButton,
    options: countryOptions
  }, {
    ...rule,
    description: PHONE_NUMBER_DESCRIPTION
  }] : null;
}
function buildCheckboxRule(formGroup, labelElement, labelText, isRequired) {
  const checkboxes = Array.from(formGroup.querySelectorAll('input[type="checkbox"]'));
  if (checkboxes.length === 0) return null;
  const options = checkboxes.map(checkbox => {
    const checkboxLabel = checkbox.closest("label");
    if (checkboxLabel) {
      const labelClone = checkboxLabel.cloneNode(true);
      const clonedInput = labelClone.querySelector("input");
      if (clonedInput) clonedInput.remove();
      return labelClone.textContent?.trim() || checkbox.value || "";
    }
    return checkbox.value || "";
  });
  return {
    label: labelText,
    $label: labelElement,
    required: isRequired,
    type: FIELD_TYPE.CHECKBOX,
    $checkboxs: checkboxes,
    options,
    $input: checkboxes[0]
  };
}
function buildSelectRule(labelElement, labelText, isRequired, select) {
  const optionElements = Array.from(select.querySelectorAll("option"));
  return {
    label: labelText,
    $label: labelElement,
    required: isRequired,
    type: FIELD_TYPE.SELECT,
    $input: select,
    options: optionElements.map(option => option.textContent?.trim() ?? "").filter(optionText => !["", "--", "please select", "select", "select one"].includes(optionText.toLowerCase()))
  };
}
function findInputInGroup(formGroup) {
  const select = formGroup.querySelector("select");
  if (select) return select;
  const textarea = formGroup.querySelector("textarea");
  if (textarea) return textarea;
  const input = formGroup.querySelector('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="submit"]):not([type="button"]):not([type="search"]):not(.iti__search-input)');
  return input || null;
}
function getLabelText(labelElement) {
  let text;
  const labelTextSpan = labelElement.querySelector("span.ada-label-text");
  if (labelTextSpan) {
    const spanClone = labelTextSpan.cloneNode(true);
    const spanSmall = spanClone.querySelector("small");
    if (spanSmall) spanSmall.remove();
    text = spanClone.textContent || "";
  } else {
    const labelClone = labelElement.cloneNode(true);
    const uniqueContent = labelClone.querySelector(".ada-unique-content");
    if (uniqueContent) uniqueContent.remove();
    const labelSmall = labelClone.querySelector("small");
    if (labelSmall) labelSmall.remove();
    text = labelClone.textContent || "";
  }
  return cleanLabelText(text);
}
function cleanLabelText(text) {
  return text.replace(/\(required\)/gi, "").replace(/[*\uff0a]\s*$/, "").replace(/\s+/g, " ").trim(); // \uff0a = full-width *
}
function isLabelRequired(labelElement) {
  if (labelElement.querySelector("small.question-label-required")) return true;
  const labelText = labelElement.textContent || "";
  if (/\(required\)/i.test(labelText) || /[*\uff0a]/.test(labelText)) return true; // \uff0a = full-width *
  const forId = labelElement.getAttribute("for");
  if (forId) {
    const input = document.getElementById(forId);
    if (input && input.hasAttribute("required")) return true;
  }
  return false;
}
function dedupeRules(rules) {
  const seenKeys = new Set();
  return rules.filter(rule => {
    const input = rule.$input;
    const identifier = input?.id || input?.getAttribute("name") || rule.label;
    const key = `${rule.type}:${identifier}`;
    return !seenKeys.has(key) && (seenKeys.add(key), true);
  });
}
export async function getFormSnapshot() {
  const snapshot = {};
  const rules = await extractRules();
  for (const rule of rules) if (rule.type === FIELD_TYPE.CHECKBOX) {
    const checkboxRule = rule;
    const checkedOptions = checkboxRule.$checkboxs.map((checkbox, index) => checkbox.checked ? checkboxRule.options[index] : "").filter(Boolean);
    snapshot[rule.label] = checkedOptions.join(", ");
  } else if (rule.type === FIELD_TYPE.SELECT) {
    const selectRule = rule;
    if (rule.label === "Phone Country Code") {
      const countryButton = selectRule.$input;
      const itiContainer = countryButton.closest(".iti");
      const selectedCountryItem = itiContainer?.querySelector('li.iti__country[aria-selected="true"], li.iti__country.iti__active');
      snapshot[rule.label] = selectedCountryItem ? getCountryOptionLabel(selectedCountryItem) : countryButton.getAttribute("aria-label")?.match(/selected\s+(.+)$/i)?.[1] || "";
    } else {
      const select = selectRule.$input;
      snapshot[rule.label] = select.options[select.selectedIndex]?.textContent?.trim() || "";
    }
  } else {
    const textRule = rule;
    snapshot[rule.label] = textRule.$input.value || "";
  }
  return snapshot;
}
