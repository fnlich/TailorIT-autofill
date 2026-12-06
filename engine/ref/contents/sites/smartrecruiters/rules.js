var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "SMARTRECRUITERS_PHONE_LABEL",
    () => SMARTRECRUITERS_PHONE_LABEL
  ),
  parcelHelpers.export(
    exports,
    "SMARTRECRUITERS_PHONE_COUNTRY_CODE_LABEL",
    () => SMARTRECRUITERS_PHONE_COUNTRY_CODE_LABEL
  ),
  parcelHelpers.export(
    exports,
    "normalizeSmartRecruitersPhoneCountryText",
    () => normalizeSmartRecruitersPhoneCountryText
  ),
  parcelHelpers.export(exports, "querySelectorAllDeep", () => querySelectorAllDeep),
  parcelHelpers.export(exports, "getFillingLabels", () => getFillingLabels),
  parcelHelpers.export(
    exports,
    "getSmartRecruitersRuleLabelKey",
    () => getSmartRecruitersRuleLabelKey
  ),
  parcelHelpers.export(
    exports,
    "getAmbiguousSmartRecruitersLabels",
    () => getAmbiguousSmartRecruitersLabels
  ),
  parcelHelpers.export(
    exports,
    "getSmartRecruitersRuleControl",
    () => getSmartRecruitersRuleControl
  ),
  parcelHelpers.export(
    exports,
    "isSmartRecruitersProfileCityRule",
    () => isSmartRecruitersProfileCityRule
  ),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(
    exports,
    "getSmartRecruitersRuleForTests",
    () => getSmartRecruitersRuleForTests
  ),
  parcelHelpers.export(
    exports,
    "getSmartRecruitersPhoneCountryCodeRule",
    () => getSmartRecruitersPhoneCountryCodeRule
  ),
  parcelHelpers.export(
    exports,
    "getSmartRecruitersPhoneRuleForTests",
    () => getSmartRecruitersPhoneRuleForTests
  ),
  parcelHelpers.export(
    exports,
    "getSmartRecruitersPhoneSnapshotForTests",
    () => getSmartRecruitersPhoneSnapshotForTests
  ),
  parcelHelpers.export(
    exports,
    "isSmartRecruitersSectionRequired",
    () => isSmartRecruitersSectionRequired
  ),
  parcelHelpers.export(
    exports,
    "getSmartRecruitersEditorRule",
    () => getSmartRecruitersEditorRule
  ),
  parcelHelpers.export(
    exports,
    "isSmartRecruitersFiniteChoiceRule",
    () => isSmartRecruitersFiniteChoiceRule
  ),
  parcelHelpers.export(exports, "processEduOrWorkExpAnwser", () => processEduOrWorkExpAnwser),
  parcelHelpers.export(
    exports,
    "getMissingSmartRecruitersRecords",
    () => getMissingSmartRecruitersRecords
  ),
  parcelHelpers.export(
    exports,
    "getSavedSmartRecruitersSectionFocusRules",
    () => getSavedSmartRecruitersSectionFocusRules
  ),
  parcelHelpers.export(exports, "getAllExpOrEduContainers", () => getAllExpOrEduContainers),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _fieldLabel = require("~utils/fieldLabel"),
  _answer = require("./answer"),
  _educationOperation = require("./education-operation"),
  _locationOperation = require("./location-operation");
let SMARTRECRUITERS_PHONE_LABEL = "Phone",
  SMARTRECRUITERS_PHONE_COUNTRY_CODE_LABEL = "Phone Country Code",
  getAutocompleteInput = autocomplete => {
    if (!autocomplete?.shadowRoot) return null;
    let splInput = autocomplete.shadowRoot.querySelector("spl-input");
    return splInput?.shadowRoot ? splInput.shadowRoot.querySelector('input[class*="c-spl-input"]') : null
  },
  getOptionTexts = optionElements => optionElements.map(optionElement => optionElement.textContent?.trim() || "").filter(text => "" !== text),
  normalizeSmartRecruitersPhoneCountryText = text => String(text ?? "").replace(/\s+/g, " ").replace(/\s+\+\d[\d\s()-]*$/, "").trim(),
  getPhoneCountryOptions = optionElements => getOptionTexts(optionElements),
  querySelectorAllDeep = (selector, root = document.body) => {
    let results = [];
    if (root instanceof Document || root instanceof ShadowRoot || root instanceof HTMLElement) {
      let matches = root.querySelectorAll(selector);
      matches.forEach(match => results.push(match))
    }
    let treeWalker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT),
      currentNode = treeWalker.currentNode;
    for (; currentNode;) {
      if (currentNode.shadowRoot) {
        let shadowResults = querySelectorAllDeep(selector, currentNode.shadowRoot);
        results = results.concat(shadowResults)
      }
      currentNode = treeWalker.nextNode()
    }
    return results
  },
  getFillingLabels = () => {
    let sectionTags = [
        "oc-personal-information", "oc-web", "oc-resume-upload", "oc-hiring-manager-message",
        "oc-screening-questions", "oc-consent", "oc-experience", "oc-education"
      ],
      labels = new Set;
    for (let sectionTag of sectionTags)
      for (let section of document.querySelectorAll(sectionTag))
        if (isElementVisible(section)) {
          if ("oc-experience" === sectionTag || "oc-education" === sectionTag) {
            labels.add(section);
            continue
          }
          for (let labelSelector of ['[slot*="label-content"]', ".c-spl-form-field-label-wrapper"])
            for (let labelElement of querySelectorAllDeep(labelSelector, section))
              labels.add(labelElement)
        }
    return [...labels]
  };
