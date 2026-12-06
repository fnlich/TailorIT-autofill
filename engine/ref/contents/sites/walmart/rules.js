var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "normalizeWalmartQuestionLabel",
    () => normalizeWalmartQuestionLabel
  ),
  parcelHelpers.export(exports, "getWalmartWotcConsentLabel", () => getWalmartWotcConsentLabel),
  parcelHelpers.export(
    exports,
    "hasWalmartRequiredMarkerForLabel",
    () => hasWalmartRequiredMarkerForLabel
  ),
  parcelHelpers.export(exports, "isWalmartQuestionLabel", () => isWalmartQuestionLabel),
  parcelHelpers.export(
    exports,
    "isWalmartApplicationStepText",
    () => isWalmartApplicationStepText
  ),
  parcelHelpers.export(exports, "getWalmartFormRoots", () => getWalmartFormRoots),
  parcelHelpers.export(exports, "extractRulesFromRoot", () => extractRulesFromRoot),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(
    exports,
    "getWalmartComboQuestionRules",
    () => getWalmartComboQuestionRules
  ),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums");
let FORM_ROOT_SELECTOR = 'form, main, [role="main"], [data-testid*="application" i], [data-testid*="apply" i], [data-testid*="step" i], [class*="application" i], [class*="apply" i], [class*="step" i], [id*="application" i], [id*="apply" i]',
  FIELD_SELECTOR = 'input:not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="reset"]), textarea, select, [role="combobox"], [aria-haspopup="listbox"], [aria-haspopup="menu"], button[aria-expanded][type="button"]',
  EXCLUDED_CONTAINER_SELECTOR = '[role="search"], [role="navigation"], header, nav, footer, #tailorit-helper-id, #tailorit-helper-plugin',
  ADDRESS_LABEL_PATTERNS = [/^address line 1$/i, /^address line 2/i, /^city$/i, /^state$/i, /^zip code$/i, /^postal code$/i],
  APPLICATION_SECTION_LABEL_PATTERNS = [
    /^website/i, /^url\b/i, /^work$/i, /work experience/i, /employment history/i, /^education$/i,
    /^languages?$/i
  ],
  APPLICATION_STEP_PATTERNS = [
    /resume/i, /cover letter/i, /application/i, /submit/i, /apply/i, /work and education/i,
    /employment history/i, /work experience/i, /add work experience/i, /add education/i,
    /add language/i, /add languages/i, /military service/i, /wotc/i, /work opportunity tax credit/i,
    /voluntary disclosure/i, /website/i
  ],
  SEARCH_CONTROL_PATTERNS = [
    /search by team/i, /^search$/i, /keyword/i,
    /^(?:career areas|brands|resources|about us|open menu|user account(?: icon)?)$/i
  ],
  NAVIGATION_LABEL_PATTERNS = [
    /^user account icon$/i, /\baccount icon\b/i, /^career areas$/i, /^brands$/i, /^resources$/i,
    /^about us$/i, /^open menu$/i, /^user account$/i, /^military$/i
  ],
  ACTION_BUTTON_LABEL_PATTERNS = [
    /^remove$/i, /^delete$/i, /^add another website$/i, /^add website$/i, /^continue$/i, /^back$/i,
    /^submit$/i
  ],
  FILE_HINT_LABEL_PATTERNS = [
    /^(?:resume(?:\/cv)?|cv|cover letter)?\s*maximum\s+\d+(?:\.\d+)?\s*(?:kb|mb|gb)(?:\b.*)?$/i,
    /^(?:resume(?:\/cv)?|cv|cover letter)\s+(?:file\s+)?(?:max|maximum)\s+\d+(?:\.\d+)?\s*(?:kb|mb|gb)(?:\b.*)?$/i,
    /^(?:resume|resume\/cv|cv)$/i
  ],
  MAX_ANCESTOR_DEPTH = 10,
  MAX_SHORT_LABEL_LENGTH = 260,
  MAX_LABEL_LENGTH = 2e3;
