var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getRipplehirePhoneRules", () => getRipplehirePhoneRules),
  parcelHelpers.export(
    exports,
    "deriveExperienceSelectSuffix",
    () => deriveExperienceSelectSuffix
  ),
  parcelHelpers.export(exports, "buildExperienceSelectRules", () => buildExperienceSelectRules),
  parcelHelpers.export(exports, "getRule", () => getRule),
  parcelHelpers.export(
    exports,
    "getRipplehireCommittedTokenLabels",
    () => getRipplehireCommittedTokenLabels
  ),
  parcelHelpers.export(exports, "getFormSnapshotFromRules", () => getFormSnapshotFromRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _phoneCountryCode = require("./phone-country-code");
let EXPECTED_SALARY_DESCRIPTION = "Please return the expected salary amount as a number in USD. Do not include currency symbols, commas, or units.";
function extractRules() {
  let rules = [],
    formGroups = (0, _xpath.getOrderedNodesSafe)(
      './/div[contains(@class, "form-group") and not(contains(@class, "hide"))]',
      document.body
    );
  for (let formGroup of formGroups) {
    let ruleResult = getRule(formGroup);
    if (ruleResult) for (let rule of Array.isArray(ruleResult) ? ruleResult : [ruleResult])
      rules.push(...getRipplehirePhoneRules(rule))
  }
  return rules
}
function getRipplehirePhoneRules(rule) {
  if (rule.type !== _enums.FIELD_TYPE.TEXT) return [rule];
  let phoneInput = rule.$input,
    intlTelContainer = phoneInput?.closest?.(".intl-tel-input"),
    selectedFlag = intlTelContainer?.querySelector(".selected-flag");
  if (!intlTelContainer || !selectedFlag) return [rule];
  let countryCodeOptions = Array
      .from(intlTelContainer.querySelectorAll("li.country"))
      .map(_phoneCountryCode.parseRipplehirePhoneCountryOption)
      .map(_phoneCountryCode.formatRipplehirePhoneCountryOption)
      .filter(Boolean)
      .filter((option, index, allOptions) => allOptions.indexOf(option) === index),
    phoneRule = {
      ...rule,
      description: _phoneCountryCode.RIPPLEHIRE_PHONE_WITH_COUNTRY_CODE_DESCRIPTION
    },
    countryCodeRule = {
      type: _enums.FIELD_TYPE.SELECT,
      label: _phoneCountryCode.RIPPLEHIRE_PHONE_COUNTRY_CODE_LABEL,
      required: rule.required,
      options: countryCodeOptions,
      $input: phoneInput,
      $label: rule.$label
    };
  return [phoneRule, countryCodeRule]
}
function getSelectOptionLabels(select) {
  return Array
    .from(select.options)
    .filter(option => option.value && "blank" !== option.value)
    .map(option => option.textContent?.trim() || "")
}
function deriveExperienceSelectSuffix(select) {
  let firstOptionText = (select.options[0]?.textContent || "").toLowerCase(),
    idAndName = `${select.id} ${select.name}`.toLowerCase();
  return /year/.test(firstOptionText) || /year/.test(idAndName)
    ? "Years"
    : /month/.test(firstOptionText) || /month/.test(idAndName) ? "Months" : ""
}
function buildExperienceSelectRules(selects, label, required, labelElement) {
  if (selects.length < 2) return null;
  let[primarySelect, ...unitSelects] = selects,
    suffixes = unitSelects.map(deriveExperienceSelectSuffix);
  if (suffixes.some(suffix => !suffix)) return null;
  let buildSelectRule = (select, ruleLabel) => ({
    type: _enums.FIELD_TYPE.SELECT,
    label: ruleLabel,
    required: required,
    $input: select,
    $label: labelElement,
    options: getSelectOptionLabels(select)
  });
  return [
    buildSelectRule(primarySelect, label),
    ...unitSelects.map((unitSelect, index) => buildSelectRule(unitSelect,`${label} (${suffixes[index]})`))
  ]
}
function getRule(formGroup) {
  let labelElement = (0, _xpath.getFirstOrderedNodeSafe)(".//label[@for]", formGroup),
    label = labelElement?.textContent?.replace(":", "").trim() || "",
    isRequired = formGroup.classList.contains("required")
      || !!formGroup.querySelector('input[required]:not([type="hidden"]):not(:disabled), select[required]:not(:disabled), textarea[required]:not(:disabled)');
  for (let skillFieldId of ["primarySkills", "secondarySkills"]) {
    let skillInput = formGroup.querySelector(`input#${skillFieldId}[name=${skillFieldId}]`),
      tokenInput = formGroup.querySelector(`#token-input-${skillFieldId}`),
      tokenList = formGroup.querySelector("ul.token-input-list-facebook");
    if (skillInput && tokenInput && tokenList && skillInput.closest(".form-group") === formGroup) {
      let skillLabel = formGroup.querySelector(`label[for="${skillFieldId}"]`) || formGroup.querySelector("label");
      console.debug("[RipplehireSkills] token-field-bound", {
        inputId: skillInput.id,
        hasOwnedLabel: !!formGroup.querySelector(`label[for="${skillFieldId}"]`)
      });
      let skillLabelText = skillLabel?.textContent?.replace(":", "").trim() || "Skills";
      return {
        type: _enums.FIELD_TYPE.MULTI_SELECT,
        label: skillLabelText,
        required: isRequired,
        $input: skillInput,
        $label: skillLabel,
        options: []
      }
    }
  }
  if ("" === label.trim()) return null;
  if (isExpectedSalaryLabel(label)) {
    let salaryInput = findExpectedSalaryInput(formGroup);
    if (salaryInput) return {
      type: _enums.FIELD_TYPE.TEXT,
      label: label,
      required: isRequired,
      description: EXPECTED_SALARY_DESCRIPTION,
      $input: salaryInput,
      $label: labelElement
    }
  }
  let multiSelectContainer = formGroup.querySelector("#multi-select");
  if (multiSelectContainer) {
    let select = formGroup.querySelector("select"),
      options = select ? getSelectOptionLabels(select) : [];
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: label,
      required: isRequired,
      $input: formGroup,
      $label: labelElement,
      options: options
    }
  }
  let radios = (0, _xpath.getOrderedNodesSafe)(".//input[@type='radio']", formGroup);
  if (radios.length > 0) {
    let radioOptions = radios.map(radio => {
      let radioLabel = (0, _xpath.getFirstOrderedNodeSafe)(`.//label[@for="${radio.id}"]`, formGroup);
      return radioLabel && radioLabel.textContent?.trim() || radio.value
    });
    return {
      type: _enums.FIELD_TYPE.RADIOGROUP,
      label: label,
      required: isRequired,
      $input: radios[0],
      $label: labelElement,
      $radioParent: formGroup,
      options: radioOptions
    }
  }
  let selects = (0, _xpath.getOrderedNodesSafe)(".//select", formGroup);
  if (selects.length > 0) {
    let experienceRules = buildExperienceSelectRules(selects, label, isRequired, labelElement);
    if (experienceRules) return experienceRules;
    let select = selects[0];
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: label,
      required: isRequired,
      $input: select,
      $label: labelElement,
      options: getSelectOptionLabels(select)
    }
  }
  let checkboxes = (0, _xpath.getOrderedNodesSafe)(".//input[@type='checkbox']", formGroup);
  if (checkboxes.length > 0) {
    let checkboxOptions = checkboxes.map(checkbox => {
      let checkboxLabel = checkbox.id && (0, _xpath.getFirstOrderedNodeSafe)(`.//label[@for="${checkbox.id}"]`, formGroup);
      if (checkboxLabel) return checkboxLabel.textContent?.trim() || checkbox.value;
      let wrappingLabel = checkbox.closest("label");
      return wrappingLabel && wrappingLabel.textContent?.replace(/\s+/g, " ").trim() || checkbox.value
    });
    return checkboxOptions[0].includes("I have clicked")
      ? null
      : {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: label,
        required: isRequired,
        $checkboxs: checkboxes,
        $input: checkboxes[0],
        $label: labelElement,
        options: checkboxOptions
      }
  }
  let textarea = (0, _xpath.getFirstOrderedNodeSafe)(".//textarea", formGroup);
  if (textarea) return {
    type: _enums.FIELD_TYPE.TEXT,
    label: label,
    required: isRequired,
    $input: textarea,
    $label: labelElement
  };
  let textInput = (0, _xpath.getFirstOrderedNodeSafe)(
    ".//input[@type='text'] | .//input[@type='email'] | .//input[@type='tel']",
    formGroup
  );
  if (textInput) {
    let isNoticePeriodInDays = /notice\s*period/i.test(label)
      && /\bdays\b/i.test(`${textInput.getAttribute?.("placeholder") || ""} ${formGroup.querySelector(".post_text")?.textContent || ""}`);
    return isNoticePeriodInDays
      ? {
        type: _enums.FIELD_TYPE.NUMBER,
        label: label,
        required: isRequired,
        description: "Return the notice period as a non-negative whole number of days, not a calendar date. Use only the applicant's stated notice period; do not infer a duration from an availability date. Do not include units or other text.",
        $input: textInput,
        $label: labelElement
      }
      : {
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        required: isRequired,
        $input: textInput,
        $label: labelElement
      }
  }
  return null
}
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim()
}
function getChoiceLabel(container, choiceInput) {
  if (choiceInput.id) {
    let labelElement = container?.querySelector?.(`label[for="${choiceInput.id}"]`),
      labelText = normalizeText(labelElement?.textContent);
    if (labelText) return labelText
  }
  return normalizeText(choiceInput.value)
}
function readRuleValue(rule) {
  if (rule.label === _phoneCountryCode.RIPPLEHIRE_PHONE_COUNTRY_CODE_LABEL)
    return normalizeText((0, _phoneCountryCode.readRipplehirePhoneCountryCode)(rule.$input));
  if (rule.type === _enums.FIELD_TYPE.SELECT) {
    let selectInput = rule.$input,
      select = selectInput.querySelector?.("#multi-select") ? selectInput.querySelector("select") : selectInput;
    return normalizeText(select?.selectedOptions?.[0]?.textContent || select?.value)
  }
  if (rule.type === _enums.FIELD_TYPE.RADIOGROUP) {
    let checkedRadio = rule.$radioParent?.querySelector('input[type="radio"]:checked');
    return checkedRadio ? getChoiceLabel(rule.$radioParent, checkedRadio) : ""
  }
  if (rule.type === _enums.FIELD_TYPE.CHECKBOX)
    return (rule.$checkboxs || [])
      .map((checkbox, index) => checkbox.checked
        ? normalizeText(rule.options?.[index]) || getChoiceLabel(checkbox.closest(".form-group"), checkbox)
        : "")
      .filter(Boolean)
      .join(", ");
  if (rule.type === _enums.FIELD_TYPE.MULTI_SELECT) return getRipplehireCommittedTokenLabels(rule.$input);
  let input = rule.$input;
  if ("string" == typeof input?.value) return normalizeText(input.value);
  let multiselectText = input?.querySelector?.(".multiselect-selected-text, button.multiselect")?.textContent;
  return normalizeText(multiselectText)
}
function getRipplehireCommittedTokenLabels(input) {
  let ownerDoc = input.ownerDocument,
    globalDoc = "undefined" != typeof document ? document : null,
    doc = ownerDoc || globalDoc,
    resolvedInput = input;
  if (doc) {
    if (!input.id) return "";
    try {
      let matchingInputs = Array.from(doc.querySelectorAll("input")).filter(candidate => candidate.id === input.id);
      if (1 !== matchingInputs.length) return "";
      resolvedInput = matchingInputs[0]
    } catch {
      return ""
    }
  }
  let formGroup = resolvedInput.closest?.(".form-group") || resolvedInput.parentElement,
    tokenParagraphs = formGroup?.querySelectorAll?.("li.token-input-token-facebook > p");
  return tokenParagraphs
    ? Array
      .from(tokenParagraphs)
      .map(tokenParagraph => normalizeText(tokenParagraph.textContent))
      .filter(Boolean)
      .join(", ")
    : ""
}
function getFormSnapshotFromRules(rules) {
  return Object.fromEntries(rules.map(rule => {
    try {
      return [rule.label, readRuleValue(rule)]
    } catch (error) {
      return console.warn(`[RippleHire] Failed to read submit snapshot field: ${rule.label}`, error),
        [rule.label, ""]
    }
  }))
}
function getFormSnapshot(rules) {
  try {
    return getFormSnapshotFromRules(rules || extractRules())
  } catch (error) {
    return console.warn("[RippleHire] Failed to capture submit snapshot", error),
      {}
  }
}
function isExpectedSalaryLabel(label) {
  let normalizedLabel = label.replace(/\s+/g, " ").trim().toLowerCase();
  return "expected salary" === normalizedLabel || "expected ctc" === normalizedLabel
}
function findExpectedSalaryInput(formGroup) {
  let ctcInput = formGroup.querySelector("input#expectedCTC, input[name='expectedCTC']");
  return ctcInput
    || (0, _xpath.getFirstOrderedNodeSafe)(
      ".//input[@type='text'] | .//input[@type='email'] | .//input[@type='tel']",
      formGroup
    )
}
