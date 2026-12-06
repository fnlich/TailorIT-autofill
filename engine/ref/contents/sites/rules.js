var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "prepareEightfoldAnswerRequestRules",
    () => prepareEightfoldAnswerRequestRules
  ),
  parcelHelpers.export(
    exports,
    "filterAlreadyCommittedEightfoldRules",
    () => filterAlreadyCommittedEightfoldRules
  ),
  parcelHelpers.export(exports, "getComboboxOptionsAsync", () => getComboboxOptionsAsync),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(
    exports,
    "getEightfoldFieldRadioInputs",
    () => getEightfoldFieldRadioInputs
  ),
  parcelHelpers.export(
    exports,
    "isEightfoldPreferredNameOptInLabel",
    () => isEightfoldPreferredNameOptInLabel
  ),
  parcelHelpers.export(
    exports,
    "hasEightfoldPreferredNameFields",
    () => hasEightfoldPreferredNameFields
  ),
  parcelHelpers.export(
    exports,
    "hasEightfoldPhoneDependentFields",
    () => hasEightfoldPhoneDependentFields
  ),
  parcelHelpers.export(
    exports,
    "getEightfoldLiveTextInputByLabel",
    () => getEightfoldLiveTextInputByLabel
  ),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(
    exports,
    "getDataPrivacyAgreementButton",
    () => getDataPrivacyAgreementButton
  );
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _conditional = require("./conditional"),
  _dependentContext = require("./dependent-context"),
  _operations = require("./operations");
