import { sendAutofillAnswerPairEvent } from "../autofill-answer-pair-tracking";
import { FIELD_TYPE } from "../../constants/core-enums";
import { PHONE_COUNTRY_CODE_DESCRIPTION, LOCAL_PHONE_DESCRIPTION, getCountryByIso2, resolveIso2FromCountryName, getDialCodeDigits, stripDialCodePrefix } from "../../core/phone-country-code/index";
import { getOrderedNodesSafe } from "../../core/xpath";
import adpWorkforcenowJson from "../../constants/site-rules/adp-workforcenow.json";
import { useUrlStore } from "../../store/url";
import { createAdpVsidRaceHelpers } from "../adp-shared/vsid-race";
import { normalizeAdpWorkforceNowPhoneLabel, getAdpWorkforceNowPhoneCountryCodeLabel } from "./answer";
import { PREFERRED_NAME_CHECKBOX_SELECTORS, SMS_CONSENT_CHECKBOX_SELECTORS, isAdpSmsConsentFallback, findAdpSmsConsent, getAdpSmsConsentLabel, getAdpSmsConsentCaption } from "./checkbox-selectors";
import { getSelectOptionsElement } from "./operations";
import { getAdpSalaryControls, readAdpSalaryCurrency } from "./salary";
import { getAdpDesiredSalaryGroups, readAdpSalaryCurrency as readAdpSalaryCurrencyFromSalaryControls } from "./salary-controls";
import { isAdpWfnDropdown, resolveAdpWfnDropdown, getAdpWfnDropdownLabel, getAdpWfnDropdownOptionLabels, readAdpWfnDropdownDisplay } from "./wfn-dropdown";
import { VSID_CONTAINER_SELECTOR } from "../../constants/sites/adp-workforcenow";
function isElementVisible(element) {
  if (!element || !element.isConnected || element instanceof HTMLInputElement && element.type === "hidden") return false;
  const checkVisibility = element.checkVisibility;
  if (typeof checkVisibility === "function") try {
    if (!checkVisibility.call(element, {
      checkVisibilityCSS: true
    })) return false;
  } catch {
    if (!checkVisibility.call(element)) return false;
  }
  let ancestor = element;
  while (ancestor) {
    if (ancestor.hasAttribute("hidden") || ancestor.getAttribute("aria-hidden") === "true") return false;
    const computedStyle = window.getComputedStyle(ancestor);
    if (computedStyle.display === "none" || computedStyle.visibility === "hidden") return false;
    ancestor = ancestor.parentElement;
  }
  if (typeof element.getClientRects === "function") {
    const clientRects = element.getClientRects();
    if (clientRects.length === 0) return false;
  }
  return true;
}
function isRuleVisible(rule) {
  const typedRule = rule;
  switch (rule.type) {
    case FIELD_TYPE.TEXT:
    case FIELD_TYPE.SEARCH:
    case FIELD_TYPE.DATE:
    case FIELD_TYPE.SELECT:
      return isElementVisible(typedRule.$input ?? null);
    case FIELD_TYPE.CHECKBOX:
      if (!typedRule.$checkboxs?.length) return false;
      return typedRule.$checkboxs.some(checkbox => isElementVisible(checkbox));
    case FIELD_TYPE.RADIOGROUP:
      return isElementVisible(typedRule.$radioParent ?? null) || isElementVisible(typedRule.$input ?? null);
    case FIELD_TYPE.RADIO:
    case FIELD_TYPE.LISTBOX:
    case FIELD_TYPE.MULTI_SELECT:
      return isElementVisible(typedRule.$input ?? null);
    default:
      return true;
  }
}
const DEFAULT_LABEL_SELECTOR = adpWorkforcenowJson.selectorTables.MDF_LABEL_CSS[0];
export async function getRules(labelSelector = DEFAULT_LABEL_SELECTOR) {
  const rules = [];
  rules.push(...extractGuestLoginFormRules());
  const fieldContainers = getOrderedNodesSafe('.//div[contains(@class, "mdf-validated-field")]');
  for (const fieldContainer of fieldContainers) {
    if (!isElementVisible(fieldContainer)) continue;
    const fieldRule = await extractFieldRule(fieldContainer, labelSelector);
    if (fieldRule) rules.push(fieldRule);
  }
  rules.push(...extractPersonalCheckboxRules());
  const phoneRules = await extractPhoneRules();
  rules.push(...phoneRules);
  const questionRules = await extractQuestionRules();
  rules.push(...questionRules);
  const vsidRules = await extractVsidRules();
  rules.push(...vsidRules);
  const selfAttestationRules = await extractSelfAttestationRules();
  rules.push(...selfAttestationRules);
  return rules.filter(isRuleVisible);
}
async function extractSelfAttestationRules() {
  const rules = [];
  const attestationContainer = document.querySelector(".self-review-attestation");
  if (attestationContainer) {
    const attestationCheckbox = attestationContainer.querySelector('input[type="checkbox"]');
    if (attestationCheckbox) {
      const checkboxLabel = attestationContainer.querySelector(".self-review-signature-checkbox label, label");
      const attestationLabel = attestationContainer.querySelector("h3")?.textContent?.trim() || "Self Attestation";
      const optionLabel = checkboxLabel?.textContent?.trim() || "Yes, I agree to sign electronically.";
      const isRequired = attestationCheckbox.getAttribute("aria-required") === "true" || attestationCheckbox.hasAttribute("required") || !!attestationContainer.querySelector(".self-review-signature-required");
      // 2026-12-09 (TailorIT, engine/README.md "Changes since v4.0"): the box is answered now (index.ts getAnswerRules),
      // so it carries what the person attests, the page's message, by which the worker's consent rules decide it (an
      // employer's "I did not use AI" stays unticked in a run that used AI).
      const attestationMessage = readAttestationMessage(attestationContainer.querySelector(".self-review-content-attestationMessage"));
      rules.push({
        type: FIELD_TYPE.CHECKBOX,
        label: attestationLabel,
        required: isRequired,
        $label: checkboxLabel || attestationCheckbox,
        $checkboxs: [attestationCheckbox],
        options: [optionLabel],
        ...(attestationMessage ? {
          description: attestationMessage
        } : {})
      });
    }
  }
  const signatureInput = document.getElementById("electronicSignature") as HTMLInputElement;
  if (signatureInput && !signatureInput.disabled) {
    let signatureLabel = null;
    const signatureLabelContainer = signatureInput.closest(".self-review-signature-label");
    if (signatureLabelContainer) signatureLabel = signatureLabelContainer.querySelector("label");
    const signatureLabelText = signatureLabel?.textContent?.trim() || signatureInput.getAttribute("aria-label") || "Please type your full name.";
    const isSignatureRequired = signatureInput.getAttribute("aria-required") === "true" || signatureInput.hasAttribute("required") || !!signatureLabel?.classList.contains("required");
    rules.push({
      type: FIELD_TYPE.TEXT,
      label: signatureLabelText,
      required: isSignatureRequired,
      $label: signatureLabel || signatureInput,
      $input: signatureInput
    });
  }
  return rules;
}
/** The self-attestation's message as one line of text (its paragraphs are <br>s), at most the 2000 characters the
 *  worker reads of a description; '' where the page draws none. */