function isElementVisible(element) {
  if (false === element.isConnected) return false;
  for (let current = element; current;) {
    let style = current.ownerDocument?.defaultView?.getComputedStyle(current);
    if (current.hasAttribute("hidden")
      || current.hasAttribute("inert")
      || "true" === current.getAttribute("aria-hidden")
      || style?.display === "none"
      || style?.visibility === "hidden"
      || style?.visibility === "collapse")
      return false;
    current = current.assignedSlot ?? current.parentElement ?? (current.getRootNode().host || null)
  }
  return true
}
function getSmartRecruitersRuleLabelKey(rule) {
  return "string" == typeof rule.label ? (0, _fieldLabel.normalizeFieldLabel)(rule.label) : ""
}
function getAmbiguousSmartRecruitersLabels(rules) {
  let seenLabels = new Set, ambiguousLabels = new Set;
  for (let rule of rules) {
    let labelKey = getSmartRecruitersRuleLabelKey(rule);
    seenLabels.has(labelKey) && ambiguousLabels.add(labelKey),
      seenLabels.add(labelKey)
  }
  return ambiguousLabels
}
function getSmartRecruitersRuleControl(rule) {
  if (rule.type === _enums.FIELD_TYPE.RADIOGROUP && "$radioParent" in rule) return rule.$radioParent;
  let input = "$input" in rule ? rule.$input : null;
  return input && !Array.isArray(input) ? input : null
}
function isSmartRecruitersProfileCityRule(rule) {
  return (0, _locationOperation.isSmartRecruitersCityAutocompleteRule)({ label: rule.label, $input: getSmartRecruitersRuleControl(rule) })
}
function dedupeRules(rules) {
  let selectControls = new Set(rules.flatMap(rule => {
      let isSelect = rule.type === _enums.FIELD_TYPE.SELECT || rule.type === _enums.FIELD_TYPE.MULTI_SELECT,
        control = isSelect ? getSmartRecruitersRuleControl(rule) : null;
      return control ? [control] : []
    })),
    seenControls = new Set,
    droppedInvalidLabelCount = 0,
    droppedDuplicateCount = 0,
    keptRules = rules.filter(rule => {
      if (!getSmartRecruitersRuleLabelKey(rule)) return droppedInvalidLabelCount += 1, false;
      let control = getSmartRecruitersRuleControl(rule);
      return !!(control && isElementVisible(control))
        && (seenControls.has(control) || rule.type === _enums.FIELD_TYPE.TEXT && selectControls.has(control)
          ? (droppedDuplicateCount += 1, false)
          : (seenControls.add(control), true))
    });
  return {
    rules: keptRules,
    droppedInvalidLabelCount: droppedInvalidLabelCount,
    droppedDuplicateCount: droppedDuplicateCount
  }
}
let extractRules = async(optionsCache = new WeakMap, probedInputs = new WeakSet) => {
    let labels = getFillingLabels(), rawRules = [];
    for (let label of labels) {
      let extracted = extractRule(label);
      Array.isArray(extracted) && rawRules.push(...extracted),
        extracted && !Array.isArray(extracted) && rawRules.push(extracted)
    }
    let{
        rules: rules,
        droppedInvalidLabelCount: droppedInvalidLabelCount,
        droppedDuplicateCount: droppedDuplicateCount
      } = dedupeRules(rawRules),
      finiteChoiceRules = rules.filter(isSmartRecruitersFiniteChoiceRule),
      probedRules = finiteChoiceRules.filter(candidate => probedInputs.has(candidate.$input)),
      deadline = Date.now() + 1200;
    for (let rule of [...finiteChoiceRules.filter(candidate => !probedInputs.has(candidate.$input)), ...probedRules]) {
      let cachedOptions = optionsCache.get(rule.$input);
      if (rule.options.length || cachedOptions?.label !== rule.label || (rule.options = cachedOptions.options),
        !rule.options.length) {
        let timeoutMs = Math.min(400, deadline - Date.now());
        timeoutMs > 0 && (probedInputs.add(rule.$input),
          rule.options = await loadAutocompleteOptions(rule, timeoutMs))
      }
      rule.options.length && optionsCache.set(rule.$input, { label: rule.label, options: rule.options })
    }
    return console.info(`[SmartRecruiters][Rules] extraction-complete ${JSON.stringify({
      candidateCount: labels.length,
      rawExtractedCount: rawRules.length,
      extractedCount: rules.length,
      droppedInvalidLabelCount: droppedInvalidLabelCount,
      droppedDuplicateCount: droppedDuplicateCount,
      typeCounts: rules.reduce(
        (counts, rule) => {
          let type = String(rule.type || "unknown");
          return counts[type] = (counts[type] || 0) + 1, counts
        },
        {}
      ),
      policyNoticeCheckboxCount: rules.filter(rule => rule.type === _enums.FIELD_TYPE.CHECKBOX && /privacy\s+notice/i.test(String(rule.label || ""))).length,
      eligiblePolicyNoticeCheckboxCount: rules.filter(rule => rule.type === _enums.FIELD_TYPE.CHECKBOX
        && true === rule.required
        && "$checkboxs" in rule
        && rule.$checkboxs?.length === 1
        && /privacy\s+notice/i.test(String(rule.label || ""))).length
    })}`),
      rules
  },
  extractRule = label => {
    let sectionRule = getSectionRule(label, true) ?? getSectionRule(label, false);
    if (sectionRule) return sectionRule;
    let radioRule = getRadioGroupRule(label);
    if (radioRule) return radioRule;
    let checkboxRule = getCheckboxRule(label);
    if (checkboxRule) return checkboxRule;
    let phoneRules = getPhoneRules(label);
    if (phoneRules) return phoneRules;
    let textRule = getTextRule(label);
    if (textRule && isSmartRecruitersProfileCityRule(textRule)) return textRule;
    let selectRule = getAutocompleteRule(label) ?? getMultiSelectRule(label);
    if (selectRule && (!textRule || textRule.$input === selectRule.$input))
      return textRule
        && selectRule.type === _enums.FIELD_TYPE.SELECT
        && "postal code / zip code" === getSmartRecruitersRuleLabelKey(textRule)
        && closestAcrossShadow(textRule.$input, "oc-personal-information")
        ? textRule
        : selectRule;
    if (textRule) return textRule;
    let genderRaceRules = getGenderRaceRules(label);
    return genderRaceRules || null
  },
  getSmartRecruitersRuleForTests = extractRule,
  getPhoneRules = label => {
    let labelText = getLabelText(label);
    if (!isPhoneNumberLabel(labelText)) return null;
    let rules = [],
      countryCodeRule = getSmartRecruitersPhoneCountryCodeRule(label);
    countryCodeRule && rules.push(countryCodeRule);
    let phoneInput = getPhoneInput(label);
    return (phoneInput
      && rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: SMARTRECRUITERS_PHONE_LABEL,
        required: false,
        $input: phoneInput,
        $label: label
      }),
      rules.length > 0 && console.info("[SmartRecruiters][Phone] rule-order", { labels: rules.map(rule => rule.label) }),
      rules.length > 0)
      ? rules
      : null
  },
  getPhoneInput = label => {
    let fieldContainer = getFieldContainer(label);
    if (fieldContainer) {
      let splInput = fieldContainer.querySelector('spl-input[class*="c-spl-phone-field-input"]'),
        input = splInput?.shadowRoot?.querySelector('input[class*="c-spl-input"]');
      return input
    }
    return null
  },
  getSmartRecruitersPhoneCountryCodeRule = label => {
    let phoneField = getPhoneFieldHost(label),
      countrySelect = phoneField?.shadowRoot?.querySelector("spl-select");
    if (!countrySelect) return null;
    let optionElements = "function" == typeof countrySelect.querySelectorAll
      ? Array.from(countrySelect.querySelectorAll("spl-select-option"))
      : [];
    0 === optionElements.length
      && optionElements.push(...Array.from(countrySelect.shadowRoot?.querySelectorAll("spl-select-option") || []));
    let options = getPhoneCountryOptions(optionElements);
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: SMARTRECRUITERS_PHONE_COUNTRY_CODE_LABEL,
      required: false,
      options: options,
      $input: countrySelect,
      $label: label
    }
  },
  getPhoneFieldHost = label => {
    let host = "function" == typeof label.getRootNode ? label.getRootNode()?.host : undefined;
    return host?.tagName?.toLowerCase() === "spl-phone-field"
      ? host
      : "function" == typeof label.closest ? label.closest("spl-phone-field") : null
  },
  getFieldContainer = label => {
    let formFieldLabel = label.closest('label[class*="c-spl-form-field-label"]');
    return formFieldLabel?.nextElementSibling ?? null
  },
  isPhoneNumberLabel = labelText => labelText?.trim().toLowerCase() === "phone number",
  getSmartRecruitersPhoneRuleForTests = getPhoneRules,
  getPhoneSnapshot = label => {
    if (!label || !isPhoneNumberLabel(getLabelText(label))) return null;
    let snapshot = {},
      countryCodeRule = getSmartRecruitersPhoneCountryCodeRule(label),
      countrySelect = countryCodeRule?.$input;
    countrySelect && (snapshot[SMARTRECRUITERS_PHONE_COUNTRY_CODE_LABEL] = getSelectedCountryText(countrySelect));
    let phoneInput = getPhoneInput(label);
    return phoneInput && (snapshot[SMARTRECRUITERS_PHONE_LABEL] = phoneInput.value || ""),
      Object.keys(snapshot).length > 0 ? snapshot : null
  },
  getSmartRecruitersPhoneSnapshotForTests = getPhoneSnapshot;
