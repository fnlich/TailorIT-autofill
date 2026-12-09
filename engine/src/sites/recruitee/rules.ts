import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe, getOrderedNodesSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { getRecruiteePhoneCountriesViaFiber } from "./fiber";
import { getRecruiteeSalaryDescription } from "./salary";
import { RECRUITEE_PHONE_COUNTRY_CODE_LABEL, formatRecruiteePhoneCountryOption, RECRUITEE_LOCAL_PHONE_DESCRIPTION, getRecruiteeDialCode, readRecruiteeNationalNumber, normalizeRecruiteePhoneText, findRecruiteePhoneCountryOption } from "./phone-country-code";
export async function extractRules() {
  const rules = [];
  const applyButton = getFirstOrderedNodeSafe('.//button[@data-cy="apply-button-nav" or @data-cy="apply-button"]', document.body) as HTMLButtonElement;
  if (applyButton) {
    applyButton.click();
    await delay(500);
  }
  const fieldContainers = getOrderedNodesSafe(".//fieldset[not(ancestor::fieldset)]/div | .//fieldset[not(ancestor::fieldset)]/section", document.body);
  for (const fieldContainer of fieldContainers) {
    const labelSections = [];
    const seenLabels = new Set();
    let candidateLabel = getFirstOrderedNodeSafe("./label[@for]", fieldContainer);
    if (candidateLabel) {
      const fieldSection = getFirstOrderedNodeSafe("./div", fieldContainer);
      if (fieldSection) labelSections.push({
        labelElement: candidateLabel,
        section: fieldSection
      });
      seenLabels.add(candidateLabel);
    }
    const subSections = getOrderedNodesSafe("./div | .//section", fieldContainer);
    if (subSections.length > 0) for (const subSection of subSections) {
      const choiceFieldset = getFirstOrderedNodeSafe('.//fieldset[.//input[@type="radio"] or .//input[@type="checkbox"]][not(.//fieldset[.//input[@type="radio"] or .//input[@type="checkbox"]])]', subSection);
      if (choiceFieldset) {
        if ((candidateLabel = getFirstOrderedNodeSafe("./legend", choiceFieldset)) && !seenLabels.has(candidateLabel)) {
          labelSections.push({
            labelElement: candidateLabel,
            section: subSection
          });
          seenLabels.add(candidateLabel);
        }
      } else {
        const forLabels = getOrderedNodesSafe(".//label[@for]", subSection);
        for (const forLabel of forLabels) {
          if (seenLabels.has(forLabel)) continue;
          const labelWrapper = forLabel.closest("div");
          if (labelWrapper && subSection.contains(labelWrapper)) {
            labelSections.push({
              labelElement: forLabel,
              section: labelWrapper
            });
            seenLabels.add(forLabel);
          }
        }
      }
    }
    for (const {
      labelElement,
      section
    } of labelSections) {
      let isRequired = false;
      const requiredMarker = getFirstOrderedNodeSafe('.//span[contains(@title, "This field is required and can not be left empty.")]', labelElement);
      if (requiredMarker) isRequired = true;
      const labelText = labelElement.textContent?.trim().replace("*", "") || "";
      if (labelText.trim() === "") continue;
      const fieldRules = await getRule(section, labelText.trim(), isRequired, labelElement);
      if (fieldRules) rules.push(...fieldRules);
    }
  }
  return rules;
}
function isElementVisible(element) {
  if (!element.isConnected || element.matches(":disabled")) return false;
  let currentElement = element;
  while (currentElement) {
    const computedStyle = window.getComputedStyle(currentElement);
    if (currentElement.hidden || computedStyle.display === "none" || computedStyle.visibility === "hidden" || computedStyle.visibility === "collapse") return false;
    currentElement = currentElement.parentElement;
  }
  return true;
}
export async function getRule(section, label, isRequired, labelElement) {
  if (!isElementVisible(section)) return null;
  const select = section.querySelector("select");
  if (select) return !isElementVisible(select) || select.multiple ? null : [{
    type: FIELD_TYPE.SELECT,
    label,
    required: isRequired,
    options: Array.from(select.options).filter(option => !option.disabled && !option.closest("optgroup")?.disabled).map(option => option.textContent?.trim() || option.value),
    $input: select,
    $label: labelElement
  }];
  const radios = getOrderedNodesSafe('.//input[@type="radio"]', section);
  if (radios.length > 0) {
    const radioOptions = radios.map(radio => {
      const radioLabel = section.querySelector(`label[for="${radio.id}"]`);
      const labelSpan = radioLabel?.querySelector("span:last-child");
      return labelSpan?.textContent?.trim() || "";
    }).filter(Boolean);
    return radioOptions.length > 0 ? [{
      type: FIELD_TYPE.RADIOGROUP,
      label,
      required: isRequired,
      options: radioOptions,
      $input: radios[0],
      $label: labelElement,
      $radioParent: section
    }] : null;
  }
  const checkboxes = getOrderedNodesSafe('.//input[@type="checkbox"]', section);
  if (checkboxes.length > 0) {
    const checkboxOptions = checkboxes.map(checkbox => {
      const checkboxLabel = section.querySelector(`label[for="${checkbox.id}"]`);
      const labelSpan = checkboxLabel?.querySelector("span:last-child");
      return labelSpan?.textContent?.trim() || "";
    }).filter(Boolean);
    if (checkboxOptions.length > 0) return [{
      type: FIELD_TYPE.CHECKBOX,
      label,
      required: isRequired,
      $checkboxs: checkboxes,
      $input: checkboxes[0],
      $label: labelElement,
      options: checkboxOptions
    }];
  }
  const textInput = getFirstOrderedNodeSafe('.//input[not(@type="hidden") and not(@type="radio") and not(@type="checkbox") and not(@type="file")] | .//textarea', section);
  if (!textInput || !isElementVisible(textInput)) return null;
  const phoneRules = await getPhoneRules(textInput, label, isRequired, labelElement);
  return phoneRules || [{
    label,
    required: isRequired,
    type: FIELD_TYPE.TEXT,
    $input: textInput,
    $label: labelElement,
    description: getRecruiteeSalaryDescription(label)
  }];
}
async function getPhoneRules(input, label, isRequired, labelElement) {
  const phoneInput = input;
  if (String(phoneInput.type || "").toLowerCase() !== "tel" || phoneInput.name !== "candidate.phone" || !phoneInput.id) return null;
  const phoneInputContainer = phoneInput.closest(".PhoneInput");
  if (!phoneInputContainer) return null;
  const countryButtonId = `country-select-${phoneInput.id}`;
  const countryButton = phoneInputContainer.querySelector(`#${escapeCssIdentifier(countryButtonId)}`);
  if (!countryButton || countryButton.id !== countryButtonId || countryButton.tagName.toUpperCase() !== "BUTTON") return null;
  let countries = [];
  try {
    const fiberResult = await getRecruiteePhoneCountriesViaFiber(countryButton);
    if (fiberResult.success && Array.isArray(fiberResult.options)) countries = fiberResult.options;
  } catch (error) {
    console.warn("[recruitee] Failed to read phone countries via Fiber", error);
  }
  const phoneState = {};
  return [{
    type: FIELD_TYPE.SELECT,
    label: RECRUITEE_PHONE_COUNTRY_CODE_LABEL,
    required: isRequired,
    options: countries.map(formatRecruiteePhoneCountryOption),
    $input: countryButton,
    $label: labelElement,
    __recruiteePhoneField: "country",
    __recruiteePhoneCountries: countries,
    __recruiteePhoneState: phoneState
  }, {
    type: FIELD_TYPE.TEXT,
    label,
    required: isRequired,
    description: RECRUITEE_LOCAL_PHONE_DESCRIPTION,
    $input: phoneInput,
    $label: labelElement,
    __recruiteePhoneField: "number",
    __recruiteePhoneState: phoneState
  }];
}
function escapeCssIdentifier(value) {
  return typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(value) : value.replace(/([ #;?%&,.+*~':"!^$[\]()=>|/@])/g, "\\$1");
}
export function getFormSnapshot(rules) {
  const snapshot = {};
  const dialCodeByState = new Map();
  for (const rule of rules) {
    const label = String(rule?.label || "").trim();
    if (!(!label || /captcha/i.test(label)) && !rule.__machineOnly && rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT) try {
      const phoneRule = rule;
      if (phoneRule.__recruiteePhoneField) {
        if (!isPhoneRuleReadable(phoneRule)) continue;
        snapshot[label] = getPhoneSnapshotValue(phoneRule, dialCodeByState);
        continue;
      }
      const choiceInputs = getChoiceInputs(rule);
      if (choiceInputs) {
        snapshot[label] = choiceInputs.filter(isReadableInput).filter(choice => choice.checked).map(getChoiceLabel).filter(Boolean).join(", ");
        continue;
      }
      const input = rule.$input;
      if (!isReadableInput(input)) continue;
      snapshot[label] = readInputValue(input);
    } catch (error) {
      console.warn(`[recruitee] Failed to read snapshot field "${label}"`, error);
    }
  }
  return snapshot;
}
function getPhoneSnapshotValue(rule, dialCodeByState) {
  if (rule.__recruiteePhoneField === "country") {
    const {
      accessibleCountry,
      matchedCountry
    } = resolveAccessibleCountry(rule.$input, rule.__recruiteePhoneCountries || []);
    const countryDialCode = matchedCountry ? getRecruiteeDialCode(matchedCountry.dialCode) : getExplicitDialCode(rule.__recruiteePhoneState);
    if (rule.__recruiteePhoneState && countryDialCode) dialCodeByState.set(rule.__recruiteePhoneState, countryDialCode);
    return matchedCountry ? formatRecruiteePhoneCountryOption(matchedCountry) : accessibleCountry;
  }
  const phoneValue = String(rule.$input?.value || "");
  const dialCode = rule.__recruiteePhoneState ? dialCodeByState.get(rule.__recruiteePhoneState) : undefined;
  return dialCode && hasDialCodePrefix(phoneValue, dialCode) ? readRecruiteeNationalNumber(phoneValue, dialCode) : phoneValue;
}
function getExplicitDialCode(phoneState) {
  return phoneState?.explicitCountryAttempted && phoneState.explicitCountryResolved && phoneState.dialCode ? getRecruiteeDialCode(phoneState.dialCode) : "";
}
function resolveAccessibleCountry(countryButton, countries) {
  if (!countryButton) return {
    accessibleCountry: "",
    matchedCountry: null
  };
  const candidateTexts = [countryButton.getAttribute?.("aria-label"), countryButton.getAttribute?.("title"), countryButton.textContent].map(normalizeCountryButtonText).filter(Boolean);
  for (const text of candidateTexts) {
    const matchedCountry = matchCountryOption(text, countries);
    if (matchedCountry) return {
      accessibleCountry: text,
      matchedCountry
    };
  }
  return {
    accessibleCountry: candidateTexts[0] || "",
    matchedCountry: null
  };
}
function normalizeCountryButtonText(text) {
  return normalizeWhitespace(text).replace(/^Select country calling code:\s*/i, "");
}
function normalizeWhitespace(value) {
  return String(value || "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
}
function matchCountryOption(text, countries) {
  const normalizedText = normalizeRecruiteePhoneText(text);
  return normalizedText ? countries.find(country => normalizeRecruiteePhoneText(country.countryName) === normalizedText || normalizeRecruiteePhoneText(country.iso2) === normalizedText) || countries.find(country => {
    const normalizedName = normalizeRecruiteePhoneText(country.countryName);
    return !!(normalizedName && normalizedText === `${normalizedName}${normalizedName}`);
  }) || findRecruiteePhoneCountryOption(text, countries) : null;
}
function hasDialCodePrefix(phoneValue, dialCode) {
  return RegExp(`^\\s*\\+\\s*${dialCode}`).test(phoneValue);
}
function getChoiceInputs(rule) {
  if (rule.type === FIELD_TYPE.CHECKBOX) return Array.from(rule.$checkboxs || []);
  if (rule.type === FIELD_TYPE.RADIOGROUP) {
    const radioParent = rule.$radioParent;
    const radios = radioParent?.querySelectorAll?.('input[type="radio"]') || [];
    return Array.from(radios);
  }
  return null;
}
function isReadableInput(input) {
  if (!input) return false;
  const inputType = String(input.type || "").toLowerCase();
  return !["hidden", "file", "submit", "button", "image", "reset"].includes(inputType) && isElementShown(input);
}
function isPhoneRuleReadable(rule) {
  const input = rule.$input;
  return rule.__recruiteePhoneField === "country" ? String(input?.type || "").toLowerCase() === "button" && isElementShown(input) : isReadableInput(input);
}
function isElementShown(element) {
  return !!(element && !element.hidden && !element.closest?.('[hidden], [aria-hidden="true"]') && !isHiddenByStyle(element));
}
function isHiddenByStyle(element) {
  const ownerWindow = element.ownerDocument?.defaultView;
  const getStyle = ownerWindow?.getComputedStyle ? node => ownerWindow.getComputedStyle(node) : typeof window !== "undefined" && typeof window.getComputedStyle === "function" ? node => window.getComputedStyle(node) : null;
  if (!getStyle) return false;
  let currentElement = element;
  while (currentElement) {
    try {
      const computedStyle = getStyle(currentElement);
      const display = String(computedStyle.display || "").toLowerCase();
      const visibility = String(computedStyle.visibility || "").toLowerCase();
      if (display === "none" || visibility === "hidden" || visibility === "collapse") return true;
    } catch {}
    currentElement = currentElement.parentElement;
  }
  return false;
}
function getChoiceLabel(input) {
  return String(input.getAttribute("data-label") || input.getAttribute("aria-label") || input.labels?.[0]?.textContent || input.nextElementSibling?.textContent || input.value || "").trim();
}
function readInputValue(input) {
  return input instanceof HTMLSelectElement ? String(input.selectedOptions?.[0]?.textContent || input.value || "").trim() : String(input.value || "");
}