function prepareEightfoldAnswerRequestRules(rules) {
  return rules.map(rule => {
    (0, _conditional.refreshEightfoldConditionalContext)(rule);
    let preparedRule = (0, _dependentContext.prepareEightfoldDependentContext)(rule),
      normalizedLabel = (0, _operations.normalizeEightfoldFieldLabel)(preparedRule.label);
    if ("number" !== normalizedLabel && "phone number" !== normalizedLabel && "phone phone number" !== normalizedLabel) return preparedRule;
    let input = preparedRule.$input,
      inputType = "function" == typeof input?.getAttribute ? input.getAttribute("type") : input?.type;
    return "string" != typeof inputType || "number" !== inputType.toLowerCase()
      ? preparedRule
      : {
        ...preparedRule,
        $input: {
          type: "text",
          getAttribute: attributeName => "type" === attributeName.toLowerCase() ? "text" : input.getAttribute?.(attributeName)
        }
      }
  })
}
function hasNonEmptyValue(value) {
  return "string" == typeof value
    ? "" !== value.trim()
    : !!Array.isArray(value) && value.some(item => "string" == typeof item && "" !== item.trim())
}
function filterAlreadyCommittedEightfoldRules(rules, committedLabels, formSnapshot) {
  let committedLabelSet = new Set(committedLabels.map(_operations.normalizeEightfoldFieldLabel).filter(Boolean));
  if (0 === committedLabelSet.size) return rules;
  let snapshotByLabel = new Map(Object.entries(formSnapshot)
    .map(([label, value]) => [(0, _operations.normalizeEightfoldFieldLabel)(label), value]));
  return rules.filter(rule => {
    let normalizedLabel = (0, _operations.normalizeEightfoldFieldLabel)(rule.label);
    return !committedLabelSet.has(normalizedLabel) || !hasNonEmptyValue(snapshotByLabel.get(normalizedLabel))
  })
}
function getComboboxOptions(combobox) {
  let options = [];
  try {
    let listboxId = combobox.getAttribute("aria-controls"),
      listbox = null;
    if (listboxId && (listbox = document.getElementById(listboxId)),
      !listbox) {
      let selectWrapper = combobox.closest('[class*="select-wrapper"]');
      selectWrapper && (listbox = selectWrapper.querySelector('[role="listbox"]'))
    }
    if (!listbox) {
      let openDropdowns = document.querySelectorAll('[class*="dropdown-wrapper"][class*="open"], [class*="dropdown-overlay"][class*="open"]');
      for (let dropdown of Array.from(openDropdowns)) {
        let dropdownListbox = dropdown.querySelector('[role="listbox"]');
        if (dropdownListbox) {
          let dropdownListboxId = dropdownListbox.id;
          if (dropdownListboxId && dropdownListboxId === listboxId) {
            listbox = dropdownListbox;
            break
          }
        }
      }
    }
    if (listbox) {
      let optionElements = Array.from(listbox.querySelectorAll('[role="option"]'));
      for (let optionElement of optionElements) {
        let optionText = getOptionText(optionElement);
        optionText && options.push(optionText)
      }
    }
  } catch (error) {}
  return dedupeOptions(options)
}
async function getComboboxOptionsAsync(combobox) {
  return await openAndCollectComboboxOptions(combobox)
}
function getOptionText(optionElement) {
  let labelSpan = (0, _xpath.getFirstOrderedNodeSafe)('.//span[contains(@class, "label")]', optionElement);
  return labelSpan?.textContent?.trim()
    || optionElement.getAttribute("title")?.trim()
    || optionElement.textContent?.trim()
    || ""
}
function dedupeOptions(options) {
  let seenKeys = new Set, uniqueOptions = [];
  for (let option of options) {
    let normalizedOption = option.replace(/\s+/g, " ").trim(),
      optionKey = normalizedOption.toLowerCase();
    !normalizedOption || seenKeys.has(optionKey) || (seenKeys.add(optionKey), uniqueOptions.push(normalizedOption))
  }
  return uniqueOptions
}
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}
async function openAndCollectComboboxOptions(combobox) {
  let options = getComboboxOptions(combobox);
  if (options.length > 0) return options;
  try {
    combobox.focus(),
      "undefined" != typeof MouseEvent
        && (combobox.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, composed: true })),
          combobox.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, composed: true }))),
      combobox.click();
    for (let attempt = 0; attempt < 8 && (await sleep(100),
      !((options = getComboboxOptions(combobox)).length > 0)); attempt++)
      ;
    if (0 === options.length) {
      let toggleButton = combobox.parentElement?.querySelector('button[role="presentation"], button[aria-hidden="true"], button');
      toggleButton?.click();
      for (let retryAttempt = 0; retryAttempt < 8 && (await sleep(100),
        !((options = getComboboxOptions(combobox)).length > 0)); retryAttempt++)
        ;
    }
  } catch {} finally {
    "undefined" != typeof KeyboardEvent
      && combobox.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true })),
      combobox.blur()
  }
  return options
}
function hasRequiredClass(element) {
  return !!element
    && Array.from(element.classList)
      .some(className => "required" === className || /^required-[A-Za-z0-9_-]+$/.test(className))
}
function hasRequiredAttribute(element) {
  return !!element && element.hasAttribute("required")
}
function hasRequiredDescendant(container) {
  if (!container) return false;
  let descendants = Array.from(container.querySelectorAll("*"));
  return descendants.some(descendant => hasRequiredClass(descendant) || hasRequiredAttribute(descendant))
}
function isFieldRequired(field, labelNode, legendNode) {
  let hasRequiredMarkerClass = hasRequiredClass(field) || hasRequiredClass(labelNode) || hasRequiredClass(legendNode),
    hasRequiredAttr = hasRequiredAttribute(field)
      || hasRequiredAttribute(labelNode)
      || hasRequiredAttribute(legendNode)
      || !!(0, _xpath.getFirstOrderedNodeSafe)(".//*[@required]", field),
    hasRequiredChild = hasRequiredDescendant(labelNode) || hasRequiredDescendant(legendNode);
  return hasRequiredMarkerClass || hasRequiredAttr || hasRequiredChild
}
async function extractRules(options = {}) {
  let fieldNodes = (0, _xpath.getOrderedNodesSafe)('//div[contains(@class, "field-")]');
  return 0 === fieldNodes.length ? await extractApplyItemRules(options) : await extractRulesFromFields(fieldNodes, options)
}
async function extractRulesFromFields(fieldNodes, options) {
  let entries = [];
  for (let i = 0; i < fieldNodes.length; i++) {
    let field = fieldNodes[i];
    if ((0, _conditional.isEightfoldElementAvailable)(field))
      try {
        let result = await extractFieldRule(field, options),
          fieldRules = Array.isArray(result) ? result : result ? [result] : [];
        for (let rule of fieldRules) entries.push({ rule: rule, field: field })
      } catch (error) {}
  }
  return (0, _conditional.addEightfoldConditionalContexts)(entries)
}
function getApplyItems() {
  let applyForm = document.getElementById("careers-apply-form") || document.querySelector("#careers-apply-form");
  return applyForm
    ? Array.from(applyForm.querySelectorAll(".apply-item"))
      .filter(applyItem => (0, _conditional.isEightfoldElementAvailable)(applyItem) && getApplyItemInputs(applyItem).length > 0)
    : []
}
function isOwnedByField(node, field) {
  for (let ancestor = node.parentElement; ancestor && ancestor !== field; ancestor = ancestor.parentElement) {
    let classNames = String(ancestor.className || "").split(/\s+/);
    if (classNames.some(className => className.startsWith("field-") || "apply-item" === className)) return false
  }
  return true
}
function getOwnedNodes(xpath, field) {
  return (0, _xpath.getOrderedNodesSafe)(xpath, field).filter(node => isOwnedByField(node, field))
}
function getFirstOwnedNode(xpath, field) {
  return field ? getOwnedNodes(xpath, field)[0] || null : (0, _xpath.getFirstOrderedNodeSafe)(xpath)
}
function getEightfoldFieldRadioInputs(field) {
  return field ? getOwnedNodes('.//input[@type="radio"]', field) : []
}
function getApplyItemInputs(applyItem) {
  return Array.from(applyItem.querySelectorAll('input, textarea, select, [role="checkbox"]'))
    .filter(input => {
      if (!isOwnedByField(input, applyItem)) return false;
      if ("TEXTAREA" === input.tagName || "SELECT" === input.tagName || "checkbox" === input.getAttribute("role"))
        return true;
      if ("INPUT" !== input.tagName) return false;
      let inputType = (input.getAttribute("type") || "text").toLowerCase();
      return !["file", "button", "submit"].includes(inputType)
    })
}
function getApplyItemLabel(applyItem) {
  if ("FIELDSET" === applyItem.tagName) {
    let legend = applyItem.querySelector("legend");
    if (legend) return legend
  }
  return applyItem.querySelector(".apply-form-item-question-label")
    || applyItem.querySelector("label")
    || applyItem.querySelector(".question-label")
    || applyItem.querySelector("legend")
}
function cleanLabelText(text) {
  return text.replace(/\s*\*\s*$/, "").replace(/\s+/g, " ").trim()
}
function normalizeLabelKey(label) {
  return cleanLabelText(label).replace(/[:*]/g, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function getNameSectionFromHeading(headingText) {
  let normalizedText = normalizeLabelKey(headingText);
  return "legal name" === normalizedText
    ? "Legal Name"
    : "preferred name" === normalizedText ? "Preferred Name" : "phone" === normalizedText ? "Phone" : null
}
function isNameSubfieldLabel(label) {
  let normalizedLabel = normalizeLabelKey(label);
  return "first name" === normalizedLabel || "last name" === normalizedLabel || "last" === normalizedLabel
}
function isLastNameLabel(label) {
  let normalizedLabel = normalizeLabelKey(label);
  return "last name" === normalizedLabel || "last" === normalizedLabel
}
function isHeadingElement(element) {
  let tagName = element.tagName?.toUpperCase() || "";
  return /^H[1-6]$/.test(tagName) || element.getAttribute?.("role") === "heading"
}
function collectElementsInOrder(element, elements) {
  for (let child of (elements.push(element), Array.from(element.children)))
    collectElementsInOrder(child, elements)
}
function getPrecedingNameSection(field) {
  let formRoot = field;
  for (; formRoot.parentElement && "FORM" !== (formRoot = formRoot.parentElement).tagName && "careers-apply-form" !== formRoot.id;)
    ;
  let orderedElements = [];
  collectElementsInOrder(formRoot, orderedElements);
  let fieldIndex = orderedElements.indexOf(field);
  if (-1 === fieldIndex) return null;
  for (let i = fieldIndex - 1; i >= 0; i--) {
    let element = orderedElements[i];
    if (isHeadingElement(element)) return getNameSectionFromHeading(element.textContent || "")
  }
  return null
}
function getNameSectionFromInputs(field) {
  let inputs = [
      ...(0, _xpath.getOrderedNodesSafe)(".//input", field),
      ...(0, _xpath.getOrderedNodesSafe)(".//textarea", field),
      ...(0, _xpath.getOrderedNodesSafe)(".//select", field)
    ],
    identityText = inputs.map(getInputIdentityText).join(" "),
    normalizedIdentity = identityText.replace(/[^a-z0-9]+/g, " ");
  return /\bpreferred\b/.test(normalizedIdentity)
    ? "Preferred Name"
    : /\blegal\b/.test(normalizedIdentity) ? "Legal Name" : null
}
function shouldQualifyLabel(section, label) {
  let normalizedLabel = normalizeLabelKey(label);
  return "Phone" === section
    ? "phone" !== normalizedLabel
    : "Legal Name" === section
      ? isNameSubfieldLabel(label) || "i have a preferred name" === normalizedLabel
      : isNameSubfieldLabel(label)
}
function getSectionQualifiedLabel(field, label) {
  let section = getPrecedingNameSection(field) || getNameSectionFromInputs(field);
  return section && shouldQualifyLabel(section, label) ? `${section}: ${cleanLabelText(label)}` : label
}
function disambiguateFieldLabel(field, label) {
  let normalizedLabel = normalizeLabelKey(label);
  if (!normalizedLabel) return label;
  let allFields = (0, _xpath.getOrderedNodesSafe)('//div[contains(@class, "field-")]'),
    sameLabelFields = allFields.filter(otherField => normalizeLabelKey(getFieldLabelText(otherField)) === normalizedLabel);
  if (sameLabelFields.length < 2) return label;
  let qualifiedLabel = getSectionQualifiedLabel(field, label);
  if (qualifiedLabel === label) return label;
  let normalizedQualifiedLabel = normalizeLabelKey(qualifiedLabel),
    matchCount = sameLabelFields.filter(sameLabelField => normalizeLabelKey(getSectionQualifiedLabel(sameLabelField, getFieldLabelText(sameLabelField))) === normalizedQualifiedLabel).length;
  return 1 === matchCount ? qualifiedLabel : label
}
function isEightfoldPreferredNameOptInLabel(label) {
  let normalizedLabel = (0, _operations.normalizeEightfoldFieldLabel)(label);
  return "i have a preferred name" === normalizedLabel || "legal name i have a preferred name" === normalizedLabel
}
function hasEightfoldPreferredNameFields() {
  let liveLabels = getLiveFieldLabels();
  return liveLabels.has("preferred name first name")
    && (liveLabels.has("preferred name last name") || liveLabels.has("preferred name last"))
}
function getLiveFieldLabels() {
  let fields = (0, _xpath.getOrderedNodesSafe)('//div[contains(@class, "field-")]');
  return new Set(fields.map(field => (0, _operations.normalizeEightfoldFieldLabel)(disambiguateFieldLabel(field, getFieldLabelText(field)))))
}
function hasEightfoldPhoneDependentFields() {
  let liveLabels = getLiveFieldLabels();
  return liveLabels.has("phone device type") && liveLabels.has("phone number")
}
function findPhoneInputs(field) {
  let inputs = (0, _xpath.getOrderedNodesSafe)(".//input", field),
    getInputIdentity = input => {
      let inputId = input.id || "",
        testId = input.getAttribute("data-test-id") || "",
        placeholder = input.getAttribute("placeholder") || "";
      return`${inputId} ${testId} ${placeholder} ${input.getAttribute("aria-label") || ""} ${input.getAttribute("autocomplete") || ""}`.toLowerCase()
        .replace(
          /\s+/g,
          " "
        )
    },
    isHiddenInput = input => {
      if ("hidden" === (input.getAttribute("type") || "").toLowerCase()) return true;
      for (let node = input; node; node = node.parentElement) {
        if (node.hidden || node.hasAttribute("hidden")) return true;
        let computedStyle = "undefined" != typeof window && window.getComputedStyle ? window.getComputedStyle(node) : null;
        if (computedStyle?.display === "none" || computedStyle?.visibility === "hidden") return true;
        if (node === field) break
      }
      return false
    },
    getParentFieldset = input => {
      for (let ancestor = input.parentElement; ancestor; ancestor = ancestor.parentElement) {
        if ("FIELDSET" === ancestor.tagName) return ancestor;
        if (ancestor === field) break
      }
      return null
    },
    isCountryCodeCombobox = input => {
      if (isHiddenInput(input) || "combobox" !== input.getAttribute("role")) return false;
      let identity = getInputIdentity(input),
        compactIdentity = identity.replace(/[^a-z0-9]+/g, "");
      return identity.includes("country-code")
        || identity.includes("country code")
        || identity.includes("phone-code")
        || identity.includes("phone code")
        || compactIdentity.includes("countrycode")
    },
    isPhoneNumberInput = input => {
      let role = input.getAttribute("role"),
        inputType = (input.getAttribute("type") || "text").toLowerCase(),
        inputId = input.id || "",
        testId = input.getAttribute("data-test-id") || "",
        placeholder = input.getAttribute("placeholder") || "",
        identity = getInputIdentity(input);
      return !isHiddenInput(input)
        && ("textbox" === role || "spinbutton" === role || !role)
        && ("text" === inputType || "number" === inputType || "tel" === inputType)
        && ("tel" === inputType
          || /^tel(?:-|$)/i.test(input.getAttribute("autocomplete") || "")
          || inputId.toLowerCase().includes("phone")
          || testId.toLowerCase().includes("phone")
          || placeholder.toLowerCase().includes("phone"))
        && !identity.includes("country-code")
        && !identity.includes("country code")
    },
    countryCodeInputs = inputs.filter(isCountryCodeCombobox);
  if (1 !== countryCodeInputs.length) return { phoneCodeInput: null, phoneInput: null };
  let phoneCodeInput = countryCodeInputs[0],
    phoneCodeFieldset = getParentFieldset(phoneCodeInput),
    phoneCandidates = inputs.filter(candidate => isPhoneNumberInput(candidate) && getParentFieldset(candidate) === phoneCodeFieldset),
    normalizeIdentifier = identifier => identifier.toLowerCase().replace(/[^a-z0-9]/g, ""),
    phoneIdPrefixes = [phoneCodeInput.id, phoneCodeInput.getAttribute("data-test-id") || ""]
      .map(normalizeIdentifier)
      .filter(identifier => /(?:countrycode|phonecode)(?:picker|select|input)?$/.test(identifier))
      .map(identifier => identifier.replace(/(?:countrycode|phonecode)(?:picker|select|input)?$/, ""))
      .filter(Boolean),
    prefixMatchedInputs = phoneCandidates.filter(candidate => [candidate.id, candidate.getAttribute("data-test-id") || ""].some(identifier => phoneIdPrefixes.includes(normalizeIdentifier(identifier)))),
    phoneInput = 1 === prefixMatchedInputs.length
      ? prefixMatchedInputs[0]
      : 0 === prefixMatchedInputs.length && 1 === phoneCandidates.length ? phoneCandidates[0] : null;
  return { phoneCodeInput: phoneCodeInput, phoneInput: phoneInput }
}
function getPhoneFieldGroup(field, label) {
  let normalizedLabel = (0, _operations.normalizeEightfoldFieldLabel)(label),
    phoneInputs = findPhoneInputs(field);
  return phoneInputs.phoneCodeInput && phoneInputs.phoneInput
    ? {
      ...phoneInputs,
      countryLabel: "phone" === normalizedLabel ? "Country Code" : "Phone Country Code",
      numberLabel: "phone" === normalizedLabel ? "Number" : "Phone Number"
    }
    : null
}
function getFieldLabelText(field) {
  let labelNode = (0, _xpath.getFirstOrderedNodeSafe)('.//label[contains(@id, "_label")]', field),
    legendNode = (0, _xpath.getFirstOrderedNodeSafe)('.//legend[contains(@id, "_legend")]', field);
  return (labelNode?.textContent || legendNode?.textContent || "").trim()
}
function getEightfoldLiveTextInputByLabel(label) {
  let normalizedLabel = normalizeLabelKey(label);
  if (!normalizedLabel) return null;
  let fields = (0, _xpath.getOrderedNodesSafe)('//div[contains(@class, "field-")]');
  for (let field of fields) {
    let fieldLabel = normalizeLabelKey(disambiguateFieldLabel(field, getFieldLabelText(field))),
      phoneGroup = getPhoneFieldGroup(field, getFieldLabelText(field));
    if (phoneGroup && normalizedLabel === normalizeLabelKey(phoneGroup.numberLabel)) return phoneGroup.phoneInput;
    if (fieldLabel !== normalizedLabel) continue;
    if (isLinkedInLabel(label)) return findLinkedInInput(field);
    let textInput = findOwnedTextInput(field) || (0, _xpath.getFirstOrderedNodeSafe)(".//textarea", field);
    return ("number" === normalizedLabel || "phone number" === normalizedLabel)
      && console.debug("[Eightfold][Phone] text-input-resolved", {
        requestedLabel: label,
        resolution: "exact-field-label",
        inputIdentity: textInput?.getAttribute("data-test-id") || textInput?.id || ""
      }),
      textInput
  }
  return ("number" === normalizedLabel || "phone number" === normalizedLabel)
    && console.debug("[Eightfold][Phone] text-input-not-found", { requestedLabel: label }),
    null
}
function isApplyItemRequired(applyItem, labelNode) {
  let labelText = labelNode?.textContent || "",
    itemText = `${applyItem.textContent || ""} ${applyItem.innerText || ""}`;
  return labelText.includes("*") || itemText.includes("*")
}
function isPhoneNumberLabel(label) {
  return "phone number" === label.toLowerCase().trim()
}
function isTextLikeInput(element) {
  if ("INPUT" !== element.tagName || "combobox" === element.getAttribute("role")) return false;
  let inputType = (element.getAttribute("type") || "text").toLowerCase();
  return !["hidden", "file", "radio", "checkbox", "button", "submit"].includes(inputType)
}
function normalizeLooseText(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim()
}
function isLinkedInLabel(label) {
  let normalizedLabel = normalizeLooseText(label);
  return normalizedLabel.includes("linkedin")
    && (normalizedLabel.includes("url") || normalizedLabel.includes("profile") || "linkedin" === normalizedLabel)
}
function isFillableTextInput(input) {
  if ("INPUT" !== input.tagName || "combobox" === input.getAttribute("role")) return false;
  let inputType = (input.getAttribute("type") || input.type || "text").toLowerCase();
  if (["hidden", "file", "radio", "checkbox", "button", "submit"].includes(inputType)) return false;
  let role = input.getAttribute("role");
  return "textbox" === role
    || "spinbutton" === role
    || ["text", "number", "email", "tel", "url", "time"].includes(inputType)
    || input.hasAttribute("data-test-id")
}
function getInputIdentityText(input) {
  return [
      input.id,
      input.name,
      input.getAttribute("data-test-id"),
      input.getAttribute("placeholder"),
      input.getAttribute("aria-label")
    ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
}
function findOwnedTextInput(field) {
  let inputs = (0, _xpath.getOrderedNodesSafe)(".//input", field);
  return inputs.find(input => isOwnedByField(input, field) && isFillableTextInput(input)) || null
}
function findLinkedInInput(field) {
  let inputs = (0, _xpath.getOrderedNodesSafe)(".//input", field);
  return inputs.find(input => {
      if (!isFillableTextInput(input)) return false;
      let inputType = (input.getAttribute("type") || input.type || "text").toLowerCase();
      return "url" === inputType || getInputIdentityText(input).includes("linkedin")
    })
    || null
}
async function extractApplyItemRule(applyItem, options = {}) {
  let labelNode = getApplyItemLabel(applyItem),
    label = cleanLabelText(labelNode?.textContent || "");
  if (!label) return null;
  let required = isApplyItemRequired(applyItem, labelNode),
    inputs = getApplyItemInputs(applyItem),
    checkboxes = inputs.filter(input => "INPUT" === input.tagName && "checkbox" === input.getAttribute("type") || "checkbox" === input.getAttribute("role"));
  if (checkboxes.length > 0) {
    let checkboxOptions = checkboxes.map(checkbox => checkbox.getAttribute("aria-label") || checkbox.textContent?.trim() || checkbox.value || "")
      .filter(optionLabel => optionLabel);
    return {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: label,
      required: required,
      options: checkboxOptions,
      $checkboxs: checkboxes,
      $input: checkboxes[0],
      $label: labelNode
    }
  }
  let textarea = inputs.find(input => "TEXTAREA" === input.tagName);
  if (textarea) return {
    type: _enums.FIELD_TYPE.TEXT,
    label: label,
    required: required,
    $input: textarea,
    $label: labelNode
  };
  let textInput = inputs.find(isTextLikeInput);
  if (textInput) return {
    type: _enums.FIELD_TYPE.TEXT,
    label: label,
    required: required,
    $input: textInput,
    $label: labelNode
  };
  if (!isPhoneNumberLabel(label)) {
    let combobox = inputs.find(input => "INPUT" === input.tagName && "combobox" === input.getAttribute("role"));
    if (combobox) {
      let shouldHydrate = options.shouldHydrateSelectOptions?.(label, combobox) ?? true,
        comboboxOptions = shouldHydrate ? await openAndCollectComboboxOptions(combobox) : getComboboxOptions(combobox);
      return {
        type: _enums.FIELD_TYPE.SELECT,
        label: label,
        required: required,
        options: comboboxOptions,
        $input: combobox,
        $label: labelNode
      }
    }
  }
  let selectElement = inputs.find(input => "SELECT" === input.tagName);
  if (selectElement) {
    let selectOptions = Array.from(selectElement.options).map(option => option.textContent?.trim() || option.value);
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: label,
      required: required,
      options: selectOptions.filter(optionText => optionText),
      $input: selectElement,
      $label: labelNode
    }
  }
  return null
}
async function extractApplyItemRules(options) {
  let entries = [], applyItems = getApplyItems();
  for (let applyItem of applyItems) {
    let rule = await extractApplyItemRule(applyItem, options);
    rule && entries.push({ rule: rule, field: applyItem })
  }
  return (0, _conditional.addEightfoldConditionalContexts)(entries)
}
async function extractFieldRule(field, options) {
  let hasInstruction = !!getFirstOwnedNode(
    './/div[contains(@class, "instruction-") or contains(@class, "readMoreWrapper-")]',
    field
  );
  if (hasInstruction && !getFirstOwnedNode(".//input | .//textarea | .//select", field)) return null;
  let labelNode = getFirstOwnedNode('.//label[contains(@id, "_label")]', field),
    legendNode = getFirstOwnedNode('.//legend[contains(@id, "_legend")]', field),
    label = "";
  if (labelNode ? label = (labelNode.textContent || "").trim() : legendNode && (label = (legendNode.textContent || "").trim()),
    !label) return null;
  let rawLabel = label;
  label = disambiguateFieldLabel(field, rawLabel);
  let isCountryField = (0, _operations.isEightfoldCountryLabel)(label),
    required = isFieldRequired(field, labelNode, legendNode) || isLastNameLabel(rawLabel),
    phoneGroup = getPhoneFieldGroup(field, label);
  if (phoneGroup) {
    let{
        phoneCodeInput: phoneCodeInput,
        phoneInput: phoneInput,
        countryLabel: countryLabel,
        numberLabel: numberLabel
      } = phoneGroup,
      phoneRules = [];
    if (phoneCodeInput) {
      let shouldHydrateCountry = options.shouldHydrateSelectOptions?.(countryLabel, phoneCodeInput) ?? true,
        countryOptions = shouldHydrateCountry ? await openAndCollectComboboxOptions(phoneCodeInput) : getComboboxOptions(phoneCodeInput);
      phoneRules.push({
        type: _enums.FIELD_TYPE.SELECT,
        label: countryLabel,
        required: required,
        options: countryOptions,
        $input: phoneCodeInput,
        $label: labelNode || legendNode
      })
    }
    return phoneInput
      && phoneRules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: numberLabel,
        required: required,
        $input: phoneInput,
        $label: labelNode || legendNode
      }),
      phoneRules.length > 0 ? phoneRules : null
  }
  if (isCountryField) {
    let countryInput = getFirstOwnedNode(
      './/input[@role="combobox" or @role="textbox" or contains(@data-test-id, "Country")]',
      field
    );
    return countryInput
      ? {
        type: _enums.FIELD_TYPE.SELECT,
        label: label,
        required: required,
        options: [],
        $input: countryInput,
        $label: labelNode || legendNode
      }
      : null
  }
  if (isLinkedInLabel(label)) {
    let linkedInInput = findLinkedInInput(field);
    return linkedInInput
      ? {
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        required: required,
        $input: linkedInInput,
        $label: labelNode || legendNode
      }
      : null
  }
  let combobox = getFirstOwnedNode('.//input[@role="combobox"]', field);
  if (combobox) {
    let isUnfillable = (0, _operations.isMicrosoftEightfoldHost)() && (0, _operations.isUnfillableMicrosoftLabel)(label),
      shouldHydrate = options.shouldHydrateSelectOptions?.(label, combobox) ?? true,
      comboboxOptions = isUnfillable || !shouldHydrate ? [] : await openAndCollectComboboxOptions(combobox);
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: label,
      required: required,
      options: comboboxOptions,
      $input: combobox,
      $label: labelNode || legendNode
    }
  }
  {
    let textInput = findOwnedTextInput(field);
    if (textInput) return {
      type: _enums.FIELD_TYPE.TEXT,
      label: label,
      required: required,
      $input: textInput,
      $label: labelNode || legendNode
    }
  }
  let textarea = getFirstOwnedNode(".//textarea", field);
  if (textarea) return {
    type: _enums.FIELD_TYPE.TEXT,
    label: label,
    required: required,
    $input: textarea,
    $label: labelNode || legendNode
  };
  let checkboxes = getOwnedNodes('.//input[@type="checkbox"]', field);
  if (checkboxes.length > 0) {
    let checkboxLabels = checkboxes.map(checkbox => {
      let checkboxLabel = getFirstOwnedNode(`//label[@for="${checkbox.id}"]`);
      return checkboxLabel?.textContent?.trim() || checkbox.value || ""
    });
    return {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: label,
      required: required,
      options: checkboxLabels.filter(checkboxOption => checkboxOption),
      $checkboxs: checkboxes,
      $input: checkboxes[0],
      $label: labelNode || legendNode
    }
  }
  let radios = getOwnedNodes('.//input[@type="radio"]', field);
  if (radios.length > 0) {
    let radioLabels = radios.map(radio => {
      let radioLabel = getFirstOwnedNode(`//label[@for="${radio.id}"]`);
      return radioLabel?.textContent?.trim() || radio.value || ""
    });
    return {
      type: _enums.FIELD_TYPE.RADIOGROUP,
      label: label,
      required: required,
      options: radioLabels.filter(radioOption => radioOption),
      $radioParent: field,
      $input: radios[0],
      $label: labelNode || legendNode
    }
  }
  let selectElement = getFirstOwnedNode(".//select", field);
  if (selectElement) {
    let selectOptions = Array.from(selectElement.options).map(option => option.textContent?.trim() || option.value);
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: label,
      required: required,
      options: selectOptions.filter(optionText => optionText),
      $input: selectElement,
      $label: labelNode || legendNode
    }
  }
  return null
}
async function getFormSnapshot() {
  let snapshot = {},
    fields = (0, _xpath.getOrderedNodesSafe)('//div[contains(@class, "field-")]');
  if (0 === fields.length) return await getApplyItemFormSnapshot();
  for (let field of fields) {
    if (!(0, _conditional.isEightfoldElementAvailable)(field)) continue;
    let labelNode = getFirstOwnedNode('.//label[contains(@id, "_label")]', field),
      legendNode = getFirstOwnedNode('.//legend[contains(@id, "_legend")]', field),
      label = "";
    if (labelNode ? label = (labelNode.textContent || "").trim() : legendNode && (label = (legendNode.textContent || "").trim()),
      !label) continue;
    label = disambiguateFieldLabel(field, label);
    let phoneGroup = getPhoneFieldGroup(field, label);
    if (phoneGroup) {
      let{
        phoneCodeInput: phoneCodeInput,
        phoneInput: phoneInput,
        countryLabel: countryLabel,
        numberLabel: numberLabel
      } = phoneGroup;
      if (phoneCodeInput && (snapshot[countryLabel] = phoneCodeInput.value || ""),
        phoneInput && (snapshot[numberLabel] = phoneInput.value || ""),
        phoneCodeInput || phoneInput) continue
    }
    if (isLinkedInLabel(label)) {
      let linkedInInput = findLinkedInInput(field);
      linkedInInput && (snapshot[label] = linkedInInput.value);
      continue
    }
    let combobox = getFirstOwnedNode('.//input[@role="combobox"]', field);
    if (combobox) {
      let comboboxValue = combobox.value || combobox.parentElement?.textContent?.trim() || "";
      snapshot[label] = comboboxValue;
      continue
    }
    let textInput = findOwnedTextInput(field);
    if (textInput) {
      snapshot[label] = textInput.value;
      continue
    }
    let textarea = getFirstOwnedNode(".//textarea", field);
    if (textarea) {
      snapshot[label] = textarea.value;
      continue
    }
    let checkboxes = getOwnedNodes('.//input[@type="checkbox"]', field);
    if (checkboxes.length > 0) {
      let checkedValues = checkboxes.filter(checkbox => checkbox.checked)
        .map(checkedCheckbox => {
          let wrappingLabel = checkedCheckbox.closest("label");
          return wrappingLabel && wrappingLabel.textContent?.trim() || checkedCheckbox.value
        });
      snapshot[label] = checkedValues;
      continue
    }
    let radios = getOwnedNodes('.//input[@type="radio"]', field);
    if (radios.length > 0) {
      let checkedRadio = radios.find(radio => radio.checked);
      if (checkedRadio) {
        let radioLabel = getFirstOwnedNode(`//label[@for="${checkedRadio.id}"]`);
        snapshot[label] = radioLabel?.textContent?.trim() || checkedRadio.value || "";
        continue
      }
    }
  }
  return snapshot
}
async function getApplyItemFormSnapshot() {
  let snapshot = {}, applyItems = getApplyItems();
  for (let applyItem of applyItems) {
    let rule = await extractApplyItemRule(applyItem);
    if (!rule) continue;
    if (rule.type === _enums.FIELD_TYPE.CHECKBOX) {
      snapshot[rule.label] = (rule.$checkboxs || [])
        .filter(checkbox => {
          let checkboxInput = checkbox,
            className = checkbox.getAttribute("class") || "";
          return checkboxInput.checked || className.includes("fa-check") || className.includes("checked")
        })
        .map(checkedCheckbox => checkedCheckbox.getAttribute("aria-label") || checkedCheckbox.textContent?.trim() || checkedCheckbox.value || "")
        .filter(checkedLabel => checkedLabel);
      continue
    }
    let input = rule.$input;
    if (input) {
      if (rule.type === _enums.FIELD_TYPE.SELECT && "SELECT" === input.tagName) {
        let selectedOption = input.selectedOptions?.[0];
        snapshot[rule.label] = selectedOption?.textContent?.trim() || input.value || "";
        continue
      }
      snapshot[rule.label] = input.value || input.textContent?.trim() || ""
    }
  }
  return snapshot
}
function getDataPrivacyAgreementButton() {
  let confirmButton = document.querySelector('#confirmUploadResume[data-test-id="confirm-upload-resume"]');
  return confirmButton
}
