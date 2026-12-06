var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getRules", () => getRules),
  parcelHelpers.export(exports, "extractGuestLoginFormRules", () => extractGuestLoginFormRules),
  parcelHelpers.export(
    exports,
    "getAdpQuestionTextFieldType",
    () => getAdpQuestionTextFieldType
  ),
  parcelHelpers.export(
    exports,
    "isAdpSalaryCurrencySelectLabel",
    () => isAdpSalaryCurrencySelectLabel
  ),
  parcelHelpers.export(
    exports,
    "isAdpWorkforceNowManualPersonalCheckboxRule",
    () => isAdpWorkforceNowManualPersonalCheckboxRule
  ),
  parcelHelpers.export(
    exports,
    "isAdpWorkforceNowSelfAttestationRule",
    () => isAdpWorkforceNowSelfAttestationRule
  ),
  parcelHelpers.export(
    exports,
    "hasAdpWorkforceNowVsidRaceDependency",
    () => hasAdpWorkforceNowVsidRaceDependency
  ),
  parcelHelpers.export(
    exports,
    "isAdpWorkforceNowVsidRaceRequiredAfterEthnicity",
    () => isAdpWorkforceNowVsidRaceRequiredAfterEthnicity
  ),
  parcelHelpers.export(
    exports,
    "partitionAdpWorkforceNowVsidRaceRules",
    () => partitionAdpWorkforceNowVsidRaceRules
  ),
  parcelHelpers.export(
    exports,
    "getEnabledAdpWorkforceNowVsidRaceRule",
    () => getEnabledAdpWorkforceNowVsidRaceRule
  ),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(exports, "createNextSnapshotHandler", () => createNextSnapshotHandler);