function getSelectedCountryText(select) {
  let rawValue = select.value,
    value = ("string" == typeof rawValue ? rawValue : select.getAttribute?.("value")) || "";
  if ("" === rawValue) return "";
  let optionElements = Array.from(select.querySelectorAll?.("spl-select-option") || []);
  0 === optionElements.length
    && optionElements.push(...Array.from(select.shadowRoot?.querySelectorAll("spl-select-option") || []));
  let selectedOption = optionElements.find(option => option.getAttribute?.("value") === value || option.value === value)
      || optionElements.find(option => option.hasAttribute?.("selected") || option.getAttribute?.("aria-selected") === "true"),
    optionText = selectedOption?.textContent?.trim();
  return normalizeSmartRecruitersPhoneCountryText(optionText || value)
}
function closestAcrossShadow(element, selector) {
  let current = element, visited = new Set;
  for (; current && !visited.has(current);) {
    visited.add(current);
    let match = current.closest?.(selector);
    if (match) return match;
    let host = "function" == typeof current.getRootNode ? current.getRootNode()?.host : undefined;
    if (!host || visited.has(host)) break;
    if (host.matches?.(selector)) return host;
    current = host
  }
  return null
}
let getTextRule = label => {
    let labelText = getLabelText(label),
      required = isFieldRequired(label),
      input = getTextInput(label);
    return labelText && input
      ? {
        type: _enums.FIELD_TYPE.TEXT,
        label: labelText,
        required: required,
        $input: input,
        $label: label
      }
      : null
  },
  EDITOR_FIELD_LABELS = {
    employment: ["Title", "Company", "Office location", "Description", "From", "To", "I currently work here"],
    education: ["Institution", "Major", "Degree", "School location", "Description", "From", "To", "I currently attend"]
  };
