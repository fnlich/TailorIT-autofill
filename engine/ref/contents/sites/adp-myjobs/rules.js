var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(
    exports,
    "extractEducationRulesForFillFromPage",
    () => extractEducationRulesForFillFromPage
  ),
  parcelHelpers.export(
    exports,
    "extractEmploymentRulesForFillFromPage",
    () => extractEmploymentRulesForFillFromPage
  ),
  parcelHelpers.export(exports, "expandAdpMyJobsPhoneRules", () => expandAdpMyJobsPhoneRules),
  parcelHelpers.export(
    exports,
    "shouldFillAdpMyJobsPhoneRule",
    () => shouldFillAdpMyJobsPhoneRule
  ),
  parcelHelpers.export(exports, "isAngularInvalidControl", () => isAngularInvalidControl),
  parcelHelpers.export(
    exports,
    "normalizeAdpMyJobsSdfRadioOptions",
    () => normalizeAdpMyJobsSdfRadioOptions
  ),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _delay = require("~utils/delay"),
  _manualConsent = require("../adp-shared/manual-consent"),
  _deepQuery = require("./deep-query"),
  _radioOptions = require("./radio-options"),
  _sections = require("./sections");
async function extractRules() {
  let rules = [],
    hasEmploymentHistory = !!document.querySelector('.page-content-container[aria-label="Employment History"]'),
    hasEducationHistory = !!document.querySelector('.page-content-container[aria-label="Education History"]'),
    formGroups = Array.from(document.querySelectorAll("adp-form-group[data-name]"));
  if (hasEmploymentHistory) {
    let employmentRule = await extractFirstEmploymentRule();
    for (let formGroup of (employmentRule && rules.push(employmentRule), formGroups))
      formGroup.closest("rm-repeating-form") || rules.push(...await extractRulesFromFormGroup(formGroup))
  } else if (hasEducationHistory) {
    let[educationRule] = await extractEducationRulesForFillFromPage(1);
    for (let formGroup of (educationRule && rules.push(educationRule), formGroups))
      formGroup.closest("rm-repeating-form") || rules.push(...await extractRulesFromFormGroup(formGroup))
  } else
    for (let formGroup of formGroups) rules.push(...await extractRulesFromFormGroup(formGroup));
  let radioGroups = Array.from(document.querySelectorAll('sdf-radio-group[role="radiogroup"]'));
  for (let radioGroup of radioGroups) {
    if (radioGroup.closest("adp-form-group[data-name]")) continue;
    let radioRule = extractStandaloneRadioGroupRule(radioGroup);
    radioRule && rules.push(radioRule)
  }
  let selects = Array.from(document.querySelectorAll("sdf-select-simple"));
  for (let select of selects) {
    if (select.closest("adp-form-group[data-name]")) continue;
    let selectRule = await extractStandaloneSelectRule(select);
    selectRule && rules.push(selectRule)
  }
  let prescreeningInputs = Array.from(document.querySelectorAll("#prescreeningForm sdf-textarea, #prescreeningForm sdf-input, #prescreeningForm textarea, #prescreeningForm input:not([type='hidden'])"));
  for (let prescreeningInput of prescreeningInputs) {
    if (prescreeningInput.closest("adp-form-group[data-name]")
      || prescreeningInput.closest("sdf-radio-group, sdf-select-simple"))
      continue;
    let textRule = extractPrescreeningTextRule(prescreeningInput);
    textRule && rules.push(textRule)
  }
  return rules.filter(rule => !(0, _manualConsent.isOptionalAdpSmsConsentRule)(rule))
}
async function extractEducationRulesForFillFromPage(maxSections) {
  let educationRules = [];
  for (let section of (0, _sections.getAdpMyJobsEducationSections)().slice(0, maxSections)) {
    let firstControl = section.querySelector("sdf-select-simple, sdf-input, input");
    firstControl && await (0, _sections.expandAdpMyJobsCollapsedSection)(firstControl);
    let children = [];
    for (let formGroup of section.querySelectorAll("adp-form-group[data-name]"))
      children.push(...await extractRulesFromFormGroup(formGroup));
    if (!children.length) break;
    educationRules.push({
      type: _enums.FIELD_TYPE.EDUCATION,
      label: "Education",
      required: children.some(child => child.required),
      children: children,
      options: children.map(child => ({
        type: child.type,
        label: child.label,
        options: child.options || [],
        ...child.description && { description: child.description }
      }))
    })
  }
  return educationRules
}
async function extractFirstEmploymentRule() {
  let employmentContainer = document.querySelector('.page-content-container[aria-label="Employment History"]');
  if (!employmentContainer) return null;
  let repeatingForm = employmentContainer.querySelector("rm-repeating-form");
  if (!repeatingForm) return null;
  let expandableBoxes = Array.from(repeatingForm.querySelectorAll("sdf-expandable-box")),
    employerBoxes = expandableBoxes.filter(box => {
      let headerText = (box.querySelector('[slot="header"]')?.textContent || "").replace(/\s+/g, " ").trim().toLowerCase() || "";
      return !!headerText.includes("employer")
        || !!box.querySelector("adp-form-group label.form-control-label:not(.form-control-label-hidden)")
    });
  if (0 === employerBoxes.length) return null;
  let firstEmployerBox = employerBoxes[0],
    formGroups = Array.from(firstEmployerBox.querySelectorAll("adp-form-group[data-name]")),
    children = [];
  for (let formGroup of formGroups)
    children.push(...await extractRulesFromFormGroup(formGroup));
  if (0 === children.length) return null;
  let employmentRule = {
    type: _enums.FIELD_TYPE.EMPLOYMENT,
    label: "employment",
    required: false,
    children: children,
    options: children.map(child => ({ type: child.type, label: child.label, options: child.options || [] }))
  };
  return employmentRule
}
async function extractEmploymentRulesForFillFromPage() {
  let employmentContainer = document.querySelector('.page-content-container[aria-label="Employment History"]');
  if (!employmentContainer) return [];
  let repeatingForm = employmentContainer.querySelector("rm-repeating-form");
  if (!repeatingForm) return [];
  let expandableBoxes = Array.from(repeatingForm.querySelectorAll("sdf-expandable-box")),
    employerBoxes = expandableBoxes.filter(box => {
      let headerText = (box.querySelector('[slot="header"]')?.textContent || "").replace(/\s+/g, " ").trim().toLowerCase() || "";
      return !!headerText.includes("employer")
        || !!box.querySelector("adp-form-group label.form-control-label:not(.form-control-label-hidden)")
    }),
    employmentRules = [];
  for (let employerBox of employerBoxes) {
    let formGroups = Array.from(employerBox.querySelectorAll("adp-form-group[data-name]")),
      children = [];
    for (let formGroup of formGroups)
      children.push(...await extractRulesFromFormGroup(formGroup));
    0 !== children.length
      && employmentRules.push({
        type: _enums.FIELD_TYPE.EMPLOYMENT,
        label: "employment",
        required: false,
        children: children,
        options: children.map(child => ({ type: child.type, label: child.label, options: child.options || [] }))
      })
  }
  return employmentRules
}
async function readSelectOptionsByExpanding(select) {
  try {
    let triggerButton = (0, _deepQuery.querySelectorDeep)(
        ".trigger-button[role='button'], [part='frame'][role='button'], [role='button'][aria-expanded]",
        select
      ),
      expansionControl = (0, _deepQuery.querySelectorDeep)(
        "sdf-icon.expansion-control, [part='expansion-trigger-control']",
        select
      ),
      clickTarget = triggerButton ?? expansionControl ?? select;
    clickTarget.click();
    let optionTexts = [];
    for (let attempt = 0; attempt < 30 && !((optionTexts = getOptionTexts(getSelectOptionElements(select))).length > 0); attempt++)
      await (0, _delay.delay)(100);
    return clickTarget.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, composed: true })),
      await (0, _delay.delay)(300),
      "false" !== clickTarget.getAttribute("aria-expanded") && (clickTarget.click(), await (0, _delay.delay)(300)),
      optionTexts
  } catch {
    return []
  }
}
async function readVisibleListboxOptions(select) {
  let triggerButton = (0, _deepQuery.querySelectorDeep)(
    ".trigger-button[role='button'], [part='frame'][role='button'], [role='button'][aria-expanded]",
    select
  );
  if (!triggerButton) return [];
  try {
    "true" !== triggerButton.getAttribute("aria-expanded") && triggerButton.click();
    for (let attempt = 0; attempt < 30; attempt++) {
      if ("true" === triggerButton.getAttribute("aria-expanded")) {
        let listboxes = querySelectorAllDeep("[role='listbox']", select);
        for (let listbox of listboxes) {
          let rect = listbox.getBoundingClientRect(),
            style = getComputedStyle(listbox);
          if (isHiddenOrOutsideRoot(listbox, select)
            || rect.width <= 0
            || rect.height <= 0
            || "none" === style.display
            || "hidden" === style.visibility
            || "true" === listbox.getAttribute("aria-hidden")
            || "true" === listbox.getAttribute("aria-disabled"))
            continue;
          let optionTexts = getOptionTexts(querySelectorAllDeep("sdf-select-item, [role='option']", listbox));
          if (optionTexts.length) return Array.from(new Set(optionTexts))
        }
      }
      await (0, _delay.delay)(100)
    }
    return []
  } catch {
    return []
  } finally {
    try {
      triggerButton.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true, composed: true })),
        await new Promise(resolve => setTimeout(resolve, 100)),
        "true" === triggerButton.getAttribute("aria-expanded")
          && (triggerButton.click(),
            await new Promise(resolve => setTimeout(resolve, 100)))
    } catch {}
  }
}
function isHiddenOrOutsideRoot(element, root) {
  let current = element;
  for (; current;) {
    let isBusy = current.hasAttribute("aria-busy") && current.getAttribute("aria-busy")?.trim().toLowerCase() !== "false";
    if (isBusy
      || current.hasAttribute("hidden")
      || current.hasAttribute("inert")
      || current.getAttribute("aria-hidden")?.trim().toLowerCase() === "true")
      break;
    if (current === root) return false;
    let rootNode = current.getRootNode();
    current = current.parentElement || (rootNode instanceof ShadowRoot ? rootNode.host : null)
  }
  return true
}
function getSelectOptionElements(select) {
  return querySelectorAllDeep("sdf-select-item, [role='option']", select)
}
function getOptionTexts(optionElements) {
  return optionElements.map(optionElement => optionElement.getAttribute("aria-label")?.trim() || optionElement.textContent?.replace(/\s+/g, " ").trim() || "")
    .filter(text => text && "-" !== text)
}
function getPhoneCountryCodeSelect(phoneNumberInput) {
  return (0, _deepQuery.querySelectorDeep)(
    'sdf-select-simple[embedded-context="phone-number"]',
    phoneNumberInput
  )
}
async function extractPhoneCountryCodeOptions(countryCodeSelect) {
  let optionTexts = getOptionTexts(querySelectorAllDeep("sdf-select-item, [role='option']", countryCodeSelect));
  return 0 === optionTexts.length && (optionTexts = await readSelectOptionsByExpanding(countryCodeSelect)),
    Array.from(new Set(optionTexts))
}
function expandAdpMyJobsPhoneRules(phoneRule, countryCodeSelect, countryCodeOptions) {
  return countryCodeSelect
    ? [
      {
        type: _enums.FIELD_TYPE.SELECT,
        label: _phoneCountryCode.PHONE_COUNTRY_CODE_LABEL,
        required: phoneRule.required,
        options: countryCodeOptions,
        description: _phoneCountryCode.PHONE_COUNTRY_CODE_DESCRIPTION,
        $input: countryCodeSelect,
        $label: phoneRule.$label
      },
      { ...phoneRule, description: _phoneCountryCode.LOCAL_PHONE_DESCRIPTION }
    ]
    : [phoneRule]
}
function shouldFillAdpMyJobsPhoneRule(rule, isCountryCodeFilled) {
  return rule.description !== _phoneCountryCode.LOCAL_PHONE_DESCRIPTION || isCountryCodeFilled
}
async function extractRulesFromFormGroup(formGroup) {
  let rule = await extractRuleFromFormGroup(formGroup);
  if (!rule) return [];
  if (rule.type === _enums.FIELD_TYPE.SELECT
    && /\bsalary\b/i.test(rule.label)
    && Array.isArray(rule.options)
    && rule.options.length > 0
    && rule.options.every(option => /^(?:USD|EUR|GBP|CAD|AUD|NZD|JPY|CNY|INR|CHF|HKD|SGD|KRW|BRL|MXN|ZAR)(?:\s*[$\u20ac\u00a3\u00a5\u20b9])?$/.test(String(option).trim()))) {
    let amountControls = Array.from(formGroup.querySelectorAll("sdf-input, input, textarea"))
      .filter(control => !control.closest("sdf-select-simple, sdf-phone-number-input, sdf-date-picker")
        && ("sdf-input" === control.tagName.toLowerCase() || !control.closest("sdf-input")));
    if (1 === amountControls.length) {
      let amountControl = amountControls[0],
        amountInput = (0, _deepQuery.querySelectorDeep)("input, textarea", amountControl) || amountControl;
      if (!amountInput.disabled
        && !amountInput.readOnly
        && !amountControl.hasAttribute("disabled")
        && "hidden" !== amountInput.getAttribute("type"))
        return [
          { ...rule, label: `${rule.label} - Currency` },
          {
            type: _enums.FIELD_TYPE.TEXT,
            label: `${rule.label} - Amount`,
            required: rule.required,
            description: "Return one non-negative number for the salary amount, without currency, grouping separators, a range, or a time period.",
            $input: amountInput,
            $label: rule.$label
          }
        ]
    }
  }
  let eSignature = formGroup.querySelector("dynamic-form-e-signature");
  if (eSignature && rule.type === _enums.FIELD_TYPE.RADIOGROUP) {
    let signatureControl = eSignature.querySelector("sdf-input"),
      signatureInput = signatureControl ? (0, _deepQuery.querySelectorDeep)("input", signatureControl) : null;
    if (signatureControl && signatureInput && !signatureInput.disabled && !signatureInput.readOnly) {
      let signatureLabel = cleanLabel(_deepQuery.querySelectorDeep("label", signatureControl)?.textContent || "") || "Type in your name";
      return [
        rule,
        {
          type: _enums.FIELD_TYPE.TEXT,
          label: signatureLabel,
          required: rule.required,
          description: "Electronic signature: return the applicant's full legal name.",
          $input: signatureInput,
          $label: signatureControl
        }
      ]
    }
  }
  if (formGroup.getAttribute("data-name")?.toLowerCase() !== "phone") return [rule];
  let phoneNumberInput = formGroup.querySelector("sdf-phone-number-input"),
    countryCodeSelect = phoneNumberInput ? getPhoneCountryCodeSelect(phoneNumberInput) : null;
  if (!phoneNumberInput || !countryCodeSelect || rule.type !== _enums.FIELD_TYPE.TEXT) return [rule];
  let countryCodeOptions = await extractPhoneCountryCodeOptions(countryCodeSelect);
  return console.debug(
    "[ADP MyJobs][PhoneCountryCode] extracted embedded selector",
    { fieldName: "phone", optionCount: countryCodeOptions.length }
  ),
    expandAdpMyJobsPhoneRules(rule, countryCodeSelect, countryCodeOptions)
}
async function extractRuleFromFormGroup(formGroup) {
  let labelElement = formGroup.querySelector("label.form-control-label"),
    rawLabel = labelElement?.querySelector(".valid-label")?.textContent?.replace(/\s+/g, " ")?.trim()
      || labelElement?.textContent?.replace(/\s+/g, " ")?.trim()
      || "",
    label = cleanLabel(rawLabel);
  if (!label) return null;
  let isRequired = !!labelElement?.querySelector(".required") || isFormGroupRequired(formGroup, labelElement),
    radioGroup = formGroup.querySelector("sdf-radio-group");
  if (radioGroup) {
    let radios = (0, _radioOptions.getAvailableSdfRadios)(radioGroup);
    if (radios.length > 0) {
      let radioOptions = normalizeAdpMyJobsSdfRadioOptions(
        radios.map(radio => (0, _radioOptions.getSdfRadioButtonText)(radio)),
        radios.length
      );
      return {
        type: _enums.FIELD_TYPE.RADIOGROUP,
        label: label,
        required: isRequired,
        options: radioOptions.length ? radioOptions : undefined,
        $radios: radios,
        $radioParent: radioGroup,
        $input: radios[0],
        $label: labelElement || formGroup
      }
    }
  }
  let checkbox = formGroup.querySelector("sdf-checkbox");
  if (checkbox)
    return {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: label,
      required: isRequired,
      options: [label],
      $checkboxs: [checkbox],
      $input: checkbox,
      $label: labelElement || formGroup
    };
  let select = formGroup.querySelector("sdf-select-simple");
  if (select) {
    let selectOptions = Array
      .from(select.querySelectorAll("sdf-select-item"))
      .map(selectItem => selectItem.textContent?.replace(/\s+/g, " ")?.trim() || "")
      .filter(text => text && "-" !== text);
    return select.closest('.page-content-container[aria-label="Education History"]')
      ? selectOptions = await readVisibleListboxOptions(select)
      : 0 === selectOptions.length && (selectOptions = await readSelectOptionsByExpanding(select)),
      {
        type: _enums.FIELD_TYPE.SELECT,
        label: label,
        required: isRequired,
        options: selectOptions.length ? selectOptions : getFallbackSelectOptions(label),
        $input: select,
        $label: labelElement || formGroup
      }
  }
  let phoneNumberInput = formGroup.querySelector("sdf-phone-number-input");
  if (phoneNumberInput) {
    let telInput = (0, _deepQuery.querySelectorDeep)('input[type="tel"], input', phoneNumberInput);
    return telInput
      ? {
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        required: isRequired,
        $input: telInput,
        $label: labelElement || formGroup
      }
      : null
  }
  let nativeInput = formGroup.querySelector("input, textarea");
  if (nativeInput)
    return "file" === nativeInput.type || nativeInput.hasAttribute("disabled") || nativeInput.readOnly
      ? null
      : {
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        required: isRequired,
        $input: nativeInput,
        $label: labelElement || formGroup
      };
  let sdfTextarea = formGroup.querySelector("sdf-textarea");
  if (sdfTextarea) {
    let textareaInput = (0, _deepQuery.querySelectorDeep)("textarea, input", sdfTextarea);
    return {
      type: _enums.FIELD_TYPE.TEXT,
      label: label,
      required: isRequired,
      $input: textareaInput || sdfTextarea,
      $label: labelElement || formGroup
    }
  }
  let datePicker = formGroup.querySelector("sdf-date-picker");
  if (datePicker)
    return {
      type: _enums.FIELD_TYPE.DATE,
      label: label,
      required: isRequired,
      description: "MM/DD/YYYY",
      $input: datePicker,
      $label: labelElement || formGroup
    };
  let sdfInput = formGroup.querySelector("sdf-input");
  if (sdfInput) {
    let innerInput = (0, _deepQuery.querySelectorDeep)("input, textarea", sdfInput);
    return innerInput
      ? innerInput.hasAttribute("disabled") || innerInput instanceof HTMLInputElement && innerInput.readOnly
        ? null
        : {
          type: _enums.FIELD_TYPE.TEXT,
          label: label,
          required: isRequired,
          $input: innerInput,
          $label: labelElement || formGroup
        }
      : {
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        required: isRequired,
        $input: sdfInput,
        $label: labelElement || formGroup
      }
  }
  return null
}
function isFormGroupRequired(formGroup, labelElement) {
  if (formGroup.hasAttribute("required")
    || "true" === formGroup.getAttribute("aria-required")
    || labelElement
      && (labelElement.classList.contains("required")
        || labelElement.querySelector(".required, .required-indicator, [class*='required']")
        || labelElement.textContent?.includes("*")))
    return true;
  let wrapper = formGroup.closest("div, fieldset");
  return !!(wrapper && (wrapper.classList.contains("required") || wrapper.querySelector(".required, .required-indicator")))
}
function isAngularInvalidControl(control) {
  return !!control?.classList?.contains("ng-invalid")
}
function cleanLabel(text) {
  return text.replace(/\s+/g, " ").replace(/\*/g, "").replace(/\u00a0/g, " ").trim()
}
function getFallbackSelectOptions(label) {
  let lowerLabel = label.toLowerCase();
  return lowerLabel.includes("may we contact")
    ? ["Yes", "No"]
    : lowerLabel.includes("current or previous employer")
      ? ["Current employer", "Previous employer"]
      : "current employer" === lowerLabel || lowerLabel.includes("current employer") ? ["Yes", "No"] : []
}
function isOpaqueOptionId(text) {
  let trimmed = text.trim();
  return /^\d{4,}$/.test(trimmed) || /^q_\d+$/i.test(trimmed)
}
function normalizeAdpMyJobsSdfRadioOptions(optionTexts, radioCount) {
  let normalizedOptions = optionTexts.map(text => text.replace(/\s+/g, " ").trim()).filter(Boolean);
  return 2 === radioCount && (0 === normalizedOptions.length || normalizedOptions.every(isOpaqueOptionId))
    ? ["Yes", "No"]
    : normalizedOptions
}
function extractStandaloneRadioGroupRule(radioGroup) {
  let labelElement = radioGroup.querySelector(".sdf-form-control-wrapper--label"),
    label = cleanLabel(labelElement?.textContent?.replace(/\s+/g, " ").trim() || radioGroup.getAttribute("aria-label") || "");
  if (!label) return null;
  let radios = (0, _radioOptions.getAvailableSdfRadios)(radioGroup);
  if (0 === radios.length) return null;
  let radioOptions = normalizeAdpMyJobsSdfRadioOptions(
      radios.map(radio => (0, _radioOptions.getSdfRadioButtonText)(radio)),
      radios.length
    ),
    isRequired = "true" === radioGroup.getAttribute("aria-required")
      || radioGroup.hasAttribute("required")
      || isAngularInvalidControl(radioGroup)
      || !!radioGroup.querySelector('[id$="errorMessage"]:not(:empty), [id*="errorMessage"]:not(:empty)');
  return {
    type: _enums.FIELD_TYPE.RADIOGROUP,
    label: label,
    required: isRequired,
    options: radioOptions.length ? radioOptions : undefined,
    $radios: radios,
    $radioParent: radioGroup,
    $input: radios[0],
    $label: labelElement || radioGroup
  }
}
function isNonLabelElementId(id) {
  return /^q_\d+/i.test(id) || /^\d{4,}$/.test(id) || /(?:^|[-_])(error|errormessage|required)(?:$|[-_])/i.test(id)
}
function isMeaningfulLabelText(text) {
  return !!text && !/^(error|required|\*)$/i.test(text)
}
function getLabelTextFromIds(ids) {
  for (let id of ids) {
    if (isNonLabelElementId(id)) continue;
    let text = document.getElementById(id)?.textContent?.replace(/\s+/g, " ").trim() || "";
    if (isMeaningfulLabelText(text)) return text
  }
  return ""
}
function getPreviousQuestionLabel(element) {
  let rowParent = element.closest(".section-row")?.parentElement,
    sibling = rowParent?.previousElementSibling;
  for (; sibling;) {
    let wrapperLabelText = sibling.querySelector(".sdf-form-control-wrapper--label")?.textContent?.replace(
      /\s+/g,
      " "
    ).trim();
    if (wrapperLabelText) return wrapperLabelText;
    let siblingText = sibling.textContent?.replace(/\s+/g, " ").trim();
    if (siblingText) return siblingText;
    sibling = sibling.previousElementSibling
  }
  return ""
}
function getSdfControlLabel(control, labelOptions = {}) {
  let labelText = _deepQuery.querySelectorDeep(
      ".sdf-form-control-wrapper--label, label, [part='label']",
      control
    )?.textContent?.replace(
      /\s+/g,
      " "
    )
    .trim();
  if (labelText) return labelText;
  let ariaLabel = control.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  let labelledByIds = control.getAttribute("aria-labelledby")?.trim().split(/\s+/).filter(Boolean) || [],
    labelledByText = getLabelTextFromIds(labelledByIds);
  if (labelledByText) return labelledByText;
  let previousLabel = labelOptions.fallbackToPreviousDetails ? getPreviousQuestionLabel(control) : "";
  return previousLabel ? `${previousLabel} Details` : ""
}
function extractPrescreeningTextRule(control) {
  let label = cleanLabel(getSdfControlLabel(control, { fallbackToPreviousDetails: true }));
  if (!label) return null;
  let innerInput = (0, _deepQuery.querySelectorDeep)("textarea, input", control),
    input = innerInput || control;
  return input instanceof HTMLInputElement
    && ("hidden" === input.type || "file" === input.type || input.disabled || input.readOnly)
    ? null
    : {
      type: _enums.FIELD_TYPE.TEXT,
      label: label,
      required: "true" === control.getAttribute("aria-required")
        || control.hasAttribute("required")
        || isAngularInvalidControl(control),
      $input: input,
      $label: control
    }
}
async function extractStandaloneSelectRule(select) {
  let rawLabel = getSdfControlLabel(select);
  if (!rawLabel) {
    let labelRow = select.closest(".section-row");
    if (labelRow) {
      let previousElement = labelRow.previousElementSibling;
      if (previousElement || (previousElement = labelRow.parentElement?.previousElementSibling),
        previousElement?.querySelector?.("sdf-radio-group, sdf-select-simple, sdf-checkbox, sdf-input")
          && (previousElement = null),
        previousElement) {
        let previousText = previousElement.textContent?.replace(/\s+/g, " ").trim() || "";
        previousText.length > 2 && !/^(error|required|\*)$/i.test(previousText) && (rawLabel = previousText)
      }
      if (!rawLabel) {
        let rowLabelElement = labelRow.querySelector("label, .form-control-label, [class*='label']");
        rawLabel = rowLabelElement?.textContent?.replace(/\s+/g, " ").trim() || ""
      }
    }
  }
  if (!rawLabel) {
    let ariaLabel = select.getAttribute("aria-label")?.trim();
    ariaLabel && (rawLabel = ariaLabel)
  }
  let label = cleanLabel(rawLabel);
  if (!label) return null;
  let optionTexts = getOptionTexts([...Array.from(select.querySelectorAll("sdf-select-item")), ...getSelectOptionElements(select)]);
  0 === optionTexts.length && (optionTexts = await readSelectOptionsByExpanding(select));
  let sectionRow = select.closest(".section-row"),
    isRequired = "true" === select.getAttribute("aria-required")
      || select.hasAttribute("required")
      || isAngularInvalidControl(select)
      || !!sectionRow?.querySelector(".required, [class*='required']");
  return {
    type: _enums.FIELD_TYPE.SELECT,
    label: label,
    required: isRequired,
    options: optionTexts.length ? optionTexts : getFallbackSelectOptions(label),
    $input: select,
    $label: sectionRow || select
  }
}
function querySelectorAllDeep(selector, root = document) {
  let results = [], rootNode = root;
  results.push(...Array.from(rootNode.querySelectorAll(selector)));
  let queue = [],
    enqueueChildren = node => {
      if (node instanceof ShadowRoot) {
        queue.push(...Array.from(node.children));
        return
      }
      node.shadowRoot && queue.push(node.shadowRoot),
        queue.push(...Array.from(node.children))
    };
  for (rootNode instanceof Document
    ? queue.push(...Array.from(rootNode.documentElement.children))
    : rootNode instanceof HTMLElement
      ? (rootNode.shadowRoot && queue.push(rootNode.shadowRoot),
        queue.push(...Array.from(rootNode.children)))
      : rootNode instanceof ShadowRoot && queue.push(...Array.from(rootNode.children)); queue.length;) {
    let current = queue.shift();
    results.push(...Array.from(current.querySelectorAll(selector))),
      enqueueChildren(current)
  }
  return Array.from(new Set(results))
}
async function getFormSnapshot() {
  let snapshot = {},
    formGroups = Array.from(document.querySelectorAll("adp-form-group[data-name]"));
  for (let formGroup of formGroups) {
    let labelElement = formGroup.querySelector("label.form-control-label"),
      rawLabel = labelElement?.querySelector(".valid-label")?.textContent?.replace(/\s+/g, " ")?.trim()
        || labelElement?.textContent?.replace(/\s+/g, " ")?.trim()
        || "",
      label = cleanLabel(rawLabel);
    if (!label) continue;
    let checkbox = formGroup.querySelector("sdf-checkbox");
    if (checkbox) {
      snapshot[label] = "true" === checkbox.getAttribute("aria-checked") ? "Yes" : "No";
      continue
    }
    let radioGroup = formGroup.querySelector("sdf-radio-group");
    if (radioGroup) {
      let radios = (0, _radioOptions.getAvailableSdfRadios)(radioGroup),
        checkedRadio = radios.find(radio => "true" === radio.getAttribute("aria-checked"));
      snapshot[label] = checkedRadio ? (0, _radioOptions.getSdfRadioButtonText)(checkedRadio) : "";
      continue
    }
    let select = formGroup.querySelector("sdf-select-simple");
    if (select) {
      let selectedItem = select.querySelector('sdf-select-item[aria-selected="true"]')
        || select.querySelector("sdf-select-item[selected]");
      snapshot[label] = selectedItem?.textContent?.replace(/\s+/g, " ")?.trim() || select.value || "";
      continue
    }
    let phoneNumberInput = formGroup.querySelector("sdf-phone-number-input");
    if (phoneNumberInput) {
      let telInput = (0, _deepQuery.querySelectorDeep)('input[type="tel"], input', phoneNumberInput);
      if (formGroup.getAttribute("data-name")?.toLowerCase() === "phone") {
        let countryCodeSelect = getPhoneCountryCodeSelect(phoneNumberInput),
          selectedCountryItem = countryCodeSelect
            ? (0, _deepQuery.querySelectorDeep)(
              'sdf-select-item[aria-selected="true"], sdf-select-item[selected]',
              countryCodeSelect
            )
            : null;
        snapshot[_phoneCountryCode.PHONE_COUNTRY_CODE_LABEL] = selectedCountryItem?.getAttribute("aria-label")?.trim()
          || selectedCountryItem?.textContent?.replace(/\s+/g, " ").trim()
          || selectedCountryItem?.getAttribute("value")?.trim()
          || ""
      }
      snapshot[label] = telInput?.value || "";
      continue
    }
    let nativeInput = formGroup.querySelector("input, textarea");
    if (nativeInput) {
      snapshot[label] = nativeInput.value || "";
      continue
    }
    let sdfInput = formGroup.querySelector("sdf-input");
    if (sdfInput) {
      let innerInput = (0, _deepQuery.querySelectorDeep)("input, textarea", sdfInput);
      snapshot[label] = innerInput?.value || "";
      continue
    }
    let sdfTextarea = formGroup.querySelector("sdf-textarea");
    if (sdfTextarea) {
      let textareaInput = (0, _deepQuery.querySelectorDeep)("textarea, input", sdfTextarea);
      snapshot[label] = textareaInput?.value || "";
      continue
    }
    let datePicker = formGroup.querySelector("sdf-date-picker");
    if (datePicker) {
      let dateInput = (0, _deepQuery.querySelectorDeep)("input", datePicker);
      snapshot[label] = dateInput?.value || datePicker.value || "";
      continue
    }
  }
  let radioGroups = Array.from(document.querySelectorAll('sdf-radio-group[role="radiogroup"]'));
  for (let standaloneRadioGroup of radioGroups) {
    if (standaloneRadioGroup.closest("adp-form-group[data-name]")) continue;
    let radioLabelElement = standaloneRadioGroup.querySelector(".sdf-form-control-wrapper--label"),
      radioLabel = cleanLabel(radioLabelElement?.textContent?.replace(/\s+/g, " ").trim()
        || standaloneRadioGroup.getAttribute("aria-label")
        || "");
    if (!radioLabel) continue;
    let standaloneRadios = (0, _radioOptions.getAvailableSdfRadios)(standaloneRadioGroup),
      checkedStandaloneRadio = standaloneRadios.find(radio => "true" === radio.getAttribute("aria-checked")),
      radioOptions = normalizeAdpMyJobsSdfRadioOptions(
        standaloneRadios.map(radio => (0, _radioOptions.getSdfRadioButtonText)(radio)),
        standaloneRadios.length
      ),
      checkedIndex = checkedStandaloneRadio ? standaloneRadios.indexOf(checkedStandaloneRadio) : -1;
    snapshot[radioLabel] = checkedIndex >= 0 ? radioOptions[checkedIndex] || (0, _radioOptions.getSdfRadioButtonText)(checkedStandaloneRadio) : ""
  }
  let prescreeningInputs = Array.from(document.querySelectorAll("#prescreeningForm sdf-textarea, #prescreeningForm sdf-input, #prescreeningForm textarea, #prescreeningForm input:not([type='hidden'])"));
  for (let prescreeningInput of prescreeningInputs) {
    if (prescreeningInput.closest("adp-form-group[data-name]")
      || prescreeningInput.closest("sdf-radio-group, sdf-select-simple"))
      continue;
    let prescreeningLabel = cleanLabel(getSdfControlLabel(prescreeningInput, { fallbackToPreviousDetails: true }));
    if (!prescreeningLabel) continue;
    let prescreeningInnerInput = (0, _deepQuery.querySelectorDeep)("textarea, input", prescreeningInput);
    snapshot[prescreeningLabel] = prescreeningInnerInput?.value || prescreeningInput.value || ""
  }
  return snapshot
}