var _autofillAnswerPairTracking = require("~contents/sites/autofill-answer-pair-tracking"),
  _enums = require("~core/enums"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _xpath = require("~core/xpath"),
  _adpWorkforcenowJson = require("~remote-rules/sites/adp-workforcenow.json"),
  _adpWorkforcenowJsonDefault = parcelHelpers.interopDefault(_adpWorkforcenowJson),
  _url = require("~store/url"),
  _vsidRace = require("../adp-shared/vsid-race"),
  _answer = require("./answer"),
  _checkboxSelectors = require("./checkbox-selectors"),
  _operations = require("./operations"),
  _salary = require("./salary"),
  _salaryControls = require("./salary-controls"),
  _wfnDropdown = require("./wfn-dropdown");
let VSID_CONTAINER_SELECTOR = ".personal-step-container.vsid-padding-container, .vsid-padding-container";
function isElementVisible(element) {
  if (!element || !element.isConnected || element instanceof HTMLInputElement && "hidden" === element.type) return false;
  let checkVisibility = element.checkVisibility;
  if ("function" == typeof checkVisibility)
    try {
      if (!checkVisibility.call(element, { checkVisibilityCSS: true })) return false
    } catch {
      if (!checkVisibility.call(element)) return false
    }
  let ancestor = element;
  for (; ancestor;) {
    if (ancestor.hasAttribute("hidden") || "true" === ancestor.getAttribute("aria-hidden")) return false;
    let computedStyle = window.getComputedStyle(ancestor);
    if ("none" === computedStyle.display || "hidden" === computedStyle.visibility) return false;
    ancestor = ancestor.parentElement
  }
  if ("function" == typeof element.getClientRects) {
    let clientRects = element.getClientRects();
    if (0 === clientRects.length) return false
  }
  return true
}
function isRuleVisible(rule) {
  let typedRule = rule;
  switch (rule.type) {
    case _enums.FIELD_TYPE.TEXT:
    case _enums.FIELD_TYPE.SEARCH:
    case _enums.FIELD_TYPE.DATE:
    case _enums.FIELD_TYPE.SELECT:
      return isElementVisible(typedRule.$input ?? null);
    case _enums.FIELD_TYPE.CHECKBOX:
      if (!typedRule.$checkboxs?.length) return false;
      return typedRule.$checkboxs.some(checkbox => isElementVisible(checkbox));
    case _enums.FIELD_TYPE.RADIOGROUP:
      return isElementVisible(typedRule.$radioParent ?? null) || isElementVisible(typedRule.$input ?? null);
    case _enums.FIELD_TYPE.RADIO:
    case _enums.FIELD_TYPE.LISTBOX:
    case _enums.FIELD_TYPE.MULTI_SELECT:
      return isElementVisible(typedRule.$input ?? null);
    default:
      return true
  }
}
let DEFAULT_LABEL_SELECTOR = _adpWorkforcenowJsonDefault.default.selectorTables.MDF_LABEL_CSS[0];
async function getRules(labelSelector = DEFAULT_LABEL_SELECTOR) {
  let rules = [];
  rules.push(...extractGuestLoginFormRules());
  let fieldContainers = (0, _xpath.getOrderedNodesSafe)('.//div[contains(@class, "mdf-validated-field")]');
  for (let fieldContainer of fieldContainers) {
    if (!isElementVisible(fieldContainer)) continue;
    let fieldRule = await extractFieldRule(fieldContainer, labelSelector);
    fieldRule && rules.push(fieldRule)
  }
  rules.push(...extractPersonalCheckboxRules());
  let phoneRules = await extractPhoneRules();
  rules.push(...phoneRules);
  let questionRules = await extractQuestionRules();
  rules.push(...questionRules);
  let vsidRules = await extractVsidRules();
  rules.push(...vsidRules);
  let selfAttestationRules = await extractSelfAttestationRules();
  return rules.push(...selfAttestationRules),
    rules.filter(isRuleVisible)
}
async function extractSelfAttestationRules() {
  let rules = [],
    attestationContainer = document.querySelector(".self-review-attestation");
  if (attestationContainer) {
    let attestationCheckbox = attestationContainer.querySelector('input[type="checkbox"]');
    if (attestationCheckbox) {
      let checkboxLabel = attestationContainer.querySelector(".self-review-signature-checkbox label, label"),
        attestationLabel = attestationContainer.querySelector("h3")?.textContent?.trim() || "Self Attestation",
        optionLabel = checkboxLabel?.textContent?.trim() || "Yes, I agree to sign electronically.",
        isRequired = "true" === attestationCheckbox.getAttribute("aria-required")
          || attestationCheckbox.hasAttribute("required")
          || !!attestationContainer.querySelector(".self-review-signature-required");
      rules.push({
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: attestationLabel,
        required: isRequired,
        $label: checkboxLabel || attestationCheckbox,
        $checkboxs: [attestationCheckbox],
        options: [optionLabel]
      })
    }
  }
  let signatureInput = document.getElementById("electronicSignature");
  if (signatureInput && !signatureInput.disabled) {
    let signatureLabel = null,
      signatureLabelContainer = signatureInput.closest(".self-review-signature-label");
    signatureLabelContainer && (signatureLabel = signatureLabelContainer.querySelector("label"));
    let signatureLabelText = signatureLabel?.textContent?.trim() || signatureInput.getAttribute("aria-label") || "Please type your full name.",
      isSignatureRequired = "true" === signatureInput.getAttribute("aria-required")
        || signatureInput.hasAttribute("required")
        || !!signatureLabel?.classList.contains("required");
    rules.push({
      type: _enums.FIELD_TYPE.TEXT,
      label: signatureLabelText,
      required: isSignatureRequired,
      $label: signatureLabel || signatureInput,
      $input: signatureInput
    })
  }
  return rules
}
async function extractFieldRule(fieldContainer, labelSelector) {
  let labelElement = fieldContainer.querySelector(labelSelector);
  if (!labelElement) return null;
  let labelText = labelElement.textContent?.trim() || "";
  if (!labelText) return null;
  let requiredness = getFieldRequiredness(fieldContainer, labelElement),
    required = requiredness.required;
  console.info(
    "[AdpWorkforceNowRequiredDebug] normal-field-requiredness",
    JSON.stringify({
      label: getFieldLabelText(fieldContainer, labelElement),
      required: required,
      signals: requiredness.signals
    })
  );
  let extractors = [
    () => extractCheckboxRule(fieldContainer, labelElement, required),
    () => extractRadioGroupRule(fieldContainer, labelElement, required),
    () => extractSelectRule(fieldContainer, labelElement, required),
    () => extractTextRule(fieldContainer, labelElement, required)
  ];
  for (let extractor of extractors) {
    let rule = await extractor();
    if (rule) return rule
  }
  return null
}
function getFieldRequiredness(fieldContainer, labelElement) {
  let signals = [];
  labelElement.classList.contains("mdf-required-indicator") && signals.push("label-mdf-required-indicator"),
    labelElement.classList.contains("required-indicator") && signals.push("label-required-indicator"),
    labelElement.querySelector(".mdf-required-indicator") && signals.push("label-child-mdf-required-indicator"),
    labelElement.querySelector(".required-indicator") && signals.push("label-child-required-indicator");
  try {
    let afterContent = window.getComputedStyle(labelElement, "::after").content;
    afterContent?.includes("*") && signals.push("label-after-asterisk")
  } catch {}
  for (let control of fieldContainer.querySelectorAll('input, select, textarea, [role="combobox"], wfn-dropdown-list'))
    control.hasAttribute("required") && signals.push("control-required"),
      "true" === control.getAttribute("aria-required") && signals.push("control-aria-required");
  let wfnDropdown = fieldContainer.querySelector("wfn-dropdown-list");
  return wfnDropdown?.hasAttribute("required")
    && "false" !== wfnDropdown.getAttribute("required")
    && signals.push("wfn-dropdown-required"),
    { required: signals.length > 0, signals: signals }
}
function extractTextRule(fieldContainer, labelElement, required) {
  let input = null, forId = labelElement.getAttribute("for");
  if (forId && (input = document.getElementById(forId)), !input) {
    let candidateInputs = fieldContainer.querySelectorAll('input.vdl-textbox, input[type="text"], input[type="email"], input[type="tel"]');
    for (let candidate of candidateInputs)
      if (!candidate.disabled
        && !candidate.readOnly
        && "true" !== candidate.getAttribute("aria-readonly")
        && "phone-input" !== candidate.getAttribute("data-testid")
        && "checkbox" !== candidate.type
        && "radio" !== candidate.type
        && "combobox" !== candidate.getAttribute("role")) {
        input = candidate;
        break
      }
  }
  if (!input
    || (0, _wfnDropdown.isAdpWfnDropdown)(input)
    || input.disabled
    || input.readOnly
    || "true" === input.getAttribute("aria-readonly")
    || "checkbox" === input.type
    || "radio" === input.type
    || "file" === input.type
    || "phone-input" === input.getAttribute("data-testid"))
    return null;
  let label = getFieldLabelText(fieldContainer, labelElement);
  return {
    type: _enums.FIELD_TYPE.TEXT,
    label: label,
    required: required,
    $label: labelElement,
    $input: input
  }
}
function normalizeLabelText(text) {
  return (text || "").replace(/\*+/g, "").replace(/\s+/g, " ").trim()
}
function getLabelText(labelElement) {
  if (!labelElement) return "";
  let labelClone = labelElement.cloneNode(true);
  return labelClone.querySelectorAll(".mdf-required-indicator, .required-indicator")
    .forEach(indicator => indicator.remove()),
    normalizeLabelText(labelClone.textContent)
}
function getFieldLabelText(fieldContainer, labelElement) {
  let labelText = getLabelText(labelElement);
  if (!labelElement.classList.contains("mdf-label-error")) return labelText;
  let forId = labelElement.getAttribute("for"),
    control = forId ? document.getElementById(forId) : null;
  if (!control || control.closest(".mdf-validated-field") !== fieldContainer) return labelText;
  let validationMessage = normalizeLabelText(control.getAttribute("validationmessage")),
    validationSuffix = validationMessage ? ` ${validationMessage}` : "";
  return validationSuffix && labelText.endsWith(validationSuffix) && labelText.slice(0, -validationSuffix.length).trim()
    || labelText
}
function escapeCssIdentifier(identifier) {
  let cssApi = window.CSS;
  return cssApi?.escape ? cssApi.escape(identifier) : identifier.replace(/["\\]/g, "\\$&")
}
function findLabelByText(root, text) {
  let normalizedText = normalizeLabelText(text).toLowerCase();
  return normalizedText
    ? Array.from(root.querySelectorAll("label, .sdf-label, .input-label"))
        .find(label => normalizeLabelText(label.textContent).toLowerCase() === normalizedText)
      ?? null
    : null
}
function findLabelForInput(input, root = document) {
  let inputId = input.getAttribute("id");
  if (inputId) {
    let labelByFor = root.querySelector(`label[for="${escapeCssIdentifier(inputId)}"]`);
    if (labelByFor) return labelByFor
  }
  let labelledBy = input.getAttribute("aria-labelledby");
  if (labelledBy)
    for (let labelId of labelledBy.split(/\s+/).filter(Boolean)) {
      let labelledByElement = root.querySelector(`#${escapeCssIdentifier(labelId)}`);
      if (labelledByElement) return labelledByElement
    }
  let fieldWrapper = input.closest(".vdl-field, .mdf-validated-field, .rrui__input, .form-group, .field-container, [role='group']"),
    wrapperLabel = fieldWrapper?.querySelector("label, .sdf-label, .input-label");
  if (wrapperLabel) return wrapperLabel;
  let ariaLabel = input.getAttribute("aria-label");
  return ariaLabel ? findLabelByText(root, ariaLabel) : null
}
function isInputRequired(input, labelElement) {
  return input.hasAttribute("required")
    || "true" === input.getAttribute("aria-required")
    || !!labelElement?.querySelector(".mdf-required-indicator, .required-indicator")
    || !!labelElement?.classList.contains("required-indicator")
}
function isFillableTextInput(input) {
  return !input.disabled
    && !input.readOnly
    && "true" !== input.getAttribute("aria-readonly")
    && "phone-input" !== input.getAttribute("data-testid")
    && "combobox" !== input.getAttribute("role")
    && ["", "text", "email", "tel", "url", "number"].includes(input.getAttribute("type") || input.type || "")
}
function getSelectOptionLabels(select) {
  return Array
    .from(select.options)
    .map(option => option.textContent?.trim() || option.value.trim())
    .filter(optionLabel => optionLabel.length > 0)
}
function extractGuestLoginFormRules(root = document) {
  let rules = [],
    seenInputs = new WeakSet,
    seenCountrySelects = new WeakSet,
    loginContainers = Array.from(root.querySelectorAll(".login-form-container"));
  for (let loginContainer of loginContainers) {
    for (let inputNode of Array.from(loginContainer.querySelectorAll("input"))) {
      let input = inputNode;
      if (!isFillableTextInput(input) || seenInputs.has(input) || !isElementVisible(input)) continue;
      let labelElement = findLabelForInput(input, root),
        label = getLabelText(labelElement)
          || normalizeLabelText(input.getAttribute("aria-label"))
          || normalizeLabelText(input.getAttribute("placeholder"))
          || normalizeLabelText(input.getAttribute("name"))
          || normalizeLabelText(input.id);
      label
        && (seenInputs.add(input),
          rules.push({
            type: _enums.FIELD_TYPE.TEXT,
            label: label,
            required: isInputRequired(input, labelElement),
            $label: labelElement || input,
            $input: input
          }))
    }
    let phoneInput = loginContainer.querySelector('input[data-testid="phone-input"]');
    if (phoneInput && !phoneInput.disabled && !seenInputs.has(phoneInput) && isElementVisible(phoneInput)) {
      let phoneLabelElement = findLabelForInput(phoneInput, root),
        rawPhoneLabel = getLabelText(phoneLabelElement) || normalizeLabelText(phoneInput.getAttribute("aria-label")) || "Mobile Number",
        phoneLabel = (0, _answer.normalizeAdpWorkforceNowPhoneLabel)(rawPhoneLabel);
      seenInputs.add(phoneInput);
      let phoneGroup = (phoneLabelElement ? findPhoneGroup(phoneLabelElement) : null)
          || phoneInput.closest('[role="group"]')
          || loginContainer,
        countrySelect = phoneGroup.querySelector('select[name="phoneCountry"]');
      if (countrySelect?.isConnected && !countrySelect.disabled && !seenCountrySelects.has(countrySelect)) {
        seenCountrySelects.add(countrySelect);
        let countryLabel = (0, _answer.getAdpWorkforceNowPhoneCountryCodeLabel)(phoneLabel) || `${phoneLabel} Country`;
        rules.push({
          type: _enums.FIELD_TYPE.SELECT,
          label: countryLabel,
          required: isInputRequired(countrySelect, phoneLabelElement),
          $label: phoneLabelElement || countrySelect,
          $input: countrySelect,
          options: getSelectOptionLabels(countrySelect),
          description: _phoneCountryCode.PHONE_COUNTRY_CODE_DESCRIPTION
        })
      }
      rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: phoneLabel,
        required: isInputRequired(phoneInput, phoneLabelElement),
        $label: phoneLabelElement || phoneInput,
        $input: phoneInput,
        description: _phoneCountryCode.LOCAL_PHONE_DESCRIPTION
      })
    }
  }
  return rules
}
function resolveFieldControl(fieldContainer, labelElement) {
  let wfnDropdown = (0, _wfnDropdown.resolveAdpWfnDropdown)(fieldContainer, labelElement);
  if (wfnDropdown) return wfnDropdown;
  let findComboboxByLabelledBy = () => {
      let labelId = labelElement.getAttribute("id");
      if (!labelId) return null;
      for (let comboboxCandidate of fieldContainer.querySelectorAll('[role="combobox"]')) {
        let labelledByIds = (comboboxCandidate.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean);
        if (labelledByIds.includes(labelId)) return comboboxCandidate
      }
      return null
    },
    forId = labelElement.getAttribute("for");
  if (forId) {
    let control = document.getElementById(forId);
    if (control) {
      if (isPlainTextInput(control)) {
        let combobox = findComboboxByLabelledBy() || fieldContainer.querySelector('[role="combobox"]');
        if (combobox) return combobox
      }
      return control
    }
  }
  let labelledCombobox = findComboboxByLabelledBy();
  return labelledCombobox || fieldContainer.querySelector('[role="combobox"]')
}
function isPlainTextInput(element) {
  if ("INPUT" !== element.tagName) return false;
  let inputType = element.type;
  return ["text", "email", "tel", "url", "search", "number", "password"].includes(inputType)
    && "combobox" !== element.getAttribute("role")
}
function getOptionText(optionElement) {
  let optionContent = optionElement.querySelector(".flex.justify-between");
  if (optionContent) {
    let contentClone = optionContent.cloneNode(true);
    return contentClone.querySelectorAll("sdf-icon, svg, i").forEach(icon => icon.remove()),
      contentClone.textContent?.trim() || ""
  }
  let optionClone = optionElement.cloneNode(true);
  return optionClone.querySelectorAll("sdf-icon, svg, i").forEach(iconNode => iconNode.remove()),
    optionClone.textContent?.trim() || ""
}
function normalizeQuestionLabel(label) {
  return label.replace(/\*+/g, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function isDesiredSalaryLabel(label) {
  return /\bdesired salary\b/.test(normalizeQuestionLabel(label))
}
function getAdpQuestionTextFieldType(label) {
  let normalizedLabel = normalizeQuestionLabel(label);
  return /\b(salary|compensation|pay)\b/.test(normalizedLabel)
    ? /\b(range|minimum and maximum|min and max)\b/.test(normalizedLabel)
      ? _enums.FIELD_TYPE.TEXT
      : _enums.FIELD_TYPE.NUMBER
    : _enums.FIELD_TYPE.TEXT
}
function isAdpSalaryCurrencySelectLabel(label) {
  return "select currency type" === normalizeQuestionLabel(label)
}
async function extractSelectRule(fieldContainer, labelElement, required) {
  let label = labelElement.textContent?.replace("*", "").trim() || "",
    lowerLabel = label.toLowerCase(),
    wfnDropdown = (0, _wfnDropdown.resolveAdpWfnDropdown)(fieldContainer, labelElement);
  if (wfnDropdown)
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: (0, _wfnDropdown.getAdpWfnDropdownLabel)(wfnDropdown, labelElement),
      required: required,
      $label: labelElement,
      $input: wfnDropdown,
      options: (0, _wfnDropdown.getAdpWfnDropdownOptionLabels)(wfnDropdown)
    };
  if ("country" === lowerLabel) {
    let countryControl = resolveFieldControl(fieldContainer, labelElement) || fieldContainer.querySelector('[role="combobox"]');
    if (!countryControl) return null;
    let countryOptions = [];
    if ("SELECT" === countryControl.tagName)
      countryOptions = Array
        .from(countryControl.options)
        .map(countryOption => countryOption.textContent?.trim() || "")
        .filter(countryOptionLabel => countryOptionLabel.length > 0);
    else if ("combobox" === countryControl.getAttribute("role")) {
      let countryOptionElements = await (0, _operations.getSelectOptionsElement)(countryControl, true);
      countryOptions = (countryOptionElements || []).map(getOptionText).filter(countryOptionText => countryOptionText.length > 0)
    }
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: "Country",
      required: required,
      $label: labelElement,
      $input: countryControl,
      options: countryOptions
    }
  }
  let control = resolveFieldControl(fieldContainer, labelElement);
  if (control && isPlainTextInput(control)) return null;
  if (!control) {
    let fallbackSelect = fieldContainer.querySelector('select:not([name="phoneCountry"])');
    if (fallbackSelect) {
      let fallbackOptions = Array
        .from(fallbackSelect.options)
        .map(fallbackOption => fallbackOption.textContent?.trim() || "")
        .filter(fallbackOptionLabel => fallbackOptionLabel.length > 0);
      if (fallbackOptions.length > 0)
        return {
          type: _enums.FIELD_TYPE.SELECT,
          label: label,
          required: required,
          $label: labelElement,
          $input: fallbackSelect,
          options: fallbackOptions
        }
    }
    return null
  }
  if ("SELECT" === control.tagName) {
    let select = control,
      selectOptions = Array
        .from(select.options)
        .map(selectOption => selectOption.textContent?.trim() || "")
        .filter(selectOptionLabel => selectOptionLabel.length > 0);
    return selectOptions.length > 0
      ? {
        type: _enums.FIELD_TYPE.SELECT,
        label: label,
        required: required,
        $label: labelElement,
        $input: select,
        options: selectOptions
      }
      : null
  }
  if ("combobox" === control.getAttribute("role")) {
    let comboboxOptionElements = await (0, _operations.getSelectOptionsElement)(control),
      comboboxOptions = (comboboxOptionElements || []).map(getOptionText)
        .filter(comboboxOptionText => comboboxOptionText.length > 0);
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: label,
      required: required,
      $label: labelElement,
      $input: control,
      options: comboboxOptions
    }
  }
  return null
}
function extractCheckboxRule(_fieldContainer, labelElement, _required) {
  let forId = labelElement.getAttribute("for");
  if (!forId) return null;
  let checkbox = document.getElementById(forId);
  if (!checkbox || "checkbox" !== checkbox.type) return null;
  let checkboxWrapper = checkbox.closest(".vdl-checkbox");
  if (!checkboxWrapper) return null;
  let checkboxLabel = checkboxWrapper.querySelector("label");
  if (!checkboxLabel) return null;
  let label = checkboxLabel.textContent?.trim() || labelElement.textContent?.replace("*", "").trim() || "";
  return {
    type: _enums.FIELD_TYPE.CHECKBOX,
    label: label,
    required: false,
    $label: checkboxLabel,
    $checkboxs: [checkbox],
    options: [label]
  }
}
function findPhoneGroup(labelElement) {
  let group = labelElement.closest('[role="group"]');
  return group || labelElement.closest(".mdf-validated-field")?.querySelector('[role="group"]') || null
}
function isAdpWorkforceNowManualPersonalCheckboxRule(rule) {
  if (rule.type !== _enums.FIELD_TYPE.CHECKBOX) return false;
  let checkboxes = rule.$checkboxs,
    checkbox = checkboxes?.length === 1 ? checkboxes[0] : undefined;
  return checkbox instanceof HTMLInputElement
    && (checkbox.matches((0, _checkboxSelectors.PREFERRED_NAME_CHECKBOX_SELECTORS).join(", "))
      || !rule.required
        && !checkbox.required
        && "true" !== checkbox.getAttribute("aria-required")
        && (checkbox.matches((0, _checkboxSelectors.SMS_CONSENT_CHECKBOX_SELECTORS).join(", "))
          || (0, _checkboxSelectors.isAdpSmsConsentFallback)(checkbox)))
}
function isAdpWorkforceNowSelfAttestationRule(rule) {
  if (rule.type === _enums.FIELD_TYPE.TEXT) return rule.$input?.id === "electronicSignature";
  if (rule.type !== _enums.FIELD_TYPE.CHECKBOX) return false;
  let checkboxes = rule.$checkboxs;
  return checkboxes?.length === 1 && !!checkboxes[0].closest(".self-review-attestation")
}
function extractPersonalCheckboxRules() {
  let rules = [],
    searchRoots = [],
    personalStepContainer = document.querySelector(".personal-step-container");
  personalStepContainer && searchRoots.push(personalStepContainer),
    searchRoots.push(document);
  let findFirstMatch = selectors => {
      for (let searchRoot of searchRoots)
        for (let selector of selectors) {
          let match = searchRoot.querySelector(selector);
          if (match?.isConnected) return match
        }
      return null
    },
    preferredNameCheckbox = findFirstMatch(_checkboxSelectors.PREFERRED_NAME_CHECKBOX_SELECTORS);
  if (preferredNameCheckbox) {
    let checkboxWrapper = preferredNameCheckbox.closest(".vdl-checkbox"),
      row = preferredNameCheckbox.closest(".flex.flex-row") || preferredNameCheckbox.closest('[class*="flex-row"]'),
      captionSpan = row?.querySelector("span"),
      optionLabel = captionSpan?.textContent?.trim()
        || preferredNameCheckbox.getAttribute("aria-label")
        || checkboxWrapper?.getAttribute("aria-label")
        || "I have a preferred or chosen name";
    rules.push({
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: "Preferred or chosen name",
      required: "true" === preferredNameCheckbox.getAttribute("aria-required"),
      $label: captionSpan || checkboxWrapper || preferredNameCheckbox,
      $checkboxs: [preferredNameCheckbox],
      options: [optionLabel]
    })
  }
  let smsConsentCheckbox = (0, _checkboxSelectors.findAdpSmsConsent)(document);
  if (smsConsentCheckbox) {
    let smsCheckboxWrapper = smsConsentCheckbox.closest(".vdl-checkbox"),
      smsConsentLabel = (0, _checkboxSelectors.getAdpSmsConsentLabel)(smsConsentCheckbox),
      smsConsentCaption = (0, _checkboxSelectors.getAdpSmsConsentCaption)(smsConsentCheckbox)
        || "(Optional) I would like to receive text messages to this number about my job application.";
    rules.push({
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: "Text message notifications (optional)",
      required: "true" === smsConsentCheckbox.getAttribute("aria-required"),
      $label: smsConsentLabel || smsCheckboxWrapper || smsConsentCheckbox,
      $checkboxs: [smsConsentCheckbox],
      options: [smsConsentCaption]
    })
  }
  return rules
}
async function extractPhoneRules() {
  let rules = [],
    seenPhoneInputs = new WeakSet,
    seenCountrySelects = new WeakSet,
    phoneLabels = (0, _xpath.getOrderedNodesSafe)('.//label[@id and (contains(@id, "validated_label_mobile") or contains(@id, "validated_label_home"))]');
  for (let phoneLabelElement of phoneLabels) {
    let phoneLabel = (0, _answer.normalizeAdpWorkforceNowPhoneLabel)(phoneLabelElement.textContent);
    if (!phoneLabel) continue;
    let required = null !== phoneLabelElement.querySelector(".mdf-required-indicator"),
      phoneGroup = findPhoneGroup(phoneLabelElement);
    if (!phoneGroup) continue;
    let countrySelect = phoneGroup.querySelector('select[name="phoneCountry"]');
    if (countrySelect && !seenCountrySelects.has(countrySelect)) {
      seenCountrySelects.add(countrySelect);
      let countryOptions = Array
          .from(countrySelect.options)
          .map(option => option.textContent?.trim() || "")
          .filter(optionLabel => optionLabel.length > 0),
        countryLabel = (0, _answer.getAdpWorkforceNowPhoneCountryCodeLabel)(phoneLabel) || `${phoneLabel} Country`;
      rules.push({
        type: _enums.FIELD_TYPE.SELECT,
        label: countryLabel,
        required: required,
        $label: phoneLabelElement,
        $input: countrySelect,
        options: countryOptions,
        description: _phoneCountryCode.PHONE_COUNTRY_CODE_DESCRIPTION
      })
    }
    let phoneInput = phoneGroup.querySelector('input[data-testid="phone-input"]');
    !phoneInput
      || phoneInput.disabled
      || seenPhoneInputs.has(phoneInput)
      || (seenPhoneInputs.add(phoneInput),
        rules.push({
          type: _enums.FIELD_TYPE.TEXT,
          label: phoneLabel,
          required: required,
          $label: phoneLabelElement,
          $input: phoneInput,
          description: _phoneCountryCode.LOCAL_PHONE_DESCRIPTION
        }))
  }
  return rules
}
async function extractRadioGroupRule(fieldContainer, labelElement, required) {
  let radioGroup = fieldContainer.querySelector("sdf-radio-group");
  if (!radioGroup) return null;
  let radioButtons = Array.from(radioGroup.querySelectorAll("sdf-radio-button"));
  if (0 === radioButtons.length) return null;
  let options = [], optionButtons = [];
  for (let radioButton of radioButtons) {
    let buttonLabel = radioButton.getAttribute("label"),
      buttonValue = radioButton.getAttribute("value");
    buttonLabel
      ? (options.push(buttonLabel), optionButtons.push(radioButton))
      : buttonValue && (options.push(buttonValue), optionButtons.push(radioButton))
  }
  if (0 === options.length) return null;
  let label = labelElement.textContent?.replace("*", "").trim() || "",
    firstRadioInput = radioButtons[0]?.querySelector("input[type='radio']"),
    input = firstRadioInput || radioButtons[0];
  return {
    type: _enums.FIELD_TYPE.RADIOGROUP,
    label: label,
    required: required,
    $label: labelElement,
    $input: input,
    $radioParent: radioGroup,
    options: options
  }
}
async function extractSalaryRules(questionContainer) {
  let salaryControls = (0, _salary.getAdpSalaryControls)(questionContainer);
  if (!salaryControls) return null;
  let currencyControl = salaryControls.currency.shadowRoot?.querySelector('[role="combobox"], input, button')
      || salaryControls.currency.querySelector("input, .MDFSelectBox__control")
      || salaryControls.currency,
    currencyOptionElements = await (0, _operations.getSelectOptionsElement)(currencyControl);
  return [
    {
      type: getAdpQuestionTextFieldType(salaryControls.amountLabel),
      label: salaryControls.amountLabel,
      required: salaryControls.required,
      $label: salaryControls.label,
      $input: salaryControls.amount
    },
    {
      type: _enums.FIELD_TYPE.SELECT,
      label: salaryControls.currencyLabel,
      required: salaryControls.required
        || salaryControls.currency.hasAttribute("required")
        || "true" === salaryControls.currency.getAttribute("aria-required"),
      $label: salaryControls.label,
      $input: salaryControls.currency,
      options: (currencyOptionElements || []).map(getOptionText).filter(Boolean)
    }
  ]
}
async function extractQuestionRules() {
  let rules = [],
    questionsContainer = document.querySelector(".quesitions-container, .qContainerRowsWhite");
  if (!questionsContainer) return rules;
  let questionNodes = (0, _xpath.getOrderedNodesSafe)('.//div[contains(@class, "qMainDiv")]', questionsContainer);
  for (let questionNode of questionNodes) {
    if (questionNode.classList.contains("additional-question") && (0, _salary.getAdpSalaryControls)(questionNode)) continue;
    let salaryRules = await extractSalaryRules(questionNode);
    if (salaryRules) {
      rules.push(...salaryRules);
      continue
    }
    let questionLabel = questionNode.querySelector(".question-label-container label.qLabel");
    if (!questionLabel) continue;
    let labelText = questionLabel.textContent?.trim() || "";
    if (!labelText) continue;
    let required = null !== questionLabel.querySelector(".mdf-required-indicator");
    labelText.replace("*", "").trim();
    let forId = questionLabel.getAttribute("for");
    if (!forId) continue;
    let extractors = [
      () => extractQuestionRadioRule(questionNode, questionLabel, required),
      () => extractQuestionSelectRule(questionNode, questionLabel, forId, required),
      () => extractQuestionTextRule(questionNode, questionLabel, forId, required)
    ];
    for (let extractor of extractors) {
      let rule = await extractor();
      if (rule) {
        rules.push(rule);
        break
      }
    }
  }
  let additionalQuestionNodes = (0, _xpath.getOrderedNodesSafe)(
    './/div[contains(@class, "additional-question")]',
    questionsContainer
  );
  for (let additionalQuestion of additionalQuestionNodes) {
    let additionalSalaryRules = await extractSalaryRules(additionalQuestion);
    if (additionalSalaryRules) {
      rules.push(...additionalSalaryRules);
      continue
    }
    let radioGroup = additionalQuestion.querySelector("sdf-radio-group");
    if (radioGroup) {
      let radioLabelElement = additionalQuestion.querySelector(".question-label-container, .qLabel, span.qLabel");
      if (radioLabelElement) {
        let radioLabel = radioLabelElement.textContent?.trim() || "",
          radioButtons = Array.from(radioGroup.querySelectorAll("sdf-radio-button")),
          radioOptions = [];
        for (let radioButton of radioButtons) {
          let buttonLabel = radioButton.getAttribute("label"),
            buttonValue = radioButton.getAttribute("value");
          buttonLabel ? radioOptions.push(buttonLabel) : buttonValue && radioOptions.push(buttonValue)
        }
        if (radioOptions.length > 0 && !isDesiredSalaryLabel(radioLabel)) {
          let firstRadioInput = radioButtons[0]?.querySelector("input[type='radio']"),
            radioInput = firstRadioInput || radioButtons[0];
          rules.push({
            type: _enums.FIELD_TYPE.RADIOGROUP,
            label: radioLabel,
            required: false,
            $label: radioLabelElement,
            $input: radioInput,
            $radioParent: radioGroup,
            options: radioOptions
          })
        }
      }
    }
    let primaryLabelElement = additionalQuestion.querySelector(".question-label-container, .qLabel, span.qLabel"),
      primaryLabel = getLabelText(primaryLabelElement),
      isPrimaryRequired = !!primaryLabelElement?.classList.contains("required"),
      secondaryLabelElement = additionalQuestion.querySelector("label"),
      secondaryLabel = getLabelText(secondaryLabelElement),
      isSecondaryRequired = !!secondaryLabelElement?.classList.contains("required"),
      radioButtonsByParent = new Map;
    for (let wfnRadioButton of Array.from(additionalQuestion.querySelectorAll("wfn-radio-button"))) {
      let radioParent = wfnRadioButton.parentElement;
      radioButtonsByParent.set(
        radioParent,
        [...radioButtonsByParent.get(radioParent) || [], wfnRadioButton]
      )
    }
    Array.from(radioButtonsByParent.entries())
      .forEach(([groupParent, groupButtons], groupIndex) => {
        let groupLabel = 0 === groupIndex ? primaryLabel : secondaryLabel,
          groupOptions = groupButtons.map(groupButton => groupButton.getAttribute("value") || groupButton.textContent?.trim() || "")
            .filter(Boolean);
        groupLabel
          && 0 !== groupOptions.length
          && rules.push({
            type: _enums.FIELD_TYPE.RADIOGROUP,
            label: groupLabel,
            required: 0 === groupIndex ? isPrimaryRequired : isSecondaryRequired,
            $label: 0 === groupIndex ? primaryLabelElement : secondaryLabelElement,
            $input: groupButtons[0],
            $radioParent: groupParent,
            options: groupOptions
          })
      });
    let textInputs = additionalQuestion.querySelectorAll('input[type="text"]:not([data-testid="phone-input"])');
    for (let textInputNode of textInputs) {
      let textInput = textInputNode;
      if (textInput.disabled) continue;
      let ariaLabel = textInput.getAttribute("aria-label"),
        isDesiredSalary = isDesiredSalaryLabel(primaryLabel),
        detailsLabel = isDesiredSalary || ariaLabel || !secondaryLabel ? "" : `${secondaryLabel} (details)`,
        textLabel = (isDesiredSalary ? primaryLabel : ariaLabel) || detailsLabel || textInput.id || "";
      textLabel
        && rules.push({
          type: getAdpQuestionTextFieldType(textLabel),
          label: textLabel,
          required: "true" === textInput.getAttribute("aria-required") || (detailsLabel ? isSecondaryRequired : isPrimaryRequired),
          $label: textInput,
          $input: textInput
        })
    }
    let selectSimple = additionalQuestion.querySelector("sdf-select-simple");
    if (selectSimple) {
      let selectAriaLabel = selectSimple.getAttribute("aria-label"),
        selectLabel = selectAriaLabel || "";
      if (selectLabel) {
        if (isAdpSalaryCurrencySelectLabel(selectLabel)) continue;
        let selectInput = selectSimple.querySelector("input");
        selectInput || (selectInput = selectSimple.querySelector(".MDFSelectBox__control"));
        let selectControl = selectInput || selectSimple,
          selectOptionElements = await (0, _operations.getSelectOptionsElement)(selectControl);
        if (selectOptionElements && selectOptionElements.length > 0) {
          let selectOptions = selectOptionElements.map(getOptionText).filter(optionText => optionText.length > 0);
          rules.push({
            type: _enums.FIELD_TYPE.SELECT,
            label: selectLabel,
            required: "true" === selectSimple.getAttribute("required"),
            $label: selectSimple,
            $input: selectSimple,
            options: selectOptions
          })
        } else
          rules.push({
            type: _enums.FIELD_TYPE.SELECT,
            label: selectLabel,
            required: "true" === selectSimple.getAttribute("required"),
            $label: selectSimple,
            $input: selectSimple,
            options: []
          })
      }
    }
    let textarea = additionalQuestion.querySelector("textarea");
    if (textarea && !textarea.disabled) {
      let textareaAriaLabel = textarea.getAttribute("aria-label"),
        textareaLabel = textareaAriaLabel || "";
      textareaLabel
        && rules.push({
          type: _enums.FIELD_TYPE.TEXT,
          label: textareaLabel,
          required: false,
          $label: textarea,
          $input: textarea
        })
    }
  }
  return rules
}
async function extractQuestionRadioRule(questionNode, labelElement, required) {
  let radioGroup = questionNode.querySelector("sdf-radio-group");
  if (!radioGroup) return null;
  let radioButtons = Array.from(radioGroup.querySelectorAll("sdf-radio-button"));
  if (0 === radioButtons.length) return null;
  let options = [], optionButtons = [];
  for (let radioButton of radioButtons) {
    let buttonLabel = radioButton.getAttribute("label"),
      buttonValue = radioButton.getAttribute("value");
    buttonLabel
      ? (options.push(buttonLabel), optionButtons.push(radioButton))
      : buttonValue && (options.push(buttonValue), optionButtons.push(radioButton))
  }
  if (0 === options.length) return null;
  let label = labelElement.textContent?.replace("*", "").trim() || "",
    firstRadioInput = radioButtons[0]?.querySelector("input[type='radio']"),
    input = firstRadioInput || radioButtons[0];
  return {
    type: _enums.FIELD_TYPE.RADIOGROUP,
    label: label,
    required: required,
    $label: labelElement,
    $input: input,
    $radioParent: radioGroup,
    options: options
  }
}
async function extractQuestionSelectRule(questionNode, labelElement, forId, required) {
  let control = document.getElementById(forId);
  if (!control) {
    let combobox = questionNode.querySelector('[role="combobox"]'),
      expandButton = questionNode.querySelector('[role="button"][aria-expanded]'),
      selectSimple = questionNode.querySelector("sdf-select-simple");
    if (combobox) control = combobox;
    else if (expandButton) control = expandButton;
    else if (selectSimple) {
      let innerControl = selectSimple.querySelector('[role="combobox"], [role="button"][aria-expanded], input, button');
      control = innerControl || selectSimple
    }
  }
  let role = control?.getAttribute("role"),
    isSelectSimple = control?.tagName?.toLowerCase() === "sdf-select-simple";
  if (!control || "combobox" !== role && "button" !== role && !isSelectSimple) return null;
  let optionElements = await (0, _operations.getSelectOptionsElement)(control),
    options = (optionElements || []).map(getOptionText).filter(Boolean),
    multiValueContainer = control.closest(".MDFSelectBox__value-container--is-multi");
  if (multiValueContainer
    && multiValueContainer.closest(".MDFSelectBox__control") === control.closest(".MDFSelectBox__control")) {
    let selectedLabels = Array
      .from(multiValueContainer.querySelectorAll(".MDFSelectBox__multi-value__label"))
      .map(selectedLabel => selectedLabel.textContent?.trim() || "")
      .filter(Boolean);
    options = Array.from(new Set([...options, ...selectedLabels])).sort()
  }
  return {
    type: _enums.FIELD_TYPE.SELECT,
    label: labelElement.textContent?.replace("*", "").trim() || "",
    required: required,
    $label: labelElement,
    $input: control,
    options: options
  }
}
function extractQuestionTextRule(_questionNode, labelElement, forId, required) {
  let input = document.getElementById(forId);
  if (!(input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement)
    || input.disabled
    || "combobox" === input.getAttribute("role")
    || input instanceof HTMLInputElement && ("radio" === input.type || "checkbox" === input.type))
    return null;
  let label = labelElement.textContent?.replace("*", "").trim() || "";
  return {
    type: input instanceof HTMLInputElement && input.classList.contains("question__number")
      ? _enums.FIELD_TYPE.NUMBER
      : getAdpQuestionTextFieldType(label),
    label: label,
    required: required,
    $label: labelElement,
    $input: input
  }
}
function findComboboxByAriaLabel(container, ariaLabel) {
  return Array.from(container.querySelectorAll('input[role="combobox"]'))
      .find(combobox => combobox.getAttribute("aria-label")?.trim().toLowerCase() === ariaLabel.toLowerCase())
    ?? null
}
function findRaceInput(container) {
  return findComboboxByAriaLabel(container, "Race")
}
function findEthnicityInput(container) {
  return findComboboxByAriaLabel(container, "Ethnicity")
}
let vsidRaceHelpers = (0, _vsidRace.createAdpVsidRaceHelpers)({
    containerSelector: VSID_CONTAINER_SELECTOR,
    findEthnicityInput: findEthnicityInput
  }),
  getVsidContainer = vsidRaceHelpers.getContainer,
  isVsidControlDisabled = vsidRaceHelpers.isControlDisabled;
