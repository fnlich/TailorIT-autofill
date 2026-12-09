import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodesSafe, getFirstOrderedNodeSafe } from "../../core/xpath";
import { parseRipplehirePhoneCountryOption, formatRipplehirePhoneCountryOption, RIPPLEHIRE_PHONE_WITH_COUNTRY_CODE_DESCRIPTION, RIPPLEHIRE_PHONE_COUNTRY_CODE_LABEL, readRipplehirePhoneCountryCode } from "./phone-country-code";
import { EXPECTED_SALARY_DESCRIPTION } from "../../constants/sites/ripplehire";
export function extractRules() {
  const rules = [];
  const formGroups = getOrderedNodesSafe('.//div[contains(@class, "form-group") and not(contains(@class, "hide"))]', document.body);
  for (const formGroup of formGroups) {
    const ruleResult = getRule(formGroup);
    if (ruleResult) for (const rule of Array.isArray(ruleResult) ? ruleResult : [ruleResult]) rules.push(...getRipplehirePhoneRules(rule));
  }
  return rules;
}
export function getRipplehirePhoneRules(rule) {
  if (rule.type !== FIELD_TYPE.TEXT) return [rule];
  const phoneInput = rule.$input;
  const intlTelContainer = phoneInput?.closest?.(".intl-tel-input");
  const selectedFlag = intlTelContainer?.querySelector(".selected-flag");
  if (!intlTelContainer || !selectedFlag) return [rule];
  const countryCodeOptions = Array.from(intlTelContainer.querySelectorAll("li.country")).map(parseRipplehirePhoneCountryOption).map(formatRipplehirePhoneCountryOption).filter(Boolean).filter((option, index, allOptions) => allOptions.indexOf(option) === index);
  const phoneRule = {
    ...rule,
    description: RIPPLEHIRE_PHONE_WITH_COUNTRY_CODE_DESCRIPTION
  };
  const countryCodeRule = {
    type: FIELD_TYPE.SELECT,
    label: RIPPLEHIRE_PHONE_COUNTRY_CODE_LABEL,
    required: rule.required,
    options: countryCodeOptions,
    $input: phoneInput,
    $label: rule.$label
  };
  return [phoneRule, countryCodeRule];
}
function getSelectOptionLabels(select) {
  return Array.from(select.options).filter(option => option.value && option.value !== "blank").map(option => option.textContent?.trim() || "");
}
export function deriveExperienceSelectSuffix(select) {
  const firstOptionText = (select.options[0]?.textContent || "").toLowerCase();
  const idAndName = `${select.id} ${select.name}`.toLowerCase();
  return /year/.test(firstOptionText) || /year/.test(idAndName) ? "Years" : /month/.test(firstOptionText) || /month/.test(idAndName) ? "Months" : "";
}
export function buildExperienceSelectRules(selects, label, required, labelElement) {
  if (selects.length < 2) return null;
  const [primarySelect, ...unitSelects] = selects;
  const suffixes = unitSelects.map(deriveExperienceSelectSuffix);
  if (suffixes.some(suffix => !suffix)) return null;
  const buildSelectRule = (select, ruleLabel) => ({
    type: FIELD_TYPE.SELECT,
    label: ruleLabel,
    required,
    $input: select,
    $label: labelElement,
    options: getSelectOptionLabels(select)
  });
  return [buildSelectRule(primarySelect, label), ...unitSelects.map((unitSelect, index) => buildSelectRule(unitSelect, `${label} (${suffixes[index]})`))];
}
export function getRule(formGroup) {
  const labelElement = getFirstOrderedNodeSafe(".//label[@for]", formGroup);
  const label = labelElement?.textContent?.replace(":", "").trim() || "";
  const isRequired = formGroup.classList.contains("required") || !!formGroup.querySelector('input[required]:not([type="hidden"]):not(:disabled), select[required]:not(:disabled), textarea[required]:not(:disabled)');
  for (const skillFieldId of ["primarySkills", "secondarySkills"]) {
    const skillInput = formGroup.querySelector(`input#${skillFieldId}[name=${skillFieldId}]`);
    const tokenInput = formGroup.querySelector(`#token-input-${skillFieldId}`);
    const tokenList = formGroup.querySelector("ul.token-input-list-facebook");
    if (skillInput && tokenInput && tokenList && skillInput.closest(".form-group") === formGroup) {
      const skillLabel = formGroup.querySelector(`label[for="${skillFieldId}"]`) || formGroup.querySelector("label");
      console.debug("[RipplehireSkills] token-field-bound", {
        inputId: skillInput.id,
        hasOwnedLabel: !!formGroup.querySelector(`label[for="${skillFieldId}"]`)
      });
      const skillLabelText = skillLabel?.textContent?.replace(":", "").trim() || "Skills";
      return {
        type: FIELD_TYPE.MULTI_SELECT,
        label: skillLabelText,
        required: isRequired,
        $input: skillInput,
        $label: skillLabel,
        options: []
      };
    }
  }
  if (label.trim() === "") return null;
  if (isExpectedSalaryLabel(label)) {
    const salaryInput = findExpectedSalaryInput(formGroup);
    if (salaryInput) return {
      type: FIELD_TYPE.TEXT,
      label,
      required: isRequired,
      description: EXPECTED_SALARY_DESCRIPTION,
      $input: salaryInput,
      $label: labelElement
    };
  }
  const multiSelectContainer = formGroup.querySelector("#multi-select");
  if (multiSelectContainer) {
    const select = formGroup.querySelector("select");
    const options = select ? getSelectOptionLabels(select) : [];
    return {
      type: FIELD_TYPE.SELECT,
      label,
      required: isRequired,
      $input: formGroup,
      $label: labelElement,
      options
    };
  }
  const radios = getOrderedNodesSafe(".//input[@type='radio']", formGroup);
  if (radios.length > 0) {
    const radioOptions = radios.map(radio => {
      const radioLabel = getFirstOrderedNodeSafe(`.//label[@for="${radio.id}"]`, formGroup);
      return radioLabel && radioLabel.textContent?.trim() || radio.value;
    });
    return {
      type: FIELD_TYPE.RADIOGROUP,
      label,
      required: isRequired,
      $input: radios[0],
      $label: labelElement,
      $radioParent: formGroup,
      options: radioOptions
    };
  }
  const selects = getOrderedNodesSafe(".//select", formGroup);
  if (selects.length > 0) {
    const experienceRules = buildExperienceSelectRules(selects, label, isRequired, labelElement);
    if (experienceRules) return experienceRules;
    const select = selects[0];
    return {
      type: FIELD_TYPE.SELECT,
      label,
      required: isRequired,
      $input: select,
      $label: labelElement,
      options: getSelectOptionLabels(select)
    };
  }
  const checkboxes = getOrderedNodesSafe(".//input[@type='checkbox']", formGroup);
  if (checkboxes.length > 0) {
    const checkboxOptions = checkboxes.map(checkbox => {
      const checkboxLabel = checkbox.id && getFirstOrderedNodeSafe(`.//label[@for="${checkbox.id}"]`, formGroup);
      if (checkboxLabel) return checkboxLabel.textContent?.trim() || checkbox.value;
      const wrappingLabel = checkbox.closest("label");
      return wrappingLabel && wrappingLabel.textContent?.replace(/\s+/g, " ").trim() || checkbox.value;
    });
    return checkboxOptions[0].includes("I have clicked") ? null : {
      type: FIELD_TYPE.CHECKBOX,
      label,
      required: isRequired,
      $checkboxs: checkboxes,
      $input: checkboxes[0],
      $label: labelElement,
      options: checkboxOptions
    };
  }
  const textarea = getFirstOrderedNodeSafe(".//textarea", formGroup);
  if (textarea) return {
    type: FIELD_TYPE.TEXT,
    label,
    required: isRequired,
    $input: textarea,
    $label: labelElement
  };
  const textInput = getFirstOrderedNodeSafe(".//input[@type='text'] | .//input[@type='email'] | .//input[@type='tel']", formGroup) as HTMLInputElement;
  if (textInput) {
    const isNoticePeriodInDays = /notice\s*period/i.test(label) && /\bdays\b/i.test(`${textInput.getAttribute?.("placeholder") || ""} ${formGroup.querySelector(".post_text")?.textContent || ""}`);
    return isNoticePeriodInDays ? {
      type: FIELD_TYPE.NUMBER,
      label,
      required: isRequired,
      description: "Return the notice period as a non-negative whole number of days, not a calendar date. Use only the applicant's stated notice period; do not infer a duration from an availability date. Do not include units or other text.",
      $input: textInput,
      $label: labelElement
    } : {
      type: FIELD_TYPE.TEXT,
      label,
      required: isRequired,
      $input: textInput,
      $label: labelElement
    };
  }
  return null;
}
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim();
}
function getChoiceLabel(container, choiceInput) {
  if (choiceInput.id) {
    const labelElement = container?.querySelector?.(`label[for="${choiceInput.id}"]`);
    const labelText = normalizeText(labelElement?.textContent);
    if (labelText) return labelText;
  }
  return normalizeText(choiceInput.value);
}
function readRuleValue(rule) {
  if (rule.label === RIPPLEHIRE_PHONE_COUNTRY_CODE_LABEL) return normalizeText(readRipplehirePhoneCountryCode(rule.$input));
  if (rule.type === FIELD_TYPE.SELECT) {
    const selectInput = rule.$input;
    const select = selectInput.querySelector?.("#multi-select") ? selectInput.querySelector("select") : selectInput;
    return normalizeText(select?.selectedOptions?.[0]?.textContent || select?.value);
  }
  if (rule.type === FIELD_TYPE.RADIOGROUP) {
    const checkedRadio = rule.$radioParent?.querySelector('input[type="radio"]:checked');
    return checkedRadio ? getChoiceLabel(rule.$radioParent, checkedRadio) : "";
  }
  if (rule.type === FIELD_TYPE.CHECKBOX) return (rule.$checkboxs || []).map((checkbox, index) => checkbox.checked ? normalizeText(rule.options?.[index]) || getChoiceLabel(checkbox.closest(".form-group"), checkbox) : "").filter(Boolean).join(", ");
  if (rule.type === FIELD_TYPE.MULTI_SELECT) return getRipplehireCommittedTokenLabels(rule.$input);
  const input = rule.$input;
  if (typeof input?.value === "string") return normalizeText(input.value);
  const multiselectText = input?.querySelector?.(".multiselect-selected-text, button.multiselect")?.textContent;
  return normalizeText(multiselectText);
}
export function getRipplehireCommittedTokenLabels(input) {
  const ownerDoc = input.ownerDocument;
  const globalDoc = typeof document !== "undefined" ? document : null;
  const doc = ownerDoc || globalDoc;
  let resolvedInput = input;
  if (doc) {
    if (!input.id) return "";
    try {
      const matchingInputs = Array.from(doc.querySelectorAll("input")).filter(candidate => candidate.id === input.id);
      if (matchingInputs.length !== 1) return "";
      resolvedInput = matchingInputs[0];
    } catch {
      return "";
    }
  }
  const formGroup = resolvedInput.closest?.(".form-group") || resolvedInput.parentElement;
  const tokenParagraphs = formGroup?.querySelectorAll?.("li.token-input-token-facebook > p");
  return tokenParagraphs ? Array.from(tokenParagraphs).map(tokenParagraph => normalizeText(tokenParagraph.textContent)).filter(Boolean).join(", ") : "";
}
export function getFormSnapshotFromRules(rules) {
  return Object.fromEntries(rules.map(rule => {
    try {
      return [rule.label, readRuleValue(rule)];
    } catch (error) {
      console.warn(`[RippleHire] Failed to read submit snapshot field: ${rule.label}`, error);
      return [rule.label, ""];
    }
  }));
}
export function getFormSnapshot(rules?) {
  try {
    return getFormSnapshotFromRules(rules || extractRules());
  } catch (error) {
    console.warn("[RippleHire] Failed to capture submit snapshot", error);
    return {};
  }
}
function isExpectedSalaryLabel(label) {
  const normalizedLabel = label.replace(/\s+/g, " ").trim().toLowerCase();
  return normalizedLabel === "expected salary" || normalizedLabel === "expected ctc";
}
function findExpectedSalaryInput(formGroup) {
  const ctcInput = formGroup.querySelector("input#expectedCTC, input[name='expectedCTC']");
  return ctcInput || getFirstOrderedNodeSafe(".//input[@type='text'] | .//input[@type='email'] | .//input[@type='tel']", formGroup);
}
