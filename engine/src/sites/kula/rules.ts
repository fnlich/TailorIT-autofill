import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
import { getKulaPhoneCountryButton, KULA_PHONE_COUNTRY_CODE_LABEL, extractKulaPhoneCountryOptions, KULA_PHONE_LABEL, KULA_LOCAL_PHONE_DESCRIPTION, getKulaPhoneContainer, getKulaSelectedPhoneCountry } from "./phone-country-code";
import { KULA_MONTH_YEAR_DATE_DESCRIPTION } from "../../constants/sites/kula";
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim();
}
function isGenericLabel(text) {
  const normalized = normalizeText(text).toLowerCase();
  return !normalized || /^(yes|no|select|select\.{0,3}|upload file|add|input|choose|option)$/i.test(normalized);
}
function getAriaLabelledByText(element) {
  const labelIds = (element.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean);
  if (labelIds.length === 0) return "";
  const labelTexts = labelIds.map(labelId => normalizeText(document.getElementById(labelId)?.textContent)).filter(text => text && !isGenericLabel(text));
  return normalizeText(labelTexts.join(" "));
}
function isAddressLabel(label) {
  return /^address$/i.test(label.trim());
}
export { KULA_MONTH_YEAR_DATE_DESCRIPTION };
function isKulaDateInput(input) {
  return input.classList.contains("kula-date-field-input-trigger") || input.closest(".kula-date-field-shell") !== null || input.closest(".react-datepicker-wrapper") !== null;
}
function getDateDescription(label, input) {
  if (isKulaDateInput(input) && /^(start date|end date|graduation date)$/i.test(label.trim())) return KULA_MONTH_YEAR_DATE_DESCRIPTION;
}
function isFieldRequired(field) {
  if (field.hasAttribute("required") || field.getAttribute("aria-required") === "true") return true;
  const formControl = field.closest(".chakra-form-control, [class*='form-control']");
  if (formControl) {
    const labelElement = formControl.querySelector("label, p.chakra-text");
    if (labelElement && /\*/.test(labelElement.textContent || "")) return true;
  }
  const testIdContainer = field.closest("[data-test-id]");
  if (testIdContainer) {
    const questionElement = testIdContainer.querySelector("p.chakra-text, p");
    if (questionElement && /\*/.test(questionElement.textContent || "")) return true;
  }
  return false;
}
function stripDropdownSuffix(text) {
  return text.replace(/\s*(No options available|Add and select\s*["'""][^"'"]*["'""]|Add and select\s*"[^"]*"|Type to search\.{0,3})$/i, "").trim();
}
function getAdditionalInfoHelperText(field) {
  if (!/^additional_info\./.test(field.getAttribute("name") || "")) return "";
  const formControl = field.closest(".chakra-form-control");
  const helperTexts = Array.from(formControl?.querySelectorAll(".chakra-form__helper-text") || []).map(helperText => normalizeText(helperText.textContent)).filter(Boolean);
  return helperTexts.length === 1 ? helperTexts[0] : "";
}
function getFormControlLabel(field, fieldKind = "text") {
  const helperText = getAdditionalInfoHelperText(field);
  if (helperText) return helperText;
  const formControl = field.closest(".chakra-form-control, [class*='form-control']");
  if (!formControl) return "";
  const labelElement = formControl.querySelector("label, p.chakra-text");
  if (labelElement) {
    const labelClone = labelElement.cloneNode(true);
    labelClone.querySelectorAll('[aria-hidden="true"]').forEach(hiddenNode => hiddenNode.remove());
    const labelText = normalizeText(labelClone.textContent).replace(/\*+$/, "").trim();
    if (labelText && !isGenericLabel(labelText)) return labelText;
  }
  let controlText = normalizeText(formControl.textContent);
  return controlText ? (controlText = stripDropdownSuffix(controlText), fieldKind === "radio" && (controlText = controlText.replace(/\*?\s*(yes\s*no)$/i, "")), fieldKind === "select" && (controlText = controlText.replace(/\s*select\.{0,3}$/i, "")), isGenericLabel(controlText = normalizeText(controlText).replace(/\*+$/g, "").trim()) ? "" : controlText) : "";
}
function getContainerLabel(field) {
  const container = field.closest("fieldset, section, li, div");
  if (!container) return "";
  const ariaLabel = normalizeText(field.getAttribute("aria-label"));
  if (ariaLabel && !isGenericLabel(ariaLabel)) return ariaLabel;
  const labelledByText = getAriaLabelledByText(field);
  if (labelledByText) return labelledByText;
  const formControlLabel = getFormControlLabel(field);
  if (formControlLabel) return formControlLabel;
  const legend = container.querySelector("legend");
  if (legend) {
    const legendText = normalizeText(legend.textContent);
    if (!isGenericLabel(legendText)) return legendText;
  }
  const nearbyText = Array.from(container.querySelectorAll("label, h1, h2, h3, h4, h5, h6, p, span, div")).map(node => normalizeText(node.textContent)).find(text => text.length > 3 && text.length < 180 && !isGenericLabel(text));
  return nearbyText || "";
}
function getFieldLabel(field) {
  const helperText = getAdditionalInfoHelperText(field);
  if (helperText) return helperText;
  const fieldId = field.id;
  if (fieldId) {
    const forLabel = document.querySelector(`label[for="${fieldId}"]`);
    const forLabelText = normalizeText(forLabel?.textContent);
    if (forLabelText && !isGenericLabel(forLabelText)) return forLabelText;
  }
  const ariaLabel = normalizeText(field.getAttribute("aria-label"));
  if (ariaLabel && !isGenericLabel(ariaLabel)) return ariaLabel;
  const labelledByText = getAriaLabelledByText(field);
  if (labelledByText) return labelledByText;
  const wrappingLabel = field.closest("label");
  const wrappingLabelText = normalizeText(wrappingLabel?.textContent);
  if (wrappingLabelText && !isGenericLabel(wrappingLabelText)) return wrappingLabelText;
  const container = field.closest("div, li, fieldset, section");
  const containerLabel = container?.querySelector("label");
  const containerLabelText = normalizeText(containerLabel?.textContent);
  return containerLabelText && !isGenericLabel(containerLabelText) ? containerLabelText : getContainerLabel(field);
}
function isHidden(element) {
  const style = getComputedStyle(element);
  return style.display === "none" || style.visibility === "hidden" || element.getClientRects().length === 0;
}
async function extractReactSelectOptions(input) {
  input.focus();
  await delay(100);
  input.dispatchEvent(new KeyboardEvent("keydown", {
    key: "ArrowDown",
    keyCode: 40,
    bubbles: true
  }));
  await delay(300);
  const selectContainer = input.closest('[class*="-container"]');
  let menu = selectContainer?.querySelector('[class*="-menu"]');
  if (!menu) menu = document.querySelector('[class*="-menu"]');
  const options = [];
  if (menu) menu.querySelectorAll('[class*="-option"]').forEach(optionElement => {
    const optionText = normalizeText(optionElement.textContent);
    if (optionText) options.push(optionText);
  });
  input.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    keyCode: 27,
    bubbles: true
  }));
  await delay(100);
  return options;
}
function isInsideRepeatableSection(element) {
  return !!element.closest('div[data-test-id="education"], div[data-test-id="experience"]');
}
async function collectFieldRules(root, seenKeys?, skipRepeatableSections = false) {
  const seen = seenKeys ?? new Set();
  const rules = [];
  const fields = Array.from(root.querySelectorAll("input, textarea, select")).filter(candidate => !(candidate.tagName.toLowerCase() === "textarea" && candidate.getAttribute("name") === "g-recaptcha-response" || candidate.type === "hidden" || skipRepeatableSections && isInsideRepeatableSection(candidate)) && !isHidden(candidate));
  for (const field of fields) {
    const label = getFieldLabel(field);
    const fieldKey = `${label}::${field.getAttribute("name") || field.id || field.tagName}`;
    if (seen.has(fieldKey)) continue;
    const isRequired = isFieldRequired(field);
    if (field.tagName.toLowerCase() === "textarea") {
      rules.push({
        type: FIELD_TYPE.TEXT,
        label: label.replace(/\*/g, "").trim(),
        required: isRequired,
        $input: field,
        $label: null
      });
      seen.add(fieldKey);
      continue;
    }
    if (field.tagName.toLowerCase() === "select") {
      const nativeOptions = Array.from(field.options).map(option => normalizeText(option.textContent)).filter(Boolean);
      rules.push({
        type: FIELD_TYPE.SELECT,
        label: label.replace(/\*/g, "").trim(),
        required: isRequired,
        $input: field,
        $label: null,
        options: nativeOptions
      });
      seen.add(fieldKey);
      continue;
    }
    const input = field;
    const inputType = (input.type || "text").toLowerCase();
    if (inputType === "file") continue;
    if (inputType === "number" || /^additional_info\./.test(input.name) && input.closest('[data-test-id="number"]')) {
      rules.push({
        type: FIELD_TYPE.NUMBER,
        label: label.replace(/\*/g, "").trim(),
        required: isRequired,
        $input: input,
        $label: null,
        description: "Return only a numeric value accepted by this number field; do not return explanatory prose."
      });
      seen.add(fieldKey);
      continue;
    }
    const countryButton = getKulaPhoneCountryButton(input);
    if (countryButton) {
      const countryKey = `kula-phone-country::${input.id}`;
      if (!seen.has(countryKey)) {
        rules.push({
          type: FIELD_TYPE.SELECT,
          label: KULA_PHONE_COUNTRY_CODE_LABEL,
          required: isRequired,
          $input: countryButton,
          $label: null,
          options: await extractKulaPhoneCountryOptions(countryButton)
        });
        seen.add(countryKey);
      }
      rules.push({
        type: FIELD_TYPE.TEXT,
        label: KULA_PHONE_LABEL,
        required: isRequired,
        $input: input,
        $label: null,
        description: KULA_LOCAL_PHONE_DESCRIPTION
      });
      seen.add(fieldKey);
      continue;
    }
    if (inputType === "radio") {
      const groupName = input.name;
      if (!groupName) continue;
      const radios = Array.from(document.querySelectorAll<HTMLInputElement>(`input[type="radio"][name="${groupName}"]`));
      const radioOptions = radios.map(radio => normalizeText(radio.closest("label")?.textContent || radio.value || "")).filter(Boolean);
      const radioGroup = input.closest("fieldset, [role='radiogroup'], div, section");
      const legendText = normalizeText(radioGroup?.querySelector("legend, h1, h2, h3, h4, h5, h6, [data-testid*='question'], [class*='question']")?.textContent);
      const radioControlLabel = getFormControlLabel(input, "radio");
      const radioFallbackLabel = getContainerLabel(input);
      let groupLabel = normalizeText(legendText || radioControlLabel || radioFallbackLabel || label);
      if (isGenericLabel(groupLabel)) {
        const siblingText = normalizeText(radioGroup?.previousElementSibling?.textContent || radioGroup?.parentElement?.querySelector("label, p, h3, h4")?.textContent);
        if (siblingText && !isGenericLabel(siblingText)) groupLabel = siblingText;
      }
      const radioKey = `radio::${groupName}`;
      if (!seen.has(radioKey)) {
        rules.push({
          type: FIELD_TYPE.RADIOGROUP,
          label: groupLabel.replace(/\*/g, "").trim() || groupName,
          required: isRequired,
          $input: input,
          $radioParent: radioGroup,
          $label: null,
          options: radioOptions
        });
        seen.add(radioKey);
      }
      continue;
    }
    if (inputType === "checkbox") {
      const checkboxContainer = input.closest("fieldset, div, section");
      const checkboxes = Array.from(checkboxContainer?.querySelectorAll('input[type="checkbox"]') || [input]);
      const checkboxOptions = checkboxes.map(checkbox => normalizeText(checkbox.closest("label")?.textContent || checkbox.getAttribute("aria-label") || "")).filter(Boolean);
      const checkboxKey = `checkbox::${input.name || label}`;
      if (!seen.has(checkboxKey)) {
        rules.push({
          type: FIELD_TYPE.CHECKBOX,
          label: label.replace(/\*/g, "").trim() || "Checkbox",
          required: isRequired,
          $checkboxs: checkboxes,
          $input: checkboxes[0],
          $label: null,
          options: checkboxOptions
        });
        seen.add(checkboxKey);
      }
      continue;
    }
    if (inputType === "text") {
      const placeholder = normalizeText(input.getAttribute("placeholder"));
      if (placeholder && /search/i.test(placeholder)) {
        const searchLabel = label.replace(/\*/g, "").trim() || placeholder || input.name || "Search";
        const searchKey = `search::${searchLabel}`;
        if (!seen.has(searchKey)) {
          rules.push({
            type: FIELD_TYPE.SEARCH,
            label: searchLabel,
            required: isRequired,
            $input: input,
            $label: null,
            ...(isAddressLabel(searchLabel) && {
              description: "Format: City, State/Province, Country (e.g. Angus, Ontario, Canada)"
            })
          });
          seen.add(searchKey);
        }
        continue;
      }
    }
    if (input.id.includes("react-select") || input.getAttribute("role") === "combobox") {
      const formControl = input.closest(".chakra-form-control, [class*='form-control']");
      let questionText = "";
      const testIdContainer = input.closest("[data-test-id]");
      if (testIdContainer) {
        const questionElement = testIdContainer.querySelector("p.chakra-text, p");
        if (questionElement) {
          const questionClone = questionElement.cloneNode(true);
          questionClone.querySelectorAll("span, div").forEach(child => child.remove());
          questionText = stripDropdownSuffix(normalizeText(questionClone.textContent));
        }
      }
      const directLabelText = normalizeText(formControl?.querySelector("label")?.textContent);
      const ariaLabel = normalizeText(input.getAttribute("aria-label"));
      const labelledByText = getAriaLabelledByText(input);
      const selectControlLabel = getFormControlLabel(input, "select");
      let selectLabel = "";
      if (questionText && !isGenericLabel(questionText)) selectLabel = questionText.replace(/\*/g, "").trim();else if (directLabelText && !isGenericLabel(directLabelText)) selectLabel = directLabelText.replace(/\*/g, "").trim();else if (ariaLabel && !isGenericLabel(ariaLabel)) selectLabel = ariaLabel.replace(/\*/g, "").trim();else if (labelledByText && !isGenericLabel(labelledByText)) selectLabel = labelledByText.replace(/\*/g, "").trim();else if (selectControlLabel && !isGenericLabel(selectControlLabel)) selectLabel = selectControlLabel.replace(/\*/g, "").trim();else if (label && !isGenericLabel(label)) selectLabel = label.replace(/\*/g, "").trim();
      if (!selectLabel) {
        const nearbyLabel = stripDropdownSuffix(normalizeText(input.closest("div, li, section")?.querySelector("label, p, h3, h4")?.textContent));
        if (nearbyLabel && !isGenericLabel(nearbyLabel)) selectLabel = nearbyLabel.replace(/\*/g, "").trim();
      }
      if (!selectLabel) {
        const fallbackLabel = stripDropdownSuffix(getContainerLabel(input));
        selectLabel = fallbackLabel && !isGenericLabel(fallbackLabel) ? fallbackLabel : input.name || "Select";
      }
      let isSelectRequired = isFieldRequired(input);
      if (selectLabel && /preferred location/i.test(selectLabel)) isSelectRequired = true;
      const isReadOnly = input.getAttribute("aria-readonly") === "true" || input.inputMode === "none";
      if (isReadOnly) {
        const reactSelectKey = `react-select::${selectLabel || input.id.split("-input")[0]}`;
        if (!seen.has(reactSelectKey)) {
          const menuOptions = await extractReactSelectOptions(input);
          rules.push({
            type: FIELD_TYPE.SELECT,
            label: selectLabel,
            required: isSelectRequired,
            $input: input,
            $label: null,
            options: menuOptions
          });
          seen.add(reactSelectKey);
        }
      } else {
        const reactSearchKey = `react-search::${selectLabel || input.id.split("-input")[0]}`;
        if (!seen.has(reactSearchKey)) {
          rules.push({
            type: FIELD_TYPE.SEARCH,
            label: selectLabel,
            required: isSelectRequired,
            $input: input,
            $label: null,
            ...(isAddressLabel(selectLabel) && {
              description: "Format: City, State/Province, Country (e.g. Angus, Ontario, Canada)"
            })
          });
          seen.add(reactSearchKey);
        }
      }
      continue;
    }
    const textLabel = label.replace(/\*/g, "").trim() || input.name || "Text";
    const dateDescription = getDateDescription(textLabel, input);
    if (dateDescription) rules.push({
      type: FIELD_TYPE.DATE,
      label: textLabel,
      required: isRequired,
      $input: input,
      $label: null,
      description: dateDescription
    });else rules.push({
      type: FIELD_TYPE.TEXT,
      label: textLabel,
      required: isRequired,
      $input: input,
      $label: null
    });
    seen.add(fieldKey);
  }
  return rules;
}
export async function getEducationRules() {
  const educationSections = Array.from(document.querySelectorAll('div[data-test-id="education"]'));
  const educationRules = [];
  for (const section of educationSections) {
    const childRules = await collectFieldRules(section);
    educationRules.push({
      type: FIELD_TYPE.EDUCATION,
      label: "Education",
      required: false,
      children: childRules,
      options: childRules.map(child => ({
        label: child.label,
        type: child.type,
        options: child.options,
        ...(child.description ? {
          description: child.description
        } : {})
      }))
    });
  }
  return educationRules;
}
export async function getExperienceRules() {
  const experienceSections = Array.from(document.querySelectorAll('div[data-test-id="experience"]'));
  const experienceRules = [];
  for (const section of experienceSections) {
    const childRules = await collectFieldRules(section);
    experienceRules.push({
      type: FIELD_TYPE.EMPLOYMENT,
      label: "Experience",
      required: false,
      children: childRules,
      options: childRules.map(child => ({
        label: child.label,
        type: child.type,
        options: child.options,
        ...(child.description ? {
          description: child.description
        } : {})
      }))
    });
  }
  return experienceRules;
}
export async function getRules() {
  const seenKeys = new Set();
  const rules = await collectFieldRules(document.body, seenKeys, true);
  const educationRules = await getEducationRules();
  if (educationRules.length > 0) rules.push(educationRules[0]);
  const experienceRules = await getExperienceRules();
  if (experienceRules.length > 0) rules.push(experienceRules[0]);
  return rules;
}
function collectFieldValues(root, skipRepeatableSections = false) {
  const snapshot = {};
  const seenKeys = new Set();
  const cleanLabel = label => label.replace(/\*/g, "").trim();
  const fields = Array.from(root.querySelectorAll("input, textarea, select")).filter(candidate => !(candidate.type === "hidden" || skipRepeatableSections && isInsideRepeatableSection(candidate)) && !isHidden(candidate));
  for (const field of fields) {
    if (field.tagName.toLowerCase() === "select") {
      const select = field;
      const selectLabel = cleanLabel(getFieldLabel(select));
      if (!selectLabel || seenKeys.has(selectLabel)) continue;
      seenKeys.add(selectLabel);
      snapshot[selectLabel] = select.options[select.selectedIndex]?.textContent?.trim() ?? "";
      continue;
    }
    const input = field;
    const inputType = (input.type || "text").toLowerCase();
    if (inputType === "file") continue;
    const phoneContainer = getKulaPhoneContainer(input);
    if (phoneContainer) {
      const countryButton = getKulaPhoneCountryButton(input);
      if (countryButton && !seenKeys.has(KULA_PHONE_COUNTRY_CODE_LABEL)) {
        seenKeys.add(KULA_PHONE_COUNTRY_CODE_LABEL);
        snapshot[KULA_PHONE_COUNTRY_CODE_LABEL] = getKulaSelectedPhoneCountry(countryButton);
      }
      if (!seenKeys.has(KULA_PHONE_LABEL)) {
        seenKeys.add(KULA_PHONE_LABEL);
        snapshot[KULA_PHONE_LABEL] = input.value.trim();
      }
      continue;
    }
    if (input.id.includes("react-select") || input.getAttribute("role") === "combobox") {
      const selectContainer = input.closest('[class*="-container"]');
      const singleValue = selectContainer?.querySelector('[class*="-singleValue"], [class*="singleValue"], [class*="single-value"]');
      const comboboxLabel = cleanLabel(getFieldLabel(input));
      if (!comboboxLabel || seenKeys.has(comboboxLabel)) continue;
      seenKeys.add(comboboxLabel);
      snapshot[comboboxLabel] = singleValue?.textContent?.trim() ?? "";
      continue;
    }
    if (inputType === "radio") {
      const groupName = input.name;
      if (!groupName) continue;
      const radioKey = `radio::${groupName}`;
      if (seenKeys.has(radioKey)) continue;
      seenKeys.add(radioKey);
      const checkedRadio = root.querySelector(`input[type="radio"][name="${CSS.escape(groupName)}"]:checked`);
      const radioLabel = cleanLabel(getFieldLabel(input));
      if (!radioLabel) continue;
      snapshot[radioLabel] = (checkedRadio?.closest("label")?.textContent ?? "").replace(/\s+/g, " ").trim();
      continue;
    }
    if (inputType === "checkbox") {
      const checkboxLabel = cleanLabel(getFieldLabel(input));
      const checkboxKey = `checkbox::${input.name || checkboxLabel}`;
      if (!checkboxLabel || seenKeys.has(checkboxKey)) continue;
      seenKeys.add(checkboxKey);
      const checkboxContainer = input.closest("fieldset, div, section");
      const checkboxes = Array.from(checkboxContainer?.querySelectorAll('input[type="checkbox"]') ?? [input]);
      snapshot[checkboxLabel] = checkboxes.filter(checkbox => checkbox.checked).map(checkbox => (checkbox.closest("label")?.textContent || checkbox.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim());
      continue;
    }
    const textLabel = cleanLabel(getFieldLabel(input));
    if (!(!textLabel || seenKeys.has(textLabel))) {
      seenKeys.add(textLabel);
      snapshot[textLabel] = input.value.trim();
    }
  }
  return snapshot;
}
export function getFormSnapshot() {
  const pageValues = collectFieldValues(document.body, true);
  const educationSections = Array.from(document.querySelectorAll('div[data-test-id="education"]'));
  const educationValues = educationSections.map(section => collectFieldValues(section, false));
  const experienceSections = Array.from(document.querySelectorAll('div[data-test-id="experience"]'));
  const experienceValues = experienceSections.map(section => collectFieldValues(section, false));
  return {
    url: window.location.href,
    ...pageValues,
    ...(educationValues.length > 0 ? {
      education: educationValues
    } : {}),
    ...(experienceValues.length > 0 ? {
      experience: experienceValues
    } : {})
  };
}