function toCompactKey(text) {
  return normalizeLabelKey(text).replace(/ /g, "")
}
function getEditorFieldType(fieldLabel) {
  return fieldLabel.startsWith("I currently ") ? _enums.FIELD_TYPE.CHECKBOX : _enums.FIELD_TYPE.TEXT
}
function getEditorFieldInput(labelWrapper, editor) {
  let labelElement = labelWrapper.closest("label"),
    forId = labelElement?.getAttribute("for"),
    rootNode = labelElement?.getRootNode(),
    linkedInput = forId ? rootNode?.getElementById?.(forId) : null;
  if (linkedInput?.matches("input, textarea")
    && closestAcrossShadow(linkedInput, editor.tagName.toLowerCase()) === editor) return linkedInput;
  let siblingInput = (0, _xpath.getFirstOrderedNodeSafe)(
    "ancestor::label[1]/following-sibling::*[1][self::div]//input[@type='text' or @type='checkbox'] | ancestor::label[1]/following-sibling::*[1][self::div]//textarea",
    labelWrapper
  );
  if (siblingInput) return siblingInput;
  let datePicker = (0, _xpath.getFirstOrderedNodeSafe)(
    "ancestor::label[1]/following-sibling::*[1][self::spl-date-picker]",
    labelWrapper
  );
  return datePicker?.shadowRoot?.querySelector('input[class*="c-spl-input"]') ?? null
}
function isSmartRecruitersSectionRequired(section) {
  if (!section) return false;
  if (section.hasAttribute("required") || "true" === section.getAttribute("aria-required")) return true;
  let hasRequiredTitle = container => Array.from(container.children)
    .some(child => "section-title" === child.getAttribute("data-test")
      && Array.from(child.children)
        .some(titleChild => "section-required-mark" === titleChild.getAttribute("data-test")));
  if (hasRequiredTitle(section)) return true;
  let tagName = section.tagName.toLowerCase(),
    containerTestIds = {
      "oc-experience": "experience",
      "oc-education": "education",
      "oc-resume-upload": "resume-upload-container"
    },
    containerTestId = containerTestIds[tagName];
  return !!containerTestId
    && Array.from(section.children)
      .some(sectionContainer => "DIV" === sectionContainer.tagName
        && sectionContainer.getAttribute("data-test") === containerTestId
        && (!!hasRequiredTitle(sectionContainer)
          || "oc-resume-upload" !== tagName
            && Array.from(sectionContainer.children)
              .some(nestedDiv => "DIV" === nestedDiv.tagName && !nestedDiv.hasAttribute("data-test") && hasRequiredTitle(nestedDiv))))
}
function getSmartRecruitersEditorRule(editor, isEmployment) {
  let fieldLabels = EDITOR_FIELD_LABELS[isEmployment ? "employment" : "education"],
    candidatesByLabel = new Map,
    inputUsageCount = new Map;
  for (let labelWrapper of querySelectorAllDeep(".c-spl-form-field-label-wrapper", editor)) {
    let input = getEditorFieldInput(labelWrapper, editor);
    if (!input) continue;
    let slotText = Array
        .from(labelWrapper.querySelectorAll("slot"))
        .flatMap(slot => slot.assignedNodes({ flatten: true }))
        .map(node => node.textContent)
        .join(" "),
      normalizedLabel = normalizeLabelKey(getLabelText(labelWrapper) || slotText),
      fieldHost = closestAcrossShadow(
        labelWrapper,
        "spl-input, spl-textarea, spl-date-picker, spl-checkbox, spl-autocomplete"
      ),
      fieldKeys = [fieldHost?.getAttribute("name"), input.getAttribute("name"), fieldHost?.getAttribute("data-test")].filter(Boolean)
        .map(toCompactKey),
      matchedLabels = fieldLabels.filter(knownLabel => fieldKeys.includes(toCompactKey(knownLabel))),
      fieldLabel = 1 === matchedLabels.length
        ? matchedLabels[0]
        : 0 === matchedLabels.length
          ? fieldLabels.find(knownLabel => normalizeLabelKey(knownLabel) === normalizedLabel)
          : undefined;
    if (!fieldLabel) continue;
    let fieldType = getEditorFieldType(fieldLabel),
      isCheckboxInput = "checkbox" === input.getAttribute("type");
    if (fieldType === _enums.FIELD_TYPE.CHECKBOX !== isCheckboxInput) continue;
    let rule = fieldType === _enums.FIELD_TYPE.CHECKBOX
      ? {
        type: fieldType,
        label: fieldLabel,
        required: false,
        options: ["Yes", "No"],
        $label: labelWrapper,
        $checkboxs: [input]
      }
      : {
        type: fieldType,
        label: fieldLabel,
        required: isFieldRequired(labelWrapper),
        $input: input,
        $label: labelWrapper
      };
    candidatesByLabel.set(
      fieldLabel,
      [...candidatesByLabel.get(fieldLabel) ?? [], { rule: rule, input: input }]
    ),
      inputUsageCount.set(input, (inputUsageCount.get(input) ?? 0) + 1)
  }
  let children = fieldLabels.flatMap(fieldLabel => {
    let candidates = candidatesByLabel.get(fieldLabel);
    return candidates?.length === 1 && 1 === inputUsageCount.get(candidates[0].input) ? [candidates[0].rule] : []
  });
  return {
    type: isEmployment ? _enums.FIELD_TYPE.EMPLOYMENT : _enums.FIELD_TYPE.EDUCATION,
    label: isEmployment ? "Work Experience" : "Education",
    required: isSmartRecruitersSectionRequired(editor.closest(isEmployment ? "oc-experience" : "oc-education")),
    $input: editor,
    children: children,
    options: children.map(({ label: label, type: type }) => ({ label: label, type: type }))
  }
}
function getSectionRule(element, isEmployment) {
  let sectionTag = isEmployment ? "oc-experience" : "oc-education",
    entryTag = isEmployment ? "oc-experience-entry" : "oc-education-entry",
    tagName = element.tagName.toLowerCase();
  if (tagName !== sectionTag && tagName !== entryTag) return null;
  let entry = tagName === entryTag ? element : element.querySelector(entryTag),
    editorRule = entry && getSmartRecruitersEditorRule(entry, isEmployment),
    fieldLabels = EDITOR_FIELD_LABELS[isEmployment ? "employment" : "education"];
  return {
    type: isEmployment ? _enums.FIELD_TYPE.EMPLOYMENT : _enums.FIELD_TYPE.EDUCATION,
    label: isEmployment ? "Work Experience" : "Education Experience",
    required: tagName === sectionTag ? isSmartRecruitersSectionRequired(element) : editorRule?.required ?? false,
    $input: element,
    children: editorRule?.children ?? [],
    options: editorRule?.children.length
      ? editorRule.options
      : fieldLabels.map(fieldLabel => ({ label: fieldLabel, type: getEditorFieldType(fieldLabel) }))
  }
}
let getRadioGroupRule = label => {
    let labelText = getLabelText(label),
      required = isFieldRequired(label),
      options = [],
      radioGroup = label.closest("spl-radio-group");
    if (!radioGroup) return null;
    let radios = [...radioGroup.querySelectorAll("spl-radio")];
    if (0 === radios.length) return null;
    if (radios.length > 0) {
      let radioLabels = radios.map(radio => radio.shadowRoot?.querySelector('span[class*="c-spl-form-field-label-wrapper"]'))
        .filter(Boolean);
      options = getOptionTexts(radioLabels)
    }
    return {
      type: _enums.FIELD_TYPE.RADIOGROUP,
      label: labelText,
      required: required,
      options: options.filter(option => option),
      $input: radios[0],
      $label: label,
      $radioParent: radioGroup
    }
  },
  getCheckboxRule = label => {
    let labelText = getLabelText(label),
      required = isFieldRequired(label),
      options = ["Yes", "No"],
      splCheckbox = closestAcrossShadow(label, "spl-checkbox:not([id*='select-all'])");
    if (!splCheckbox) return null;
    let checkbox = splCheckbox.shadowRoot?.querySelector("input[type='checkbox']");
    return checkbox
      ? {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: labelText,
        required: required,
        options: options,
        $label: label,
        $checkboxs: [checkbox],
        $input: splCheckbox
      }
      : null
  };