vsidRaceHelpers.isRaceRule;
let hasAdpWorkforceNowVsidRaceDependency = vsidRaceHelpers.hasRaceDependency,
  isAdpWorkforceNowVsidRaceRequiredAfterEthnicity = vsidRaceHelpers.isRaceRequiredAfterEthnicity,
  partitionAdpWorkforceNowVsidRaceRules = vsidRaceHelpers.partitionRaceRules;
async function buildVsidRaceRule(container, raceInput = findRaceInput(container)) {
  if (!raceInput) return null;
  let optionElements = isVsidControlDisabled(raceInput) ? null : await (0, _operations.getSelectOptionsElement)(raceInput),
    options = optionElements ? optionElements.map(getOptionText).filter(Boolean) : [];
  return {
    type: _enums.FIELD_TYPE.SELECT,
    label: raceInput.getAttribute("aria-label") || "Race",
    required: false,
    $label: raceInput,
    $input: raceInput,
    options: options
  }
}
async function getEnabledAdpWorkforceNowVsidRaceRule() {
  let container = getVsidContainer();
  if (!container) return null;
  let raceInput = findRaceInput(container);
  return !raceInput || isVsidControlDisabled(raceInput) ? null : await buildVsidRaceRule(container, raceInput)
}
async function extractVsidRules() {
  let rules = [], container = getVsidContainer();
  if (!container) return rules;
  let getCleanLabelText = labelElement => {
      if (!labelElement) return "";
      let labelClone = labelElement.cloneNode(true);
      return labelClone.querySelectorAll("sdf-icon-button, sdf-icon, .contents, .mdf-required-indicator")
        .forEach(decoration => decoration.remove()),
        labelClone.textContent?.trim() || ""
    },
    comboboxes = Array.from(container.querySelectorAll('input[role="combobox"]'));
  for (let combobox of comboboxes) {
    let titleElement = null,
      section = combobox.closest(".vsid-component-padding-bottom, .padding-top");
    section && (titleElement = section.querySelector("label.vsid-title, h4"));
    let label = getCleanLabelText(titleElement);
    label || (label = combobox.getAttribute("aria-label") || "");
    let options = [];
    try {
      let optionElements = await (0, _operations.getSelectOptionsElement)(combobox);
      optionElements
        && optionElements.length > 0
        && (options = optionElements.map(getOptionText).filter(optionText => optionText.length > 0))
    } catch (error) {
      console.warn("Failed to get options for VSID Select field:", error)
    }
    rules.push({
      type: _enums.FIELD_TYPE.SELECT,
      label: label || "Unknown VSID Field",
      required: false,
      $label: titleElement || combobox,
      $input: combobox,
      options: options
    })
  }
  let radioGroups = Array.from(container.querySelectorAll("sdf-radio-group"));
  for (let radioGroup of radioGroups) {
    let radioTitleElement = null,
      radioSection = radioGroup.closest(".vsid-component-padding-bottom, .padding-top");
    radioSection && (radioTitleElement = radioSection.querySelector("h4, label.vsid-title"));
    let radioLabel = getCleanLabelText(radioTitleElement);
    radioLabel || (radioLabel = radioGroup.getAttribute("label") || "");
    let radioButtons = Array.from(radioGroup.querySelectorAll("sdf-radio-button")),
      radioOptions = [];
    for (let radioButton of radioButtons) {
      let radioOptionLabel = radioButton.getAttribute("label") || radioButton.getAttribute("value");
      radioOptionLabel && radioOptions.push(radioOptionLabel)
    }
    if (radioOptions.length > 0) {
      let radioInput = radioButtons[0].querySelector('input[type="radio"]') || radioButtons[0];
      rules.push({
        type: _enums.FIELD_TYPE.RADIOGROUP,
        label: radioLabel || "Unknown VSID Radio",
        required: false,
        $label: radioTitleElement || radioGroup,
        $input: radioInput,
        $radioParent: radioGroup,
        options: radioOptions
      })
    }
  }
  let checkboxes = Array.from(container.querySelectorAll('input[type="checkbox"]'));
  for (let checkbox of checkboxes) {
    let checkboxWrapper = checkbox.closest(".vdl-checkbox");
    if (!checkboxWrapper) continue;
    let checkboxLabelElement = checkboxWrapper.querySelector("label"),
      checkboxLabel = getCleanLabelText(checkboxLabelElement);
    checkboxLabel
      && rules.push({
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: checkboxLabel,
        required: null !== checkboxWrapper.querySelector(".text-action-destructive"),
        $label: checkboxLabelElement || checkbox,
        $checkboxs: [checkbox],
        options: [checkboxLabel]
      })
  }
  return rules
}
function setSnapshotValue(snapshot, label, value) {
  let normalizedLabel = label.replace(/\*+/g, "").replace(/\s+/g, " ").trim();
  if (!normalizedLabel) return;
  let key = normalizedLabel, duplicateIndex = 2;
  for (; Object.prototype.hasOwnProperty.call(snapshot, key);)
    key = `${normalizedLabel} (${duplicateIndex++})`;
  snapshot[key] = value
}
function getSelectedOptionText(select) {
  let selectedOption = select.options[select.selectedIndex];
  return (selectedOption?.textContent ?? selectedOption?.value ?? "").trim()
}
function getLocalPhoneValue(phoneInput, countrySelect) {
  let phoneValue = phoneInput.value ?? "";
  if (!countrySelect?.isConnected || countrySelect.disabled) return phoneValue;
  let selectedOption = countrySelect.options[countrySelect.selectedIndex];
  if (!selectedOption || selectedOption.disabled || !selectedOption.value.trim()) return phoneValue;
  let countryText = getSelectedOptionText(countrySelect),
    country = (0, _phoneCountryCode.getCountryByIso2)(selectedOption.value)
      || (0, _phoneCountryCode.getCountryByIso2)((0, _phoneCountryCode.resolveIso2FromCountryName)(countryText)),
    dialCodeDigits = (0, _phoneCountryCode.getDialCodeDigits)(countryText)
      || (0, _phoneCountryCode.getDialCodeDigits)(selectedOption.value);
  return country && dialCodeDigits && country.dialCode !== dialCodeDigits
    ? phoneValue
    : (0, _phoneCountryCode.stripDialCodePrefix)(phoneValue, dialCodeDigits || country?.dialCode)
}
function readSelectDisplayValue(control) {
  if ((0, _wfnDropdown.isAdpWfnDropdown)(control)) return (0, _wfnDropdown.readAdpWfnDropdownDisplay)(control);
  if ("SELECT" === control.tagName) return getSelectedOptionText(control);
  let singleValueNodes = control.querySelectorAll(".MDFSelectBox__single-value, .single-value, [class*='SingleValue'], [class*='single-value']");
  for (let singleValueNode of singleValueNodes) {
    let singleValueText = singleValueNode.textContent?.trim();
    if (singleValueText) return singleValueText
  }
  let selectSimple = control.closest("sdf-select-simple");
  if (selectSimple)
    for (let selectSimpleValueNode of selectSimple.querySelectorAll(".MDFSelectBox__single-value, .single-value")) {
      let selectSimpleValueText = selectSimpleValueNode.textContent?.trim();
      if (selectSimpleValueText) return selectSimpleValueText
    }
  let innerInput = control.querySelector('input[type="text"], input[readonly], input:not([type])');
  if (innerInput?.value?.trim()) return innerInput.value.trim();
  let ariaLabel = control.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  let fallbackText = control.textContent?.trim() ?? "";
  return fallbackText.length > 400 ? `${fallbackText.slice(0, 400)}…` : fallbackText
}
function getSelectedRadioLabel(radioGroup) {
  for (let radioButtonNode of radioGroup.querySelectorAll("sdf-radio-button")) {
    let radioButton = radioButtonNode;
    if (radioButton.hasAttribute("selected") || "true" === radioButton.getAttribute("aria-checked"))
      return radioButton.getAttribute("label") || radioButton.getAttribute("value") || radioButton.textContent?.trim() || "";
    let radioInput = radioButtonNode.querySelector('input[type="radio"]');
    if (radioInput?.checked) return radioButton.getAttribute("label") || radioButton.getAttribute("value") || radioInput.value || ""
  }
  return ""
}
function snapshotValidatedField(fieldContainer, snapshot, labelSelector) {
  let labelElement = fieldContainer.querySelector(labelSelector);
  if (!labelElement) return;
  let wfnDropdown = (0, _wfnDropdown.resolveAdpWfnDropdown)(fieldContainer, labelElement),
    label = wfnDropdown
      ? (0, _wfnDropdown.getAdpWfnDropdownLabel)(wfnDropdown, labelElement)
      : getFieldLabelText(fieldContainer, labelElement);
  if (!label) return;
  let forId = labelElement.getAttribute("for");
  if (forId) {
    let labelledControl = document.getElementById(forId);
    if (labelledControl?.getAttribute("data-testid") === "phone-input"
      && (labelledControl.closest(".login-form-container")?.querySelector('input[data-testid="phone-input"]') === labelledControl
        || (labelElement.id.includes("validated_label_mobile") || labelElement.id.includes("validated_label_home"))
          && findPhoneGroup(labelElement)?.querySelector('input[data-testid="phone-input"]') === labelledControl))
      return;
    if (labelledControl?.type === "checkbox") {
      let checkboxWrapper = labelledControl.closest(".vdl-checkbox"),
        checkboxLabel = checkboxWrapper?.querySelector("label")?.textContent?.trim() || label;
      setSnapshotValue(snapshot, label, labelledControl.checked ? checkboxLabel || "true" : "");
      return
    }
  }
  let radioGroup = fieldContainer.querySelector("sdf-radio-group");
  if (radioGroup) {
    setSnapshotValue(snapshot, label, getSelectedRadioLabel(radioGroup));
    return
  }
  let control = resolveFieldControl(fieldContainer, labelElement);
  if (control) {
    if ("SELECT" === control.tagName) {
      setSnapshotValue(snapshot, label, getSelectedOptionText(control));
      return
    }
    if (!isPlainTextInput(control)) {
      setSnapshotValue(snapshot, label, readSelectDisplayValue(control));
      return
    }
  }
  let fallbackSelect = fieldContainer.querySelector('select:not([name="phoneCountry"])');
  if (fallbackSelect) {
    setSnapshotValue(snapshot, label, getSelectedOptionText(fallbackSelect));
    return
  }
  let textInput = null;
  if (forId && (textInput = document.getElementById(forId)),
    textInput || (textInput = fieldContainer.querySelector("textarea")),
    !textInput) {
    let candidateInputs = fieldContainer.querySelectorAll('input.vdl-textbox, input[type="text"], input[type="email"], input[type="tel"], input[type="url"], input[type="number"]');
    for (let candidate of candidateInputs)
      if ("phone-input" !== candidate.getAttribute("data-testid")
        && "checkbox" !== candidate.type
        && "radio" !== candidate.type
        && "combobox" !== candidate.getAttribute("role")) {
        textInput = candidate;
        break
      }
  }
  !textInput
    || textInput instanceof HTMLInputElement && "checkbox" === textInput.type
    || textInput instanceof HTMLInputElement && "radio" === textInput.type
    || setSnapshotValue(snapshot, label, textInput.value ?? "")
}
function snapshotPersonalCheckboxes(snapshot) {
  let preferredNameCheckbox = document.querySelector((0, _checkboxSelectors.PREFERRED_NAME_CHECKBOX_SELECTORS).join(", "));
  if (preferredNameCheckbox?.isConnected) {
    let row = preferredNameCheckbox.closest(".flex.flex-row") || preferredNameCheckbox.closest('[class*="flex-row"]'),
      captionSpan = row?.querySelector("span"),
      optionLabel = captionSpan?.textContent?.trim()
        || preferredNameCheckbox.getAttribute("aria-label")
        || "I have a preferred or chosen name";
    setSnapshotValue(
      snapshot,
      "Preferred or chosen name",
      preferredNameCheckbox.checked ? optionLabel : ""
    )
  }
  let smsConsentCheckbox = (0, _checkboxSelectors.findAdpSmsConsent)(document);
  if (smsConsentCheckbox?.isConnected) {
    let smsConsentCaption = (0, _checkboxSelectors.getAdpSmsConsentCaption)(smsConsentCheckbox) || "SMS consent";
    setSnapshotValue(
      snapshot,
      "Text message notifications (optional)",
      smsConsentCheckbox.checked ? smsConsentCaption : ""
    )
  }
}
function snapshotGuestLoginForm(snapshot) {
  let loginContainers = Array.from(document.querySelectorAll(".login-form-container"));
  for (let loginContainer of loginContainers) {
    for (let inputNode of Array.from(loginContainer.querySelectorAll("input"))) {
      let input = inputNode;
      if (!isFillableTextInput(input) || !isElementVisible(input)) continue;
      let labelElement = findLabelForInput(input),
        label = getLabelText(labelElement)
          || normalizeLabelText(input.getAttribute("aria-label"))
          || normalizeLabelText(input.getAttribute("placeholder"))
          || normalizeLabelText(input.getAttribute("name"))
          || normalizeLabelText(input.id);
      label && setSnapshotValue(snapshot, label, input.value ?? "")
    }
    let phoneInput = loginContainer.querySelector('input[data-testid="phone-input"]');
    if (phoneInput && !phoneInput.disabled && isElementVisible(phoneInput)) {
      let phoneLabelElement = findLabelForInput(phoneInput),
        phoneLabel = (0, _answer.normalizeAdpWorkforceNowPhoneLabel)(getLabelText(phoneLabelElement) || normalizeLabelText(phoneInput.getAttribute("aria-label")) || "Mobile Number"),
        phoneGroup = (phoneLabelElement ? findPhoneGroup(phoneLabelElement) : null)
          || phoneInput.closest('[role="group"]')
          || loginContainer,
        countrySelect = phoneGroup.querySelector('select[name="phoneCountry"]');
      setSnapshotValue(snapshot, phoneLabel, getLocalPhoneValue(phoneInput, countrySelect)),
        countrySelect?.isConnected
          && !countrySelect.disabled
          && setSnapshotValue(
            snapshot,
            (0, _answer.getAdpWorkforceNowPhoneCountryCodeLabel)(phoneLabel) || `${phoneLabel} Country`,
            getSelectedOptionText(countrySelect)
          )
    }
  }
}
function snapshotPhoneFields(snapshot) {
  let phoneLabels = (0, _xpath.getOrderedNodesSafe)('.//label[@id and (contains(@id, "validated_label_mobile") or contains(@id, "validated_label_home"))]');
  for (let phoneLabelElement of phoneLabels) {
    let phoneLabel = (0, _answer.normalizeAdpWorkforceNowPhoneLabel)(phoneLabelElement.textContent);
    if (!phoneLabel) continue;
    let phoneGroup = findPhoneGroup(phoneLabelElement);
    if (!phoneGroup) continue;
    let phoneInput = phoneGroup.querySelector('input[data-testid="phone-input"]'),
      countrySelect = phoneGroup.querySelector('select[name="phoneCountry"]');
    phoneInput
      && !phoneInput.disabled
      && setSnapshotValue(snapshot, phoneLabel, getLocalPhoneValue(phoneInput, countrySelect)),
      countrySelect
        && setSnapshotValue(
          snapshot,
          (0, _answer.getAdpWorkforceNowPhoneCountryCodeLabel)(phoneLabel) || `${phoneLabel} Country`,
          getSelectedOptionText(countrySelect)
        )
  }
}
function snapshotQuestion(questionNode, snapshot) {
  let salaryControls = (0, _salary.getAdpSalaryControls)(questionNode);
  if (salaryControls) {
    setSnapshotValue(snapshot, salaryControls.amountLabel, salaryControls.amount.value || ""),
      setSnapshotValue(
        snapshot,
        salaryControls.currencyLabel,
        (0, _salary.readAdpSalaryCurrency)(salaryControls.currency)
      );
    return
  }
  let questionLabel = questionNode.querySelector(".question-label-container label.qLabel");
  if (!questionLabel) return;
  let label = questionLabel.textContent?.replace(/\*+/g, "").replace(/\s+/g, " ").trim() ?? "";
  if (!label) return;
  let radioGroup = questionNode.querySelector("sdf-radio-group");
  if (radioGroup) {
    setSnapshotValue(snapshot, label, getSelectedRadioLabel(radioGroup));
    return
  }
  let forId = questionLabel.getAttribute("for");
  if (forId) {
    let control = document.getElementById(forId);
    if (control) {
      let selectSimple = control.closest("sdf-select-simple");
      if ("combobox" === control.getAttribute("role") || selectSimple) {
        setSnapshotValue(snapshot, label, readSelectDisplayValue(selectSimple || control));
        return
      }
      if (control instanceof HTMLSelectElement) {
        setSnapshotValue(snapshot, label, getSelectedOptionText(control));
        return
      }
      if (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) {
        if ("radio" !== control.type && "checkbox" !== control.type) {
          setSnapshotValue(snapshot, label, control.value ?? "");
          let salaryGroup = (0, _salaryControls.getAdpDesiredSalaryGroups)()
            .find(group => group.container === questionNode && group.amount === control);
          salaryGroup
            && setSnapshotValue(
              snapshot,
              `${label} (Currency)`,
              (0, _salaryControls.readAdpSalaryCurrency)(salaryGroup)
            )
        }
        return
      }
    }
  }
  let combobox = questionNode.querySelector('[role="combobox"]');
  combobox && setSnapshotValue(snapshot, label, readSelectDisplayValue(combobox))
}
function snapshotQuestions(snapshot) {
  let questionsContainer = document.querySelector(".quesitions-container, .qContainerRowsWhite");
  if (!questionsContainer) return;
  let questionNodes = (0, _xpath.getOrderedNodesSafe)('.//div[contains(@class, "qMainDiv")]', questionsContainer);
  for (let questionNode of questionNodes)
    questionNode.classList.contains("additional-question") && (0, _salary.getAdpSalaryControls)(questionNode)
      || snapshotQuestion(questionNode, snapshot);
  let additionalQuestionNodes = (0, _xpath.getOrderedNodesSafe)(
    './/div[contains(@class, "additional-question")]',
    questionsContainer
  );
  for (let additionalQuestion of additionalQuestionNodes) {
    if ((0, _salary.getAdpSalaryControls)(additionalQuestion)) {
      snapshotQuestion(additionalQuestion, snapshot);
      continue
    }
    let radioGroup = additionalQuestion.querySelector("sdf-radio-group");
    if (radioGroup) {
      let radioLabelElement = additionalQuestion.querySelector(".question-label-container, .qLabel, span.qLabel"),
        radioLabel = radioLabelElement?.textContent?.replace(/\*+/g, "").trim() ?? "";
      radioLabel && setSnapshotValue(snapshot, radioLabel, getSelectedRadioLabel(radioGroup))
    }
    for (let textInputNode of additionalQuestion.querySelectorAll('input[type="text"]:not([data-testid="phone-input"])')) {
      let textInput = textInputNode;
      if (textInput.disabled) continue;
      let textLabel = textInput.getAttribute("aria-label") || textInput.id || "";
      textLabel && setSnapshotValue(snapshot, textLabel, textInput.value ?? "")
    }
    let selectSimple = additionalQuestion.querySelector("sdf-select-simple");
    if (selectSimple) {
      let selectLabel = selectSimple.getAttribute("aria-label")?.trim()
        || additionalQuestion.querySelector(".qLabel")?.textContent?.trim()
        || "Select";
      setSnapshotValue(snapshot, selectLabel, readSelectDisplayValue(selectSimple))
    }
    let textarea = additionalQuestion.querySelector("textarea");
    if (textarea && !textarea.disabled) {
      let textareaLabel = textarea.getAttribute("aria-label")?.trim() || "Comment";
      setSnapshotValue(snapshot, textareaLabel, textarea.value ?? "")
    }
  }
}
function getVsidLabelText(labelElement) {
  if (!labelElement) return "";
  let labelClone = labelElement.cloneNode(true);
  return labelClone.querySelectorAll("sdf-icon-button, sdf-icon, .contents, .mdf-required-indicator")
    .forEach(decoration => decoration.remove()),
    labelClone.textContent?.trim() || ""
}
function snapshotVsidFields(snapshot) {
  let container = document.querySelector(".personal-step-container.vsid-padding-container, .vsid-padding-container");
  if (container) {
    for (let comboboxNode of container.querySelectorAll('input[role="combobox"]')) {
      let combobox = comboboxNode,
        titleElement = null,
        section = combobox.closest(".vsid-component-padding-bottom, .padding-top");
      section && (titleElement = section.querySelector("label.vsid-title, h4"));
      let label = getVsidLabelText(titleElement);
      label || (label = combobox.getAttribute("aria-label") || "Unknown VSID Field"),
        setSnapshotValue(snapshot, label, readSelectDisplayValue(combobox))
    }
    for (let radioGroupNode of container.querySelectorAll("sdf-radio-group")) {
      let radioGroup = radioGroupNode,
        radioTitleElement = null,
        radioSection = radioGroup.closest(".vsid-component-padding-bottom, .padding-top");
      radioSection && (radioTitleElement = radioSection.querySelector("h4, label.vsid-title"));
      let radioLabel = getVsidLabelText(radioTitleElement);
      radioLabel || (radioLabel = radioGroup.getAttribute("label") || "Unknown VSID Radio"),
        setSnapshotValue(snapshot, radioLabel, getSelectedRadioLabel(radioGroup))
    }
    for (let checkboxNode of container.querySelectorAll('input[type="checkbox"]')) {
      let checkbox = checkboxNode,
        checkboxWrapper = checkbox.closest(".vdl-checkbox");
      if (!checkboxWrapper) continue;
      let checkboxLabelElement = checkboxWrapper.querySelector("label"),
        checkboxLabel = getVsidLabelText(checkboxLabelElement);
      checkboxLabel && setSnapshotValue(snapshot, checkboxLabel, checkbox.checked ? checkboxLabel : "")
    }
  }
}
function snapshotSelfAttestation(snapshot) {
  let attestationContainer = document.querySelector(".self-review-attestation");
  if (attestationContainer) {
    let attestationCheckbox = attestationContainer.querySelector('input[type="checkbox"]');
    if (attestationCheckbox) {
      let attestationLabel = attestationContainer.querySelector("h3")?.textContent?.trim() || "Self Attestation",
        checkboxLabel = attestationContainer.querySelector(".self-review-signature-checkbox label, label"),
        optionLabel = checkboxLabel?.textContent?.trim() || "Yes, I agree to sign electronically.";
      setSnapshotValue(snapshot, attestationLabel, attestationCheckbox.checked ? optionLabel : "")
    }
  }
  let signatureInput = document.getElementById("electronicSignature");
  if (signatureInput && !signatureInput.disabled) {
    let signatureLabel = null,
      signatureLabelContainer = signatureInput.closest(".self-review-signature-label");
    signatureLabelContainer && (signatureLabel = signatureLabelContainer.querySelector("label"));
    let signatureLabelText = signatureLabel?.textContent?.trim() || signatureInput.getAttribute("aria-label") || "Please type your full name.";
    setSnapshotValue(snapshot, signatureLabelText, signatureInput.value ?? "")
  }
}
function getFormSnapshot(labelSelector = DEFAULT_LABEL_SELECTOR) {
  let snapshot = {},
    fieldContainers = (0, _xpath.getOrderedNodesSafe)('.//div[contains(@class, "mdf-validated-field")]');
  for (let fieldContainer of fieldContainers)
    isElementVisible(fieldContainer) && snapshotValidatedField(fieldContainer, snapshot, labelSelector);
  return snapshotGuestLoginForm(snapshot),
    snapshotPersonalCheckboxes(snapshot),
    snapshotPhoneFields(snapshot),
    snapshotQuestions(snapshot),
    snapshotVsidFields(snapshot),
    snapshotSelfAttestation(snapshot),
    { ...snapshot }
}
function createNextSnapshotHandler(labelSelector, fields) {
  let autofillSnapshot = getFormSnapshot(labelSelector);
  return () => sendAnswerPairEvent(autofillSnapshot, fields, labelSelector)
}
function sendAnswerPairEvent(autofillSnapshot, fields, labelSelector) {
  let submitSnapshot = getFormSnapshot(labelSelector),
    { education: submitEducation, employment: submitEmployment, ...submitRest } = submitSnapshot,
    { education: autofillEducation, employment: autofillEmployment, ...autofillRest } = autofillSnapshot;
  (0, _autofillAnswerPairTracking.sendAutofillAnswerPairEvent)({
    fields: fields,
    formUrl: (0, _url.useUrlStore).getState().currentTabUrl,
    autofillSnapshot: autofillRest,
    submitSnapshot: submitRest,
    additionalAutofillData: { education: autofillEducation, employment: autofillEmployment },
    additionalSubmitData: { education: submitEducation, employment: submitEmployment },
    source: "adp-workforcenow"
  })
}
