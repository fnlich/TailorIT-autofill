import { FIELD_TYPE } from "../constants/core-enums";
import { getFirstOrderedNodeSafe, getOrderedNodesSafe } from "../core/xpath";
import { refreshEightfoldConditionalContext, isEightfoldElementAvailable, addEightfoldConditionalContexts } from "./conditional";
import { prepareEightfoldDependentContext } from "./dependent-context";
import { normalizeEightfoldFieldLabel, isEightfoldCountryLabel, isMicrosoftEightfoldHost, isUnfillableMicrosoftLabel } from "./operations";
export function prepareEightfoldAnswerRequestRules(rules) {
  return rules.map(rule => {
    refreshEightfoldConditionalContext(rule);
    const preparedRule = prepareEightfoldDependentContext(rule);
    const normalizedLabel = normalizeEightfoldFieldLabel(preparedRule.label);
    if (normalizedLabel !== "number" && normalizedLabel !== "phone number" && normalizedLabel !== "phone phone number") return preparedRule;
    const input = preparedRule.$input;
    const inputType = typeof input?.getAttribute === "function" ? input.getAttribute("type") : input?.type;
    return typeof inputType !== "string" || inputType.toLowerCase() !== "number" ? preparedRule : {
      ...preparedRule,
      $input: {
        type: "text",
        getAttribute: attributeName => attributeName.toLowerCase() === "type" ? "text" : input.getAttribute?.(attributeName)
      }
    };
  });
}
function hasNonEmptyValue(value) {
  return typeof value === "string" ? value.trim() !== "" : !!Array.isArray(value) && value.some(item => typeof item === "string" && item.trim() !== "");
}
export function filterAlreadyCommittedEightfoldRules(rules, committedLabels, formSnapshot) {
  const committedLabelSet = new Set(committedLabels.map(normalizeEightfoldFieldLabel).filter(Boolean));
  if (committedLabelSet.size === 0) return rules;
  const snapshotByLabel = new Map(Object.entries(formSnapshot).map(([label, value]) => [normalizeEightfoldFieldLabel(label), value]));
  return rules.filter(rule => {
    const normalizedLabel = normalizeEightfoldFieldLabel(rule.label);
    return !committedLabelSet.has(normalizedLabel) || !hasNonEmptyValue(snapshotByLabel.get(normalizedLabel));
  });
}
function getComboboxOptions(combobox) {
  const options = [];
  try {
    const listboxId = combobox.getAttribute("aria-controls");
    let listbox = null;
    if (listboxId) listbox = document.getElementById(listboxId);
    if (!listbox) {
      const selectWrapper = combobox.closest('[class*="select-wrapper"]');
      if (selectWrapper) listbox = selectWrapper.querySelector('[role="listbox"]');
    }
    if (!listbox) {
      const openDropdowns = document.querySelectorAll('[class*="dropdown-wrapper"][class*="open"], [class*="dropdown-overlay"][class*="open"]');
      for (const dropdown of Array.from(openDropdowns)) {
        const dropdownListbox = dropdown.querySelector('[role="listbox"]');
        if (dropdownListbox) {
          const dropdownListboxId = dropdownListbox.id;
          if (dropdownListboxId && dropdownListboxId === listboxId) {
            listbox = dropdownListbox;
            break;
          }
        }
      }
    }
    if (listbox) {
      const optionElements = Array.from(listbox.querySelectorAll('[role="option"]'));
      for (const optionElement of optionElements) {
        const optionText = getOptionText(optionElement);
        if (optionText) options.push(optionText);
      }
    }
  } catch (error) {}
  return dedupeOptions(options);
}
export async function getComboboxOptionsAsync(combobox) {
  return await openAndCollectComboboxOptions(combobox);
}
function getOptionText(optionElement) {
  const labelSpan = getFirstOrderedNodeSafe('.//span[contains(@class, "label")]', optionElement);
  return labelSpan?.textContent?.trim() || optionElement.getAttribute("title")?.trim() || optionElement.textContent?.trim() || "";
}
function dedupeOptions(options) {
  const seenKeys = new Set();
  const uniqueOptions = [];
  for (const option of options) {
    const normalizedOption = option.replace(/\s+/g, " ").trim();
    const optionKey = normalizedOption.toLowerCase();
    if (!(!normalizedOption || seenKeys.has(optionKey))) {
      seenKeys.add(optionKey);
      uniqueOptions.push(normalizedOption);
    }
  }
  return uniqueOptions;
}
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
async function openAndCollectComboboxOptions(combobox) {
  let options = getComboboxOptions(combobox);
  if (options.length > 0) return options;
  try {
    combobox.focus();
    if (typeof MouseEvent !== "undefined") {
      combobox.dispatchEvent(new MouseEvent("mousedown", {
        bubbles: true,
        composed: true
      }));
      combobox.dispatchEvent(new MouseEvent("mouseup", {
        bubbles: true,
        composed: true
      }));
    }
    combobox.click();
    for (let attempt = 0; attempt < 8 && (await sleep(100), !((options = getComboboxOptions(combobox)).length > 0)); attempt++);
    if (options.length === 0) {
      const toggleButton = combobox.parentElement?.querySelector('button[role="presentation"], button[aria-hidden="true"], button');
      toggleButton?.click();
      for (let retryAttempt = 0; retryAttempt < 8 && (await sleep(100), !((options = getComboboxOptions(combobox)).length > 0)); retryAttempt++);
    }
  } catch {} finally {
    if (typeof KeyboardEvent !== "undefined") combobox.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      composed: true
    }));
    combobox.blur();
  }
  return options;
}
function hasRequiredClass(element) {
  return !!element && Array.from(element.classList).some(className => className === "required" || /^required-[A-Za-z0-9_-]+$/.test(className));
}
function hasRequiredAttribute(element) {
  return !!element && element.hasAttribute("required");
}
function hasRequiredDescendant(container) {
  if (!container) return false;
  const descendants = Array.from(container.querySelectorAll("*"));
  return descendants.some(descendant => hasRequiredClass(descendant) || hasRequiredAttribute(descendant));
}
function isFieldRequired(field, labelNode, legendNode) {
  const hasRequiredMarkerClass = hasRequiredClass(field) || hasRequiredClass(labelNode) || hasRequiredClass(legendNode);
  const hasRequiredAttr = hasRequiredAttribute(field) || hasRequiredAttribute(labelNode) || hasRequiredAttribute(legendNode) || !!getFirstOrderedNodeSafe(".//*[@required]", field);
  const hasRequiredChild = hasRequiredDescendant(labelNode) || hasRequiredDescendant(legendNode);
  return hasRequiredMarkerClass || hasRequiredAttr || hasRequiredChild;
}
export async function extractRules(options = {}) {
  const fieldNodes = getOrderedNodesSafe('//div[contains(@class, "field-")]');
  return fieldNodes.length === 0 ? await extractApplyItemRules(options) : await extractRulesFromFields(fieldNodes, options);
}
async function extractRulesFromFields(fieldNodes, options) {
  const entries = [];
  for (let i = 0; i < fieldNodes.length; i++) {
    const field = fieldNodes[i];
    if (isEightfoldElementAvailable(field)) try {
      const result = await extractFieldRule(field, options);
      const fieldRules = Array.isArray(result) ? result : result ? [result] : [];
      for (const rule of fieldRules) entries.push({
        rule,
        field
      });
    } catch (error) {}
  }
  return addEightfoldConditionalContexts(entries);
}
function getApplyItems() {
  const applyForm = document.getElementById("careers-apply-form") || document.querySelector("#careers-apply-form");
  return applyForm ? Array.from(applyForm.querySelectorAll(".apply-item")).filter(applyItem => isEightfoldElementAvailable(applyItem) && getApplyItemInputs(applyItem).length > 0) : [];
}
function isOwnedByField(node, field) {
  for (let ancestor = node.parentElement; ancestor && ancestor !== field; ancestor = ancestor.parentElement) {
    const classNames = String(ancestor.className || "").split(/\s+/);
    if (classNames.some(className => className.startsWith("field-") || className === "apply-item")) return false;
  }
  return true;
}
function getOwnedNodes(xpath, field) {
  return getOrderedNodesSafe(xpath, field).filter(node => isOwnedByField(node, field));
}
function getFirstOwnedNode(xpath, field?) {
  return field ? getOwnedNodes(xpath, field)[0] || null : getFirstOrderedNodeSafe(xpath);
}
export function getEightfoldFieldRadioInputs(field) {
  return field ? getOwnedNodes('.//input[@type="radio"]', field) : [];
}
function getApplyItemInputs(applyItem) {
  return Array.from(applyItem.querySelectorAll('input, textarea, select, [role="checkbox"]')).filter(input => {
    if (!isOwnedByField(input, applyItem)) return false;
    if (input.tagName === "TEXTAREA" || input.tagName === "SELECT" || input.getAttribute("role") === "checkbox") return true;
    if (input.tagName !== "INPUT") return false;
    const inputType = (input.getAttribute("type") || "text").toLowerCase();
    return !["file", "button", "submit"].includes(inputType);
  });
}
function getApplyItemLabel(applyItem) {
  if (applyItem.tagName === "FIELDSET") {
    const legend = applyItem.querySelector("legend");
    if (legend) return legend;
  }
  return applyItem.querySelector(".apply-form-item-question-label") || applyItem.querySelector("label") || applyItem.querySelector(".question-label") || applyItem.querySelector("legend");
}
function cleanLabelText(text) {
  return text.replace(/\s*\*\s*$/, "").replace(/\s+/g, " ").trim();
}
function normalizeLabelKey(label) {
  return cleanLabelText(label).replace(/[:*]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function getNameSectionFromHeading(headingText) {
  const normalizedText = normalizeLabelKey(headingText);
  return normalizedText === "legal name" ? "Legal Name" : normalizedText === "preferred name" ? "Preferred Name" : normalizedText === "phone" ? "Phone" : null;
}
function isNameSubfieldLabel(label) {
  const normalizedLabel = normalizeLabelKey(label);
  return normalizedLabel === "first name" || normalizedLabel === "last name" || normalizedLabel === "last";
}
function isLastNameLabel(label) {
  const normalizedLabel = normalizeLabelKey(label);
  return normalizedLabel === "last name" || normalizedLabel === "last";
}
function isHeadingElement(element) {
  const tagName = element.tagName?.toUpperCase() || "";
  return /^H[1-6]$/.test(tagName) || element.getAttribute?.("role") === "heading";
}
function collectElementsInOrder(element, elements) {
  for (const child of (elements.push(element), Array.from(element.children))) collectElementsInOrder(child, elements);
}
function getPrecedingNameSection(field) {
  let formRoot = field;
  while (formRoot.parentElement && (formRoot = formRoot.parentElement).tagName !== "FORM" && formRoot.id !== "careers-apply-form");
  const orderedElements = [];
  collectElementsInOrder(formRoot, orderedElements);
  const fieldIndex = orderedElements.indexOf(field);
  if (fieldIndex === -1) return null;
  for (let i = fieldIndex - 1; i >= 0; i--) {
    const element = orderedElements[i];
    if (isHeadingElement(element)) return getNameSectionFromHeading(element.textContent || "");
  }
  return null;
}
function getNameSectionFromInputs(field) {
  const inputs = [...getOrderedNodesSafe(".//input", field), ...getOrderedNodesSafe(".//textarea", field), ...getOrderedNodesSafe(".//select", field)];
  const identityText = inputs.map(getInputIdentityText).join(" ");
  const normalizedIdentity = identityText.replace(/[^a-z0-9]+/g, " ");
  return /\bpreferred\b/.test(normalizedIdentity) ? "Preferred Name" : /\blegal\b/.test(normalizedIdentity) ? "Legal Name" : null;
}
function shouldQualifyLabel(section, label) {
  const normalizedLabel = normalizeLabelKey(label);
  return section === "Phone" ? normalizedLabel !== "phone" : section === "Legal Name" ? isNameSubfieldLabel(label) || normalizedLabel === "i have a preferred name" : isNameSubfieldLabel(label);
}
function getSectionQualifiedLabel(field, label) {
  const section = getPrecedingNameSection(field) || getNameSectionFromInputs(field);
  return section && shouldQualifyLabel(section, label) ? `${section}: ${cleanLabelText(label)}` : label;
}
function disambiguateFieldLabel(field, label) {
  const normalizedLabel = normalizeLabelKey(label);
  if (!normalizedLabel) return label;
  const allFields = getOrderedNodesSafe('//div[contains(@class, "field-")]');
  const sameLabelFields = allFields.filter(otherField => normalizeLabelKey(getFieldLabelText(otherField)) === normalizedLabel);
  if (sameLabelFields.length < 2) return label;
  const qualifiedLabel = getSectionQualifiedLabel(field, label);
  if (qualifiedLabel === label) return label;
  const normalizedQualifiedLabel = normalizeLabelKey(qualifiedLabel);
  const matchCount = sameLabelFields.filter(sameLabelField => normalizeLabelKey(getSectionQualifiedLabel(sameLabelField, getFieldLabelText(sameLabelField))) === normalizedQualifiedLabel).length;
  return matchCount === 1 ? qualifiedLabel : label;
}
export function isEightfoldPreferredNameOptInLabel(label) {
  const normalizedLabel = normalizeEightfoldFieldLabel(label);
  return normalizedLabel === "i have a preferred name" || normalizedLabel === "legal name i have a preferred name";
}
export function hasEightfoldPreferredNameFields() {
  const liveLabels = getLiveFieldLabels();
  return liveLabels.has("preferred name first name") && (liveLabels.has("preferred name last name") || liveLabels.has("preferred name last"));
}
function getLiveFieldLabels() {
  const fields = getOrderedNodesSafe('//div[contains(@class, "field-")]');
  return new Set(fields.map(field => normalizeEightfoldFieldLabel(disambiguateFieldLabel(field, getFieldLabelText(field)))));
}
export function hasEightfoldPhoneDependentFields() {
  const liveLabels = getLiveFieldLabels();
  return liveLabels.has("phone device type") && liveLabels.has("phone number");
}
function findPhoneInputs(field) {
  const inputs = getOrderedNodesSafe(".//input", field);
  const getInputIdentity = input => {
    const inputId = input.id || "";
    const testId = input.getAttribute("data-test-id") || "";
    const placeholder = input.getAttribute("placeholder") || "";
    return `${inputId} ${testId} ${placeholder} ${input.getAttribute("aria-label") || ""} ${input.getAttribute("autocomplete") || ""}`.toLowerCase().replace(/\s+/g, " ");
  };
  const isHiddenInput = input => {
    if ((input.getAttribute("type") || "").toLowerCase() === "hidden") return true;
    for (let node = input; node; node = node.parentElement) {
      if (node.hidden || node.hasAttribute("hidden")) return true;
      const computedStyle = typeof window !== "undefined" && window.getComputedStyle ? window.getComputedStyle(node) : null;
      if (computedStyle?.display === "none" || computedStyle?.visibility === "hidden") return true;
      if (node === field) break;
    }
    return false;
  };
  const getParentFieldset = input => {
    for (let ancestor = input.parentElement; ancestor; ancestor = ancestor.parentElement) {
      if (ancestor.tagName === "FIELDSET") return ancestor;
      if (ancestor === field) break;
    }
    return null;
  };
  const isCountryCodeCombobox = input => {
    if (isHiddenInput(input) || input.getAttribute("role") !== "combobox") return false;
    const identity = getInputIdentity(input);
    const compactIdentity = identity.replace(/[^a-z0-9]+/g, "");
    return identity.includes("country-code") || identity.includes("country code") || identity.includes("phone-code") || identity.includes("phone code") || compactIdentity.includes("countrycode");
  };
  const isPhoneNumberInput = input => {
    const role = input.getAttribute("role");
    const inputType = (input.getAttribute("type") || "text").toLowerCase();
    const inputId = input.id || "";
    const testId = input.getAttribute("data-test-id") || "";
    const placeholder = input.getAttribute("placeholder") || "";
    const identity = getInputIdentity(input);
    return !isHiddenInput(input) && (role === "textbox" || role === "spinbutton" || !role) && (inputType === "text" || inputType === "number" || inputType === "tel") && (inputType === "tel" || /^tel(?:-|$)/i.test(input.getAttribute("autocomplete") || "") || inputId.toLowerCase().includes("phone") || testId.toLowerCase().includes("phone") || placeholder.toLowerCase().includes("phone")) && !identity.includes("country-code") && !identity.includes("country code");
  };
  const countryCodeInputs = inputs.filter(isCountryCodeCombobox);
  if (countryCodeInputs.length !== 1) return {
    phoneCodeInput: null,
    phoneInput: null
  };
  const phoneCodeInput = countryCodeInputs[0];
  const phoneCodeFieldset = getParentFieldset(phoneCodeInput);
  const phoneCandidates = inputs.filter(candidate => isPhoneNumberInput(candidate) && getParentFieldset(candidate) === phoneCodeFieldset);
  const normalizeIdentifier = identifier => identifier.toLowerCase().replace(/[^a-z0-9]/g, "");
  const phoneIdPrefixes = [phoneCodeInput.id, phoneCodeInput.getAttribute("data-test-id") || ""].map(normalizeIdentifier).filter(identifier => /(?:countrycode|phonecode)(?:picker|select|input)?$/.test(identifier)).map(identifier => identifier.replace(/(?:countrycode|phonecode)(?:picker|select|input)?$/, "")).filter(Boolean);
  const prefixMatchedInputs = phoneCandidates.filter(candidate => [candidate.id, candidate.getAttribute("data-test-id") || ""].some(identifier => phoneIdPrefixes.includes(normalizeIdentifier(identifier))));
  const phoneInput = prefixMatchedInputs.length === 1 ? prefixMatchedInputs[0] : prefixMatchedInputs.length === 0 && phoneCandidates.length === 1 ? phoneCandidates[0] : null;
  return {
    phoneCodeInput,
    phoneInput
  };
}
function getPhoneFieldGroup(field, label) {
  const normalizedLabel = normalizeEightfoldFieldLabel(label);
  const phoneInputs = findPhoneInputs(field);
  return phoneInputs.phoneCodeInput && phoneInputs.phoneInput ? {
    ...phoneInputs,
    countryLabel: normalizedLabel === "phone" ? "Country Code" : "Phone Country Code",
    numberLabel: normalizedLabel === "phone" ? "Number" : "Phone Number"
  } : null;
}
function getFieldLabelText(field) {
  const labelNode = getFirstOrderedNodeSafe('.//label[contains(@id, "_label")]', field);
  const legendNode = getFirstOrderedNodeSafe('.//legend[contains(@id, "_legend")]', field);
  return (labelNode?.textContent || legendNode?.textContent || "").trim();
}
export function getEightfoldLiveTextInputByLabel(label) {
  const normalizedLabel = normalizeLabelKey(label);
  if (!normalizedLabel) return null;
  const fields = getOrderedNodesSafe('//div[contains(@class, "field-")]');
  for (const field of fields) {
    const fieldLabel = normalizeLabelKey(disambiguateFieldLabel(field, getFieldLabelText(field)));
    const phoneGroup = getPhoneFieldGroup(field, getFieldLabelText(field));
    if (phoneGroup && normalizedLabel === normalizeLabelKey(phoneGroup.numberLabel)) return phoneGroup.phoneInput;
    if (fieldLabel !== normalizedLabel) continue;
    if (isLinkedInLabel(label)) return findLinkedInInput(field);
    const textInput = findOwnedTextInput(field) || getFirstOrderedNodeSafe(".//textarea", field);
    if (normalizedLabel === "number" || normalizedLabel === "phone number") console.debug("[Eightfold][Phone] text-input-resolved", {
      requestedLabel: label,
      resolution: "exact-field-label",
      inputIdentity: textInput?.getAttribute("data-test-id") || textInput?.id || ""
    });
    return textInput;
  }
  if (normalizedLabel === "number" || normalizedLabel === "phone number") console.debug("[Eightfold][Phone] text-input-not-found", {
    requestedLabel: label
  });
  return null;
}
function isApplyItemRequired(applyItem, labelNode) {
  const labelText = labelNode?.textContent || "";
  const itemText = `${applyItem.textContent || ""} ${applyItem.innerText || ""}`;
  return labelText.includes("*") || itemText.includes("*");
}
function isPhoneNumberLabel(label) {
  return label.toLowerCase().trim() === "phone number";
}
function isTextLikeInput(element) {
  if (element.tagName !== "INPUT" || element.getAttribute("role") === "combobox") return false;
  const inputType = (element.getAttribute("type") || "text").toLowerCase();
  return !["hidden", "file", "radio", "checkbox", "button", "submit"].includes(inputType);
}
function normalizeLooseText(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}
function isLinkedInLabel(label) {
  const normalizedLabel = normalizeLooseText(label);
  return normalizedLabel.includes("linkedin") && (normalizedLabel.includes("url") || normalizedLabel.includes("profile") || normalizedLabel === "linkedin");
}
function isFillableTextInput(input) {
  if (input.tagName !== "INPUT" || input.getAttribute("role") === "combobox") return false;
  const inputType = (input.getAttribute("type") || input.type || "text").toLowerCase();
  if (["hidden", "file", "radio", "checkbox", "button", "submit"].includes(inputType)) return false;
  const role = input.getAttribute("role");
  return role === "textbox" || role === "spinbutton" || ["text", "number", "email", "tel", "url", "time"].includes(inputType) || input.hasAttribute("data-test-id");
}
function getInputIdentityText(input) {
  return [input.id, input.name, input.getAttribute("data-test-id"), input.getAttribute("placeholder"), input.getAttribute("aria-label")].filter(Boolean).join(" ").toLowerCase();
}
function findOwnedTextInput(field) {
  const inputs = getOrderedNodesSafe(".//input", field);
  return inputs.find(input => isOwnedByField(input, field) && isFillableTextInput(input)) || null;
}
function findLinkedInInput(field) {
  const inputs = getOrderedNodesSafe(".//input", field);
  return inputs.find(input => {
    if (!isFillableTextInput(input)) return false;
    const inputType = (input.getAttribute("type") || input.type || "text").toLowerCase();
    return inputType === "url" || getInputIdentityText(input).includes("linkedin");
  }) || null;
}
async function extractApplyItemRule(applyItem, options: Record<string, any> = {}) {
  const labelNode = getApplyItemLabel(applyItem);
  const label = cleanLabelText(labelNode?.textContent || "");
  if (!label) return null;
  const required = isApplyItemRequired(applyItem, labelNode);
  const inputs = getApplyItemInputs(applyItem);
  const checkboxes = inputs.filter(input => input.tagName === "INPUT" && input.getAttribute("type") === "checkbox" || input.getAttribute("role") === "checkbox");
  if (checkboxes.length > 0) {
    const checkboxOptions = checkboxes.map(checkbox => checkbox.getAttribute("aria-label") || checkbox.textContent?.trim() || checkbox.value || "").filter(optionLabel => optionLabel);
    return {
      type: FIELD_TYPE.CHECKBOX,
      label,
      required,
      options: checkboxOptions,
      $checkboxs: checkboxes,
      $input: checkboxes[0],
      $label: labelNode
    };
  }
  const textarea = inputs.find(input => input.tagName === "TEXTAREA");
  if (textarea) return {
    type: FIELD_TYPE.TEXT,
    label,
    required,
    $input: textarea,
    $label: labelNode
  };
  const textInput = inputs.find(isTextLikeInput);
  if (textInput) return {
    type: FIELD_TYPE.TEXT,
    label,
    required,
    $input: textInput,
    $label: labelNode
  };
  if (!isPhoneNumberLabel(label)) {
    const combobox = inputs.find(input => input.tagName === "INPUT" && input.getAttribute("role") === "combobox");
    if (combobox) {
      const shouldHydrate = options.shouldHydrateSelectOptions?.(label, combobox) ?? true;
      const comboboxOptions = shouldHydrate ? await openAndCollectComboboxOptions(combobox) : getComboboxOptions(combobox);
      return {
        type: FIELD_TYPE.SELECT,
        label,
        required,
        options: comboboxOptions,
        $input: combobox,
        $label: labelNode
      };
    }
  }
  const selectElement = inputs.find(input => input.tagName === "SELECT");
  if (selectElement) {
    const selectOptions = Array.from(selectElement.options).map(option => option.textContent?.trim() || option.value);
    return {
      type: FIELD_TYPE.SELECT,
      label,
      required,
      options: selectOptions.filter(optionText => optionText),
      $input: selectElement,
      $label: labelNode
    };
  }
  return null;
}
async function extractApplyItemRules(options) {
  const entries = [];
  const applyItems = getApplyItems();
  for (const applyItem of applyItems) {
    const rule = await extractApplyItemRule(applyItem, options);
    if (rule) entries.push({
      rule,
      field: applyItem
    });
  }
  return addEightfoldConditionalContexts(entries);
}
async function extractFieldRule(field, options) {
  const hasInstruction = !!getFirstOwnedNode('.//div[contains(@class, "instruction-") or contains(@class, "readMoreWrapper-")]', field);
  if (hasInstruction && !getFirstOwnedNode(".//input | .//textarea | .//select", field)) return null;
  const labelNode = getFirstOwnedNode('.//label[contains(@id, "_label")]', field);
  const legendNode = getFirstOwnedNode('.//legend[contains(@id, "_legend")]', field);
  let label = "";
  if (labelNode) label = (labelNode.textContent || "").trim();else if (legendNode) label = (legendNode.textContent || "").trim();
  if (!label) return null;
  const rawLabel = label;
  label = disambiguateFieldLabel(field, rawLabel);
  const isCountryField = isEightfoldCountryLabel(label);
  const required = isFieldRequired(field, labelNode, legendNode) || isLastNameLabel(rawLabel);
  const phoneGroup = getPhoneFieldGroup(field, label);
  if (phoneGroup) {
    const {
      phoneCodeInput,
      phoneInput,
      countryLabel,
      numberLabel
    } = phoneGroup;
    const phoneRules = [];
    if (phoneCodeInput) {
      const shouldHydrateCountry = options.shouldHydrateSelectOptions?.(countryLabel, phoneCodeInput) ?? true;
      const countryOptions = shouldHydrateCountry ? await openAndCollectComboboxOptions(phoneCodeInput) : getComboboxOptions(phoneCodeInput);
      phoneRules.push({
        type: FIELD_TYPE.SELECT,
        label: countryLabel,
        required,
        options: countryOptions,
        $input: phoneCodeInput,
        $label: labelNode || legendNode
      });
    }
    if (phoneInput) phoneRules.push({
      type: FIELD_TYPE.TEXT,
      label: numberLabel,
      required,
      $input: phoneInput,
      $label: labelNode || legendNode
    });
    return phoneRules.length > 0 ? phoneRules : null;
  }
  if (isCountryField) {
    const countryInput = getFirstOwnedNode('.//input[@role="combobox" or @role="textbox" or contains(@data-test-id, "Country")]', field);
    return countryInput ? {
      type: FIELD_TYPE.SELECT,
      label,
      required,
      options: [],
      $input: countryInput,
      $label: labelNode || legendNode
    } : null;
  }
  if (isLinkedInLabel(label)) {
    const linkedInInput = findLinkedInInput(field);
    return linkedInInput ? {
      type: FIELD_TYPE.TEXT,
      label,
      required,
      $input: linkedInInput,
      $label: labelNode || legendNode
    } : null;
  }
  const combobox = getFirstOwnedNode('.//input[@role="combobox"]', field);
  if (combobox) {
    const isUnfillable = isMicrosoftEightfoldHost() && isUnfillableMicrosoftLabel(label);
    const shouldHydrate = options.shouldHydrateSelectOptions?.(label, combobox) ?? true;
    const comboboxOptions = isUnfillable || !shouldHydrate ? [] : await openAndCollectComboboxOptions(combobox);
    return {
      type: FIELD_TYPE.SELECT,
      label,
      required,
      options: comboboxOptions,
      $input: combobox,
      $label: labelNode || legendNode
    };
  }
  {
    const textInput = findOwnedTextInput(field);
    if (textInput) return {
      type: FIELD_TYPE.TEXT,
      label,
      required,
      $input: textInput,
      $label: labelNode || legendNode
    };
  }
  const textarea = getFirstOwnedNode(".//textarea", field);
  if (textarea) return {
    type: FIELD_TYPE.TEXT,
    label,
    required,
    $input: textarea,
    $label: labelNode || legendNode
  };
  const checkboxes = getOwnedNodes('.//input[@type="checkbox"]', field);
  if (checkboxes.length > 0) {
    const checkboxLabels = checkboxes.map(checkbox => {
      const checkboxLabel = getFirstOwnedNode(`//label[@for="${checkbox.id}"]`);
      return checkboxLabel?.textContent?.trim() || checkbox.value || "";
    });
    return {
      type: FIELD_TYPE.CHECKBOX,
      label,
      required,
      options: checkboxLabels.filter(checkboxOption => checkboxOption),
      $checkboxs: checkboxes,
      $input: checkboxes[0],
      $label: labelNode || legendNode
    };
  }
  const radios = getOwnedNodes('.//input[@type="radio"]', field);
  if (radios.length > 0) {
    const radioLabels = radios.map(radio => {
      const radioLabel = getFirstOwnedNode(`//label[@for="${radio.id}"]`);
      return radioLabel?.textContent?.trim() || radio.value || "";
    });
    return {
      type: FIELD_TYPE.RADIOGROUP,
      label,
      required,
      options: radioLabels.filter(radioOption => radioOption),
      $radioParent: field,
      $input: radios[0],
      $label: labelNode || legendNode
    };
  }
  const selectElement = getFirstOwnedNode(".//select", field);
  if (selectElement) {
    const selectOptions = Array.from(selectElement.options).map(option => option.textContent?.trim() || option.value);
    return {
      type: FIELD_TYPE.SELECT,
      label,
      required,
      options: selectOptions.filter(optionText => optionText),
      $input: selectElement,
      $label: labelNode || legendNode
    };
  }
  return null;
}
export async function getFormSnapshot() {
  const snapshot = {};
  const fields = getOrderedNodesSafe('//div[contains(@class, "field-")]');
  if (fields.length === 0) return await getApplyItemFormSnapshot();
  for (const field of fields) {
    if (!isEightfoldElementAvailable(field)) continue;
    const labelNode = getFirstOwnedNode('.//label[contains(@id, "_label")]', field);
    const legendNode = getFirstOwnedNode('.//legend[contains(@id, "_legend")]', field);
    let label = "";
    if (labelNode) label = (labelNode.textContent || "").trim();else if (legendNode) label = (legendNode.textContent || "").trim();
    if (!label) continue;
    label = disambiguateFieldLabel(field, label);
    const phoneGroup = getPhoneFieldGroup(field, label);
    if (phoneGroup) {
      const {
        phoneCodeInput,
        phoneInput,
        countryLabel,
        numberLabel
      } = phoneGroup;
      if (phoneCodeInput) snapshot[countryLabel] = phoneCodeInput.value || "";
      if (phoneInput) snapshot[numberLabel] = phoneInput.value || "";
      if (phoneCodeInput || phoneInput) continue;
    }
    if (isLinkedInLabel(label)) {
      const linkedInInput = findLinkedInInput(field);
      if (linkedInInput) snapshot[label] = linkedInInput.value;
      continue;
    }
    const combobox = getFirstOwnedNode('.//input[@role="combobox"]', field);
    if (combobox) {
      const comboboxValue = combobox.value || combobox.parentElement?.textContent?.trim() || "";
      snapshot[label] = comboboxValue;
      continue;
    }
    const textInput = findOwnedTextInput(field);
    if (textInput) {
      snapshot[label] = textInput.value;
      continue;
    }
    const textarea = getFirstOwnedNode(".//textarea", field);
    if (textarea) {
      snapshot[label] = textarea.value;
      continue;
    }
    const checkboxes = getOwnedNodes('.//input[@type="checkbox"]', field);
    if (checkboxes.length > 0) {
      const checkedValues = checkboxes.filter(checkbox => checkbox.checked).map(checkedCheckbox => {
        const wrappingLabel = checkedCheckbox.closest("label");
        return wrappingLabel && wrappingLabel.textContent?.trim() || checkedCheckbox.value;
      });
      snapshot[label] = checkedValues;
      continue;
    }
    const radios = getOwnedNodes('.//input[@type="radio"]', field);
    if (radios.length > 0) {
      const checkedRadio = radios.find(radio => radio.checked);
      if (checkedRadio) {
        const radioLabel = getFirstOwnedNode(`//label[@for="${checkedRadio.id}"]`);
        snapshot[label] = radioLabel?.textContent?.trim() || checkedRadio.value || "";
        continue;
      }
    }
  }
  return snapshot;
}
async function getApplyItemFormSnapshot() {
  const snapshot = {};
  const applyItems = getApplyItems();
  for (const applyItem of applyItems) {
    const rule = await extractApplyItemRule(applyItem);
    if (!rule) continue;
    if (rule.type === FIELD_TYPE.CHECKBOX) {
      snapshot[rule.label] = (rule.$checkboxs || []).filter(checkbox => {
        const checkboxInput = checkbox;
        const className = checkbox.getAttribute("class") || "";
        return checkboxInput.checked || className.includes("fa-check") || className.includes("checked");
      }).map(checkedCheckbox => checkedCheckbox.getAttribute("aria-label") || checkedCheckbox.textContent?.trim() || checkedCheckbox.value || "").filter(checkedLabel => checkedLabel);
      continue;
    }
    const input = rule.$input;
    if (input) {
      if (rule.type === FIELD_TYPE.SELECT && input.tagName === "SELECT") {
        const selectedOption = input.selectedOptions?.[0];
        snapshot[rule.label] = selectedOption?.textContent?.trim() || input.value || "";
        continue;
      }
      snapshot[rule.label] = input.value || input.textContent?.trim() || "";
    }
  }
  return snapshot;
}
export function getDataPrivacyAgreementButton() {
  const confirmButton = document.querySelector('#confirmUploadResume[data-test-id="confirm-upload-resume"]');
  return confirmButton;
}