function getAutocompleteHost(element) {
  return closestAcrossShadow(element, "spl-autocomplete, spl-multiselect-autocomplete")
}
function isSmartRecruitersFiniteChoiceRule(rule) {
  if (rule.type !== _enums.FIELD_TYPE.SELECT && rule.type !== _enums.FIELD_TYPE.MULTI_SELECT) return false;
  let control = getSmartRecruitersRuleControl(rule);
  return !!control && !!getAutocompleteHost(control) && !isSmartRecruitersProfileCityRule(rule)
}
function getAutocompleteOptions(autocomplete) {
  let shadowRoot = autocomplete.shadowRoot;
  if (!shadowRoot) return [];
  let menu = shadowRoot.querySelector('div[slot*="menu"]')
    ?? shadowRoot.querySelector('div[class*="-autocomplete-trigger"], div[class*="-multiselect-autocomplete-trigger"]')?.nextElementSibling;
  return getOptionTexts(Array.from(menu?.querySelectorAll("spl-select-option") ?? []))
}
function getDeepActiveElement(rootDocument) {
  let activeElement = rootDocument.activeElement;
  for (; activeElement?.shadowRoot?.activeElement;)
    activeElement = activeElement.shadowRoot.activeElement;
  return activeElement
}
async function loadAutocompleteOptions(rule, timeoutMs) {
  let input = rule.$input,
    autocomplete = getAutocompleteHost(input);
  if (!autocomplete
    || !isElementVisible(autocomplete)
    || !isElementVisible(input)
    || input.disabled
    || autocomplete.hasAttribute("disabled")) return [];
  let existingOptions = getAutocompleteOptions(autocomplete);
  if (existingOptions.length) return existingOptions;
  let ownerDocument = input.ownerDocument,
    previouslyFocused = ownerDocument ? getDeepActiveElement(ownerDocument) : null,
    wasFocused = previouslyFocused === input,
    deadline = Date.now() + timeoutMs;
  try {
    wasFocused || (input.focus({ preventScroll: true }), input.click());
    let options = getAutocompleteOptions(autocomplete);
    for (; !options.length
      && Date.now() < deadline
      && (await (0, _delay.delay)(Math.min(25, Math.max(0, deadline - Date.now()))),
        false !== input.isConnected
          && isElementVisible(autocomplete)
          && (!ownerDocument || getDeepActiveElement(ownerDocument) === input));)
      options = getAutocompleteOptions(autocomplete);
    return options
  } finally {
    !wasFocused
      && (!ownerDocument || getDeepActiveElement(ownerDocument) === input)
      && (input.blur(),
        previouslyFocused
          && previouslyFocused !== ownerDocument?.body
          && previouslyFocused.isConnected
          && previouslyFocused.focus?.({ preventScroll: true }))
  }
}
let getAutocompleteRule = label => {
    let autocomplete = closestAcrossShadow(label, "spl-autocomplete"),
      splInput = autocomplete?.shadowRoot?.querySelector("spl-input"),
      input = splInput?.shadowRoot?.querySelector('input[type="text"]');
    return autocomplete && input
      ? {
        type: _enums.FIELD_TYPE.SELECT,
        label: getLabelText(label),
        required: isFieldRequired(label),
        options: getAutocompleteOptions(autocomplete),
        $input: input,
        $label: label
      }
      : null
  },
  getGenderRaceRules = labelElement => {
    let labelText = getLabelText(labelElement);
    if (labelText !== "Gender, Race and Ethnicity (definitions)".trim()) return null;
    let autocompletes = Array.from(labelElement.nextElementSibling?.querySelectorAll("spl-autocomplete") || []),
      controlLabels = ["Gender", "Race/Ethnicity"],
      controls = autocompletes.slice(0, controlLabels.length)
        .flatMap((autocomplete, index) => {
          let input = getAutocompleteInput(autocomplete);
          return input ? [{ input: input, container: autocomplete, label: controlLabels[index] }] : []
        });
    return 0 === controls.length
      ? (console.info(
        "[SmartRecruiters][GenderRace] skipped-unmounted-controls",
        { autocompleteCount: autocompletes.length }
      ),
        null)
      : controls.map(({ input: input, container: container, label: label }) => ({
        type: _enums.FIELD_TYPE.SELECT,
        label: label,
        required: false,
        options: getAutocompleteOptions(container),
        $input: input,
        $label: labelElement
      }))
  };