function readAttestationMessage(messageElement) {
  if (!messageElement) return "";
  const messageClone = messageElement.cloneNode(true);
  messageClone.querySelectorAll("br").forEach(lineBreak => lineBreak.replaceWith(" "));
  return (messageClone.textContent || "").replace(/\s+/g, " ").trim().slice(0, 2000);
}
async function extractFieldRule(fieldContainer, labelSelector) {
  const labelElement = fieldContainer.querySelector(labelSelector);
  if (!labelElement) return null;
  const labelText = labelElement.textContent?.trim() || "";
  if (!labelText) return null;
  const requiredness = getFieldRequiredness(fieldContainer, labelElement);
  const required = requiredness.required;
  console.info("[AdpWorkforceNowRequiredDebug] normal-field-requiredness", JSON.stringify({
    label: getFieldLabelText(fieldContainer, labelElement),
    required,
    signals: requiredness.signals
  }));
  const extractors = [() => extractCheckboxRule(fieldContainer, labelElement, required), () => extractRadioGroupRule(fieldContainer, labelElement, required), () => extractSelectRule(fieldContainer, labelElement, required), () => extractTextRule(fieldContainer, labelElement, required)];
  for (const extractor of extractors) {
    const rule = await extractor();
    if (rule) return rule;
  }
  return null;
}
function getFieldRequiredness(fieldContainer, labelElement) {
  const signals = [];
  if (labelElement.classList.contains("mdf-required-indicator")) signals.push("label-mdf-required-indicator");
  if (labelElement.classList.contains("required-indicator")) signals.push("label-required-indicator");
  if (labelElement.querySelector(".mdf-required-indicator")) signals.push("label-child-mdf-required-indicator");
  if (labelElement.querySelector(".required-indicator")) signals.push("label-child-required-indicator");
  try {
    const afterContent = window.getComputedStyle(labelElement, "::after").content;
    if (afterContent?.includes("*")) signals.push("label-after-asterisk");
  } catch {}
  for (const control of fieldContainer.querySelectorAll('input, select, textarea, [role="combobox"], wfn-dropdown-list')) {
    if (control.hasAttribute("required")) signals.push("control-required");
    if (control.getAttribute("aria-required") === "true") signals.push("control-aria-required");
  }
  const wfnDropdown = fieldContainer.querySelector("wfn-dropdown-list");
  if (wfnDropdown?.hasAttribute("required") && wfnDropdown.getAttribute("required") !== "false") signals.push("wfn-dropdown-required");
  return {
    required: signals.length > 0,
    signals
  };
}
function extractTextRule(fieldContainer, labelElement, required) {
  let input = null;
  const forId = labelElement.getAttribute("for");
  if (forId) input = document.getElementById(forId);
  if (!input) {
    const candidateInputs = fieldContainer.querySelectorAll('input.vdl-textbox, input[type="text"], input[type="email"], input[type="tel"]');
    for (const candidate of candidateInputs) if (!candidate.disabled && !candidate.readOnly && candidate.getAttribute("aria-readonly") !== "true" && candidate.getAttribute("data-testid") !== "phone-input" && candidate.type !== "checkbox" && candidate.type !== "radio" && candidate.getAttribute("role") !== "combobox") {
      input = candidate;
      break;
    }
  }
  if (!input || isAdpWfnDropdown(input) || input.disabled || input.readOnly || input.getAttribute("aria-readonly") === "true" || input.type === "checkbox" || input.type === "radio" || input.type === "file" || input.getAttribute("data-testid") === "phone-input") return null;
  const label = getFieldLabelText(fieldContainer, labelElement);
  return {
    type: FIELD_TYPE.TEXT,
    label,
    required,
    $label: labelElement,
    $input: input
  };
}
function normalizeLabelText(text) {
  return (text || "").replace(/\*+/g, "").replace(/\s+/g, " ").trim();
}
function getLabelText(labelElement) {
  if (!labelElement) return "";
  const labelClone = labelElement.cloneNode(true);
  labelClone.querySelectorAll(".mdf-required-indicator, .required-indicator").forEach(indicator => indicator.remove());
  return normalizeLabelText(labelClone.textContent);
}
function getFieldLabelText(fieldContainer, labelElement) {
  const labelText = getLabelText(labelElement);
  if (!labelElement.classList.contains("mdf-label-error")) return labelText;
  const forId = labelElement.getAttribute("for");
  const control = forId ? document.getElementById(forId) : null;
  if (!control || control.closest(".mdf-validated-field") !== fieldContainer) return labelText;
  const validationMessage = normalizeLabelText(control.getAttribute("validationmessage"));
  const validationSuffix = validationMessage ? ` ${validationMessage}` : "";
  return validationSuffix && labelText.endsWith(validationSuffix) && labelText.slice(0, -validationSuffix.length).trim() || labelText;
}
function escapeCssIdentifier(identifier) {
  const cssApi = window.CSS;
  return cssApi?.escape ? cssApi.escape(identifier) : identifier.replace(/["\\]/g, "\\$&");
}
function findLabelByText(root, text) {
  const normalizedText = normalizeLabelText(text).toLowerCase();
  return normalizedText ? Array.from(root.querySelectorAll("label, .sdf-label, .input-label")).find(label => normalizeLabelText(label.textContent).toLowerCase() === normalizedText) ?? null : null;
}
function findLabelForInput(input, root = document) {
  const inputId = input.getAttribute("id");
  if (inputId) {
    const labelByFor = root.querySelector(`label[for="${escapeCssIdentifier(inputId)}"]`);
    if (labelByFor) return labelByFor;
  }
  const labelledBy = input.getAttribute("aria-labelledby");
  if (labelledBy) for (const labelId of labelledBy.split(/\s+/).filter(Boolean)) {
    const labelledByElement = root.querySelector(`#${escapeCssIdentifier(labelId)}`);
    if (labelledByElement) return labelledByElement;
  }
  const fieldWrapper = input.closest(".vdl-field, .mdf-validated-field, .rrui__input, .form-group, .field-container, [role='group']");
  const wrapperLabel = fieldWrapper?.querySelector("label, .sdf-label, .input-label");
  if (wrapperLabel) return wrapperLabel;
  const ariaLabel = input.getAttribute("aria-label");
  return ariaLabel ? findLabelByText(root, ariaLabel) : null;
}
function isInputRequired(input, labelElement) {
  return input.hasAttribute("required") || input.getAttribute("aria-required") === "true" || !!labelElement?.querySelector(".mdf-required-indicator, .required-indicator") || !!labelElement?.classList.contains("required-indicator");
}
function isFillableTextInput(input) {
  return !input.disabled && !input.readOnly && input.getAttribute("aria-readonly") !== "true" && input.getAttribute("data-testid") !== "phone-input" && input.getAttribute("role") !== "combobox" && ["", "text", "email", "tel", "url", "number"].includes(input.getAttribute("type") || input.type || "");
}
function getSelectOptionLabels(select) {
  return Array.from(select.options).map(option => option.textContent?.trim() || option.value.trim()).filter(optionLabel => optionLabel.length > 0);
}
export function extractGuestLoginFormRules(root = document) {
  const rules = [];
  const seenInputs = new WeakSet();
  const seenCountrySelects = new WeakSet();
  const loginContainers = Array.from(root.querySelectorAll(".login-form-container"));
  for (const loginContainer of loginContainers) {
    for (const inputNode of Array.from(loginContainer.querySelectorAll("input"))) {
      const input = inputNode;
      if (!isFillableTextInput(input) || seenInputs.has(input) || !isElementVisible(input)) continue;
      const labelElement = findLabelForInput(input, root);
      const label = getLabelText(labelElement) || normalizeLabelText(input.getAttribute("aria-label")) || normalizeLabelText(input.getAttribute("placeholder")) || normalizeLabelText(input.getAttribute("name")) || normalizeLabelText(input.id);
      if (label) {
        seenInputs.add(input);
        rules.push({
          type: FIELD_TYPE.TEXT,
          label,
          required: isInputRequired(input, labelElement),
          $label: labelElement || input,
          $input: input
        });
      }
    }
    const phoneInput = loginContainer.querySelector<HTMLInputElement>('input[data-testid="phone-input"]');
    if (phoneInput && !phoneInput.disabled && !seenInputs.has(phoneInput) && isElementVisible(phoneInput)) {
      const phoneLabelElement = findLabelForInput(phoneInput, root);
      const rawPhoneLabel = getLabelText(phoneLabelElement) || normalizeLabelText(phoneInput.getAttribute("aria-label")) || "Mobile Number";
      const phoneLabel = normalizeAdpWorkforceNowPhoneLabel(rawPhoneLabel);
      seenInputs.add(phoneInput);
      const phoneGroup = (phoneLabelElement ? findPhoneGroup(phoneLabelElement) : null) || phoneInput.closest('[role="group"]') || loginContainer;
      const countrySelect = phoneGroup.querySelector('select[name="phoneCountry"]');
      if (countrySelect?.isConnected && !countrySelect.disabled && !seenCountrySelects.has(countrySelect)) {
        seenCountrySelects.add(countrySelect);
        const countryLabel = getAdpWorkforceNowPhoneCountryCodeLabel(phoneLabel) || `${phoneLabel} Country`;
        rules.push({
          type: FIELD_TYPE.SELECT,
          label: countryLabel,
          required: isInputRequired(countrySelect, phoneLabelElement),
          $label: phoneLabelElement || countrySelect,
          $input: countrySelect,
          options: getSelectOptionLabels(countrySelect),
          description: PHONE_COUNTRY_CODE_DESCRIPTION
        });
      }
      rules.push({
        type: FIELD_TYPE.TEXT,
        label: phoneLabel,
        required: isInputRequired(phoneInput, phoneLabelElement),
        $label: phoneLabelElement || phoneInput,
        $input: phoneInput,
        description: LOCAL_PHONE_DESCRIPTION
      });
    }
  }
  return rules;
}
function resolveFieldControl(fieldContainer, labelElement) {
  const wfnDropdown = resolveAdpWfnDropdown(fieldContainer, labelElement);
  if (wfnDropdown) return wfnDropdown;
  const findComboboxByLabelledBy = () => {
    const labelId = labelElement.getAttribute("id");
    if (!labelId) return null;
    for (const comboboxCandidate of fieldContainer.querySelectorAll('[role="combobox"]')) {
      const labelledByIds = (comboboxCandidate.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean);
      if (labelledByIds.includes(labelId)) return comboboxCandidate;
    }
    return null;
  };
  const forId = labelElement.getAttribute("for");
  if (forId) {
    const control = document.getElementById(forId);
    if (control) {
      if (isPlainTextInput(control)) {
        const combobox = findComboboxByLabelledBy() || fieldContainer.querySelector('[role="combobox"]');
        if (combobox) return combobox;
      }
      return control;
    }
  }
  const labelledCombobox = findComboboxByLabelledBy();
  return labelledCombobox || fieldContainer.querySelector('[role="combobox"]');
}
function isPlainTextInput(element) {
  if (element.tagName !== "INPUT") return false;
  const inputType = element.type;
  return ["text", "email", "tel", "url", "search", "number", "password"].includes(inputType) && element.getAttribute("role") !== "combobox";
}
function getOptionText(optionElement) {
  const optionContent = optionElement.querySelector(".flex.justify-between");
  if (optionContent) {
    const contentClone = optionContent.cloneNode(true);
    contentClone.querySelectorAll("sdf-icon, svg, i").forEach(icon => icon.remove());
    return contentClone.textContent?.trim() || "";
  }
  const optionClone = optionElement.cloneNode(true);
  optionClone.querySelectorAll("sdf-icon, svg, i").forEach(iconNode => iconNode.remove());
  return optionClone.textContent?.trim() || "";
}
function normalizeQuestionLabel(label) {
  return label.replace(/\*+/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function isDesiredSalaryLabel(label) {
  return /\bdesired salary\b/.test(normalizeQuestionLabel(label));
}
export function getAdpQuestionTextFieldType(label) {
  const normalizedLabel = normalizeQuestionLabel(label);
  return /\b(salary|compensation|pay)\b/.test(normalizedLabel) ? /\b(range|minimum and maximum|min and max)\b/.test(normalizedLabel) ? FIELD_TYPE.TEXT : FIELD_TYPE.NUMBER : FIELD_TYPE.TEXT;
}
export function isAdpSalaryCurrencySelectLabel(label) {
  return normalizeQuestionLabel(label) === "select currency type";
}
async function extractSelectRule(fieldContainer, labelElement, required) {
  const label = labelElement.textContent?.replace("*", "").trim() || "";
  const lowerLabel = label.toLowerCase();
  const wfnDropdown = resolveAdpWfnDropdown(fieldContainer, labelElement);
  if (wfnDropdown) return {
    type: FIELD_TYPE.SELECT,
    label: getAdpWfnDropdownLabel(wfnDropdown, labelElement),
    required,
    $label: labelElement,
    $input: wfnDropdown,
    options: getAdpWfnDropdownOptionLabels(wfnDropdown)
  };
  if (lowerLabel === "country") {
    const countryControl = resolveFieldControl(fieldContainer, labelElement) || fieldContainer.querySelector('[role="combobox"]');
    if (!countryControl) return null;
    let countryOptions = [];
    if (countryControl.tagName === "SELECT") countryOptions = Array.from(countryControl.options).map(countryOption => countryOption.textContent?.trim() || "").filter(countryOptionLabel => countryOptionLabel.length > 0);else if (countryControl.getAttribute("role") === "combobox") {
      const countryOptionElements = await getSelectOptionsElement(countryControl, true);
      countryOptions = (countryOptionElements || []).map(getOptionText).filter(countryOptionText => countryOptionText.length > 0);
    }
    return {
      type: FIELD_TYPE.SELECT,
      label: "Country",
      required,
      $label: labelElement,
      $input: countryControl,
      options: countryOptions
    };
  }
  const control = resolveFieldControl(fieldContainer, labelElement);
  if (control && isPlainTextInput(control)) return null;
  if (!control) {
    const fallbackSelect = fieldContainer.querySelector('select:not([name="phoneCountry"])');
    if (fallbackSelect) {
      const fallbackOptions = Array.from(fallbackSelect.options).map(fallbackOption => fallbackOption.textContent?.trim() || "").filter(fallbackOptionLabel => fallbackOptionLabel.length > 0);
      if (fallbackOptions.length > 0) return {
        type: FIELD_TYPE.SELECT,
        label,
        required,
        $label: labelElement,
        $input: fallbackSelect,
        options: fallbackOptions
      };
    }
    return null;
  }
  if (control.tagName === "SELECT") {
    const select = control;
    const selectOptions = Array.from(select.options).map(selectOption => selectOption.textContent?.trim() || "").filter(selectOptionLabel => selectOptionLabel.length > 0);
    return selectOptions.length > 0 ? {
      type: FIELD_TYPE.SELECT,
      label,
      required,
      $label: labelElement,
      $input: select,
      options: selectOptions
    } : null;
  }
  if (control.getAttribute("role") === "combobox") {
    const comboboxOptionElements = await getSelectOptionsElement(control);
    const comboboxOptions = (comboboxOptionElements || []).map(getOptionText).filter(comboboxOptionText => comboboxOptionText.length > 0);
    return {
      type: FIELD_TYPE.SELECT,
      label,
      required,
      $label: labelElement,
      $input: control,
      options: comboboxOptions
    };
  }
  return null;
}
function extractCheckboxRule(_fieldContainer, labelElement, _required) {
  const forId = labelElement.getAttribute("for");
  if (!forId) return null;
  const checkbox = document.getElementById(forId) as HTMLInputElement;
  if (!checkbox || checkbox.type !== "checkbox") return null;
  const checkboxWrapper = checkbox.closest(".vdl-checkbox");
  if (!checkboxWrapper) return null;
  const checkboxLabel = checkboxWrapper.querySelector("label");
  if (!checkboxLabel) return null;
  const label = checkboxLabel.textContent?.trim() || labelElement.textContent?.replace("*", "").trim() || "";
  return {
    type: FIELD_TYPE.CHECKBOX,
    label,
    required: false,
    $label: checkboxLabel,
    $checkboxs: [checkbox],
    options: [label]
  };
}
function findPhoneGroup(labelElement) {
  const group = labelElement.closest('[role="group"]');
  return group || labelElement.closest(".mdf-validated-field")?.querySelector('[role="group"]') || null;
}
export function isAdpWorkforceNowManualPersonalCheckboxRule(rule) {
  if (rule.type !== FIELD_TYPE.CHECKBOX) return false;
  const checkboxes = rule.$checkboxs;
  const checkbox = checkboxes?.length === 1 ? checkboxes[0] : undefined;
  return checkbox instanceof HTMLInputElement && (checkbox.matches(PREFERRED_NAME_CHECKBOX_SELECTORS.join(", ")) || !rule.required && !checkbox.required && checkbox.getAttribute("aria-required") !== "true" && (checkbox.matches(SMS_CONSENT_CHECKBOX_SELECTORS.join(", ")) || isAdpSmsConsentFallback(checkbox)));
}
export function isAdpWorkforceNowSelfAttestationRule(rule) {
  if (rule.type === FIELD_TYPE.TEXT) return rule.$input?.id === "electronicSignature";
  if (rule.type !== FIELD_TYPE.CHECKBOX) return false;
  const checkboxes = rule.$checkboxs;
  return checkboxes?.length === 1 && !!checkboxes[0].closest(".self-review-attestation");
}
function extractPersonalCheckboxRules() {
  const rules = [];
  const searchRoots = [];
  const personalStepContainer = document.querySelector(".personal-step-container");
  if (personalStepContainer) searchRoots.push(personalStepContainer);
  searchRoots.push(document);
  const findFirstMatch = selectors => {
    for (const searchRoot of searchRoots) for (const selector of selectors) {
      const match = searchRoot.querySelector(selector);
      if (match?.isConnected) return match;
    }
    return null;
  };
  const preferredNameCheckbox = findFirstMatch(PREFERRED_NAME_CHECKBOX_SELECTORS);
  if (preferredNameCheckbox) {
    const checkboxWrapper = preferredNameCheckbox.closest(".vdl-checkbox");
    const row = preferredNameCheckbox.closest(".flex.flex-row") || preferredNameCheckbox.closest('[class*="flex-row"]');
    const captionSpan = row?.querySelector("span");
    const optionLabel = captionSpan?.textContent?.trim() || preferredNameCheckbox.getAttribute("aria-label") || checkboxWrapper?.getAttribute("aria-label") || "I have a preferred or chosen name";
    rules.push({
      type: FIELD_TYPE.CHECKBOX,
      label: "Preferred or chosen name",
      required: preferredNameCheckbox.getAttribute("aria-required") === "true",
      $label: captionSpan || checkboxWrapper || preferredNameCheckbox,
      $checkboxs: [preferredNameCheckbox],
      options: [optionLabel]
    });
  }
  const smsConsentCheckbox = findAdpSmsConsent(document);
  if (smsConsentCheckbox) {
    const smsCheckboxWrapper = smsConsentCheckbox.closest(".vdl-checkbox");
    const smsConsentLabel = getAdpSmsConsentLabel(smsConsentCheckbox);
    const smsConsentCaption = getAdpSmsConsentCaption(smsConsentCheckbox) || "(Optional) I would like to receive text messages to this number about my job application.";
    rules.push({
      type: FIELD_TYPE.CHECKBOX,
      label: "Text message notifications (optional)",
      required: smsConsentCheckbox.getAttribute("aria-required") === "true",
      $label: smsConsentLabel || smsCheckboxWrapper || smsConsentCheckbox,
      $checkboxs: [smsConsentCheckbox],
      options: [smsConsentCaption]
    });
  }
  return rules;
}
async function extractPhoneRules() {
  const rules = [];
  const seenPhoneInputs = new WeakSet();
  const seenCountrySelects = new WeakSet();
  const phoneLabels = getOrderedNodesSafe('.//label[@id and (contains(@id, "validated_label_mobile") or contains(@id, "validated_label_home"))]');
  for (const phoneLabelElement of phoneLabels) {
    const phoneLabel = normalizeAdpWorkforceNowPhoneLabel(phoneLabelElement.textContent);
    if (!phoneLabel) continue;
    const required = phoneLabelElement.querySelector(".mdf-required-indicator") !== null;
    const phoneGroup = findPhoneGroup(phoneLabelElement);
    if (!phoneGroup) continue;
    const countrySelect = phoneGroup.querySelector('select[name="phoneCountry"]');
    if (countrySelect && !seenCountrySelects.has(countrySelect)) {
      seenCountrySelects.add(countrySelect);
      const countryOptions = Array.from(countrySelect.options).map(option => option.textContent?.trim() || "").filter(optionLabel => optionLabel.length > 0);
      const countryLabel = getAdpWorkforceNowPhoneCountryCodeLabel(phoneLabel) || `${phoneLabel} Country`;
      rules.push({
        type: FIELD_TYPE.SELECT,
        label: countryLabel,
        required,
        $label: phoneLabelElement,
        $input: countrySelect,
        options: countryOptions,
        description: PHONE_COUNTRY_CODE_DESCRIPTION
      });
    }
    const phoneInput = phoneGroup.querySelector('input[data-testid="phone-input"]');
    if (!(!phoneInput || phoneInput.disabled || seenPhoneInputs.has(phoneInput))) {
      seenPhoneInputs.add(phoneInput);
      rules.push({
        type: FIELD_TYPE.TEXT,
        label: phoneLabel,
        required,
        $label: phoneLabelElement,
        $input: phoneInput,
        description: LOCAL_PHONE_DESCRIPTION
      });
    }
  }
  return rules;
}
async function extractRadioGroupRule(fieldContainer, labelElement, required) {
  const radioGroup = fieldContainer.querySelector("sdf-radio-group");
  if (!radioGroup) return null;
  const radioButtons = Array.from(radioGroup.querySelectorAll("sdf-radio-button"));
  if (radioButtons.length === 0) return null;
  const options = [];
  const optionButtons = [];
  for (const radioButton of radioButtons) {
    const buttonLabel = radioButton.getAttribute("label");
    const buttonValue = radioButton.getAttribute("value");
    if (buttonLabel) {
      options.push(buttonLabel);
      optionButtons.push(radioButton);
    } else if (buttonValue) {
      options.push(buttonValue);
      optionButtons.push(radioButton);
    }
  }
  if (options.length === 0) return null;
  const label = labelElement.textContent?.replace("*", "").trim() || "";
  const firstRadioInput = radioButtons[0]?.querySelector("input[type='radio']");
  const input = firstRadioInput || radioButtons[0];
  return {
    type: FIELD_TYPE.RADIOGROUP,
    label,
    required,
    $label: labelElement,
    $input: input,
    $radioParent: radioGroup,
    options
  };
}
async function extractSalaryRules(questionContainer) {
  const salaryControls = getAdpSalaryControls(questionContainer);
  if (!salaryControls) return null;
  const currencyControl = salaryControls.currency.shadowRoot?.querySelector('[role="combobox"], input, button') || salaryControls.currency.querySelector("input, .MDFSelectBox__control") || salaryControls.currency;
  const currencyOptionElements = await getSelectOptionsElement(currencyControl);
  // 2026-12-09 (TailorIT, engine/README.md "Changes since v4.0"; the owner: "currency type is not applied automatically
  // on adp ... fix it too"): the block's pay basis is a field the worker answers (salary.ts getAdpSalaryControls), and
  // the block is filled in the order ADP checks it: the pay basis, the currency, then the amount, which ADP refuses
  // while no currency is chosen (its emptyCurrencyField).
  const firstBasisButton = salaryControls.basis?.querySelector("sdf-radio-button");
  const basisRules = salaryControls.basis ? [{
    type: FIELD_TYPE.RADIOGROUP,
    label: salaryControls.basisLabel,
    required: salaryControls.required,
    $label: salaryControls.label,
    $input: firstBasisButton?.querySelector("input[type='radio']") || firstBasisButton,
    $radioParent: salaryControls.basis,
    options: salaryControls.basisOptions
  }] : [];
  return [...basisRules, {
    type: FIELD_TYPE.SELECT,
    label: salaryControls.currencyLabel,
    required: salaryControls.required || salaryControls.currency.hasAttribute("required") || salaryControls.currency.getAttribute("aria-required") === "true",
    $label: salaryControls.label,
    $input: salaryControls.currency,
    options: (currencyOptionElements || []).map(getOptionText).filter(Boolean)
  }, {
    type: getAdpQuestionTextFieldType(salaryControls.amountLabel),
    label: salaryControls.amountLabel,
    required: salaryControls.required,
    $label: salaryControls.label,
    $input: salaryControls.amount
  }];
}
async function extractQuestionRules() {
  const rules = [];
  const questionsContainer = document.querySelector(".quesitions-container, .qContainerRowsWhite");
  if (!questionsContainer) return rules;
  const questionNodes = getOrderedNodesSafe('.//div[contains(@class, "qMainDiv")]', questionsContainer);
  for (const questionNode of questionNodes) {
    if (questionNode.classList.contains("additional-question") && getAdpSalaryControls(questionNode)) continue;
    const salaryRules = await extractSalaryRules(questionNode);
    if (salaryRules) {
      rules.push(...salaryRules);
      continue;
    }
    const questionLabel = questionNode.querySelector(".question-label-container label.qLabel");
    if (!questionLabel) continue;
    const labelText = questionLabel.textContent?.trim() || "";
    if (!labelText) continue;
    const required = questionLabel.querySelector(".mdf-required-indicator") !== null;
    labelText.replace("*", "").trim();
    const forId = questionLabel.getAttribute("for");
    if (!forId) continue;
    const extractors = [() => extractQuestionRadioRule(questionNode, questionLabel, required), () => extractQuestionSelectRule(questionNode, questionLabel, forId, required), () => extractQuestionTextRule(questionNode, questionLabel, forId, required)];
    for (const extractor of extractors) {
      const rule = await extractor();
      if (rule) {
        rules.push(rule);
        break;
      }
    }
  }
  const additionalQuestionNodes = getOrderedNodesSafe('.//div[contains(@class, "additional-question")]', questionsContainer);
  for (const additionalQuestion of additionalQuestionNodes) {
    const additionalSalaryRules = await extractSalaryRules(additionalQuestion);
    if (additionalSalaryRules) {
      rules.push(...additionalSalaryRules);
      continue;
    }
    const radioGroup = additionalQuestion.querySelector("sdf-radio-group");
    if (radioGroup) {
      const radioLabelElement = additionalQuestion.querySelector(".question-label-container, .qLabel, span.qLabel");
      if (radioLabelElement) {
        const radioLabel = radioLabelElement.textContent?.trim() || "";
        const radioButtons = Array.from(radioGroup.querySelectorAll("sdf-radio-button"));
        const radioOptions = [];
        for (const radioButton of radioButtons) {
          const buttonLabel = radioButton.getAttribute("label");
          const buttonValue = radioButton.getAttribute("value");
          if (buttonLabel) radioOptions.push(buttonLabel);else if (buttonValue) radioOptions.push(buttonValue);
        }
        if (radioOptions.length > 0 && !isDesiredSalaryLabel(radioLabel)) {
          const firstRadioInput = radioButtons[0]?.querySelector("input[type='radio']");
          const radioInput = firstRadioInput || radioButtons[0];
          rules.push({
            type: FIELD_TYPE.RADIOGROUP,
            label: radioLabel,
            required: false,
            $label: radioLabelElement,
            $input: radioInput,
            $radioParent: radioGroup,
            options: radioOptions
          });
        }
      }
    }
    const primaryLabelElement = additionalQuestion.querySelector(".question-label-container, .qLabel, span.qLabel");
    const primaryLabel = getLabelText(primaryLabelElement);
    const isPrimaryRequired = !!primaryLabelElement?.classList.contains("required");
    const secondaryLabelElement = additionalQuestion.querySelector("label");
    const secondaryLabel = getLabelText(secondaryLabelElement);
    const isSecondaryRequired = !!secondaryLabelElement?.classList.contains("required");
    const radioButtonsByParent = new Map();
    for (const wfnRadioButton of Array.from(additionalQuestion.querySelectorAll("wfn-radio-button"))) {
      const radioParent = wfnRadioButton.parentElement;
      radioButtonsByParent.set(radioParent, [...(radioButtonsByParent.get(radioParent) || []), wfnRadioButton]);
    }
    Array.from(radioButtonsByParent.entries()).forEach(([groupParent, groupButtons], groupIndex) => {
      const groupLabel = groupIndex === 0 ? primaryLabel : secondaryLabel;
      const groupOptions = groupButtons.map(groupButton => groupButton.getAttribute("value") || groupButton.textContent?.trim() || "").filter(Boolean);
      if (groupLabel && groupOptions.length !== 0) rules.push({
        type: FIELD_TYPE.RADIOGROUP,
        label: groupLabel,
        required: groupIndex === 0 ? isPrimaryRequired : isSecondaryRequired,
        $label: groupIndex === 0 ? primaryLabelElement : secondaryLabelElement,
        $input: groupButtons[0],
        $radioParent: groupParent,
        options: groupOptions
      });
    });
    const textInputs = additionalQuestion.querySelectorAll('input[type="text"]:not([data-testid="phone-input"])');
    for (const textInputNode of textInputs) {
      const textInput = textInputNode;
      if (textInput.disabled) continue;
      const ariaLabel = textInput.getAttribute("aria-label");
      const isDesiredSalary = isDesiredSalaryLabel(primaryLabel);
      const detailsLabel = isDesiredSalary || ariaLabel || !secondaryLabel ? "" : `${secondaryLabel} (details)`;
      const textLabel = (isDesiredSalary ? primaryLabel : ariaLabel) || detailsLabel || textInput.id || "";
      if (textLabel) rules.push({
        type: getAdpQuestionTextFieldType(textLabel),
        label: textLabel,
        required: textInput.getAttribute("aria-required") === "true" || (detailsLabel ? isSecondaryRequired : isPrimaryRequired),
        $label: textInput,
        $input: textInput
      });
    }
    const selectSimple = additionalQuestion.querySelector("sdf-select-simple");
    if (selectSimple) {
      const selectAriaLabel = selectSimple.getAttribute("aria-label");
      const selectLabel = selectAriaLabel || "";
      if (selectLabel) {
        if (isAdpSalaryCurrencySelectLabel(selectLabel)) continue;
        let selectInput = selectSimple.querySelector("input");
        if (!selectInput) selectInput = selectSimple.querySelector(".MDFSelectBox__control");
        const selectControl = selectInput || selectSimple;
        const selectOptionElements = await getSelectOptionsElement(selectControl);
        if (selectOptionElements && selectOptionElements.length > 0) {
          const selectOptions = selectOptionElements.map(getOptionText).filter(optionText => optionText.length > 0);
          rules.push({
            type: FIELD_TYPE.SELECT,
            label: selectLabel,
            required: selectSimple.getAttribute("required") === "true",
            $label: selectSimple,
            $input: selectSimple,
            options: selectOptions
          });
        } else rules.push({
          type: FIELD_TYPE.SELECT,
          label: selectLabel,
          required: selectSimple.getAttribute("required") === "true",
          $label: selectSimple,
          $input: selectSimple,
          options: []
        });
      }
    }
    const textarea = additionalQuestion.querySelector("textarea");
    if (textarea && !textarea.disabled) {
      const textareaAriaLabel = textarea.getAttribute("aria-label");
      const textareaLabel = textareaAriaLabel || "";
      if (textareaLabel) rules.push({
        type: FIELD_TYPE.TEXT,
        label: textareaLabel,
        required: false,
        $label: textarea,
        $input: textarea
      });
    }
  }
  return rules;
}
async function extractQuestionRadioRule(questionNode, labelElement, required) {
  const radioGroup = questionNode.querySelector("sdf-radio-group");
  if (!radioGroup) return null;
  const radioButtons = Array.from(radioGroup.querySelectorAll("sdf-radio-button"));
  if (radioButtons.length === 0) return null;
  const options = [];
  const optionButtons = [];
  for (const radioButton of radioButtons) {
    const buttonLabel = radioButton.getAttribute("label");
    const buttonValue = radioButton.getAttribute("value");
    if (buttonLabel) {
      options.push(buttonLabel);
      optionButtons.push(radioButton);
    } else if (buttonValue) {
      options.push(buttonValue);
      optionButtons.push(radioButton);
    }
  }
  if (options.length === 0) return null;
  const label = labelElement.textContent?.replace("*", "").trim() || "";
  const firstRadioInput = radioButtons[0]?.querySelector("input[type='radio']");
  const input = firstRadioInput || radioButtons[0];
  return {
    type: FIELD_TYPE.RADIOGROUP,
    label,
    required,
    $label: labelElement,
    $input: input,
    $radioParent: radioGroup,
    options
  };
}
async function extractQuestionSelectRule(questionNode, labelElement, forId, required) {
  let control = document.getElementById(forId);
  if (!control) {
    const combobox = questionNode.querySelector('[role="combobox"]');
    const expandButton = questionNode.querySelector('[role="button"][aria-expanded]');
    const selectSimple = questionNode.querySelector("sdf-select-simple");
    if (combobox) control = combobox;else if (expandButton) control = expandButton;else if (selectSimple) {
      const innerControl = selectSimple.querySelector('[role="combobox"], [role="button"][aria-expanded], input, button');
      control = innerControl || selectSimple;
    }
  }
  const role = control?.getAttribute("role");
  const isSelectSimple = control?.tagName?.toLowerCase() === "sdf-select-simple";
  if (!control || role !== "combobox" && role !== "button" && !isSelectSimple) return null;
  const optionElements = await getSelectOptionsElement(control);
  let options = (optionElements || []).map(getOptionText).filter(Boolean);
  const multiValueContainer = control.closest(".MDFSelectBox__value-container--is-multi");
  if (multiValueContainer && multiValueContainer.closest(".MDFSelectBox__control") === control.closest(".MDFSelectBox__control")) {
    const selectedLabels = Array.from(multiValueContainer.querySelectorAll(".MDFSelectBox__multi-value__label")).map(selectedLabel => selectedLabel.textContent?.trim() || "").filter(Boolean);
    options = Array.from(new Set([...options, ...selectedLabels])).sort();
  }
  return {
    type: FIELD_TYPE.SELECT,
    label: labelElement.textContent?.replace("*", "").trim() || "",
    required,
    $label: labelElement,
    $input: control,
    options
  };
}
function extractQuestionTextRule(_questionNode, labelElement, forId, required) {
  const input = document.getElementById(forId);
  if (!(input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) || input.disabled || input.getAttribute("role") === "combobox" || input instanceof HTMLInputElement && (input.type === "radio" || input.type === "checkbox")) return null;
  const label = labelElement.textContent?.replace("*", "").trim() || "";
  return {
    type: input instanceof HTMLInputElement && input.classList.contains("question__number") ? FIELD_TYPE.NUMBER : getAdpQuestionTextFieldType(label),
    label,
    required,
    $label: labelElement,
    $input: input
  };
}
function findComboboxByAriaLabel(container, ariaLabel) {
  return Array.from(container.querySelectorAll('input[role="combobox"]')).find(combobox => combobox.getAttribute("aria-label")?.trim().toLowerCase() === ariaLabel.toLowerCase()) ?? null;
}
function findRaceInput(container) {
  return findComboboxByAriaLabel(container, "Race");
}
function findEthnicityInput(container) {
  return findComboboxByAriaLabel(container, "Ethnicity");
}
const vsidRaceHelpers = createAdpVsidRaceHelpers({
  containerSelector: VSID_CONTAINER_SELECTOR,
  findEthnicityInput
});
const getVsidContainer = vsidRaceHelpers.getContainer;
const isVsidControlDisabled = vsidRaceHelpers.isControlDisabled;
vsidRaceHelpers.isRaceRule;
export const hasAdpWorkforceNowVsidRaceDependency = vsidRaceHelpers.hasRaceDependency;
export const isAdpWorkforceNowVsidRaceRequiredAfterEthnicity = vsidRaceHelpers.isRaceRequiredAfterEthnicity;
export const partitionAdpWorkforceNowVsidRaceRules = vsidRaceHelpers.partitionRaceRules;
async function buildVsidRaceRule(container, raceInput = findRaceInput(container)) {
  if (!raceInput) return null;
  const optionElements = isVsidControlDisabled(raceInput) ? null : await getSelectOptionsElement(raceInput);
  const options = optionElements ? optionElements.map(getOptionText).filter(Boolean) : [];
  return {
    type: FIELD_TYPE.SELECT,
    label: raceInput.getAttribute("aria-label") || "Race",
    required: false,
    $label: raceInput,
    $input: raceInput,
    options
  };
}
export async function getEnabledAdpWorkforceNowVsidRaceRule() {
  const container = getVsidContainer();
  if (!container) return null;
  const raceInput = findRaceInput(container);
  return !raceInput || isVsidControlDisabled(raceInput) ? null : await buildVsidRaceRule(container, raceInput);
}
async function extractVsidRules() {
  const rules = [];
  const container = getVsidContainer();
  if (!container) return rules;
  const getCleanLabelText = labelElement => {
    if (!labelElement) return "";
    const labelClone = labelElement.cloneNode(true);
    labelClone.querySelectorAll("sdf-icon-button, sdf-icon, .contents, .mdf-required-indicator").forEach(decoration => decoration.remove());
    return labelClone.textContent?.trim() || "";
  };
  const comboboxes = Array.from(container.querySelectorAll('input[role="combobox"]'));
  for (const combobox of comboboxes) {
    let titleElement = null;
    const section = combobox.closest(".vsid-component-padding-bottom, .padding-top");
    if (section) titleElement = section.querySelector("label.vsid-title, h4");
    let label = getCleanLabelText(titleElement);
    if (!label) label = combobox.getAttribute("aria-label") || "";
    let options = [];
    try {
      const optionElements = await getSelectOptionsElement(combobox);
      if (optionElements && optionElements.length > 0) options = optionElements.map(getOptionText).filter(optionText => optionText.length > 0);
    } catch (error) {
      console.warn("Failed to get options for VSID Select field:", error);
    }
    rules.push({
      type: FIELD_TYPE.SELECT,
      label: label || "Unknown VSID Field",
      required: false,
      $label: titleElement || combobox,
      $input: combobox,
      options
    });
  }
  const radioGroups = Array.from(container.querySelectorAll("sdf-radio-group"));
  for (const radioGroup of radioGroups) {
    let radioTitleElement = null;
    const radioSection = radioGroup.closest(".vsid-component-padding-bottom, .padding-top");
    if (radioSection) radioTitleElement = radioSection.querySelector("h4, label.vsid-title");
    let radioLabel = getCleanLabelText(radioTitleElement);
    if (!radioLabel) radioLabel = radioGroup.getAttribute("label") || "";
    const radioButtons = Array.from(radioGroup.querySelectorAll("sdf-radio-button"));
    const radioOptions = [];
    for (const radioButton of radioButtons) {
      const radioOptionLabel = radioButton.getAttribute("label") || radioButton.getAttribute("value");
      if (radioOptionLabel) radioOptions.push(radioOptionLabel);
    }
    if (radioOptions.length > 0) {
      const radioInput = radioButtons[0].querySelector('input[type="radio"]') || radioButtons[0];
      rules.push({
        type: FIELD_TYPE.RADIOGROUP,
        label: radioLabel || "Unknown VSID Radio",
        required: false,
        $label: radioTitleElement || radioGroup,
        $input: radioInput,
        $radioParent: radioGroup,
        options: radioOptions
      });
    }
  }
  const checkboxes = Array.from(container.querySelectorAll('input[type="checkbox"]'));
  for (const checkbox of checkboxes) {
    const checkboxWrapper = checkbox.closest(".vdl-checkbox");
    if (!checkboxWrapper) continue;
    const checkboxLabelElement = checkboxWrapper.querySelector("label");
    const checkboxLabel = getCleanLabelText(checkboxLabelElement);
    if (checkboxLabel) rules.push({
      type: FIELD_TYPE.CHECKBOX,
      label: checkboxLabel,
      required: checkboxWrapper.querySelector(".text-action-destructive") !== null,
      $label: checkboxLabelElement || checkbox,
      $checkboxs: [checkbox],
      options: [checkboxLabel]
    });
  }
  return rules;
}
function setSnapshotValue(snapshot, label, value) {
  const normalizedLabel = label.replace(/\*+/g, "").replace(/\s+/g, " ").trim();
  if (!normalizedLabel) return;
  let key = normalizedLabel;
  let duplicateIndex = 2;
  while (Object.prototype.hasOwnProperty.call(snapshot, key)) key = `${normalizedLabel} (${duplicateIndex++})`;
  snapshot[key] = value;
}
function getSelectedOptionText(select) {
  const selectedOption = select.options[select.selectedIndex];
  return (selectedOption?.textContent ?? selectedOption?.value ?? "").trim();
}
function getLocalPhoneValue(phoneInput, countrySelect) {
  const phoneValue = phoneInput.value ?? "";
  if (!countrySelect?.isConnected || countrySelect.disabled) return phoneValue;
  const selectedOption = countrySelect.options[countrySelect.selectedIndex];
  if (!selectedOption || selectedOption.disabled || !selectedOption.value.trim()) return phoneValue;
  const countryText = getSelectedOptionText(countrySelect);
  const country = getCountryByIso2(selectedOption.value) || getCountryByIso2(resolveIso2FromCountryName(countryText));
  const dialCodeDigits = getDialCodeDigits(countryText) || getDialCodeDigits(selectedOption.value);
  return country && dialCodeDigits && country.dialCode !== dialCodeDigits ? phoneValue : stripDialCodePrefix(phoneValue, dialCodeDigits || country?.dialCode);
}
function readSelectDisplayValue(control) {
  if (isAdpWfnDropdown(control)) return readAdpWfnDropdownDisplay(control);
  if (control.tagName === "SELECT") return getSelectedOptionText(control);
  const singleValueNodes = control.querySelectorAll(".MDFSelectBox__single-value, .single-value, [class*='SingleValue'], [class*='single-value']");
  for (const singleValueNode of singleValueNodes) {
    const singleValueText = singleValueNode.textContent?.trim();
    if (singleValueText) return singleValueText;
  }
  const selectSimple = control.closest("sdf-select-simple");
  if (selectSimple) for (const selectSimpleValueNode of selectSimple.querySelectorAll(".MDFSelectBox__single-value, .single-value")) {
    const selectSimpleValueText = selectSimpleValueNode.textContent?.trim();
    if (selectSimpleValueText) return selectSimpleValueText;
  }
  const innerInput = control.querySelector('input[type="text"], input[readonly], input:not([type])');
  if (innerInput?.value?.trim()) return innerInput.value.trim();
  const ariaLabel = control.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  const fallbackText = control.textContent?.trim() ?? "";
  return fallbackText.length > 400 ? `${fallbackText.slice(0, 400)}…` : fallbackText;
}
function getSelectedRadioLabel(radioGroup) {
  for (const radioButtonNode of radioGroup.querySelectorAll("sdf-radio-button")) {
    const radioButton = radioButtonNode;
    if (radioButton.hasAttribute("selected") || radioButton.getAttribute("aria-checked") === "true") return radioButton.getAttribute("label") || radioButton.getAttribute("value") || radioButton.textContent?.trim() || "";
    const radioInput = radioButtonNode.querySelector('input[type="radio"]');
    if (radioInput?.checked) return radioButton.getAttribute("label") || radioButton.getAttribute("value") || radioInput.value || "";
  }
  return "";
}
function snapshotValidatedField(fieldContainer, snapshot, labelSelector) {
  const labelElement = fieldContainer.querySelector(labelSelector);
  if (!labelElement) return;
  const wfnDropdown = resolveAdpWfnDropdown(fieldContainer, labelElement);
  const label = wfnDropdown ? getAdpWfnDropdownLabel(wfnDropdown, labelElement) : getFieldLabelText(fieldContainer, labelElement);
  if (!label) return;
  const forId = labelElement.getAttribute("for");
  if (forId) {
    const labelledControl = document.getElementById(forId) as any;
    if (labelledControl?.getAttribute("data-testid") === "phone-input" && (labelledControl.closest(".login-form-container")?.querySelector('input[data-testid="phone-input"]') === labelledControl || (labelElement.id.includes("validated_label_mobile") || labelElement.id.includes("validated_label_home")) && findPhoneGroup(labelElement)?.querySelector('input[data-testid="phone-input"]') === labelledControl)) return;
    if (labelledControl?.type === "checkbox") {
      const checkboxWrapper = labelledControl.closest(".vdl-checkbox");
      const checkboxLabel = checkboxWrapper?.querySelector("label")?.textContent?.trim() || label;
      setSnapshotValue(snapshot, label, labelledControl.checked ? checkboxLabel || "true" : "");
      return;
    }
  }
  const radioGroup = fieldContainer.querySelector("sdf-radio-group");
  if (radioGroup) {
    setSnapshotValue(snapshot, label, getSelectedRadioLabel(radioGroup));
    return;
  }
  const control = resolveFieldControl(fieldContainer, labelElement);
  if (control) {
    if (control.tagName === "SELECT") {
      setSnapshotValue(snapshot, label, getSelectedOptionText(control));
      return;
    }
    if (!isPlainTextInput(control)) {
      setSnapshotValue(snapshot, label, readSelectDisplayValue(control));
      return;
    }
  }
  const fallbackSelect = fieldContainer.querySelector('select:not([name="phoneCountry"])');
  if (fallbackSelect) {
    setSnapshotValue(snapshot, label, getSelectedOptionText(fallbackSelect));
    return;
  }
  let textInput = null;
  if (forId) textInput = document.getElementById(forId);
  if (!textInput) textInput = fieldContainer.querySelector("textarea");
  if (!textInput) {
    const candidateInputs = fieldContainer.querySelectorAll('input.vdl-textbox, input[type="text"], input[type="email"], input[type="tel"], input[type="url"], input[type="number"]');
    for (const candidate of candidateInputs) if (candidate.getAttribute("data-testid") !== "phone-input" && candidate.type !== "checkbox" && candidate.type !== "radio" && candidate.getAttribute("role") !== "combobox") {
      textInput = candidate;
      break;
    }
  }
  if (!(!textInput || textInput instanceof HTMLInputElement && textInput.type === "checkbox" || textInput instanceof HTMLInputElement && textInput.type === "radio")) setSnapshotValue(snapshot, label, textInput.value ?? "");
}
function snapshotPersonalCheckboxes(snapshot) {
  const preferredNameCheckbox = document.querySelector<HTMLInputElement>(PREFERRED_NAME_CHECKBOX_SELECTORS.join(", "));
  if (preferredNameCheckbox?.isConnected) {
    const row = preferredNameCheckbox.closest(".flex.flex-row") || preferredNameCheckbox.closest('[class*="flex-row"]');
    const captionSpan = row?.querySelector("span");
    const optionLabel = captionSpan?.textContent?.trim() || preferredNameCheckbox.getAttribute("aria-label") || "I have a preferred or chosen name";
    setSnapshotValue(snapshot, "Preferred or chosen name", preferredNameCheckbox.checked ? optionLabel : "");
  }
  const smsConsentCheckbox = findAdpSmsConsent(document);
  if (smsConsentCheckbox?.isConnected) {
    const smsConsentCaption = getAdpSmsConsentCaption(smsConsentCheckbox) || "SMS consent";
    setSnapshotValue(snapshot, "Text message notifications (optional)", smsConsentCheckbox.checked ? smsConsentCaption : "");
  }
}
function snapshotGuestLoginForm(snapshot) {
  const loginContainers = Array.from(document.querySelectorAll(".login-form-container"));
  for (const loginContainer of loginContainers) {
    for (const inputNode of Array.from(loginContainer.querySelectorAll("input"))) {
      const input = inputNode;
      if (!isFillableTextInput(input) || !isElementVisible(input)) continue;
      const labelElement = findLabelForInput(input);
      const label = getLabelText(labelElement) || normalizeLabelText(input.getAttribute("aria-label")) || normalizeLabelText(input.getAttribute("placeholder")) || normalizeLabelText(input.getAttribute("name")) || normalizeLabelText(input.id);
      if (label) setSnapshotValue(snapshot, label, input.value ?? "");
    }
    const phoneInput = loginContainer.querySelector<HTMLInputElement>('input[data-testid="phone-input"]');
    if (phoneInput && !phoneInput.disabled && isElementVisible(phoneInput)) {
      const phoneLabelElement = findLabelForInput(phoneInput);
      const phoneLabel = normalizeAdpWorkforceNowPhoneLabel(getLabelText(phoneLabelElement) || normalizeLabelText(phoneInput.getAttribute("aria-label")) || "Mobile Number");
      const phoneGroup = (phoneLabelElement ? findPhoneGroup(phoneLabelElement) : null) || phoneInput.closest('[role="group"]') || loginContainer;
      const countrySelect = phoneGroup.querySelector('select[name="phoneCountry"]');
      setSnapshotValue(snapshot, phoneLabel, getLocalPhoneValue(phoneInput, countrySelect));
      if (countrySelect?.isConnected && !countrySelect.disabled) setSnapshotValue(snapshot, getAdpWorkforceNowPhoneCountryCodeLabel(phoneLabel) || `${phoneLabel} Country`, getSelectedOptionText(countrySelect));
    }
  }
}
function snapshotPhoneFields(snapshot) {
  const phoneLabels = getOrderedNodesSafe('.//label[@id and (contains(@id, "validated_label_mobile") or contains(@id, "validated_label_home"))]');
  for (const phoneLabelElement of phoneLabels) {
    const phoneLabel = normalizeAdpWorkforceNowPhoneLabel(phoneLabelElement.textContent);
    if (!phoneLabel) continue;
    const phoneGroup = findPhoneGroup(phoneLabelElement);
    if (!phoneGroup) continue;
    const phoneInput = phoneGroup.querySelector('input[data-testid="phone-input"]');
    const countrySelect = phoneGroup.querySelector('select[name="phoneCountry"]');
    if (phoneInput && !phoneInput.disabled) setSnapshotValue(snapshot, phoneLabel, getLocalPhoneValue(phoneInput, countrySelect));
    if (countrySelect) setSnapshotValue(snapshot, getAdpWorkforceNowPhoneCountryCodeLabel(phoneLabel) || `${phoneLabel} Country`, getSelectedOptionText(countrySelect));
  }
}
function snapshotQuestion(questionNode, snapshot) {
  const salaryControls = getAdpSalaryControls(questionNode);
  if (salaryControls) {
    setSnapshotValue(snapshot, salaryControls.amountLabel, salaryControls.amount.value || "");
    setSnapshotValue(snapshot, salaryControls.currencyLabel, readAdpSalaryCurrency(salaryControls.currency));
    return;
  }
  const questionLabel = questionNode.querySelector(".question-label-container label.qLabel");
  if (!questionLabel) return;
  const label = questionLabel.textContent?.replace(/\*+/g, "").replace(/\s+/g, " ").trim() ?? "";
  if (!label) return;
  const radioGroup = questionNode.querySelector("sdf-radio-group");
  if (radioGroup) {
    setSnapshotValue(snapshot, label, getSelectedRadioLabel(radioGroup));
    return;
  }
  const forId = questionLabel.getAttribute("for");
  if (forId) {
    const control = document.getElementById(forId);
    if (control) {
      const selectSimple = control.closest("sdf-select-simple");
      if (control.getAttribute("role") === "combobox" || selectSimple) {
        setSnapshotValue(snapshot, label, readSelectDisplayValue(selectSimple || control));
        return;
      }
      if (control instanceof HTMLSelectElement) {
        setSnapshotValue(snapshot, label, getSelectedOptionText(control));
        return;
      }
      if (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) {
        if (control.type !== "radio" && control.type !== "checkbox") {
          setSnapshotValue(snapshot, label, control.value ?? "");
          const salaryGroup = getAdpDesiredSalaryGroups().find(group => group.container === questionNode && group.amount === control);
          if (salaryGroup) setSnapshotValue(snapshot, `${label} (Currency)`, readAdpSalaryCurrencyFromSalaryControls(salaryGroup));
        }
        return;
      }
    }
  }
  const combobox = questionNode.querySelector('[role="combobox"]');
  if (combobox) setSnapshotValue(snapshot, label, readSelectDisplayValue(combobox));
}
function snapshotQuestions(snapshot) {
  const questionsContainer = document.querySelector(".quesitions-container, .qContainerRowsWhite");
  if (!questionsContainer) return;
  const questionNodes = getOrderedNodesSafe('.//div[contains(@class, "qMainDiv")]', questionsContainer);
  for (const questionNode of questionNodes) if (!(questionNode.classList.contains("additional-question") && getAdpSalaryControls(questionNode))) snapshotQuestion(questionNode, snapshot);
  const additionalQuestionNodes = getOrderedNodesSafe('.//div[contains(@class, "additional-question")]', questionsContainer);
  for (const additionalQuestion of additionalQuestionNodes) {
    if (getAdpSalaryControls(additionalQuestion)) {
      snapshotQuestion(additionalQuestion, snapshot);
      continue;
    }
    const radioGroup = additionalQuestion.querySelector("sdf-radio-group");
    if (radioGroup) {
      const radioLabelElement = additionalQuestion.querySelector(".question-label-container, .qLabel, span.qLabel");
      const radioLabel = radioLabelElement?.textContent?.replace(/\*+/g, "").trim() ?? "";
      if (radioLabel) setSnapshotValue(snapshot, radioLabel, getSelectedRadioLabel(radioGroup));
    }
    for (const textInputNode of additionalQuestion.querySelectorAll('input[type="text"]:not([data-testid="phone-input"])')) {
      const textInput = textInputNode;
      if (textInput.disabled) continue;
      const textLabel = textInput.getAttribute("aria-label") || textInput.id || "";
      if (textLabel) setSnapshotValue(snapshot, textLabel, textInput.value ?? "");
    }
    const selectSimple = additionalQuestion.querySelector("sdf-select-simple");
    if (selectSimple) {
      const selectLabel = selectSimple.getAttribute("aria-label")?.trim() || additionalQuestion.querySelector(".qLabel")?.textContent?.trim() || "Select";
      setSnapshotValue(snapshot, selectLabel, readSelectDisplayValue(selectSimple));
    }
    const textarea = additionalQuestion.querySelector("textarea");
    if (textarea && !textarea.disabled) {
      const textareaLabel = textarea.getAttribute("aria-label")?.trim() || "Comment";
      setSnapshotValue(snapshot, textareaLabel, textarea.value ?? "");
    }
  }
}
function getVsidLabelText(labelElement) {
  if (!labelElement) return "";
  const labelClone = labelElement.cloneNode(true);
  labelClone.querySelectorAll("sdf-icon-button, sdf-icon, .contents, .mdf-required-indicator").forEach(decoration => decoration.remove());
  return labelClone.textContent?.trim() || "";
}
function snapshotVsidFields(snapshot) {
  const container = document.querySelector(".personal-step-container.vsid-padding-container, .vsid-padding-container");
  if (container) {
    for (const comboboxNode of container.querySelectorAll('input[role="combobox"]')) {
      const combobox = comboboxNode;
      let titleElement = null;
      const section = combobox.closest(".vsid-component-padding-bottom, .padding-top");
      if (section) titleElement = section.querySelector("label.vsid-title, h4");
      let label = getVsidLabelText(titleElement);
      if (!label) label = combobox.getAttribute("aria-label") || "Unknown VSID Field";
      setSnapshotValue(snapshot, label, readSelectDisplayValue(combobox));
    }
    for (const radioGroupNode of container.querySelectorAll("sdf-radio-group")) {
      const radioGroup = radioGroupNode;
      let radioTitleElement = null;
      const radioSection = radioGroup.closest(".vsid-component-padding-bottom, .padding-top");
      if (radioSection) radioTitleElement = radioSection.querySelector("h4, label.vsid-title");
      let radioLabel = getVsidLabelText(radioTitleElement);
      if (!radioLabel) radioLabel = radioGroup.getAttribute("label") || "Unknown VSID Radio";
      setSnapshotValue(snapshot, radioLabel, getSelectedRadioLabel(radioGroup));
    }
    for (const checkboxNode of container.querySelectorAll('input[type="checkbox"]')) {
      const checkbox = checkboxNode as HTMLInputElement;
      const checkboxWrapper = checkbox.closest(".vdl-checkbox");
      if (!checkboxWrapper) continue;
      const checkboxLabelElement = checkboxWrapper.querySelector("label");
      const checkboxLabel = getVsidLabelText(checkboxLabelElement);
      if (checkboxLabel) setSnapshotValue(snapshot, checkboxLabel, checkbox.checked ? checkboxLabel : "");
    }
  }
}
function snapshotSelfAttestation(snapshot) {
  const attestationContainer = document.querySelector(".self-review-attestation");
  if (attestationContainer) {
    const attestationCheckbox = attestationContainer.querySelector<HTMLInputElement>('input[type="checkbox"]');
    if (attestationCheckbox) {
      const attestationLabel = attestationContainer.querySelector("h3")?.textContent?.trim() || "Self Attestation";
      const checkboxLabel = attestationContainer.querySelector(".self-review-signature-checkbox label, label");
      const optionLabel = checkboxLabel?.textContent?.trim() || "Yes, I agree to sign electronically.";
      setSnapshotValue(snapshot, attestationLabel, attestationCheckbox.checked ? optionLabel : "");
    }
  }
  const signatureInput = document.getElementById("electronicSignature") as HTMLInputElement;
  if (signatureInput && !signatureInput.disabled) {
    let signatureLabel = null;
    const signatureLabelContainer = signatureInput.closest(".self-review-signature-label");
    if (signatureLabelContainer) signatureLabel = signatureLabelContainer.querySelector("label");
    const signatureLabelText = signatureLabel?.textContent?.trim() || signatureInput.getAttribute("aria-label") || "Please type your full name.";
    setSnapshotValue(snapshot, signatureLabelText, signatureInput.value ?? "");
  }
}
export function getFormSnapshot(labelSelector = DEFAULT_LABEL_SELECTOR) {
  const snapshot = {};
  const fieldContainers = getOrderedNodesSafe('.//div[contains(@class, "mdf-validated-field")]');
  for (const fieldContainer of fieldContainers) if (isElementVisible(fieldContainer)) snapshotValidatedField(fieldContainer, snapshot, labelSelector);
  snapshotGuestLoginForm(snapshot);
  snapshotPersonalCheckboxes(snapshot);
  snapshotPhoneFields(snapshot);
  snapshotQuestions(snapshot);
  snapshotVsidFields(snapshot);
  snapshotSelfAttestation(snapshot);
  return {
    ...snapshot
  };
}
export function createNextSnapshotHandler(labelSelector, fields) {
  const autofillSnapshot = getFormSnapshot(labelSelector);
  return () => sendAnswerPairEvent(autofillSnapshot, fields, labelSelector);
}
function sendAnswerPairEvent(autofillSnapshot, fields, labelSelector) {
  const submitSnapshot = getFormSnapshot(labelSelector);
  const {
    education: submitEducation,
    employment: submitEmployment,
    ...submitRest
  } = (submitSnapshot as any);
  const {
    education: autofillEducation,
    employment: autofillEmployment,
    ...autofillRest
  } = autofillSnapshot;
  sendAutofillAnswerPairEvent({
    fields,
    formUrl: useUrlStore.getState().currentTabUrl,
    autofillSnapshot: autofillRest,
    submitSnapshot: submitRest,
    additionalAutofillData: {
      education: autofillEducation,
      employment: autofillEmployment
    },
    additionalSubmitData: {
      education: submitEducation,
      employment: submitEmployment
    },
    source: "adp-workforcenow"
  });
}
