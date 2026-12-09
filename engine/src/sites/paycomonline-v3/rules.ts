import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodesSafe, getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { PAYCOM_PHONE_COUNTRY_CODE_OPTIONS } from "./phone-country-options";
import { getPaycomContactDialog } from "./contact-dialog";
import { isPaycomAgreementCheckbox, readPaycomAgreementState } from "./agreement";
import { hasPaycomSignInDialog, isPaycomSignInCredential } from "./signin-credentials";
import { SECTION_CONFIGS, GROUP_TYPES, MAX_DEPTH } from "../../constants/sites/paycomonline-v3";
export async function getRules() {
  if (hasPaycomSignInDialog()) return [];
  const rules = [];
  const processedElements = new Set();
  const contactDialog = getPaycomContactDialog();
  if (contactDialog) {
    await collectRules(contactDialog, rules, processedElements);
    return rules;
  }
  for (const sectionConfig of SECTION_CONFIGS) {
    const sectionElement = document.getElementById(sectionConfig.id);
    if (sectionElement) if (sectionConfig.type === "normal") await collectRules(sectionElement, rules, processedElements);else {
      await ensureSectionEntry(sectionElement, sectionConfig);
      await collectComplexSectionRules(sectionElement, sectionConfig, rules, processedElements);
    }
  }
  if (rules.length === 0) await collectRules(document.body, rules, processedElements);
  return rules;
}
export async function getFormSnapshot() {
  const rules = await getRules();
  const snapshot = {};
  const getRuleValue = rule => {
    if (rule.type === FIELD_TYPE.TEXT) return rule.$input?.value ?? null;
    if (rule.type === FIELD_TYPE.SELECT) {
      const select = rule.$input;
      if (!select) return null;
      const selectedOption = select.options?.[select.selectedIndex];
      return selectedOption?.text?.trim() || null;
    }
    if (rule.type === FIELD_TYPE.LISTBOX) return rule.$input?.textContent?.trim() || null;
    if (rule.type === FIELD_TYPE.CHECKBOX) {
      const checkboxes = rule.$checkboxs;
      return Array.isArray(checkboxes) ? checkboxes.length === 1 && isPaycomAgreementCheckbox(checkboxes[0]) ? readPaycomAgreementState()?.checked ? [rule.label] : [] : checkboxes.filter(checkbox => checkbox.checked).map(checkbox => checkbox.value || "on") : rule.$input?.checked ?? null;
    }
    if (rule.type === FIELD_TYPE.RADIOGROUP) {
      const radioParent = rule.$radioParent;
      if (!radioParent) return null;
      const radios = getOrderedNodesSafe(".//input[@type='radio']", radioParent);
      const checkedRadio = radios.find(radio => radio.checked) ?? null;
      if (!checkedRadio) return null;
      let radioValue = checkedRadio.value;
      if (checkedRadio.id) {
        const radioLabel = getFirstOrderedNodeSafe(`//label[@for='${checkedRadio.id}']`);
        if (radioLabel) radioValue = radioLabel.textContent?.trim() || radioValue;
      }
      return radioValue;
    }
    if (rule.type === FIELD_TYPE.DATE) {
      const dateContainer = rule.$input;
      if (!dateContainer) return null;
      const dateInputs = getOrderedNodesSafe(".//input", dateContainer);
      const dateParts = dateInputs.map(dateInput => dateInput.value || "").filter(Boolean);
      return dateParts.length ? dateParts.join("/") : null;
    }
    return null;
  };
  const isEmptyValue = value => value == null || value === "" || Array.isArray(value) && value.length === 0;
  const collectValues = (rules, target) => {
    for (const rule of rules) {
      const children = rule.children;
      if (Array.isArray(children) && children.length > 0) {
        if (GROUP_TYPES.has(rule.type)) {
          const entries = [];
          for (const entry of children) {
            const entryChildren = entry.children;
            const entrySnapshot = {};
            if (Array.isArray(entryChildren) && entryChildren.length > 0) collectValues(entryChildren, entrySnapshot);else collectValues([entry], entrySnapshot);
            if (Object.keys(entrySnapshot).length > 0) entries.push(entrySnapshot);
          }
          if (entries.length > 0) target[rule.label] = entries;
        } else collectValues(children, target);
        continue;
      }
      const label = rule.label;
      if (!label) continue;
      const value = getRuleValue(rule);
      if (!isEmptyValue(value)) target[label] = value;
    }
  };
  collectValues(rules, snapshot);
  return snapshot;
}
async function ensureSectionEntry(section, sectionConfig) {
  if (!sectionConfig.entryHeaderPattern || !sectionConfig.addButtonText) return;
  const hasEntry = getOrderedNodesSafe(".//h3[contains(text(), '#')]", section).some(heading => sectionConfig.entryHeaderPattern.test(heading.textContent || ""));
  if (hasEntry) return;
  const addButton = findButtonByText(section, sectionConfig.addButtonText);
  if (addButton) {
    addButton.click();
    for (let attempt = 0; attempt < 15; attempt++) {
      await delay(150);
      const hasEntryNow = getOrderedNodesSafe(".//h3[contains(text(), '#')]", section).some(heading => sectionConfig.entryHeaderPattern.test(heading.textContent || ""));
      if (hasEntryNow) return;
    }
  }
}
function findButtonByText(container, buttonText) {
  const buttons = getOrderedNodesSafe(".//button", container);
  for (const button of buttons) {
    const text = button.textContent?.trim() || "";
    if (text.includes(buttonText)) return button;
  }
  return null;
}
async function collectRules(container, rules, processedElements) {
  const candidates = getOrderedNodesSafe(`
        .//*[contains(@id, '-field')] |
        .//*[@data-floating-error-notice-type='date'] |
        .//input[not(@type='hidden')] |
        .//button[@data-testid='international-phone-button'] |
        .//select |
        .//textarea |
        .//*[@role='radiogroup'] |
        .//*[@role='listbox'] |
        .//iframe
        `, container);
  for (const candidate of candidates) if (!processedElements.has(candidate)) if (!isInsideProcessed(candidate, processedElements)) await processCandidate(candidate, rules, processedElements);
}
async function collectComplexSectionRules(section, sectionConfig, rules, processedElements) {
  const headings = getOrderedNodesSafe(".//h3[contains(text(), '#')]", section);
  const entryHeaders = headings.filter(heading => !sectionConfig.entryHeaderPattern || sectionConfig.entryHeaderPattern.test(heading.textContent || ""));
  if (entryHeaders.length === 0) {
    await collectRules(section, rules, processedElements);
    return;
  }
  const entries = [];
  const wrapType = sectionConfig.wrapType ?? FIELD_TYPE.SECTION;
  const sectionLabel = sectionConfig.label ?? (wrapType === FIELD_TYPE.EDUCATION ? "Education" : "Employment");
  for (let i = 0; i < entryHeaders.length; i++) {
    const entryHeader = entryHeaders[i];
    const nextEntryHeader = entryHeaders[i + 1];
    const entryRules = [];
    const candidates = getOrderedNodesSafe(`
        .//*[contains(@id, '-field')] |
        .//*[@data-floating-error-notice-type='date'] |
        .//input[not(@type='hidden')] |
        .//button[@data-testid='international-phone-button'] |
        .//select |
        .//textarea |
        .//*[@role='radiogroup'] |
        .//*[@role='listbox'] |
        .//iframe
      `, section);
    const entryCandidates = candidates.filter(candidate => {
      if (processedElements.has(candidate) || isInsideProcessed(candidate, processedElements)) return false;
      const isAfterHeader = entryHeader.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING;
      const isBeforeNextHeader = !nextEntryHeader || candidate.compareDocumentPosition(nextEntryHeader) & Node.DOCUMENT_POSITION_FOLLOWING;
      return isAfterHeader && isBeforeNextHeader;
    });
    for (const candidate of entryCandidates) if (!processedElements.has(candidate)) await processCandidate(candidate, entryRules, processedElements);
    if (entryRules.length > 0) entries.push({
      label: `${sectionLabel} ${i + 1}`,
      required: true,
      type: wrapType,
      children: entryRules,
      options: entryRules.map(rule => ({
        label: rule.label,
        type: rule.type,
        options: "options" in rule ? rule.options : undefined
      }))
    });
  }
  if (entries.length > 0) {
    const shouldDedupeOptions = wrapType === FIELD_TYPE.EDUCATION || wrapType === FIELD_TYPE.EMPLOYMENT;
    const seenOptionKeys = new Set();
    const sectionOptions = shouldDedupeOptions ? entries.flatMap(entry => entry.options).filter(option => {
      const optionKey = JSON.stringify(option);
      return !seenOptionKeys.has(optionKey) && (seenOptionKeys.add(optionKey), true);
    }) : entries.map(entry => ({
      label: entry.label,
      type: entry.type,
      options: "options" in entry ? entry.options : undefined
    }));
    rules.push({
      label: sectionLabel,
      required: true,
      type: wrapType,
      children: entries,
      options: sectionOptions
    });
  }
}
async function processCandidate(element, rules, processedElements) {
  if (isInsideProcessed(element, processedElements) || isPaycomSignInCredential(element) || isIgnoredPaycomCandidate(element)) return;
  let rule = null;
  if (isPaycomPhoneCountryButton(element)) {
    rule = buildPhoneCountryRule(element);
    rules.push(rule);
    processedElements.add(element);
    return;
  }
  if (element.getAttribute("role") === "radiogroup" || element.id && element.id.includes("-field") && getFirstOrderedNodeSafe(".//fieldset", element)) {
    if (element.id === "authorization-acknowledge-disclosure-field" && (element.tagName === "BUTTON" || element.tagName === "INPUT")) return;
    const radioGroup = element.getAttribute("role") === "radiogroup" ? element : getFirstOrderedNodeSafe(".//*[@role='radiogroup']", element);
    if (radioGroup && (rule = await buildRadioGroupRule(radioGroup, element))) {
      rules.push(rule);
      processedElements.add(element);
      processedElements.add(radioGroup);
      getOrderedNodesSafe(".//input", element).forEach(input => processedElements.add(input));
      return;
    }
  }
  if (element.tagName === "INPUT" && element.type === "radio") {
    const radioContainer = element.closest("fieldset") || element.closest('[id$="-field"]') || element.parentElement?.parentElement;
    if (radioContainer && !processedElements.has(radioContainer)) {
      const radioGroup = getFirstOrderedNodeSafe(".//*[@role='radiogroup']", radioContainer) || radioContainer;
      if (rule = await buildRadioGroupRule(radioGroup, radioContainer)) {
        rules.push(rule);
        processedElements.add(radioContainer);
        getOrderedNodesSafe(".//input", radioContainer).forEach(input => processedElements.add(input));
        return;
      }
    }
  }
  if (element.getAttribute("data-floating-error-notice-type") === "date" && (rule = await buildDateRule(element))) {
    rules.push(rule);
    processedElements.add(element);
    getOrderedNodesSafe(".//input", element).forEach(input => processedElements.add(input));
    return;
  }
  if (element.getAttribute("role") === "listbox" && !element.querySelector("ul")) {
    const innerField = getFirstOrderedNodeSafe(".//input | .//select", element);
    if (innerField && !processedElements.has(innerField) && (rule = await buildInputRule(innerField, element))) {
      rules.push(rule);
      processedElements.add(element);
      processedElements.add(innerField);
      return;
    }
  }
  if (element.tagName === "IFRAME") {
    const iframeRule = await buildIframeRule(element);
    if (iframeRule) {
      rules.push(iframeRule);
      processedElements.add(element);
      return;
    }
  }
  if (["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(element.tagName)) {
    if (element.tagName === "TEXTAREA" && !element.hasAttribute("aria-label") || element.tagName === "BUTTON" && (!element.id || !element.id.startsWith("CheckboxOuterID-"))) return;
    const inputType = element.getAttribute("type")?.toLowerCase();
    if (inputType === "radio") return;
    if (rule = await buildInputRule(element)) {
      rules.push(rule);
      processedElements.add(element);
    }
  }
}
export function isIgnoredPaycomCandidate(element) {
  const tagName = element.tagName.toUpperCase();
  const id = element.getAttribute("id") || "";
  const name = element.getAttribute("name") || "";
  if (tagName === "TEXTAREA") return isCaptchaResponseTextarea(id, name);
  if (tagName !== "IFRAME") return false;
  const src = element.getAttribute("src") || "";
  const title = element.getAttribute("title") || "";
  return !!(isCaptchaIframe(src, title) || isHiddenIframe(element));
}
export function isPaycomPhoneCountryButton(element) {
  return element.tagName === "BUTTON" && element.getAttribute("data-testid") === "international-phone-button";
}
export function getPaycomPhoneCountryCodeOptions() {
  return [...PAYCOM_PHONE_COUNTRY_CODE_OPTIONS];
}
function buildPhoneCountryRule(countryButton) {
  const phoneInput = document.querySelector<HTMLInputElement>('input[data-testid*="internationalphonenumbers"], input[name*="phone" i][type="text"]');
  const phoneContainer = countryButton.closest(".uiLibIntPhone") || countryButton.closest('[aria-label*="Phone" i]');
  return {
    label: "Phone Country Code",
    required: !!(phoneInput?.required || String(phoneContainer?.className || "").includes("required")),
    type: FIELD_TYPE.LISTBOX,
    $input: countryButton,
    options: getPaycomPhoneCountryCodeOptions()
  };
}
export const getPaycomPhoneCountryCodeOptionsForTests = getPaycomPhoneCountryCodeOptions;
function isCaptchaResponseTextarea(id, name) {
  const identifier = `${id} ${name}`.toLowerCase();
  return /(?:^|[-_])(?:g-)?recaptcha-response|(?:^|[-_])h-captcha-response|(?:^|[-_])captcha-response/.test(identifier);
}
function isCaptchaIframe(src, title) {
  const descriptor = `${src} ${title}`.toLowerCase();
  return /hcaptcha|recaptcha|captcha/.test(descriptor);
}
function isHiddenIframe(iframe) {
  const inlineStyle = iframe.getAttribute("style") || "";
  const ariaHidden = iframe.getAttribute("aria-hidden");
  if (ariaHidden === "true" || /display\s*:\s*none|visibility\s*:\s*hidden/i.test(inlineStyle)) return true;
  const rect = iframe.getBoundingClientRect?.();
  return !!(rect && (rect.width === 0 || rect.height === 0));
}
async function buildRadioGroupRule(radioGroup, container) {
  const labelElement = findRadioGroupLabel(container) || findRadioGroupLabel(radioGroup);
  const label = labelElement ? cleanLabel(labelElement.textContent || "") : getAssociatedLabelText(container) || getFallbackLabel(container) || "";
  if (!label || /^(yes|no)$/i.test(label)) return null;
  const radios = getOrderedNodesSafe(".//input[@type='radio']", radioGroup);
  const optionLabels = radios.map(radio => {
    const optionText = radio.closest("label")?.textContent?.trim() || radio.value;
    return optionText.replace(/^Yes|^No/, "").trim() || optionText;
  }).filter(optionLabel => optionLabel);
  const options = optionLabels.length > 0 ? optionLabels : ["Yes", "No"];
  return {
    label,
    required: isRequiredField(container, labelElement),
    type: FIELD_TYPE.RADIOGROUP,
    $input: radios[0],
    $radioParent: radioGroup,
    options
  };
}
async function buildDateRule(dateContainer) {
  let labelElement = null;
  const dateLabelDiv = getFirstOrderedNodeSafe(".//div[text()[contains(., 'Date')]]", dateContainer);
  let label = "";
  return (dateLabelDiv && dateLabelDiv.textContent && (label = cleanLabel(dateLabelDiv.textContent)), label || (label = getAssociatedLabelText(dateContainer)), !label && (labelElement = findPrecedingLabelElement(dateContainer)) && (label = cleanLabel(labelElement.textContent || "")), label || (label = getFallbackLabel(dateContainer)), label) ? {
    label,
    required: isRequiredField(dateContainer, labelElement),
    type: FIELD_TYPE.DATE,
    $input: dateContainer,
    $label: dateContainer
  } : null;
}
async function buildIframeRule(iframe) {
  let labelElement = null;
  let ancestor = iframe.parentElement;
  for (let depth = 0; depth < 5 && ancestor; depth++) {
    const innerTypography = ancestor.querySelector('p[data-testid="typography"]');
    const previousSibling = ancestor.previousElementSibling;
    let siblingTypography = null;
    if (previousSibling) siblingTypography = previousSibling.tagName === "P" && previousSibling.getAttribute("data-testid") === "typography" ? previousSibling : previousSibling.querySelector('p[data-testid="typography"]');
    if (innerTypography && hasMeaningfulText(innerTypography)) {
      labelElement = innerTypography;
      break;
    }
    if (siblingTypography && hasMeaningfulText(siblingTypography)) {
      labelElement = siblingTypography;
      break;
    }
    ancestor = ancestor.parentElement;
  }
  if (!labelElement) labelElement = findPrecedingLabelElement(iframe);
  if (!labelElement) return null;
  const label = cleanLabel(labelElement.textContent || "");
  return label ? {
    label,
    required: isRequiredField(iframe, labelElement),
    type: FIELD_TYPE.TEXT,
    $input: iframe,
    $label: labelElement
  } : null;
}
async function buildInputRule(input, container?) {
  if (input.id === "authorization-acknowledge-disclosure-field" && input.tagName === "INPUT") return null;
  const phoneLabel = getPaycomInternationalPhoneNumberLabel(input);
  let labelText = phoneLabel || getAssociatedLabelText(input);
  let labelElement = null;
  let isCheckbox = input.getAttribute("type") === "checkbox";
  if (phoneLabel) console.info("[Paycom-v3][rules] international phone label resolved", {
    inputId: input.id,
    labelSource: "aria-label"
  });
  if (input.id && input.id.startsWith("CheckboxOuterID-")) isCheckbox = true;
  if (input.id) labelElement = document.querySelector(`label[for="${input.id}"]`);
  if (!labelElement) labelElement = input.closest("label");
  if (labelElement) {
    const labelFor = labelElement.getAttribute("for");
    if (labelFor && labelFor !== input.id) labelElement = null;
  }
  if (container && !labelText) {
    const containerLabel = findPrecedingLabelElement(container);
    if (containerLabel) labelText = cleanLabel((labelElement = containerLabel).textContent || "");
  }
  if (labelText && /^(text question|.*-field.*)$/i.test(labelText)) {
    const precedingLabel = findPrecedingLabelElement(input);
    if (precedingLabel && (precedingLabel.textContent?.trim().length || 0) > labelText.length) labelText = cleanLabel((labelElement = precedingLabel).textContent || "");
  }
  if (!labelText && !isCheckbox && (labelElement = findPrecedingLabelElement(container || input))) labelText = cleanLabel(labelElement.textContent || "");
  if (!(labelText || isCheckbox)) labelText = getFallbackLabel(input);
  if (!labelText && !isCheckbox) return null;
  let label = labelText;
  if (isCheckbox && !label) label = input.closest("label")?.textContent?.trim() || getFirstOrderedNodeSafe("./following-sibling::div//p", input.parentElement)?.textContent?.trim() || "";
  if (!label && !isCheckbox) return null;
  if (input.tagName === "SELECT") {
    const options = Array.from(input.options).map(option => option.text).filter(text => text);
    const lowerOptions = options.map(text => text.toLowerCase());
    if (lowerOptions.includes("hour") && lowerOptions.includes("year") && (lowerOptions.includes("week") || lowerOptions.includes("month"))) label = "Pay period";
    if (label === "Institution Type" || lowerOptions.includes("university") && lowerOptions.includes("high school")) label = "Institution Type";
    return {
      label,
      required: isRequiredField(input, labelElement),
      type: FIELD_TYPE.SELECT,
      $input: input,
      options
    };
  }
  if (isCheckbox) return {
    label,
    required: isRequiredField(input, labelElement),
    type: FIELD_TYPE.CHECKBOX,
    $checkboxs: [input],
    options: []
  };
  if (input.getAttribute("type") === "file") return null;
  if (input.tagName === "BUTTON" && input.hasAttribute("aria-label")) {
    const ariaLabel = cleanLabel(input.getAttribute("aria-label") || "");
    const normalizedLabel = cleanLabel(label);
    if (!ariaLabel.includes(normalizedLabel) && !normalizedLabel.includes(ariaLabel)) return null;
  }
  return {
    label,
    required: isRequiredField(input, labelElement),
    type: FIELD_TYPE.TEXT,
    $input: input
  };
}
function findRadioGroupLabel(container) {
  const precedingLabel = findPrecedingLabelElement(container);
  if (precedingLabel) return precedingLabel;
  const labelElement = getFirstOrderedNodeSafe(".//label | .//span[@label]", container);
  return labelElement;
}
function findPrecedingLabelElement(element) {
  let current = element;
  let depth = 0;
  while (current && depth < MAX_DEPTH) {
    let sibling = current.previousElementSibling;
    while (sibling) {
      const typographyNodes = sibling.querySelectorAll('p[data-testid="typography"]');
      for (const typography of Array.from(typographyNodes)) if (hasMeaningfulText(typography)) return typography;
      if (sibling.tagName === "P" && sibling.getAttribute("data-testid") === "typography" && hasMeaningfulText(sibling)) return sibling;
      const paragraphs = sibling.querySelectorAll("p");
      for (const paragraph of Array.from(paragraphs)) if (hasMeaningfulText(paragraph, 5)) return paragraph;
      if (sibling.tagName === "P" && hasMeaningfulText(sibling, 5) || /^H[1-6]$/.test(sibling.tagName) && hasMeaningfulText(sibling) || sibling.tagName === "LABEL" && hasMeaningfulText(sibling)) return sibling;
      if ((sibling.tagName === "SPAN" || sibling.tagName === "DIV") && hasMeaningfulText(sibling, 2, 100)) {
        const nestedField = sibling.querySelector("input, select, textarea");
        if (!nestedField) return sibling;
      }
      sibling = sibling.previousElementSibling;
    }
    current = current.parentElement;
    depth++;
  }
  return null;
}
function hasMeaningfulText(element, minLength = 2, maxLength = 1000) {
  const text = element.textContent?.trim();
  return !(!text || text.length <= minLength || maxLength < 1000 && text.length > maxLength || /^\d+\.?$/.test(text));
}
function getSelectLabelContainer(select) {
  if (select.tagName !== "SELECT") return null;
  const labelContainer = select.closest("[label]");
  const fields = labelContainer?.querySelectorAll("input, select, textarea");
  return fields?.length === 1 && fields[0] === select ? labelContainer : null;
}
function getAssociatedLabelText(element) {
  if (element.id) {
    const forLabel = document.querySelector(`label[for="${element.id}"]`);
    if (forLabel) return cleanLabel(forLabel.textContent || "");
  }
  const wrappingLabel = element.closest("label");
  if (wrappingLabel) {
    const labelClone = wrappingLabel.cloneNode(true);
    const nestedFields = labelClone.querySelectorAll("input, select, textarea");
    nestedFields.forEach(field => field.remove());
    return cleanLabel(labelClone.textContent || "");
  }
  const labelContainer = getSelectLabelContainer(element);
  return labelContainer ? cleanLabel(labelContainer.getAttribute("label") || "") : "";
}
export function getPaycomInternationalPhoneNumberLabel(input) {
  if (input.tagName !== "INPUT" || !input.closest(".uiLibIntPhone")) return "";
  const testId = input.getAttribute("data-testid") || "";
  return testId.endsWith("internationalphonenumbers") ? cleanLabel(input.getAttribute("aria-label") || "") || "Phone Number" : "";
}
export const getPaycomInternationalPhoneNumberLabelForTests = getPaycomInternationalPhoneNumberLabel;
function getFallbackLabel(element) {
  const labelContainer = element.tagName === "SELECT" ? getSelectLabelContainer(element) : element.closest("[label]");
  if (labelContainer) {
    const labelAttribute = cleanLabel(labelContainer.getAttribute("label") || "");
    if (labelAttribute || element.tagName !== "SELECT") return labelAttribute;
  }
  if (element.getAttribute("aria-label")) {
    const ariaLabel = element.getAttribute("aria-label") || "";
    if (!/field|question/i.test(ariaLabel) || ariaLabel.length > 30) return cleanLabel(ariaLabel);
  }
  return "";
}
function cleanLabel(text) {
  return text.replace(/\*/g, "").trim();
}
function isRequiredField(element, labelElement) {
  if (element.hasAttribute("required") || element.getAttribute("aria-required") === "true") return true;
  if (labelElement) {
    if (labelElement.textContent?.includes("*")) return true;
    const nextSibling = labelElement.nextElementSibling;
    if (nextSibling && nextSibling.tagName === "SPAN" && nextSibling.textContent?.includes("*")) return true;
  }
  const parentDiv = element.closest("div");
  return !!(parentDiv && parentDiv.textContent?.includes("*")) && parentDiv.children.length < 5;
}
function isInsideProcessed(element, processedElements) {
  let ancestor = element.parentElement;
  while (ancestor) {
    if (processedElements.has(ancestor)) return true;
    ancestor = ancestor.parentElement;
  }
  return false;
}
