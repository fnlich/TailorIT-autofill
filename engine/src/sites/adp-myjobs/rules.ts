import { FIELD_TYPE } from "../../constants/core-enums";
import { PHONE_COUNTRY_CODE_LABEL, PHONE_COUNTRY_CODE_DESCRIPTION, LOCAL_PHONE_DESCRIPTION } from "../../core/phone-country-code/index";
import { delay } from "../../utils/delay";
import { isOptionalAdpSmsConsentRule } from "../adp-shared/manual-consent";
import { querySelectorDeep } from "./deep-query";
import { getAvailableSdfRadios, getSdfRadioButtonText } from "./radio-options";
import { getAdpMyJobsEducationSections, expandAdpMyJobsCollapsedSection } from "./sections";
export async function extractRules() {
  const rules = [];
  const hasEmploymentHistory = !!document.querySelector('.page-content-container[aria-label="Employment History"]');
  const hasEducationHistory = !!document.querySelector('.page-content-container[aria-label="Education History"]');
  const formGroups = Array.from(document.querySelectorAll("adp-form-group[data-name]"));
  if (hasEmploymentHistory) {
    const employmentRule = await extractFirstEmploymentRule();
    for (const formGroup of (employmentRule && rules.push(employmentRule), formGroups)) if (!formGroup.closest("rm-repeating-form")) rules.push(...(await extractRulesFromFormGroup(formGroup)));
  } else if (hasEducationHistory) {
    const [educationRule] = await extractEducationRulesForFillFromPage(1);
    for (const formGroup of (educationRule && rules.push(educationRule), formGroups)) if (!formGroup.closest("rm-repeating-form")) rules.push(...(await extractRulesFromFormGroup(formGroup)));
  } else for (const formGroup of formGroups) rules.push(...(await extractRulesFromFormGroup(formGroup)));
  const radioGroups = Array.from(document.querySelectorAll('sdf-radio-group[role="radiogroup"]'));
  for (const radioGroup of radioGroups) {
    if (radioGroup.closest("adp-form-group[data-name]")) continue;
    const radioRule = extractStandaloneRadioGroupRule(radioGroup);
    if (radioRule) rules.push(radioRule);
  }
  const selects = Array.from(document.querySelectorAll("sdf-select-simple"));
  for (const select of selects) {
    if (select.closest("adp-form-group[data-name]")) continue;
    const selectRule = await extractStandaloneSelectRule(select);
    if (selectRule) rules.push(selectRule);
  }
  const prescreeningInputs = Array.from(document.querySelectorAll("#prescreeningForm sdf-textarea, #prescreeningForm sdf-input, #prescreeningForm textarea, #prescreeningForm input:not([type='hidden'])"));
  for (const prescreeningInput of prescreeningInputs) {
    if (prescreeningInput.closest("adp-form-group[data-name]") || prescreeningInput.closest("sdf-radio-group, sdf-select-simple")) continue;
    const textRule = extractPrescreeningTextRule(prescreeningInput);
    if (textRule) rules.push(textRule);
  }
  return rules.filter(rule => !isOptionalAdpSmsConsentRule(rule));
}
export async function extractEducationRulesForFillFromPage(maxSections) {
  const educationRules = [];
  for (const section of getAdpMyJobsEducationSections().slice(0, maxSections)) {
    const firstControl = section.querySelector("sdf-select-simple, sdf-input, input");
    if (firstControl) await expandAdpMyJobsCollapsedSection(firstControl);
    const children = [];
    for (const formGroup of section.querySelectorAll("adp-form-group[data-name]")) children.push(...(await extractRulesFromFormGroup(formGroup)));
    if (!children.length) break;
    educationRules.push({
      type: FIELD_TYPE.EDUCATION,
      label: "Education",
      required: children.some(child => child.required),
      children,
      options: children.map(child => ({
        type: child.type,
        label: child.label,
        options: child.options || [],
        ...(child.description && {
          description: child.description
        })
      }))
    });
  }
  return educationRules;
}
async function extractFirstEmploymentRule() {
  const employmentContainer = document.querySelector('.page-content-container[aria-label="Employment History"]');
  if (!employmentContainer) return null;
  const repeatingForm = employmentContainer.querySelector("rm-repeating-form");
  if (!repeatingForm) return null;
  const expandableBoxes = Array.from(repeatingForm.querySelectorAll("sdf-expandable-box"));
  const employerBoxes = expandableBoxes.filter(box => {
    const headerText = (box.querySelector('[slot="header"]')?.textContent || "").replace(/\s+/g, " ").trim().toLowerCase() || "";
    return !!headerText.includes("employer") || !!box.querySelector("adp-form-group label.form-control-label:not(.form-control-label-hidden)");
  });
  if (employerBoxes.length === 0) return null;
  const firstEmployerBox = employerBoxes[0];
  const formGroups = Array.from(firstEmployerBox.querySelectorAll("adp-form-group[data-name]"));
  const children = [];
  for (const formGroup of formGroups) children.push(...(await extractRulesFromFormGroup(formGroup)));
  if (children.length === 0) return null;
  const employmentRule = {
    type: FIELD_TYPE.EMPLOYMENT,
    label: "employment",
    required: false,
    children,
    options: children.map(child => ({
      type: child.type,
      label: child.label,
      options: child.options || []
    }))
  };
  return employmentRule;
}
export async function extractEmploymentRulesForFillFromPage() {
  const employmentContainer = document.querySelector('.page-content-container[aria-label="Employment History"]');
  if (!employmentContainer) return [];
  const repeatingForm = employmentContainer.querySelector("rm-repeating-form");
  if (!repeatingForm) return [];
  const expandableBoxes = Array.from(repeatingForm.querySelectorAll("sdf-expandable-box"));
  const employerBoxes = expandableBoxes.filter(box => {
    const headerText = (box.querySelector('[slot="header"]')?.textContent || "").replace(/\s+/g, " ").trim().toLowerCase() || "";
    return !!headerText.includes("employer") || !!box.querySelector("adp-form-group label.form-control-label:not(.form-control-label-hidden)");
  });
  const employmentRules = [];
  for (const employerBox of employerBoxes) {
    const formGroups = Array.from(employerBox.querySelectorAll("adp-form-group[data-name]"));
    const children = [];
    for (const formGroup of formGroups) children.push(...(await extractRulesFromFormGroup(formGroup)));
    if (children.length !== 0) employmentRules.push({
      type: FIELD_TYPE.EMPLOYMENT,
      label: "employment",
      required: false,
      children,
      options: children.map(child => ({
        type: child.type,
        label: child.label,
        options: child.options || []
      }))
    });
  }
  return employmentRules;
}
async function readSelectOptionsByExpanding(select) {
  try {
    const triggerButton = querySelectorDeep(".trigger-button[role='button'], [part='frame'][role='button'], [role='button'][aria-expanded]", select);
    const expansionControl = querySelectorDeep("sdf-icon.expansion-control, [part='expansion-trigger-control']", select);
    const clickTarget = triggerButton ?? expansionControl ?? select;
    clickTarget.click();
    let optionTexts = [];
    for (let attempt = 0; attempt < 30 && !((optionTexts = getOptionTexts(getSelectOptionElements(select))).length > 0); attempt++) await delay(100);
    clickTarget.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape",
      code: "Escape",
      bubbles: true,
      composed: true
    }));
    await delay(300);
    if (clickTarget.getAttribute("aria-expanded") !== "false") {
      clickTarget.click();
      await delay(300);
    }
    return optionTexts;
  } catch {
    return [];
  }
}
async function readVisibleListboxOptions(select) {
  const triggerButton = querySelectorDeep(".trigger-button[role='button'], [part='frame'][role='button'], [role='button'][aria-expanded]", select);
  if (!triggerButton) return [];
  try {
    if (triggerButton.getAttribute("aria-expanded") !== "true") triggerButton.click();
    for (let attempt = 0; attempt < 30; attempt++) {
      if (triggerButton.getAttribute("aria-expanded") === "true") {
        const listboxes = querySelectorAllDeep("[role='listbox']", select);
        for (const listbox of listboxes) {
          const rect = listbox.getBoundingClientRect();
          const style = getComputedStyle(listbox);
          if (isHiddenOrOutsideRoot(listbox, select) || rect.width <= 0 || rect.height <= 0 || style.display === "none" || style.visibility === "hidden" || listbox.getAttribute("aria-hidden") === "true" || listbox.getAttribute("aria-disabled") === "true") continue;
          const optionTexts = getOptionTexts(querySelectorAllDeep("sdf-select-item, [role='option']", listbox));
          if (optionTexts.length) return Array.from(new Set(optionTexts));
        }
      }
      await delay(100);
    }
    return [];
  } catch {
    return [];
  } finally {
    try {
      triggerButton.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Escape",
        code: "Escape",
        bubbles: true,
        composed: true
      }));
      await new Promise(resolve => setTimeout(resolve, 100));
      if (triggerButton.getAttribute("aria-expanded") === "true") {
        triggerButton.click();
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    } catch {}
  }
}
function isHiddenOrOutsideRoot(element, root) {
  let current = element;
  while (current) {
    const isBusy = current.hasAttribute("aria-busy") && current.getAttribute("aria-busy")?.trim().toLowerCase() !== "false";
    if (isBusy || current.hasAttribute("hidden") || current.hasAttribute("inert") || current.getAttribute("aria-hidden")?.trim().toLowerCase() === "true") break;
    if (current === root) return false;
    const rootNode = current.getRootNode();
    current = current.parentElement || (rootNode instanceof ShadowRoot ? rootNode.host : null);
  }
  return true;
}
function getSelectOptionElements(select) {
  return querySelectorAllDeep("sdf-select-item, [role='option']", select);
}
function getOptionTexts(optionElements) {
  return optionElements.map(optionElement => optionElement.getAttribute("aria-label")?.trim() || optionElement.textContent?.replace(/\s+/g, " ").trim() || "").filter(text => text && text !== "-");
}
function getPhoneCountryCodeSelect(phoneNumberInput) {
  return querySelectorDeep('sdf-select-simple[embedded-context="phone-number"]', phoneNumberInput);
}
async function extractPhoneCountryCodeOptions(countryCodeSelect) {
  let optionTexts = getOptionTexts(querySelectorAllDeep("sdf-select-item, [role='option']", countryCodeSelect));
  if (optionTexts.length === 0) optionTexts = await readSelectOptionsByExpanding(countryCodeSelect);
  return Array.from(new Set(optionTexts));
}
export function expandAdpMyJobsPhoneRules(phoneRule, countryCodeSelect, countryCodeOptions) {
  return countryCodeSelect ? [{
    type: FIELD_TYPE.SELECT,
    label: PHONE_COUNTRY_CODE_LABEL,
    required: phoneRule.required,
    options: countryCodeOptions,
    description: PHONE_COUNTRY_CODE_DESCRIPTION,
    $input: countryCodeSelect,
    $label: phoneRule.$label
  }, {
    ...phoneRule,
    description: LOCAL_PHONE_DESCRIPTION
  }] : [phoneRule];
}
export function shouldFillAdpMyJobsPhoneRule(rule, isCountryCodeFilled) {
  return rule.description !== LOCAL_PHONE_DESCRIPTION || isCountryCodeFilled;
}
async function extractRulesFromFormGroup(formGroup) {
  const rule = await extractRuleFromFormGroup(formGroup);
  if (!rule) return [];
  if (rule.type === FIELD_TYPE.SELECT && /\bsalary\b/i.test(rule.label) && Array.isArray(rule.options) && rule.options.length > 0 && rule.options.every(option => /^(?:USD|EUR|GBP|CAD|AUD|NZD|JPY|CNY|INR|CHF|HKD|SGD|KRW|BRL|MXN|ZAR)(?:\s*[$\u20ac\u00a3\u00a5\u20b9])?$/.test(String(option).trim()))) {
    const amountControls = Array.from(formGroup.querySelectorAll("sdf-input, input, textarea")).filter(control => !control.closest("sdf-select-simple, sdf-phone-number-input, sdf-date-picker") && (control.tagName.toLowerCase() === "sdf-input" || !control.closest("sdf-input")));
    if (amountControls.length === 1) {
      const amountControl = amountControls[0];
      const amountInput = querySelectorDeep("input, textarea", amountControl) || amountControl;
      if (!amountInput.disabled && !amountInput.readOnly && !amountControl.hasAttribute("disabled") && amountInput.getAttribute("type") !== "hidden") return [{
        ...rule,
        label: `${rule.label} - Currency`
      }, {
        type: FIELD_TYPE.TEXT,
        label: `${rule.label} - Amount`,
        required: rule.required,
        description: "Return one non-negative number for the salary amount, without currency, grouping separators, a range, or a time period.",
        $input: amountInput,
        $label: rule.$label
      }];
    }
  }
  const eSignature = formGroup.querySelector("dynamic-form-e-signature");
  if (eSignature && rule.type === FIELD_TYPE.RADIOGROUP) {
    const signatureControl = eSignature.querySelector("sdf-input");
    const signatureInput = signatureControl ? querySelectorDeep("input", signatureControl) : null;
    if (signatureControl && signatureInput && !signatureInput.disabled && !signatureInput.readOnly) {
      const signatureLabel = cleanLabel(querySelectorDeep("label", signatureControl)?.textContent || "") || "Type in your name";
      return [rule, {
        type: FIELD_TYPE.TEXT,
        label: signatureLabel,
        required: rule.required,
        description: "Electronic signature: return the applicant's full legal name.",
        $input: signatureInput,
        $label: signatureControl
      }];
    }
  }
  if (formGroup.getAttribute("data-name")?.toLowerCase() !== "phone") return [rule];
  const phoneNumberInput = formGroup.querySelector("sdf-phone-number-input");
  const countryCodeSelect = phoneNumberInput ? getPhoneCountryCodeSelect(phoneNumberInput) : null;
  if (!phoneNumberInput || !countryCodeSelect || rule.type !== FIELD_TYPE.TEXT) return [rule];
  const countryCodeOptions = await extractPhoneCountryCodeOptions(countryCodeSelect);
  console.debug("[ADP MyJobs][PhoneCountryCode] extracted embedded selector", {
    fieldName: "phone",
    optionCount: countryCodeOptions.length
  });
  return expandAdpMyJobsPhoneRules(rule, countryCodeSelect, countryCodeOptions);
}
async function extractRuleFromFormGroup(formGroup) {
  const labelElement = formGroup.querySelector("label.form-control-label");
  const rawLabel = labelElement?.querySelector(".valid-label")?.textContent?.replace(/\s+/g, " ")?.trim() || labelElement?.textContent?.replace(/\s+/g, " ")?.trim() || "";
  const label = cleanLabel(rawLabel);
  if (!label) return null;
  const isRequired = !!labelElement?.querySelector(".required") || isFormGroupRequired(formGroup, labelElement);
  const radioGroup = formGroup.querySelector("sdf-radio-group");
  if (radioGroup) {
    const radios = getAvailableSdfRadios(radioGroup);
    if (radios.length > 0) {
      const radioOptions = normalizeAdpMyJobsSdfRadioOptions(radios.map(radio => getSdfRadioButtonText(radio)), radios.length);
      return {
        type: FIELD_TYPE.RADIOGROUP,
        label,
        required: isRequired,
        options: radioOptions.length ? radioOptions : undefined,
        $radios: radios,
        $radioParent: radioGroup,
        $input: radios[0],
        $label: labelElement || formGroup
      };
    }
  }
  const checkbox = formGroup.querySelector("sdf-checkbox");
  if (checkbox) return {
    type: FIELD_TYPE.CHECKBOX,
    label,
    required: isRequired,
    options: [label],
    $checkboxs: [checkbox],
    $input: checkbox,
    $label: labelElement || formGroup
  };
  const select = formGroup.querySelector("sdf-select-simple");
  if (select) {
    let selectOptions = Array.from(select.querySelectorAll("sdf-select-item")).map(selectItem => selectItem.textContent?.replace(/\s+/g, " ")?.trim() || "").filter(text => text && text !== "-");
    if (select.closest('.page-content-container[aria-label="Education History"]')) selectOptions = await readVisibleListboxOptions(select);else if (selectOptions.length === 0) selectOptions = await readSelectOptionsByExpanding(select);
    return {
      type: FIELD_TYPE.SELECT,
      label,
      required: isRequired,
      options: selectOptions.length ? selectOptions : getFallbackSelectOptions(label),
      $input: select,
      $label: labelElement || formGroup
    };
  }
  const phoneNumberInput = formGroup.querySelector("sdf-phone-number-input");
  if (phoneNumberInput) {
    const telInput = querySelectorDeep('input[type="tel"], input', phoneNumberInput);
    return telInput ? {
      type: FIELD_TYPE.TEXT,
      label,
      required: isRequired,
      $input: telInput,
      $label: labelElement || formGroup
    } : null;
  }
  const nativeInput = formGroup.querySelector("input, textarea");
  if (nativeInput) return nativeInput.type === "file" || nativeInput.hasAttribute("disabled") || nativeInput.readOnly ? null : {
    type: FIELD_TYPE.TEXT,
    label,
    required: isRequired,
    $input: nativeInput,
    $label: labelElement || formGroup
  };
  const sdfTextarea = formGroup.querySelector("sdf-textarea");
  if (sdfTextarea) {
    const textareaInput = querySelectorDeep("textarea, input", sdfTextarea);
    return {
      type: FIELD_TYPE.TEXT,
      label,
      required: isRequired,
      $input: textareaInput || sdfTextarea,
      $label: labelElement || formGroup
    };
  }
  const datePicker = formGroup.querySelector("sdf-date-picker");
  if (datePicker) return {
    type: FIELD_TYPE.DATE,
    label,
    required: isRequired,
    description: "MM/DD/YYYY",
    $input: datePicker,
    $label: labelElement || formGroup
  };
  const sdfInput = formGroup.querySelector("sdf-input");
  if (sdfInput) {
    const innerInput = querySelectorDeep("input, textarea", sdfInput);
    return innerInput ? innerInput.hasAttribute("disabled") || innerInput instanceof HTMLInputElement && innerInput.readOnly ? null : {
      type: FIELD_TYPE.TEXT,
      label,
      required: isRequired,
      $input: innerInput,
      $label: labelElement || formGroup
    } : {
      type: FIELD_TYPE.TEXT,
      label,
      required: isRequired,
      $input: sdfInput,
      $label: labelElement || formGroup
    };
  }
  return null;
}
function isFormGroupRequired(formGroup, labelElement) {
  if (formGroup.hasAttribute("required") || formGroup.getAttribute("aria-required") === "true" || labelElement && (labelElement.classList.contains("required") || labelElement.querySelector(".required, .required-indicator, [class*='required']") || labelElement.textContent?.includes("*"))) return true;
  const wrapper = formGroup.closest("div, fieldset");
  return !!(wrapper && (wrapper.classList.contains("required") || wrapper.querySelector(".required, .required-indicator")));
}
export function isAngularInvalidControl(control) {
  return !!control?.classList?.contains("ng-invalid");
}
function cleanLabel(text) {
  return text.replace(/\s+/g, " ").replace(/\*/g, "").replace(/\u00a0/g, " ").trim();
}
function getFallbackSelectOptions(label) {
  const lowerLabel = label.toLowerCase();
  return lowerLabel.includes("may we contact") ? ["Yes", "No"] : lowerLabel.includes("current or previous employer") ? ["Current employer", "Previous employer"] : lowerLabel === "current employer" || lowerLabel.includes("current employer") ? ["Yes", "No"] : [];
}
function isOpaqueOptionId(text) {
  const trimmed = text.trim();
  return /^\d{4,}$/.test(trimmed) || /^q_\d+$/i.test(trimmed);
}
export function normalizeAdpMyJobsSdfRadioOptions(optionTexts, radioCount) {
  const normalizedOptions = optionTexts.map(text => text.replace(/\s+/g, " ").trim()).filter(Boolean);
  return radioCount === 2 && (normalizedOptions.length === 0 || normalizedOptions.every(isOpaqueOptionId)) ? ["Yes", "No"] : normalizedOptions;
}
function extractStandaloneRadioGroupRule(radioGroup) {
  const labelElement = radioGroup.querySelector(".sdf-form-control-wrapper--label");
  const label = cleanLabel(labelElement?.textContent?.replace(/\s+/g, " ").trim() || radioGroup.getAttribute("aria-label") || "");
  if (!label) return null;
  const radios = getAvailableSdfRadios(radioGroup);
  if (radios.length === 0) return null;
  const radioOptions = normalizeAdpMyJobsSdfRadioOptions(radios.map(radio => getSdfRadioButtonText(radio)), radios.length);
  const isRequired = radioGroup.getAttribute("aria-required") === "true" || radioGroup.hasAttribute("required") || isAngularInvalidControl(radioGroup) || !!radioGroup.querySelector('[id$="errorMessage"]:not(:empty), [id*="errorMessage"]:not(:empty)');
  return {
    type: FIELD_TYPE.RADIOGROUP,
    label,
    required: isRequired,
    options: radioOptions.length ? radioOptions : undefined,
    $radios: radios,
    $radioParent: radioGroup,
    $input: radios[0],
    $label: labelElement || radioGroup
  };
}
function isNonLabelElementId(id) {
  return /^q_\d+/i.test(id) || /^\d{4,}$/.test(id) || /(?:^|[-_])(error|errormessage|required)(?:$|[-_])/i.test(id);
}
function isMeaningfulLabelText(text) {
  return !!text && !/^(error|required|\*)$/i.test(text);
}
function getLabelTextFromIds(ids) {
  for (const id of ids) {
    if (isNonLabelElementId(id)) continue;
    const text = document.getElementById(id)?.textContent?.replace(/\s+/g, " ").trim() || "";
    if (isMeaningfulLabelText(text)) return text;
  }
  return "";
}
function getPreviousQuestionLabel(element) {
  const rowParent = element.closest(".section-row")?.parentElement;
  let sibling = rowParent?.previousElementSibling;
  while (sibling) {
    const wrapperLabelText = sibling.querySelector(".sdf-form-control-wrapper--label")?.textContent?.replace(/\s+/g, " ").trim();
    if (wrapperLabelText) return wrapperLabelText;
    const siblingText = sibling.textContent?.replace(/\s+/g, " ").trim();
    if (siblingText) return siblingText;
    sibling = sibling.previousElementSibling;
  }
  return "";
}
function getSdfControlLabel(control, labelOptions: Record<string, any> = {}) {
  const labelText = querySelectorDeep(".sdf-form-control-wrapper--label, label, [part='label']", control)?.textContent?.replace(/\s+/g, " ").trim();
  if (labelText) return labelText;
  const ariaLabel = control.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  const labelledByIds = control.getAttribute("aria-labelledby")?.trim().split(/\s+/).filter(Boolean) || [];
  const labelledByText = getLabelTextFromIds(labelledByIds);
  if (labelledByText) return labelledByText;
  const previousLabel = labelOptions.fallbackToPreviousDetails ? getPreviousQuestionLabel(control) : "";
  return previousLabel ? `${previousLabel} Details` : "";
}
function extractPrescreeningTextRule(control) {
  const label = cleanLabel(getSdfControlLabel(control, {
    fallbackToPreviousDetails: true
  }));
  if (!label) return null;
  const innerInput = querySelectorDeep("textarea, input", control);
  const input = innerInput || control;
  return input instanceof HTMLInputElement && (input.type === "hidden" || input.type === "file" || input.disabled || input.readOnly) ? null : {
    type: FIELD_TYPE.TEXT,
    label,
    required: control.getAttribute("aria-required") === "true" || control.hasAttribute("required") || isAngularInvalidControl(control),
    $input: input,
    $label: control
  };
}
async function extractStandaloneSelectRule(select) {
  let rawLabel = getSdfControlLabel(select);
  if (!rawLabel) {
    const labelRow = select.closest(".section-row");
    if (labelRow) {
      let previousElement = labelRow.previousElementSibling;
      if (!previousElement) previousElement = labelRow.parentElement?.previousElementSibling;
      if (previousElement?.querySelector?.("sdf-radio-group, sdf-select-simple, sdf-checkbox, sdf-input")) previousElement = null;
      if (previousElement) {
        const previousText = previousElement.textContent?.replace(/\s+/g, " ").trim() || "";
        if (previousText.length > 2 && !/^(error|required|\*)$/i.test(previousText)) rawLabel = previousText;
      }
      if (!rawLabel) {
        const rowLabelElement = labelRow.querySelector("label, .form-control-label, [class*='label']");
        rawLabel = rowLabelElement?.textContent?.replace(/\s+/g, " ").trim() || "";
      }
    }
  }
  if (!rawLabel) {
    const ariaLabel = select.getAttribute("aria-label")?.trim();
    if (ariaLabel) rawLabel = ariaLabel;
  }
  const label = cleanLabel(rawLabel);
  if (!label) return null;
  let optionTexts = getOptionTexts([...Array.from(select.querySelectorAll("sdf-select-item")), ...getSelectOptionElements(select)]);
  if (optionTexts.length === 0) optionTexts = await readSelectOptionsByExpanding(select);
  const sectionRow = select.closest(".section-row");
  const isRequired = select.getAttribute("aria-required") === "true" || select.hasAttribute("required") || isAngularInvalidControl(select) || !!sectionRow?.querySelector(".required, [class*='required']");
  return {
    type: FIELD_TYPE.SELECT,
    label,
    required: isRequired,
    options: optionTexts.length ? optionTexts : getFallbackSelectOptions(label),
    $input: select,
    $label: sectionRow || select
  };
}
function querySelectorAllDeep(selector, root = document) {
  const results = [];
  const rootNode: any = root;
  results.push(...Array.from(rootNode.querySelectorAll(selector)));
  const queue = [];
  const enqueueChildren = node => {
    if (node instanceof ShadowRoot) {
      queue.push(...Array.from(node.children));
      return;
    }
    if (node.shadowRoot) queue.push(node.shadowRoot);
    queue.push(...Array.from(node.children));
  };
  if (rootNode instanceof Document) queue.push(...Array.from(rootNode.documentElement.children));else if (rootNode instanceof HTMLElement) {
    if (rootNode.shadowRoot) queue.push(rootNode.shadowRoot);
    queue.push(...Array.from(rootNode.children));
  } else if (rootNode instanceof ShadowRoot) queue.push(...Array.from(rootNode.children));
  while (queue.length) {
    const current = queue.shift();
    results.push(...Array.from(current.querySelectorAll(selector)));
    enqueueChildren(current);
  }
  return Array.from(new Set(results));
}
export async function getFormSnapshot() {
  const snapshot = {};
  const formGroups = Array.from(document.querySelectorAll("adp-form-group[data-name]"));
  for (const formGroup of formGroups) {
    const labelElement = formGroup.querySelector("label.form-control-label");
    const rawLabel = labelElement?.querySelector(".valid-label")?.textContent?.replace(/\s+/g, " ")?.trim() || labelElement?.textContent?.replace(/\s+/g, " ")?.trim() || "";
    const label = cleanLabel(rawLabel);
    if (!label) continue;
    const checkbox = formGroup.querySelector("sdf-checkbox");
    if (checkbox) {
      snapshot[label] = checkbox.getAttribute("aria-checked") === "true" ? "Yes" : "No";
      continue;
    }
    const radioGroup = formGroup.querySelector("sdf-radio-group");
    if (radioGroup) {
      const radios = getAvailableSdfRadios(radioGroup);
      const checkedRadio = radios.find(radio => radio.getAttribute("aria-checked") === "true");
      snapshot[label] = checkedRadio ? getSdfRadioButtonText(checkedRadio) : "";
      continue;
    }
    const select = formGroup.querySelector<HTMLSelectElement>("sdf-select-simple");
    if (select) {
      const selectedItem = select.querySelector('sdf-select-item[aria-selected="true"]') || select.querySelector("sdf-select-item[selected]");
      snapshot[label] = selectedItem?.textContent?.replace(/\s+/g, " ")?.trim() || select.value || "";
      continue;
    }
    const phoneNumberInput = formGroup.querySelector("sdf-phone-number-input");
    if (phoneNumberInput) {
      const telInput = querySelectorDeep('input[type="tel"], input', phoneNumberInput);
      if (formGroup.getAttribute("data-name")?.toLowerCase() === "phone") {
        const countryCodeSelect = getPhoneCountryCodeSelect(phoneNumberInput);
        const selectedCountryItem = countryCodeSelect ? querySelectorDeep('sdf-select-item[aria-selected="true"], sdf-select-item[selected]', countryCodeSelect) : null;
        snapshot[PHONE_COUNTRY_CODE_LABEL] = selectedCountryItem?.getAttribute("aria-label")?.trim() || selectedCountryItem?.textContent?.replace(/\s+/g, " ").trim() || selectedCountryItem?.getAttribute("value")?.trim() || "";
      }
      snapshot[label] = telInput?.value || "";
      continue;
    }
    const nativeInput = formGroup.querySelector<HTMLInputElement | HTMLTextAreaElement>("input, textarea");
    if (nativeInput) {
      snapshot[label] = nativeInput.value || "";
      continue;
    }
    const sdfInput = formGroup.querySelector("sdf-input");
    if (sdfInput) {
      const innerInput = querySelectorDeep("input, textarea", sdfInput);
      snapshot[label] = innerInput?.value || "";
      continue;
    }
    const sdfTextarea = formGroup.querySelector("sdf-textarea");
    if (sdfTextarea) {
      const textareaInput = querySelectorDeep("textarea, input", sdfTextarea);
      snapshot[label] = textareaInput?.value || "";
      continue;
    }
    const datePicker = formGroup.querySelector<any>("sdf-date-picker");
    if (datePicker) {
      const dateInput = querySelectorDeep("input", datePicker);
      snapshot[label] = dateInput?.value || datePicker.value || "";
      continue;
    }
  }
  const radioGroups = Array.from(document.querySelectorAll('sdf-radio-group[role="radiogroup"]'));
  for (const standaloneRadioGroup of radioGroups) {
    if (standaloneRadioGroup.closest("adp-form-group[data-name]")) continue;
    const radioLabelElement = standaloneRadioGroup.querySelector(".sdf-form-control-wrapper--label");
    const radioLabel = cleanLabel(radioLabelElement?.textContent?.replace(/\s+/g, " ").trim() || standaloneRadioGroup.getAttribute("aria-label") || "");
    if (!radioLabel) continue;
    const standaloneRadios = getAvailableSdfRadios(standaloneRadioGroup);
    const checkedStandaloneRadio = standaloneRadios.find(radio => radio.getAttribute("aria-checked") === "true");
    const radioOptions = normalizeAdpMyJobsSdfRadioOptions(standaloneRadios.map(radio => getSdfRadioButtonText(radio)), standaloneRadios.length);
    const checkedIndex = checkedStandaloneRadio ? standaloneRadios.indexOf(checkedStandaloneRadio) : -1;
    snapshot[radioLabel] = checkedIndex >= 0 ? radioOptions[checkedIndex] || getSdfRadioButtonText(checkedStandaloneRadio) : "";
  }
  const prescreeningInputs = Array.from(document.querySelectorAll<HTMLInputElement>("#prescreeningForm sdf-textarea, #prescreeningForm sdf-input, #prescreeningForm textarea, #prescreeningForm input:not([type='hidden'])"));
  for (const prescreeningInput of prescreeningInputs) {
    if (prescreeningInput.closest("adp-form-group[data-name]") || prescreeningInput.closest("sdf-radio-group, sdf-select-simple")) continue;
    const prescreeningLabel = cleanLabel(getSdfControlLabel(prescreeningInput, {
      fallbackToPreviousDetails: true
    }));
    if (!prescreeningLabel) continue;
    const prescreeningInnerInput = querySelectorDeep("textarea, input", prescreeningInput);
    snapshot[prescreeningLabel] = prescreeningInnerInput?.value || prescreeningInput.value || "";
  }
  return snapshot;
}