function processEduOrWorkExpAnwser(isEmployment) {
  return getAllExpOrEduContainers(isEmployment)
    .map(container => getSmartRecruitersEditorRule(container, isEmployment))
    .filter(rule => rule.children.length > 0)
}
let SAVED_ENTRY_SELECTORS = {
  education: {
    institution: '[data-test="education-entry-institution"]',
    major: '[data-test="education-entry-major"]',
    degree: '[data-test="education-entry-degree"]',
    from: '[data-test="education-entry-date"]',
    to: '[data-test="education-entry-date"]',
    description: '[data-test="education-entry-description"]'
  },
  employment: {
    title: '[data-test="experience-entry-title"]',
    company: '[data-test="experience-entry-company"]',
    from: '[data-test="experience-entry-date"]',
    to: '[data-test="experience-entry-date"]',
    description: '[data-test="experience-entry-description"]'
  }
};
function normalizeRecordText(value) {
  return "string" == typeof value ? value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase() : ""
}
function normalizeRecordStart(value) {
  if ("string" != typeof value) return "";
  let start = value.trim().split(/\s+-\s+|\s*[\u2013\u2014]\s*|\s+to\s+/i)[0];
  if (/^\d{4}$/.test(start)) return start;
  let normalizedDate = (0, _answer.normalizeSmartRecruitersDate)(start);
  return /^\d{4}-(?:0[1-9]|1[0-2])-\d{2}$/.test(normalizedDate) ? normalizedDate.slice(0, 7) : ""
}
function getMissingSmartRecruitersRecords(isEmployment, records) {
  if (!document.querySelector(isEmployment ? "oc-experience" : "oc-education")) return null;
  let keyFields = isEmployment ? ["Title", "Company"] : ["Institution"],
    savedSelectors = isEmployment ? SAVED_ENTRY_SELECTORS.employment : SAVED_ENTRY_SELECTORS.education,
    buildRecordKey = record => ({
      fields: keyFields.map(field => Array.from(new Set([
        normalizeRecordText(record[field]),
        normalizeRecordText("Institution" === field
          ? (0,
            _educationOperation.getSmartRecruitersInstitutionOriginalAnswer)(record)
          : "Company" === field ? record.rawCompany : "")
      ].filter(Boolean)))),
      start: normalizeRecordStart(record.From || record.Start)
    }),
    existingEntries = getAllExpOrEduContainers(isEmployment)
      .map(container => {
        let{ children: children } = getSmartRecruitersEditorRule(container, isEmployment),
          readFieldValue = fieldLabel => {
            let savedSelector = savedSelectors[normalizeLabelKey(fieldLabel)],
              childRule = children.find(child => child.label === fieldLabel);
            return childRule?.type === _enums.FIELD_TYPE.TEXT
              ? childRule.$input.value
              : savedSelector ? container.querySelector(savedSelector)?.textContent : ""
          };
        return {
          ...buildRecordKey(Object.fromEntries([...keyFields, "From"].map(field => [field, readFieldValue(field)]))),
          saved: 0 === children.length
        }
      });
  if (existingEntries.some(entry => !entry.fields.every(values => values.length))) return { missing: [], incomplete: records.length > 0 };
  let missing = [], incomplete = false;
  for (let record of records) {
    let recordKey = buildRecordKey(record);
    if (!recordKey.fields.every(values => values.length)) {
      incomplete = true;
      continue
    }
    let matchedEntries = existingEntries.filter(entry => recordKey.fields.every((values, index) => values.some(value => entry.fields[index].includes(value)))
      && (!recordKey.start
        || !entry.start
        || recordKey.start.startsWith(entry.start)
        || entry.start.startsWith(recordKey.start)));
    if (matchedEntries.length > 0) {
      (matchedEntries.length > 1
          || matchedEntries.some(({ start: start, saved: saved }) => !saved || !start || !recordKey.start || start !== recordKey.start))
        && (incomplete = true);
      continue
    }
    missing.push(record),
      existingEntries.push({ ...recordKey, saved: true })
  }
  return { missing: missing, incomplete: incomplete }
}
function normalizeLabelKey(value) {
  return String(value || "").replace(/[^a-z0-9]+/gi, " ").trim().toLowerCase()
}
function getSavedSmartRecruitersSectionFocusRules(isEmployment, rules) {
  let containers = getAllExpOrEduContainers(isEmployment),
    ruleContainers = rules.map(rule => rule.$input),
    titleSelector = isEmployment ? SAVED_ENTRY_SELECTORS.employment.title : SAVED_ENTRY_SELECTORS.education.institution;
  if (!ruleContainers.every(container => container
    && containers.includes(container)
    && container.querySelector(titleSelector)
    && 0 === getSmartRecruitersEditorRule(container, isEmployment).children.length))
    return null;
  let savedSelectors = isEmployment ? SAVED_ENTRY_SELECTORS.employment : SAVED_ENTRY_SELECTORS.education;
  return rules.map((rule, index) => {
    let container = ruleContainers[index],
      children = ("children" in rule ? rule.children : []).map(child => {
        let labelKey = normalizeLabelKey(child.label),
          selector = savedSelectors[labelKey],
          savedField = selector ? container.querySelector(selector) : null,
          target = savedField || container;
        return {
          type: child.type,
          label: child.label,
          required: child.required,
          options: "options" in child ? child.options : [],
          $input: target,
          $label: target
        }
      });
    return {
      type: rule.type,
      label: rule.label,
      required: rule.required,
      options: "options" in rule ? rule.options : [],
      $input: container,
      $label: container,
      children: children
    }
  })
}
let isFieldRequired = label => {
    let fieldHost = closestAcrossShadow(
      label,
      "spl-autocomplete,spl-input,spl-number-field,spl-textarea,spl-multiselect-autocomplete,spl-checkbox,spl-radio-group,spl-phone-field,spl-date-picker"
    );
    if (fieldHost?.hasAttribute("required") || fieldHost?.getAttribute("aria-required") === "true") return true;
    let requiredMark = null;
    return (requiredMark = label.querySelector("span[aria-hidden='true']"))
      || (requiredMark = label.parentElement?.shadowRoot?.querySelector("span[aria-hidden='true']")),
      !!requiredMark
  },
  getLabelText = label => {
    let text = label.textContent?.replace(/\s*\*\s*/g, "").trim() || "";
    if (text) return text;
    let host = label.getRootNode()?.host,
      labelContent = host?.querySelector(':is(span, div)[slot*="label-content"]');
    return labelContent?.textContent?.trim() || ""
  },
  getTextInput = label => {
    let input = null,
      container = null,
      formFieldLabel = label.closest("label[class*=c-spl-form-field-label]");
    return (formFieldLabel && (container = formFieldLabel.nextElementSibling),
      container
        && (input = container.querySelector('input[type="text"], input[type="email"], input[type="tel"], input[type="number"], textarea')),
      (container = closestAcrossShadow(
          label,
          'spl-input[type="text"], spl-input[type="number"], spl-number-field, spl-textarea'
        ))
        && !(input = container.shadowRoot?.querySelector('input[class*="c-spl-input"], input[type="text"], input[role="combobox"], textarea[class*="c-spl-textarea"], textarea'))
        && (input = container.shadowRoot?.querySelector('spl-input[type="number"]')?.shadowRoot?.querySelector('input[class*="c-spl-input"]')),
      input)
      ? input
      : null
  };
