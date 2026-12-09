import { FIELD_TYPE } from "../../constants/core-enums";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { UBER_DATE_MONTH_DESCRIPTION, UBER_DATE_YEAR_DESCRIPTION, UBER_PHONE_CODE_DESCRIPTION, PHONE_INPUT_SELECTOR, RESIDENCY_QUESTION, ACCOMMODATIONS_QUESTION, DISABILITY_QUESTION, DATE_FIELD_ORDER, REQUIRED_STABLE_COUNT, URL_FIELD_LABELS } from "../../constants/sites/uber";
export { UBER_DATE_MONTH_DESCRIPTION };
export { UBER_DATE_YEAR_DESCRIPTION };
export { UBER_PHONE_CODE_DESCRIPTION };
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim();
}
export function findMainForm() {
  const forms = Array.from(document.querySelectorAll("form"));
  if (forms.length === 0) return null;
  const scoreForm = form => {
    const namedInputCount = form.querySelectorAll('input[name]:not([type="file"]), textarea[name]').length;
    const comboboxCount = form.querySelectorAll('input[role="combobox"]').length;
    const submitButtonCount = form.querySelectorAll('button[type="submit"]').length;
    const hasSubmitApplicationButton = Array.from(form.querySelectorAll("button")).some(button => /submit application/i.test((button.textContent || "").trim()));
    return namedInputCount + comboboxCount + 50 * submitButtonCount + (hasSubmitApplicationButton ? 50 : 0);
  };
  let bestForm = forms[0];
  let bestScore = scoreForm(bestForm);
  for (const candidateForm of forms.slice(1)) {
    const candidateScore = scoreForm(candidateForm);
    if (candidateScore > bestScore) {
      bestForm = candidateForm;
      bestScore = candidateScore;
    }
  }
  return bestForm;
}
function findFieldContainer(label) {
  const flexGridItem = label.closest('[data-baseweb="flex-grid-item"]');
  if (flexGridItem) return flexGridItem;
  const baseWebControl = label.closest('[data-baseweb*="form"], [data-baseweb*="control"]');
  if (baseWebControl) return baseWebControl;
  const classControl = label.closest('[class*="form-control"], [class*="field"]');
  if (classControl) return classControl;
  const labelSpan = label.closest("span");
  const nextSibling = labelSpan?.nextElementSibling;
  if (nextSibling) return nextSibling;
  const parent = label.parentElement;
  if (parent) parent.querySelector('input, textarea, select, [role="combobox"], [role="radiogroup"]');
  return parent;
}
function isPairedDateMonthCombobox(combobox, label, labelText, form, sectionPrefix, index) {
  const comboboxId = combobox.id || "";
  const labelFor = label.getAttribute("for") || "";
  const isStartMonthById = comboboxId === "start-date-month" || comboboxId.includes("start") && comboboxId.includes("month");
  const isEndMonthById = comboboxId === "end-date-month" || comboboxId.includes("end") && comboboxId.includes("month");
  const isStartMonthByLabelFor = labelFor === "start-date-month" || labelFor.includes("start") && labelFor.includes("month");
  const isEndMonthByLabelFor = labelFor === "end-date-month" || labelFor.includes("end") && labelFor.includes("month");
  const isStartDateLabel = /start.*date/i.test(labelText);
  const isEndDateLabel = /end.*date/i.test(labelText);
  if (!isStartMonthById && !isEndMonthById && !isStartMonthByLabelFor && !isEndMonthByLabelFor && !isStartDateLabel && !isEndDateLabel) return false;
  const dateKind = isStartMonthById || isStartMonthByLabelFor || isStartDateLabel ? "start" : "end";
  const yearInput = form.querySelector(`input[name="${sectionPrefix}.${index}.${dateKind}Date.year"]`);
  if (!yearInput) return false;
  const pairedMonthCombobox = findMonthComboboxForYear(yearInput, dateKind);
  return pairedMonthCombobox === combobox;
}
function findRadioGroup(label, container) {
  let radioGroup = container.querySelector('[role="radiogroup"]');
  if (radioGroup) return radioGroup;
  const labelParent = label.parentElement;
  if (labelParent && (radioGroup = labelParent.querySelector('[role="radiogroup"]'))) return radioGroup;
  const labelSpan = label.closest("span");
  if (labelSpan) {
    const nextSibling = labelSpan.nextElementSibling;
    if (nextSibling && (radioGroup = nextSibling.querySelector('[role="radiogroup"]'))) return radioGroup;
  }
  const block = label.closest('[data-baseweb="block"]');
  return block && (radioGroup = block.querySelector('[role="radiogroup"]')) ? radioGroup : null;
}
function getSectionLabelPrefix(fieldName) {
  return fieldName ? fieldName.startsWith("experiences.") ? "Experience" : fieldName.startsWith("educations.") ? "Education" : "" : "";
}
function getSectionIndex(fieldName) {
  if (!fieldName) return null;
  const match = fieldName.match(/^(educations|experiences)\.(\d+)\./);
  if (!match) return null;
  const index = Number(match[2]);
  return Number.isFinite(index) ? index : null;
}
function buildSectionLabel(sectionPrefix, label, fieldName) {
  const normalizedLabel = normalizeText(label);
  const sectionIndex = getSectionIndex(fieldName);
  return sectionPrefix && sectionIndex !== null ? `${sectionPrefix} ${sectionIndex + 1} ${normalizedLabel}` : sectionPrefix ? `${sectionPrefix} ${normalizedLabel}` : normalizedLabel;
}
function isInputDisabled(input) {
  return input.disabled || input.hasAttribute("disabled") || input.hasAttribute("readonly");
}
function buildDateLabel(dateLabel, datePart, fieldName) {
  const sectionPrefix = getSectionLabelPrefix(fieldName);
  return buildSectionLabel(sectionPrefix, `${dateLabel} - ${datePart}`, fieldName);
}
function getRectDistance(rectA, rectB) {
  const dx = rectA.left - rectB.left;
  const dy = rectA.top - rectB.top;
  return Math.hypot(dx, dy);
}
function isElementVisible(element) {
  if (!element.isConnected) return false;
  const style = window.getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden") return false;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}
function findNearestElement(anchor, container, selector) {
  const anchorRect = anchor.getBoundingClientRect();
  const candidates = Array.from(container.querySelectorAll(selector));
  const visibleCandidates = candidates.filter(candidate => {
    const candidateElement = candidate;
    return !!isElementVisible(candidateElement) && (!(candidate instanceof HTMLInputElement || candidate instanceof HTMLTextAreaElement || candidate instanceof HTMLSelectElement) || !isInputDisabled(candidate));
  });
  if (visibleCandidates.length === 0) return null;
  let nearest = null;
  for (const visibleCandidate of visibleCandidates) {
    const distance = getRectDistance(visibleCandidate.getBoundingClientRect(), anchorRect);
    if (!nearest || distance < nearest.score) nearest = {
      element: visibleCandidate,
      score: distance
    };
  }
  return nearest?.element || null;
}
function findNearestDateYearInput(element) {
  const scope = element.closest('[data-baseweb="flex-grid-item"]') || element.closest('[data-baseweb="flex-grid"]') || element.closest('[data-baseweb="block"]') || element.closest("form") || document.body;
  const yearInputs = Array.from(scope.querySelectorAll('input[name$=".startDate.year"], input[name$=".endDate.year"]'));
  if (yearInputs.length === 0) return null;
  const elementRect = element.getBoundingClientRect();
  let nearest = null;
  for (const yearInput of yearInputs) {
    const distance = getRectDistance(yearInput.getBoundingClientRect(), elementRect);
    if (!nearest || distance < nearest.score) nearest = {
      element: yearInput,
      score: distance
    };
  }
  return nearest?.element || null;
}
function getIndexFromName(name, prefix) {
  const match = name.match(RegExp(`^${prefix}\\.(\\d+)\\.`));
  if (!match) return null;
  const index = Number(match[1]);
  return Number.isFinite(index) ? index : null;
}
function findMonthComboboxForYear(yearInput, dateKind) {
  const block = yearInput.closest('[data-baseweb="block"]');
  const scope = block || yearInput.closest('[data-baseweb="flex-grid-item"]') || yearInput.closest('[data-baseweb="flex-grid"]') || yearInput.closest("form") || document.body;
  const yearRect = yearInput.getBoundingClientRect();
  const yearName = yearInput.name || "";
  const isEndYearName = yearName.includes(".endDate.year");
  const isStartYearName = yearName.includes(".startDate.year");
  const isEnd = dateKind === "end" || isEndYearName;
  const isStart = dateKind === "start" || isStartYearName;
  const monthSelectors = dateKind === "start" ? ['input[role="combobox"]#start-date-month', 'input[role="combobox"][id*="start"][id*="month"]'] : ['input[role="combobox"]#end-date-month', 'input[role="combobox"][id*="end"][id*="month"]'];
  let candidates = [];
  for (const selector of monthSelectors) {
    const matches = Array.from(scope.querySelectorAll(selector));
    if (matches.length > 0) {
      candidates = matches;
      break;
    }
  }
  if (candidates.length === 0) {
    const comboboxes = Array.from(scope.querySelectorAll('input[role="combobox"]'));
    for (const combobox of comboboxes) {
      if (combobox.closest('[data-baseweb="phone-input"]')) continue;
      const comboboxRect = combobox.getBoundingClientRect();
      const isNearby = Math.abs(comboboxRect.top - yearRect.top) < 50 && Math.abs(comboboxRect.left - yearRect.left) < 200;
      if (!isNearby) continue;
      const isLeftOfYear = comboboxRect.right < yearRect.left;
      const matchesDateKind = isEnd && isEndYearName || isStart && isStartYearName;
      if (isLeftOfYear && matchesDateKind) candidates.push(combobox);
    }
  }
  if (candidates.length === 0) return null;
  let nearest = null;
  for (const candidate of candidates) {
    const distance = getRectDistance(candidate.getBoundingClientRect(), yearRect);
    if (!nearest || distance < nearest.score) nearest = {
      element: candidate,
      score: distance
    };
  }
  return nearest?.element || null;
}
function getDateFieldDescription(label) {
  return /^(Start|End) Date - Month$/i.test(label) ? UBER_DATE_MONTH_DESCRIPTION : /^(Start|End) Date - Year$/i.test(label) ? UBER_DATE_YEAR_DESCRIPTION : undefined;
}
function getDateFieldOrder(label) {
  return DATE_FIELD_ORDER[label.toLowerCase()] ?? null;
}
export function buildUberSectionOptions(fields) {
  return fields.map((field, index) => ({
    type: field.type,
    label: field.label,
    options: field.options || [],
    description: field.description || getDateFieldDescription(field.label),
    __index: index
  })).sort((fieldA, fieldB) => {
    const orderA = getDateFieldOrder(fieldA.label);
    const orderB = getDateFieldOrder(fieldB.label);
    return orderA !== null && orderB !== null ? orderA - orderB : fieldA.__index - fieldB.__index;
  }).map(({
    __index: _index,
    description,
    ...fieldProps
  }) => ({
    ...fieldProps,
    ...(description ? {
      description
    } : {})
  }));
}
function createFieldRule(input, label, type) {
  const rule: Record<string, any> = {
    type,
    label,
    required: input.getAttribute("aria-required") === "true",
    $input: input,
    $label: input
  };
  if (type === FIELD_TYPE.SELECT) rule.options = [];else if (type === FIELD_TYPE.CHECKBOX) {
    rule.options = ["Yes", "No"];
    rule.$checkboxs = [input];
  }
  return rule;
}
function createTextRule(input, label) {
  return createFieldRule(input, label, FIELD_TYPE.TEXT);
}
function createSelectRule(input, label) {
  return createFieldRule(input, label, FIELD_TYPE.SELECT);
}
function createCheckboxRule(input, label) {
  return createFieldRule(input, label, FIELD_TYPE.CHECKBOX);
}
function mergeChildOptions(items) {
  const mergedOptions = [];
  for (const item of items) {
    const itemOptions = item.options || [];
    for (const option of itemOptions) {
      const existingOption = mergedOptions.find(mergedOption => mergedOption.label === option.label);
      if (!existingOption) mergedOptions.push({
        type: option.type || "text",
        label: option.label,
        options: option.options || [],
        ...(option.description ? {
          description: option.description
        } : {})
      });
    }
  }
  return mergedOptions;
}
function pushUniqueRule(rules, rule) {
  if (rule?.label) if (!rules.some(existingRule => existingRule.label === rule.label)) rules.push(rule);
}
function buildDefaultSectionRule(type, label) {
  const isEducation = type === FIELD_TYPE.EDUCATION;
  const children = isEducation ? [{
    type: FIELD_TYPE.TEXT,
    label: "School",
    required: false
  }, {
    type: FIELD_TYPE.TEXT,
    label: "Degree",
    required: false
  }, {
    type: FIELD_TYPE.TEXT,
    label: "Major",
    required: false
  }, {
    type: FIELD_TYPE.TEXT,
    label: "Start Date - Month",
    required: false
  }, {
    type: FIELD_TYPE.TEXT,
    label: "Start Date - Year",
    required: false
  }, {
    type: FIELD_TYPE.TEXT,
    label: "End Date - Month",
    required: false
  }, {
    type: FIELD_TYPE.TEXT,
    label: "End Date - Year",
    required: false
  }, {
    type: FIELD_TYPE.CHECKBOX,
    label: "Current",
    required: false,
    options: ["Yes", "No"]
  }] : [{
    type: FIELD_TYPE.TEXT,
    label: "Company",
    required: false
  }, {
    type: FIELD_TYPE.TEXT,
    label: "Position",
    required: false
  }, {
    type: FIELD_TYPE.TEXT,
    label: "Description (optional)",
    required: false
  }, {
    type: FIELD_TYPE.TEXT,
    label: "Start Date - Month",
    required: false
  }, {
    type: FIELD_TYPE.TEXT,
    label: "Start Date - Year",
    required: false
  }, {
    type: FIELD_TYPE.TEXT,
    label: "End Date - Month",
    required: false
  }, {
    type: FIELD_TYPE.TEXT,
    label: "End Date - Year",
    required: false
  }, {
    type: FIELD_TYPE.CHECKBOX,
    label: "Current",
    required: false,
    options: ["Yes", "No"]
  }];
  return {
    type,
    label,
    required: false,
    options: [],
    children
  };
}
function addFallbackSectionRules(rules) {
  pushUniqueRule(rules, buildDefaultSectionRule(FIELD_TYPE.EDUCATION, "Education"));
  pushUniqueRule(rules, buildDefaultSectionRule(FIELD_TYPE.EDUCATION, "education"));
  pushUniqueRule(rules, buildDefaultSectionRule(FIELD_TYPE.EMPLOYMENT, "Employment"));
  pushUniqueRule(rules, buildDefaultSectionRule(FIELD_TYPE.EMPLOYMENT, "employment"));
}
function getSectionIndices(form) {
  const collectIndices = prefix => Array.from(new Set(Array.from(form.querySelectorAll(`input[name^="${prefix}."]`)).map(input => getIndexFromName(input.name || "", prefix)).filter(index => index !== null))).sort((indexA, indexB) => indexA - indexB);
  return {
    educationIndices: collectIndices("educations"),
    experienceIndices: collectIndices("experiences")
  };
}
async function waitForSectionsStable(form) {
  let previousIndices = getSectionIndices(form);
  let stableCount = 0;
  await getTargetOrTimeout(() => {
    const currentIndices = getSectionIndices(form);
    if (currentIndices.educationIndices.join(",") === previousIndices.educationIndices.join(",") && currentIndices.experienceIndices.join(",") === previousIndices.experienceIndices.join(",")) stableCount++;else stableCount = 0;
    previousIndices = currentIndices;
    return stableCount >= REQUIRED_STABLE_COUNT || null;
  }, () => false, 30);
}
async function expandConditionalFields(form) {
  const labels = Array.from(form.querySelectorAll('label[data-baseweb="form-control-label"]'));
  const residenceLabel = labels.find(formLabel => (formLabel.textContent || "").trim() === RESIDENCY_QUESTION);
  if (residenceLabel) {
    const residenceContainer = residenceLabel.closest('[data-baseweb="flex-grid-item"]') || residenceLabel.closest('[data-baseweb="block"]') || residenceLabel.parentElement;
    const residenceRadioGroup = residenceContainer?.querySelector('[role="radiogroup"]');
    if (residenceRadioGroup) {
      const residenceRadios = Array.from(residenceRadioGroup.querySelectorAll('input[type="radio"]'));
      const yesRadio = residenceRadios.find(residenceRadio => {
        const residenceRadioLabel = residenceRadio.closest('label[data-baseweb="radio"]');
        const residenceRadioText = (residenceRadioLabel?.textContent || "").trim().toLowerCase();
        return residenceRadioText === "yes" || residenceRadio.value.toLowerCase() === "yes";
      });
      if (yesRadio?.checked) {
        const zipCodeInput = form.querySelector('input[name="zipCode"]');
        if (!zipCodeInput && yesRadio) {
          yesRadio.click();
          await getTargetOrTimeout(() => {
            const revealedZipInput = form.querySelector('input[name="zipCode"]');
            return revealedZipInput || null;
          }, () => false, 30);
        }
      } else if (yesRadio && !yesRadio.checked) {
        yesRadio.click();
        await getTargetOrTimeout(() => {
          const zipInputAfterClick = form.querySelector('input[name="zipCode"]');
          return zipInputAfterClick || null;
        }, () => false, 30);
      }
    }
  }
  const checkBoxesLabel = labels.find(candidateLabel => (candidateLabel.textContent || "").trim() === DISABILITY_QUESTION);
  if (checkBoxesLabel) {
    const disabilityContainer = checkBoxesLabel.closest('[data-baseweb="flex-grid-item"]') || checkBoxesLabel.closest('[data-baseweb="block"]') || checkBoxesLabel.parentElement;
    const disabilityRadioGroup = disabilityContainer?.querySelector('[role="radiogroup"]');
    if (disabilityRadioGroup) {
      const disabilityRadios = Array.from(disabilityRadioGroup.querySelectorAll('input[type="radio"]'));
      const disclosureRadio = disabilityRadios.find(disabilityOption => {
        const optionLabel = disabilityOption.closest('label[data-baseweb="radio"]');
        const optionText = (optionLabel?.textContent || "").trim().toLowerCase();
        const optionValue = (disabilityOption.value || "").trim().toLowerCase();
        return optionText.includes("yes") && optionText.includes("disability") || optionText.includes("prefer not to say") || optionValue.includes("yes") && optionValue.includes("disability") || optionValue.includes("prefer");
      });
      labels.find(labelNode => (labelNode.textContent || "").trim() === ACCOMMODATIONS_QUESTION);
      const accommodationInput = form.querySelector('input[name="disabilityAccomodation"]');
      if (!(accommodationInput || !disclosureRadio || disclosureRadio.checked)) {
        disclosureRadio.click();
        await getTargetOrTimeout(() => {
          const revealedAccommodationInput = form.querySelector('input[name="disabilityAccomodation"]');
          return revealedAccommodationInput || null;
        }, () => false, 30);
      }
    }
  }
}
export function getUberPhoneCodeOptionText(option) {
  const divTexts = Array.from(option.querySelectorAll("div")).map(div => normalizeText(div.textContent || "")).filter(Boolean);
  const countryName = divTexts.find(divText => !/^\+\d+$/.test(divText) && /[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF\u0590-\u05FF\u0600-\u06FF\u4E00-\u9FFF]/.test(divText)); // \u4e00-\u9fff = CJK ideographs
  if (countryName) return countryName;
  const optionText = normalizeText(option.textContent || "");
  return optionText.replace(/\+\d+\s*$/, "").trim() || optionText;
}
async function fetchComboboxOptions(combobox, config: Record<string, any> = {}) {
  try {
    combobox.focus();
    combobox.click();
    const listbox = await getTargetOrTimeout(() => {
      const listboxId = combobox.getAttribute("aria-controls");
      const candidateListbox = listboxId ? document.getElementById(listboxId) : null;
      return candidateListbox && candidateListbox.getAttribute("role") === "listbox" ? candidateListbox : null;
    }, () => false, 2);
    if (listbox) return Array.from(listbox.querySelectorAll('[role="option"]')).map(optionElement => config.phoneCodeOnly ? getUberPhoneCodeOptionText(optionElement) : normalizeText(optionElement.textContent || "")).filter(Boolean);
  } catch {} finally {
    try {
      combobox.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true
      }));
      combobox.blur();
    } catch {}
  }
  return [];
}
function buildPhoneCodeLabel(phoneLabel) {
  return /\bnumber\b/i.test(phoneLabel) ? phoneLabel.replace(/\bnumber\b/i, "code") : `${phoneLabel} code`.replace(/\s+/g, " ").trim();
}
function getPhoneInputContainers(container, form) {
  const phoneInputs = [container.querySelector('[data-baseweb="phone-input"]'), form.querySelector('[data-baseweb="phone-input"]')].filter(Boolean);
  return phoneInputs.filter((phoneInput, index) => phoneInputs.indexOf(phoneInput) === index);
}
function findPhoneCodeCombobox(container, form) {
  for (const phoneInput of getPhoneInputContainers(container, form)) {
    const combobox = phoneInput.querySelector('input[role="combobox"]');
    if (combobox && !isInputDisabled(combobox)) return combobox;
  }
  return null;
}
function findPhoneNumberInput(container, form) {
  const mobileInput = container.querySelector('input[name="mobileNumber"]');
  if (mobileInput && !isInputDisabled(mobileInput)) return mobileInput;
  const formMobileInput = form.querySelector('input[name="mobileNumber"]');
  if (formMobileInput && !isInputDisabled(formMobileInput)) return formMobileInput;
  const phoneLikeInputs = form.querySelectorAll('input[name*="mobile"], input[name*="phone"]');
  for (const phoneLikeInput of Array.from(phoneLikeInputs)) if (!isInputDisabled(phoneLikeInput) && phoneLikeInput.type !== "hidden" && phoneLikeInput.getAttribute("role") !== "combobox") return phoneLikeInput;
  for (const phoneInputContainer of getPhoneInputContainers(container, form)) {
    const telInputs = phoneInputContainer.querySelectorAll(PHONE_INPUT_SELECTOR);
    for (const telInput of Array.from(telInputs)) if ((!telInput.name || telInput.name === "mobileNumber") && !isInputDisabled(telInput)) return telInput;
  }
  const nearestTelInput = findNearestElement(container, container, PHONE_INPUT_SELECTOR);
  if (nearestTelInput && !isInputDisabled(nearestTelInput)) return nearestTelInput;
  const formTelInputs = form.querySelectorAll(PHONE_INPUT_SELECTOR);
  for (const formTelInput of Array.from(formTelInputs)) if (!isInputDisabled(formTelInput)) return formTelInput;
  return null;
}
export async function buildUberPhoneRules(label, container, form, labelElement) {
  const rules = [];
  const phoneCodeCombobox = findPhoneCodeCombobox(container, form);
  if (phoneCodeCombobox) {
    const phoneCodeOptions = await fetchComboboxOptions(phoneCodeCombobox, {
      phoneCodeOnly: true
    });
    rules.push({
      type: FIELD_TYPE.SELECT,
      label: buildPhoneCodeLabel(label),
      required: true,
      options: phoneCodeOptions,
      description: UBER_PHONE_CODE_DESCRIPTION,
      $input: phoneCodeCombobox,
      $label: labelElement
    });
  }
  const phoneNumberInput = findPhoneNumberInput(container, form);
  if (phoneNumberInput) rules.push({
    type: FIELD_TYPE.TEXT,
    label,
    required: true,
    $input: phoneNumberInput,
    $label: labelElement
  });
  return rules;
}
export async function extractRules() {
  const rules = [];
  const form = findMainForm();
  if (!form) return rules;
  await waitForSectionsStable(form);
  await expandConditionalFields(form);
  let labels = Array.from(form.querySelectorAll('label[data-baseweb="form-control-label"]'));
  for (const label of (labels.length === 0 && (labels = Array.from(form.querySelectorAll('label:not([for=""])'))).length === 0 && (labels = Array.from(form.querySelectorAll('label[class*="label"], label[class*="Label"]'))), labels)) {
    const labelText = normalizeText(label.textContent || "");
    if (!labelText) continue;
    const hasRequiredMark = labelText.includes("*");
    const fieldLabel = labelText.replace(/\s*\*\s*$/, "");
    const container = findFieldContainer(label);
    if (!container) continue;
    const isZipCode = /^zip\s*code|zipcode|zip_code/i.test(fieldLabel);
    if (isZipCode)  { /* the reference's empty statement */ }else {
      const radioGroup = findRadioGroup(label, container);
      if (radioGroup) {
        const radios = Array.from(radioGroup.querySelectorAll('input[type="radio"]'));
        if (radios.length === 0) continue;
        const radioOptions = radios.map(radio => {
          let radioLabel = radio.closest('label[data-baseweb="radio"]');
          if (!radioLabel) radioLabel = radio.closest("label");
          if (!radioLabel && radio.id) radioLabel = form.querySelector(`label[for="${radio.id}"]`);
          const optionText = normalizeText(radioLabel?.textContent || "") || normalizeText(radio.value || "");
          return optionText;
        }).filter(Boolean);
        rules.push({
          type: FIELD_TYPE.RADIOGROUP,
          label: fieldLabel,
          required: true,
          options: radioOptions,
          $input: radios[0],
          $label: label
        });
        continue;
      }
    }
    const textarea = findNearestElement(label, container, "textarea[name]");
    if (textarea && !isInputDisabled(textarea)) {
      if (textarea.name?.startsWith("educations.") || textarea.name?.startsWith("experiences.")) continue;
      const sectionPrefix = getSectionLabelPrefix(textarea.name);
      rules.push({
        type: FIELD_TYPE.TEXT,
        label: buildSectionLabel(sectionPrefix, fieldLabel, textarea.name),
        required: textarea.getAttribute("aria-required") === "true" || hasRequiredMark,
        $input: textarea,
        $label: label
      });
      continue;
    }
    if (/phone/i.test(fieldLabel)) {
      const phoneRules = await buildUberPhoneRules(fieldLabel, container, form, label);
      if (phoneRules.length > 0) {
        rules.push(...phoneRules);
        continue;
      }
    }
    let combobox = null;
    const labelFor = label.getAttribute("for");
    if (labelFor) {
      const parentForm = label.closest("form");
      if (parentForm) combobox = parentForm.querySelector(`input[role="combobox"]#${labelFor}`);
    }
    if (!combobox || isInputDisabled(combobox)) combobox = findNearestElement(label, container, 'input[role="combobox"]');
    if (combobox && !isInputDisabled(combobox)) {
      if (/phone/i.test(fieldLabel)) {
        const phoneInputWrapper = combobox.closest('[data-baseweb="phone-input"]');
        if (phoneInputWrapper) continue;
      }
      const isZipCombobox = /^zip\s*code|zipcode|zip_code/i.test(fieldLabel) || /^zip\s*code|zipcode|zip_code/i.test(combobox.name || "");
      if (isZipCombobox) continue;
      const comboboxId = combobox.id || "";
      const comboboxName = combobox.name || "";
      const lowerLabel = fieldLabel.toLowerCase();
      let isStartMonth = comboboxId === "start-date-month" || comboboxId.includes("start") && comboboxId.includes("month");
      let isEndMonth = comboboxId === "end-date-month" || comboboxId.includes("end") && comboboxId.includes("month");
      if (!(isStartMonth || isEndMonth)) {
        isStartMonth = comboboxName.includes("startDate") && comboboxName.includes("month");
        isEndMonth = comboboxName.includes("endDate") && comboboxName.includes("month");
      }
      if (!(isStartMonth || isEndMonth)) {
        isStartMonth = /start.*date.*month|month.*start.*date/i.test(lowerLabel);
        isEndMonth = /end.*date.*month|month.*end.*date/i.test(lowerLabel);
      }
      const nearestYearInput = findNearestDateYearInput(combobox);
      const yearInputName = nearestYearInput?.name || null;
      if (!(isStartMonth || isEndMonth || !yearInputName)) {
        isStartMonth = yearInputName.includes("startDate");
        isEndMonth = yearInputName.includes("endDate");
      }
      if (yearInputName?.startsWith("educations.") || yearInputName?.startsWith("experiences.")) continue;
      const relatedInput = findNearestElement(label, container, 'input[name]:not([type="file"]), textarea[name]') || nearestYearInput;
      const relatedName = relatedInput?.name || yearInputName;
      const selectLabel = isStartMonth || isEndMonth ? buildDateLabel(isStartMonth ? "Start Date" : "End Date", "Month", yearInputName) : buildSectionLabel(getSectionLabelPrefix(relatedName), fieldLabel, relatedName);
      const selectOptions = await fetchComboboxOptions(combobox);
      let caption = container.querySelector('[data-baseweb="form-control-caption"]');
      if (!caption) caption = container.querySelector('[role="alert"]');
      if (!caption) {
        const containerParent = container.parentElement;
        if (containerParent) caption = containerParent.querySelector('[data-baseweb="form-control-caption"]');
      }
      if (!caption && !(caption = container.querySelector('[class*="error"], [class*="Error"], [class*="caption"], [class*="Caption"]'))) {
        const parentOfContainer = container.parentElement;
        if (parentOfContainer) caption = parentOfContainer.querySelector('[class*="error"], [class*="Error"]');
      }
      const hasRequiredCaption = caption?.textContent?.includes("Required field") || caption?.textContent?.includes("required") || false;
      const isRequired = combobox.getAttribute("aria-required") === "true" || combobox.getAttribute("aria-invalid") === "true" || hasRequiredMark || hasRequiredCaption;
      const isSubsidiaryQuestion = /currently.*employed.*subsidiaries?/i.test(selectLabel) || /subsidiaries?.*employed/i.test(selectLabel);
      rules.push({
        type: FIELD_TYPE.SELECT,
        label: selectLabel,
        required: isRequired || isSubsidiaryQuestion,
        options: selectOptions,
        $input: combobox,
        $label: label
      });
      continue;
    }
    let textInput = null;
    const inputForId = label.getAttribute("for") || "";
    if (inputForId) {
      const forTarget = document.getElementById(inputForId);
      if (forTarget instanceof HTMLInputElement && (container.contains(forTarget) || form.contains(forTarget))) textInput = forTarget;
    }
    if (!textInput) textInput = findNearestElement(label, container, 'input:not([type="file"]):not([role="combobox"])');
    if (textInput && !isInputDisabled(textInput) && textInput.getAttribute("role") !== "combobox") {
      if (textInput.name?.startsWith("educations.") || textInput.name?.startsWith("experiences.") || textInput.name === "mobileNumber") continue;
      const isProfileUrlInput = /linkedInURL|githubURL|otherURL/i.test(textInput.name || "");
      if (isProfileUrlInput) continue;
      const textSectionPrefix = getSectionLabelPrefix(textInput.name);
      let textLabel = buildSectionLabel(textSectionPrefix, fieldLabel, textInput.name);
      const inputHint = (textInput.name || textInput.id || textInput.getAttribute("aria-label") || textInput.getAttribute("autocomplete") || "").toLowerCase();
      const isNameLabel = /first\s*name|last\s*name/i.test(textLabel);
      if (isNameLabel) {
        const isFirstNameHint = /firstname|first\s*name|given-name|givenname|given/i.test(inputHint);
        const isLastNameHint = /lastname|last\s*name|family-name|familyname|family|surname/i.test(inputHint);
        if (isFirstNameHint && !isLastNameHint) textLabel = "First Name";else if (isLastNameHint && !isFirstNameHint) textLabel = "Last Name";
      }
      const isFirstName = /first\s*name/i.test(textLabel);
      const isLastName = /last\s*name/i.test(textLabel);
      const isZipCodeText = /^zip\s*code|zipcode|zip_code/i.test(textLabel) || /^zip\s*code|zipcode|zip_code/i.test(textInput.name || "");
      const isProfileLink = /linkedin|github|portfolio/i.test(textLabel);
      if (isZipCodeText) {
        rules.push({
          type: FIELD_TYPE.TEXT,
          label: textLabel,
          required: true,
          $input: textInput,
          $label: label
        });
        continue;
      }
      const isNameField = isFirstName || isLastName;
      rules.push({
        type: FIELD_TYPE.TEXT,
        label: textLabel,
        required: isNameField || textInput.getAttribute("aria-required") === "true" && !isProfileLink || hasRequiredMark && !isProfileLink,
        $input: textInput,
        $label: label
      });
      continue;
    }
  }
  const yearInputs = Array.from(form.querySelectorAll<HTMLInputElement>('input[name$=".startDate.year"], input[name$=".endDate.year"]'));
  for (const yearInput of yearInputs) {
    if (isInputDisabled(yearInput) || yearInput.name?.startsWith("educations.") || yearInput.name?.startsWith("experiences.")) continue;
    const dateLabel = yearInput.name.includes(".startDate.year") ? "Start Date" : "End Date";
    const yearLabel = buildDateLabel(dateLabel, "Year", yearInput.name);
    rules.push({
      type: FIELD_TYPE.TEXT,
      label: yearLabel,
      required: yearInput.getAttribute("aria-required") === "true",
      $input: yearInput,
      $label: yearInput
    });
  }
  let checkboxLabels = Array.from(form.querySelectorAll('label[data-baseweb="checkbox"]'));
  for (const checkboxLabel of (checkboxLabels.length === 0 && (checkboxLabels = Array.from(form.querySelectorAll('label:has(input[type="checkbox"])'))).length === 0 && (checkboxLabels = Array.from(form.querySelectorAll('label[class*="checkbox"]'))), checkboxLabels)) {
    const checkbox = checkboxLabel.querySelector<HTMLInputElement>('input[type="checkbox"]');
    if (!checkbox || isInputDisabled(checkbox)) continue;
    const checkboxText = normalizeText(checkboxLabel.textContent || "");
    if (!checkboxText || checkbox.name?.startsWith("educations.") || checkbox.name?.startsWith("experiences.")) continue;
    const checkboxSectionPrefix = getSectionLabelPrefix(checkbox.name);
    rules.push({
      type: FIELD_TYPE.CHECKBOX,
      label: buildSectionLabel(checkboxSectionPrefix, checkboxText, checkbox.name),
      required: checkbox.getAttribute("aria-required") === "true",
      options: ["Yes", "No"],
      $checkboxs: [checkbox],
      $input: checkbox,
      $label: checkboxLabel
    });
  }
  try {
    const educationRules = getEducationRules();
    if (educationRules.length > 0) rules.push(...educationRules);else addFallbackSectionRules(rules);
  } catch (error) {
    addFallbackSectionRules(rules);
  }
  try {
    const employmentRules = getEmploymentRules();
    if (employmentRules.length > 0) rules.push(...employmentRules);else addFallbackSectionRules(rules);
  } catch (error) {
    addFallbackSectionRules(rules);
  }
  for (const rule of rules) if (rule.type === FIELD_TYPE.RADIOGROUP) rule.required = true;
  for (const [fieldName, defaultLabel] of Object.entries(URL_FIELD_LABELS)) {
    const urlInput = form.querySelector(`input[name="${fieldName}"][type="url"]:not([type="file"]):not([role="combobox"])`);
    if (!urlInput || isInputDisabled(urlInput)) continue;
    const alreadyAdded = rules.some(existingRule => {
      const existingInput = existingRule.$input;
      return existingInput?.name === fieldName;
    });
    if (alreadyAdded) continue;
    let urlLabel = null;
    const controlContainer = urlInput.closest('[data-baseweb="form-control-container"]');
    if (controlContainer) {
      const previousSibling = controlContainer.previousElementSibling;
      if (previousSibling) urlLabel = previousSibling.querySelector?.('label[data-baseweb="form-control-label"]');
    }
    if (!urlLabel) {
      const urlBlock = urlInput.closest('[data-baseweb="block"], [data-baseweb="flex-grid-item"]');
      if (urlBlock) {
        const blockLabels = Array.from(urlBlock.querySelectorAll('label[data-baseweb="form-control-label"]'));
        let closestLabel = null;
        let minNodeCount = 1 / 0;
        for (const blockLabel of blockLabels) if (urlInput.compareDocumentPosition(blockLabel) & Node.DOCUMENT_POSITION_PRECEDING) {
          const range = document.createRange();
          range.setStartAfter(blockLabel);
          range.setEndBefore(urlInput);
          const nodeCount = range.cloneContents().childNodes.length;
          if (nodeCount < minNodeCount) {
            minNodeCount = nodeCount;
            closestLabel = blockLabel;
          }
        }
        if (closestLabel) urlLabel = closestLabel;
      }
    }
    if (!urlLabel && urlInput.id) urlLabel = form.querySelector(`label[for="${urlInput.id}"]`);
    let urlLabelText = defaultLabel;
    if (urlLabel) {
      const foundLabelText = urlLabel.textContent?.trim() || urlLabel.innerText?.trim();
      if (foundLabelText) {
        const lowerLabelText = foundLabelText.toLowerCase();
        const lowerFieldName = fieldName.toLowerCase();
        const isLinkedInMatch = lowerFieldName.includes("linkedin") && lowerLabelText.includes("linkedin");
        const isGithubMatch = lowerFieldName.includes("github") && lowerLabelText.includes("github");
        const isPortfolioMatch = (lowerFieldName.includes("other") || lowerFieldName.includes("portfolio")) && lowerLabelText.includes("portfolio");
        if (isLinkedInMatch || isGithubMatch || isPortfolioMatch) urlLabelText = foundLabelText;
      }
    }
    rules.push({
      type: FIELD_TYPE.TEXT,
      label: urlLabelText,
      required: false,
      $input: urlInput,
      $label: urlLabel
    });
  }
  const firstNameInput = form.querySelector('input[name="firstName"]');
  const lastNameInput = form.querySelector('input[name="lastName"]');
  const normalizeLabel = rawLabel => String(rawLabel ?? "").trim().replace(/\s*\*$/, "");
  const isFirstNameLabel = text => /^first\s*name$/i.test(normalizeLabel(text));
  const isLastNameLabel = text => /^last\s*name$/i.test(normalizeLabel(text));
  if (firstNameInput?.isConnected && lastNameInput?.isConnected) {
    for (const textRule of rules) {
      if (textRule.type !== FIELD_TYPE.TEXT) continue;
      const ruleLabel = textRule.label;
      if (isFirstNameLabel(ruleLabel)) {
        textRule.$input = firstNameInput;
        textRule.label = "First Name";
      } else if (isLastNameLabel(ruleLabel)) {
        textRule.$input = lastNameInput;
        textRule.label = "Last Name";
      }
    }
    let hasFirstName = false;
    let hasLastName = false;
    const dedupedRules = [];
    for (const candidateRule of rules) {
      if (candidateRule.type !== FIELD_TYPE.TEXT) {
        dedupedRules.push(candidateRule);
        continue;
      }
      const candidateLabel = candidateRule.label;
      if (candidateLabel === "First Name") {
        if (hasFirstName) continue;
        hasFirstName = true;
      } else if (candidateLabel === "Last Name") {
        if (hasLastName) continue;
        hasLastName = true;
      }
      dedupedRules.push(candidateRule);
    }
    rules.length = 0;
    rules.push(...dedupedRules);
  }
  return rules;
}
export async function getFormSnapshot() {
  const snapshot = {};
  const form = findMainForm();
  if (!form) return snapshot;
  const inputs = Array.from(form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[name]:not([type="file"]), textarea[name]'));
  for (const input of inputs) {
    if (isInputDisabled(input)) continue;
    const fieldName = input.name || input.name;
    if (fieldName.startsWith("educations.") || fieldName.startsWith("experiences.")) continue;
    const sectionPrefix = getSectionLabelPrefix(fieldName);
    const container = input.closest('[data-baseweb="flex-grid-item"]') || input.closest('[data-baseweb="block"]') || input.parentElement;
    const labelElement = container?.querySelector('label[data-baseweb="form-control-label"]');
    const labelText = normalizeText(labelElement?.textContent || "");
    let key = labelText;
    if (!key) key = fieldName.endsWith(".startDate.year") ? "Start Date - Year" : fieldName.endsWith(".endDate.year") ? "End Date - Year" : fieldName;
    snapshot[key = buildSectionLabel(sectionPrefix, key, fieldName)] = input.value ?? "";
  }
  let checkboxLabels = Array.from(form.querySelectorAll('label[data-baseweb="checkbox"]'));
  for (const checkboxLabel of (checkboxLabels.length === 0 && (checkboxLabels = Array.from(form.querySelectorAll('label:has(input[type="checkbox"])'))).length === 0 && (checkboxLabels = Array.from(form.querySelectorAll('label[class*="checkbox"]'))), checkboxLabels)) {
    const checkbox = checkboxLabel.querySelector<HTMLInputElement>('input[type="checkbox"]');
    if (!checkbox || checkbox.name?.startsWith("educations.") || checkbox.name?.startsWith("experiences.")) continue;
    const checkboxText = normalizeText(checkboxLabel.textContent || "");
    const checkboxSectionPrefix = getSectionLabelPrefix(checkbox.name);
    const checkboxKey = buildSectionLabel(checkboxSectionPrefix, checkboxText || checkbox.name, checkbox.name);
    snapshot[checkboxKey] = checkbox.checked ? "Yes" : "No";
  }
  return snapshot;
}
function getSectionItemSnapshot(form, index, sectionPrefix, fieldMap) {
  const item: Record<string, any> = {};
  for (const [fieldKey, fieldConfig] of Object.entries(fieldMap)) {
    const fieldInput = form.querySelector(`${fieldConfig.selector}[name="${sectionPrefix}.${index}.${fieldKey}"]`);
    if (fieldInput) if (fieldInput.type === "checkbox") item[fieldConfig.key] = fieldInput.checked ? "Yes" : "No";else item[fieldConfig.key] = fieldInput.value || "";
  }
  const startYearInput = form.querySelector(`input[name="${sectionPrefix}.${index}.startDate.year"]`);
  const endYearInput = form.querySelector(`input[name="${sectionPrefix}.${index}.endDate.year"]`);
  const startMonthCombobox = startYearInput ? findMonthComboboxForYear(startYearInput, "start") : null;
  const endMonthCombobox = endYearInput ? findMonthComboboxForYear(endYearInput, "end") : null;
  const readMonthValue = monthInput => monthInput ? monthInput.getAttribute("role") === "combobox" ? getFieldValue(monthInput, FIELD_TYPE.SELECT) : monthInput.value || "" : "";
  const startMonth = readMonthValue(startMonthCombobox);
  const endMonth = readMonthValue(endMonthCombobox);
  if (startMonthCombobox || startYearInput) item.Start = `${startMonth || ""}/${startYearInput?.value || ""}`.replace(/^\/$/, "");
  if (endMonthCombobox || endYearInput) item.End = `${endMonth || ""}/${endYearInput?.value || ""}`.replace(/^\/$/, "");
  return Object.keys(item).length > 0 ? item : null;
}
function getEducationItemSnapshot(form, index) {
  return getSectionItemSnapshot(form, index, "educations", {
    schoolName: {
      selector: "input",
      key: "School"
    },
    degree: {
      selector: "input",
      key: "Degree"
    },
    fieldOfStudy: {
      selector: "input",
      key: "Major"
    },
    isCurrent: {
      selector: 'input[type="checkbox"]',
      key: "Current"
    }
  });
}
function getEmploymentItemSnapshot(form, index) {
  const descriptionInput = form.querySelector(`textarea[name="experiences.${index}.description"], input[name="experiences.${index}.description"]`);
  const employmentItem: Record<string, any> = getSectionItemSnapshot(form, index, "experiences", {
    companyName: {
      selector: "input",
      key: "Company"
    },
    title: {
      selector: "input",
      key: "Position"
    },
    isCurrent: {
      selector: 'input[type="checkbox"]',
      key: "Current"
    }
  });
  if (descriptionInput && employmentItem) employmentItem.Description = descriptionInput.value || "";
  return employmentItem;
}
export function getEduAndEmploymentSnapshot() {
  const form = findMainForm();
  if (!form) return null;
  const {
    educationIndices,
    experienceIndices
  } = getSectionIndices(form);
  const educationItems = educationIndices.map(educationIndex => getEducationItemSnapshot(form, educationIndex)).filter(educationItem => !!educationItem);
  const employmentItems = experienceIndices.map(experienceIndex => getEmploymentItemSnapshot(form, experienceIndex)).filter(employmentItem => !!employmentItem);
  const snapshot: Record<string, any> = {};
  if (educationItems.length > 0) snapshot.education = educationItems;
  if (employmentItems.length > 0) snapshot.employment = employmentItems;
  return Object.keys(snapshot).length > 0 ? snapshot : null;
}
function getSectionItemFields(form, index, sectionPrefix) {
  const fields = [];
  const processedInputs = new Set();
  const inputs = Array.from(form.querySelectorAll(`input[name^="${sectionPrefix}.${index}."], textarea[name^="${sectionPrefix}.${index}."]`));
  if (inputs.length === 0) return fields;
  const firstInput = inputs[0];
  const sectionBlock = firstInput.closest('[data-baseweb="block"]');
  function findFieldLabel(element) {
    const container = element.closest('[data-baseweb="flex-grid-item"], [data-baseweb="block"], [data-baseweb="form-control-container"]');
    if (container) {
      const label = container.querySelector('label[data-baseweb="form-control-label"]');
      if (label) return label;
    }
    if (element.id) {
      const forLabel = form.querySelector(`label[for="${element.id}"]`);
      if (forLabel) return forLabel;
    }
    if (sectionBlock) {
      const blockLabels = Array.from(sectionBlock.querySelectorAll('label[data-baseweb="form-control-label"]'));
      for (const blockLabel of blockLabels) {
        const labelContainer = findFieldContainer(blockLabel);
        if (labelContainer && labelContainer.contains(element)) return blockLabel;
      }
    }
    return null;
  }
  function resolveFieldLabel(labelElement, fieldName) {
    if (labelElement) {
      const labelText = normalizeText(labelElement.textContent || "");
      const cleanedLabel = labelText.replace(/\s*\*\s*$/, "").trim();
      if (cleanedLabel) return cleanedLabel;
    }
    return fieldName.includes("schoolName") ? "School" : fieldName.includes("degree") ? "Degree" : fieldName.includes("fieldOfStudy") ? "Major (optional)" : fieldName.includes("companyName") ? "Company" : fieldName.includes("title") ? "Position" : fieldName.includes("description") ? "Description (optional)" : fieldName.includes("isCurrent") ? "Current" : "";
  }
  function processInput(fieldInput) {
    if (processedInputs.has(fieldInput) || isInputDisabled(fieldInput) || fieldInput.name?.includes("Date.year") || fieldInput.name?.includes("Date.month")) return;
    const fieldLabelElement = findFieldLabel(fieldInput);
    const fieldLabel = resolveFieldLabel(fieldLabelElement, fieldInput.name || "");
    if (fieldLabel) {
      if (fieldInput instanceof HTMLInputElement && fieldInput.type === "checkbox") {
        fields.push(createCheckboxRule(fieldInput, fieldLabel));
        processedInputs.add(fieldInput);
      } else if (fieldInput instanceof HTMLTextAreaElement) {
        const textareaRule = createTextRule(fieldInput, fieldLabel);
        textareaRule.required = fieldInput.getAttribute("aria-required") === "true";
        fields.push(textareaRule);
        processedInputs.add(fieldInput);
      } else if (fieldInput instanceof HTMLInputElement && fieldInput.getAttribute("role") === "combobox") {
        if (isPairedDateMonthCombobox(fieldInput, fieldLabelElement, fieldLabel, form, sectionPrefix, index)) return;
      } else if (fieldInput instanceof HTMLInputElement) {
        fields.push(createTextRule(fieldInput, fieldLabel));
        processedInputs.add(fieldInput);
      }
    }
  }
  for (const input of inputs) processInput(input);
  const addDateFields = (dateKind, defaultLabel) => {
    const yearInput = form.querySelector(`input[name="${sectionPrefix}.${index}.${dateKind}Date.year"]`);
    if (!yearInput || processedInputs.has(yearInput)) return;
    const monthCombobox = findMonthComboboxForYear(yearInput, dateKind);
    let dateLabelElement = null;
    const yearGridItem = yearInput.closest('[data-baseweb="flex-grid-item"]');
    if (yearGridItem) dateLabelElement = yearGridItem.querySelector('label[data-baseweb="form-control-label"]');
    if (!dateLabelElement && monthCombobox) {
      const monthGridItem = monthCombobox.closest('[data-baseweb="flex-grid-item"]');
      if (monthGridItem) dateLabelElement = monthGridItem.querySelector('label[data-baseweb="form-control-label"]');
    }
    let baseLabel = dateLabelElement ? normalizeText(dateLabelElement.textContent || "").replace(/\s*\*\s*$/, "").trim() : defaultLabel;
    baseLabel = baseLabel.replace(/\s*-\s*(Year|Month)\s*$/i, "").trim() || defaultLabel;
    const yearLabel = `${baseLabel} - Year`;
    const monthLabel = `${baseLabel} - Month`;
    if (monthCombobox && !processedInputs.has(monthCombobox)) {
      fields.push(createSelectRule(monthCombobox, monthLabel));
      processedInputs.add(monthCombobox);
    }
    fields.push(createTextRule(yearInput, yearLabel));
    processedInputs.add(yearInput);
  };
  addDateFields("start", "Start Date");
  addDateFields("end", "End Date");
  return fields;
}
function getSectionRules(type, sectionPrefix, label) {
  const form = findMainForm();
  if (!form) return [];
  const indices = type === FIELD_TYPE.EDUCATION ? getSectionIndices(form).educationIndices : getSectionIndices(form).experienceIndices;
  const sectionItems = [];
  for (const index of indices) {
    const itemFields = getSectionItemFields(form, index, sectionPrefix);
    if (itemFields.length > 0) {
      const firstField = itemFields[0];
      sectionItems.push({
        type,
        label,
        children: itemFields,
        required: true,
        options: buildUberSectionOptions(itemFields),
        $input: firstField?.$input || form
      });
    }
  }
  if (sectionItems.length === 0) return sectionItems;
  const numberedItems = sectionItems.map((item, itemIndex) => ({
    label: `${label} ${itemIndex + 1}`,
    type,
    children: item.children || [],
    required: true,
    options: item.options || [],
    $input: item.$input
  }));
  const mergedOptions = mergeChildOptions(numberedItems);
  const sectionRule = {
    type,
    label,
    children: numberedItems,
    required: true,
    options: mergedOptions,
    $input: sectionItems[0]?.$input || form
  };
  return [sectionRule];
}
export function getEducationRules() {
  return getSectionRules(FIELD_TYPE.EDUCATION, "educations", "Education");
}
export function getEmploymentRules() {
  return getSectionRules(FIELD_TYPE.EMPLOYMENT, "experiences", "Employment");
}
function sortFieldsByOrder(fields, order) {
  return [...fields].sort((fieldA, fieldB) => {
    const orderA = order[fieldA.label] || 999;
    const orderB = order[fieldB.label] || 999;
    return orderA - orderB;
  });
}
export function sortEducationFields(fields) {
  return sortFieldsByOrder(fields, {
    School: 1,
    Degree: 2,
    Major: 3,
    "Start Date - Month": 4,
    "Start Date - Year": 5,
    "End Date - Month": 6,
    "End Date - Year": 7,
    Current: 8
  });
}
export function sortEmploymentFields(fields) {
  return sortFieldsByOrder(fields, {
    Company: 1,
    Position: 2,
    "Description (optional)": 3,
    "Start Date - Month": 4,
    "Start Date - Year": 5,
    "End Date - Month": 6,
    "End Date - Year": 7,
    Current: 8
  });
}
function getFieldValue(input, type) {
  if (type === FIELD_TYPE.TEXT) return (input.value || "").trim();
  if (type === FIELD_TYPE.CHECKBOX) return input.checked ? "Yes" : "No";
  if (type === FIELD_TYPE.SELECT) {
    const selectElement = input;
    if (selectElement.tagName === "SELECT") return selectElement.value || "";
    const combobox = selectElement;
    if (combobox.getAttribute("role") === "combobox") {
      const activeDescendantId = combobox.getAttribute("aria-activedescendant");
      if (activeDescendantId) {
        const activeOption = document.getElementById(activeDescendantId);
        if (activeOption) {
          const activeText = normalizeText(activeOption.textContent || "");
          if (activeText) return activeText;
        }
      }
      const listboxId = combobox.getAttribute("aria-controls");
      if (listboxId) {
        const listbox = document.getElementById(listboxId);
        if (listbox) {
          const selectedOption = listbox.querySelector('[role="option"][aria-selected="true"]');
          if (selectedOption) {
            const selectedText = normalizeText(selectedOption.textContent || "");
            if (selectedText) return selectedText;
          }
        }
      }
      const selectContainer = combobox.closest('[data-baseweb="select"]');
      if (selectContainer) {
        const valueElement = selectContainer.querySelector("[value]");
        if (valueElement) {
          const containerValue = valueElement.getAttribute("value") || normalizeText(valueElement.textContent || "");
          if (containerValue) return containerValue;
        }
      }
      return combobox.value || "";
    }
    return selectElement.value || "";
  }
  if (type === FIELD_TYPE.RADIOGROUP) {
    const radioGroup = input.closest('[role="radiogroup"]');
    if (!radioGroup) return "";
    const checkedRadio = radioGroup.querySelector('input[type="radio"]:checked');
    if (!checkedRadio) return "";
    const radioLabel = checkedRadio.closest('label[data-baseweb="radio"]');
    return radioLabel ? (radioLabel.textContent || "").trim() : checkedRadio.value || "";
  }
  return "";
}
export async function getFormSnapshotFromRules(rules) {
  const snapshot = {};
  const connectedRules = rules.filter(rule => {
    const ruleInput = rule.$input;
    return !!ruleInput && !!ruleInput.isConnected;
  });
  for (const connectedRule of connectedRules) {
    if (connectedRule.type === FIELD_TYPE.EDUCATION || connectedRule.type === FIELD_TYPE.EMPLOYMENT) continue;
    const input = connectedRule.$input;
    if (!input || connectedRule.type !== FIELD_TYPE.RADIOGROUP && (input.disabled || input.hasAttribute("disabled") || input.hasAttribute("readonly"))) continue;
    const value = getFieldValue(input, connectedRule.type);
    if (connectedRule.label && value !== null) snapshot[connectedRule.label] = value;
  }
  const sectionSnapshot = getEduAndEmploymentSnapshot();
  return sectionSnapshot ? {
    ...snapshot,
    ...sectionSnapshot
  } : snapshot;
}
export async function getFormSnapshotWithEducationAndEmployment() {
  const formSnapshot = await getFormSnapshot();
  const sectionSnapshot = getEduAndEmploymentSnapshot();
  return sectionSnapshot ? {
    ...formSnapshot,
    ...sectionSnapshot
  } : formSnapshot;
}