function cssEscape(value) {
  return "undefined" != typeof CSS && "function" == typeof CSS.escape ? CSS.escape(value) : value.replace(/["\\]/g, "\\$&")
}
function normalizeWalmartQuestionLabel(label) {
  let wotcLabel = getWalmartWotcConsentLabel(label);
  return wotcLabel
    || (label ?? "")
      .replace(/[*\uff0a:]/g, "")  // \uff0a = full-width *
      .replace(/\s+/g, " ")
      .replace(
        /\s*\(\s*(?:optional|required)\s*\)\s*$/gi,
        ""
      )
      .replace(
        /\s+\b(?:optional|required)\b\s*$/i,
        ""
      )
      .trim()
}
function normalizeLabel(label) {
  return normalizeWalmartQuestionLabel(label)
}
function collapseWhitespace(text) {
  return (text ?? "").replace(/\s+/g, " ").trim()
}
function getWalmartWotcConsentLabel(text) {
  let normalizedText = collapseWhitespace(text);
  if (!normalizedText
    || !/wotc|work opportunity tax credit|irs form 8850|eta form 9175|please confirm your first and last name/i.test(normalizedText))
    return "";
  let consentMatch = normalizedText.match(/under penalties of perjury,\s*i declare that i gave the above information to the employer on or before the day i was offered a job, and it is, to the best of my knowledge, true, correct, and complete\./i);
  return consentMatch ? collapseWhitespace(consentMatch[0]) : ""
}
function hasWalmartRequiredMarkerForLabel(text, label) {
  let normalizedText = collapseWhitespace(text),
    normalizedLabel = normalizeLabel(label);
  if (!normalizedText || !normalizedLabel) return false;
  let escapedLabel = escapeRegExp(normalizedLabel);
  return RegExp(`^\\s*${escapedLabel}\\s*(?:\\*|\uff0a|\\(\\s*required\\s*\\)|\\brequired\\b)`, "i")  // \uff0a = full-width *
    .test(normalizedText)
}
function getLabelBeforeRequiredMarker(text) {
  let normalizedText = collapseWhitespace(text);
  if (!normalizedText) return "";
  let markerIndex = normalizedText.search(/[*\uff0a]/),  // \uff0a = full-width *
    labelPart = markerIndex >= 0 ? normalizedText.slice(0, markerIndex) : normalizedText;
  return normalizeLabel(labelPart)
}
function normalizeLabelLower(value) {
  return normalizeLabel(value).toLowerCase()
}
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}
function isGeneratedId(value) {
  let label = normalizeLabel(value);
  if (!label || /\s/.test(label)) return false;
  if (/^react-aria-?\d+[a-z0-9-]*$/i.test(label)) return true;
  let compactLabel = label.replace(/[-_]/g, "");
  return compactLabel.length >= 24 && /^[a-f0-9]+$/i.test(compactLabel)
}
function isActionButtonLabel(label) {
  let normalizedLabel = normalizeLabel(label);
  return ACTION_BUTTON_LABEL_PATTERNS.some(pattern => pattern.test(normalizedLabel))
}
function isFileHintLabel(label) {
  let normalizedLabel = normalizeLabel(label);
  return FILE_HINT_LABEL_PATTERNS.some(pattern => pattern.test(normalizedLabel))
}
function isNavigationLabel(label) {
  let normalizedLabel = normalizeLabel(label);
  return NAVIGATION_LABEL_PATTERNS.some(pattern => pattern.test(normalizedLabel))
}
function isWalmartQuestionLabel(label) {
  let normalizedLabel = normalizeLabel(label);
  return normalizedLabel.length > 0
    && normalizedLabel.length <= MAX_LABEL_LENGTH
    && !isGeneratedId(normalizedLabel)
    && !isActionButtonLabel(normalizedLabel)
    && !isNavigationLabel(normalizedLabel)
    && !isFileHintLabel(normalizedLabel)
}
function isShortQuestionLabel(label) {
  let normalizedLabel = normalizeLabel(label);
  return normalizedLabel.length <= MAX_SHORT_LABEL_LENGTH && isWalmartQuestionLabel(normalizedLabel)
}
function isHTMLElement(node) {
  return "undefined" != typeof HTMLElement && node instanceof HTMLElement
}
function getChildNodes(parent) {
  return Array.from(parent.childNodes?.length ? parent.childNodes : parent.children)
}
function findChildContaining(parent, target) {
  return getChildNodes(parent).find(child => child === target || isHTMLElement(child) && child.contains(target)) ?? null
}
function containsOtherField(container, field) {
  return Array.from(container.querySelectorAll(FIELD_SELECTOR)).some(otherField => otherField !== field)
}
function getNodeLabelText(node, field) {
  if (!isHTMLElement(node)) return collapseWhitespace(node.textContent);
  if (!isElementVisible(node) || containsOtherField(node, field)) return "";
  let tagName = node.tagName,
    role = normalizeLabelLower(node.getAttribute("role"));
  return "BUTTON" === tagName || "INPUT" === tagName || "TEXTAREA" === tagName || "SELECT" === tagName || "button" === role
    ? ""
    : collapseWhitespace(node.innerText || node.textContent)
}
function getPrecedingQuestionLabel(field, container) {
  let precedingText = getPrecedingSiblingText(field, container),
    labelBeforeMarker = getLabelBeforeRequiredMarker(precedingText),
    label = labelBeforeMarker || normalizeLabel(precedingText);
  return isShortQuestionLabel(label) ? label : ""
}
function getPrecedingSiblingText(field, container) {
  let fieldChild = findChildContaining(container, field);
  if (!fieldChild) return "";
  let children = getChildNodes(container),
    childIndex = children.indexOf(fieldChild);
  return childIndex <= 0
    ? ""
    : collapseWhitespace(children.slice(0, childIndex).map(sibling => getNodeLabelText(sibling, field)).filter(Boolean).join(" "))
}
function getAncestors(element) {
  let ancestors = [], ancestor = element.parentElement, depth = 0;
  for (; ancestor
    && depth < MAX_ANCESTOR_DEPTH
    && (ancestors.push(ancestor),
      "FORM" !== ancestor.tagName && "MAIN" !== ancestor.tagName);)
    ancestor = ancestor.parentElement, depth += 1;
  return ancestors
}
function isElementVisible(element) {
  if (!element || "hidden" in element && element.hidden || element.getAttribute?.("aria-hidden") === "true") return false;
  let inlineStyle = normalizeLabelLower(element.getAttribute?.("style")).replace(/\s+/g, "");
  if (inlineStyle.includes("display:none") || inlineStyle.includes("visibility:hidden")) return false;
  if ("undefined" != typeof window && "function" == typeof window.getComputedStyle) {
    let computedStyle = window.getComputedStyle(element);
    if ("none" === computedStyle.display || "hidden" === computedStyle.visibility) return false
  }
  return true
}
function isSearchOrNavigationControl(element) {
  if (element.closest('[role="search"], [role="navigation"], header, footer, nav')) return true;
  let input = element,
    descriptors = [
        input.type,
        element.getAttribute("aria-label"),
        element.getAttribute("placeholder"),
        element.getAttribute("name"),
        element.id,
        element.textContent
      ].map(normalizeLabelLower)
      .filter(Boolean);
  return descriptors.some(descriptor => SEARCH_CONTROL_PATTERNS.some(pattern => pattern.test(descriptor)))
}
function isDatePickerCombobox(element) {
  return element instanceof HTMLInputElement
    && "combobox" === element.getAttribute("role")
    && "grid" === element.getAttribute("aria-haspopup")
}
function isCalendarPickerButton(element) {
  let buttonText = normalizeLabelLower(`${element.getAttribute("aria-label") ?? ""} ${element.textContent ?? ""}`);
  return "BUTTON" === element.tagName && "button" === element.getAttribute("type") && buttonText.includes("calendar picker")
}
function getForLabel(field, root) {
  if (!field.id) return "";
  let labelElement = root.querySelector(`label[for="${cssEscape(field.id)}"]`);
  return normalizeLabel(labelElement?.textContent)
}
function getRawForLabelText(field, root) {
  if (!field.id) return "";
  let labelElement = root.querySelector(`label[for="${cssEscape(field.id)}"]`);
  return collapseWhitespace(labelElement?.textContent)
}
function findAncestorLabel(field) {
  let wrappingLabel = field.closest("label");
  if (isWalmartQuestionLabel(wrappingLabel?.textContent)) return normalizeLabel(wrappingLabel.textContent);
  for (let ancestor of getAncestors(field)) {
    let labelElement = ancestor.querySelector("label, legend, [data-testid*='label' i], [class*='label' i]");
    if (isWalmartQuestionLabel(labelElement?.textContent)) return normalizeLabel(labelElement?.textContent);
    let precedingLabel = getPrecedingQuestionLabel(field, ancestor);
    if (precedingLabel) return precedingLabel
  }
  return ""
}
function getRequiredMarkerCandidates(field, root) {
  let candidates = [getRawForLabelText(field, root), collapseWhitespace(field.closest("label")?.textContent)];
  for (let ancestor of getAncestors(field)) {
    let labelElement = ancestor.querySelector("label, legend, [data-testid*='label' i], [class*='label' i]");
    candidates.push(collapseWhitespace(labelElement?.textContent)),
      candidates.push(getPrecedingSiblingText(field, ancestor))
  }
  return candidates.filter(Boolean)
}
function getFieldLabel(field, root) {
  let forLabel = getForLabel(field, root),
    attributeLabels = [
      field.getAttribute("aria-label"),
      field.getAttribute("placeholder"),
      field.getAttribute("name"),
      field.id
    ];
  return (isWalmartQuestionLabel(forLabel) ? forLabel : "")
    || findAncestorLabel(field)
    || attributeLabels.map(normalizeLabel).find(candidate => isShortQuestionLabel(candidate))
    || ""
}
function isFieldRequired(field, label, root) {
  let containerText = field.closest("label, fieldset, div")?.textContent ?? "",
    markerCandidates = getRequiredMarkerCandidates(field, root);
  return !!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)
      && field.required
    || "true" === field.getAttribute("aria-required")
    || /[*\uff0a]/.test(label)  // \uff0a = full-width *
    || /\brequired\b/i.test(label)
    || markerCandidates.some(candidate => hasWalmartRequiredMarkerForLabel(candidate, label))
    || /[*\uff0a]|\brequired\b/i.test(containerText)  // \uff0a = full-width *
}
function hasRequiredMarker(element) {
  return /[*\uff0a]|\brequired\b/i.test(element?.textContent ?? "")  // \uff0a = full-width *
}
function getChoiceLabel(input) {
  let idLabel = normalizeLabel(input.id);
  return normalizeLabel(input.closest("label")?.textContent)
    || normalizeLabel(input.nextElementSibling?.textContent)
    || normalizeLabel(input.value)
    || (isShortQuestionLabel(idLabel) ? idLabel : "")
}
function getInputName(input) {
  return input.name || input.getAttribute("name") || ""
}
function getSiblingInputs(container, input) {
  let inputName = getInputName(input),
    selector = `input[type="${input.type}"]`;
  return Array.from(container.querySelectorAll(selector))
    .filter(candidate => candidate.type === input.type && isElementVisible(candidate) && (!inputName || getInputName(candidate) === inputName))
}
function hasMultipleSiblingInputs(container, input) {
  return getSiblingInputs(container, input).length > 1
}
function findGroupContainer(input) {
  let group = input.closest("fieldset") || input.closest('[role="radiogroup"], [role="group"]');
  return group && (group.querySelector("legend") || hasMultipleSiblingInputs(group, input)) ? group : null
}
function getChoiceContainer(input, root) {
  let groupContainer = findGroupContainer(input);
  if (groupContainer) return groupContainer;
  if ("radio" !== input.type)
    return input.closest("fieldset")
      || input.closest('[role="group"]')
      || input.closest("label")
      || input.closest("div")
      || input.parentElement
      || root;
  for (let ancestor of getAncestors(input))
    if (hasMultipleSiblingInputs(ancestor, input)
      && (getPrecedingQuestionLabel(input, ancestor) || ancestor.querySelector("legend"))) return ancestor;
  let fallbackContainer = input.closest("div") || input.parentElement || root;
  return fallbackContainer
}
function isLabelMadeOfOptions(label, optionLabels) {
  let normalizedLabel = normalizeLabelLower(label);
  if (!normalizedLabel) return true;
  let normalizedOptions = optionLabels.map(normalizeLabelLower).filter(Boolean);
  if (normalizedOptions.some(option => option === normalizedLabel)) return true;
  let remainingText = normalizedOptions
    .sort((left, right) => right.length - left.length)
    .reduce(
      (remaining, option) => remaining.replace(RegExp(`\\b${escapeRegExp(option)}\\b`, "gi"), " "),
      normalizedLabel
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim();
  return !remainingText
}
function getAriaLabelledByText(element, root) {
  let labelledBy = element.getAttribute("aria-labelledby");
  return labelledBy
    ? normalizeLabel(labelledBy
      .split(/\s+/)
      .map(labelId => root.querySelector(`#${cssEscape(labelId)}`))
      .map(labelElement => labelElement?.textContent)
      .filter(Boolean)
      .join(" "))
    : ""
}
function getGroupQuestionLabel(input, container, root, optionLabels) {
  let directCandidates = [
      getLabelBeforeRequiredMarker(container.querySelector("legend")?.textContent),
      getAriaLabelledByText(container, root),
      getAriaLabelledByText(input, root),
      normalizeLabel(container.getAttribute("aria-label")),
      normalizeLabel(input.getAttribute("aria-label"))
    ],
    directLabel = directCandidates.map(normalizeLabel)
      .find(candidate => isWalmartQuestionLabel(candidate) && !isLabelMadeOfOptions(candidate, optionLabels));
  if (directLabel) return directLabel;
  let precedingCandidates = [];
  for (let ancestor of getAncestors(input))
    precedingCandidates.push(getPrecedingQuestionLabel(input, ancestor));
  let precedingLabel = precedingCandidates.map(normalizeLabel)
    .find(candidate => isShortQuestionLabel(candidate) && !isLabelMadeOfOptions(candidate, optionLabels));
  return precedingLabel || ""
}
function getGroupKey(fieldType, input, label) {
  let inputName = getInputName(input);
  return inputName ? `${fieldType}:name:${inputName}` : `${fieldType}:label:${normalizeLabelLower(label)}`
}
function isWalmartApplicationStepText(text) {
  let normalizedText = normalizeLabelLower(text);
  return APPLICATION_STEP_PATTERNS.some(pattern => pattern.test(normalizedText))
}
function isChoiceGroupQuestion(input, root) {
  if (!(input instanceof HTMLInputElement) || "radio" !== input.type && "checkbox" !== input.type) return false;
  let container = getChoiceContainer(input, root),
    siblingInputs = getSiblingInputs(container ?? root, input);
  if (siblingInputs.length <= 1) return false;
  let optionLabels = siblingInputs.map(getChoiceLabel).filter(Boolean);
  return !!getGroupQuestionLabel(input, container, root, optionLabels)
}
function isApplicationFormRoot(root) {
  if (root.closest(EXCLUDED_CONTAINER_SELECTOR)) return false;
  let fields = getFormFields(root);
  if (0 === fields.length) return false;
  let rootText = normalizeLabelLower(root.textContent);
  return fields.some(field => "file" === field.type)
    || fields.some(field => {
      let label = getFieldLabel(field, root);
      return [...ADDRESS_LABEL_PATTERNS, ...APPLICATION_SECTION_LABEL_PATTERNS].some(pattern => pattern.test(label))
    })
    || fields.some(field => isChoiceGroupQuestion(field, root))
    || isWalmartApplicationStepText(rootText)
}
function getWalmartFormRoots(scope = document) {
  let candidates = Array.from(scope.querySelectorAll(FORM_ROOT_SELECTOR)).filter(isApplicationFormRoot),
    roots = [];
  for (let candidate of candidates)
    if (!roots.some(root => root.contains(candidate))) {
      for (let i = roots.length - 1; i >= 0; i -= 1) candidate.contains(roots[i]) && roots.splice(i, 1);
      roots.push(candidate)
    }
  return roots
}
function buildTextRule(field, root) {
  let label = getFieldLabel(field, root);
  return label
    ? {
      label: label,
      required: isFieldRequired(field, label, root),
      type: _enums.FIELD_TYPE.TEXT,
      $label: field.closest("label, div, fieldset"),
      $input: field
    }
    : null
}
function buildSelectRule(field, root) {
  let label = getFieldLabel(field, root);
  if (!label) return null;
  let options = field instanceof HTMLSelectElement
    ? Array
      .from(field.options)
      .map(option => normalizeLabel(option.textContent || option.value))
      .filter(optionText => optionText && !/^select\b/i.test(optionText))
    : [];
  return {
    label: label,
    required: isFieldRequired(field, label, root),
    type: _enums.FIELD_TYPE.SELECT,
    options: options,
    $label: field.closest("label, div, fieldset"),
    $input: field
  }
}
function buildChoiceRule(input, root, seenGroupKeys) {
  let fieldType = "radio" === input.type ? _enums.FIELD_TYPE.RADIOGROUP : _enums.FIELD_TYPE.CHECKBOX,
    container = getChoiceContainer(input, root),
    groupInputs = getSiblingInputs(container ?? root, input),
    options = groupInputs.map(getChoiceLabel).filter(Boolean),
    groupLabel = "checkbox" === input.type && 1 === groupInputs.length ? "" : getGroupQuestionLabel(input, container, root, options),
    label = fieldType === _enums.FIELD_TYPE.RADIOGROUP ? groupLabel : groupLabel || getFieldLabel(input, root);
  if (!label) return null;
  let groupKey = getGroupKey(fieldType, input, label);
  return seenGroupKeys.has(groupKey)
    ? null
    : (seenGroupKeys.add(groupKey),
      fieldType === _enums.FIELD_TYPE.RADIOGROUP)
      ? {
        label: label,
        required: groupInputs.some(groupInput => isFieldRequired(groupInput, label, root)) || hasRequiredMarker(container),
        type: fieldType,
        options: options,
        $label: container,
        $input: input,
        $radioParent: container
      }
      : {
        label: label,
        required: groupInputs.some(groupInput => isFieldRequired(groupInput, label, root)) || hasRequiredMarker(container),
        type: fieldType,
        options: options,
        $label: container,
        $input: input,
        $checkboxs: groupInputs
      }
}
function extractRulesFromRoot(root, seenGroupKeys = new Set) {
  let rules = [], fields = getFormFields(root);
  for (let field of fields) {
    if (field instanceof HTMLSelectElement || isCustomSelect(field)) {
      let selectRule = buildSelectRule(field, root);
      selectRule && rules.push(selectRule);
      continue
    }
    if (field instanceof HTMLTextAreaElement) {
      let textareaRule = buildTextRule(field, root);
      textareaRule && rules.push(textareaRule);
      continue
    }
    let input = field;
    if ("file" === input.type) continue;
    if ("radio" === input.type || "checkbox" === input.type) {
      let choiceRule = buildChoiceRule(input, root, seenGroupKeys);
      choiceRule && rules.push(choiceRule);
      continue
    }
    let textRule = buildTextRule(input, root);
    textRule && rules.push(textRule)
  }
  return rules
}
function extractRules(scope = document) {
  let rules = [], seenGroupKeys = new Set;
  for (let root of getWalmartFormRoots(scope))
    rules.push(...extractRulesFromRoot(root, seenGroupKeys));
  return rules
}
function getRuleKey(rule) {
  return normalizeLabelLower(rule.label)
}
function getRuleOptions(rule) {
  let options = rule.options;
  return Array.isArray(options) ? options.map(normalizeLabelLower).filter(Boolean) : []
}
function isChoiceRule(rule) {
  return rule.type === _enums.FIELD_TYPE.CHECKBOX || rule.type === _enums.FIELD_TYPE.RADIOGROUP
}
function collectChoiceOptions(rules) {
  let choiceOptions = new Set;
  for (let rule of rules)
    if (isChoiceRule(rule)) for (let option of getRuleOptions(rule)) choiceOptions.add(option);
  return choiceOptions
}
function hasSelectOptionsChanged(previousRule, nextRule) {
  if (previousRule.type !== _enums.FIELD_TYPE.SELECT || nextRule.type !== _enums.FIELD_TYPE.SELECT) return false;
  let previousOptions = getRuleOptions(previousRule),
    nextOptions = getRuleOptions(nextRule);
  return 0 !== nextOptions.length
    && (0 === previousOptions.length
      || previousOptions.length !== nextOptions.length
      || nextOptions.some((option, index) => option !== previousOptions[index]))
}
function getWalmartComboQuestionRules(baseRules, comboRules) {
  let rulesByLabel = new Map,
    choiceOptions = collectChoiceOptions(baseRules),
    addedRules = [];
  for (let rule of baseRules) {
    let labelKey = getRuleKey(rule);
    labelKey && !rulesByLabel.has(labelKey) && rulesByLabel.set(labelKey, rule)
  }
  for (let comboRule of comboRules) {
    let comboLabelKey = getRuleKey(comboRule);
    if (!comboLabelKey) continue;
    let existingRule = rulesByLabel.get(comboLabelKey);
    if (!existingRule) {
      if (choiceOptions.has(comboLabelKey)) continue;
      rulesByLabel.set(comboLabelKey, comboRule),
        addedRules.push(comboRule);
      continue
    }
    hasSelectOptionsChanged(existingRule, comboRule)
      && (rulesByLabel.set(comboLabelKey, comboRule),
        addedRules.push(comboRule))
  }
  return addedRules
}
function isCustomSelect(element) {
  if (isDatePickerCombobox(element) || isCalendarPickerButton(element)) return false;
  let role = element.getAttribute("role"),
    hasPopup = element.getAttribute("aria-haspopup");
  return "combobox" === role && "grid" !== hasPopup
    || "listbox" === hasPopup
    || "BUTTON" === element.tagName
      && "button" === element.getAttribute("type")
      && !!element.getAttribute("aria-expanded")
      && !isSearchOrNavigationControl(element)
}
function getFormFields(root) {
  return Array.from(root.querySelectorAll(FIELD_SELECTOR))
    .filter(field => {
      let isDisabled = field instanceof HTMLInputElement
        || field instanceof HTMLTextAreaElement
        || field instanceof HTMLSelectElement
        || field instanceof HTMLButtonElement
        ? field.disabled
        : "true" === field.getAttribute("aria-disabled");
      return isElementVisible(field) && !isDisabled && !isSearchOrNavigationControl(field) && !isCalendarPickerButton(field)
    })
}
function getFormSnapshot(scope = document) {
  let snapshot = {};
  for (let rule of extractRules(scope)) {
    if (rule.type === _enums.FIELD_TYPE.SELECT) {
      let selectRule = rule, select = selectRule.$input;
      snapshot[rule.label] = select.selectedOptions?.[0]?.textContent?.trim() || select.value;
      continue
    }
    if (rule.type === _enums.FIELD_TYPE.CHECKBOX) {
      let checkboxRule = rule;
      snapshot[rule.label] = checkboxRule.$checkboxs.filter(checkbox => checkbox.checked).map(checkbox => getChoiceLabel(checkbox));
      continue
    }
    if (rule.type === _enums.FIELD_TYPE.RADIOGROUP) {
      let radioRule = rule,
        checkedRadio = Array.from(radioRule.$radioParent.querySelectorAll('input[type="radio"]'))
          .find(radio => radio.checked);
      snapshot[rule.label] = checkedRadio ? getChoiceLabel(checkedRadio) : "";
      continue
    }
    let textRule = rule;
    snapshot[rule.label] = textRule.$input.value
  }
  return snapshot
}