function getAllExpOrEduContainers(isEmployment) {
  let sectionTag = isEmployment ? "oc-experience" : "oc-education",
    entryTag = isEmployment ? "oc-experience-entry" : "oc-education-entry";
  return Array.from(document.querySelector(sectionTag)?.querySelectorAll(entryTag) ?? [])
}
let getMultiSelectRule = label => {
  let multiselect = closestAcrossShadow(label, "spl-multiselect-autocomplete"),
    input = multiselect?.shadowRoot?.querySelector("input[role='combobox']");
  return multiselect && input
    ? {
      type: _enums.FIELD_TYPE.MULTI_SELECT,
      label: getLabelText(label),
      required: isFieldRequired(label),
      options: getAutocompleteOptions(multiselect),
      $input: input,
      $label: label
    }
    : null
};
async function getFormSnapshot() {
  let snapshot = {},
    fieldContainers = (0, _xpath.getOrderedNodesSafe)('//div[contains(@class, "field-")]');
  for (let fieldContainer of fieldContainers) {
    let labelNode = (0, _xpath.getFirstOrderedNodeSafe)('.//label[contains(@id, "_label")]', fieldContainer),
      legendNode = (0, _xpath.getFirstOrderedNodeSafe)('.//legend[contains(@id, "_legend")]', fieldContainer),
      labelText = "";
    if (labelNode
      ? labelText = (labelNode.textContent || "").trim()
      : legendNode && (labelText = (legendNode.textContent || "").trim()),
      !labelText) continue;
    let phoneSnapshot = getPhoneSnapshot(labelNode ?? legendNode);
    if (phoneSnapshot) {
      Object.assign(snapshot, phoneSnapshot);
      continue
    }
    if ("country" === labelText.toLowerCase().trim()) continue;
    let textInput = (0, _xpath.getFirstOrderedNodeSafe)(
      './/input[@data-test-id][not(@type="hidden")] | .//input[@type="text"] | .//input[@type="email"] | .//input[@type="tel"] | .//textarea',
      fieldContainer
    );
    if (textInput && "file" !== textInput.type) {
      snapshot[labelText] = textInput.value;
      continue
    }
    let combobox = (0, _xpath.getFirstOrderedNodeSafe)('.//input[@role="combobox"]', fieldContainer);
    if (combobox) {
      let comboboxValue = combobox.value || combobox.parentElement?.textContent?.trim() || "";
      snapshot[labelText] = comboboxValue;
      continue
    }
    let checkboxes = (0, _xpath.getOrderedNodesSafe)('.//input[@type="checkbox"]', fieldContainer);
    if (checkboxes.length > 0) {
      let checkedLabels = checkboxes.filter(checkbox => checkbox.checked)
        .map(checkbox => {
          let label = checkbox.closest("label");
          return label && label.textContent?.trim() || checkbox.value
        });
      snapshot[labelText] = checkedLabels;
      continue
    }
    let radios = (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"]', fieldContainer);
    if (radios.length > 0) {
      let checkedRadio = radios.find(radio => radio.checked);
      if (checkedRadio) {
        let radioLabel = (0, _xpath.getFirstOrderedNodeSafe)(`//label[@for="${checkedRadio.id}"]`);
        snapshot[labelText] = radioLabel?.textContent?.trim() || checkedRadio.value || "";
        continue
      }
    }
  }
  return snapshot
}
